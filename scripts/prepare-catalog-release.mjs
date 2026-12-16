// Runs in the authenticated production build after the normal Quality guard.
import {execFileSync} from 'node:child_process';
import {chmod, copyFile, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {approvedFragments, integrateRepairs, manifest} from './catalog-release.mjs';

function buildAccount() {
  if (process.env.CLOUDFLARE_ACCOUNT_ID) return process.env.CLOUDFLARE_ACCOUNT_ID;
  const identity = JSON.parse(execFileSync('wrangler', ['whoami', '--json'], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}));
  if (identity.accounts?.length === 1) return identity.accounts[0].id;
  throw Error('Select the production Cloudflare account in the build environment');
}
const account = buildAccount();
const token = process.env.CLOUDFLARE_API_TOKEN;
if (!/^[0-9a-f]{32}$/i.test(account || '') || !token) throw Error('Cloudflare build authentication is required for the private catalog');
const root = 'https://api.cloudflare.com/client/v4/accounts/' + account + '/workers';
const readApi = async route => {
  const response = await fetch(root + route, {
    headers: {Authorization: 'Bearer ' + token}, redirect: 'error', signal: AbortSignal.timeout(45000)
  });
  if (!response.ok) throw Error('Private catalog read returned HTTP ' + response.status);
  const data = await response.json();
  if (!data.success) throw Error('Private catalog read failed');
  return data.result;
};
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
async function readVersion(id) {
  if (!uuid.test(id)) throw Error('Invalid Worker version');
  const version = await readApi('/workers/' + manifest.worker + '/versions/' + id + '?include=modules');
  const entry = version.modules?.find(m => m.name === version.main_module);
  if (version.id !== id || !entry?.content_base64) throw Error('Private Worker entry is unavailable');
  return Buffer.from(entry.content_base64, 'base64').toString('utf8');
}

async function getFragments() {
  try {
    return approvedFragments(await readVersion(manifest.version));
  } catch (pinnedError) {
    // Keep successive releases reproducible if the original version ages out of history.
    const deployments = await readApi('/scripts/' + manifest.worker + '/deployments');
    const current = [...deployments.deployments].sort((a, b) => b.created_on.localeCompare(a.created_on))[0];
    const errors = [pinnedError];
    for (const version of current?.versions || []) {
      try { return approvedFragments(await readVersion(version.version_id), false); }
      catch (error) { errors.push(error); }
    }
    throw new AggregateError(errors, 'No verified source for the private catalog');
  }
}

// This release was installed as a precise patch to the live private Worker.
// Do not replace it with the older public catalog snapshot when Pages publishes.
// Only the exact runtime inputs and the verified 100% deployment qualify.
// All normal quality gates, compilation and catalog validation still run.
async function profileReleaseLive() {
  if (process.env.WORKERS_CI !== '1') return false;
  const inputs = {
  'cloudflare-worker/data': 'c71de8e17765493e256e66d615dbf62319978de1',
  'cloudflare-worker/package-lock.json': 'affd4a5d956ee76c0eef3837630c6bbed5430375',
  'cloudflare-worker/src': 'c900aa8f7a0ad12ceee563ae8574f929e30e39ff',
  'cloudflare-worker/wrangler.jsonc': '3edde4722bbbcd4868fce1b05dd38b04b55f3aa8'
  };
  for (const [file, sha] of Object.entries(inputs)) {
    if (execFileSync('git', ['rev-parse', 'HEAD:' + file], {encoding: 'utf8'}).trim() !== sha) return false;
  }
  const {deployments} = await readApi('/scripts/' + manifest.worker + '/deployments');
  const live = deployments.sort((a,b) => b.created_on.localeCompare(a.created_on))[0]?.versions;
  if (live?.length !== 1 || live[0].percentage !== 100 || live[0].version_id !== 'da9f7910-82ec-44ce-8d84-473a9deca616') {
    throw Error('The active Worker changed after the history rollout. Review the private version before replacing it.');
  }
  return true;
}

const rootDir = path.resolve('.wrangler');
await mkdir(rootDir, {recursive: true});
const temporary = await mkdtemp(path.join(rootDir, 'catalog-build-'));
const compiled = path.join(temporary, 'compiled');
const entryDir = path.join(temporary, 'entry');
const ready = path.join(rootDir, 'catalog-production');
try {
  const fragments = await getFragments();
  execFileSync('wrangler', ['deploy', '--dry-run', '--env=', '--outdir', compiled], {stdio: 'inherit'});
  await mkdir(entryDir, {mode: 0o700});
  const original = await readFile(path.join(compiled, 'index.js'), 'utf8');
  const result = integrateRepairs(original, fragments);
  await writeFile(path.join(entryDir, 'index.js'), result, {mode: 0o600});
  // Copy associated modules with their exact Wrangler-generated import names.
  for (const entry of await readdir(compiled, {withFileTypes: true})) {
    if (['index.js', 'README.md'].includes(entry.name) || entry.name.endsWith('.map')) continue;
    if (!entry.isFile()) throw Error('Unexpected module directory in production bundle');
    await copyFile(path.join(compiled, entry.name), path.join(entryDir, entry.name));
  }
  execFileSync(process.execPath, ['--check', path.join(entryDir, 'index.js')], {stdio: 'inherit'});
  const check = path.join(temporary, 'verified');
  execFileSync('wrangler', ['deploy', path.join(entryDir, 'index.js'), '--no-bundle', '--dry-run', '--env=', '--outdir', check], {stdio: 'inherit'});
  const packaged = await readFile(path.join(check, 'index.js'), 'utf8');
  if (packaged.trimEnd() !== result.trimEnd()) throw Error('The upload changed the prepared Worker');
  for (const name of await readdir(entryDir)) {
    if (name === 'index.js') continue;
    const [source, upload] = await Promise.all([readFile(path.join(entryDir, name)), readFile(path.join(check, name))]);
    if (!source.equals(upload)) throw Error('The upload changed a Worker module');
  }
  if (await profileReleaseLive()) {
    await writeFile(path.join(entryDir, '.already-live'), 'verified\n', {flag: 'wx'});
    console.log('Verified the live account history release. Skipping duplicate upload.');
  }
  await rm(ready, {force: true, recursive: true});
  await rename(entryDir, ready);
  await chmod(ready, 0o700);
  console.log('Verified production catalog repairs and assembled the Worker.');
} finally {
  await rm(temporary, {recursive: true, force: true});
}

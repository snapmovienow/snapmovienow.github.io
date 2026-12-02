import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import * as runtime from 'miniflare';
import {createResellerPortal} from '../src/reseller-portal.mjs';
import {juanitoExpiryPortal} from '../src/juanito-expiry-portal.mjs';
import {expiryMenuReplacements} from '../../scripts/juanito-expiry-menu-patch.mjs';

const source = await readFile(new URL('../src/juanito-expiry-portal.mjs', import.meta.url), 'utf8');
const host = 'https://juanito.resellers.snaptvnow.com';
const shared = 'https://resellers.snaptvnow.com';
const siteOrigin = 'https://snaptvnow-resellers.juancanta89.chatgpt.site';
const fixture = {
  accountId: 'be5f1fc0-d772-4683-9c6f-2bcdee5a4e70',
  sourceOrigin: siteOrigin,
  siteToken: 'fixture-site-credential'
};

const worker = source + `
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.includes('editor')) {
      const allowed = request.headers.get('Cookie') === 'session=fixture';
      const content = allowed ? '<form class="renewal" id="renewal-form"><input id="msg"></form>' : '{}';
      return linkJuanitoExpiryEditor(request, new Response(content, {
        status: allowed ? 200 : 401, headers: {'Content-Type': allowed ? 'text/html' : 'application/json'}
      }));
    }
    if (!isJuanitoExpiryPath(url)) return new Response('existing gateway', {status:404});
    return juanitoExpiryPortal(request, env, async () => JSON.parse(env.CONFIG));
  }
};`;
let responseKind = 'valid';
let outgoingCount = 0;
const options = {
  name: 'juanito-expiry-portal-test', modules: true, script: worker, compatibilityDate: '2026-05-15',
  bindings: {CONFIG: JSON.stringify(fixture)},
  outboundService(request) {
    outgoingCount++;
    assert.equal(request.method, 'GET');
    assert.equal(request.url, siteOrigin + '/juanito-expiry.js');
    assert.equal(request.headers.get('Cookie'), null);
    assert.equal(request.headers.get('Authorization'), null);
    assert.equal(request.headers.get('X-SNAP-Portal-Gateway-Token'), null);
    assert.equal(request.headers.get('OAI-Sites-Authorization'), 'Bearer ' + fixture.siteToken);
    if (responseKind === 'redirect') return new Response(null, {status:302, headers:{Location:'https://invalid.example/'}});
    if (responseKind === 'wrong-type') return new Response('<html></html>', {headers:{'Content-Type':'text/html'}});
    return new Response('window.testBundle = true;', {headers:{
      'Content-Type':'application/javascript', 'Set-Cookie':'private=should-not-forward', 'X-Private-Site':'private fixture'
    }});
  }
};

const mf = new runtime.Miniflare(runtime.convertV4MiniflareOptions ? runtime.convertV4MiniflareOptions(options) : options);
try {
  const shell = await mf.dispatchFetch(host + '/avisos');
  assert.equal(shell.status, 200);
  assert.match(shell.headers.get('Content-Security-Policy'), /script-src 'self'/);
  assert.match(shell.headers.get('Content-Security-Policy'), /worker-src 'self'/);
  const html = await shell.text();
  assert.match(html, /id="juanito-expiry-root"/);
  assert.match(html, /href="\/assets\/panel\.css"/);
  assert.match(html, /src="\/assets\/juanito-expiry\.js"/);
  assert.match(html, /href="\/"/);
  assert.equal(outgoingCount, 0);

  for (const origin of [host, shared]) {
    const sw = await mf.dispatchFetch(origin + '/avisos/sw.js');
    assert.equal(sw.status, 200);
    assert.match(sw.headers.get('Content-Type'), /^text\/javascript/);
    assert.match(sw.headers.get('Cache-Control'), /no-store/);
    assert.equal(sw.headers.get('Service-Worker-Allowed'), '/avisos/');
    assert.equal(sw.headers.get('X-Content-Type-Options'), 'nosniff');
    const events = new Map(), shown = [], opened = [], focused = [];
    let windows = [], closed = 0;
    const self = {
      location: {origin},
      registration: {async showNotification(...args) { shown.push(args); }},
      clients: {async matchAll(args) {
        assert.equal(args.type, 'window');
        assert.equal(args.includeUncontrolled, true);
        return windows;
      }, async openWindow(url) { opened.push(url); }},
      addEventListener(type, handler) { events.set(type, handler); }
    };
    runInNewContext(await sw.text(), {self, URL});
    assert.deepEqual([...events.keys()].sort(), ['notificationclick', 'push']);
    async function dispatch(type, properties) {
      let completion;
      events.get(type)({...properties, waitUntil(promise) { completion = promise; }});
      assert.ok(completion);
      await completion;
    }
    await dispatch('push', {});
    assert.equal(shown.length, 1);
    assert.equal(shown[0][0], 'SNAPTVNOW · Juanito');
    assert.equal(shown[0][1].tag, 'juanito-vencimientos');
    assert.equal(shown[0][1].renotify, true);
    const target = origin + '/avisos?pendientes=1';
    const click = {notification: {close() { closed++; }, data: {url: 'https://wrong.test/'}}};
    windows = [{url: 'https://wrong.test/avisos'}, {url: origin + '/'}];
    await dispatch('notificationclick', click);
    assert.deepEqual(opened, [target]);
    windows.push({url: origin + '/avisos', async navigate(url) {
      assert.equal(url, target); return {async focus() { focused.push(url); }};
    }});
    await dispatch('notificationclick', click);
    assert.deepEqual(opened, [target]);
    assert.deepEqual(focused, [target]);
    assert.equal(closed, 2);
    assert.equal((await mf.dispatchFetch(origin + '/avisos/sw.js', {method: 'POST'})).status, 405);
  }

  for (const origin of ['https://otro.resellers.snaptvnow.com', 'https://resellers.snaptvnow.com:8443', 'http://resellers.snaptvnow.com', 'http://juanito.resellers.snaptvnow.com']) {
    for (const path of ['/avisos', '/avisos/sw.js', '/assets/juanito-expiry.js']) {
      assert.equal((await mf.dispatchFetch(origin + path)).status, 404);
    }
  }
  assert.equal((await mf.dispatchFetch(host + '/assets/juanito-expiry.js', {method:'POST'})).status, 405);
  assert.equal(outgoingCount, 0);

  const asset = await mf.dispatchFetch(host + '/assets/juanito-expiry.js?source=somewhere', {
    headers:{Cookie:'session=fixture', Authorization:'Bearer fixture-user', 'X-SNAP-Portal-Gateway-Token':'fixture-other'}
  });
  assert.equal(asset.status, 200);
  assert.equal(await asset.text(), 'window.testBundle = true;');
  assert.equal(asset.headers.get('Set-Cookie'), null);
  assert.equal(asset.headers.get('X-Private-Site'), null);
  for (const kind of ['wrong-type', 'redirect']) {
    responseKind = kind;
    assert.equal((await mf.dispatchFetch(host + '/assets/juanito-expiry.js')).status, 503);
  }
  assert.equal(outgoingCount, 3);

  const editor = await mf.dispatchFetch(host + '/renewal/editor', {headers:{Cookie:'session=fixture'}});
  const editorHtml = await editor.text();
  assert.equal((editorHtml.match(/href="\/avisos"/g) || []).length, 1);
  assert.match(editorHtml, /<form class="renewal" id="renewal-form"><input id="msg"><\/form>/);
  const anonymous = await mf.dispatchFetch(host + '/renewal/editor');
  assert.equal(anonymous.status, 401);
  assert.equal(await anonymous.text(), '{}');
  const sharedEditor = await mf.dispatchFetch(shared + '/renewal/editor', {headers:{Cookie:'session=fixture'}});
  assert.match(await sharedEditor.text(), /href="\/avisos"/);
  for (const url of ['https://otro.resellers.snaptvnow.com/renewal/editor', host + '/renewal/editor-extra']) {
    const response = await mf.dispatchFetch(url, {headers:{Cookie:'session=fixture'}});
    assert.doesNotMatch(await response.text(), /href="\/avisos"/);
  }
  console.log('PASS: fixed Juanito page, isolated static asset proxy, validated content and private editor link.');
} finally {
  await mf.dispose();
}

// Exercise the actual shared gateway's cookie selection and its backend protocol.
const juanitoToken = 'a'.repeat(64), otherToken = 'b'.repeat(64);
const config = {...fixture, gatewaySecret: 'e'.repeat(64)};
let backendReads = 0, mode = 'normal';
const gateway = createResellerPortal({
  getConfig: async () => config,
  fetcher: async (input, init) => {
    backendReads++;
    assert.equal(input, siteOrigin + '/api/portal');
    const body = JSON.parse(init.body);
    assert.ok(body.mode === undefined || body.mode === 'unified');
    assert.equal(body.action, 'read');
    assert.deepEqual(body.query, {view: 'expiry-notices', slug: 'juanito'});
    if (body.token === otherToken) return Response.json({error: 'expiry_scope'}, {status: 403});
    assert.equal(body.token, juanitoToken);
    if (mode === 'outage') return Response.json({error: 'service_unavailable'}, {status: 503});
    return Response.json({
      accountId: mode === 'wrong-account' ? 'other' : config.accountId,
      actorId: mode === 'wrong-actor' ? 'other' : config.accountId,
      rows: [{username: 'private-fixture-line'}]
    });
  }
});
const withCookie = (value, name = '__Host-SNAP_Resellers') => ({Cookie: name + '=' + value});
function requestInbox(headers = {}, suffix = '/avisos', origin = shared) {
  return juanitoExpiryPortal(new Request(origin + suffix, {headers}), {}, async () => config, gateway,
    async () => new Response('public code', {headers: {'Content-Type': 'text/javascript'}}));
}
assert.equal((await requestInbox()).status, 401);
assert.equal((await requestInbox(withCookie(juanitoToken, '__Host-SNAP_Reseller'))).status, 401);
for (const origin of [shared, host]) {
  const login = await requestInbox({}, '/avisos?pendientes=1', origin);
  assert.equal(login.status, 302);
  assert.equal(login.headers.get('Location'), '/?abrir=avisos');
  assert.equal(login.headers.get('Referrer-Policy'), 'no-referrer');
}
assert.equal((await requestInbox({}, '/avisos?pendientes=1&redirect=otro')).status, 401);
assert.equal(backendReads, 0);
assert.equal((await requestInbox(withCookie(otherToken))).status, 403);
assert.equal((await requestInbox(withCookie(otherToken), '/avisos?pendientes=1')).status, 403);
for (mode of ['wrong-actor', 'wrong-account']) assert.equal((await requestInbox(withCookie(juanitoToken))).status, 403);
mode = 'outage';
assert.equal((await requestInbox(withCookie(juanitoToken))).status, 503);
mode = 'normal';
for (const [origin, cookie] of [[shared, '__Host-SNAP_Resellers'], [host, '__Host-SNAP_Reseller']]) {
  const landing = await requestInbox(withCookie(juanitoToken, cookie), '/avisos?pendientes=1', origin);
  assert.equal(landing.status, 200);
  assert.match(await landing.text(), /id="juanito-expiry-root"/);
}
const authorized = await requestInbox(withCookie(juanitoToken));
assert.equal(authorized.status, 200);
assert.equal(authorized.headers.get('location'), null);
const sharedHtml = await authorized.text();
assert.match(sharedHtml, /data-portal-mode="unified"/);
assert.match(sharedHtml, /id="juanito-expiry-root"/);
assert.doesNotMatch(sharedHtml, /private-fixture-line|a{64}|juanito\.resellers\.snaptvnow\.com/);
const readsBeforeAsset = backendReads;
const sharedAsset = await requestInbox({}, '/assets/juanito-expiry.js');
assert.equal(await sharedAsset.text(), 'public code');
assert.equal(backendReads, readsBeforeAsset);
console.log('PASS: shared gateway keeps the existing Juanito cookie, denies anonymous and foreign actors, and serves same-origin assets.');

// Exercise the real sidebar edit, including its existing asynchronous scope gate.
const [scopeEdit, menuEdit] = expiryMenuReplacements;
async function resume(search, permitted, pathname = '/') {
  const destinations = [], inbox = {}, entry = {nextElementSibling: inbox};
  const nav = {isConnected: true, querySelector: () => inbox};
  const section = {isConnected: true, nextElementSibling: entry};
  await runInNewContext('(async () => {' + scopeEdit.replace + '\n' + menuEdit.replace + '})()', {
    scopes: new Map([[nav, Promise.resolve(permitted)]]), nav, section, entry,
    base: '', document: {documentElement: {dataset: {portalMode: 'unified'}}},
    location: {search, pathname, hostname: 'resellers.snaptvnow.com', replace(url) { destinations.push(url); }},
    removeRenewalEntries() {}
  });
  return destinations;
}
assert.deepEqual(await resume('?abrir=avisos', true), ['/avisos?pendientes=1']);
assert.deepEqual(await resume('?abrir=avisos', false), []);
assert.deepEqual(await resume('?abrir=avisos&url=otro', true), []);
assert.deepEqual(await resume('?abrir=avisos', true, '/avisos'), []);
console.log('PASS: generic background notification, isolated worker scope, protected alert click and login return.');

const forwarded = [];
const writes = createResellerPortal({
  getConfig: async () => config,
  fetcher: async (_, init) => { forwarded.push(JSON.parse(init.body).input); return Response.json({ok: true}); }
});
async function postPanel(origin, base = '', action = 'expiry.push.status', requestOrigin = origin) {
  return writes(new Request(origin + base + '/api/panel', {
    method: 'POST', headers: {
      ...withCookie(juanitoToken, origin === host ? '__Host-SNAP_Reseller' : '__Host-SNAP_Resellers'),
      'Content-Type': 'application/json', Origin: requestOrigin
    },
    body: JSON.stringify({action, origin: 'https://untrusted.example'})
  }), {});
}
for (const origin of [host, shared]) {
  assert.equal((await postPanel(origin)).status, 200);
  assert.equal(forwarded.at(-1).origin, origin);
}
assert.equal((await postPanel('https://api.snaptvnow.com', '/resellers')).status, 403);
assert.equal((await postPanel(shared, '', 'expiry.push.status', host)).status, 403);
assert.equal(forwarded.length, 2);
assert.equal((await postPanel(shared, '', 'expiry.edit')).status, 200);
assert.equal(forwarded.at(-1).origin, 'https://untrusted.example');
console.log('PASS: push writes are bound to the verified reseller origin.');

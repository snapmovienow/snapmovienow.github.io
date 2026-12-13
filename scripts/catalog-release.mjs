import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

export const manifest = JSON.parse(await readFile(new URL('./catalog-release.json', import.meta.url)));
const marker = '// snap-release-catalog-v1 ';
const hash = lines => createHash('sha256').update(lines.join('\n')).digest('hex');
const same = (source, offset, context) => context.every((line, idx) => line === source[offset + idx]);

// The public repository stores hashes. Only the production build reads the approved
// implementation from this Worker's private version history.
export function approvedFragments(moduleText, pinned = true) {
  const lines = moduleText.split('\n');
  const notes = pinned ? [] : lines.filter(line => line.startsWith(marker));
  if (!pinned && notes.length !== 1) throw Error('Active version lacks the catalog release index');
  const indices = pinned ? manifest.repairs.map(r => [r.first, r.last]) : JSON.parse(notes[0].slice(marker.length));
  if (!Array.isArray(indices) || indices.length !== manifest.repairs.length) throw Error('Incomplete catalog release index');
  return manifest.repairs.map((r, i) => {
    const [first, last] = indices[i];
    if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || last < first || first <= r.context || last + r.context > lines.length) throw Error('Invalid catalog release range');
    const before = lines.slice(first - 1 - r.context, first - 1);
    const body = lines.slice(first - 1, last);
    const after = lines.slice(last, last + r.context);
    if (hash([...before, ...body, ...after]) !== r.approvedHash) throw Error('Unverified repair in ' + r.module);
    return {before, body, after};
  });
}

export function integrateRepairs(bundle, fragments) {
  const lines = bundle.split('\n');
  const indices = [];
  let cursor = 0;
  for (const [index, r] of manifest.repairs.entries()) {
    const {before, body, after} = fragments[index];
    const matches = [];
    for (let i = cursor + before.length; i + r.previousLines + after.length <= lines.length; i++) {
      if (same(lines, i - before.length, before) && same(lines, i + r.previousLines, after) &&
          hash(lines.slice(i, i + r.previousLines)) === r.previousHash) matches.push(i);
    }
    if (matches.length !== 1) throw Error('Review catalog integration in ' + r.module + ' (change ' + (index + 1) + ')');
    const start = matches[0];
    lines.splice(start, r.previousLines, ...body);
    indices.push([start + 1, start + body.length]);
    cursor = start + body.length;
  }
  const result = lines.join('\n') + '\n' + marker + JSON.stringify(indices) + '\n';
  approvedFragments(result, false);
  return result;
}

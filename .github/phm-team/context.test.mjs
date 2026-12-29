import assert from 'node:assert/strict';
import test from 'node:test';
import { referencesFor, checkReferences, referenceLimit } from './context.mjs';
import { inputs, applyEdits } from './automatic.mjs';

const doc = 'docs/project/guide.md';
const other = 'docs/reports/report.md';
const rules = { review: ['docs/project/', 'docs/reports/'], protected: [], appendOnly: [],
  references: { [doc]: ['web/', 'README.md'], [other]: ['web/data/', 'src/'] } };

test('path matching is exact or directory scoped and deduplicates summaries', () => {
  assert.deepEqual(referencesFor(['web/data/page.js', 'README.md'], rules), [doc, other]);
  assert.deepEqual(referencesFor(['web2/data', 'README.md.bak'], rules), []);
  assert.deepEqual(referencesFor(['src/a.py'], rules), [other]);
  assert.deepEqual(referencesFor(['src/a.py'], { ...rules, references: {} }), []);
});

test('unreviewed, protected, wildcard or external paths are rejected', () => {
  for (const key of ['data/private.md', 'docs/project/../x.md', 'docs/project/*', 'https://example.org/a.md']) {
    assert.throws(() => referencesFor([], { ...rules, references: { [key]: ['web/'] } }));
  }
  for (const bad of [{ review: [] }, { protected: [doc] }, { appendOnly: ['docs/'] },
    { references: { [doc]: ['../'] } }, { references: null }]) {
    assert.throws(() => referencesFor([], { ...rules, ...bad }));
  }
  assert.throws(() => checkReferences({ [doc]: '한'.repeat(referenceLimit / 3 + 1) }));
});

test('same commit supplies evidence without expanding editable paths', async () => {
  const tree = [{ path: doc, mode: '100644', type: 'blob', size: 4, sha: 'data' }];
  const api = async path => {
    if (path === 'git/commits/current') return { tree: { sha: 'fixed' } };
    if (path === 'git/trees/fixed?recursive=1') return { tree };
    if (path === 'git/blobs/data') return { encoding: 'base64', content: Buffer.from('fact').toString('base64') };
    assert.fail(path);
  };
  const get = () => inputs(api, 'current', ['web/new.js'], rules);
  const { files, references } = await get();
  assert.deepEqual(references, { [doc]: 'fact' });
  assert.deepEqual([...files], [['web/new.js', null]]);
  assert.throws(() => applyEdits(JSON.stringify({ edits: [{ path: doc, before: 'fact', after: 'unknown' }] }), files));
  tree[0].mode = '120000';
  await assert.rejects(get);
  tree.length = 0;
  await assert.rejects(get, /참고 문서 누락/);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { applyEdits, scope, tick } from './automatic.mjs';
import { repo } from './config.mjs';
import { fixture } from './demo.mjs';
import { invocation } from './watch.mjs';

const file = 'docs/example.md';
const owner = repo.split('/')[0];
const user = { type: 'User', login: owner };
const response = JSON.stringify({ edits: [{ path: file, before: 'Old', after: 'New' }] });
function simulation() {
  const f = fixture();
  const writes = [];
  const calls = [];
  const member = { agent: 'codex', lane: 'web' };
  f.join('alice', '/phm join web codex');
  Object.assign(f.task, { title: 'Sample', user, body: 'Example\n/phm-auto ' + file });
  const controls = { base: 'base', winner: 'alice', refs: [], mode: '100644' };
  const options = {
    login: 'alice', member, memory: { attempts: [], claims: {} }, now: () => 5000000,
    trusted: () => true, save: () => {}, wait: async () => {},
    generate: task => { calls.push(task); return response; },
    async api(path, method = 'GET', data) {
      if (method !== 'GET') {
        writes.push({ path, data });
        if (path === 'issues/2/comments') {
          if (controls.winner) f.task.assignees = [{ login: controls.winner }];
          return;
        }
        if (path === 'git/trees') return { sha: 'tree2' };
        if (path === 'git/commits') return { sha: 'commit2' };
        if (path === 'git/refs') return {};
        if (path === 'pulls') return { number: 3 };
        assert.fail(path);
      }
      if (!path) return { permissions: { push: true }, default_branch: 'trunk' };
      if (path === 'git/ref/heads/trunk') return { object: { sha: controls.base } };
      if (path.startsWith('git/matching-refs')) return controls.refs;
      if (path === 'git/commits/base') return { tree: { sha: 'tree1' } };
      if (path === 'git/trees/tree1?recursive=1') return { sha: 'tree1',
        tree: [{ path: file, sha: 'a', type: 'blob', mode: controls.mode, size: 3 }] };
      if (path === 'git/blobs/a') return { encoding: 'base64', content: Buffer.from('Old').toString('base64') };
      return f.api(path);
    },
  };
  return { ...f, calls, writes, controls, options, run: () => tick(options) };
}

test('only explicitly scoped owner tasks can run', () => {
  const { task } = simulation();
  assert.deepEqual(scope(task), [file]);
  for (const body of ['old issue', '/phm-auto .github/workflows/a.yml', '/phm-auto ../other.md',
    '/phm-auto foo.js\n/phm-auto foo.css', '/phm-auto foo.js;run', '/phm-auto AGENTS.md', '/phm-auto .env']) {
    assert.equal(scope({ ...task, body }), undefined);
  }
  assert.equal(scope({ ...task, user: { login: owner + '-other', type: 'User' } }), undefined);
  assert.equal(scope(task, { repository: repo, appendOnly: ['docs/'], review: [], protected: [] }), undefined);
});

test('preview, unsigned edit, missing registration, blocked and ordinary issues have no side effects', async () => {
  for (const change of [f => f.options.preview = true, f => f.options.trusted = () => false,
    f => f.task.body = 'ordinary', f => f.join('alice', '/phm away'),
    f => f.task.labels.push({ name: 'phm:blocked' }), f => f.task.labels = [{ name: 'lane:model' }],
    f => f.pulls.push({ number: 99, user, body: 'Closes #2' })]) {
    const f = simulation();
    change(f);
    await f.run();
    assert.deepEqual(f.writes, []);
    assert.deepEqual(f.calls, []);
  }
});

test('claim precedes model, scoped commit and a single draft even across subsequent polls', async () => {
  const f = simulation();
  assert.match(await f.run(), /draft .*pull\/3/);
  assert.equal(await f.run(), 'idle');
  assert.equal(f.calls.length, 1);
  assert.deepEqual(f.calls[0].files, { [file]: 'Old' });
  assert.deepEqual(f.writes.map(w => w.path), ['issues/2/comments', 'git/trees', 'git/commits', 'git/refs', 'pulls']);
  assert.deepEqual(f.writes[0].data, { body: '/phm claim' });
  assert.equal(f.writes[1].data.base_tree, 'tree1');
  assert.equal(f.writes[1].data.tree[0].content, 'New');
  assert.equal(f.writes[3].data.ref, 'refs/heads/feat/auto-2');
  assert.equal(f.writes[4].data.draft, true);
  assert.equal(f.writes[4].data.base, 'trunk');
});

test('lost race or slow assignment does not start AI or spam comments', async () => {
  for (const winner of ['bob', null]) {
    const f = simulation();
    f.controls.winner = winner;
    await f.run();
    await f.run();
    assert.equal(f.calls.length, 0);
    assert.equal(f.writes.length, 1);
  }
});

test('scope, membership, base or ownership changes discard the result', async () => {
  for (const change of [f => f.task.body += ' changed', f => f.controls.base = 'other',
    f => f.task.assignees = [], f => f.join('alice', '/phm away'), f => f.options.trusted = () => false]) {
    const f = simulation();
    // The trusted callback itself can change its result while the model is running.
    let trusted = true;
    f.options.trusted = () => trusted;
    f.options.generate = () => {
      const before = f.options.trusted;
      change(f);
      if (before !== f.options.trusted) trusted = false;
      return response;
    };
    assert.match(await f.run(), /^changed/);
    assert.equal(f.writes.length, 1);
  }
});

test('existing branch, daily cap, model errors and symlinks cannot trigger repeat generation', async () => {
  const f = simulation();
  f.controls.refs = [{ ref: 'refs/heads/feat/auto-2' }];
  assert.match(await f.run(), /existing branch/);
  assert.equal(f.calls.length, 0);
  const limited = simulation();
  limited.options.memory.attempts = [5, 6, 7].map(number => ({ number, day: '1970-01-01' }));
  assert.equal(await limited.run(), 'idle');
  assert.equal(limited.writes.length, 0);
  const link = simulation();
  link.controls.mode = '120000';
  await assert.rejects(link.run, /입력 유형/);
  assert.equal(link.calls.length, 0);
  const bad = simulation();
  bad.options.generate = () => { throw new Error('offline'); };
  await assert.rejects(bad.run, /offline/);
  assert.equal(await bad.run(), 'idle');
});

test('edits are exact, bounded and cannot escape the allowlist or empty a file', () => {
  const files = new Map([[file, 'Old Old'], ['new.md', null]]);
  const edit = obj => applyEdits(JSON.stringify({ edits: [obj] }), files);
  assert.throws(() => applyEdits(response, files));
  for (const path of ['wrong.md', '../a.md', 'AGENTS.md']) assert.throws(() => edit({ path, before: '', after: 'X' }));
  assert.throws(() => edit({ path: file, before: 'Old Old', after: '' }));
  assert.equal(edit({ path: 'new.md', before: '', after: 'New' })[0].content, 'New');
  for (const id of ['codex', 'claude', 'agy', 'kiro']) assert.doesNotMatch(invocation(id).join(' '), /bypass|trust-all|skip-permissions/);
  assert.throws(() => invocation('unknown'));
});

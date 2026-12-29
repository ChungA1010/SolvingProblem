import assert from 'node:assert/strict';
import test from 'node:test';
import { applyEdits, checkComment, scope, tick } from './automatic.mjs';
import { teamControls } from './team.mjs';
import { project, repo } from './config.mjs';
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

const ownerPost = body => ({ user, author_association: 'OWNER', body, created_at: 'today', updated_at: 'today' });
const roleRow = lane => '| ' + String.fromCharCode(96) + 'Alice' + String.fromCharCode(96) + ' | ' + lane + ' | task |';
const analysis = { finding: '2장', evidence: '1 + 1 = 2', limitations: '실행 필요' };

function assigned(t, lane = 'web') {
  if (!project.teamRoster) {
    project.teamRoster = 123;
    t.after(() => { delete project.teamRoster; });
  }
  const f = simulation();
  f.options.teamMode = true;
  f.options.member.lane = lane;
  const table = { ...ownerPost(roleRow(lane)), id: project.teamRoster };
  f.messages.push(table);
  f.join('alice', '/phm join ' + lane + ' codex');
  f.task.labels = [{ name: 'lane:' + lane }];
  f.task.assignees = [{ login: 'ALICE' }];
  const comments = [];
  if (lane !== 'web') {
    f.task.body = '/phm-check ' + file;
    f.options.generate = task => { f.calls.push(task); return JSON.stringify(analysis); };
    const original = f.options.api;
    f.options.api = async (path, method, data) => {
      if (path.startsWith('issues/2/comments?')) return comments;
      const result = await original(path, method, data);
      if (path === 'issues/2/comments') {
        comments.push({ user: { login: 'Alice' }, ...data });
        return { id: 90 };
      }
      return result;
    };
  }
  return { ...f, table, comments };
}

test('only the configured owner table and exact unedited owner controls count', () => {
  const table = { ...ownerPost(roleRow('web')), id: 42 };
  const pause = ownerPost('/phm pause-team');
  const resume = ownerPost('/phm resume-team');
  const state = (...extra) => teamControls([table, ...extra], 42);
  assert.equal(state().roles.get('alice'), 'web');
  assert.equal(teamControls([table], 43).roles.size, 0);
  assert.equal(state({ ...pause, author_association: 'COLLABORATOR' }).paused, false);
  assert.equal(state(pause, { ...resume, user: { type: 'User', login: owner + 'x' } }).paused, true);
  assert.equal(state(pause, { ...resume, updated_at: 'later' }).paused, true);
  assert.equal(state(pause, ownerPost('notes\n/phm resume-team')).paused, true);
  assert.equal(state(pause, resume).paused, false);
  assert.equal(state(table).roles.get('alice'), null);
});

test('team mode drains assignments in order without claiming or repeating and respects the UTC cap', async t => {
  const f = assigned(t);
  for (const number of [3, 4, 5]) f.tasks.push({ ...f.task, number });
  for (const n of [2, 3, 4]) assert.match(await f.run(), /^draft /);
  assert.equal(await f.run(), 'daily limit');
  f.options.now = () => 90000000;
  assert.match(await f.run(), /^draft /);
  assert.equal(await f.run(), 'idle');
  assert.deepEqual(f.calls.map(c => c.number), [2, 3, 4, 5]);
  assert.ok(f.writes.every(w => !w.path.startsWith('issues/')));
});

test('unassigned, multiple, different, common, unsigned, paused or unlisted work cannot be taken', async t => {
  for (const change of [f => f.task.assignees = [], f => f.task.assignees.push({ login: 'bob' }),
    f => f.task.assignees[0].login = 'bob', f => f.table.id++, f => f.table.updated_at = 'later',
    f => f.task.labels[0].name = 'lane:any', f => f.table.body = roleRow('model'),
    f => f.messages.push(ownerPost('/phm pause-team')), f => f.task.body = '/phm-check ' + file,
    f => f.task.body += '\n/phm-check docs/x.md', f => f.task.body = 'manual',
    f => f.task.labels.push({ name: 'phm:blocked' }), f => f.pulls.push({ user, body: 'Fixes #2' })]) {
    const f = assigned(t);
    change(f);
    await f.run();
    assert.deepEqual([f.writes, f.calls], [[], []]);
  }
});

test('review lanes can publish only a static issue comment and recognize it after a restart', async t => {
  for (const lane of ['model', 'docs']) {
    const f = assigned(t, lane);
    f.task.body = '/phm-auto ' + file;
    assert.match(await f.run(), /^manual/);
    f.task.body = '/phm-check ' + file;
    assert.match(await f.run(), /report .*issues\/2#issuecomment-90/);
    assert.equal(f.calls[0].check, true);
    assert.match(f.comments[0].body, /수행하지 않았습니다/);
    f.options.memory = { attempts: [] };
    assert.equal(await f.run(), 'idle');
    assert.equal(f.calls.length, 1);
    assert.deepEqual(f.writes.map(w => w.path), ['issues/2/comments']);
  }
});

test('owner pause and resume work and in-flight revocation discards a report', async t => {
  for (const change of [f => f.messages.push(ownerPost('/phm pause-team')), f => f.task.assignees = [],
    f => f.table.body = roleRow('web'), f => f.join('alice', '/phm away'),
    f => f.comments.push({ user: { login: 'alice' }, body: checkComment(JSON.stringify(analysis), 'base') })]) {
    const f = assigned(t, 'docs');
    f.messages.push(ownerPost('/phm pause-team'));
    assert.equal(await f.run(), 'paused');
    assert.equal(f.calls.length, 0);
    f.messages.push(ownerPost('/phm resume-team'));
    f.options.generate = () => { change(f); return JSON.stringify(analysis); };
    assert.match(await f.run(), /^changed/);
    assert.deepEqual(f.writes, []);
  }
});

test('reject edits, extra fields and unsafe or unbounded report text', () => {
  assert.throws(() => checkComment(response, 'base'));
  assert.throws(() => checkComment(JSON.stringify({ ...analysis, edits: [] }), 'base'));
  for (const finding of ['@team', 'https://example.org', '<img>', 'ok\n/phm claim', 'x'.repeat(2000), '']) {
    assert.throws(() => checkComment(JSON.stringify({ ...analysis, finding }), 'base'));
  }
});

test('an unverified candidate cannot block the next verified assignment', async t => {
  const f = assigned(t);
  f.options.trusted = issue => issue.number === 3;
  f.tasks.push({ ...f.task, number: 3 });
  assert.match(await f.run(), /^draft /);
  assert.equal(await f.run(), 'unverified #2');
  assert.deepEqual(f.calls.map(c => c.number), [3]);
});

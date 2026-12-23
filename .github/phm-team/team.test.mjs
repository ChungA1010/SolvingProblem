import assert from 'node:assert/strict';
import test from 'node:test';
import { briefing, handle, initialize, laneOf, roster } from './team.mjs';
import { fixture, issue } from './demo.mjs';

test('setup is repeatable, creating labels once and reusing the hub', async () => {
  const { api, writes } = fixture();
  assert.equal((await initialize(api)).number, 1);
  const count = writes.length;
  assert.equal(count, 6);
  await initialize(api);
  assert.equal(writes.length, count);
});

test('initialization creates a single hub when none exists and rejects ambiguity', async () => {
  const { api } = fixture();
  let created;
  const clean = async (path, method, data) => {
    if (path.startsWith('issues?')) return [];
    if (path === 'issues' && method === 'POST') return (created = data);
    return api(path, method, data);
  };
  await initialize(clean);
  assert.deepEqual(created.labels, ['phm:team']);
  assert.match(created.body, /\/phm join web codex/);
  await assert.rejects(() => briefing(async () => [issue(1), issue(2)], 'alice'), /여러 개/);
});

test('a manual assignment during claim preserves the other person and rolls back only the caller', async () => {
  const { api, task, event, join } = fixture();
  join('alice', '/phm join web codex');
  const competing = async (path, method, data) => {
    if (path.endsWith('/assignees') && method === 'POST') task.assignees.push({ login: 'bob' });
    return api(path, method, data);
  };
  const reply = await handle(competing, event('alice', '/phm claim'));
  assert.match(reply, /단일 담당자/);
  assert.deepEqual(task.assignees, [{ login: 'bob' }]);
});

test('a fork PR cannot suppress a work item and away participants stay idle', async () => {
  const { api, pulls, join } = fixture();
  join('alice', '/phm join web codex');
  pulls.push({ number: 5, body: 'Refs #2', user: { login: 'bob' },
    head: { repo: { full_name: 'bob/fork' } }, base: { repo: { full_name: 'team/repo' } } });
  assert.equal((await briefing(api, 'alice')).kind, 'claim');
  join('alice', '/phm away');
  pulls[0].requested_reviewers = [{ login: 'alice' }];
  assert.equal((await briefing(api, 'alice')).kind, 'idle');
});

test('replaying participation comments respects away, handles pagination and ignores outsiders', async () => {
  const { api, join, messages } = fixture();
  join('Alice', '/phm join web codex');
  join('outsider', '/phm join web claude', 'NONE');
  assert.deepEqual([...roster(messages).keys()], ['alice']);
  for (let i = 0; i < 98; i++) join('bob', 'hello');
  join('alice', '/phm away');
  assert.equal((await briefing(api, 'alice')).members.size, 0);
  join('alice', '/phm join model agy');
  assert.equal((await briefing(api, 'alice')).members.get('alice').lane, 'model');
});

test('unrelated issues, PRs and ambiguous lanes do not enter the queue', () => {
  for (const item of [issue(9), issue(9, 'lane:other'), issue(9, 'lane:web', 'lane:model'),
    { ...issue(9, 'lane:web'), state: 'closed' }, { ...issue(9, 'lane:web'), pull_request: {} }]) {
    assert.equal(laneOf(item), undefined);
  }
});

test('no writer privileges, no enrollment, wrong role and malformed comments cannot claim', async () => {
  const { api, join, writes, say, event } = fixture();
  join('guest', '/phm join web codex');
  join('alice', '/phm join model codex');
  await say('guest', '/phm claim');
  await say('bob', '/phm claim');
  await say('alice', '/phm claim');
  await say('alice', '/phm claim\n/phm block');
  await handle(api, { ...event('alice', '/phm claim'), issue: { number: 2, pull_request: {} } });
  assert.equal(writes.length, 0);
});

test('serialized competing claims re-read the assignee, allow handoff and do not steal work', async () => {
  const { task, join, event, api, say } = fixture();
  join('Alice', '/phm join web codex');
  join('Bob', '/phm join web claude');
  const stale = event('Bob', '/phm claim');
  await say('Alice', '/phm claim');
  await handle(api, stale);
  await say('Bob', '/phm release other');
  await say('Alice', '/phm release');
  assert.deepEqual(task.assignees, [{ login: 'Alice' }]);
  await say('Alice', '/phm release Reproduce on mobile');
  await say('Bob', '/phm claim');
  assert.deepEqual(task.assignees, [{ login: 'Bob' }]);
});

test('blocking preserves ownership until the same writer resumes', async () => {
  const { join, api, say } = fixture();
  join('alice', '/phm join web codex');
  await say('alice', '/phm claim');
  await say('alice', '/phm block Need reproducible case');
  await say('bob', '/phm resume');
  await say('alice', '/phm release blocked');
  assert.equal((await briefing(api, 'alice')).kind, 'idle');
  await say('alice', '/phm resume');
  assert.equal((await briefing(api, 'alice')).kind, 'work');
});

test('requested cross-review outranks own work, then own role, then shared work', async () => {
  const { api, tasks, pulls, join, say, task } = fixture();
  join('alice', '/phm join web codex');
  tasks.unshift(issue(4, 'lane:any'));
  const next = () => briefing(api, 'Alice');
  assert.equal((await next()).next.number, 2);
  await say('Alice', '/phm claim');
  pulls.push({ number: 7, user: { login: 'alice' }, requested_reviewers: [{ login: 'Alice' }] });
  assert.equal((await next()).kind, 'work');
  pulls.push({ number: 8, user: { login: 'bob' }, requested_reviewers: [{ login: 'Alice' }] });
  assert.equal((await next()).kind, 'review');
  pulls.pop();
  pulls[0].body = 'Closes #2';
  assert.equal((await next()).next.number, 4);
  task.assignees = [];
  await say('Alice', '/phm claim');
  assert.equal(task.assignees.length, 0);
});

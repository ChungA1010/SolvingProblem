import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import test from 'node:test';
import { exportKit } from './export.mjs';

// Installed only in a temporary directory. No GitHub access, model subscription or real worktree.
function fakeCLI() {
  const fs = require('node:fs');
  const send = value => console.log(JSON.stringify(value));
  const input = () => JSON.parse(fs.readFileSync(0, 'utf8'));
  if (process.argv[1].endsWith('/claude')) {
    if (process.argv.includes('--version')) return send('test');
    const { task } = input();
    fs.appendFileSync(__dirname + '/calls', task.number + '\n');
    // Stop from the test process while #4 is in flight.
    if (task.number === 4) {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 15000);
      fs.writeFileSync(__dirname + '/not-cancelled', 'unexpected');
    }
    return send({ finding: '검토', evidence: '근거', limitations: '실행 필요' });
  }
  const url = process.argv[5].replace(/^repos\/fixture\/demo\/?/, '');
  const author = { type: 'User', login: 'fixture' };
  const team = { type: 'User', login: 'tester' };
  const make = number => ({ number, title: 'Check', body: '/phm-check docs/sample.md', state: 'open',
    labels: [{ name: 'lane:model' }], assignees: [team], user: author, author });
  if (url === 'user') return send(team);
  if (url === '') return send({ permissions: { push: true }, has_issues: true, default_branch: 'trunk' });
  if (url === 'graphql') return send({ data: { repository: { issue: make(input().variables.n) } } });
  if (url.startsWith('issues?state=open&labels')) return send([{ number: 1 }]);
  if (url.startsWith('issues/1/comments')) return send([
    { user: author, id: 33, created_at: '1', updated_at: '1', author_association: 'OWNER',
      body: '| ' + String.fromCharCode(96) + 'tester' + String.fromCharCode(96) + ' | model | test |' },
    { user: team, author_association: 'COLLABORATOR', body: '/phm join model claude' },
  ]);
  if (url.startsWith('issues?')) return send([2, 3, 4, 5].map(make));
  if (url.startsWith('pulls?')) return send([]);
  if (/^issues\/\d+\/comments/.test(url)) {
    if (process.argv[7] === 'GET') return send([]);
    if (!input().body.startsWith('<!-- phm-static-check-v1 -->')) throw Error(url);
    fs.appendFileSync(__dirname + '/published', url + '\n');
    return send({ id: 55 });
  }
  if (url === 'git/ref/heads/trunk') return send({ object: { sha: 'base' } });
  if (url === 'git/commits/base') return send({ tree: { sha: 'root' } });
  if (url === 'git/trees/root?recursive=1') return send({ tree: [
    { path: 'docs/sample.md', type: 'blob', mode: '100644', size: 3, sha: 'sample' },
  ] });
  if (url === 'git/blobs/sample') return send({ encoding: 'base64', content: 'YWJj' });
  throw Error(url);
}

test('real detached loop drains two checks, blocks a second start and honors stop during the third', {
  skip: process.platform === 'win32', timeout: 60000,
}, async t => {
  const root = mkdtempSync(join(tmpdir(), 'phm-queue-'));
  const cwd = join(root, 'kit');
  const env = { PATH: [root, dirname(process.execPath), process.env.PATH].join(':'), HOME: root };
  const run = (file, ...args) => execFileSync(file, args, { cwd, env, encoding: 'utf8', timeout: 10000, stdio: 'pipe' });
  const watch = (...args) => run(process.execPath, '.github/phm-team/watch.mjs', ...args);
  const read = name => existsSync(join(root, name)) ? readFileSync(join(root, name), 'utf8') : '';
  const until = async condition => {
    const end = Date.now() + 45000;
    while (!condition()) {
      if (Date.now() > end) assert.fail(read('kit/.git/phm-watch.log'));
      await sleep(60);
    }
  };
  t.after(() => rmSync(root, { force: true, recursive: true }));
  exportKit('fixture/demo', cwd);
  const path = join(cwd, '.github/phm-team/project.json');
  writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path)), teamRoster: 33 }));
  for (const name of ['gh', 'claude']) {
    writeFileSync(join(root, name), '#!/usr/bin/env node\n(' + fakeCLI.toString() + ')();\n', { mode: 0o700 });
  }
  run('git', 'init', '-q');
  run('git', 'remote', 'add', 'origin', 'https://github.com/fixture/demo.git');
  assert.match(watch('plan'), /tester.*model/);
  try {
    assert.match(watch('start', '--team'), /자동 작업 시작/);
    assert.match(watch('start', '--team'), /이미 실행/);
    assert.match(watch('status'), /실행 중.*team.*tester/);
    await until(() => read('calls').includes('4\n'));
  } finally {
    watch('stop');
  }
  await until(() => read('kit/.git/phm-watch.log').includes('대기 종료'));
  assert.match(watch('status'), /^중지됨/);
  assert.equal(read('not-cancelled'), '');
  assert.equal(read('calls'), '2\n3\n4\n');
  assert.equal(read('published'), 'issues/2/comments\nissues/3/comments\n');
});

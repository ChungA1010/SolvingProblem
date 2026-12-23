import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { repo, validate, verifyOrigin } from './config.mjs';
import { inspect } from './doctor.mjs';
import { classify } from './policy.mjs';
import { exportKit } from './export.mjs';
import { fixture } from './demo.mjs';
import { initialize } from './team.mjs';

const rules = { repository: repo, protected: ['data/', 'locked.txt'], appendOnly: ['runs/'], review: ['spec/'] };
const evaluate = (path, status = 'A') => classify(path, status, rules, new Set(['runs/known']));

test('origin must identify this GitHub repository', () => {
  for (const prefix of ['https://github.com/', 'git@github.com:', 'ssh://git@github.com/']) verifyOrigin(prefix + repo + '.git');
  assert.throws(() => verifyOrigin('https://github.com/' + repo + '-other'));
  assert.throws(() => verifyOrigin('https://example.org/' + repo));
  assert.throws(() => validate({ ...rules, repository: '../x' }));
  assert.throws(() => validate({ ...rules, appendOnly: ['output'] }));
});

test('preserve exact paths and existing archives including new nested files', () => {
  for (const status of ['A', 'M', 'D', 'T']) {
    for (const path of ['data', 'data/a', 'locked.txt', 'runs/known/파일 1', '.env', 'dir/.env.local']) {
      assert.equal(evaluate(path, status), 'deny', path);
    }
  }
  assert.equal(evaluate('runs/file'), 'deny');
  assert.equal(evaluate('runs/new/result.json'), 'review');
  assert.equal(evaluate('spec/개요.md'), 'review');
  for (const path of ['data-test/a', 'locked.txt.bak', 'dir/.env.example']) assert.equal(evaluate(path), 'allow');
});

test('read-only onboarding reports waiting, missing labels, denied access and explicit Kiro enrollment', async () => {
  const f = fixture();
  const api = async path => path ? f.api(path) : { permissions: { push: true }, has_issues: true, default_branch: 'trunk' };
  await assert.rejects(() => inspect(api, 'alice'), /라벨 누락/);
  await initialize(f.api);
  const count = f.writes.length;
  await assert.rejects(() => inspect(async () => ({}), 'alice'), /쓰기 권한/);
  assert.match(await inspect(api, 'alice'), /역할 지정 대기/);
  f.join('alice', '/phm join docs kiro');
  assert.match(await inspect(api, 'Alice'), /docs\/kiro/);
  assert.equal(f.writes.length, count);
});

test('export is isolated, usable and refuses to overwrite an existing folder', t => {
  const tmp = mkdtempSync(join(tmpdir(), 'team-check-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const cwd = join(tmp, 'kit');
  const target = ['example', 'fixture-' + Date.now()].join('/');
  const files = exportKit(target, cwd);
  assert.throws(() => exportKit(target, cwd), /EEXIST/);
  for (const path of files) {
    const body = readFileSync(join(cwd, path), 'utf8');
    assert.ok(!body.includes('github.com/' + repo + '/') && !body.includes("github.repository == '" + repo + "'"), path);
  }
  const git = (...args) => execFileSync('git', args, { cwd, stdio: 'pipe' });
  git('init', '-q');
  git('remote', 'add', 'origin', 'https://github.com/' + target);
  const run = (...args) => execFileSync(process.execPath, args, { cwd, stdio: 'pipe' });
  run('.github/phm-team/doctor.mjs', '--offline');
  // Exercise the real index, including a renamed file with non-ASCII characters.
  writeFileSync(join(cwd, '.github/phm-team/project.json'), JSON.stringify({ ...rules, repository: target }));
  writeFileSync(join(cwd, 'locked.txt'), 'sample');
  git('add', 'locked.txt');
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgSign=false', 'commit', '-qm', 'test');
  git('mv', 'locked.txt', '변경 파일');
  assert.throws(() => run('.github/phm-team/policy.mjs', '--staged'), e =>
    e.status === 1 && e.stdout.toString().includes('locked.txt'));
});

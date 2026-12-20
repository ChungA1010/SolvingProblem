import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';

const script = fileURLToPath(new URL('./harness.mjs', import.meta.url));

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'phm-web-harness-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const cwd = join(root, 'repo');
  const state = join(root, 'artifacts');
  mkdirSync(join(cwd, 'ui-redesign', 'home'), { recursive: true });
  mkdirSync(state);
  const style = join(cwd, 'ui-redesign', 'home', 'home.css');
  writeFileSync(style, '.home { color: navy; }\n');

  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();
  git('init', '--quiet');
  git('add', '.');
  git('-c', 'user.name=PHM test', '-c', 'user.email=phm-test@example.invalid',
    '-c', 'commit.gpgsign=false', 'commit', '--quiet', '-m', 'Baseline');
  const base = git('rev-parse', 'HEAD');

  const run = (operation, detail = base) => execFileSync(
    process.execPath, [script, operation, state, detail], { cwd, encoding: 'utf8', stdio: 'pipe' },
  );
  return { cwd, style, git, run, state };
}

test('an allowed web change round-trips as a staged patch on the original base', t => {
  const { style, git, run } = fixture(t);
  writeFileSync(style, '.home { color: teal; }\n');
  assert.match(run('capture'), /ui-redesign\/home\/home.css/);
  assert.throws(() => run('apply'), /checkout is not clean/);
  git('restore', '--staged', '--worktree', 'ui-redesign/home/home.css');
  run('apply');
  assert.match(readFileSync(style, 'utf8'), /color: teal/);
  assert.equal(git('diff', '--cached', '--name-only'), 'ui-redesign/home/home.css');
});

test('a candidate cannot include automation files or target a different base', t => {
  const { cwd, run } = fixture(t);
  mkdirSync(join(cwd, '.github'));
  writeFileSync(join(cwd, '.github', 'unauthorized.yml'), 'name: unauthorized\n');
  assert.throws(() => run('capture'), /Expected 1–40 web source/);
  assert.throws(() => run('capture', '0000000000000000000000000000000000000000'), /does not match/);
});

test('the publisher rejects an artifact targeting files outside the web scope', t => {
  const { cwd, git, run, state } = fixture(t);
  writeFileSync(join(cwd, 'private.md'), 'outside the web area\n');
  git('add', 'private.md');
  writeFileSync(join(state, 'candidate.patch'), git('diff', '--cached', '--binary') + '\n');
  git('restore', '--staged', 'private.md');
  rmSync(join(cwd, 'private.md'));
  assert.throws(() => run('apply'), /Expected 1–40 web source/);
  assert.equal(git('status', '--porcelain'), '');
});

// Project-specific checks stay out of exportKit's neutral templates.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { issue } from './demo.mjs';
import { scope } from './automatic.mjs';
import { referencesFor, checkReferences } from './context.mjs';
import { project, repo } from './config.mjs';
import { classify } from './policy.mjs';

const lab = 'ui-redesign/lab-3d/';
const guide = 'docs/project/operations.md';
const work = paths => scope({
  ...issue(1, 'lane:web'),
  user: { type: 'User', login: repo.split('/')[0] },
  body: '/phm-auto ' + paths.join(' '),
});

test('factory, expert and home tasks receive the relevant learning goals', () => {
  const factory = referencesFor(['ui-redesign/factory/game.html']);
  assert.ok(factory.includes('docs/project/learning.md'));
  assert.ok(!factory.includes(guide));
  const expert = referencesFor([lab + 'expert.js']);
  for (const doc of [guide, 'docs/project/learning.md', 'docs/project/scope.md', 'docs/reports/mrr.md']) {
    assert.ok(expert.includes(doc), doc);
  }
  assert.ok(referencesFor(['ui-redesign/index.html']).includes(guide));
  assert.ok(!referencesFor(['ui-redesign/lab-sim/index.html']).includes(guide));
});

test('a normal UI edit stays eligible while model and evidence edits require human review', () => {
  const ui = lab + 'expert.js';
  assert.deepEqual(work([ui]), [ui]);
  for (const path of [lab + 'tool-model.js', lab + 'expert-sim.js', guide]) {
    assert.equal(classify(path, 'M', project, new Set()), 'review');
    assert.equal(work([ui, path]), undefined);
  }
});

test('all mapped CMP references combined fit the read-only budget', () => {
  const paths = ['ui-redesign/index.html', lab + 'expert.js', 'src/cmp_ml/api.py'];
  const refs = referencesFor(paths);
  assert.deepEqual(new Set(refs), new Set(Object.keys(project.references)));
  const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
  checkReferences(Object.fromEntries(refs.map(path => [path, read(path)])));
});

// The strategy runner of the expert console (../expert-sim.js) on the tool model (../tool-model.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const Tool = require('../tool-model.js');
const S = require('../expert-sim.js');

const run = (strategy, seed = 3, noise) => S.run({ Tool, seed, noise, strategy });

test('a run is 24 wafers, and measuring every k-th wafer measures 24 / k of them', () => {
  for (const [period, n] of [[1, 24], [2, 12], [3, 8], [5, 4], [0, 0]]) {
    const r = run({ period });
    assert.equal(r.history.length, 24);
    assert.equal(r.summary.measures, n, `period ${period}`);
  }
});

test('gain 0 keeps the recipe time, so the run equals its own baseline', () => {
  const r = run({ gain: 0 });
  assert.ok(r.history.every(h => h.seconds === S.C.startTime && h.removal === h.baseline.removal));
});

test('without noise the first wafer after a rest is 2.76 % faster, and "shorten" takes 2.7 % off its time', () => {
  const plain = run({ gain: 0, scenario: 'mid' }, 1, false), cut = run({ gain: 0, scenario: 'mid', afterRest: 'shorten' }, 1, false);
  const at = (r, n) => r.history[n - 1];
  assert.ok(Math.abs(at(plain, 7).mrr / at(plain, 6).mrr - 1.0276) < 0.001);
  assert.equal(at(cut, 7).seconds, Math.round(S.C.startTime * S.C.restCut));
  assert.equal(at(cut, 8).seconds, S.C.startTime);
});

test('a dummy wafer takes the jump after a rest: no product wafer counts as rested, and it costs points', () => {
  const r = run({ scenario: 'high', afterRest: 'dummy' });
  assert.equal(r.summary.dummies, 4);
  assert.equal(r.summary.restWafers, 0);
  assert.equal(r.events.filter(e => e.kind === 'rest').length, 4);
});

test('the pad is changed when its usage reaches the chosen share of the record, and that costs points', () => {
  const r = run({ padAt: 0.6 });
  assert.equal(r.summary.pads, 1);
  const n = r.events.find(e => e.kind === 'pad').n;
  assert.ok(r.history[n - 1].padIsNew && r.history[n - 1].padShare < 0.05);
  const P = S.C.points, s = r.summary;
  assert.equal(s.score, s.ok * P.ok - s.measures * P.measure - s.pads * P.pad - s.dummies * P.dummy);
});

test('the same seed gives the same tool luck: one strategy run twice gives the same result', () => {
  assert.deepEqual(run({ period: 2, gain: 0.5 }).history, run({ period: 2, gain: 0.5 }).history);
});

// The strategy runner of the expert console (../expert-sim.js) on the tool model (../tool-model.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const Tool = require('../tool-model.js');
const S = require('../expert-sim.js');

const run = (strategy, seed = 3, noise) => S.run({ Tool, seed, noise, strategy });
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);

test('a run is 24 wafers, and measuring every k-th wafer measures floor(24 / k) of them', () => {
  for (const period of [0, 1, 2, 5, 7, 12]) {
    const r = run({ period });
    assert.equal(r.history.length, 24);
    assert.equal(r.summary.measures, period ? Math.floor(24 / period) : 0, `period ${period}`);
  }
});

test('gain 0 keeps the recipe time, so the run equals its own baseline', () => {
  const r = run({ gain: 0 });
  assert.ok(r.history.every(h => h.seconds === S.C.startTime && h.removal === h.baseline.removal));
});

test('a rest of more than 500 s makes the first wafer 2.76 % faster; a shorter one does nothing', () => {
  const long = run({ gain: 0, rests: 1, restMinutes: 40 }, 1, false), short = run({ gain: 0, rests: 1, restMinutes: 5 }, 1, false);
  const n = S.restsAt(1)[0];
  near(long.history[n - 1].mrr / long.history[n - 2].mrr, 1.0276, 0.001, 'after a long rest');
  near(short.history[n - 1].mrr / short.history[n - 2].mrr, 1, 0.001, 'after a short rest');
  assert.equal(long.summary.restWafers, 1); assert.equal(short.summary.restWafers, 0);
});

test('"shorten" takes its share off the time of the wafer after each rest only', () => {
  const r = run({ gain: 0, rests: 2, restCut: 0.05 }, 1, false), at = S.restsAt(2);
  r.history.forEach(h => assert.equal(h.seconds, at.includes(h.n) ? Math.round(S.C.startTime * 0.95) : S.C.startTime));
});

test('a dummy wafer is run after every rest and costs points', () => {
  const r = run({ rests: 4, dummy: true });
  assert.equal(r.summary.dummies, 4); assert.equal(r.summary.restWafers, 0);
});

test('pressure: inside the record the controller is right, outside it the true response (Preston) differs', () => {
  near(S.trueFactor(260), S.modelFactor(260), 1e-12, 'inside');
  assert.ok(S.trueFactor(320) > S.modelFactor(320), 'above the record the tool speeds up more than the model thinks');
  assert.ok(S.trueFactor(220) < S.modelFactor(220), 'below the record it slows down more');
  near(S.trueFactor(S.C.pLow), S.modelFactor(S.C.pLow), 1e-12, 'continuous at the low edge');
  const r = run({ pressure: 320, period: 0, gain: 1 }, 1, false);
  assert.ok(r.history.every(h => h.removal > 1000), 'unmeasured, every wafer is overpolished above the record');
  assert.ok(r.summary.pressureOutside && r.summary.minutes < run({}, 1, false).summary.minutes);
});

test('the pad is changed at the chosen share; usage past the record is flagged', () => {
  const r = run({ padStart: 1.1 });
  assert.ok(r.summary.padBeyond);
  const c = run({ padStart: 0.9, padAt: 1 });
  assert.equal(c.summary.pads, 1);
  assert.ok(c.summary.downMin >= S.C.padSwapMin && c.summary.testWafers === S.C.padTestWafers, 'a change stops the tool and uses test wafers');
});

test('the same seed gives the same tool luck', () => {
  assert.deepEqual(run({ period: 3, gain: 0.7, pressure: 300 }).history, run({ period: 3, gain: 0.7, pressure: 300 }).history);
});

test('the pad wears with polish time, the conditioner by wafer: a higher pressure wears the pad less, the conditioner the same', () => {
  const base = run({}, 1, false), fast = run({ pressure: 320 }, 1, false), last = r => r.history[23];
  assert.ok(last(fast).padAfter < last(base).padAfter);
  assert.ok(Math.abs(last(fast).condShare - last(base).condShare) < 1e-9);
  // recipe time: 24 wafers add 24 x padStep of usage
  const share = Tool.model.padStep * 24 / Tool.model.padUsageSeen;
  assert.ok(Math.abs(last(run({ gain: 0 }, 1, false)).padAfter - (S.DEFAULT.padStart + share)) < 1e-9);
});

test('changing the conditioner lifts MRR by the record coefficient and stops the tool for its break-in', () => {
  const keep = run({ gain: 0, condStart: 0.9 }, 1, false), swap = run({ gain: 0, condStart: 0.9, condAt: 0.9 }, 1, false);
  assert.equal(swap.summary.conds, 1); assert.equal(swap.events.find(e => e.kind === 'cond').n, 1);
  near(swap.history[0].mrr / keep.history[0].mrr, Math.exp(S.C.lamD * 0.9 * S.C.condSeen / 100), 0.002, 'MRR lift');
  assert.equal(swap.summary.downMin - keep.summary.downMin, S.C.condDownMin);
});

test('a change is charged by the share of life it throws away: changing at the record maximum beats changing early or never', () => {
  const avg = strategy => { let t = 0; for (let seed = 1; seed <= 100; seed++) t += run({ padStart: 0.9, condStart: 0.95, ...strategy }, seed).summary.score; return t / 100; };
  const atMax = avg({ padAt: 1, condAt: 1 }), early = avg({ padAt: 0.8, condAt: 0.8 }), never = avg({});
  assert.ok(atMax > early && atMax > never, `at max ${atMax}, early ${early}, never ${never}`);
});

test('past the longest use in the record, wafers start to fail', () => {
  let defects = 0; for (let seed = 1; seed <= 50; seed++) defects += run({ padStart: 1.2 }, seed).summary.defects;
  assert.ok(defects > 0);
  assert.equal(run({ padStart: 0.3 }).summary.defects, 0);
});

test('throughput is wafers per hour of tool time, and slurry follows polish time at the recipe flow', () => {
  const r = run({}, 1, false).summary, fast = run({ pressure: 320 }, 1, false).summary;
  near(r.throughput, 24 / (r.machineMin / 60), 0.06, 'throughput');
  assert.ok(fast.slurryL < r.slurryL && fast.throughput > r.throughput);
});

test('the score is the sum of its parts, and each wafer is ok, over, under or a defect', () => {
  const r = run({ padStart: 1.2, period: 3 });
  assert.equal(r.summary.score, Object.values(r.summary.parts).reduce((a, b) => a + b, 0));
  assert.equal(r.history.filter(h => h.result === 'ok').length, r.summary.ok);
  assert.ok(r.history.every(h => ['ok', 'over', 'under', 'defect'].includes(h.result)));
});

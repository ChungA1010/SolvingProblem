// The expert console game layer (../expert-sim.js) on top of the tool model.
const test = require('node:test');
const assert = require('node:assert/strict');
const Tool = require('../tool-model.js');
const S = require('../expert-sim.js');

const near = (actual, expected, tolerance, what) => assert.ok(Math.abs(actual - expected) <= tolerance, `${what}: ${actual} is not within ${tolerance} of ${expected}`);

function play(game, { seconds = 260, measure = true } = {}) {
  while (game.current()) { game.polish(seconds); game.finish(measure); }
  return game.history;
}

test('24 wafers play through, then current() is null and status says done', () => {
  const game = S.create({ seed: 3, Tool });
  const h = play(game);
  assert.equal(h.length, 24);
  assert.equal(game.current(), null);
  assert.equal(game.status.done, true);
  assert.deepEqual(h.map(r => r.n), Array.from({ length: 24 }, (_, i) => i + 1));
  assert.deepEqual([1, 4, 5, 10, 11, 18, 19, 24].map(n => h[n - 1].chapter), [1, 1, 2, 2, 3, 3, 4, 4]);
  for (const r of h) assert.equal(typeof r.coach, 'string');
});

test('chapter 1 time is locked to 222 s; later chapters clamp to 150..300', () => {
  const game = S.create({ seed: 1, Tool });
  assert.equal(game.current().timeLocked, true);
  game.polish(100); assert.equal(game.finish(true).seconds, 222);
  game.polish(299); assert.equal(game.finish(true).seconds, 222);
  game.polish(222); game.finish(true); game.polish(222); game.finish(true);
  assert.equal(game.current().timeLocked, false);
  game.polish(999); assert.equal(game.finish(true).seconds, 300);
  game.polish(10); assert.equal(game.finish(true).seconds, 150);
});

test('polish twice without finish throws', () => {
  const game = S.create({ seed: 1, Tool });
  game.polish(222);
  assert.throws(() => game.polish(222));
});

test('wafers 11 and 15 are rested and ask for a guess, the others not; rests go into events', () => {
  const game = S.create({ seed: 2, Tool });
  const infos = [];
  while (game.current()) { infos.push(game.current()); game.polish(260); game.finish(true); }
  for (const i of infos) {
    const rest = i.n === 11 || i.n === 15;
    assert.equal(i.rested, rest, `rested on ${i.n}`);
    assert.equal(i.askGuess, rest, `askGuess on ${i.n}`);
  }
  assert.deepEqual(infos[10].rest, { minutes: 40, reason: '교대 시간' });
  assert.deepEqual(game.events, [
    { n: 11, kind: 'rest', minutes: 40, reason: '교대 시간' },
    { n: 15, kind: 'rest', minutes: 60, reason: '정기 점검' },
  ]);
});

test('without noise a rested wafer is 2.76 % faster than the unrested one before it', () => {
  const game = S.create({ seed: 1, Tool, noise: false });
  const h = play(game, { seconds: 222 });
  for (const n of [11, 15]) near(h[n - 1].truth.mrr / h[n - 2].truth.mrr, 1.0276, 0.0007, `wafer ${n}`);
  // first wafer, tool at its mean: ratio = 1 + wear(250 - 166.75) / mu
  near(h[0].truth.mrr, 270 * (1 + Tool.model.wearSlope * (250 - Tool.model.wearRef) / Tool.model.mu), 0.05, 'first wafer mrr');
  assert.match(h[10].coach, /쉬고 난 첫 장/);
});

test('chapter 4 measures at most twice; unmeasured records have shown = null', () => {
  const game = S.create({ seed: 5, Tool });
  const h = play(game, { measure: true });
  const ch4 = h.filter(r => r.chapter === 4);
  assert.deepEqual(ch4.map(r => r.measured), [true, true, false, false, false, false]);
  for (const r of h) {
    if (r.measured) assert.deepEqual(r.shown, r.truth);
    else { assert.equal(r.shown, null); assert.match(r.coach, /측정하지 않아/); }
  }
  assert.match(ch4[5].coach, /예측 범위/);
});

test('summary counts add up and baseline is what 222 s removes on the same wafer', () => {
  const game = S.create({ seed: 9, Tool });
  while (game.current()) { const c = game.current(); game.polish(c.recommended); game.finish(c.n % 3 !== 0); }
  const s = game.summary();
  assert.equal(s.total, 24);
  assert.equal(s.measured + s.unmeasured, 24);
  assert.equal(s.measuredOk + s.unmeasuredOk, s.totalOk);
  assert.equal(s.totalOk, game.history.filter(r => r.truth.ok).length);
  for (const r of game.history) {
    near(r.baseline.removal, r.truth.mrr * 222 / 60, 1, `baseline of ${r.n}`);
  }
});

test('prediction: prior before any measurement, recommended time follows it; pad events and status', () => {
  const game = S.create({ seed: 4, Tool });
  const c = game.current(), m = Tool.model;
  const sd = Math.sqrt(m.q / (1 - m.phi ** 2) + m.r) / m.mu;
  assert.equal(c.prediction.mrr, 270);
  near(c.prediction.high, 270 * (1 + Tool.Z90 * sd), 0.06, 'prior high');
  assert.equal(c.recommended, 222);
  assert.equal(c.measureLeft, null);
  game.polish(222); game.finish(false);
  game.replacePad();
  assert.deepEqual(game.events, [{ n: 2, kind: 'pad' }]);
  assert.equal(game.current().padIsNew, true);
  game.polish(222);
  assert.equal(game.finish(true).padIsNew, true);
  assert.equal(game.status.beyondRecord, false);
  assert.equal(game.C.padUsageSeen, 351);
  near(game.C.restOffset, 0.0276 * m.mu, 1e-12, 'restOffset');
});

test('a pad beyond the record is flagged in status and coach', () => {
  const game = S.create({ seed: 6, Tool });
  const h = play(game);
  assert.equal(game.status.beyondRecord, true);
  assert.ok(h[23].padUsage > 351);
  assert.match(h[23].coach, /기록 범위를 넘었어요/);
  assert.doesNotMatch(h[0].coach, /기록 범위를 넘었어요/);
});

test('the report sentence holds: over 400 games, measuring every wafer with the recommended time beats the recipe time (75 % vs 60 %)', () => {
  let tracked = 0, fixed = 0, n = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const g = S.create({ seed, Tool }); let i;
    while ((i = g.current())) { g.polish(i.recommended); g.finish(true); }
    const s = g.summary(); tracked += s.totalOk; fixed += s.baselineOk; n += s.total;
  }
  assert.equal(Math.round(tracked / n * 100), 75);
  assert.equal(Math.round(fixed / n * 100), 60);
});

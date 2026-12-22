const test = require('node:test');
const assert = require('node:assert/strict');
const {challenge} = require('../microgame-arcade.js');
const landing = require('../head-landing.js');
const pressure = require('../polish-control.js');
const endpoint = require('../endpoint-detection.js');
const controls = require('../polish-microgames.js');
const results = require('../microgame-results.js');
const levels = [1, 3, 5, 7].map(challenge);

test('campaign difficulty steps up every two days, caps on day seven and leaves undated games alone', () => {
  assert.equal(challenge(null), null);
  assert.equal(challenge(undefined), null);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 40].map(day => challenge(day).day), [1, 1, 3, 3, 5, 5, 7, 7, 7]);
  for (const key of ['band', 'sweep', 'pressure', 'flow', 'rinseTime', 'limit', 'stop']) {
    for (let i = 1; i < levels.length; i++) assert.ok(levels[i][key] < levels[i - 1][key], key);
  }
  assert.equal(controls.createRound('rotation').shift, 0);
  assert.equal(landing.createRound().sweep, 2.5);
  assert.equal(endpoint.createRound().tolerance, .5);
});

test('a coarse landing misses on day seven, but both passes through the center still work', () => {
  for (const level of levels) for (let n = 1; n <= 6; n++) {
    const r = landing.createRound(n, false, level);
    const press = x => landing.trigger(landing.advance(r, r.wait + x * r.sweep));
    assert.equal(press(r.center).result, 'precise');
    assert.equal(press(2 - r.center).result, 'precise');
    assert.equal(press(r.center + .06).phase, level.day <= 3 ? 'success' : 'failed');
  }
});

test('pressure preview follows each faster target and the six patterns remain trackable', () => {
  for (const level of levels) for (let i = 0; i < 6; i++) {
    let r = pressure.createRound(1.43 * i, false, level);
    const predicted = pressure.pressurePreview(r).points[8].target;
    assert.ok(Math.abs(pressure.advanceRound(r, .8, false).target - predicted) < 1e-8);
    for (let n = 0; n < 100 && r.phase === 'active'; n++) {
      r = pressure.advanceRound(r, .125, r.pressure + r.speed * .12 < r.target);
    }
    assert.equal(r.phase, 'success', 'day ' + level.day + ', pattern ' + i);
  }
});

for (const kind of ['slurry', 'rotation']) {
  test(kind + ' requires a second adjustment from day three without changing the order', () => {
    for (const level of levels) for (const pct of [50, 75, 88, 100, 121, 150]) for (const wafer of [1, 2]) {
      const recipe = Object.freeze({slurry_c_pct:pct, stage_rotation_pct:pct});
      const r = controls.createRound(kind, wafer, false, recipe, level);
      const target = r.target;
      const position = kind === 'slurry' ? target : (2.95 - target) / 2.25;
      const snap = Math.round(position * 40) / 40;
      controls.setControl(r, snap);
      for (let step = 0; step < 100 && !r.shifted && r.phase === 'active'; step++) controls.advanceRound(r, .1);
      if (level.day >= 3) {
        assert.equal(r.needsCorrection, true);
        assert.ok(r.control >= 0 && r.control <= 1);
        assert.equal(controls.advanceRound({...r}, 20).phase, 'timeout');
        controls.advanceRound(r, .65);
        controls.setControl(r, snap);
        assert.equal(r.needsCorrection, false);
        controls.advanceRound(r, 20);
      }
      assert.equal(r.phase, 'success', 'day ' + level.day + ', recipe ' + pct);
      assert.equal(r.target, target);
      assert.equal(r.recipePct, pct);
    }
    const assisted = controls.createRound(kind, 1, true, {}, challenge(7));
    assert.equal(assisted.shift, 0);
    assert.equal(assisted.timeLimit, Infinity);
  });
}

test('all forty conditioning layouts allow time to move between the three rings', () => {
  for (const level of levels) for (let i = 1; i <= 40; i++) {
    const r = controls.createRound('condition', i, false, {}, level);
    assert.deepEqual(r.zones.map(z => z.passes).sort(), level.passes);
    for (const z of r.zones) {
      controls.setControl(r, z.ring / 4);
      r.contact = true;
      controls.advanceRound(r, z.passes * 1.15 + .15);
      r.contact = false;
      controls.advanceRound(r, .25);
    }
    assert.equal(r.phase, 'success');
    assert.ok(r.elapsed < level.limit);
  }
});

test('short endpoint dips never qualify, and the 0.40 / 0.6 s rule precedes the stop window', () => {
  for (const level of levels) for (let seed = 1; seed <= 100; seed++) {
    const r = endpoint.createRound(seed, false, level);
    assert.ok(r.dips.length >= level.dips && r.dips.length <= 3);
    assert.ok(r.decisionAt > r.endpoint - r.transitionDuration);
    for (let i = 0; i <= 72; i++) assert.ok(endpoint.signalAt(r, r.decisionAt - i / 120) < .4);
    const stop = delay => endpoint.stopRound(endpoint.advanceRound(r, r.decisionAt + delay)).phase;
    assert.equal(stop(-.01), 'failed');
    assert.equal(stop(.30), 'success');
    assert.equal(stop(level.stop + .02), 'failed');
  }
});

test('surface debrief uses the current finishing and damage limits', () => {
  assert.deepEqual(levels.map(l => [l.finish, l.over]), [[82, 5], [86, 5], [89, 4], [92, 3]]);
  const r = {phase:'failed', ridgesLeft:0, good:91, over:3, finishGoal:92, overLimit:3};
  assert.match(results.summarize('surface', r).next, /92%/);
  assert.match(results.summarize('surface', {...r, good:95, over:4}).next, /3%/);
});

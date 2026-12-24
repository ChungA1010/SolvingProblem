/* CMP expert console: runs an operating strategy over 24 wafers on the wafer-to-wafer tool model (tool-model.js).
 *
 * The student does not polish wafer by wafer. They set a strategy (how often to measure, how much to trust the
 * prediction, what to do after the tool stood still, when to change the pad), run it, and compare runs on the
 * same tool luck (seed). Ratios from the tool model are turned into nm/min with `base` (display conversion).
 * The controller in the strategy does not know that the tool rested, as a run-to-run controller in a fab would not:
 * handling the first wafer after a rest is the student's choice.
 * The browser passes `Tool: window.Lab3DTool`; Node tests pass the required module.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LabExpertSim = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const C = Object.freeze({
    base: 270, target: 1000, tol: 0.05, total: 24,
    startTime: 222,            // round(1000 / 270 * 60) s: the recipe time
    restShare: 0.0276,         // first wafer after a rest with no unrecorded wafers between: +2.76 % (team estimate)
    restCut: 0.973,            // "shorten after a rest" takes 2.7 % off the time
    startPadUsage: 180,        // pad usage at the start of the day (record max 351)
    restMinutes: 40,
    // teaching costs, assumed: what a measurement, a pad change and a dummy wafer cost in points
    points: { ok: 10, measure: 2, pad: 15, dummy: 5 },
  });
  const SCENARIOS = Object.freeze({ low: [13], mid: [7, 16], high: [5, 10, 15, 20] });   // wafers that come after a rest
  const DEFAULT = Object.freeze({ period: 1, gain: 1, afterRest: 'none', padAt: null, scenario: 'mid' });
  const r1 = v => Math.round(v * 10) / 10;

  function run(options) {
    const { Tool, seed = 1, noise } = options, s = { ...DEFAULT, ...options.strategy };
    const m = Tool.model, seen = m.padUsageSeen;
    const tool = Tool.create({ seed, noise, padUsage: C.startPadUsage, restOffset: C.restShare * m.mu });
    const prior = Math.sqrt(m.q / (1 - m.phi * m.phi) + m.r) / m.mu;
    const rests = SCENARIOS[s.scenario] || [], history = [], events = [];
    let measures = 0, pads = 0, dummies = 0;
    for (let n = 1; n <= C.total; n++) {
      if (s.padAt && tool.status.padUsage / seen >= s.padAt) { tool.replacePad(); pads++; events.push({ n, kind: 'pad' }); }
      let rested = rests.includes(n);
      if (rested) events.push({ n, kind: 'rest', minutes: C.restMinutes });
      if (rested && s.afterRest === 'dummy') { tool.next({ rested: true }); dummies++; rested = false; }   // the dummy takes the first-wafer jump
      const padIsNew = tool.status.padIsNew;
      const p = tool.predict(tool.status.wafers + 1, { rested: false, afterPadChange: padIsNew });   // the controller does not know about rests
      const ratio = p ? p.ratio : 1, low = p ? p.low : 1 - Tool.Z90 * prior, high = p ? p.high : 1 + Tool.Z90 * prior;
      const recommended = C.target / (ratio * C.base) * 60;
      let seconds = C.startTime + s.gain * (recommended - C.startTime);
      if (rested && s.afterRest === 'shorten') seconds *= C.restCut;
      seconds = Math.round(seconds);
      const w = tool.next({ rested });
      const measured = s.period > 0 && n % s.period === 0;
      if (measured) { tool.observe(w.wafer, w.ratio, { rested: w.rested, afterPadChange: w.afterPadChange }); measures++; }
      const mrr = w.ratio * C.base, removal = mrr * seconds / 60, base = mrr * C.startTime / 60;
      history.push({
        n, seconds, measured, rested, padIsNew: w.afterPadChange, padShare: w.padUsage / seen,
        prediction: { mrr: r1(ratio * C.base), low: r1(low * C.base), high: r1(high * C.base) },
        mrr: r1(mrr), removal: Math.round(removal), ok: Math.abs(removal - C.target) <= C.target * C.tol,
        baseline: { removal: Math.round(base), ok: Math.abs(base - C.target) <= C.target * C.tol },
      });
    }
    const ok = history.filter(h => h.ok).length, P = C.points;
    const summary = {
      ok, total: C.total, baselineOk: history.filter(h => h.baseline.ok).length, measures, pads, dummies,
      restWafers: history.filter(h => h.rested).length, restOk: history.filter(h => h.rested && h.ok).length,
      score: ok * P.ok - measures * P.measure - pads * P.pad - dummies * P.dummy,
    };
    return { strategy: s, seed, history, events, summary };
  }

  return Object.freeze({ C, SCENARIOS, DEFAULT, run });
});

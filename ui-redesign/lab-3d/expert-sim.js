/* CMP expert console: runs an operating strategy over 24 wafers on the wafer-to-wafer tool model (tool-model.js).
 *
 * The student sets a strategy (how often to measure, how much to trust the prediction, how to handle the first wafer
 * after a rest, when to change the pad, the polishing pressure) and a day (rests, starting pad), runs it, and compares
 * runs on the same tool luck (seed). Ratios from the tool model are turned into nm/min with `base`.
 *
 * What comes from the record and what is assumed:
 * - wafer-to-wafer tool state, pad wear, new-pad first wafer: tool-model.js (PHM 2016, A456). Pad usage beyond the
 *   record (share > 1) continues the same linear wear: an extrapolation. Pad and conditioner usage grow with polish
 *   time (in the record the pad counter rises while a wafer polishes).
 * - conditioner (dresser) wear: MRR x exp(-lam_D x usage / 100), lam_D = 0.0186 from the team's fit (PHM/kp_params.json):
 *   about -13 % over a whole conditioner. Changing it lifts MRR back; the controller does not know, measuring does.
 * - first wafer after a rest of more than 500 s: +2.76 % (team estimate); shorter rests: no effect; longer rests do not
 *   make it bigger (the record shows no growth).
 * - pressure: inside the record (251-270) MRR follows (P/270)^0.682, the team's coefficient. Outside, the true response
 *   is ASSUMED to follow Preston (exponent 1) from the edge of the record, while the controller keeps using 0.682.
 *   That mismatch is the point: outside the record the model has no evidence.
 * - the run-to-run controller knows the pressure it set but not that the tool rested.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LabExpertSim = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const C = Object.freeze({
    base: 270, target: 1000, tol: 0.05, total: 24,
    startTime: 222,            // round(1000 / 270 * 60) s: the recipe time at the recipe pressure
    restShare: 0.0276, restMinMinutes: 500 / 60,
    pRef: 270, pLow: 251, sP: 0.682, alphaOut: 1,   // pressure: record range and coefficients
    condSeen: 771.5, condStep: 0.7407, lamD: 0.0186,   // conditioner (dresser): record max usage, usage a wafer adds (median), wear coefficient
    // teaching costs, assumed
    points: { ok: 10, measure: 2, pad: 15, cond: 15, dummy: 5, perMinutes: 2 },   // -1 point for every 2 minutes of polishing
  });
  const DEFAULT = Object.freeze({ period: 1, gain: 1, restCut: 0, dummy: false, padAt: null, pressure: 270, rests: 2, restMinutes: 40, padStart: 0.5, condAt: null, condStart: 0.8 });
  const r1 = v => Math.round(v * 10) / 10;
  const modelFactor = p => Math.pow(p / C.pRef, C.sP);
  function trueFactor(p) {
    if (p > C.pRef) return Math.pow(p / C.pRef, C.alphaOut);
    if (p < C.pLow) return modelFactor(C.pLow) * Math.pow(p / C.pLow, C.alphaOut);
    return modelFactor(p);
  }
  const restsAt = count => Array.from({ length: count }, (_, k) => Math.round((k + 1) * C.total / (count + 1)) + 1);

  function run(options) {
    const { Tool, seed = 1, noise } = options, s = { ...DEFAULT, ...options.strategy };
    const m = Tool.model, seen = m.padUsageSeen;
    const tool = Tool.create({ seed, noise, padUsage: s.padStart * seen, restOffset: C.restShare * m.mu });
    const prior = Math.sqrt(m.q / (1 - m.phi * m.phi) + m.r) / m.mu;
    const assumed = modelFactor(s.pressure), actual = trueFactor(s.pressure);
    const effective = s.restMinutes >= C.restMinMinutes, rests = restsAt(s.rests), history = [], events = [];
    let measures = 0, pads = 0, conds = 0, dummies = 0, seconds_total = 0, cond = s.condStart * C.condSeen;
    const cond0 = cond, dress = () => Math.exp(-C.lamD * (cond - cond0) / 100);   // relative to the start of the day
    const use = seconds => ({ padStep: m.padStep * seconds / C.startTime, cond: C.condStep * seconds / C.startTime });
    for (let n = 1; n <= C.total; n++) {
      if (s.padAt && tool.status.padUsage / seen >= s.padAt) { tool.replacePad(); pads++; events.push({ n, kind: 'pad' }); }
      if (s.condAt && cond / C.condSeen >= s.condAt) { cond = 0; conds++; events.push({ n, kind: 'cond' }); }
      const restHere = rests.includes(n);
      let rested = restHere && effective;
      if (restHere) events.push({ n, kind: 'rest', minutes: s.restMinutes });
      if (restHere && s.dummy) { tool.next({ rested, padStep: use(C.startTime).padStep }); cond += use(C.startTime).cond; dummies++; rested = false; }   // the dummy takes the first-wafer jump
      const padIsNew = tool.status.padIsNew;
      const p = tool.predict(tool.status.wafers + 1, { rested: false, afterPadChange: padIsNew });
      const ratio = (p ? p.ratio : 1) * assumed, low = (p ? p.low : 1 - Tool.Z90 * prior) * assumed, high = (p ? p.high : 1 + Tool.Z90 * prior) * assumed;
      const recipe = C.startTime / assumed, recommended = C.target / (ratio * C.base) * 60;
      let seconds = recipe + s.gain * (recommended - recipe);
      if (restHere) seconds *= 1 - s.restCut;
      seconds = Math.max(60, Math.round(seconds));
      const w = tool.next({ rested, padStep: use(seconds).padStep });
      const measured = s.period > 0 && n % s.period === 0;
      const total = w.ratio * actual * dress();                          // what the wafer really sees
      cond += use(seconds).cond;
      if (measured) { tool.observe(w.wafer, total / assumed, { rested: w.rested, afterPadChange: w.afterPadChange }); measures++; }
      const mrr = total * C.base, removal = mrr * seconds / 60, base = mrr * recipe / 60;
      seconds_total += seconds;
      history.push({
        n, seconds, measured, rested, restHere, padIsNew: w.afterPadChange, padShare: w.padUsage / seen, padAfter: tool.status.padUsage / seen, condShare: cond / C.condSeen, pads, conds,
        prediction: { mrr: r1(ratio * C.base), low: r1(low * C.base), high: r1(high * C.base) },
        mrr: r1(mrr), removal: Math.round(removal), ok: Math.abs(removal - C.target) <= C.target * C.tol,
        baseline: { removal: Math.round(base), ok: Math.abs(base - C.target) <= C.target * C.tol },
      });
    }
    const ok = history.filter(h => h.ok).length, P = C.points, minutes = Math.round(seconds_total / 60);
    const summary = {
      ok, total: C.total, baselineOk: history.filter(h => h.baseline.ok).length, measures, pads, conds, dummies, minutes,
      restWafers: history.filter(h => h.rested).length, restOk: history.filter(h => h.rested && h.ok).length,
      padBeyond: history.some(h => h.padShare > 1), pressureOutside: s.pressure < C.pLow || s.pressure > C.pRef,
      score: ok * P.ok - measures * P.measure - pads * P.pad - conds * P.cond - dummies * P.dummy - Math.round(minutes / P.perMinutes),
    };
    return { strategy: s, seed, history, events, summary };
  }

  return Object.freeze({ C, DEFAULT, run, trueFactor, modelFactor, restsAt });
});

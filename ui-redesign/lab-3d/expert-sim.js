/* CMP expert console: runs an operating strategy over 24 wafers on the wafer-to-wafer tool model (tool-model.js).
 *
 * The student sets a strategy (how often to measure, how much to trust the prediction, how to handle the first wafer
 * after a rest, when to change the pad, the polishing pressure) and a day (rests, starting pad), runs it, and compares
 * runs on the same tool luck (seed). Ratios from the tool model are turned into nm/min with `base`.
 *
 * What comes from the record and what is assumed:
 * - wafer-to-wafer tool state, pad wear, new-pad first wafer: tool-model.js (PHM 2016, A456). Pad usage beyond the
 *   record (share > 1) continues the same linear wear: an extrapolation. Pad usage grows with polish
 *   time (in the record the pad counter rises while a wafer polishes); the conditioner counter does not change during
 *   polishing (99.9 % of rows) and steps once per wafer, so its usage is the same for every wafer.
 *   The record max (pad 351) is about 59 training wafers; with the 1-3 unlisted wafers between them that is about
 *   120-240 real wafers, in line with the 100-400 wafers a pad lasts in industry.
 * - conditioner (dresser) wear: MRR x exp(-lam_D x usage / 100), lam_D = 0.0186 from the team's fit (PHM/kp_params.json):
 *   about -13 % over a whole conditioner. Changing it lifts MRR back; the controller does not know, measuring does.
 * - operating costs (power, test wafers, downtime) come from industry figures; overuse defects are assumed.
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
    // operating costs. Industry figures: a CMP tool draws about 29 kW polishing and 8 kW idle; a new pad is broken in
    // with 20-50 test wafers (20 used here); a new conditioner disk keeps the tool down about 2.5 h.
    // Assumed: 30 min to swap a pad, 2 min of tool time per measurement.
    power: { polish: 29, idle: 8 }, slurryLpm: 0.2,   // slurry flow of the recipe, 200 mL/min
    padSwapMin: 30, padTestWafers: 20, condDownMin: 150, measureMin: 2,
    // ASSUMED: used past the longest use in the record, a pad or a conditioner risks a defect on each wafer
    // (50 % per 100 %p of overuse); in fabs they are changed when removal rate or uniformity falls out of spec.
    overuseRisk: 0.5,
    // teaching score: +10 a good wafer, -2 a measurement, -1 a test or dummy wafer, -1 per 2 min the tool runs or stands, -1 per 5 kWh
    points: { ok: 10, measure: 2, wafer: 1, perMinutes: 2, perKwh: 5 },
    // the record's share of a pad or conditioner mapped onto industry life for display: pad ~250 wafers, disk ~50 h
    industry: { padWafers: 250, padRange: '100~400장', condHours: 50 },
  });
  const DEFAULT = Object.freeze({ period: 1, gain: 1, restCut: 0, dummy: false, padAt: null, pressure: 270, rests: 2, restMinutes: 40, padStart: 0.5, condAt: null, condStart: 0.8 });
  const r1 = v => Math.round(v * 10) / 10;
  const modelFactor = p => Math.pow(p / C.pRef, C.sP);
  function trueFactor(p) {
    if (p > C.pRef) return Math.pow(p / C.pRef, C.alphaOut);
    if (p < C.pLow) return modelFactor(C.pLow) * Math.pow(p / C.pLow, C.alphaOut);
    return modelFactor(p);
  }
  // points one change costs: its test wafers, the minutes it stops the tool, and the energy of the break-in
  const EVENT = Object.freeze({
    pad: C.padTestWafers * C.points.wafer + (C.padSwapMin + C.padTestWafers * C.startTime / 60) / C.points.perMinutes
      + (C.power.polish * C.padTestWafers * C.startTime / 3600 + C.power.idle * C.padSwapMin / 60) / C.points.perKwh,
    cond: C.condDownMin / C.points.perMinutes + C.power.idle * C.condDownMin / 60 / C.points.perKwh,
  });
  const restsAt = count => Array.from({ length: count }, (_, k) => Math.round((k + 1) * C.total / (count + 1)) + 1);

  function run(options) {
    const { Tool, seed = 1, noise } = options, s = { ...DEFAULT, ...options.strategy };
    const m = Tool.model, seen = m.padUsageSeen;
    const tool = Tool.create({ seed, noise, padUsage: s.padStart * seen, restOffset: C.restShare * m.mu });
    const prior = Math.sqrt(m.q / (1 - m.phi * m.phi) + m.r) / m.mu;
    const assumed = modelFactor(s.pressure), actual = trueFactor(s.pressure);
    const effective = s.restMinutes >= C.restMinMinutes, rests = restsAt(s.rests), history = [], events = [];
    let measures = 0, pads = 0, conds = 0, dummies = 0, seconds_total = 0, cond = s.condStart * C.condSeen;
    let padWaste = 0, condWaste = 0, padUsed = 0, condUsed = 0;   // shares of a life thrown away early, and used today
    const cond0 = cond, dress = () => Math.exp(-C.lamD * (cond - cond0) / 100);   // relative to the start of the day
    const chance = n => { const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };   // same draw for wafer n in every strategy
    const use = seconds => ({ padStep: m.padStep * seconds / C.startTime, cond: C.condStep });
    for (let n = 1; n <= C.total; n++) {
      if (s.padAt && tool.status.padUsage / seen >= s.padAt) { padWaste += Math.max(0, 1 - tool.status.padUsage / seen); tool.replacePad(); pads++; events.push({ n, kind: 'pad' }); }
      if (s.condAt && cond / C.condSeen >= s.condAt) { condWaste += Math.max(0, 1 - cond / C.condSeen); cond = 0; conds++; events.push({ n, kind: 'cond' }); }
      const restHere = rests.includes(n);
      let rested = restHere && effective;
      if (restHere) events.push({ n, kind: 'rest', minutes: s.restMinutes });
      if (restHere && s.dummy) { tool.next({ rested, padStep: use(C.startTime).padStep }); cond += use(C.startTime).cond; padUsed += use(C.startTime).padStep / seen; condUsed += use(C.startTime).cond / C.condSeen; dummies++; rested = false; }   // the dummy takes the first-wafer jump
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
      cond += use(seconds).cond; padUsed += use(seconds).padStep / seen; condUsed += use(seconds).cond / C.condSeen;
      if (measured) { tool.observe(w.wafer, total / assumed, { rested: w.rested, afterPadChange: w.afterPadChange }); measures++; }
      const mrr = total * C.base, removal = mrr * seconds / 60, base = mrr * recipe / 60;
      const over = Math.max(0, w.padUsage / seen - 1) + Math.max(0, (cond - use(seconds).cond) / C.condSeen - 1);
      const defect = over > 0 && chance(n) < C.overuseRisk * over;
      seconds_total += seconds;
      history.push({
        n, seconds, measured, rested, restHere, padIsNew: w.afterPadChange, padShare: w.padUsage / seen, padAfter: tool.status.padUsage / seen, condShare: cond / C.condSeen, pads, conds,
        prediction: { mrr: r1(ratio * C.base), low: r1(low * C.base), high: r1(high * C.base) },
        mrr: r1(mrr), removal: Math.round(removal), defect, ok: !defect && Math.abs(removal - C.target) <= C.target * C.tol,
        result: defect ? 'defect' : removal > C.target * (1 + C.tol) ? 'over' : removal < C.target * (1 - C.tol) ? 'under' : 'ok',
        baseline: { removal: Math.round(base), ok: Math.abs(base - C.target) <= C.target * C.tol },
      });
    }
    const ok = history.filter(h => h.ok).length, P = C.points, minutes = Math.round(seconds_total / 60);
    const testWafers = pads * C.padTestWafers + dummies;
    const polishMin = seconds_total / 60 + testWafers * C.startTime / 60;
    const downMin = Math.round(pads * C.padSwapMin + conds * C.condDownMin + measures * C.measureMin);
    const kWh = Math.round(C.power.polish * polishMin / 60 + C.power.idle * (downMin + s.rests * s.restMinutes) / 60);
    const machineMin = Math.round(polishMin + downMin);
    // the score charges a change by the share of a life it uses or throws away (cost of ownership), not all on one day
    const runMin = seconds_total / 60 + dummies * C.startTime / 60 + measures * C.measureMin;
    const runKwh = C.power.polish * (seconds_total / 60 + dummies * C.startTime / 60) / 60 + C.power.idle * measures * C.measureMin / 60;
    const summary = {
      ok, total: C.total, baselineOk: history.filter(h => h.baseline.ok).length, measures, pads, conds, dummies, minutes,
      testWafers, downMin, machineMin, kWh, defects: history.filter(h => h.defect).length,
      throughput: r1(C.total / (machineMin / 60)), slurryL: r1(C.slurryLpm * polishMin),
      restWafers: history.filter(h => h.rested).length, restOk: history.filter(h => h.rested && h.ok).length,
      padBeyond: history.some(h => h.padShare > 1), pressureOutside: s.pressure < C.pLow || s.pressure > C.pRef,
      padCost: Math.round((padWaste + padUsed) * EVENT.pad), condCost: Math.round((condWaste + condUsed) * EVENT.cond),
      wasted: Math.round((padWaste + condWaste) * 100),
      parts: {
        ok: ok * P.ok, measure: -measures * P.measure, dummy: -dummies * P.wafer, time: -Math.round(runMin / P.perMinutes),
        power: -Math.round(runKwh / P.perKwh), consumables: -Math.round((padWaste + padUsed) * EVENT.pad) - Math.round((condWaste + condUsed) * EVENT.cond),
      },
    };
    summary.score = Object.values(summary.parts).reduce((a, b) => a + b, 0);
    return { strategy: s, seed, history, events, summary };
  }

  return Object.freeze({ C, DEFAULT, EVENT, run, trueFactor, modelFactor, restsAt });
});

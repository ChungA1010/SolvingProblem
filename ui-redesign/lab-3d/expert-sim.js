/* CMP expert console: the game layer on top of the wafer-to-wafer tool model (tool-model.js).
 *
 * The student polishes 24 wafers to remove 1,000 nm each, in four chapters. Each wafer: read the prediction,
 * choose a polish time, polish, then measure or not. Ratios from the tool model are turned into nm/min with `base`.
 * The browser passes `Tool: window.Lab3DTool`; Node tests pass the required module.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LabExpertSim = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const C = Object.freeze({
    base: 270,               // nm/min at ratio 1 (display conversion)
    target: 1000,            // nm
    tol: 0.05,
    total: 24,
    startTime: 222,          // round(1000 / 270 * 60) s
    restShare: 0.0276,       // first wafer after a rest, team estimate (+2.76 %); restOffset = restShare * mu
    startPadUsage: 250,
    minTime: 150, maxTime: 300,
    budget4: 2,              // measurements allowed in chapter 4
  });

  const CHAPTERS = [
    { id: 1, title: '같은 레시피, 다른 결과', from: 1, to: 4 },
    { id: 2, title: '측정하고 보정하기', from: 5, to: 10 },
    { id: 3, title: '장비 상태 사건', from: 11, to: 18 },
    { id: 4, title: '측정 줄이기', from: 19, to: 24 },
  ];
  const RESTS = { 11: { minutes: 40, reason: '교대 시간' }, 15: { minutes: 60, reason: '정기 점검' } };

  const chapterOf = n => CHAPTERS.find(c => n >= c.from && n <= c.to);
  const fmt = v => v.toLocaleString('ko-KR');
  const r1 = v => Math.round(v * 10) / 10;

  function create(options = {}) {
    const Tool = options.Tool;
    if (!Tool) throw new Error('LabExpertSim.create needs { Tool } (the Lab3DTool module)');
    const m = Tool.model;
    const restOffset = C.restShare * m.mu, padUsageSeen = m.padUsageSeen;
    const tool = Tool.create({ seed: options.seed, noise: options.noise, padUsage: C.startPadUsage, restOffset });
    const history = [], events = [];
    let pending = null, measured4 = 0;

    const result = (mrr, seconds) => {
      const removal = Math.round(mrr * seconds / 60);
      return { mrr: r1(mrr), removal, ok: Math.abs(mrr * seconds / 60 - C.target) <= C.target * C.tol };
    };

    function current() {
      const n = history.length + 1;
      if (n > C.total) return null;
      const ch = chapterOf(n), rest = RESTS[n] || null, rested = Boolean(rest), padIsNew = tool.status.padIsNew;
      const p = tool.predict(n, { rested, afterPadChange: padIsNew });
      let ratio, low, high;
      if (p) ({ ratio, low, high } = p);
      else {
        const sd = Math.sqrt(m.q / (1 - m.phi * m.phi) + m.r) / m.mu;
        ratio = 1; low = 1 - Tool.Z90 * sd; high = 1 + Tool.Z90 * sd;
      }
      const prediction = { mrr: r1(ratio * C.base), low: r1(low * C.base), high: r1(high * C.base) };
      return {
        n, chapter: ch.id, chapterTitle: ch.title, rest, rested, padIsNew,
        timeLocked: ch.id === 1, askGuess: rested, prediction,
        recommended: Math.round(C.target / prediction.mrr * 60),
        measureLeft: ch.id === 4 ? C.budget4 - measured4 : null,
      };
    }

    function polish(seconds) {
      if (pending) throw new Error('finish() the current wafer before polishing the next one');
      const info = current();
      if (!info) throw new Error('all wafers are done');
      const s = info.timeLocked ? C.startTime : Math.round(Math.min(C.maxTime, Math.max(C.minTime, Number(seconds) || C.startTime)));
      if (info.rest) events.push({ n: info.n, kind: 'rest', minutes: info.rest.minutes, reason: info.rest.reason });
      const w = tool.next({ rested: info.rested });
      pending = { info, seconds: s, wafer: w };
      return pending;
    }

    function coach(rec) {
      const pad = rec.padUsage > padUsageSeen ? ' 패드 사용량이 실제 기록 범위를 넘었어요(예측 근거 약함).' : '';
      if (!rec.measured) {
        const hint = rec.chapter === 4 ? ' 측정 없이 남은 근거는 예측 범위뿐이에요.' : '';
        return '측정하지 않아 결과를 모릅니다. 실험이 끝나면 공개돼요.' + hint + pad;
      }
      const t = rec.truth;
      if (t.ok) {
        const why = rec.rested ? '쉬고 난 첫 장이 빨라질 걸 미리 반영했네요.'
          : rec.chapter >= 2 && rec.seconds !== C.startTime ? '측정값으로 시간을 고친 게 맞았어요.'
          : '장비 상태가 평소와 비슷했어요.';
        return `✓ 목표 안(${fmt(t.removal)} nm). ${why}${pad}`;
      }
      const dir = t.removal > C.target ? '많이' : '적게';
      const why = rec.rested ? '쉬고 난 첫 장은 평소보다 빨리 깎여요(실제 기록 +2.8%).'
        : rec.padIsNew ? '새 패드 첫 장이라 평소와 달랐어요.'
        : rec.chapter === 1 ? '같은 시간인데도 장비 상태가 매번 달라서 그래요.'
        : '장비 상태가 예측 범위 끝쪽으로 흔들렸어요. 다음 장은 이 측정값이 반영돼요.';
      return `⚠ ${fmt(t.removal)} nm, 목표보다 ${dir} 깎였어요. ${why}${pad}`;
    }

    function finish(measure) {
      if (!pending) throw new Error('polish() a wafer first');
      const { info, seconds, wafer: w } = pending;
      let measured = Boolean(measure);
      if (info.chapter === 4 && measured4 >= C.budget4) measured = false;
      if (measured) {
        if (info.chapter === 4) measured4 += 1;
        tool.observe(info.n, w.ratio, { rested: w.rested, afterPadChange: w.afterPadChange });
      }
      const mrr = w.ratio * C.base, truth = result(mrr, seconds), base = result(mrr, C.startTime);
      const rec = {
        n: info.n, chapter: info.chapter, seconds, measured, rested: w.rested, rest: info.rest,
        padIsNew: w.afterPadChange, padUsage: w.padUsage, prediction: info.prediction,
        truth, shown: measured ? { ...truth } : null, baseline: { removal: base.removal, ok: base.ok },
      };
      rec.coach = coach(rec);
      history.push(rec);
      pending = null;
      return rec;
    }

    function replacePad() {
      tool.replacePad();
      events.push({ n: history.length + 1, kind: 'pad' });
    }

    function summary() {
      const meas = history.filter(h => h.measured), un = history.filter(h => !h.measured), ok = l => l.filter(h => h.truth.ok).length;
      return {
        measured: meas.length, measuredOk: ok(meas), unmeasured: un.length, unmeasuredOk: ok(un),
        totalOk: ok(history), baselineOk: history.filter(h => h.baseline.ok).length, total: history.length,
      };
    }

    return {
      C: Object.freeze({ ...C, restOffset, padUsageSeen }), history, events, tool,
      current, polish, finish, replacePad, summary,
      get status() {
        const padUsage = tool.status.padUsage, info = current();
        return { padUsage, padShare: padUsage / padUsageSeen, beyondRecord: padUsage > padUsageSeen, done: !info, chapter: info ? info.chapter : 4 };
      },
    };
  }

  return Object.freeze({ C, CHAPTERS, create });
});

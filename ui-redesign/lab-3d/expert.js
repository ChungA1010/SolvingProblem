/* Expert process console: the student sets an operating strategy, runs 24 wafers and compares strategies on the
 * same tool luck. The tool state comes from tool-model.js (PHM 2016) through expert-sim.js; the 3D view plays the
 * run back, so nothing in it has to be dragged. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const Sim = window.LabExpertSim, Charts = window.LabExpertCharts, P = window.Lab3DProcess, C = Sim.C;
  const fmt = v => Math.round(v).toLocaleString('ko-KR');
  const lo = C.target * (1 - C.tol), hi = C.target * (1 + C.tol);
  let seed = Number(new URLSearchParams(location.search).get('seed')) || (Date.now() % 100000) + 1;
  let strategy = { ...Sim.DEFAULT }, runs = [], playing = false, speed = 4;
  const done = new Set();

  // ---------- 3D view: a view object the scene draws from ----------
  const T = P.constants.headTravel;
  const look = { where: 'pedestal', id: 1, gap: T, gapGoal: T, polishing: false, platen: 30, cond: false };
  const spin = { platen: 0, carrier: 0, sweep: 0 };
  let scene = null;
  try { scene = window.CMPLab3DScene.create({ canvas: $('scene'), constants: P.constants }); }
  catch (e) { $('scene').replaceWith(Object.assign(document.createElement('p'), { className: 'muted', textContent: '이 브라우저에서는 3D 화면을 열 수 없습니다(WebGL 2 필요). 실험은 그대로 할 수 있습니다.' })); }
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    look.gap += Math.sign(look.gapGoal - look.gap) * Math.min(Math.abs(look.gapGoal - look.gap), dt * 0.6);
    const rpm = look.polishing ? 90 : look.platen;
    spin.platen += rpm * Math.PI / 30 * dt; spin.carrier += (look.polishing ? 87 : 0) * Math.PI / 30 * dt; if (look.cond) spin.sweep += dt * 3;
    if (scene) {
      scene.update({
        gap: look.gap, pressure: look.polishing ? 3 : 0, contact: look.polishing, polishing: look.polishing, platenRpm: rpm,
        platenAngle: spin.platen, carrierAngle: spin.carrier, sweepPhase: spin.sweep, flow: look.polishing ? 200 : 0, coverage: look.polishing ? 1 : 0.3, glaze: 0, temp: 40,
        controls: { zone: 0, slurry: look.polishing ? 200 : 0, conditioner: look.cond, brush: 1 },
        wafer: look.where ? { where: look.where, id: look.id } : null, alarm: false, cleaner: { phase: 'idle', wet: false },
      }, dt);
      scene.render();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function tag(text) { $('stage-tag').hidden = !text; $('stage-tag').textContent = text || ''; }

  // ---------- strategy controls: one slider per variable, the record's range shaded on its track ----------
  // ui: slider value -> strategy value; show: text; zone: [lo, hi] of the slider that the record supports; out: what applies outside.
  const NOPAD = 160;
  const VARS = [
    { group: 'plan', key: 'period', label: '측정 주기', min: 0, max: 12, step: 1, show: v => v === 0 ? '측정 안 함' : v === 1 ? '매 장' : `${v}장마다`,
      zone: [1, 10], inText: '실제 기록으로 분석한 범위(1~10장)', out: '측정 안 함: 모델이 장비를 전혀 따라가지 못함',
      why: '측정해야 모델이 장비 상태를 따라갑니다. 실제 기록에서 측정 간격이 1→5→10장으로 늘면 예측 오차가 2.7→3.7→4.3으로 커졌습니다. 측정 1회 = −2점.' },
    { group: 'plan', key: 'gain', label: '보정 강도', min: 0, max: 150, step: 5, ui: v => v / 100, back: v => v * 100, show: v => `${v}%`,
      zone: [0, 100], inText: '예측을 그대로 따르는 범위까지', out: '100% 초과: 예측보다 더 세게 고치는 과보정',
      why: '연마 시간을 예측에 얼마나 맞출지. 0%는 레시피 시간 고정, 100%는 "목표 ÷ 예측 MRR" 그대로. 측정이 드물면 예측이 낡아 세게 따를수록 흔들립니다.' },
    { group: 'plan', key: 'restCut', label: '휴지 후 첫 장 시간 단축', min: 0, max: 10, step: 0.5, ui: v => v / 100, back: v => v * 100, show: v => v === 0 ? '그대로' : `${v}% 단축`,
      zone: [0, 10], inText: '실제 기록: 쉬고 난 첫 장 평균 +2.8%',
      why: '8분 넘게 쉰 뒤 첫 장은 평균 2.8% 빨리 깎였고 둘째 장부터 평소로 돌아왔습니다(실제 기록 71장). 공장의 보정 제어기는 쉬었다는 걸 모릅니다.',
      check: { key: 'dummy', label: '휴지 뒤 더미 웨이퍼를 먼저 깎기 (웨이퍼와 연마 시간이 더 듦)' } },
    { group: 'plan', key: 'padAt', label: '패드 교체 기준', min: 30, max: NOPAD, step: 10, ui: v => v >= NOPAD ? null : v / 100, back: v => v == null ? NOPAD : v * 100,
      show: v => v >= NOPAD ? '교체 안 함' : `사용량 ${v}%`, zone: [30, 100], inText: '기록에서 쓴 패드 사용량 안', out: '100% 초과: 기록보다 오래 씀, 마모는 직선으로 외삽',
      why: '패드는 쓸수록 조금씩 느려지고, 새 패드 첫 장은 약 1.4% 빨랐습니다(실제 기록). 100% = 기록에서 가장 오래 쓴 패드로, 학습 데이터에 빠진 웨이퍼까지 치면 약 120~240장 분량입니다. 실제 산업에서는 평균 약 250장(100~400장)마다 교체하고, 새 패드를 시험 웨이퍼 20~50장으로 길들입니다. 일찍 바꾸면 남은 수명을 버리고, 너무 늦게 바꾸면 불량 위험이 커집니다.' },
    { group: 'plan', key: 'condAt', label: '컨디셔너 교체 기준', min: 30, max: NOPAD, step: 10, ui: v => v >= NOPAD ? null : v / 100, back: v => v == null ? NOPAD : v * 100,
      show: v => v >= NOPAD ? '교체 안 함' : `사용량 ${v}%`, zone: [30, 100], inText: '기록에서 쓴 컨디셔너 사용량 안', out: '100% 초과: 기록보다 오래 씀, 마모는 같은 식으로 외삽',
      why: '컨디셔너는 패드 표면을 다듬어 MRR을 유지합니다. 실제 기록 계수로 수명 전체(약 770)를 쓰면 MRR이 약 13% 떨어지고, 새것으로 바꾸면 다시 뜁니다. 실제 산업에서는 디스크를 약 50시간 쓰고 바꾸며, 교체 후 길들이는 동안 장비가 약 2.5시간 멈춥니다.' },
    { group: 'plan', key: 'pressure', label: '연마 압력', min: 200, max: 340, step: 1, show: v => `${v} (기록 단위)`,
      zone: [251, 270], inText: '기록 범위 251~270: 데이터 계수(압력 1% → MRR 0.68%)', out: '기록 밖: Preston 식(압력 ∝ MRR)으로 외삽. 모델은 0.68을 계속 쓰므로 예측이 빗나감',
      why: '압력을 올리면 빨리 깎여 연마 시간이 줄어듭니다(2분마다 +1점). 하지만 기록 밖에서는 모델에 근거가 없습니다. 측정이 그 차이를 잡아 줄 수 있을까요?' },
    { group: 'day', key: 'rests', label: '휴지 횟수', min: 0, max: 6, step: 1, show: v => `${v}번`, why: '교대·점검으로 장비가 멈추는 횟수입니다.' },
    { group: 'day', key: 'restMinutes', note: 'restCut', label: '휴지 길이', min: 1, max: 120, step: 1, show: v => `${v}분`,
      zone: [9, 120], inText: '8분 넘게 쉼: 첫 장이 빨라짐(기록)', out: '8분 이하: 기록상 효과 없음',
      why: '실제 기록에서 효과는 500초(약 8분)를 넘을 때 나타났고, 더 오래 쉰다고 커지지는 않았습니다.' },
    { group: 'day', key: 'padStart', note: 'padAt', label: '시작할 때 패드 사용량', min: 0, max: 120, step: 5, ui: v => v / 100, back: v => v * 100, show: v => `${v}%`,
      zone: [0, 100], inText: '기록 범위 안', out: '100% 초과: 기록보다 오래 쓴 패드(외삽)', why: '하루 24장이면 사용량이 약 40%p 늘어납니다.' },
    { group: 'day', key: 'condStart', note: 'condAt', label: '시작할 때 컨디셔너 사용량', min: 0, max: 120, step: 5, ui: v => v / 100, back: v => v * 100, show: v => `${v}%`,
      zone: [0, 100], inText: '기록 범위 안', out: '100% 초과: 기록보다 오래 쓴 컨디셔너(외삽)', why: '하루 24장이면 사용량이 약 2~3%p 늘어납니다. 컨디셔너는 패드보다 훨씬 오래 씁니다.' },
  ];
  const uiOf = v => x => (v.ui ? v.ui(x) : x), valueOf = v => (v.back ? v.back(strategy[v.key]) : strategy[v.key]);
  const SCENARIOS = {
    normal: ['평범한 하루', 11, { rests: 2, restMinutes: 40, padStart: 0.5, condStart: 0.8 }],
    newpad: ['새 패드로 시작', 22, { rests: 1, restMinutes: 30, padStart: 0.05, condStart: 0.5 }],
    endlife: ['소모품 수명 막바지', 33, { rests: 2, restMinutes: 40, padStart: 0.9, condStart: 0.95 }],
    busy: ['점검·교대가 잦은 날', 44, { rests: 6, restMinutes: 40, padStart: 0.6, condStart: 0.7 }],
    random: ['무작위', 0, null],
  };
  let scenario = 'normal';
  function setScenario(id) {
    const [, fixedSeed, day] = SCENARIOS[id]; scenario = id;
    const r = () => Math.random();
    Object.assign(strategy, day || { rests: Math.floor(r() * 7), restMinutes: 5 + Math.floor(r() * 115), padStart: Math.round(r() * 22) * 0.05, condStart: Math.round(r() * 22) * 0.05 });
    seed = fixedSeed || (Date.now() % 100000) + 1;
    runs = []; renderRuns(); renderCharts(null, 0); syncControls(); renderParts(null, null); renderCounts([]);
    document.querySelectorAll('#scenarios button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id));
    $('insights').innerHTML = `<li>"${SCENARIOS[id][0]}" 장비 상황을 불러왔습니다. 같은 상황에서 전략을 바꿔 가며 비교해 보세요.</li>`; $('run-name').textContent = '아직 돌린 전략이 없습니다';
  }
  function buildVars() {
    $('vars-day').insertAdjacentHTML('beforebegin', `<div class="seg scn" id="scenarios" role="group" aria-label="장비 상황 선택">${Object.entries(SCENARIOS).map(([id, [name]]) => `<button type="button" data-id="${id}" aria-pressed="${id === scenario}">${name}</button>`).join('')}</div>`);
    $('scenarios').addEventListener('click', e => { const b = e.target.closest('button[data-id]'); if (b && !playing) setScenario(b.dataset.id); });
    for (const g of ['plan', 'day']) $(`vars-${g}`).innerHTML = VARS.filter(v => v.group === g).map(v => `
      <div class="var" data-key="${v.key}">
        <div class="var-head"><b>${v.label}</b><output></output></div>
        <input type="range" min="${v.min}" max="${v.max}" step="${v.step}" aria-label="${v.label}">
        ${v.zone ? '<div class="zone"></div>' : ''}
        ${v.check ? `<label class="check"><input type="checkbox" data-check="${v.check.key}">${v.check.label}</label>` : ''}
        <p class="why">${v.why}</p>
      </div>`).join('');
    for (const v of VARS) {
      const box = document.querySelector(`.var[data-key="${v.key}"]`), input = box.querySelector('input[type="range"]');
      if (v.zone) {
        const a = (v.zone[0] - v.min) / (v.max - v.min) * 100, b = (v.zone[1] - v.min) / (v.max - v.min) * 100;
        input.style.background = `linear-gradient(90deg, #fed7aa ${a}%, #bfdbfe ${a}%, #bfdbfe ${b}%, #fed7aa ${b}%)`;
      } else input.style.background = '#bfdbfe';
      input.addEventListener('change', () => firstNote(v.note || v.key));
      input.addEventListener('input', () => { strategy[v.key] = uiOf(v)(Number(input.value)); syncVar(v); if ((v.key === 'padStart' || v.key === 'condStart') && !playing) renderParts(null, null); });
      box.querySelector('[data-check]')?.addEventListener('change', e => { strategy[v.check.key] = e.target.checked; });
    }
  }
  function syncVar(v) {
    const box = document.querySelector(`.var[data-key="${v.key}"]`), x = valueOf(v);
    box.querySelector('input[type="range"]').value = x; box.querySelector('output').textContent = v.show(x);
    const z = box.querySelector('.zone');
    if (z) { const inside = x >= v.zone[0] && x <= v.zone[1]; z.dataset.in = inside; z.textContent = inside ? `✓ ${v.inText}` : `⚠ ${v.out}`; }
    const c = box.querySelector('[data-check]'); if (c) c.checked = !!strategy[v.check.key];
  }
  const syncControls = () => VARS.forEach(syncVar);
  const describe = s => {
    const show = key => { const v = VARS.find(x => x.key === key); return v.show(v.back ? v.back(s[key]) : s[key]); };
    return `${show('period')} · 보정 ${show('gain')} · 휴지 ${show('restCut')}${s.dummy ? '+더미' : ''} · 패드 ${show('padAt')} · 컨디셔너 ${show('condAt')} · 압력 ${s.pressure}` +
      ` <span class="muted">| 휴지 ${s.rests}번×${s.restMinutes}분, 시작 패드 ${Math.round(s.padStart * 100)}%, 컨디셔너 ${Math.round(s.condStart * 100)}%</span>`;
  };

  // ---------- charts ----------
  function renderCharts(r, upto) {
    const H = r ? r.history.slice(0, upto) : [], ev = r ? r.events.filter(e => e.n <= upto).map(e => ({ x: e.n, kind: e.kind, label: e.kind === 'pad' ? '패드' : e.kind === 'cond' ? '컨디셔너' : '휴지' })) : [];
    const ref = r ? C.startTime / Sim.modelFactor(r.strategy.pressure) : C.startTime;
    Charts.render($('c-removal'), {
      xMax: 24, yMin: Math.min(850, Math.floor((Math.min(...H.map(h => h.removal)) - 30) / 50) * 50), yMax: Math.max(1150, Math.ceil((Math.max(...H.map(h => h.removal)) + 30) / 50) * 50), yLabel: 'nm', band: { lo, hi }, refLine: C.target, events: ev,
      series: [
        { kind: 'line', color: 'gray', dashed: true, data: H.map(h => ({ x: h.n, y: h.baseline.removal })) },
        { kind: 'points', color: 'blue', data: H.map(h => ({ x: h.n, y: h.removal, hollow: !h.measured, title: `${h.n}번 ${fmt(h.removal)} nm · ${h.seconds}초${h.measured ? '' : ' · 측정 안 함'}${h.rested ? ' · 휴지 직후' : ''}` })) },
      ],
    });
    Charts.render($('c-mrr'), {
      xMax: 24, yMin: Math.min(230, Math.floor((Math.min(...H.map(h => Math.min(h.mrr, h.prediction.low))) - 10) / 10) * 10), yMax: Math.max(310, Math.ceil((Math.max(...H.map(h => Math.max(h.mrr, h.prediction.high))) + 10) / 10) * 10), yLabel: 'nm/min', events: ev,
      range: H.map(h => ({ x: h.n, lo: h.prediction.low, hi: h.prediction.high })),
      series: [
        { kind: 'line', color: 'gray', dashed: true, data: H.map(h => ({ x: h.n, y: h.prediction.mrr })) },
        { kind: 'points', color: 'blue', data: H.map(h => ({ x: h.n, y: h.mrr, hollow: !h.measured, title: `${h.n}번 실제 ${h.mrr} / 예측 ${h.prediction.mrr} nm/min` })) },
      ],
    });
    Charts.render($('c-pad'), { xMax: 24, yMin: 0, yMax: 120, yLabel: '%', refLine: 100, events: ev,
      series: [{ kind: 'line', color: 'blue', data: H.map(h => ({ x: h.n, y: h.padShare * 100 })) }] });
    Charts.render($('c-time'), { xMax: 24, yMin: 150, yMax: 300, yLabel: 's', refLine: ref, events: ev,
      series: [{ kind: 'line', color: 'blue', data: H.map(h => ({ x: h.n, y: h.seconds })) }, { kind: 'points', color: 'blue', data: H.map(h => ({ x: h.n, y: h.seconds })) }] });
  }

  // ---------- consumables and counters ----------
  function renderParts(h, r) {
    const st = r ? r.strategy : strategy;
    const pad = h ? h.padAfter : st.padStart, cond = h ? h.condShare : st.condStart, pads = h ? h.pads : 0, conds = h ? h.conds : 0;
    const card = (name, share, seen, extra) => {
      const left = Math.max(0, 100 - share * 100);
      const [color, state] = share > 1 ? ['#c43838', '수명 초과 · 불량 위험'] : left <= 10 ? ['#c43838', '교체 권장'] : left <= 25 ? ['#ab6800', '교체 준비'] : ['#008260', '정상'];
      return `<div class="part" style="--life:${color}"><div class="top"><b>${name}</b><strong>${Math.round(left)}%</strong><em>${state}</em></div>
        <div class="track"><i style="width:${left}%"></i></div><small>사용 ${Math.round(share * seen)} / ${seen} (기록 최대)${extra}</small></div>`;
    };
    $('parts').innerHTML = card('패드', pad, 351, ` · 교체 ${pads}회<br>실제 산업: 약 250장(100~400장)마다 교체`) +
      card('컨디셔너', cond, Math.round(C.condSeen), ` · 교체 ${conds}회<br>실제 산업: 약 50시간마다 교체`);
    const i = r && h ? r.history.indexOf(h) : -1;
    const used = i < 0 ? null : i === r.history.length - 1 ? r.summary.slurryL : Math.round(r.history.slice(0, i + 1).reduce((t, x) => t + x.seconds, 0) / 60 * C.slurryLpm * 10) / 10;
    $('slurry').textContent = `슬러리 사용량 ${used == null ? '—' : used + ' L'} (유량 200 mL/min)`;
  }
  function renderCounts(H) {
    const m = H.filter(h => h.measured), ok = m.filter(h => h.ok).length;
    $('counts').textContent = `규격 내 ${ok} · 규격 외 ${m.length - ok} · 미확인 ${H.length - m.length} ｜ 계측 ${m.length} / ${H.length}`;
  }

  // ---------- what the run says ----------
  function insights(r, prev) {
    const s = r.summary, st = r.strategy, out = [];
    out.push(`<b>${s.ok}/24장 목표 안</b> · 레시피 시간 그대로였다면 ${s.baselineOk}장 (${s.ok - s.baselineOk >= 0 ? '+' : ''}${s.ok - s.baselineOk}장). 점수 <b>${s.score}</b>.`);
    if (prev) { const d = s.score - prev.summary.score; out.push(`직전 전략(#${runs.length - 1})보다 점수 ${d >= 0 ? '+' : ''}${d}, 목표 안 ${s.ok - prev.summary.ok >= 0 ? '+' : ''}${s.ok - prev.summary.ok}장.`); }
    if (s.restWafers) out.push(`휴지 직후 ${s.restWafers}장 중 ${s.restOk}장 목표 안.` + (!st.restCut && s.restOk < s.restWafers ? ' 쉬고 난 첫 장은 빨리 깎이는데 제어기는 이걸 모릅니다. "휴지 후 첫 장 시간 단축"을 써 보세요.' : ''));
    else if (st.dummy && s.dummies) out.push(`더미 웨이퍼 ${s.dummies}장이 휴지 직후의 빠른 첫 장을 대신 깎았습니다. 제품 손실은 없지만 웨이퍼와 연마 시간이 더 들었습니다.`);
    out.push(`운영 비용: 장비 정지 <b>${s.downMin}분</b>, 전력 <b>${s.kWh} kWh</b>(연마 29 kW, 대기 8 kW 기준), 시험·더미 웨이퍼 <b>${s.testWafers}장</b>, 처리량 <b>시간당 ${s.throughput}장</b>, 슬러리 <b>${s.slurryL} L</b>.`);
    if (s.defects) out.push(`패드나 컨디셔너를 기록 최대치보다 오래 써서 불량이 <b>${s.defects}장</b> 나왔습니다. 실제 공장에서도 제거율과 균일도가 기준을 벗어나면 교체합니다.`);
    if (s.wasted >= 10) out.push(`남은 수명 ${s.wasted}%를 버리고 일찍 교체했습니다. 교체 비용은 수명에 나눠 매기므로, 일찍 바꿀수록 손해입니다.`);
    if (st.pressure > C.pRef || st.pressure < C.pLow) out.push(`압력 ${st.pressure}은 기록 범위(251~270) 밖입니다. 실제 반응을 Preston 식으로 가정했는데 모델은 데이터 계수(0.68)를 계속 써서 예측이 빗나갑니다. ` + (st.period > 0 && st.period <= 2 ? '자주 측정해서 모델이 그 차이를 따라잡았습니다.' : '측정이 드물면 그 차이를 바로잡지 못합니다.') + ` 연마 시간은 ${s.minutes}분.` + (st.pressure > C.pRef ? ' 연마 시간이 줄어든 만큼 패드도 덜 닳고 슬러리도 덜 썼습니다.' : ''));
    if (st.gain > 1) out.push('보정 강도가 100%를 넘으면 예측보다 더 세게 고쳐서, 흔들림을 오히려 키웁니다.');
    if (st.restCut > 0.045) out.push(`휴지 후 ${Math.round(st.restCut * 1000) / 10}% 단축은 기록의 효과(+2.8%)보다 커서 오히려 덜 깎일 수 있습니다.`);
    if (st.rests && st.restMinutes < 9) out.push('8분 이하 휴지는 기록상 첫 장 효과가 없습니다. 이때 단축하거나 더미를 쓰면 손해입니다.');
    if (s.padBeyond) out.push('패드 사용량이 기록 최대치를 넘었습니다. 이 구간의 마모는 직선으로 외삽한 값이라 근거가 약합니다.');
    if (st.period === 0) out.push('측정을 안 하면 모델이 장비 상태를 전혀 따라가지 못합니다. 예측이 계속 평균값(270)에 머무는 걸 MRR 그래프에서 보세요.');
    else if (st.period >= 3 && st.pressure >= C.pLow && st.pressure <= C.pRef) out.push(`측정을 ${s.measures}회로 줄여 비용은 아꼈지만, 측정 사이에는 예측 범위(파란 띠)가 넓어집니다.`);
    else if (st.period === 1 && st.pressure >= C.pLow && st.pressure <= C.pRef) out.push(`매 장 측정하면 가장 정확하지만 측정 ${s.measures}회만큼 비용과 시간이 듭니다. 2~3장마다로 줄이면 어떨까요?`);
    if (s.pads) out.push(`패드를 ${s.pads}번 바꿨습니다. 교체 한 번에 시험 웨이퍼 ${C.padTestWafers}장과 약 ${Math.round(C.padSwapMin + C.padTestWafers * C.startTime / 60)}분의 정지가 듭니다(산업 자료: 시험 웨이퍼 20~50장).`);
    if (s.conds) { const n = r.events.find(e => e.kind === 'cond').n, before = r.history[n - 2], after = r.history[n - 1];
      out.push(`컨디셔너를 ${s.conds}번 바꿨습니다(정지 약 ${C.condDownMin / 60}시간). 새 컨디셔너는 패드를 더 거칠게 다듬어 MRR이 뛰었습니다` + (before ? `(${before.mrr} → ${after.mrr} nm/min)` : '') + '. 실제 기록 계수로는 컨디셔너 수명 전체에서 약 13% 차이입니다. 제어기는 교체를 모르니, 교체 직후에 측정해야 따라잡습니다.'); }
    if (st.gain === 0 && st.period > 0) out.push('보정 0%면 측정해도 연마 시간을 안 고칩니다. 측정 비용만 들고 효과가 없습니다.');
    $('insights').innerHTML = out.map(t => `<li>${t}</li>`).join('');
  }

  const QUESTS = [
    ['목표 안 20장 이상 만들기', r => r.summary.ok >= 20],
    ['점수 60점 이상 (정확도·비용·시간의 균형)', r => r.summary.score >= 60],
    ['"소모품 수명 막바지" 날에 불량 0장, 버린 수명 10% 미만', r => r.scenario === 'endlife' && r.summary.defects === 0 && r.summary.wasted < 10],
    ['압력을 기록 범위 밖(270 초과)으로 올리고도 목표 안 18장 이상', r => r.strategy.pressure > C.pRef && r.summary.ok >= 18],
    ['휴지 6번(8분 넘게)인 날 휴지 직후 불량 0장', r => r.strategy.rests === 6 && r.strategy.restMinutes >= 9 && r.history.every(h => !h.restHere || h.ok)],
  ];
  function renderQuests() { $('quests').innerHTML = QUESTS.map(([t], i) => `<li data-done="${done.has(i)}">${done.has(i) ? '✓' : '○'} ${t}</li>`).join(''); }
  function renderRuns(active) {
    $('runs').innerHTML = runs.length ? runs.map((r, i) => `<tr data-i="${i}" ${i === active ? 'class="active"' : ''} title="${describe(r.strategy).replace(/<[^>]+>/g, '')}"><td>#${i + 1}</td><td>${r.summary.ok}/24</td><td>${r.summary.measures}회</td><td>${r.summary.downMin}분</td><td>${r.summary.throughput}</td><td><b>${r.summary.score}</b></td></tr>`).join('')
      : '<tr><td colspan="6" class="muted">전략을 돌리면 여기에 쌓입니다.</td></tr>';
    $('best').textContent = runs.length ? `결과 리포트 · 전략 비교 (최고 ${Math.max(...runs.map(r => r.summary.score))}점)` : '결과 리포트 · 전략 비교';
  }
  $('runs').addEventListener('click', e => {
    const i = Number(e.target.closest('tr[data-i]')?.dataset.i); if (playing || Number.isNaN(i)) return;
    renderReport(i); const r = runs[i]; renderCharts(r, 24); renderParts(r.history[23], r); renderCounts(r.history); insights(r, runs[i - 1]); renderRuns(i); $('run-name').innerHTML = `#${i + 1} ${describe(r.strategy)}`;
  });

  // ---------- result report: summary, where the points went, wafer by wafer, causes, what would have helped ----------
  const PART_NAMES = { ok: '목표 안', measure: '측정', dummy: '더미', time: '장비 시간', power: '전력', consumables: '소모품' };
  const RESULT = { ok: ['목표 안', 'ok'], over: ['초과', 'over'], under: ['미달', 'under'], defect: ['불량', 'defect'] };
  function causes(r) {
    const H = r.history, s = r.summary, st = r.strategy, bad = H.filter(h => !h.ok), out = [];
    const count = k => H.filter(h => h.result === k).length;
    if (!bad.length) out.push('24장 모두 목표 안입니다.');
    else out.push(`목표 밖 ${bad.length}장: 초과 ${count('over')} · 미달 ${count('under')}` + (count('defect') ? ` · 불량 ${count('defect')}` : '') + '.');
    const stale = bad.filter(h => { const prev = H.slice(0, h.n - 1).filter(x => x.measured).pop(); return !prev || prev.n < h.n - 1; }).length;
    if (bad.length && st.period !== 1) out.push(`측정: 목표 밖 ${bad.length}장 중 ${stale}장은 바로 앞 장을 재지 않은 채 깎았습니다.`);
    if (s.restWafers) { const rb = H.filter(h => h.rested && !h.ok).length; out.push(rb ? `휴지: 휴지 직후 ${s.restWafers}장 중 ${rb}장이 목표 밖입니다.` : `휴지: 휴지 직후 ${s.restWafers}장 모두 목표 안입니다.`); }
    if (s.defects) out.push(`소모품: 기록 최대치를 넘겨 써서 불량 ${s.defects}장이 나왔습니다.`);
    if (s.wasted >= 10) out.push(`소모품: 남은 수명 ${s.wasted}%를 버리고 일찍 교체했습니다.`);
    if (st.pressure < C.pLow || st.pressure > C.pRef) out.push(`압력: 기록 범위 밖(${st.pressure})이라 모델 예측이 빗나갑니다.`);
    return out;
  }
  function whatIf(r) {
    const st = r.strategy, s = r.summary, tries = [], P = [1, 2, 3, 5];
    const name = v => v === 1 ? '매 장' : `${v}장마다`;
    if (st.period === 0) tries.push(['2장마다 측정', { period: 2 }]);
    else { const i = P.indexOf(st.period); if (i > 0) tries.push([`${name(P[i - 1])} 측정`, { period: P[i - 1] }]); if (i >= 0 && i < P.length - 1) tries.push([`${name(P[i + 1])} 측정`, { period: P[i + 1] }]); }
    if (st.gain !== 1) tries.push(['보정 강도 100%', { gain: 1 }]);
    if (s.restWafers && Math.abs(st.restCut - 0.03) > 0.004) tries.push(['휴지 후 3% 단축', { restCut: 0.03 }]);
    if (st.dummy) tries.push(['더미 대신 3% 단축', { dummy: false, restCut: 0.03 }]);
    if (st.padAt !== 1) tries.push(['패드 100%에서 교체', { padAt: 1 }]);
    if (st.condAt !== 1) tries.push(['컨디셔너 100%에서 교체', { condAt: 1 }]);
    if (st.pressure < C.pLow || st.pressure > C.pRef) tries.push(['압력 270', { pressure: 270 }]);
    return tries.map(([label, patch]) => {
      const t = Sim.run({ Tool: window.Lab3DTool, seed: r.seed, strategy: { ...st, ...patch } }).summary;
      return { label, dOk: t.ok - s.ok, dScore: t.score - s.score };
    }).filter(x => x.dScore > 0).sort((a, b) => b.dScore - a.dScore).slice(0, 3);
  }
  function showTab(t) { $('tab-now').hidden = t !== 'now'; $('tab-runs').hidden = t !== 'runs'; document.querySelectorAll('#rep-tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === t)); }
  const sign = v => (v > 0 ? '+' : '') + v;
  function renderReport(i, fresh = []) {
    const r = runs[i]; if (!r) { $('report').innerHTML = '<p class="muted">아직 돌린 전략이 없습니다.</p>'; $('rep-title').textContent = '결과 리포트'; return; }
    const s = r.summary, best = Math.max(...runs.map(x => x.summary.score)), tips = whatIf(r);
    $('rep-title').textContent = `결과 리포트 · 전략 #${i + 1}`;
    const ev = n => r.events.filter(e => e.n === n).map(e => e.kind === 'pad' ? '패드 교체' : e.kind === 'cond' ? '컨디셔너 교체' : `휴지 ${e.minutes}분`);
    const why = causes(r).slice(1).map(t => t.replace(/^[^:]+: /, '')), d = s.ok - s.baselineOk;
    const lead = `24장 중 <b>${s.ok}장</b>이 목표 안입니다. 레시피 시간 그대로일 때(${s.baselineOk}장)보다 ` + (d > 0 ? `${d}장 많습니다.` : d < 0 ? `${-d}장 적습니다.` : '같습니다.');
    $('report').innerHTML = `<p class="rep-desc">${describe(r.strategy)}</p>
      ${fresh.length ? `<p class="rep-quest">도전 과제 달성: ${fresh.map(k => QUESTS[k][0]).join(', ')}</p>` : ''}
      <h4>결론</h4><p class="rep-lead">${lead} ${why.join(' ')}</p>
      <div class="rep-kpis">
        <div><b>${s.ok}<small>/24</small></b><span>목표 안</span></div>
        <div><b>${s.score}</b><span>점수${s.score === best ? ' (최고)' : ` (최고 ${best})`}</span></div>
        <div><b>${s.downMin}<small>분</small></b><span>장비 정지</span></div>
      </div>
      <p class="rep-sub">처리량 시간당 ${s.throughput}장 · 슬러리 ${s.slurryL} L · 측정 ${s.measures}회</p>
      <h4>웨이퍼별 결과</h4>
      <div class="rep-strip">${r.history.map(h => `<i class="${RESULT[h.result][1]}" title="${h.n}번 · ${RESULT[h.result][0]} · ${fmt(h.removal)} nm (${sign(Math.round((h.removal / C.target - 1) * 1000) / 10)}%) · ${h.seconds}초${h.measured ? ' · 측정' : ''}${ev(h.n).length ? ' · ' + ev(h.n).join(', ') : ''}">${ev(h.n).length ? '•' : ''}</i>`).join('')}</div>
      <p class="rep-legend"><i class="ok"></i>목표 안 <i class="over"></i>초과 <i class="under"></i>미달 <i class="defect"></i>불량 · 점(•)은 휴지·교체가 있었던 장 · 칸에 마우스를 올리면 자세히 나옵니다</p>
      <h4>개선 제안 <span class="muted">같은 장비 상태로 다시 계산</span></h4>
      ${tips.length ? `<table class="rep-tips"><thead><tr><th>바꾼 것</th><th>목표 안</th><th>점수</th></tr></thead><tbody>${tips.map(t => `<tr><td>${t.label}</td><td class="${t.dOk < 0 ? 'minus' : 'plus'}">${sign(t.dOk)}장</td><td class="plus">${sign(t.dScore)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">한 가지만 바꿔서 더 나아지는 방법이 없습니다.</p>'}
      <p class="rep-sub">점수 내역: ${Object.entries(s.parts).filter(([, v]) => v).map(([k, v]) => `${PART_NAMES[k]} ${sign(v)}`).join(' · ')}</p>`;
    showTab('now');
    renderRuns(i);
  }

  // ---------- running a strategy ----------
  async function play(r) {
    const step = { 1: 700, 4: 220, 16: 60 }[speed];
    for (const h of r.history) {
      const e = r.events.filter(x => x.n === h.n);
      if (e.some(x => x.kind === 'rest')) { look.platen = 0; tag(`⏸ 휴지 ${r.strategy.restMinutes}분`); await wait(step * 2.5); look.platen = 30; }
      if (e.some(x => x.kind === 'cond')) { look.platen = 0; look.cond = true; tag('컨디셔너 교체'); await wait(step * 2.5); look.cond = false; look.platen = 30; }
      if (e.some(x => x.kind === 'pad')) { look.platen = 0; look.cond = true; tag('패드 교체'); await wait(step * 2.5); look.cond = false; look.platen = 30; }
      if (h.restHere && r.strategy.dummy) { tag('더미 웨이퍼'); await wait(step); }
      look.id = h.n; look.where = 'head'; look.gapGoal = 0; look.polishing = true; tag(`웨이퍼 ${h.n} · ${h.seconds}초`);
      await wait(step);
      look.polishing = false; look.gapGoal = T;
      if (h.measured) { look.where = 'stage'; scene?.startMeasuring(Math.max(0.2, step / 1000)); }
      else look.where = 'pedestal';
      renderCharts(r, h.n); renderParts(h, r); renderCounts(r.history.slice(0, h.n));
      await wait(step * 0.6);
    }
    tag(''); look.where = 'pedestal'; look.id = 0;
  }
  async function runNow() {
    if (playing) return; playing = true; $('run').disabled = $('reseed').disabled = true;
    const r = Sim.run({ Tool: window.Lab3DTool, seed, strategy: { ...strategy } }); r.scenario = scenario;
    runs.push(r); $('run-name').innerHTML = `#${runs.length} ${describe(r.strategy)}`; $('insights').innerHTML = '<li class="muted">돌리는 중…</li>';
    await play(r);
    insights(r, runs[runs.length - 2]); renderRuns(runs.length - 1);
    const fresh = QUESTS.map(([, ok], i) => ok(r) && !done.has(i) ? i : -1).filter(i => i >= 0);
    fresh.forEach(i => done.add(i)); renderQuests();
    playing = false; $('run').disabled = $('reseed').disabled = false;
    renderReport(runs.length - 1, fresh); if (!$('compare').open) $('compare').showModal();
  }

  // ---------- cards ----------
  // Field notes: what the real fab does, next to what this lab uses. Same form as the concept book of CMP Factory.
  const PIC = {
    pad: '<svg viewBox="0 0 120 70"><ellipse cx="60" cy="42" rx="52" ry="20" fill="#e5e7eb" stroke="#64748b"/><ellipse cx="60" cy="38" rx="52" ry="20" fill="#cbd5e1" stroke="#64748b"/><ellipse cx="78" cy="34" rx="14" ry="6" fill="#93c5fd" stroke="#2563eb"/></svg>',
    cond: '<svg viewBox="0 0 120 70"><ellipse cx="60" cy="48" rx="52" ry="16" fill="#cbd5e1" stroke="#64748b"/><rect x="30" y="14" width="40" height="8" rx="3" fill="#64748b"/><rect x="66" y="12" width="6" height="26" fill="#64748b"/><ellipse cx="69" cy="40" rx="12" ry="5" fill="#fde68a" stroke="#b45309"/></svg>',
    gauge: '<svg viewBox="0 0 120 70"><path d="M20 60 A40 40 0 0 1 100 60" fill="none" stroke="#cbd5e1" stroke-width="10"/><path d="M20 60 A40 40 0 0 1 72 22" fill="none" stroke="#2563eb" stroke-width="10"/><line x1="60" y1="60" x2="80" y2="30" stroke="#1e293b" stroke-width="3"/></svg>',
    clock: '<svg viewBox="0 0 120 70"><circle cx="60" cy="36" r="28" fill="#fff" stroke="#64748b" stroke-width="3"/><line x1="60" y1="36" x2="60" y2="18" stroke="#1e293b" stroke-width="3"/><line x1="60" y1="36" x2="74" y2="42" stroke="#1e293b" stroke-width="3"/></svg>',
    measure: '<svg viewBox="0 0 120 70"><ellipse cx="60" cy="50" rx="40" ry="12" fill="#cbd5e1" stroke="#64748b"/><rect x="54" y="8" width="12" height="28" fill="#64748b"/><line x1="60" y1="36" x2="60" y2="48" stroke="#ef4444" stroke-width="3"/></svg>',
  };
  const NOTES = {
    period: ['측정 주기', 'measure', ['공장은 연마한 웨이퍼의 두께를 계측기로 재고, 그 결과로 다음 웨이퍼의 연마 시간을 고칩니다(Run-to-Run 보정).', '계측에는 시간과 비용이 들어 모든 웨이퍼를 재지 않고 일정 간격으로 재기도 합니다.'],
      ['실제 기록에서 측정 간격이 1, 5, 10장일 때 예측 오차는 2.7, 3.7, 4.3이었습니다.']],
    gain: ['보정 강도', 'gauge', ['보정 제어기는 최근 측정값에 가중치를 두어 다음 연마 시간을 정합니다.', '너무 약하면 장비 변화를 늦게 따라가고, 너무 세면 측정의 흔들림까지 따라가 결과가 오히려 흔들립니다.'],
      ['100%는 "목표 ÷ 예측 MRR" 그대로, 0%는 레시피 시간 고정입니다.']],
    restCut: ['휴지 후 첫 장', 'clock', ['장비는 교대, 점검으로 자주 멈춥니다.', '실제 기록에서 8분 넘게 쉰 뒤 첫 웨이퍼는 평균 2.8% 더 깎였고(71장), 둘째 장부터 평소로 돌아왔습니다.'],
      ['보정 제어기는 쉬었다는 것을 모릅니다. 시간을 줄이거나 더미 웨이퍼를 먼저 깎아 대응합니다.']],
    padAt: ['패드 교체', 'pad', ['공장에서 패드는 평균 약 250장(100~400장)마다 교체합니다.', '새 패드는 시험 웨이퍼 20~50장으로 길들인 뒤 씁니다.', '패드와 슬러리가 CMP 소모품 비용의 60% 이상, 패드만 약 1/3을 차지합니다.'],
      ['100%는 기록에서 가장 오래 쓴 패드(약 120~240장 분량)입니다. 새 패드 첫 장은 약 1.4% 더 깎였습니다.']],
    condAt: ['컨디셔너 교체', 'cond', ['컨디셔너는 다이아몬드 디스크로 패드 표면을 긁어 깎이는 힘을 유지합니다.', '공장에서 디스크는 약 50시간 쓰고 교체하며, 교체 후 길들이는 동안 장비가 약 2.5시간 멈춥니다.'],
      ['실제 기록 계수로 수명 전체를 쓰면 깎이는 속도가 약 13% 줄었습니다.']],
    pressure: ['연마 압력', 'gauge', ['교과서의 Preston 식은 깎이는 속도가 압력과 회전 속도에 비례한다고 봅니다.', '실제 공장은 레시피 압력을 거의 바꾸지 않습니다.'],
      ['실제 기록 범위(251~270)에서 압력 1%를 올리면 MRR이 0.68% 올랐습니다. 회전 속도와 슬러리 유량은 레시피 값으로 고정했습니다.']],
  };
  const noteSeen = new Set((() => { try { return JSON.parse(localStorage.getItem('expert-notes') || '[]'); } catch (e) { return []; } })());
  function showNote(key) {
    const [title, pic, fab, lab] = NOTES[key];
    const body = `<p class="kicker">현장 노트</p><div class="notebook"><nav>${Object.entries(NOTES).map(([k, n]) => `<button type="button" data-note="${k}" aria-pressed="${k === key}">${n[0]}</button>`).join('')}</nav>
      <article><h3>${title}</h3><div class="note-pic">${PIC[pic]}</div>
      <p class="note-head">실제 공장</p><ul>${fab.map(t => `<li>${t}</li>`).join('')}</ul>
      <p class="note-head">이 실험실</p><ul>${lab.map(t => `<li>${t}</li>`).join('')}</ul></article></div>`;
    if ($('card').open && $('card-body').querySelector('.notebook')) { $('card-body').innerHTML = body; return; }
    if ($('card').open) $('card').close('skip');
    return card(body, [['닫기', 'ok', true]]);
  }
  function firstNote(key) {
    if (!NOTES[key] || noteSeen.has(key) || playing || $('card').open) return;
    noteSeen.add(key); try { localStorage.setItem('expert-notes', JSON.stringify([...noteSeen])); } catch (e) {}
    showNote(key);
  }
  document.addEventListener('click', e => { const b = e.target.closest('button[data-note]'); if (b) { e.preventDefault(); showNote(b.dataset.note); } });

  function card(html, buttons) {
    return new Promise(resolve => {
      $('card-body').innerHTML = html;
      $('card-actions').replaceChildren(...buttons.map(([label, value, primary]) => {
        const b = document.createElement('button'); b.className = 'btn' + (primary ? ' primary' : ''); b.textContent = label; b.value = value; return b;
      }));
      const d = $('card'); d.onclose = () => resolve(d.returnValue); d.showModal();
    });
  }
  const HELP = [
    `<p class="kicker">전문가용 공정 실험실 · 1/3</p><h3>당신은 CMP 공정 엔지니어입니다</h3>
     <p>매 웨이퍼를 <b>1,000 nm ± 50 nm</b>만큼 깎아야 합니다. 깎이는 양 = 깎이는 속도(MRR) × 연마 시간입니다.</p>
     <p class="evidence">그런데 같은 레시피라도 <b>장비 상태가 웨이퍼마다 달라 MRR이 흔들립니다.</b> 실제 공장 기록(PHM 2016)에서 결과를 좌우한 것은 압력·슬러리 같은 조건보다 이런 장비 상태였습니다.</p>`,
    `<p class="kicker">2/3 · 엔지니어가 하는 일</p><h3>측정하고, 예측하고, 시간을 고친다</h3>
     <ul><li><b>측정</b>하면 모델이 지금 장비 상태를 알게 됩니다.</li><li>모델은 다음 장의 MRR을 <b>예측</b>합니다(10번 중 9번은 들어오는 범위와 함께).</li><li>예측에 맞춰 <b>연마 시간</b>을 고칩니다. 이것이 공장의 Run-to-Run 보정입니다.</li></ul>
     <p class="evidence">하지만 측정은 비싸고, 장비가 쉬거나 소모품을 바꾸면 상태가 갑자기 달라집니다. 엔지니어의 목표는 <b>품질을 지키면서 측정·교체·정지에 드는 비용을 줄이는 운영</b>입니다. 그래서 <b>운영 전략</b>이 필요합니다.</p>`,
    `<p class="kicker">3/3 · 이렇게 실습합니다</p><h3>전략을 정하고 → 돌려 보고 → 비교</h3>
     <ul><li>왼쪽 아래에서 <b>운영 전략</b> 다섯 가지를 고릅니다. 항목마다 실제 기록에서 확인된 근거가 적혀 있습니다.</li><li><b>▶ 24장 돌리기</b>를 누르면 몇 초 만에 하루치 공정이 돌아갑니다.</li><li>전략을 바꿔 다시 돌리면 <b>같은 장비 상태</b>(웨이퍼마다 오르내리는 흐름이 똑같은 하루)로 비교됩니다. 그래서 결과 차이는 장비가 아니라 전략 때문입니다.</li></ul>
     <p>도전 과제 다섯 개를 달성해 보세요. 왼쪽 아래 "오늘의 장비 상황"에서 다른 날(새 패드, 수명 막바지, 점검이 잦은 날, 무작위)도 골라 볼 수 있습니다. 슬라이더의 파란 구간은 실제 기록으로 확인된 범위, 주황 구간은 수식·가정으로 넓힌 범위입니다.</p>`,
  ];
  async function help() { for (let i = 0; i < HELP.length; i++) { const v = await card(HELP[i], i < HELP.length - 1 ? [['건너뛰기', 'skip'], ['다음', 'next', true]] : [['시작하기', 'ok', true]]); if (v !== 'next') break; } }

  // ---------- wiring ----------
  $('run').addEventListener('click', runNow);
  $('best').addEventListener('click', () => { renderReport(runs.length - 1); $('compare').showModal(); });
  $('rep-tabs').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) showTab(b.dataset.tab); });
  $('rep-graph').addEventListener('click', () => $('compare').close());
  $('compare-close').addEventListener('click', () => $('compare').close());
  $('help').addEventListener('click', help);
  $('reseed').addEventListener('click', () => {
    if (playing) return; seed = (seed * 7919 + 13) % 100000 + 1; runs = []; renderRuns(); renderCharts(null, 0); renderParts(null, null); renderCounts([]);
    $('insights').innerHTML = '<li>장비 상태를 바꿨습니다(다른 날의 장비). 같은 전략도 결과가 달라질 수 있어요. 그래서 전략은 같은 장비 상태에서 비교해야 공정합니다.</li>'; $('run-name').textContent = '아직 돌린 전략이 없습니다';
  });
  $('speed').addEventListener('click', e => {
    const b = e.target.closest('button[data-speed]'); if (!b) return;
    speed = Number(b.dataset.speed); $('speed').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
  });
  buildVars(); syncControls(); renderCharts(null, 0); renderParts(null, null); renderQuests(); renderRuns();
  $('insights').innerHTML = '<li>먼저 기본 전략(매 장 측정, 보정 100%) 그대로 한 번 돌려 보세요.</li>';
  help();
})();

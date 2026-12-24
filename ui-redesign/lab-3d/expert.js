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

  // ---------- strategy controls ----------
  const LABEL = {
    period: { 1: '매 장 측정', 2: '2장마다 측정', 3: '3장마다 측정', 5: '5장마다 측정', 0: '측정 안 함' },
    afterRest: { none: '휴지 대응 없음', shorten: '휴지 후 시간 단축', dummy: '휴지 후 더미' },
    padAt: { 0.6: '패드 60% 교체', 0.8: '패드 80% 교체', null: '패드 교체 안 함' },
    scenario: { low: '휴지 적음', mid: '휴지 보통', high: '휴지 잦음' },
  };
  const describe = s => [LABEL.period[s.period], `보정 ${Math.round(s.gain * 100)}%`, LABEL.afterRest[s.afterRest], LABEL.padAt[s.padAt], LABEL.scenario[s.scenario]].join(' · ');
  const parse = (key, v) => key === 'afterRest' || key === 'scenario' ? v : v === '' ? null : Number(v);
  function syncControls() {
    document.querySelectorAll('#strategy .seg').forEach(seg => seg.querySelectorAll('button').forEach(b =>
      b.setAttribute('aria-pressed', parse(seg.dataset.key, b.dataset.v) === strategy[seg.dataset.key])));
    $('gain').value = Math.round(strategy.gain * 100); $('gain-v').textContent = `${$('gain').value}%`;
  }
  $('strategy').addEventListener('click', e => {
    const b = e.target.closest('.seg button'); if (!b || playing) return;
    const key = b.closest('.seg').dataset.key; strategy[key] = parse(key, b.dataset.v); syncControls();
  });
  $('gain').addEventListener('input', () => { strategy.gain = Number($('gain').value) / 100; $('gain-v').textContent = `${$('gain').value}%`; });

  // ---------- charts ----------
  function renderCharts(r, upto) {
    const H = r ? r.history.slice(0, upto) : [], ev = r ? r.events.filter(e => e.n <= upto).map(e => ({ x: e.n, kind: e.kind, label: e.kind === 'pad' ? '패드' : '휴지' })) : [];
    Charts.render($('c-removal'), {
      xMax: 24, yMin: 850, yMax: 1150, yLabel: 'nm', band: { lo, hi }, refLine: C.target, events: ev,
      series: [
        { kind: 'line', color: 'gray', dashed: true, data: H.map(h => ({ x: h.n, y: h.baseline.removal })) },
        { kind: 'points', color: 'blue', data: H.map(h => ({ x: h.n, y: h.removal, hollow: !h.measured, title: `${h.n}번 ${fmt(h.removal)} nm · ${h.seconds}초${h.measured ? '' : ' · 측정 안 함'}${h.rested ? ' · 휴지 직후' : ''}` })) },
      ],
    });
    Charts.render($('c-mrr'), {
      xMax: 24, yMin: 230, yMax: 310, yLabel: 'nm/min', events: ev,
      range: H.map(h => ({ x: h.n, lo: h.prediction.low, hi: h.prediction.high })),
      series: [
        { kind: 'line', color: 'gray', dashed: true, data: H.map(h => ({ x: h.n, y: h.prediction.mrr })) },
        { kind: 'points', color: 'blue', data: H.map(h => ({ x: h.n, y: h.mrr, hollow: !h.measured, title: `${h.n}번 실제 ${h.mrr} / 예측 ${h.prediction.mrr} nm/min` })) },
      ],
    });
    Charts.render($('c-pad'), { xMax: 24, yMin: 0, yMax: 120, yLabel: '%', refLine: 100, events: ev,
      series: [{ kind: 'line', color: 'blue', data: H.map(h => ({ x: h.n, y: h.padShare * 100 })) }] });
    Charts.render($('c-time'), { xMax: 24, yMin: 190, yMax: 250, yLabel: 's', refLine: C.startTime, events: ev,
      series: [{ kind: 'line', color: 'blue', data: H.map(h => ({ x: h.n, y: h.seconds })) }, { kind: 'points', color: 'blue', data: H.map(h => ({ x: h.n, y: h.seconds })) }] });
  }

  // ---------- what the run says ----------
  function insights(r, prev) {
    const s = r.summary, st = r.strategy, out = [];
    out.push(`<b>${s.ok}/24장 목표 안</b> · 레시피 시간 그대로였다면 ${s.baselineOk}장 (${s.ok - s.baselineOk >= 0 ? '+' : ''}${s.ok - s.baselineOk}장). 점수 <b>${s.score}</b>.`);
    if (prev) { const d = s.score - prev.summary.score; out.push(`직전 전략(#${runs.length - 1})보다 점수 ${d >= 0 ? '+' : ''}${d}, 목표 안 ${s.ok - prev.summary.ok >= 0 ? '+' : ''}${s.ok - prev.summary.ok}장.`); }
    if (s.restWafers) out.push(`휴지 직후 ${s.restWafers}장 중 ${s.restOk}장 목표 안.` + (st.afterRest === 'none' && s.restOk < s.restWafers ? ' 쉬고 난 첫 장은 빨리 깎이는데 제어기는 이걸 모릅니다. "휴지 후 첫 장" 대응을 바꿔 보세요.' : ''));
    else if (st.afterRest === 'dummy') out.push(`더미 웨이퍼 ${s.dummies}장이 휴지 직후의 빠른 첫 장을 대신 깎았습니다. 제품 손실은 없지만 비용(−${s.dummies * C.points.dummy}점)이 들었습니다.`);
    if (st.period === 0) out.push('측정을 안 하면 모델이 장비 상태를 전혀 따라가지 못합니다. 예측이 계속 평균값(270)에 머무는 걸 MRR 그래프에서 보세요.');
    else if (st.period >= 3) out.push(`측정을 ${s.measures}회로 줄여 비용은 아꼈지만, 측정 사이에는 예측 범위(파란 띠)가 넓어집니다.`);
    else if (st.period === 1) out.push(`매 장 측정하면 가장 정확하지만 측정 비용이 −${s.measures * C.points.measure}점입니다. 2~3장마다로 줄이면 어떨까요?`);
    if (s.pads) out.push(`패드를 ${s.pads}번 바꿨습니다. 실제 기록에서 이 정도 사용량의 마모 효과는 작아서, 일찍 바꾸면 비용(−${s.pads * C.points.pad}점)이 더 클 수 있습니다.`);
    if (st.gain === 0 && st.period > 0) out.push('보정 0%면 측정해도 연마 시간을 안 고칩니다. 측정 비용만 들고 효과가 없습니다.');
    $('insights').innerHTML = out.map(t => `<li>${t}</li>`).join('');
  }

  const QUESTS = [
    ['목표 안 20장 이상 만들기', r => r.summary.ok >= 20],
    ['점수 155점 이상 (정확도와 비용의 균형)', r => r.summary.score >= 155],
    ['휴지 잦음에서 휴지 직후 불량 0장', r => r.strategy.scenario === 'high' && r.history.every(h => !h.rested || h.ok)],
  ];
  function renderQuests() { $('quests').innerHTML = QUESTS.map(([t], i) => `<li data-done="${done.has(i)}">${done.has(i) ? '✓' : '○'} ${t}</li>`).join(''); }
  function renderRuns(active) {
    $('runs').innerHTML = runs.length ? runs.map((r, i) => `<tr data-i="${i}" ${i === active ? 'class="active"' : ''}><td>${i + 1}</td><td>${describe(r.strategy)}</td><td>${r.summary.ok}/24</td><td>${r.summary.measures}회</td><td>${r.summary.pads} · ${r.summary.dummies}</td><td><b>${r.summary.score}</b></td></tr>`).join('')
      : '<tr><td colspan="6" class="muted">전략을 돌리면 여기에 쌓입니다.</td></tr>';
    $('best').textContent = runs.length ? `최고 점수 ${Math.max(...runs.map(r => r.summary.score))}` : '최고 점수 —';
  }
  $('runs').addEventListener('click', e => {
    const i = Number(e.target.closest('tr[data-i]')?.dataset.i); if (playing || Number.isNaN(i)) return;
    const r = runs[i]; renderCharts(r, 24); insights(r, runs[i - 1]); renderRuns(i); $('run-name').textContent = `#${i + 1} ${describe(r.strategy)}`;
  });

  // ---------- running a strategy ----------
  async function play(r) {
    const step = { 1: 700, 4: 220, 16: 60 }[speed];
    for (const h of r.history) {
      const e = r.events.filter(x => x.n === h.n);
      if (e.some(x => x.kind === 'rest')) { look.platen = 0; tag(`⏸ 휴지 ${C.restMinutes}분`); await wait(step * 2.5); look.platen = 30; }
      if (e.some(x => x.kind === 'pad')) { look.platen = 0; look.cond = true; tag('패드 교체'); await wait(step * 2.5); look.cond = false; look.platen = 30; }
      if (h.rested && r.strategy.afterRest === 'dummy') { tag('더미 웨이퍼'); }
      look.id = h.n; look.where = 'head'; look.gapGoal = 0; look.polishing = true; tag(`웨이퍼 ${h.n} · ${h.seconds}초`);
      await wait(step);
      look.polishing = false; look.gapGoal = T;
      if (h.measured) { look.where = 'stage'; scene?.startMeasuring(Math.max(0.2, step / 1000)); }
      else look.where = 'pedestal';
      renderCharts(r, h.n);
      await wait(step * 0.6);
    }
    tag(''); look.where = 'pedestal'; look.id = 0;
  }
  async function runNow() {
    if (playing) return; playing = true; $('run').disabled = $('reseed').disabled = true;
    const r = Sim.run({ Tool: window.Lab3DTool, seed, strategy: { ...strategy } });
    runs.push(r); $('run-name').textContent = `#${runs.length} ${describe(r.strategy)}`; $('insights').innerHTML = '<li class="muted">돌리는 중…</li>';
    await play(r);
    insights(r, runs[runs.length - 2]); renderRuns(runs.length - 1);
    const fresh = QUESTS.map(([, ok], i) => ok(r) && !done.has(i) ? i : -1).filter(i => i >= 0);
    fresh.forEach(i => done.add(i)); renderQuests();
    playing = false; $('run').disabled = $('reseed').disabled = false;
    if (fresh.length) card(`<p class="kicker">도전 과제 달성</p><h3>✓ ${fresh.map(i => QUESTS[i][0]).join('<br>✓ ')}</h3><p>${done.size === QUESTS.length ? '세 과제를 모두 달성했습니다. 이제 공장의 공정 엔지니어처럼 정확도와 비용을 저울질할 수 있어요.' : `남은 과제 ${QUESTS.length - done.size}개.`}</p>`, [['계속', 'ok', true]]);
  }

  // ---------- cards ----------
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
     <p class="evidence">하지만 측정은 비싸고, 장비가 쉬거나 패드를 바꾸면 상태가 갑자기 달라집니다. 그래서 <b>운영 전략</b>이 필요합니다.</p>`,
    `<p class="kicker">3/3 · 이렇게 실습합니다</p><h3>전략을 정하고 → 돌려 보고 → 비교</h3>
     <ul><li>왼쪽 아래에서 <b>운영 전략</b> 다섯 가지를 고릅니다. 항목마다 실제 기록에서 확인된 근거가 적혀 있습니다.</li><li><b>▶ 24장 돌리기</b>를 누르면 몇 초 만에 하루치 공정이 돌아갑니다.</li><li>전략을 바꿔 다시 돌리면 <b>같은 장비 운</b>으로 비교됩니다. 결과 차이는 운이 아니라 전략 때문입니다.</li></ul>
     <p>도전 과제 세 개를 달성해 보세요.</p>`,
  ];
  async function help() { for (let i = 0; i < HELP.length; i++) { const v = await card(HELP[i], i < HELP.length - 1 ? [['건너뛰기', 'skip'], ['다음', 'next', true]] : [['시작하기', 'ok', true]]); if (v !== 'next') break; } }

  // ---------- wiring ----------
  $('run').addEventListener('click', runNow);
  $('help').addEventListener('click', help);
  $('reseed').addEventListener('click', () => {
    if (playing) return; seed = (seed * 7919 + 13) % 100000 + 1; runs = []; renderRuns(); renderCharts(null, 0);
    $('insights').innerHTML = '<li>장비 운을 새로 뽑았습니다. 같은 전략도 결과가 달라질 수 있어요. 한 판에는 운이 섞이기 때문에, 전략은 같은 운에서 비교해야 공정합니다.</li>'; $('run-name').textContent = '아직 돌린 전략이 없습니다';
  });
  $('speed').addEventListener('click', e => {
    const b = e.target.closest('button[data-speed]'); if (!b) return;
    speed = Number(b.dataset.speed); $('speed').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
  });
  syncControls(); renderCharts(null, 0); renderQuests(); renderRuns();
  $('insights').innerHTML = '<li>먼저 기본 전략(매 장 측정, 보정 100%) 그대로 한 번 돌려 보세요.</li>';
  help();
})();

/* Expert process console: the student decides polish time, measuring and pad changes for 24 wafers.
 * The tool state comes from tool-model.js (PHM 2016) through expert-sim.js; the 3D view only shows what happens,
 * so it is driven by buttons (a small view is hard to drag in). */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const Sim = window.LabExpertSim, Charts = window.LabExpertCharts, P = window.Lab3DProcess;
  const fmt = v => Math.round(v).toLocaleString('ko-KR'), fmt1 = v => v.toFixed(1);
  
  const seed = Number(new URLSearchParams(location.search).get('seed')) || (Date.now() % 100000) + 1;

  let game = Sim.create({ seed, Tool: window.Lab3DTool }), info = null, busy = false, speed = 4, guesses = {};
  const C = game.C, lo = C.target * (1 - C.tol), hi = C.target * (1 + C.tol);

  // ---------- 3D view: a view object the scene draws from ----------
  const T = P.constants.headTravel;
  const look = { where: 'pedestal', id: 1, gap: T, gapGoal: T, polishing: false, platen: 30, cond: false, measuring: false };
  const spin = { platen: 0, carrier: 0, sweep: 0 };
  let scene = null;
  try {
    scene = window.CMPLab3DScene.create({
      canvas: $('scene'), constants: P.constants,
      on: { press: name => { if (name === 'stage') $('measure')?.click(); }, wafer: target => { if (target === 'stage') $('measure')?.click(); else if (target === 'pedestal') $('skip')?.click(); } },
    });
  } catch (e) { $('scene').replaceWith(Object.assign(document.createElement('p'), { className: 'muted', textContent: '이 브라우저에서는 3D 화면을 열 수 없습니다(WebGL 2 필요). 실험은 그대로 할 수 있습니다.' })); }
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    look.gap += Math.sign(look.gapGoal - look.gap) * Math.min(Math.abs(look.gapGoal - look.gap), dt * 0.25);
    const rpm = look.polishing ? 90 : look.platen;
    spin.platen += rpm * Math.PI / 30 * dt; spin.carrier += (look.polishing ? 87 : 0) * Math.PI / 30 * dt; if (look.cond) spin.sweep += dt * 2;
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
  const CHAPTERS = {
    1: ['1장 · 같은 레시피, 다른 결과', '<p>먼저 레시피대로 <b>같은 시간(222초)</b>으로 4장을 깎아 봅니다. 연마가 끝나면 <b>측정</b>해서 결과를 확인하세요.</p><p class="evidence">같은 조건인데 결과가 같을까요? 장비 상태는 실제 공장 기록처럼 웨이퍼마다 조금씩 달라집니다.</p>'],
    2: ['2장 · 측정하고 보정하기', '<p>이제 <b>연마 시간</b>을 직접 정할 수 있습니다. 모델은 측정값으로 장비 상태를 추정해 다음 장의 MRR을 예측합니다.</p><p class="evidence">시간 막대를 움직여 <b>예상 제거량 범위를 초록 목표 칸 안에</b> 넣어 보세요. 어렵다면 [권장대로]를 누르면 됩니다.</p>'],
    3: ['3장 · 장비 상태 사건', '<p>실제 공장에서는 교대, 점검으로 장비가 멈춥니다. 쉬고 난 뒤 장비는 어떻게 깎을까요?</p><p class="evidence">사건이 생기면 실제 기록에서 확인된 사실을 알려 드립니다. 결과를 <b>먼저 맞혀 보는</b> 장도 있습니다.</p>'],
    4: ['4장 · 측정 줄이기', '<p>측정은 시간과 비용이 듭니다. 마지막 6장은 <b>측정을 2번만</b> 할 수 있습니다.</p><p class="evidence">측정하지 않으면 예측 범위가 넓어집니다. 언제 잴지, 패드를 언제 바꿀지 판단해 보세요. 패드 사용량이 실제 기록 범위를 넘으면 예측 근거가 약해집니다.</p>'],
  };

  // ---------- panels ----------
  function rangeOf(p, seconds) { return { mid: p.mrr * seconds / 60, low: p.low * seconds / 60, high: p.high * seconds / 60 }; }
  const pos = v => Math.max(0, Math.min(100, (v - 850) / 300 * 100));
  function renderNext() {
    const s = game.status;
    $('pad-value').textContent = `${Math.round(s.padShare * 100)}%`;
    $('pad-bar').style.width = `${Math.min(100, s.padShare * 100)}%`; $('pad-bar').dataset.over = s.beyondRecord;
    $('chapter-pill').textContent = info ? `${info.chapter}장 · ${info.chapterTitle}` : '실험 끝';
    const done = game.history.length, measured = game.history.filter(r => r.measured), okN = measured.filter(r => r.shown.ok).length;
    $('score').textContent = `측정 ${measured.length}장 중 목표 안 ${okN} · 미확인 ${done - measured.length}`;
    if (!info) return;
    $('wafer-no').textContent = `웨이퍼 ${info.n} / ${C.total}` + (info.measureLeft != null ? ` · 남은 측정 ${info.measureLeft}회` : '');
    const p = info.prediction, t = Number($('time').value);
    $('pred-mrr').textContent = `${fmt1(p.mrr)} nm/min`;
    $('pred-range').textContent = `10번 중 9번은 ${fmt1(p.low)}~${fmt1(p.high)}`;
    $('time-value').textContent = `${t} s`;
    $('rec-text').textContent = info.timeLocked ? '1장은 레시피 시간(222초) 고정' : `권장 ${info.recommended} s = 목표 1,000 nm ÷ 예상 MRR`;
    $('time').disabled = info.timeLocked || busy; $('use-rec').disabled = info.timeLocked || busy;
    $('pad-change').disabled = busy;
    const r = rangeOf(p, t);
    $('aim-range').style.left = `${pos(r.low)}%`; $('aim-range').style.width = `${pos(r.high) - pos(r.low)}%`; $('aim-mid').style.left = `${pos(r.mid)}%`;
    const inside = r.low >= lo && r.high <= hi, center = r.mid >= lo && r.mid <= hi;
    $('aim-text').textContent = `예상 제거량 ${fmt(r.mid)} nm (${fmt(r.low)}~${fmt(r.high)}) · ` +
      (inside ? '범위 전체가 목표 안이에요.' : center ? '가운데는 목표 안, 범위 끝은 벗어날 수 있어요.' : r.mid > hi ? '너무 많이 깎일 것 같아요. 시간을 줄여 보세요.' : '덜 깎일 것 같아요. 시간을 늘려 보세요.');
  }
  function renderLast(rec) {
    const v = rec.shown;
    const verdict = !rec.measured ? '<span class="verdict unknown">? 측정 안 함</span>' : v.ok ? '<span class="verdict ok">✓ 목표 안</span>' : `<span class="verdict bad">✕ 목표 ${v.removal > C.target ? '초과' : '미달'}</span>`;
    $('last-body').innerHTML = `${verdict}<dl>
      <dt>웨이퍼</dt><dd>${rec.n}번${rec.rested ? ' · 휴지 직후' : ''}${rec.padIsNew ? ' · 새 패드' : ''}</dd>
      <dt>연마 시간</dt><dd>${rec.seconds} s</dd>
      <dt>계측 제거량</dt><dd>${rec.measured ? fmt(v.removal) + ' nm' : '—'}</dd>
      <dt>계측 MRR</dt><dd>${rec.measured ? fmt1(v.mrr) + ' nm/min' : '—'}</dd>
      <dt>예측했던 MRR</dt><dd>${fmt1(rec.prediction.mrr)} nm/min</dd></dl>`;
    $('coach').textContent = rec.coach + (guesses[rec.n] != null && rec.measured ? ` (내 예상 ${fmt(guesses[rec.n])} nm → 실제 ${fmt(v.removal)} nm)` : '');
  }
  function renderCharts(final = false) {
    const H = game.history, ev = game.events.map(e => ({ x: e.n, kind: e.kind, label: e.kind === 'pad' ? '패드 교체' : `휴지 ${e.minutes}분` }));
    const seen = r => final || r.measured;
    Charts.render($('c-removal'), {
      xMax: 24, yMin: 850, yMax: 1150, yLabel: 'nm', band: { lo, hi }, refLine: C.target, events: ev,
      series: [
        { kind: 'line', color: 'gray', dashed: true, data: H.filter(seen).map(r => ({ x: r.n, y: r.baseline.removal })) },
        { kind: 'points', color: 'blue', data: H.filter(seen).map(r => ({ x: r.n, y: r.truth.removal, hollow: !r.measured, title: `${r.n}번 ${fmt(r.truth.removal)} nm${r.measured ? '' : ' (측정 안 함, 끝나고 공개)'}` })) },
      ],
    });
    Charts.render($('c-mrr'), {
      xMax: 24, yMin: 230, yMax: 310, yLabel: 'nm/min', events: ev,
      range: H.map(r => ({ x: r.n, lo: r.prediction.low, hi: r.prediction.high })),
      series: [
        { kind: 'line', color: 'gray', dashed: true, data: H.map(r => ({ x: r.n, y: r.prediction.mrr })) },
        { kind: 'points', color: 'blue', data: H.filter(seen).map(r => ({ x: r.n, y: r.truth.mrr, hollow: !r.measured, title: `${r.n}번 ${fmt1(r.truth.mrr)} nm/min` })) },
      ],
    });
    Charts.render($('c-pad'), { xMax: 24, yMin: 0, yMax: 120, yLabel: '%', refLine: 100, events: ev,
      series: [{ kind: 'line', color: 'blue', data: H.map(r => ({ x: r.n, y: r.padUsage / C.padUsageSeen * 100 })) }] });
    Charts.render($('c-time'), { xMax: 24, yMin: 180, yMax: 260, yLabel: 's', refLine: C.startTime, events: ev,
      series: [{ kind: 'line', color: 'blue', data: H.map(r => ({ x: r.n, y: r.seconds })) }, { kind: 'points', color: 'blue', data: H.map(r => ({ x: r.n, y: r.seconds })) }] });
  }
  function setActions(kind) {
    const a = $('actions');
    if (kind === 'go') a.innerHTML = '<button type="button" class="btn primary wide" id="go">▶ 연마 시작</button>';
    else if (kind === 'after') {
      const noBudget = info.measureLeft === 0;
      a.innerHTML = `<button type="button" class="btn primary wide" id="measure" ${noBudget ? 'disabled' : ''}>📏 측정하기</button><button type="button" class="btn wide" id="skip">➜ 측정 없이 반출</button>`;
    } else a.innerHTML = '<button type="button" class="btn primary wide" id="report">결과 리포트 보기</button>';
  }

  // ---------- flow ----------
  async function prepare() {
    info = game.current();
    if (!info) { setActions('report'); renderNext(); renderCharts(true); return report(); }
    const prev = game.history[game.history.length - 1];
    if (!prev || prev.chapter !== info.chapter) {
      const [title, body] = CHAPTERS[info.chapter];
      await card(`<p class="kicker">웨이퍼 ${info.n}~</p><h3>${title}</h3>${body}`, [['시작', 'ok', true]]);
    }
    if (info.rest) {
      look.platen = 0; tag(`⏸ 휴지 ${info.rest.minutes}분 · ${info.rest.reason}`);
      await card(`<p class="kicker">장비 상태 사건</p><h3>⏸ 장비가 ${info.rest.minutes}분 쉬었습니다 (${info.rest.reason})</h3>
        <p class="evidence">실제 공장 기록에서, 8분 넘게 쉰 뒤 <b>첫 웨이퍼는 평균 2.8% 더 빨리</b> 깎였습니다(빠진 기록 없이 실제로 쉰 71장). 두 번째 장부터는 평소로 돌아왔습니다.</p>
        <p>모델의 예측에는 이 효과가 반영되어 있습니다. 이번 장의 연마 시간을 정해 보세요.</p>`, [['확인', 'ok', true]]);
      look.platen = 30; tag('');
    }
    $('time').value = info.timeLocked ? C.startTime : (game.history.length ? game.history[game.history.length - 1].seconds : C.startTime);
    look.where = 'pedestal'; look.id = info.n; look.gapGoal = T;
    setActions('go'); renderNext();
  }
  async function go() {
    if (busy) return; busy = true;
    const seconds = Number($('time').value);
    if (info.askGuess) {
      const r = rangeOf(info.prediction, seconds);
      const g = await card(`<p class="kicker">먼저 맞혀 보기</p><h3>이번 장은 몇 nm 깎일까요?</h3><p>방금 쉬고 난 첫 장입니다. 연마 시간 ${seconds}초 기준, 모델 예상은 ${fmt(r.mid)} nm입니다.</p>
        <input type="range" id="guess" min="900" max="1100" step="5" value="${Math.round(r.mid / 5) * 5}" oninput="document.getElementById('guess-v').textContent=this.value+' nm'">
        <p style="text-align:center"><b id="guess-v">${Math.round(r.mid / 5) * 5} nm</b></p>`, [['이 값으로 예상', 'ok', true]]);
      if (g === 'ok') guesses[info.n] = Number(document.getElementById('guess').value);
    }
    $('actions').querySelectorAll('button').forEach(b => b.disabled = true); renderNext();
    look.where = 'head'; await wait(500); look.gapGoal = 0; await wait(600);
    game.polish(seconds);
    look.polishing = true; tag(`연마 중 · ${seconds}초`); await wait(seconds / 20 / speed * 1000 + 400); look.polishing = false; tag('');
    look.gapGoal = T; await wait(600);
    setActions('after');
  }
  async function finish(measure) {
    $('actions').querySelectorAll('button').forEach(b => b.disabled = true);
    if (measure) { look.where = 'stage'; await wait(450); scene?.startMeasuring(1.4); tag('계측 중'); await wait(1500); tag(''); }
    else { look.where = 'pedestal'; await wait(450); }
    const rec = game.finish(measure);
    look.where = null; await wait(250);
    renderLast(rec); renderCharts(); busy = false;
    await prepare();
  }
  async function padChange() {
    if (busy) return; busy = true; renderNext();
    tag('패드 교체 중'); look.platen = 0; look.cond = true; await wait(1800); look.cond = false; look.platen = 30; tag('');
    game.replacePad(); busy = false; renderNext();
    $('coach').textContent = '새 패드를 붙였습니다. 실제 기록에서 새 패드의 첫 장은 평소와 조금 다르게 깎였습니다.';
  }
  async function report() {
    const s = game.summary(), H = game.history;
    const hidden = H.filter(r => !r.measured), hiddenBad = hidden.filter(r => !r.truth.ok).length;
    renderCharts(true);
    const g = Object.entries(guesses).map(([n, v]) => { const r = H.find(x => x.n === Number(n)); return `<li>${n}번 웨이퍼: 내 예상 ${fmt(v)} nm → 실제 ${fmt(r.truth.removal)} nm</li>`; }).join('');
    const again = await card(`<p class="kicker">실험 끝</p><h3>결과 리포트</h3>
      <table>
        <tr><td>목표 안 (24장 전체, 미측정 포함)</td><td>${s.totalOk} / ${s.total}</td></tr>
        <tr><td>처음 시간(222초) 그대로였다면</td><td>${s.baselineOk} / ${s.total}</td></tr>
        <tr><td>측정 횟수</td><td>${s.measured}회</td></tr>
        <tr><td>측정 안 한 ${hidden.length}장 중 실제로 목표 밖</td><td>${hiddenBad}장</td></tr>
      </table>
      <p class="evidence">한 판에는 운이 섞입니다. 같은 장비 모델로 400판을 돌리면 <b>매번 측정하고 권장 시간을 쓴 경우 평균 75%</b>, <b>처음 시간 그대로는 60%</b>가 목표 안이었습니다(4판 중 1판은 그대로가 같거나 나음).</p>
      ${g ? `<p><b>먼저 맞혀 보기</b></p><ul>${g}</ul>` : ''}
      <p><b>오늘 확인한 것</b></p>
      <ul><li>같은 레시피라도 장비 상태가 웨이퍼마다 달라 결과가 흔들린다.</li><li>쉬고 난 첫 장, 새 패드 첫 장처럼 장비 상태가 바뀌는 순간이 있다.</li><li>측정을 줄이면 예측 범위만 보고 판단해야 하고, 그만큼 놓치는 웨이퍼가 생긴다.</li></ul>
      <p class="muted">그래프의 빈 동그라미가 측정하지 않았던 웨이퍼의 실제 결과입니다.</p>`, [['그래프 보기', 'close'], ['다시 하기', 'again', true]]);
    if (again === 'again') location.reload();
  }

  // ---------- wiring ----------
  document.addEventListener('click', e => {
    const id = e.target.closest('button')?.id;
    if (id === 'go') go(); else if (id === 'measure') finish(true); else if (id === 'skip') finish(false);
    else if (id === 'report') report(); else if (id === 'pad-change') padChange();
    else if (id === 'use-rec' && info) { $('time').value = info.recommended; renderNext(); }
  });
  $('time').addEventListener('input', renderNext);
  $('speed').addEventListener('click', e => {
    const b = e.target.closest('button[data-speed]'); if (!b) return;
    speed = Number(b.dataset.speed); $('speed').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
  });

  renderCharts();
  card(`<p class="kicker">전문가용 공정 실험실</p><h3>당신은 CMP 공정 엔지니어입니다</h3>
    <p>오늘 웨이퍼 24장을 <b>1,000 nm ± 50 nm</b>만큼 깎아야 합니다.</p>
    <p>그런데 장비는 매번 조금씩 다르게 깎습니다. <b>측정하고, 예측하고, 연마 시간을 고쳐서</b> 목표를 맞추세요.</p>
    <p class="evidence">장비 상태는 PHM 2016 CMP 대회의 <b>실제 공장 기록</b>으로 학습한 모델이 만듭니다. 슬러리·회전 속도처럼 기록에서 효과를 확인하지 못한 조건은 레시피 값으로 고정했습니다.</p>`,
    [['시작하기', 'ok', true]]).then(prepare);
})();

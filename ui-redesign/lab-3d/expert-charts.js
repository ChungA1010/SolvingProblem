// LabExpertCharts: tiny SVG line/point chart, x = wafer number 1..xMax.
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const W = 360, H = 190, L = 40, R = 8, T = 22, B = 30;
  const COLORS = {
    blue: 'var(--c-blue, #2563eb)',
    gray: 'var(--c-gray, #94a3b8)',
    orange: 'var(--c-orange, #ea580c)',
  };
  const MUTED = 'var(--c-muted, #64748b)';
  const GRID = 'var(--c-grid, #e5e7eb)';

  function el(parent, tag, attrs, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = String(text);
    parent.appendChild(e);
    return e;
  }

  function niceTicks(min, max, n = 5) {
    if (!(max > min)) return [min];
    const raw = (max - min) / Math.max(1, n - 1);
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / mag;
    const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
    const out = [];
    for (let k = Math.ceil(min / step - 1e-9); k * step <= max + step * 1e-9; k++) {
      out.push(+(k * step).toPrecision(12) + 0); // kill float drift and -0
    }
    return out;
  }

  function render(svg, spec) {
    const xMax = spec.xMax || 24;
    const { yMin, yMax } = spec;
    const fmt = spec.yFormat || (v => String(+v.toFixed(3)));
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('font-size', '10');
    svg.style.width = '100%';
    svg.style.height = '100%';

    // x domain padded by half a wafer so event lines at x-0.5 and edge points fit
    const sx = x => L + ((x - 0.5) / xMax) * (W - L - R);
    const clampY = y => Math.min(yMax, Math.max(yMin, y));
    const sy = y => T + (1 - (clampY(y) - yMin) / (yMax - yMin || 1)) * (H - T - B);
    const x0 = sx(0.5), x1 = sx(xMax + 0.5), yTop = T, yBot = H - B;

    // target band + ref line
    if (spec.band) {
      const a = sy(spec.band.hi), b = sy(spec.band.lo);
      el(svg, 'rect', { x: x0, y: a, width: x1 - x0, height: Math.max(0, b - a), fill: 'var(--c-band, #dcfce7)' });
    }

    // grid + y ticks
    const yTicks = spec.yTicks || niceTicks(yMin, yMax, 5);
    for (const v of yTicks) {
      if (v < yMin || v > yMax) continue;
      const y = sy(v);
      el(svg, 'line', { x1: x0, x2: x1, y1: y, y2: y, stroke: GRID, 'stroke-width': 1 });
      el(svg, 'text', { x: x0 - 4, y: y + 3.5, 'text-anchor': 'end', fill: MUTED }, fmt(v));
    }
    if (spec.refLine != null) {
      const y = sy(spec.refLine);
      el(svg, 'line', { x1: x0, x2: x1, y1: y, y2: y, stroke: MUTED, 'stroke-width': 1, 'stroke-dasharray': '4 3' });
    }

    // x axis + ticks
    el(svg, 'line', { x1: x0, x2: x1, y1: yBot, y2: yBot, stroke: MUTED, 'stroke-width': 1 });
    for (const t of [1, 5, 10, 15, 20, 24]) {
      if (t > xMax) continue;
      el(svg, 'line', { x1: sx(t), x2: sx(t), y1: yBot, y2: yBot + 3, stroke: MUTED });
      el(svg, 'text', { x: sx(t), y: yBot + 13, 'text-anchor': 'middle', fill: MUTED }, t);
    }
    if (spec.xLabel) el(svg, 'text', { x: x1, y: H - 3, 'text-anchor': 'end', fill: MUTED }, spec.xLabel);
    if (spec.yLabel) el(svg, 'text', { x: 2, y: 10, fill: MUTED }, spec.yLabel);

    // 90% prediction range polygon (null lo/hi skipped)
    const rg = (spec.range || []).filter(p => p.lo != null && p.hi != null);
    if (rg.length) {
      const pts = rg.map(p => `${sx(p.x)},${sy(p.hi)}`)
        .concat(rg.slice().reverse().map(p => `${sx(p.x)},${sy(p.lo)}`));
      el(svg, 'polygon', { points: pts.join(' '), fill: 'var(--c-range, rgba(37,99,235,.15))', stroke: 'none' });
    }

    // events: dashed vertical line + chip at top
    for (const ev of spec.events || []) {
      const x = sx(ev.x - 0.5);
      const c = ev.kind === 'pad' ? COLORS.blue : COLORS.gray;
      el(svg, 'line', { x1: x, x2: x, y1: yTop, y2: yBot, stroke: c, 'stroke-width': 1, 'stroke-dasharray': '3 3' });
      if (ev.label) {
        const w = String(ev.label).length * 10 + 8; // ponytail: rough width for Hangul at 10px; use getBBox if chips misfit
        const cx = Math.min(Math.max(x, x0 + w / 2), x1 - w / 2);
        el(svg, 'rect', { x: cx - w / 2, y: 4, width: w, height: 14, rx: 3, fill: '#fff', stroke: c });
        el(svg, 'text', { x: cx, y: 14.5, 'text-anchor': 'middle', fill: c }, ev.label);
      }
    }

    // series
    for (const s of spec.series || []) {
      const c = COLORS[s.color] || COLORS.blue;
      const data = s.data || [];
      if (s.kind === 'points') {
        for (const p of data) {
          if (p.y == null) continue;
          const dot = el(svg, 'circle', {
            cx: sx(p.x), cy: sy(p.y), r: 3.5,
            fill: p.hollow ? '#fff' : c, stroke: c, 'stroke-width': 1.5,
          });
          if (p.title) el(dot, 'title', {}, p.title);
        }
        continue;
      }
      let d = '', prev = null;
      for (const p of data) {
        if (p.y == null) { prev = null; continue; }
        const X = sx(p.x), Y = sy(p.y);
        if (!prev) d += `M${X},${Y}`;
        else if (s.kind === 'step') d += `H${X}V${Y}`;
        else d += `L${X},${Y}`;
        prev = p;
      }
      if (d) {
        const path = el(svg, 'path', { d, fill: 'none', stroke: c, 'stroke-width': 1.8, 'stroke-linejoin': 'round' });
        if (s.dashed) path.setAttribute('stroke-dasharray', '5 4');
      }
    }
  }

  window.LabExpertCharts = { render, niceTicks };
})();

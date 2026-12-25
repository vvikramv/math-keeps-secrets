/*
 * W8: Elliptic curve explorer.
 * Mount: <div class="ec" data-mode="real|finite"></div>
 *   real   : y^2 = x^3 + ax + b over the real numbers. Click the curve to place P (and Q).
 *            Shows the chord (P + Q) or tangent (2P) construction, and multiples k·P.
 *   finite : y^2 = x^3 - x + 1 mod p as a scatter of dots; step through multiples k·P.
 * Exports the point arithmetic to Node for tests.
 */
(function () {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';

  // ---------- arithmetic over the reals (P = null is the point at infinity O) ----------
  function addReal(P, Q, a) {
    if (!P) return Q; if (!Q) return P;
    let m;
    if (Math.abs(P.x - Q.x) < 1e-9) {
      if (Math.abs(P.y + Q.y) < 1e-9) return null;          // vertical line: P + (-P) = O
      m = (3 * P.x * P.x + a) / (2 * P.y);                   // tangent (doubling)
    } else m = (Q.y - P.y) / (Q.x - P.x);                    // chord
    const x = m * m - P.x - Q.x;
    return { x: x, y: m * (P.x - x) - P.y, m: m };
  }

  // ---------- arithmetic mod p ----------
  function md(a, p) { return ((a % p) + p) % p; }
  function inv(a, p) {                                       // extended Euclid (Lesson 2.3)
    let r0 = p, r1 = md(a, p), t0 = 0, t1 = 1;
    while (r1) { const q = Math.floor(r0 / r1); [r0, r1] = [r1, r0 - q * r1]; [t0, t1] = [t1, t0 - q * t1]; }
    return r0 === 1 ? md(t0, p) : null;
  }
  function addMod(P, Q, a, p) {
    if (!P) return Q; if (!Q) return P;
    let num, den;
    if (P.x === Q.x) {
      if (md(P.y + Q.y, p) === 0) return null;
      num = 3 * P.x * P.x + a; den = 2 * P.y;
    } else { num = Q.y - P.y; den = Q.x - P.x; }
    const di = inv(den, p), m = md(md(num, p) * di, p);
    const x = md(m * m - P.x - Q.x, p);
    return { x: x, y: md(m * (P.x - x) - P.y, p), m: m, num: md(num, p), den: md(den, p), inv: di };
  }
  function pointsMod(a, b, p) {
    const pts = [];
    for (let x = 0; x < p; x++) for (let y = 0; y < p; y++) if (md(y * y - (x * x * x + a * x + b), p) === 0) pts.push({ x: x, y: y });
    return pts;
  }
  function multiples(P, a, p) {                              // [P, 2P, ..., until O]
    const out = [P]; let R = P;
    for (let i = 0; i < 4 * p; i++) { R = addMod(R, P, a, p); if (!R) break; out.push(R); }
    return out;
  }

  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }
  function f2(v) { const r = Math.round(v * 100) / 100; return (r < 0 ? '−' : '') + Math.abs(r).toString(); }
  function pt(P) { return P ? '(' + f2(P.x) + ', ' + f2(P.y) + ')' : 'O (the point at infinity)'; }

  // ======================= real mode =======================
  function mountReal(host) {
    const el = window.Course.el;
    const aIn = el('input', { type: 'range', min: '-3', max: '2', step: '0.5', value: '-1', 'aria-label': 'a' });
    const bIn = el('input', { type: 'range', min: '-1', max: '3', step: '0.5', value: '1', 'aria-label': 'b' });
    const aV = el('strong'), bV = el('strong');
    const opSel = el('select', { 'aria-label': 'Operation' }, [el('option', { value: 'add', text: 'Add: P + Q (chord)' }), el('option', { value: 'dbl', text: 'Double: 2P (tangent)' })]);
    const moveSel = el('select', { 'aria-label': 'Clicking moves' }, [el('option', { value: 'P', text: 'P' }), el('option', { value: 'Q', text: 'Q' })]);
    const multBtn = el('button', { type: 'button', text: 'Next multiple k·P' });
    const resetBtn = el('button', { type: 'button', class: 'secondary', text: 'Reset' });
    host.appendChild(el('div', { class: 'widget-controls' }, [
      el('label', null, [el('span', null, ['a = ', aV]), aIn]),
      el('label', null, [el('span', null, ['b = ', bV]), bIn]),
      el('label', null, ['Operation', opSel]),
      el('label', null, ['Clicking the curve moves', moveSel]),
      el('div', { class: 'buttons' }, [multBtn, resetBtn]),
    ]));
    const W = 420, H = 420, X0 = -2.5, X1 = 5.5, Y0 = -13, Y1 = 13;
    const sx = function (x) { return (x - X0) / (X1 - X0) * W; };
    const sy = function (y) { return H - (y - Y0) / (Y1 - Y0) * H; };
    const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'ec-svg', role: 'img', 'aria-label': 'Elliptic curve over the real numbers' });
    const cid = 'ec-clip-' + Math.random().toString(36).slice(2);
    const defs = svgEl('defs'); const cp = svgEl('clipPath', { id: cid }); cp.appendChild(svgEl('rect', { x: 0, y: 0, width: W, height: H })); defs.appendChild(cp); svg.appendChild(defs);
    host.appendChild(el('div', { class: 'ec-wrap' }, [svg]));
    const out = el('div', { class: 'widget-readout prose', 'aria-live': 'polite' });
    host.appendChild(out);

    let A, B, P, Q, mult = [];
    const f = function (x) { return x * x * x + A * x + B; };

    function intervals() {                                   // where f >= 0 on [X0, X1]
      const N = 1600, iv = []; let start = null;
      const root = function (lo, hi) { for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if ((f(lo) >= 0) === (f(m) >= 0)) lo = m; else hi = m; } return (lo + hi) / 2; };
      let px = X0 - 3, pos = f(px) >= 0;
      if (pos) start = { x: px, root: false };
      for (let i = 0; i <= N; i++) {
        const x = X0 - 3 + (X1 - X0 + 3) * i / N, p = f(x) >= 0;
        if (p !== pos) { const r = root(px, x); if (p) start = { x: r, root: true }; else { iv.push([start, { x: r, root: true }]); start = null; } pos = p; }
        px = x;
      }
      if (start) iv.push([start, { x: X1 + 0.5, root: false }]);
      return iv;
    }
    function nearest(cx, cy) {
      let best = null, bd = Infinity;
      for (let i = 0; i <= 1600; i++) {
        const x = X0 + (X1 - X0) * i / 1600, v = f(x); if (v < 0) continue;
        const y = Math.sqrt(v);
        [y, -y].forEach(function (yy) { const d = Math.hypot(sx(x) - cx, sy(yy) - cy); if (d < bd) { bd = d; best = { x: x, y: yy }; } });
      }
      return best;
    }
    function onCurve(x, up) { const v = f(x); return v >= 0 ? { x: x, y: (up ? 1 : -1) * Math.sqrt(v) } : null; }

    function reset() {
      A = parseFloat(aIn.value); B = parseFloat(bIn.value);
      aV.textContent = String(A); bV.textContent = String(B);
      const iv = intervals();
      P = onCurve(1, true) || onCurve(iv[iv.length - 1][0].x + 0.6, true);
      Q = onCurve(3, false) || onCurve(iv[iv.length - 1][0].x + 1.6, false);
      mult = [];
      draw();
    }

    function line(x1, y1, x2, y2, cls) { return svgEl('line', { x1: sx(x1), y1: sy(y1), x2: sx(x2), y2: sy(y2), class: cls }); }
    function dot(P, cls, label, dx) {
      const g = svgEl('g');
      g.appendChild(svgEl('circle', { cx: sx(P.x), cy: sy(P.y), r: 5.5, class: cls }));
      if (label) g.appendChild(svgEl('text', { x: sx(P.x) + (dx || 8), y: sy(P.y) - 8, 'font-size': '13', 'font-weight': '700' }, label));
      return g;
    }

    function draw() {
      svg.querySelectorAll('g.layer').forEach(function (n) { n.remove(); });
      const g = svgEl('g', { class: 'layer', 'clip-path': 'url(#' + cid + ')' });
      svg.appendChild(g);
      g.appendChild(line(X0, 0, X1, 0, 'ec-axis')); g.appendChild(line(0, Y0, 0, Y1, 'ec-axis'));
      for (let x = Math.ceil(X0); x <= X1; x++) if (x) g.appendChild(svgEl('text', { x: sx(x), y: sy(0) + 14, 'text-anchor': 'middle', 'font-size': '10', class: 'muted' }, String(x)));
      for (let y = -10; y <= 10; y += 5) if (y) g.appendChild(svgEl('text', { x: sx(0) - 5, y: sy(y) + 4, 'text-anchor': 'end', 'font-size': '10', class: 'muted' }, String(y)));
      const singular = Math.abs(4 * A * A * A + 27 * B * B) < 1e-9;
      intervals().forEach(function (iv) {
        const lo = iv[0].x, hi = iv[1].x, up = [], dn = [];
        for (let i = 0; i <= 300; i++) {
          const t = (1 - Math.cos(Math.PI * i / 300)) / 2, x = lo + (hi - lo) * t, y = Math.sqrt(Math.max(0, f(x)));
          up.push(sx(x).toFixed(2) + ',' + sy(y).toFixed(2)); dn.push(sx(x).toFixed(2) + ',' + sy(-y).toFixed(2));
        }
        const d = iv[1].root ? 'M' + up.join(' L') + ' L' + dn.reverse().join(' L') + (iv[0].root ? ' Z' : '') : 'M' + up.join(' L') + ' M' + dn.join(' L');
        g.appendChild(svgEl('path', { d: d, class: 'ec-curve' }));
      });
      const hit = svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: 'transparent', class: 'ec-hit' });
      hit.addEventListener('click', function (e) {
        const r = svg.getBoundingClientRect(), cx = (e.clientX - r.left) * W / r.width, cy = (e.clientY - r.top) * H / r.height;
        const n = nearest(cx, cy); if (!n) return;
        if (moveSel.value === 'P') P = n; else Q = n;
        mult = []; draw();
      });
      g.appendChild(hit);

      out.innerHTML = '';
      if (singular) out.appendChild(el('div', { class: 'status', text: 'With these values 4a³ + 27b² = 0, so the curve has a sharp point or crosses itself and the addition rule breaks down. Cryptography never uses such curves. Change a or b.' }));

      if (mult.length) { drawMultiples(g); return; }
      const dbl = opSel.value === 'dbl';
      const R = dbl ? addReal(P, P, A) : addReal(P, Q, A);
      if (R) {
        const m = R.m;
        g.appendChild(line(X0, P.y + m * (X0 - P.x), X1, P.y + m * (X1 - P.x), 'ec-line'));
        g.appendChild(line(R.x, -R.y, R.x, R.y, 'ec-reflect'));
        g.appendChild(svgEl('circle', { cx: sx(R.x), cy: sy(-R.y), r: 5, class: 'ec-third' }));
        g.appendChild(dot(R, 'ec-result', dbl ? '2P' : 'P + Q'));
      } else {
        g.appendChild(line(P.x, Y0, P.x, Y1, 'ec-line'));
      }
      g.appendChild(dot(P, 'ec-p', 'P', -22));
      if (!dbl) g.appendChild(dot(Q, 'ec-q', 'Q', -22));

      const rows = [];
      if (dbl) {
        rows.push('Tangent at P = ' + pt(P) + '. Implicit differentiation of y² = x³ + ax + b gives 2y·y′ = 3x² + a, so the slope is (3x² + a) / (2y)' + (R ? ' = ' + f2(R.m) + '.' : '.'));
      } else {
        rows.push('Line through P = ' + pt(P) + ' and Q = ' + pt(Q) + (R ? ', slope (y₂ − y₁)/(x₂ − x₁) = ' + f2(R.m) + '.' : '.'));
      }
      if (R) {
        rows.push('It meets the curve again at (' + f2(R.x) + ', ' + f2(-R.y) + ') (hollow dot). Reflect in the x-axis: ' + (dbl ? '2P' : 'P + Q') + ' = ' + pt(R) + '.');
        rows.push('Formulas: x₃ = m² − x₁ − x₂ and y₃ = m(x₁ − x₃) − y₁.');
      } else {
        rows.push('The line is vertical, so it never meets the curve a third time. The answer is the extra point O, which plays the role of zero.');
      }
      rows.forEach(function (t, i) { out.appendChild(el(i === rows.length - 1 ? 'span' : 'div', { class: i === rows.length - 1 ? 'status' : '', text: t })); });
    }

    function drawMultiples(g) {
      const k = mult.length, last = mult[k - 1], prevP = mult[k - 2];
      if (k >= 2 && prevP && last) {
        const m = last.m;
        g.appendChild(line(X0, P.y + m * (X0 - P.x), X1, P.y + m * (X1 - P.x), 'ec-line'));
        g.appendChild(line(last.x, -last.y, last.x, last.y, 'ec-reflect'));
        g.appendChild(svgEl('circle', { cx: sx(last.x), cy: sy(-last.y), r: 5, class: 'ec-third' }));
      }
      mult.forEach(function (M, i) { if (M) g.appendChild(dot(M, i === k - 1 ? 'ec-result' : 'ec-q', (i + 1) === 1 ? 'P' : (i + 1) + 'P')); });
      out.appendChild(el('div', { text: k + 'P = ' + pt(last) + (k >= 2 ? (k === 2 ? ', using the tangent at P.' : ', from the line through P and ' + (k - 1) + 'P.') : '.') }));
      out.appendChild(el('span', { class: 'status', text: last ? 'Each multiple jumps to a new spot on the curve. Given only P and the final point, finding k is the elliptic-curve discrete logarithm problem.' : 'The line was vertical: ' + k + 'P = O.' }));
    }

    multBtn.addEventListener('click', function () {
      if (!mult.length) mult = [P];
      else { const last = mult[mult.length - 1]; if (!last) return; mult.push(addReal(last, P, A)); }
      draw();
    });
    resetBtn.addEventListener('click', reset);
    opSel.addEventListener('change', function () { mult = []; moveSel.disabled = opSel.value === 'dbl'; if (moveSel.disabled) moveSel.value = 'P'; draw(); });
    [aIn, bIn].forEach(function (i) { i.addEventListener('input', reset); });
    reset();
  }

  // ======================= finite mode =======================
  function mountFinite(host) {
    const el = window.Course.el;
    const CA = -1, CB = 1;
    const pSel = el('select', { 'aria-label': 'Prime p' });
    [13, 29, 61, 97].forEach(function (p) { pSel.appendChild(el('option', { value: String(p), text: 'p = ' + p })); });
    pSel.value = host.dataset.p || '29';
    const stepBtn = el('button', { type: 'button', text: 'Next multiple' });
    const allBtn = el('button', { type: 'button', class: 'secondary', text: 'Show all' });
    const resetBtn = el('button', { type: 'button', class: 'secondary', text: 'Reset' });
    host.appendChild(el('div', { class: 'widget-controls' }, [el('label', null, ['Prime', pSel]), el('div', { class: 'buttons' }, [stepBtn, allBtn, resetBtn])]));
    const W = 420, PAD = 26;
    const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + W, class: 'ec-svg', role: 'img', 'aria-label': 'Elliptic curve points mod p' });
    host.appendChild(el('div', { class: 'ec-wrap' }, [svg]));
    const out = el('div', { class: 'widget-readout prose', 'aria-live': 'polite' });
    host.appendChild(out);

    let p, pts, base, mults, shown;
    function load() {
      p = parseInt(pSel.value, 10);
      pts = pointsMod(CA, CB, p);
      base = pts.find(function (q) { return q.x === 1 && q.y === 1; }) || pts[0];
      setBase(base);
    }
    function setBase(B) { base = B; mults = multiples(base, CA, p); shown = 1; draw(); }

    function draw() {
      svg.innerHTML = '';
      const s = (W - 2 * PAD) / (p - 1);
      const X = function (x) { return PAD + x * s; }, Y = function (y) { return W - PAD - y * s; };
      svg.appendChild(svgEl('rect', { x: PAD - 6, y: PAD - 6, width: W - 2 * PAD + 12, height: W - 2 * PAD + 12, class: 'ec-frame' }));
      svg.appendChild(svgEl('text', { x: PAD, y: W - 6, 'font-size': '10', class: 'muted' }, 'x from 0 to ' + (p - 1) + ' →'));
      svg.appendChild(svgEl('text', { x: 4, y: PAD - 10, 'font-size': '10', class: 'muted' }, '↑ y'));
      const showSet = mults.slice(0, shown);
      const idx = new Map(showSet.map(function (M, i) { return [M.x + ',' + M.y, i + 1]; }));
      for (let i = 1; i < showSet.length; i++) svg.appendChild(svgEl('line', { x1: X(showSet[i - 1].x), y1: Y(showSet[i - 1].y), x2: X(showSet[i].x), y2: Y(showSet[i].y), class: 'ec-jump' }));
      pts.forEach(function (q) {
        const k = idx.get(q.x + ',' + q.y);
        const c = svgEl('circle', { cx: X(q.x), cy: Y(q.y), r: p > 61 ? 3.2 : 4.5, class: k === showSet.length ? 'ec-result' : k ? 'ec-q' : 'ec-dot', tabindex: '-1' });
        c.addEventListener('click', function () { setBase(q); });
        svg.appendChild(c);
        if (k && (p <= 29 || k === showSet.length)) svg.appendChild(svgEl('text', { x: X(q.x) + 5, y: Y(q.y) - 5, 'font-size': '10', 'font-weight': '700' }, k === 1 ? 'P' : k + 'P'));
      });
      out.innerHTML = '';
      const k = shown, M = mults[k - 1];
      out.appendChild(el('div', { text: 'The curve y² = x³ − x + 1 mod ' + p + ' has ' + pts.length + ' points, plus O. P = (' + base.x + ', ' + base.y + '). Click any dot to make it P.' }));
      if (k === 1) out.appendChild(el('div', { text: 'Press Next multiple to compute 2P, 3P, … with the same formulas as before, but mod ' + p + '.' }));
      else {
        const how = k === 2 ? 'tangent slope m = (3x² − 1)·(2y)⁻¹' : 'slope m = (y₂ − y₁)·(x₂ − x₁)⁻¹';
        out.appendChild(el('div', { text: k + 'P = (' + M.x + ', ' + M.y + '). Here ' + how + ' = ' + M.num + ' · ' + M.den + '⁻¹ = ' + M.num + ' · ' + M.inv + ' ≡ ' + M.m + ' (mod ' + p + '). Division mod p is multiplication by an inverse (Lesson 2.3).' }));
      }
      const order = mults.length + 1;
      out.appendChild(el('span', { class: 'status', text: shown === mults.length
        ? 'Next comes ' + order + 'P = O: the multiples of P cycle through ' + mults.length + ' points and return to the start, like the powers of g in Lesson 2.1.'
        : 'The dots follow no visible pattern. Given P and ' + k + 'P, recovering k is the elliptic-curve discrete logarithm problem.' }));
      stepBtn.disabled = allBtn.disabled = shown >= mults.length;
    }

    stepBtn.addEventListener('click', function () { if (shown < mults.length) shown++; draw(); });
    allBtn.addEventListener('click', function () { shown = mults.length; draw(); });
    resetBtn.addEventListener('click', load);
    pSel.addEventListener('change', load);
    load();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { addReal: addReal, addMod: addMod, pointsMod: pointsMod, multiples: multiples, inv: inv };
  else document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.ec').forEach(function (h) { (h.dataset.mode === 'finite' ? mountFinite : mountReal)(h); });
  });
})();

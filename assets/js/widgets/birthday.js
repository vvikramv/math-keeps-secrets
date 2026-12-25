/*
 * W11: Birthday paradox.
 * Mount: <div class="birthday" data-n="365"></div>
 * Probability that k random values from N possibilities include a repeat: the exact
 * product for small N, the approximation 1 - e^(-k(k-1)/2N), a chart, and a simulation.
 */
(function () {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';
  const SPACES = [
    { n: 365, label: '365 birthdays', sim: true },
    { n: 10000, label: '10,000 (all 4-digit codes)', sim: true },
    { n: Math.pow(2, 32), label: '2³² (a 32-bit hash)', sim: false },
    { n: Math.pow(2, 64), label: '2⁶⁴ (a 64-bit hash)', sim: false },
  ];

  function exact(k, n) { let lq = 0; for (let i = 1; i < k; i++) lq += Math.log1p(-i / n); return 1 - Math.exp(lq); }
  function approx(k, n) { return -Math.expm1(-k * (k - 1) / (2 * n)); }
  function prob(k, n) { return n <= 1e6 ? exact(k, n) : approx(k, n); }
  function fmtK(k) {
    if (k < 1e6) return Math.round(k).toLocaleString();
    const e = Math.floor(Math.log10(k)); return (k / Math.pow(10, e)).toFixed(2) + ' × 10' + String(e).split('').map(function (d) { return '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]; }).join('');
  }
  function pct(p) { return p > 0.9999 ? 'over 99.99%' : p < 0.0001 && p > 0 ? 'under 0.01%' : (p * 100).toFixed(p < 0.1 ? 2 : 1) + '%'; }

  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }

  function mount(host) {
    const el = window.Course.el;
    const nSel = el('select', { 'aria-label': 'Number of possible values' });
    SPACES.forEach(function (s, i) { nSel.appendChild(el('option', { value: String(i), text: s.label })); });
    const kIn = el('input', { type: 'range', min: '0', max: '1000', step: '1', value: '0', 'aria-label': 'How many values' });
    const kV = el('strong');
    const simBtn = el('button', { type: 'button', class: 'secondary', text: 'Run 1,000 rooms' });
    host.appendChild(el('div', { class: 'widget-controls' }, [
      el('label', null, ['Possible values N', nSel]),
      el('label', { style: 'flex:1 1 240px' }, [el('span', null, ['Values drawn k = ', kV]), kIn]),
      el('div', { class: 'buttons' }, [simBtn]),
    ]));
    const W = 560, H = 220, L = 44, R = 12, T = 12, B = 34;
    const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'bday-svg', role: 'img', 'aria-label': 'Probability of a repeat' });
    host.appendChild(svg);
    const out = el('div', { class: 'widget-readout prose', 'aria-live': 'polite' });
    host.appendChild(out);

    let sp, kmax, simResult = null;
    function setSpace() {
      sp = SPACES[+nSel.value];
      kmax = 4 * Math.sqrt(sp.n);
      const k50 = Math.sqrt(2 * Math.LN2 * sp.n);
      kIn.value = String(Math.round(1000 * Math.round(k50) / kmax));
      simBtn.disabled = !sp.sim;
      simResult = null;
      draw();
    }
    function currentK() { return Math.max(1, Math.round(+kIn.value / 1000 * kmax)); }

    function draw() {
      const k = currentK(), n = sp.n;
      kV.textContent = fmtK(k);
      svg.innerHTML = '';
      const X = function (kk) { return L + (W - L - R) * kk / kmax; }, Y = function (p) { return T + (H - T - B) * (1 - p); };
      [0, 0.5, 1].forEach(function (p) {
        svg.appendChild(svgEl('line', { x1: L, y1: Y(p), x2: W - R, y2: Y(p), class: p === 0.5 ? 'bday-half' : 'bday-grid' }));
        svg.appendChild(svgEl('text', { x: L - 6, y: Y(p) + 4, 'text-anchor': 'end', 'font-size': '11', class: 'muted' }, (p * 100) + '%'));
      });
      for (let j = 0; j <= 4; j++) svg.appendChild(svgEl('text', { x: X(j * Math.sqrt(n)), y: H - 16, 'text-anchor': j === 0 ? 'start' : j === 4 ? 'end' : 'middle', 'font-size': '11', class: 'muted' }, j === 0 ? '0' : (j === 1 ? '' : j) + '√N'));
      svg.appendChild(svgEl('text', { x: (L + W) / 2, y: H - 2, 'text-anchor': 'middle', 'font-size': '11', class: 'muted' }, 'number of values drawn, k (√N = ' + fmtK(Math.sqrt(n)) + ')'));
      const pts = [];
      for (let i = 0; i <= 160; i++) { const kk = Math.max(1, Math.round(kmax * i / 160)); pts.push(X(kk).toFixed(1) + ',' + Y(prob(kk, n)).toFixed(1)); }
      svg.appendChild(svgEl('polyline', { points: pts.join(' '), class: 'bday-curve' }));
      const p = prob(k, n);
      svg.appendChild(svgEl('line', { x1: X(k), y1: Y(0), x2: X(k), y2: Y(p), class: 'bday-k' }));
      svg.appendChild(svgEl('circle', { cx: X(k), cy: Y(p), r: 5, class: 'bday-dot' }));
      if (simResult && simResult.k === k) svg.appendChild(svgEl('circle', { cx: X(k), cy: Y(simResult.frac), r: 5, class: 'bday-sim' }));

      out.innerHTML = '';
      const pairs = k * (k - 1) / 2;
      out.appendChild(el('div', { text: 'With k = ' + fmtK(k) + ' there are ' + fmtK(pairs) + ' pairs, each matching with chance 1/N.' }));
      if (n <= 1e6) out.appendChild(el('div', { text: 'Chance of at least one repeat: ' + pct(p) + ' (exact product); the approximation 1 − e^(−k(k−1)/2N) gives ' + pct(approx(k, n)) + '.' }));
      else out.appendChild(el('div', { text: 'Chance of at least one repeat: ' + pct(p) + ' (from the approximation, which is extremely accurate for large N).' }));
      if (simResult && simResult.k === k) out.appendChild(el('div', { text: 'Simulation: ' + simResult.hits + ' of 1,000 random rooms had a repeat (' + (simResult.hits / 10).toFixed(1) + '%), shown as the hollow dot.' }));
      out.appendChild(el('span', { class: 'status', text: 'The 50% point is about 1.18√N = ' + fmtK(Math.sqrt(2 * Math.LN2 * n)) + ', far fewer than N = ' + fmtK(n) + '.' }));
    }

    simBtn.addEventListener('click', function () {
      const k = currentK(), n = sp.n;
      let hits = 0;
      const seen = new Uint32Array(n);
      for (let room = 1; room <= 1000; room++) {
        for (let i = 0; i < k; i++) {
          const v = Math.floor(Math.random() * n);
          if (seen[v] === room) { hits++; break; }
          seen[v] = room;
        }
      }
      simResult = { k: k, hits: hits, frac: hits / 1000 };
      draw();
    });
    nSel.addEventListener('change', setSpace);
    kIn.addEventListener('input', function () { draw(); });
    nSel.value = String(Math.max(0, SPACES.findIndex(function (s) { return String(s.n) === host.dataset.n; })));
    setSpace();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { exact: exact, approx: approx };
  else document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.birthday').forEach(mount);
  });
})();

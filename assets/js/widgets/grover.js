/*
 * Grover's search, as amplitude bars.
 * Mount: <div class="grover" data-n="16"></div>
 * N items start with equal amplitude 1/√N. One Grover step = (1) flip the sign of the
 * marked item's amplitude, (2) reflect every amplitude about the mean. The marked
 * probability after k steps is sin²((2k + 1)θ) with sin θ = 1/√N.
 */
(function () {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }
  function theory(N, k) { const th = Math.asin(1 / Math.sqrt(N)); return Math.pow(Math.sin((2 * k + 1) * th), 2); }
  function best(N) { return Math.floor(Math.PI / (4 * Math.asin(1 / Math.sqrt(N)))); }

  function mount(host) {
    const el = window.Course.el;
    const nSel = el('select', { 'aria-label': 'Number of items N' });
    [4, 8, 16, 64, 256, 1024].forEach(function (n) { nSel.appendChild(el('option', { value: String(n), text: 'N = ' + n })); });
    nSel.value = host.dataset.n || '16';
    const oracle = el('button', { type: 'button', class: 'secondary', text: '1. Flip the marked sign' });
    const diffuse = el('button', { type: 'button', class: 'secondary', text: '2. Reflect about the mean' });
    const step = el('button', { type: 'button', text: 'One full Grover step' });
    const reset = el('button', { type: 'button', class: 'secondary', text: 'Reset' });
    host.appendChild(el('div', { class: 'widget-controls' }, [el('label', null, ['Items', nSel]), el('div', { class: 'buttons', style: 'flex-wrap:wrap' }, [step, oracle, diffuse, reset])]));
    const W = 620, H = 170;
    const bars = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'gr-svg', role: 'img', 'aria-label': 'Amplitudes' });
    const curve = svgEl('svg', { viewBox: '0 0 ' + W + ' 120', class: 'gr-svg', role: 'img', 'aria-label': 'Probability of the marked item against steps' });
    host.appendChild(bars); host.appendChild(curve);
    const out = el('div', { class: 'widget-readout prose', 'aria-live': 'polite' });
    host.appendChild(out);

    let N, amp, marked, k, half;
    function init() {
      N = parseInt(nSel.value, 10);
      amp = new Float64Array(N).fill(1 / Math.sqrt(N));
      marked = Math.floor(Math.random() * N);
      k = 0; half = false; draw();
    }
    function doOracle() { amp[marked] = -amp[marked]; half = !half; }
    function doDiffuse() { let m = 0; for (let i = 0; i < N; i++) m += amp[i]; m /= N; for (let i = 0; i < N; i++) amp[i] = 2 * m - amp[i]; if (half) { half = false; k++; } }

    function draw() {
      bars.innerHTML = '';
      const mid = H / 2, scale = (H / 2 - 14);
      const showAll = N <= 64;
      const items = showAll ? Array.from({ length: N }, function (_, i) { return i; }) : [marked, (marked + 1) % N];
      const bw = (W - 20) / items.length;
      bars.appendChild(svgEl('line', { x1: 10, y1: mid, x2: W - 10, y2: mid, class: 'gr-axis' }));
      let mean = 0; for (let i = 0; i < N; i++) mean += amp[i]; mean /= N;
      items.forEach(function (i, j) {
        const v = amp[i], h = Math.abs(v) * scale;
        bars.appendChild(svgEl('rect', { x: 10 + j * bw + bw * 0.12, y: v >= 0 ? mid - h : mid, width: Math.max(1, bw * 0.76), height: Math.max(0.5, h), class: i === marked ? 'gr-marked' : 'gr-bar' }));
        if (!showAll) bars.appendChild(svgEl('text', { x: 10 + j * bw + bw / 2, y: H - 2, 'text-anchor': 'middle', 'font-size': '11', class: 'muted' }, i === marked ? 'the marked item' : 'each of the other ' + (N - 1)));
      });
      bars.appendChild(svgEl('line', { x1: 10, y1: mid - mean * scale, x2: W - 10, y2: mid - mean * scale, class: 'gr-mean' }));
      bars.appendChild(svgEl('text', { x: W - 12, y: mid - mean * scale - 4, 'text-anchor': 'end', 'font-size': '10', class: 'muted' }, 'mean'));

      curve.innerHTML = '';
      const K = Math.max(2 * best(N) + 2, 6), CX = function (x) { return 30 + (W - 40) * x / K; }, CY = function (p) { return 8 + 92 * (1 - p); };
      curve.appendChild(svgEl('line', { x1: 30, y1: CY(0), x2: W - 10, y2: CY(0), class: 'gr-axis' }));
      curve.appendChild(svgEl('text', { x: 26, y: CY(1) + 4, 'text-anchor': 'end', 'font-size': '10', class: 'muted' }, '100%'));
      curve.appendChild(svgEl('text', { x: 26, y: CY(0) + 4, 'text-anchor': 'end', 'font-size': '10', class: 'muted' }, '0'));
      const pts = []; for (let i = 0; i <= 200; i++) { const x = K * i / 200; pts.push(CX(x).toFixed(1) + ',' + CY(theory(N, x)).toFixed(1)); }
      curve.appendChild(svgEl('polyline', { points: pts.join(' '), class: 'gr-curve' }));
      curve.appendChild(svgEl('circle', { cx: CX(k), cy: CY(amp[marked] * amp[marked]), r: 5, class: 'gr-dot' }));
      curve.appendChild(svgEl('text', { x: (W + 30) / 2, y: 116, 'text-anchor': 'middle', 'font-size': '10', class: 'muted' }, 'chance of measuring the marked item, against the number of Grover steps (0 to ' + K + ')'));

      const p = amp[marked] * amp[marked];
      out.innerHTML = '';
      out.appendChild(el('div', { text: 'After ' + k + ' full step' + (k === 1 ? '' : 's') + (half ? ' and a sign flip' : '') + ': chance of measuring the marked item = ' + (p * 100).toFixed(1) + '% (a random guess: ' + (100 / N).toFixed(N > 100 ? 2 : 1) + '%).' }));
      out.appendChild(el('span', { class: 'status', text: 'Best after about (π/4)√N ≈ ' + best(N) + ' steps, where the chance is ' + (theory(N, best(N)) * 100).toFixed(1) + '%. An ordinary search needs about N/2 = ' + N / 2 + ' guesses on average. Keep going past the peak and the chance falls again.' }));
    }
    oracle.addEventListener('click', function () { doOracle(); draw(); });
    diffuse.addEventListener('click', function () { doDiffuse(); draw(); });
    step.addEventListener('click', function () { if (half) doDiffuse(); else { doOracle(); doDiffuse(); } draw(); });
    reset.addEventListener('click', init);
    nSel.addEventListener('change', init);
    init();
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { theory: theory, best: best };
  else document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.grover').forEach(mount);
  });
})();

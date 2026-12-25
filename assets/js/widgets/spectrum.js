/*
 * Hidden period detector: a sequence and its Fourier spectrum.
 * Mount: <div class="spectrum"></div>   (needs lib/sha256.js for the hash sequence)
 * Q = 240 samples f(0..239). For aˣ mod N with period r dividing 240, the spectrum is zero
 * except at multiples of 240/r: the sharp spikes that the quantum Fourier transform in
 * Shor's algorithm turns into a measurable answer. A hash sequence gives a flat, noisy
 * spectrum with no spikes to find.
 */
(function () {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';
  const Q = 240;
  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }
  const SOURCES = [
    { id: 'p15', label: 'Powers: 7ˣ mod 15 (period 4)', f: function (x) { return pow(7, x, 15); }, max: 14 },
    { id: 'p91', label: 'Powers: 3ˣ mod 91 (period 6)', f: function (x) { return pow(3, x, 91); }, max: 90 },
    { id: 'p33', label: 'Powers: 2ˣ mod 33 (period 10)', f: function (x) { return pow(2, x, 33); }, max: 32 },
    { id: 'p35', label: 'Powers: 2ˣ mod 35 (period 12)', f: function (x) { return pow(2, x, 35); }, max: 34 },
    { id: 'hash', label: 'A hash: first byte of SHA-256(x)', f: function (x) { return parseInt(window.sha256(String(x)).slice(0, 2), 16); }, max: 255 },
  ];
  function pow(a, e, n) { let r = 1; for (let i = 0; i < e; i++) r = r * a % n; return r; }
  // Magnitude of the discrete Fourier transform at k = 1 .. Q/2 (k = 0 is just the average).
  function spectrum(vals) {
    const mean = vals.reduce(function (s, v) { return s + v; }, 0) / vals.length;
    const out = [];
    for (let k = 1; k <= Q / 2; k++) {
      let re = 0, im = 0;
      for (let x = 0; x < Q; x++) { const t = 2 * Math.PI * k * x / Q, v = vals[x] - mean; re += v * Math.cos(t); im -= v * Math.sin(t); }
      out.push(Math.hypot(re, im) / Q);
    }
    return out;
  }

  function mount(host) {
    const el = window.Course.el;
    const sel = el('select', { 'aria-label': 'Sequence' });
    SOURCES.forEach(function (s) { sel.appendChild(el('option', { value: s.id, text: s.label })); });
    host.appendChild(el('div', { class: 'widget-controls' }, [el('label', { style: 'flex:1 1 100%' }, ['Sequence f(x), for x = 0 to 239', sel])]));
    const W = 620;
    const seq = svgEl('svg', { viewBox: '0 0 ' + W + ' 130', class: 'spec-svg', role: 'img', 'aria-label': 'The sequence' });
    const spec = svgEl('svg', { viewBox: '0 0 ' + W + ' 150', class: 'spec-svg', role: 'img', 'aria-label': 'Its Fourier spectrum' });
    host.appendChild(el('div', { class: 'spec-wrap' }, [seq, spec]));
    const out = el('div', { class: 'widget-readout prose', 'aria-live': 'polite' });
    host.appendChild(out);

    function draw() {
      const src = SOURCES.find(function (s) { return s.id === sel.value; });
      const vals = []; for (let x = 0; x < Q; x++) vals.push(src.f(x));
      seq.innerHTML = ''; spec.innerHTML = '';
      const L = 10, R = 10;
      const X = function (x) { return L + (W - L - R) * x / (Q - 1); };
      seq.appendChild(svgEl('text', { x: L, y: 12, 'font-size': '11', class: 'muted' }, 'The sequence f(0), f(1), …, f(239)'));
      vals.forEach(function (v, x) { seq.appendChild(svgEl('circle', { cx: X(x), cy: 120 - 98 * v / src.max, r: 1.8, class: 'spec-dot' })); });
      const S = spectrum(vals), top = Math.max.apply(null, S) || 1;
      const KX = function (k) { return L + (W - L - R) * (k - 1) / (Q / 2 - 1); };
      spec.appendChild(svgEl('text', { x: L, y: 12, 'font-size': '11', class: 'muted' }, 'Its frequency spectrum (strength of each frequency k = 1 … 120)'));
      spec.appendChild(svgEl('line', { x1: L, y1: 132, x2: W - R, y2: 132, class: 'spec-axis' }));
      const spikes = [];
      const periodic = src.id !== 'hash';
      S.forEach(function (m, i) {
        const h = 110 * m / top, isSpike = periodic && m > 1e-6 * top;
        if (isSpike) spikes.push(i + 1);
        spec.appendChild(svgEl('line', { x1: KX(i + 1), y1: 132, x2: KX(i + 1), y2: 132 - Math.max(h, isSpike ? 2 : 0), class: isSpike ? 'spec-spike' : 'spec-bar' }));
      });
      spikes.slice(0, 6).forEach(function (k) { spec.appendChild(svgEl('text', { x: KX(k), y: 146, 'text-anchor': 'middle', 'font-size': '10', class: 'muted' }, String(k))); });
      out.innerHTML = '';
      if (src.id === 'hash') {
        out.appendChild(el('div', { text: 'No frequency stands out: the strongest is only ' + (top / (S.reduce(function (a, b) { return a + b; }, 0) / S.length)).toFixed(1) + ' times the average. There is no period for a Fourier transform to find.' }));
        out.appendChild(el('span', { class: 'status', text: 'This is what "no hidden structure" looks like. Post-quantum cryptography is built on problems whose structure, if any, a Fourier transform can\'t expose.' }));
      } else {
        const r = Q / spikes[0];
        out.appendChild(el('div', { text: 'Spikes only at k = ' + spikes.join(', ') + ', all multiples of ' + spikes[0] + ' = 240/' + r + '. So the period is r = ' + r + '.' }));
        out.appendChild(el('span', { class: 'status', text: 'Everything else is exactly zero. A quantum Fourier transform produces the same spikes as amplitudes, so measuring lands on a multiple of 240/r, and r follows. That is the heart of Shor\'s algorithm.' }));
      }
    }
    sel.addEventListener('change', draw);
    draw();
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { spectrum: spectrum, Q: Q };
  else document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.spectrum').forEach(mount);
  });
})();

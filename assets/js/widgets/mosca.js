/*
 * Mosca's inequality timeline: x (how long data must stay secret) + y (years to migrate)
 * versus z (years until a large quantum computer). If x + y > z, some data sent before
 * the migration finishes can be decrypted while it still matters.
 * Mount: <div class="mosca" data-x="10" data-y="5" data-z="15"></div>
 */
(function () {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';
  const START = 2026, SPAN = 50;
  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }
  function mount(host) {
    const el = window.Course.el;
    function slider(label, v, max) {
      const i = el('input', { type: 'range', min: '0', max: String(max), step: '1', value: String(v), 'aria-label': label });
      const s = el('strong');
      return { input: i, val: s, label: el('label', { style: 'flex:1 1 200px' }, [el('span', null, [label + ': ', s]), i]) };
    }
    const X = slider('x, years the data must stay secret', host.dataset.x || 10, 40);
    const Y = slider('y, years to finish migrating', host.dataset.y || 5, 20);
    const Z = slider('z, years until a large quantum computer', host.dataset.z || 15, 40);
    host.appendChild(el('div', { class: 'widget-controls' }, [X.label, Y.label, Z.label]));
    const presets = el('div', { class: 'buttons preset-row' });
    [['A chat message', 1], ['Credit card number', 4], ['Business plans', 10], ['Medical records', 50], ['Diplomatic cables', 25]].forEach(function (p) {
      const b = el('button', { type: 'button', class: 'secondary', text: p[0] + ' (x = ' + p[1] + ')' });
      b.addEventListener('click', function () { X.input.value = String(p[1]); draw(); });
      presets.appendChild(b);
    });
    host.appendChild(presets);
    const W = 640, H = 168, L = 16, R = 16;
    const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'mosca-svg', role: 'img', 'aria-label': 'Timeline' });
    host.appendChild(el('div', { class: 'mosca-wrap' }, [svg]));
    const out = el('div', { class: 'widget-readout prose', 'aria-live': 'polite' });
    host.appendChild(out);
    const T = function (yr) { return L + (W - L - R) * Math.min(yr, SPAN) / SPAN; };

    function draw() {
      const x = +X.input.value, y = +Y.input.value, z = +Z.input.value;
      X.val.textContent = x; Y.val.textContent = y; Z.val.textContent = z;
      svg.innerHTML = '';
      const ax = 140;
      svg.appendChild(svgEl('line', { x1: L, y1: ax, x2: W - R, y2: ax, class: 'mosca-axis' }));
      for (let t = 0; t <= SPAN; t += 10) {
        svg.appendChild(svgEl('line', { x1: T(t), y1: ax, x2: T(t), y2: ax + 5, class: 'mosca-axis' }));
        svg.appendChild(svgEl('text', { x: T(t), y: ax + 18, 'text-anchor': t === 0 ? 'start' : t === SPAN ? 'end' : 'middle', 'font-size': '11', class: 'muted' }, String(START + t)));
      }
      function label(xv, y, t, cls) {
        const right = T(xv) > W * 0.6;
        svg.appendChild(svgEl('text', { x: right ? W - R : T(xv), y: y, 'text-anchor': right ? 'end' : 'start', 'font-size': '11', 'font-weight': '600', class: cls || '' }, t));
      }
      // row 1: migration period
      label(0, 13, y ? 'Still using vulnerable key exchange: y = ' + y + ' years' : 'Already migrated (y = 0)');
      svg.appendChild(svgEl('rect', { x: T(0), y: 18, width: Math.max(2, T(y) - T(0)), height: 14, rx: 3, class: 'mosca-mig' }));
      // row 2: how long the last vulnerable data must stay secret
      label(y, 51, 'Last vulnerable data must stay secret: x = ' + x + ' years');
      svg.appendChild(svgEl('rect', { x: T(y), y: 56, width: Math.max(2, T(y + x) - T(y)), height: 14, rx: 3, class: 'mosca-secret' }));
      // quantum line
      svg.appendChild(svgEl('line', { x1: T(z), y1: 4, x2: T(z), y2: ax, class: 'mosca-q' }));
      svg.appendChild(svgEl('text', { x: T(z) + (z > SPAN - 12 ? -4 : 4), y: 104, 'text-anchor': z > SPAN - 12 ? 'end' : 'start', 'font-size': '11', 'font-weight': '700', class: 'mosca-qt' }, 'quantum computer: z = ' + z + ' years'));
      const gap = x + y - z;
      if (gap > 0) svg.appendChild(svgEl('rect', { x: T(z), y: 74, width: Math.max(2, T(y + x) - T(z)), height: 8, class: 'mosca-exposed' }));
      out.innerHTML = '';
      out.appendChild(el('div', { text: 'x + y = ' + (x + y) + ' years, z = ' + z + ' years.' }));
      out.appendChild(el('span', { class: 'status', text: gap > 0
        ? 'x + y > z: data recorded near the end of the migration can be decrypted while it still matters, for up to ' + gap + ' year' + (gap === 1 ? '' : 's') + ' (the red strip). It is already too late to start.'
        : 'x + y ≤ z: everything recorded before the migration finishes loses its value before a quantum computer exists. ' + (gap === 0 ? 'But only just: no margin for error.' : 'Margin: ' + (-gap) + ' year' + (gap === -1 ? '' : 's') + '.') }));
    }
    [X, Y, Z].forEach(function (s) { s.input.addEventListener('input', draw); });
    draw();
  }
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.mosca').forEach(mount);
  });
})();

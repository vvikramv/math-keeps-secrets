/*
 * Qubit on the unit circle (real amplitudes only).
 * Mount: <div class="qubit"></div>
 * The state is (α, β) with α² + β² = 1, drawn as an arrow. Gates are reflections:
 *   X swaps α and β, Z flips the sign of β, H = (1/√2)[[1, 1], [1, −1]].
 * Measuring gives 0 with probability α² and collapses the state.
 * "Measure 100 copies" prepares the current state 100 times and tallies the outcomes.
 */
(function () {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';
  const R2 = Math.SQRT1_2;
  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }
  function f3(v) { const r = Math.round(v * 1000) / 1000; return (r < 0 ? '−' : '') + Math.abs(r).toFixed(3); }

  function mount(host) {
    const el = window.Course.el;
    const btn = function (t, cls) { return el('button', { type: 'button', class: cls || 'secondary', text: t }); };
    const H = btn('H', ''), X = btn('X'), Z = btn('Z'), M = btn('Measure'), M100 = btn('Measure 100 copies'), RS = btn('Reset to 0');
    host.appendChild(el('div', { class: 'widget-controls' }, [el('div', { class: 'buttons', style: 'flex-wrap:wrap' }, [H, X, Z, M, M100, RS])]));
    const row = el('div', { class: 'qb-row' });
    const S = 260, C = S / 2, RAD = 100;
    const svg = svgEl('svg', { viewBox: '0 0 ' + S + ' ' + S, class: 'qb-svg', role: 'img' });
    const bars = el('div', { class: 'qb-bars' });
    row.appendChild(svg); row.appendChild(bars);
    host.appendChild(row);
    const out = el('div', { class: 'widget-readout prose', 'aria-live': 'polite' });
    host.appendChild(out);

    let a = 1, b = 0, log = [], tally = null, collapsed = false;

    function bar(label, p, extra) {
      return el('div', { class: 'qb-bar' }, [
        el('span', { class: 'qb-bl', text: label }),
        el('span', { class: 'qb-track' }, [el('span', { class: 'qb-fill', style: 'width:' + (p * 100).toFixed(1) + '%' })]),
        el('span', { class: 'qb-pv', text: (p * 100).toFixed(1) + '%' + (extra || '') }),
      ]);
    }

    function draw() {
      svg.innerHTML = '';
      svg.appendChild(svgEl('circle', { cx: C, cy: C, r: RAD, class: 'qb-circle' }));
      svg.appendChild(svgEl('line', { x1: C - RAD - 12, y1: C, x2: C + RAD + 12, y2: C, class: 'qb-axis' }));
      svg.appendChild(svgEl('line', { x1: C, y1: C + RAD + 12, x2: C, y2: C - RAD - 12, class: 'qb-axis' }));
      svg.appendChild(svgEl('text', { x: C + RAD + 4, y: C - 6, 'font-size': '12', 'font-weight': '700' }, '0'));
      svg.appendChild(svgEl('text', { x: C + 6, y: C - RAD - 2, 'font-size': '12', 'font-weight': '700' }, '1'));
      svg.appendChild(svgEl('text', { x: 6, y: S - 8, 'font-size': '10', class: 'muted' }, 'horizontal: α (amplitude of 0) · vertical: β'));
      const x = C + RAD * a, y = C - RAD * b;
      svg.appendChild(svgEl('line', { x1: C, y1: C, x2: x, y2: y, class: 'qb-arrow' }));
      svg.appendChild(svgEl('circle', { cx: x, cy: y, r: 6, class: 'qb-tip' }));
      bars.innerHTML = '';
      bars.appendChild(el('div', { class: 'qb-amp', text: 'α = ' + f3(a) + ',  β = ' + f3(b) }));
      bars.appendChild(bar('P(0) = α²', a * a));
      bars.appendChild(bar('P(1) = β²', b * b));
      if (tally) {
        bars.appendChild(el('div', { class: 'qb-amp', text: '100 fresh copies measured:' }));
        bars.appendChild(bar('got 0', tally[0] / 100, ' (' + tally[0] + ')'));
        bars.appendChild(bar('got 1', tally[1] / 100, ' (' + tally[1] + ')'));
      }
      out.innerHTML = '';
      out.appendChild(el('div', { text: log.length ? 'Steps: ' + log.join(' → ') : 'The qubit starts in state 0: α = 1, β = 0. Try H, then H again.' }));
      out.appendChild(el('span', { class: 'status', text: note() }));
    }

    function note() {
      const L = log.join(' ');
      if (collapsed) return 'Measuring gave a definite answer and destroyed the superposition: the arrow now points exactly at 0 or 1.';
      if (/H H$/.test(L) && Math.abs(a) > 0.999) return 'H twice returns to 0 with certainty. The two routes to 1 had amplitudes +½ and −½, and they cancelled. That cancellation is interference.';
      if (/H$/.test(L) && Math.abs(Math.abs(a) - R2) < 1e-6) return 'An equal superposition: measuring now gives 0 or 1 with probability ½ each. It is one state, not two answers at once, and measuring reveals only one bit.';
      if (/Z$/.test(L)) return 'Z flipped the sign of β. The probabilities didn\'t change at all, but the next H will behave differently: signs matter only through interference.';
      return 'Probabilities are the squares of the amplitudes, so they always add up to 1: α² + β² = 1, the equation of the circle.';
    }

    function apply(name) {
      collapsed = false; tally = null;
      if (name === 'H') { const na = R2 * (a + b), nb = R2 * (a - b); a = na; b = nb; }
      if (name === 'X') { const t = a; a = b; b = t; }
      if (name === 'Z') { b = -b; }
      [a, b] = [Math.abs(a) < 1e-12 ? 0 : a, Math.abs(b) < 1e-12 ? 0 : b];
      log.push(name); if (log.length > 10) log.shift();
      draw();
    }
    H.addEventListener('click', function () { apply('H'); });
    X.addEventListener('click', function () { apply('X'); });
    Z.addEventListener('click', function () { apply('Z'); });
    M.addEventListener('click', function () {
      const r = Math.random() < a * a ? 0 : 1;
      a = r === 0 ? 1 : 0; b = r === 1 ? 1 : 0;
      log.push('measure: got ' + r); if (log.length > 10) log.shift();
      collapsed = true; tally = null; draw();
    });
    M100.addEventListener('click', function () {
      const t = [0, 0]; for (let i = 0; i < 100; i++) t[Math.random() < a * a ? 0 : 1]++;
      tally = t; draw();
    });
    RS.addEventListener('click', function () { a = 1; b = 0; log = []; tally = null; collapsed = false; draw(); });
    draw();
  }
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.qubit').forEach(mount);
  });
})();

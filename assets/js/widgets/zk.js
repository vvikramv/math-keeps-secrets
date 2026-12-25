/*
 * Zero-knowledge proof of a graph 3-colouring.
 * Mount: <div class="zk"></div>
 * Each round the prover shuffles its three colours and hides every vertex. You pick an edge;
 * the prover reveals just its two endpoints. An honest prover always shows two different
 * colours. A cheating prover (whose colouring has one bad edge) is caught when you pick it.
 * After n rounds a cheater survives with probability (1 − 1/E)ⁿ.
 */
(function () {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';
  const V = 6;
  const EDGES = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 2], [2, 4], [4, 0], [1, 3], [3, 5]];
  const HONEST = [0, 1, 2, 0, 1, 2];
  const CHEAT = [0, 1, 2, 0, 1, 1];          // vertex 6 recoloured: edge (5, 6) is bad
  const COLORS = ['#d1495b', '#2e86ab', '#e8a33d'];
  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }
  function shuffle() { const p = [0, 1, 2]; for (let i = 2; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } return p; }
  function survive(E, n) { return Math.pow(1 - 1 / E, n); }

  function mount(host) {
    const el = window.Course.el;
    const mode = el('select', { 'aria-label': 'Prover' }, [el('option', { value: 'honest', text: 'Honest prover (knows a valid colouring)' }), el('option', { value: 'cheat', text: 'Cheating prover (one edge is wrong)' })]);
    const many = el('button', { type: 'button', class: 'secondary', text: 'Run 50 random rounds' });
    const reset = el('button', { type: 'button', class: 'secondary', text: 'Reset' });
    host.appendChild(el('div', { class: 'widget-controls' }, [el('label', null, ['Prover', mode]), el('div', { class: 'buttons' }, [many, reset])]));
    const S = 320, C = 160, R = 115;
    const pos = Array.from({ length: V }, function (_, i) { const a = -Math.PI / 2 + i * 2 * Math.PI / V; return [C + R * Math.cos(a), C + R * Math.sin(a)]; });
    const svg = svgEl('svg', { viewBox: '0 0 ' + S + ' ' + S, class: 'zk-svg', role: 'img', 'aria-label': 'A graph; click an edge to check it' });
    host.appendChild(el('div', { class: 'zk-wrap' }, [svg]));
    const out = el('div', { class: 'widget-readout prose', 'aria-live': 'polite' });
    host.appendChild(out);
    let rounds = 0, caught = false, shown = null, perm = shuffle();

    function colouring() { return mode.value === 'honest' ? HONEST : CHEAT; }
    function check(ei) {
      if (caught) return;
      perm = shuffle();                                   // fresh shuffle every round
      const col = colouring(), e = EDGES[ei];
      const c1 = perm[col[e[0]]], c2 = perm[col[e[1]]];
      rounds++; shown = { ei: ei, c: [c1, c2] };
      if (c1 === c2) caught = true;
      draw();
    }
    function draw() {
      svg.innerHTML = '';
      EDGES.forEach(function (e, i) {
        const a = pos[e[0]], b = pos[e[1]], sel = shown && shown.ei === i;
        const ln = svgEl('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'zk-edge' + (sel ? ' sel' : '') });
        const hit = svgEl('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'zk-hit', tabindex: '0', role: 'button', 'aria-label': 'Check edge ' + (e[0] + 1) + '–' + (e[1] + 1) });
        hit.addEventListener('click', function () { check(i); });
        hit.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); check(i); } });
        svg.appendChild(ln); svg.appendChild(hit);
      });
      pos.forEach(function (p, v) {
        let fill = null;
        if (shown && EDGES[shown.ei].indexOf(v) >= 0) fill = COLORS[shown.c[EDGES[shown.ei].indexOf(v)]];
        svg.appendChild(svgEl('circle', { cx: p[0], cy: p[1], r: 17, class: fill ? 'zk-v open' : 'zk-v', style: fill ? 'fill:' + fill : '' }));
        svg.appendChild(svgEl('text', { x: p[0], y: p[1] + 4, 'text-anchor': 'middle', 'font-size': '12', 'font-weight': '700', class: fill ? 'zk-vt open' : 'zk-vt' }, fill ? String(v + 1) : '?'));
      });
      out.innerHTML = '';
      if (!rounds) { out.appendChild(el('div', { text: 'The prover claims every edge joins two different colours, but hides all the colours. Click any edge to make the prover reveal its two ends.' })); return; }
      const e = EDGES[shown.ei];
      out.appendChild(el('div', { text: 'Round ' + rounds + ': edge ' + (e[0] + 1) + '–' + (e[1] + 1) + ' shows ' + (shown.c[0] === shown.c[1] ? 'the SAME colour twice.' : 'two different colours.') }));
      out.appendChild(el('span', { class: 'status', text: caught
        ? 'Caught cheating after ' + rounds + ' round' + (rounds === 1 ? '' : 's') + '. A prover with a real valid colouring could never fail this check.'
        : 'Passed ' + rounds + ' round' + (rounds === 1 ? '' : 's') + '. A cheater with one bad edge out of ' + EDGES.length + ' would have survived this many random checks with probability ' + (100 * survive(EDGES.length, rounds)).toFixed(rounds > 40 ? 2 : 1) + '%. And because the colours are reshuffled every round, the two colours you see tell you nothing about the colouring.' }));
    }
    many.addEventListener('click', function () { for (let k = 0; k < 50 && !caught; k++) check(Math.floor(Math.random() * EDGES.length)); });
    reset.addEventListener('click', function () { rounds = 0; caught = false; shown = null; draw(); });
    mode.addEventListener('change', function () { rounds = 0; caught = false; shown = null; draw(); });
    draw();
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { EDGES: EDGES, HONEST: HONEST, CHEAT: CHEAT, survive: survive };
  else document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.zk').forEach(mount);
  });
})();

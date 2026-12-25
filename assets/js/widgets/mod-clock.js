/*
 * W2: Modular clock.
 * Mount: <div class="mod-clock" data-n="12" data-a="5" data-mode="add"></div> inside a figure.widget.
 * Modes:
 *   add  : 0, a, 2a, 3a, ...   (repeatedly add a)
 *   mult : 1, a, a^2, a^3, ... (repeatedly multiply by a)
 * Draws each step as a chord around a clock with n positions, and stops at the first repeat.
 */
(function () {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';
  const R = 115, CX = 160, CY = 160;

  function svgEl(tag, attrs) {
    const n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }

  function pos(k, n, r) {
    const t = (2 * Math.PI * k) / n - Math.PI / 2; // 0 at the top, clockwise
    return { x: CX + r * Math.cos(t), y: CY + r * Math.sin(t) };
  }

  function mount(host) {
    const el = window.Course.el;
    const myId = ++uid;
    const state = {
      n: parseInt(host.dataset.n || '12', 10),
      a: parseInt(host.dataset.a || '5', 10),
      mode: host.dataset.mode || 'add',
      shown: 0,      // number of steps drawn so far
      timer: null,
    };

    // ----- Controls -----
    const nInput = el('input', { type: 'number', min: '2', max: '24', value: String(state.n) });
    const aInput = el('input', { type: 'number', min: '0', max: '99', value: String(state.a) });
    const modeSel = el('select');
    [['add', 'Repeatedly add a'], ['mult', 'Repeatedly multiply by a']].forEach(function (o) {
      const opt = el('option', { value: o[0], text: o[1] });
      if (o[0] === state.mode) opt.selected = true;
      modeSel.appendChild(opt);
    });
    const stepBtn = el('button', { type: 'button', text: 'Step' });
    const playBtn = el('button', { type: 'button', class: 'secondary', text: 'Run to the end' });
    const resetBtn = el('button', { type: 'button', class: 'secondary', text: 'Reset' });

    const controls = el('div', { class: 'widget-controls' }, [
      el('label', null, ['Modulus n (2–24)', nInput]),
      el('label', null, ['Operation', modeSel]),
      el('label', null, ['a', aInput]),
      el('div', { class: 'buttons' }, [stepBtn, playBtn, resetBtn]),
    ]);

    const svg = svgEl('svg', { viewBox: '0 0 320 320', role: 'img', width: '320', height: '320' });
    svg.style.maxWidth = '340px';
    const readout = el('div', { class: 'widget-readout', 'aria-live': 'polite' });

    host.appendChild(controls);
    host.appendChild(el('div', { class: 'widget-row' }, [svg]));
    host.appendChild(readout);

    // Arrowhead marker
    const defs = svgEl('defs');
    ['cur', 'old'].forEach(function (kind) {
      const m = svgEl('marker', { id: 'arrow-' + kind + '-' + myId, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' });
      m.appendChild(svgEl('path', { d: 'M0,0 L10,5 L0,10 z', fill: kind === 'cur' ? 'var(--accent)' : 'var(--text-muted)' }));
      defs.appendChild(m);
    });

    function sequence() {
      const n = state.n, a = state.a;
      if (state.mode === 'add') return window.NT.orbit(0, function (x) { return x + a; }, n);
      return window.NT.orbit(1 % n, function (x) { return x * a; }, n);
    }

    function opSymbol() { return state.mode === 'add' ? '+' : '×'; }

    function draw() {
      const n = state.n;
      const orb = sequence();
      const seq = orb.seq;
      const steps = Math.min(state.shown, seq.length); // chords drawn
      // Path of visited values including the closing return, if fully shown.
      const visitedVals = seq.slice(0, Math.min(steps + 1, seq.length));
      const visited = new Set(visitedVals);

      svg.innerHTML = '';
      svg.appendChild(defs);
      svg.setAttribute('aria-label', 'Clock with ' + n + ' positions. Visited so far: ' + visitedVals.join(', '));
      svg.appendChild(svgEl('circle', { cx: CX, cy: CY, r: R, fill: 'none', stroke: 'var(--rule)', 'stroke-width': '2' }));

      // Chords
      for (let i = 0; i < steps; i++) {
        const from = seq[i];
        const to = i + 1 < seq.length ? seq[i + 1] : seq[orb.cycleStart];
        const p1 = pos(from, n, R), p2 = pos(to, n, R);
        const isCur = i === steps - 1;
        if (from === to) {
          // Fixed point: draw a small loop outside the circle.
          const q = pos(from, n, R + 14);
          svg.appendChild(svgEl('circle', { cx: q.x, cy: q.y, r: 9, fill: 'none', stroke: isCur ? 'var(--accent)' : 'var(--text-muted)', 'stroke-width': isCur ? '2.5' : '1.5' }));
          continue;
        }
        // Shorten the line so the arrowhead sits at the dot's edge.
        const dx = p2.x - p1.x, dy = p2.y - p1.y, len = Math.hypot(dx, dy);
        const sx = p1.x + dx * (7 / len), sy = p1.y + dy * (7 / len);
        const ex = p2.x - dx * (8 / len), ey = p2.y - dy * (8 / len);
        svg.appendChild(svgEl('line', {
          x1: sx, y1: sy, x2: ex, y2: ey,
          stroke: isCur ? 'var(--accent)' : 'var(--text-muted)',
          'stroke-width': isCur ? '2.5' : '1.3',
          'stroke-opacity': isCur ? '1' : '0.55',
          'marker-end': 'url(#arrow-' + (isCur ? 'cur' : 'old') + '-' + myId + ')',
        }));
      }

      // Dots and labels
      for (let k = 0; k < n; k++) {
        const p = pos(k, n, R), lp = pos(k, n, R + 26);
        const isOn = visited.has(k);
        const isHere = k === visitedVals[visitedVals.length - 1] && steps < seq.length;
        svg.appendChild(svgEl('circle', {
          cx: p.x, cy: p.y, r: isHere ? 8 : 6,
          fill: isOn ? 'var(--accent)' : 'var(--surface)',
          stroke: isOn ? 'var(--accent)' : 'var(--text-muted)',
          'stroke-width': '1.5',
        }));
        const t = svgEl('text', { x: lp.x, y: lp.y + 5, 'text-anchor': 'middle', 'font-size': '14', 'font-weight': isOn ? '700' : '400' });
        if (!isOn) t.setAttribute('class', 'muted');
        t.textContent = String(k);
        svg.appendChild(t);
      }

      // Readout
      readout.innerHTML = '';
      const a = state.a;
      const op = opSymbol();
      const start = seq[0];
      let line = 'Start at ' + start + '.';
      if (steps > 0) {
        const i = steps - 1;
        const from = seq[i];
        const raw = state.mode === 'add' ? from + a : from * a;
        const to = window.NT.mod(raw, n);
        line = 'Step ' + steps + ':  ' + from + ' ' + op + ' ' + a + ' = ' + raw + (raw === to ? '' : '  ≡  ' + to) + '  (mod ' + n + ')';
      }
      readout.appendChild(document.createTextNode(line));
      const path = visitedVals.join(' → ') + (steps >= seq.length ? ' → ' + seq[orb.cycleStart] + ' ↺' : '');
      readout.appendChild(el('span', { class: 'status', text: 'Sequence: ' + path }));
      if (steps >= seq.length) {
        const total = n;
        const msg = 'Back to ' + seq[orb.cycleStart] + ' after ' + (seq.length - orb.cycleStart) + ' step' + (seq.length - orb.cycleStart === 1 ? '' : 's') +
          '. Visited ' + seq.length + ' of the ' + total + ' positions.';
        readout.appendChild(el('span', { class: 'status', text: msg }));
      }

      stepBtn.disabled = steps >= seq.length;
      playBtn.disabled = steps >= seq.length;
    }

    function stop() { if (state.timer) { clearInterval(state.timer); state.timer = null; } }

    function readInputs() {
      stop();
      let n = parseInt(nInput.value, 10);
      if (!(n >= 2)) n = 2;
      if (n > 24) n = 24;
      let a = parseInt(aInput.value, 10);
      if (!(a >= 0)) a = 0;
      if (a > 99) a = 99;
      state.n = n; state.a = a; state.mode = modeSel.value; state.shown = 0;
      draw();
    }

    nInput.addEventListener('change', readInputs);
    aInput.addEventListener('change', readInputs);
    modeSel.addEventListener('change', readInputs);
    stepBtn.addEventListener('click', function () { stop(); state.shown++; draw(); });
    resetBtn.addEventListener('click', readInputs);
    playBtn.addEventListener('click', function () {
      stop();
      const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const total = sequence().seq.length;
      if (reduce) { state.shown = total; draw(); return; }
      state.timer = setInterval(function () {
        state.shown++;
        draw();
        if (state.shown >= total) stop();
      }, 450);
    });

    draw();
  }

  let uid = 0;
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.mod-clock').forEach(mount);
  });
})();

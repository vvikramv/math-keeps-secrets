/*
 * Timing side channel on a naive code check.
 * Mount: <div class="timing"></div>
 * A secret 6-letter code. The naive check compares letter by letter and stops at the first
 * mismatch, so each correct leading letter adds a little time. Measurements are noisy;
 * averaging repeated measurements reveals the signal. A "constant-time" fix removes it.
 * Times are simulated, not measured from your computer.
 */
(function () {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';
  const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const LEN = 6;
  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }
  function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  function mount(host) {
    const el = window.Course.el;
    let secret = '';
    const noiseSel = el('select', { 'aria-label': 'Measurement noise' }, [el('option', { value: '0.02', text: 'Low noise' }), el('option', { value: '0.15', text: 'Medium noise' }), el('option', { value: '0.5', text: 'High noise' })]);
    const repSel = el('select', { 'aria-label': 'Measurements per letter' }, [el('option', { value: '1', text: '1 measurement per letter' }), el('option', { value: '10', text: '10 (averaged)' }), el('option', { value: '100', text: '100 (averaged)' })]);
    const fixed = el('input', { type: 'checkbox', 'aria-label': 'Constant-time check' });
    const timeBtn = el('button', { type: 'button', text: 'Time all 26 letters for the next position' });
    const acceptBtn = el('button', { type: 'button', class: 'secondary', text: 'Keep the slowest letter' });
    const newBtn = el('button', { type: 'button', class: 'secondary', text: 'New secret' });
    host.appendChild(el('div', { class: 'widget-controls' }, [
      el('label', null, ['Noise', noiseSel]), el('label', null, ['Repeats', repSel]),
      el('label', { class: 'rsa-check' }, [fixed, ' Use a constant-time check (the fix)']),
      el('div', { class: 'buttons', style: 'flex-wrap:wrap' }, [timeBtn, acceptBtn, newBtn]),
    ]));
    const W = 620, H = 170, L = 8, B = 20;
    const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'tm-svg', role: 'img', 'aria-label': 'Average check time for each letter' });
    host.appendChild(el('div', { class: 'tm-wrap' }, [svg]));
    const out = el('div', { class: 'widget-readout prose', 'aria-live': 'polite' });
    host.appendChild(out);

    let known = '', last = null, tries = 0;

    function checkTime(guess) {
      if (fixed.checked) return 1.0 + gauss() * +noiseSel.value;          // always compares every letter
      let t = 1.0;
      for (let i = 0; i < LEN; i++) { if (guess[i] !== secret[i]) break; t += 0.12; }
      return t + gauss() * +noiseSel.value;
    }
    function reset() {
      secret = Array.from({ length: LEN }, function () { return AZ[Math.floor(Math.random() * 26)]; }).join('');
      known = ''; last = null; tries = 0; draw();
    }
    function measure() {
      if (known.length >= LEN) return;
      const reps = +repSel.value;
      last = AZ.split('').map(function (c) {
        const guess = (known + c).padEnd(LEN, 'A' === c ? 'B' : 'A');
        let s = 0; for (let r = 0; r < reps; r++) s += checkTime(guess);
        tries += reps;
        return { c: c, t: s / reps };
      });
      draw();
    }
    function accept() {
      if (!last) return;
      const top = last.reduce(function (m, x) { return x.t > m.t ? x : m; });
      known += top.c; last = null; draw();
    }

    function draw() {
      svg.innerHTML = '';
      out.innerHTML = '';
      const slots = el('div', { class: 'tm-slots' });
      for (let i = 0; i < LEN; i++) {
        const c = known[i];
        slots.appendChild(el('span', { class: 'tm-slot' + (c ? (c === secret[i] ? ' ok' : ' bad') : ''), text: c || '?' }));
      }
      out.appendChild(slots);
      if (last) {
        const ts = last.map(function (x) { return x.t; });
        const lo = Math.min.apply(null, ts), hi = Math.max.apply(null, ts), span = Math.max(hi - lo, 0.05);
        const bw = (W - 2 * L) / 26;
        const top = last.reduce(function (m, x) { return x.t > m.t ? x : m; });
        last.forEach(function (x, i) {
          const h = 14 + (H - B - 44) * (x.t - lo) / span;
          svg.appendChild(svgEl('rect', { x: L + i * bw + 2, y: H - B - h, width: bw - 4, height: h, class: x === top ? 'tm-top' : 'tm-bar' }));
          svg.appendChild(svgEl('text', { x: L + i * bw + bw / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': '11', class: 'muted' }, x.c));
        });
        svg.appendChild(svgEl('text', { x: L, y: 12, 'font-size': '11', class: 'muted' }, 'average time to reject each guess (bar heights stretched to show differences)'));
      } else {
        svg.appendChild(svgEl('text', { x: W / 2, y: H / 2, 'text-anchor': 'middle', 'font-size': '13', class: 'muted' }, known.length >= LEN ? 'Code recovered.' : 'Press "Time all 26 letters" to measure.'));
      }
      const wrong = known.split('').some(function (c, i) { return c !== secret[i]; });
      let msg;
      if (known.length >= LEN && !wrong) msg = 'Recovered the code ' + known + ' with ' + tries.toLocaleString() + ' timed guesses. Trying every code would take up to 26⁶ = 308,915,776.';
      else if (wrong) msg = 'A letter is wrong (red): the noise fooled you. With a wrong letter in place, every later guess is rejected at that letter and the timing stops leaking anything. Press New secret, and use more repeats.';
      else if (fixed.checked) msg = 'With the constant-time check, every guess takes the same time on average: the bars differ only by noise, and the slowest letter is a random guess.';
      else msg = 'The check stops at the first wrong letter, so the right next letter takes slightly longer to reject. Noise hides the difference; averaging repeated measurements brings it out.';
      out.appendChild(el('span', { class: 'status', text: msg + ' (Times are simulated.)' }));
      acceptBtn.disabled = !last;
      timeBtn.disabled = known.length >= LEN;
    }
    timeBtn.addEventListener('click', measure);
    acceptBtn.addEventListener('click', accept);
    newBtn.addEventListener('click', reset);
    [noiseSel, repSel, fixed].forEach(function (i) { i.addEventListener('change', function () { last = null; draw(); }); });
    noiseSel.value = '0.15';
    reset();
  }
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.timing').forEach(mount);
  });
})();

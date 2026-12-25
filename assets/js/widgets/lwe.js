/*
 * W14: Toy Learning With Errors (Regev-style) encryption of one bit.
 * Mount: <div class="lwe"></div>
 * q = 97, secret s in Z_q^4, public key = 8 rows (a_i, b_i = a_i·s + e_i mod q), |e_i| ≤ E.
 * Encrypt bit μ: pick a random nonempty subset S of rows; u = Σ a_i, v = Σ b_i + μ·48.
 * Decrypt: d = v − u·s = Σ e_i + μ·48 (mod 97); read 0 if d is nearer 0, 1 if nearer 48.
 * The eavesdropper's Gaussian elimination recovers s exactly when E = 0 and fails otherwise.
 */
(function () {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';
  const Q = 97, N = 4, M = 8, HALF = 48;
  const md = function (x) { return ((x % Q) + Q) % Q; };
  function inv(a) { a = md(a); for (let x = 1; x < Q; x++) if (a * x % Q === 1) return x; return 0; }
  function dot(a, s) { let t = 0; for (let k = 0; k < N; k++) t += a[k] * s[k]; return md(t); }
  function centred(x) { x = md(x); return x > Q / 2 ? x - Q : x; }
  function rnd(n) { return Math.floor(Math.random() * n); }
  // Solve A x = b mod Q for square A (Gaussian elimination); null if singular.
  function solve(A, b) {
    const n = A.length, Mx = A.map(function (r, i) { return r.slice().concat([b[i]]); });
    for (let c = 0; c < n; c++) {
      let p = -1; for (let r = c; r < n; r++) if (md(Mx[r][c])) { p = r; break; }
      if (p < 0) return null;
      [Mx[c], Mx[p]] = [Mx[p], Mx[c]];
      const iv = inv(Mx[c][c]);
      for (let k = c; k <= n; k++) Mx[c][k] = md(Mx[c][k] * iv);
      for (let r = 0; r < n; r++) if (r !== c && Mx[r][c]) { const f = Mx[r][c]; for (let k = c; k <= n; k++) Mx[r][k] = md(Mx[r][k] - f * Mx[c][k]); }
    }
    return Mx.map(function (r) { return r[n]; });
  }
  function keygen(E) {
    const s = Array.from({ length: N }, function () { return rnd(Q); });
    const rows = Array.from({ length: M }, function () {
      const a = Array.from({ length: N }, function () { return rnd(Q); }), e = rnd(2 * E + 1) - E;
      return { a: a, e: e, b: md(dot(a, s) + e) };
    });
    return { s: s, rows: rows, E: E };
  }
  function encrypt(K, bit, subset) {
    const S = subset || (function () { let t; do { t = K.rows.map(function () { return Math.random() < 0.5; }); } while (!t.some(Boolean)); return t; })();
    const u = [0, 0, 0, 0]; let v = bit * HALF;
    K.rows.forEach(function (r, i) { if (S[i]) { for (let k = 0; k < N; k++) u[k] += r.a[k]; v += r.b; } });
    return { S: S, u: u.map(md), v: md(v) };
  }
  function decrypt(s, c) { const d = md(c.v - dot(c.u, s)); return { d: d, bit: Math.abs(centred(d)) < Math.abs(centred(d - HALF)) ? 0 : 1 }; }
  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }

  function mount(host) {
    const el = window.Course.el;
    const noise = el('select', { 'aria-label': 'Noise bound E' });
    [0, 1, 2, 3, 6, 12].forEach(function (e) { noise.appendChild(el('option', { value: String(e), text: 'E = ' + e + (e === 0 ? ' (no noise)' : '') })); });
    noise.value = '1';
    const newKey = el('button', { type: 'button', class: 'secondary', text: 'New key' });
    host.appendChild(el('div', { class: 'widget-controls' }, [el('label', null, ['Noise: each eᵢ is between −E and E', noise]), el('div', { class: 'buttons' }, [newKey])]));
    const keyBox = el('div', { class: 'lwe-key' });
    host.appendChild(keyBox);
    const solveBtn = el('button', { type: 'button', class: 'secondary', text: 'Eavesdropper: solve for s by elimination' });
    const solveOut = el('div', { class: 'widget-readout prose', 'aria-live': 'polite' });
    host.appendChild(el('div', { class: 'rsa-section' }, [el('h4', { text: 'The eavesdropper\'s attempt' }), el('div', { class: 'buttons' }, [solveBtn]), solveOut]));
    const bitSel = el('select', { 'aria-label': 'Bit to encrypt' }, [el('option', { value: '0', text: 'Encrypt the bit 0' }), el('option', { value: '1', text: 'Encrypt the bit 1' })]);
    const encBtn = el('button', { type: 'button', text: 'Encrypt and decrypt' });
    const manyBtn = el('button', { type: 'button', class: 'secondary', text: 'Try 1,000 random bits' });
    const encOut = el('div', { class: 'widget-readout prose', 'aria-live': 'polite' });
    const clock = svgEl('svg', { viewBox: '0 0 220 220', class: 'lwe-clock', role: 'img', 'aria-label': 'Decryption on a mod 97 clock' });
    host.appendChild(el('div', { class: 'rsa-section' }, [el('h4', { text: 'Encrypt one bit with the public key, decrypt with s' }), el('div', { class: 'widget-controls' }, [bitSel, el('div', { class: 'buttons' }, [encBtn, manyBtn])]), el('div', { class: 'lwe-dec' }, [clock, encOut])]));

    let K;
    function drawKey() {
      keyBox.innerHTML = '';
      const t = el('table', { class: 'step-table lwe-table' });
      t.appendChild(el('thead', null, [el('tr', null, [el('th', { text: 'Row' }), el('th', { class: 'num', text: 'a (public)' }), el('th', { class: 'num', text: 'b = a·s + e mod 97 (public)' }), el('th', { class: 'num muted', text: 'e (secret noise)' })])]));
      const tb = el('tbody');
      K.rows.forEach(function (r, i) { tb.appendChild(el('tr', null, [el('td', { text: String(i + 1) }), el('td', { class: 'num', text: '(' + r.a.join(', ') + ')' }), el('td', { class: 'num', text: String(r.b) }), el('td', { class: 'num muted', text: String(r.e).replace('-', '−') })])); });
      t.appendChild(tb);
      keyBox.appendChild(el('div', { class: 'step-table-wrap' }, [t]));
      keyBox.appendChild(el('div', { class: 'lwe-secret', text: 'Secret key s = (' + K.s.join(', ') + ')' }));
    }
    function drawClock(d, bit) {
      clock.innerHTML = '';
      const C = 110, R = 80, ang = function (x) { return 2 * Math.PI * x / Q - Math.PI / 2; };
      const P = function (x, r) { return [C + r * Math.cos(ang(x)), C + r * Math.sin(ang(x))]; };
      const arc = function (from, to, cls) {   // sampled polyline: robust for near-half-circle arcs
        const pts = []; for (let i = 0; i <= 60; i++) { const q = P(from + (to - from) * i / 60, R); pts.push(q[0].toFixed(1) + ',' + q[1].toFixed(1)); }
        clock.appendChild(svgEl('polyline', { points: pts.join(' '), class: cls }));
      };
      arc(-24.25, 24.25, 'lwe-arc0'); arc(24.25, 72.75, 'lwe-arc1');
      [[0, '0'], [HALF, '48']].forEach(function (m) { const p = P(m[0], R + 16); clock.appendChild(svgEl('text', { x: p[0], y: p[1] + 4, 'text-anchor': 'middle', 'font-size': '11', class: 'muted' }, m[1])); });
      clock.appendChild(svgEl('text', { x: C, y: C - 4, 'text-anchor': 'middle', 'font-size': '11', class: 'muted' }, 'near 0: read 0'));
      clock.appendChild(svgEl('text', { x: C, y: C + 12, 'text-anchor': 'middle', 'font-size': '11', class: 'muted' }, 'near 48: read 1'));
      if (d != null) { const p = P(d, R); clock.appendChild(svgEl('circle', { cx: p[0], cy: p[1], r: 7, class: 'lwe-pt' })); }
    }
    function newKeyNow() { K = keygen(+noise.value); drawKey(); solveOut.innerHTML = ''; encOut.innerHTML = ''; drawClock(null); }

    solveBtn.addEventListener('click', function () {
      // choose 4 rows that give an invertible system
      let idx = null, sol = null;
      for (let t = 0; t < 50 && !sol; t++) {
        const pick = [0, 1, 2, 3, 4, 5, 6, 7].sort(function () { return Math.random() - 0.5; }).slice(0, 4).sort();
        const s2 = solve(pick.map(function (i) { return K.rows[i].a; }), pick.map(function (i) { return K.rows[i].b; }));
        if (s2) { idx = pick; sol = s2; }
      }
      solveOut.innerHTML = '';
      if (!sol) { solveOut.textContent = 'These rows happened to be dependent; press New key.'; return; }
      const right = sol.every(function (v, k) { return v === K.s[k]; });
      const resid = K.rows.map(function (r) { return centred(r.b - dot(r.a, sol)); });
      solveOut.appendChild(el('div', { text: 'Using rows ' + idx.map(function (i) { return i + 1; }).join(', ') + ' as four equations in four unknowns, elimination mod 97 gives s = (' + sol.join(', ') + ').' }));
      solveOut.appendChild(el('div', { text: 'Check against all 8 rows, b − a·s: ' + resid.map(function (x) { return String(x).replace('-', '−'); }).join(', ') + '.' }));
      solveOut.appendChild(el('span', { class: 'status', text: right
        ? 'Correct: with no noise, Lesson 2.3\'s inverses and elimination recover the secret immediately.'
        : 'Wrong. The rows used fit exactly, but the other rows are off by large, random amounts. The noise was multiplied and mixed during elimination until it filled all of 0–96.' }));
    });
    encBtn.addEventListener('click', function () {
      const bit = +bitSel.value, c = encrypt(K, bit), r = decrypt(K.s, c);
      const noiseSum = K.rows.reduce(function (t, row, i) { return t + (c.S[i] ? row.e : 0); }, 0);
      encOut.innerHTML = '';
      encOut.appendChild(el('div', { text: 'Rows added: ' + c.S.map(function (x, i) { return x ? i + 1 : null; }).filter(Boolean).join(', ') + '. Ciphertext: u = (' + c.u.join(', ') + '), v = ' + c.v + '.' }));
      encOut.appendChild(el('div', { text: 'Decrypt: v − u·s mod 97 = ' + r.d + ' = ' + bit * HALF + ' + (noise ' + String(noiseSum).replace('-', '−') + '). Read ' + r.bit + (r.bit === bit ? ': correct.' : ': WRONG, the noise was too big.') }));
      encOut.appendChild(el('span', { class: 'status', text: 'Without s, (u, v) looks like just another random row: the eavesdropper can\'t subtract u·s.' }));
      drawClock(r.d, r.bit);
    });
    manyBtn.addEventListener('click', function () {
      let wrong = 0;
      for (let t = 0; t < 1000; t++) { const bit = rnd(2), c = encrypt(K, bit); if (decrypt(K.s, c).bit !== bit) wrong++; }
      encOut.innerHTML = '';
      encOut.appendChild(el('div', { text: '1,000 random bits encrypted and decrypted with this key: ' + wrong + ' wrong (' + (wrong / 10).toFixed(1) + '%).' }));
      encOut.appendChild(el('span', { class: 'status', text: 'Decryption is guaranteed when the total noise stays below about 24, a quarter of the way round the clock. With 8 rows and E = ' + K.E + ', the worst case is ' + 8 * K.E + '.' }));
      drawClock(null);
    });
    noise.addEventListener('change', newKeyNow);
    newKey.addEventListener('click', newKeyNow);
    newKeyNow();
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { keygen: keygen, encrypt: encrypt, decrypt: decrypt, solve: solve, dot: dot, md: md, centred: centred, Q: Q, HALF: HALF };
  else document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.lwe').forEach(mount);
  });
})();

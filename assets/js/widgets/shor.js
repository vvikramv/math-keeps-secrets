/*
 * W12: Shor's algorithm, classical part: factoring from a period.
 * Mount: <div class="shor" data-n="15" data-a="7"></div>
 * Plots a^x mod N, finds the period r (by brute force here: the step a quantum computer
 * speeds up), then tries gcd(a^(r/2) ± 1, N).
 */
(function () {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';
  function gcd(a, b) { while (b) { const t = a % b; a = b; b = t; } return a; }
  function modPow(b, e, n) { let r = 1n, B = BigInt(b) % BigInt(n), E = BigInt(e); const N = BigInt(n); while (E > 0n) { if (E & 1n) r = r * B % N; B = B * B % N; E >>= 1n; } return Number(r); }
  function period(a, n) { let x = a % n, r = 1; while (x !== 1) { x = x * a % n; r++; if (r > n) return null; } return r; }
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  function sup(n) { return String(n).split('').map(function (c) { return SUP[+c]; }).join(''); }
  function isPrime(n) { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; }
  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }

  function mount(host) {
    const el = window.Course.el;
    const nIn = el('input', { type: 'text', inputmode: 'numeric', value: host.dataset.n || '15', size: '7', 'aria-label': 'N' });
    const aIn = el('input', { type: 'text', inputmode: 'numeric', value: host.dataset.a || '7', size: '7', 'aria-label': 'a' });
    const rndBtn = el('button', { type: 'button', class: 'secondary', text: 'Random a' });
    const presets = el('div', { class: 'buttons preset-row' });
    [[15, 7], [15, 14], [21, 2], [91, 3], [3233, 3], [3233, 2]].forEach(function (p) {
      const b = el('button', { type: 'button', class: 'secondary', text: 'N = ' + p[0] + ', a = ' + p[1] });
      b.addEventListener('click', function () { nIn.value = String(p[0]); aIn.value = String(p[1]); draw(); });
      presets.appendChild(b);
    });
    host.appendChild(el('div', { class: 'widget-controls' }, [el('label', null, ['Number to factor N', nIn]), el('label', null, ['Base a', aIn]), el('div', { class: 'buttons' }, [rndBtn])]));
    host.appendChild(presets);
    const W = 620, H = 200, L = 40, R = 10, T = 12, B = 30;
    const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'shor-svg', role: 'img', 'aria-label': 'Plot of a to the x mod N' });
    host.appendChild(el('div', { class: 'shor-wrap' }, [svg]));
    const out = el('div', { class: 'widget-readout prose', 'aria-live': 'polite' });
    host.appendChild(out);

    function steps(list) { const ol = el('ol', { class: 'shor-steps' }); list.forEach(function (t) { ol.appendChild(el('li', { text: t })); }); return ol; }

    function draw() {
      svg.innerHTML = ''; out.innerHTML = '';
      const N = parseInt(nIn.value, 10), a = parseInt(aIn.value, 10);
      if (!/^\d+$/.test(nIn.value.trim()) || !/^\d+$/.test(aIn.value.trim()) || N < 6 || N > 100000) { out.textContent = 'Choose N from 6 to 100,000 and a from 2 to N − 1.'; return; }
      if (N % 2 === 0) { out.textContent = N + ' is even: 2 is a factor. Shor\'s method is for odd numbers.'; return; }
      if (isPrime(N)) { out.textContent = N + ' is prime: there is nothing to factor.'; return; }
      if (a < 2 || a >= N) { out.textContent = 'Choose a from 2 to ' + (N - 1) + '.'; return; }
      const g = gcd(a, N);
      if (g > 1) { out.appendChild(steps(['gcd(' + a + ', ' + N + ') = ' + g + ', so ' + g + ' is already a factor: ' + N + ' = ' + g + ' × ' + (N / g) + '. A lucky pick, which almost never happens for real-size N.'])); return; }
      const r = period(a, N);
      const show = Math.min(Math.max(3 * r, 24), 800);
      const X = function (x) { return L + (W - L - R) * x / show; }, Y = function (v) { return T + (H - T - B) * (1 - v / (N - 1)); };
      svg.appendChild(svgEl('line', { x1: L, y1: Y(0), x2: W - R, y2: Y(0), class: 'shor-axis' }));
      svg.appendChild(svgEl('text', { x: L - 6, y: Y(0) + 4, 'text-anchor': 'end', 'font-size': '10', class: 'muted' }, '0'));
      svg.appendChild(svgEl('text', { x: L - 6, y: Y(N - 1) + 4, 'text-anchor': 'end', 'font-size': '10', class: 'muted' }, String(N - 1)));
      svg.appendChild(svgEl('text', { x: (L + W) / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': '11', class: 'muted' }, 'x = 0, 1, 2, … ' + show + '   (dots: ' + a + 'ˣ mod ' + N + '; dashed lines where the value is 1)'));
      for (let k = 0; k * r <= show; k++) svg.appendChild(svgEl('line', { x1: X(k * r), y1: T, x2: X(k * r), y2: Y(0), class: 'shor-mark' }));
      let v = 1;
      for (let x = 0; x <= show; x++) {
        svg.appendChild(svgEl('circle', { cx: X(x), cy: Y(v), r: show > 300 ? 1.4 : show > 60 ? 2.2 : 3.2, class: v === 1 ? 'shor-one' : 'shor-dot' }));
        v = v * a % N;
      }
      const list = ['The powers of ' + a + ' mod ' + N + ' repeat with period r = ' + r + ': ' + a + sup(r) + ' ≡ 1 (mod ' + N + ').' + (r > show ? ' (The first period is longer than the plot.)' : '')];
      let ok = false;
      if (r % 2 === 1) list.push('r is odd, so r/2 isn\'t a whole number. This a fails: try another.');
      else {
        const h = modPow(a, r / 2, N);
        list.push('r is even. Compute ' + a + sup(r / 2) + ' mod ' + N + ' = ' + h + '.');
        if (h === N - 1) list.push(h + ' ≡ −1 (mod ' + N + '), so the gcds below would only give 1 and ' + N + '. This a fails: try another.');
        else {
          const f1 = gcd(h - 1, N), f2 = gcd(h + 1, N);
          list.push('gcd(' + (h - 1) + ', ' + N + ') = ' + f1 + ' and gcd(' + (h + 1) + ', ' + N + ') = ' + f2 + '.');
          list.push('So ' + N + ' = ' + f1 + ' × ' + (N / f1) + '.');
          ok = true;
        }
      }
      out.appendChild(steps(list));
      out.appendChild(el('span', { class: 'status', text: (ok ? 'Factored. ' : '') + 'Every step is fast except finding r, which took ' + r + ' multiplications here and would take far too many for a 617-digit N. That one step is what a quantum computer does.' }));
    }
    rndBtn.addEventListener('click', function () {
      const N = parseInt(nIn.value, 10); if (!(N > 5)) return;
      aIn.value = String(2 + Math.floor(Math.random() * (N - 3))); draw();
    });
    [nIn, aIn].forEach(function (i) { i.addEventListener('change', draw); });
    draw();
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { period: period, gcd: gcd, modPow: modPow };
  else document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.shor').forEach(mount);
  });
})();

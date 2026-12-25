/*
 * Power table for Fermat's and Euler's theorems.
 * Mount: <div class="power-grid" data-n="7"></div>
 * Row a, column k shows a^k mod n. Cells equal to 1 are highlighted; rows where
 * gcd(a, n) > 1 are dimmed; the column k = φ(n) is outlined.
 */
(function () {
  'use strict';

  function gcd(a, b) { while (b) { const t = a % b; a = b; b = t; } return a; }
  function phi(n) { let c = 0; for (let k = 1; k <= n; k++) if (gcd(k, n) === 1) c++; return c; }
  function isPrime(n) { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; }

  function mount(host) {
    const el = window.Course.el;
    const nIn = el('input', { type: 'number', min: '3', max: '22', value: host.dataset.n || '7' });
    host.appendChild(el('div', { class: 'widget-controls' }, [el('label', null, ['Modulus n (3–22)', nIn])]));
    const wrap = el('div', { class: 'step-table-wrap' });
    const out = el('div', { class: 'widget-readout', 'aria-live': 'polite' });
    host.appendChild(wrap);
    host.appendChild(out);

    function draw() {
      let n = parseInt(nIn.value, 10);
      if (!(n >= 3)) n = 3;
      if (n > 22) n = 22;
      const f = phi(n);
      wrap.innerHTML = '';
      const head = el('tr', null, [el('th', { class: 'corner', text: 'a \\ k' })]);
      for (let k = 1; k < n; k++) head.appendChild(el('th', { class: 'num' + (k === f ? ' phi-col' : ''), text: String(k) }));
      const tb = el('tbody');
      for (let a = 1; a < n; a++) {
        const coprime = gcd(a, n) === 1;
        const tr = el('tr', { class: coprime ? '' : 'dim' }, [el('th', { class: 'num', text: String(a) })]);
        let x = 1;
        for (let k = 1; k < n; k++) {
          x = (x * a) % n;
          tr.appendChild(el('td', { class: 'num' + (x === 1 ? ' one' : '') + (k === f ? ' phi-col' : ''), text: String(x) }));
        }
        tb.appendChild(tr);
      }
      wrap.appendChild(el('table', { class: 'power-table', 'aria-label': 'Powers a to the k modulo ' + n }, [el('thead', null, [head]), tb]));

      out.innerHTML = '';
      const kind = isPrime(n) ? n + ' is prime, so every a from 1 to ' + (n - 1) + ' shares no factor with it.' : n + ' is not prime. Dimmed rows share a factor with ' + n + ' and never reach 1.';
      out.appendChild(el('div', { text: 'φ(' + n + ') = ' + f + ': that many of the numbers 1 to ' + (n - 1) + ' share no factor with ' + n + '.' }));
      out.appendChild(el('span', { class: 'status', text: kind + ' Look down the outlined column k = ' + f + '.' }));
    }
    nIn.addEventListener('input', draw);
    draw();
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.power-grid').forEach(mount);
  });
})();

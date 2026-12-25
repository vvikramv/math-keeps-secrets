/*
 * W3: Euclid's algorithm stepper (and the extended version).
 * Mount: <div class="euclid" data-a="1071" data-b="462" data-mode="gcd|ext"></div>
 *   gcd : shows each division a = q·b + r until the remainder is 0.
 *   ext : the table method. Every row keeps r = s·a + t·b; a new row is
 *         (row two above) − q·(row above). Ends with gcd = s·a + t·b and,
 *         when the gcd is 1, the inverse of b modulo a.
 * Uses BigInt so long inputs stay exact.
 */
(function () {
  'use strict';

  function parse(v) {
    const t = String(v).trim();
    return /^\d{1,40}$/.test(t) ? BigInt(t) : null;
  }
  function mod(a, n) { const r = a % n; return r < 0n ? r + n : r; }

  // gcd mode: list of {a, b, q, r}
  function divisions(a, b) {
    const rows = [];
    while (b !== 0n) { const q = a / b, r = a % b; rows.push({ a: a, b: b, q: q, r: r }); a = b; b = r; }
    return rows;
  }

  // ext mode: list of {r, q, s, t}; first two rows are the inputs.
  function extRows(a, b) {
    const rows = [{ r: a, q: null, s: 1n, t: 0n }, { r: b, q: null, s: 0n, t: 1n }];
    while (rows[rows.length - 1].r !== 0n) {
      const p = rows[rows.length - 2], c = rows[rows.length - 1];
      const q = p.r / c.r;
      rows.push({ r: p.r - q * c.r, q: q, s: p.s - q * c.s, t: p.t - q * c.t });
    }
    return rows;
  }

  function neg(x) { return x < 0n ? '(' + x.toString().replace('-', '−') + ')' : x.toString(); }
  function num(x) { return x.toString().replace('-', '−'); }

  function mount(host) {
    const el = window.Course.el;
    const ext = host.dataset.mode === 'ext';
    const aIn = el('input', { type: 'text', inputmode: 'numeric', value: host.dataset.a || '1071', size: '10' });
    const bIn = el('input', { type: 'text', inputmode: 'numeric', value: host.dataset.b || '462', size: '10' });
    const stepBtn = el('button', { type: 'button', text: 'Step' });
    const allBtn = el('button', { type: 'button', class: 'secondary', text: 'Show all steps' });
    const resetBtn = el('button', { type: 'button', class: 'secondary', text: 'Reset' });
    host.appendChild(el('div', { class: 'widget-controls' }, [
      el('label', null, [ext ? 'Modulus n' : 'First number a', aIn]),
      el('label', null, [ext ? 'Number a (to invert)' : 'Second number b', bIn]),
      el('div', { class: 'buttons' }, [stepBtn, allBtn, resetBtn]),
    ]));
    const tableWrap = el('div', { class: 'step-table-wrap' });
    const out = el('div', { class: 'widget-readout', 'aria-live': 'polite' });
    host.appendChild(tableWrap);
    host.appendChild(out);

    let rows = [], shown = 0, A = 0n, B = 0n, err = '';

    function load() {
      A = parse(aIn.value); B = parse(bIn.value);
      err = '';
      if (A === null || B === null) { err = 'Enter two whole numbers (up to 40 digits).'; rows = []; }
      else if (A === 0n || B === 0n) { err = 'Both numbers must be at least 1.'; rows = []; }
      else {
        if (!ext && B > A) { const t = A; A = B; B = t; }
        rows = ext ? extRows(A, B) : divisions(A, B);
      }
      shown = ext ? Math.min(2, rows.length) : 0;
    }

    function draw() {
      tableWrap.innerHTML = '';
      out.innerHTML = '';
      if (err) { out.textContent = err; return; }
      const total = rows.length;
      const done = shown >= total;
      stepBtn.disabled = done; allBtn.disabled = done;
      let table;
      if (!ext) {
        table = el('table', { class: 'step-table' }, [el('thead', null, [el('tr', null, [
          el('th', { text: 'Step' }), el('th', { text: 'number = quotient × divisor + remainder' })])])]);
        const tb = el('tbody');
        rows.slice(0, shown).forEach(function (r, i) {
          tb.appendChild(el('tr', { class: i === shown - 1 ? 'current' : '' }, [
            el('td', { text: String(i + 1) }),
            el('td', null, [num(r.a) + ' = ' + num(r.q) + ' × ' + num(r.b) + ' + ', el('span', { class: r.r === 0n ? 'zero' : 'rem', text: num(r.r) })])]));
        });
        table.appendChild(tb);
        if (!shown) out.textContent = 'Press Step to divide ' + num(A) + ' by ' + num(B) + '.';
        else if (!done) out.textContent = 'Next: divide ' + num(rows[shown - 1].b) + ' by the remainder ' + num(rows[shown - 1].r) + '. The gcd hasn’t changed: gcd(' + num(A) + ', ' + num(B) + ') = gcd(' + num(rows[shown - 1].b) + ', ' + num(rows[shown - 1].r) + ').';
        else {
          const g = rows[total - 1].b;
          out.appendChild(el('div', { text: 'The remainder is 0, so the last divisor is the answer: gcd(' + num(A) + ', ' + num(B) + ') = ' + num(g) + '.' }));
          out.appendChild(el('span', { class: 'status', text: total + ' division' + (total === 1 ? '' : 's') + ' in all.' + (g === 1n ? ' The numbers share no factor: they are coprime.' : '') }));
        }
      } else {
        table = el('table', { class: 'step-table' }, [el('thead', null, [el('tr', null, [
          el('th', { text: 'Row' }), el('th', { class: 'num', text: 'q' }), el('th', { class: 'num', text: 'r' }), el('th', { class: 'num', text: 's' }), el('th', { class: 'num', text: 't' }),
          el('th', { class: 'num', text: 'check: s·' + num(A) + ' + t·' + num(B) })])])]);
        const tb = el('tbody');
        rows.slice(0, shown).forEach(function (r, i) {
          tb.appendChild(el('tr', { class: (i === shown - 1 && i > 1 ? 'current' : '') + (r.r === 0n ? ' faded' : '') }, [
            el('td', { text: String(i + 1) }), el('td', { class: 'num', text: r.q === null ? '' : num(r.q) }),
            el('td', { class: 'num', text: num(r.r) }), el('td', { class: 'num', text: num(r.s) }), el('td', { class: 'num', text: num(r.t) }),
            el('td', { class: 'num muted', text: neg(r.s) + '·' + num(A) + ' + ' + neg(r.t) + '·' + num(B) + ' = ' + num(r.s * A + r.t * B) })]));
        });
        table.appendChild(tb);
        if (!done) {
          if (shown === 2) out.textContent = 'Rows 1 and 2 are the starting numbers: ' + num(A) + ' = 1·' + num(A) + ' + 0·' + num(B) + ' and ' + num(B) + ' = 0·' + num(A) + ' + 1·' + num(B) + '. Press Step.';
          else {
            const c = rows[shown - 1];
            out.textContent = 'Row ' + shown + ' = row ' + (shown - 2) + ' − ' + num(c.q) + ' × row ' + (shown - 1) + '. The check column stays equal to r on every row.';
          }
        } else {
          const g = rows[total - 2];
          out.appendChild(el('div', { text: 'gcd = ' + num(g.r) + ' = ' + neg(g.s) + '·' + num(A) + ' + ' + neg(g.t) + '·' + num(B) }));
          if (g.r === 1n) {
            const inv = mod(g.t, A);
            out.appendChild(el('div', { text: 'Reduce mod ' + num(A) + ': ' + neg(g.t) + '·' + num(B) + ' ≡ 1, so the inverse of ' + num(B) + ' mod ' + num(A) + ' is ' + num(g.t) + (g.t < 0n ? ' + ' + num(A) + ' = ' + num(inv) : '') + '.' }));
            out.appendChild(el('span', { class: 'status', text: 'Check: ' + num(B) + ' × ' + num(inv) + ' = ' + num(B * inv) + ', which is ' + num(B * inv / A) + ' × ' + num(A) + ' + 1.' }));
          } else {
            out.appendChild(el('span', { class: 'status', text: 'The gcd is ' + num(g.r) + ', not 1, so ' + num(B) + ' has no inverse mod ' + num(A) + '.' }));
          }
        }
      }
      tableWrap.appendChild(table);
    }

    stepBtn.addEventListener('click', function () { if (shown < rows.length) shown++; draw(); });
    allBtn.addEventListener('click', function () { shown = rows.length; draw(); });
    resetBtn.addEventListener('click', function () { load(); draw(); });
    [aIn, bIn].forEach(function (i) { i.addEventListener('change', function () { load(); draw(); }); });
    load(); draw();
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.euclid').forEach(mount);
  });
})();

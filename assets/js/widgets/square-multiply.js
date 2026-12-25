/*
 * W4: Square-and-multiply.
 * Mount: <div class="sqmul" data-base="7" data-exp="560" data-mod="561"></div>
 * Writes the exponent in binary, builds the table of repeated squares
 * base^(2^i) mod n, and multiplies together the squares whose bit is 1.
 * Counts the multiplications and compares with the naive method. BigInt throughout.
 */
(function () {
  'use strict';

  function parse(v, max) {
    const t = String(v).trim();
    return new RegExp('^\\d{1,' + max + '}$').test(t) ? BigInt(t) : null;
  }
  function sci(x) {   // x: BigInt -> readable string
    const s = x.toString();
    if (s.length <= 12) return Number(x).toLocaleString();
    return s[0] + '.' + s.slice(1, 3) + ' × 10' + sup(s.length - 1);
  }
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  function sup(n) { return String(n).split('').map(function (d) { return SUP[+d]; }).join(''); }

  function plan(b, e, n) {
    const bits = e.toString(2);           // most significant first
    const rows = [];
    let sq = b % n, acc = null, mults = 0;
    for (let i = 0; i < bits.length; i++) {
      const bit = bits[bits.length - 1 - i] === '1';
      if (i > 0) sq = (sq * sq) % n;
      let accNote = '';
      if (bit) {
        if (acc === null) { acc = sq; accNote = 'start with ' + sq; }
        else { accNote = acc + ' × ' + sq + ' → '; acc = (acc * sq) % n; accNote += acc; mults++; }
      }
      rows.push({ i: i, bit: bit, sq: sq, acc: acc, note: accNote });
    }
    if (acc === null) acc = 1n % n;      // exponent 0
    return { bits: bits, rows: rows, result: acc, squarings: bits.length - 1, mults: mults };
  }

  function mount(host) {
    const el = window.Course.el;
    const bIn = el('input', { type: 'text', inputmode: 'numeric', value: host.dataset.base || '7', size: '6' });
    const eIn = el('input', { type: 'text', inputmode: 'numeric', value: host.dataset.exp || '560', size: '10' });
    const nIn = el('input', { type: 'text', inputmode: 'numeric', value: host.dataset.mod || '561', size: '8' });
    const stepBtn = el('button', { type: 'button', text: 'Step' });
    const allBtn = el('button', { type: 'button', class: 'secondary', text: 'Show all steps' });
    const resetBtn = el('button', { type: 'button', class: 'secondary', text: 'Reset' });
    host.appendChild(el('div', { class: 'widget-controls' }, [
      el('label', null, ['Base g', bIn]),
      el('label', null, ['Exponent x', eIn]),
      el('label', null, ['Modulus n', nIn]),
      el('div', { class: 'buttons' }, [stepBtn, allBtn, resetBtn]),
    ]));
    const binary = el('div', { class: 'sqmul-binary' });
    const tableWrap = el('div', { class: 'step-table-wrap' });
    const out = el('div', { class: 'widget-readout', 'aria-live': 'polite' });
    host.appendChild(binary);
    host.appendChild(tableWrap);
    host.appendChild(out);

    let P = null, shown = 0, B, E, N, err = '';

    function load() {
      B = parse(bIn.value, 12); E = parse(eIn.value, 30); N = parse(nIn.value, 12);
      err = '';
      if (B === null || E === null || N === null) err = 'Enter whole numbers: base and modulus up to 12 digits, exponent up to 30 digits.';
      else if (N < 2n) err = 'The modulus must be at least 2.';
      else if (E === 0n) err = 'Try an exponent of at least 1.';
      P = err ? null : plan(B, E, N);
      shown = 0;
    }

    function draw() {
      binary.innerHTML = ''; tableWrap.innerHTML = ''; out.innerHTML = '';
      if (err) { out.textContent = err; stepBtn.disabled = allBtn.disabled = true; return; }
      const total = P.rows.length, done = shown >= total;
      stepBtn.disabled = allBtn.disabled = done;

      // Exponent as a sum of powers of two
      const parts = [];
      P.rows.forEach(function (r) { if (r.bit) parts.push('2' + sup(r.i)); });
      binary.appendChild(el('div', null, [el('span', { class: 'muted', text: 'x in binary: ' }), el('code', { text: P.bits })]));
      binary.appendChild(el('div', null, [el('span', { class: 'muted', text: 'so x = ' }), el('span', { text: parts.reverse().join(' + ') })]));

      const table = el('table', { class: 'step-table' }, [el('thead', null, [el('tr', null, [
        el('th', { class: 'num', text: 'g raised to' }), el('th', { class: 'num', text: 'value mod n' }), el('th', { text: 'bit' }), el('th', { text: 'running product mod n' })])])]);
      const tb = el('tbody');
      P.rows.slice(0, shown).forEach(function (r, k) {
        const pw = r.i <= 20 ? (2 ** r.i).toLocaleString() : '2' + sup(r.i);
        tb.appendChild(el('tr', { class: (r.bit ? 'on' : 'off') + (k === shown - 1 ? ' current' : '') }, [
          el('td', { class: 'num', text: pw }),
          el('td', { class: 'num', text: r.sq.toString() }),
          el('td', { text: r.bit ? '1 → use it' : '0' }),
          el('td', { text: r.note || '' })]));
      });
      table.appendChild(tb);
      tableWrap.appendChild(table);

      if (!shown) {
        out.textContent = 'Each row squares the row above. Rows whose bit is 1 are multiplied into the answer. Press Step.';
      } else if (!done) {
        const r = P.rows[shown - 1];
        out.textContent = (r.i === 0 ? 'Row 1 is g itself, reduced mod n.' : 'Squared the previous row: ' + P.rows[shown - 2].sq + '² mod ' + N + ' = ' + r.sq + '.') + (r.bit ? ' Its bit is 1, so it goes into the product.' : ' Its bit is 0, so skip it.');
      } else {
        const naive = E - 1n;
        const used = P.squarings + P.mults;
        out.appendChild(el('div', { text: B + (E.toString().length <= 8 ? sup(E) : '^' + E) + ' mod ' + N + ' = ' + P.result }));
        out.appendChild(el('span', { class: 'status', text: 'Multiplications used: ' + P.squarings + ' squarings + ' + P.mults + ' to combine = ' + used + '. Multiplying by g one at a time would take ' + sci(naive) + '.' }));
      }
    }

    stepBtn.addEventListener('click', function () { if (P && shown < P.rows.length) shown++; draw(); });
    allBtn.addEventListener('click', function () { if (P) shown = P.rows.length; draw(); });
    resetBtn.addEventListener('click', function () { load(); draw(); });
    [bIn, eIn, nIn].forEach(function (i) { i.addEventListener('change', function () { load(); draw(); }); });
    load(); draw();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { plan: plan };
  else document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.sqmul').forEach(mount);
  });
})();

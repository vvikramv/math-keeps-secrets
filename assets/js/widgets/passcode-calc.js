/*
 * Passcode search-space calculator.
 * Mount: <div class="passcode-calc"></div>
 * Possibilities = s^L for an alphabet of s symbols and length L; the worst-case time to try them
 * all is s^L / rate.
 */
(function () {
  'use strict';
  const SETS = [
    { s: 10, label: 'Digits only (10 symbols)' },
    { s: 26, label: 'Lowercase letters (26)' },
    { s: 62, label: 'Upper + lowercase + digits (62)' },
    { s: 94, label: 'Letters, digits and symbols (94)' },
  ];
  const RATES = [
    { r: 10, label: 'Guessing on the phone itself, which forces each guess to be slow (about 10 per second)' },
    { r: 1e4, label: 'Offline, against a deliberately slow password hash (about 10,000 per second)' },
    { r: 1e10, label: 'Offline, against a fast hash on graphics cards (about 10 billion per second)' },
  ];
  const UNIVERSE_YEARS = 1.38e10;

  const SUP = '\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079';
  function sup(n) { return String(n).split('').map(function (d) { return SUP[+d]; }).join(''); }

  function sci(x) {
    if (x < 1e10) return Math.round(x).toLocaleString();
    const e = Math.floor(Math.log10(x));
    const m = x / Math.pow(10, e);
    return m.toFixed(2) + ' \u00d7 10' + sup(e);
  }

  function duration(sec) {
    const units = [['year', 31557600], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]];
    if (sec < 1) return 'less than a second';
    for (const u of units) {
      if (sec >= u[1]) {
        const v = sec / u[1];
        if (u[0] === 'year' && v >= 1e6) {
          let s = sci(v) + ' years';
          if (v > UNIVERSE_YEARS) s += ' (' + sci(v / UNIVERSE_YEARS) + ' times the age of the universe)';
          return s;
        }
        const r = v >= 10 ? Math.round(v).toLocaleString() : v.toFixed(1);
        return r + ' ' + u[0] + (r === '1.0' ? '' : 's');
      }
    }
  }

  function mount(host) {
    const el = window.Course.el;
    const setSel = el('select', { 'aria-label': 'Symbols allowed' });
    SETS.forEach(function (o, i) { setSel.appendChild(el('option', { value: String(i), text: o.label })); });
    const len = el('input', { type: 'number', min: '1', max: '24', value: '6', 'aria-label': 'Length' });
    const rateSel = el('select', { 'aria-label': 'Attacker' });
    RATES.forEach(function (o, i) { rateSel.appendChild(el('option', { value: String(i), text: o.label })); });
    rateSel.style.maxWidth = '100%';

    host.appendChild(el('div', { class: 'widget-controls' }, [
      el('label', null, ['Symbols allowed', setSel]),
      el('label', null, ['Length L', len]),
    ]));
    host.appendChild(el('div', { class: 'widget-controls' }, [el('label', { style: 'flex:1 1 100%' }, ['Who is guessing, and how fast', rateSel])]));
    const out = el('div', { class: 'widget-readout', 'aria-live': 'polite' });
    host.appendChild(out);

    function draw() {
      const s = SETS[parseInt(setSel.value, 10)].s;
      let L = parseInt(len.value, 10);
      if (!(L >= 1)) L = 1;
      if (L > 24) L = 24;
      const rate = RATES[parseInt(rateSel.value, 10)].r;
      const n = Math.pow(s, L);
      out.innerHTML = '';
      out.appendChild(el('div', { text: 'Possibilities: ' + s + sup(L) + ' = ' + sci(n) }));
      out.appendChild(el('div', { text: 'Time to try them all: ' + duration(n / rate) }));
      out.appendChild(el('span', { class: 'status', text: 'On average the right one turns up halfway through: ' + duration(n / rate / 2) + '.' }));
    }
    [setSel, len, rateSel].forEach(function (c) { c.addEventListener('input', draw); c.addEventListener('change', draw); });
    draw();
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.passcode-calc').forEach(mount);
  });
})();

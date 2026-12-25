/*
 * W5: Brute-force time calculator.
 * Mount: <div class="brute-force" data-bits="56"></div>
 * Time to try all 2^bits keys at a chosen rate, drawn on a logarithmic time
 * axis next to familiar spans of time (a day, a lifetime, the age of the universe).
 */
(function () {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';
  const YEAR = 31557600;
  const UNIVERSE_YEARS = 1.38e10;
  const RATES = [
    { lg: 9, label: 'One fast computer: 10⁹ keys per second' },
    { lg: 15, label: 'A data centre of a million such computers: 10¹⁵ per second' },
    { lg: 21, label: 'Roughly all the Bitcoin mining hardware on Earth: 10²¹ per second' },
  ];
  const MARKS = [
    { lg: Math.log10(86400), label: 'a day' },
    { lg: Math.log10(YEAR), label: 'a year' },
    { lg: Math.log10(80 * YEAR), label: 'a lifetime' },
    { lg: Math.log10(UNIVERSE_YEARS * YEAR), label: 'age of the universe' },
  ];
  const PRESETS = [[40, ''], [56, 'old DES'], [64, ''], [80, ''], [128, 'AES-128'], [256, 'AES-256']];
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  function sup(n) { return String(n).split('').map(function (d) { return d === '-' ? '⁻' : SUP[+d]; }).join(''); }

  // Numbers given by their base-10 logarithm, so 2^256 never overflows.
  function sciLg(lg, always) {
    if (lg < 10 && !always) return Math.round(Math.pow(10, lg)).toLocaleString();
    const e = Math.floor(lg), m = Math.pow(10, lg - e);
    return m.toFixed(1) + ' × 10' + sup(e);
  }
  function durationLg(lg) {
    if (lg < 0) return 'less than a second';
    const units = [['year', YEAR], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]];
    for (const u of units) {
      const v = lg - Math.log10(u[1]);
      if (v >= 0) {
        if (u[0] === 'year' && v >= 6) {
          let s = sciLg(v, true) + ' years';
          const ages = v - Math.log10(UNIVERSE_YEARS);
          if (ages >= 0) s += ', which is ' + sciLg(ages) + ' times the age of the universe';
          return s;
        }
        const x = Math.pow(10, v);
        const r = x >= 10 ? Math.round(x).toLocaleString() : x.toFixed(1);
        return r + ' ' + u[0] + (r === '1.0' ? '' : 's');
      }
    }
  }

  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }

  function mount(host) {
    const el = window.Course.el;
    const bits = el('input', { type: 'range', min: '20', max: '256', step: '1', value: host.dataset.bits || '56', 'aria-label': 'Key length in bits' });
    const bitsVal = el('strong', { text: '' });
    const rateSel = el('select', { 'aria-label': 'Attacker speed' });
    RATES.forEach(function (r, i) { rateSel.appendChild(el('option', { value: String(i), text: r.label })); });
    const presets = el('div', { class: 'buttons preset-row' });
    PRESETS.forEach(function (p) {
      const b = el('button', { type: 'button', class: 'secondary', text: p[0] + (p[1] ? ' (' + p[1] + ')' : '') });
      b.addEventListener('click', function () { bits.value = String(p[0]); draw(); });
      presets.appendChild(b);
    });
    host.appendChild(el('div', { class: 'widget-controls' }, [
      el('label', { style: 'flex:1 1 260px' }, [el('span', null, ['Key length: ', bitsVal, ' bits']), bits]),
      el('label', { style: 'flex:1 1 100%' }, ['Attacker', rateSel]),
    ]));
    host.appendChild(presets);

    const W = 640, H = 150, L = 12, R = 12, AX = 96, MAXLG = 70;
    const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', class: 'brute-axis' });
    host.appendChild(el('div', { class: 'brute-axis-wrap' }, [svg]));
    const out = el('div', { class: 'widget-readout', 'aria-live': 'polite' });
    host.appendChild(out);
    const X = function (lg) { return L + (W - L - R) * Math.max(0, Math.min(lg, MAXLG)) / MAXLG; };

    function draw() {
      const b = parseInt(bits.value, 10);
      const rate = RATES[parseInt(rateSel.value, 10)].lg;
      bitsVal.textContent = String(b);
      const keysLg = b * Math.log10(2);
      const allLg = keysLg - rate;
      const halfLg = allLg - Math.log10(2);

      svg.innerHTML = '';
      svg.setAttribute('aria-label', 'Time to try every key: ' + durationLg(allLg));
      svg.appendChild(svgEl('line', { x1: L, y1: AX, x2: W - R, y2: AX, stroke: 'var(--text-muted)' }));
      for (let t = 0; t <= MAXLG; t += 10) {
        svg.appendChild(svgEl('line', { x1: X(t), y1: AX, x2: X(t), y2: AX + 5, stroke: 'var(--text-muted)' }));
        svg.appendChild(svgEl('text', { x: X(t), y: AX + 18, 'text-anchor': t === 0 ? 'start' : t === MAXLG ? 'end' : 'middle', 'font-size': '11', class: 'muted' }, t === 0 ? '1 s' : '10' + sup(t) + ' s'));
      }
      svg.appendChild(svgEl('text', { x: L, y: H - 8, 'font-size': '11', class: 'muted' }, 'seconds, on a logarithmic scale: each tick is 10 billion times the one before'));
      MARKS.forEach(function (m, i) {
        const y = 30 + (i % 3) * 13;
        svg.appendChild(svgEl('line', { x1: X(m.lg), y1: y + 3, x2: X(m.lg), y2: AX, stroke: 'var(--text-muted)', 'stroke-dasharray': '2 3' }));
        svg.appendChild(svgEl('text', { x: X(m.lg), y: y, 'text-anchor': 'middle', 'font-size': '10', class: 'muted' }, m.label));
      });
      const over = allLg > MAXLG;
      svg.appendChild(svgEl('rect', { x: L, y: AX - 30, width: Math.max(2, X(allLg) - L), height: 16, rx: 3, fill: 'var(--accent)', 'fill-opacity': '0.85' }));
      svg.appendChild(svgEl('text', { x: L, y: 14, 'font-size': '12', 'font-weight': '600' }, 'Time to try every one of the 2' + sup(b) + ' keys' + (over ? ' (off the end of this scale)' : '')));

      out.innerHTML = '';
      out.appendChild(el('div', { text: 'Keys: 2' + sup(b) + ' ≈ ' + sciLg(keysLg) }));
      out.appendChild(el('div', { text: 'Time to try them all: ' + durationLg(allLg) }));
      out.appendChild(el('span', { class: 'status', text: 'Each extra bit doubles the work. On average the key turns up halfway: ' + durationLg(halfLg) + '.' }));
    }
    bits.addEventListener('input', draw);
    rateSel.addEventListener('change', draw);
    draw();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { durationLg: durationLg, sciLg: sciLg };
  else document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.brute-force').forEach(mount);
  });
})();

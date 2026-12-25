/*
 * Figure: "Smooth vs. scrambled". Compares y = g^x over the reals with y = g^x mod p.
 * Mount: <div class="smooth-vs-scrambled"></div> inside a figure.widget.
 */
(function () {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';
  const W = 300, H = 245, PAD = { l: 44, r: 12, t: 30, b: 36 };
  const OPTIONS = [
    { g: 3, p: 17 },
    { g: 5, p: 23 },
    { g: 2, p: 101 },
  ];

  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }

  function axes(svg, xMax, yMax, xLabel, yLabel, yTicks) {
    const x0 = PAD.l, y0 = H - PAD.b, x1 = W - PAD.r, y1 = PAD.t;
    svg.appendChild(svgEl('line', { x1: x0, y1: y0, x2: x1, y2: y0, stroke: 'var(--text-muted)' }));
    svg.appendChild(svgEl('line', { x1: x0, y1: y0, x2: x0, y2: y1, stroke: 'var(--text-muted)' }));
    svg.appendChild(svgEl('text', { x: (x0 + x1) / 2, y: H - 4, 'text-anchor': 'middle', 'font-size': '12', class: 'muted' }, xLabel));
    svg.appendChild(svgEl('text', { x: 12, y: (y0 + y1) / 2, 'text-anchor': 'middle', 'font-size': '12', class: 'muted', transform: 'rotate(-90 12 ' + (y0 + y1) / 2 + ')' }, yLabel));
    [0, xMax].forEach(function (v) {
      svg.appendChild(svgEl('text', { x: x0 + (x1 - x0) * v / xMax, y: y0 + 15, 'text-anchor': 'middle', 'font-size': '11', class: 'muted' }, String(v)));
    });
    yTicks.forEach(function (v) {
      svg.appendChild(svgEl('text', { x: x0 - 5, y: y0 - (y0 - y1) * v / yMax + 4, 'text-anchor': 'end', 'font-size': '11', class: 'muted' }, v.toLocaleString()));
    });
    return {
      sx: function (x) { return x0 + (x1 - x0) * x / xMax; },
      sy: function (y) { return y0 - (y0 - y1) * y / yMax; },
    };
  }

  function mount(host) {
    const el = window.Course.el;
    const sel = el('select');
    OPTIONS.forEach(function (o, i) { sel.appendChild(el('option', { value: String(i), text: 'g = ' + o.g + ', p = ' + o.p })); });
    host.appendChild(el('div', { class: 'widget-controls' }, [el('label', null, ['Base and modulus', sel])]));
    const left = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img' });
    const right = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img' });
    host.appendChild(el('div', { class: 'widget-row' }, [left, right]));

    function draw() {
      const o = OPTIONS[parseInt(sel.value, 10)];
      const g = o.g, p = o.p;

      // Left: real exponential on [0, 8]
      left.innerHTML = '';
      const xMaxL = 8, yMaxL = Math.pow(g, xMaxL);
      left.setAttribute('aria-label', 'Graph of y = ' + g + ' to the x over the real numbers: a smooth, always-increasing curve.');
      const A = axes(left, xMaxL, yMaxL, 'x', 'y = ' + g + '^x', [0, yMaxL]);
      let d = '';
      for (let i = 0; i <= 160; i++) {
        const x = xMaxL * i / 160;
        d += (i ? 'L' : 'M') + A.sx(x).toFixed(1) + ',' + A.sy(Math.pow(g, x)).toFixed(1);
      }
      left.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--accent)', 'stroke-width': '2.5' }));
      left.appendChild(svgEl('text', { x: PAD.l + 8, y: 16, 'font-size': '12', 'font-weight': '600' }, 'Ordinary arithmetic'));

      // Right: g^x mod p for x = 0 .. p-2
      right.innerHTML = '';
      const xMaxR = p - 2, yMaxR = p - 1;
      right.setAttribute('aria-label', 'Plot of ' + g + ' to the x mod ' + p + ' for x from 0 to ' + xMaxR + ': the points jump around with no visible pattern.');
      const B = axes(right, xMaxR, yMaxR, 'x', 'y = ' + g + '^x mod ' + p, [0, yMaxR]);
      let pts = '';
      for (let x = 0; x <= xMaxR; x++) {
        const y = window.NT.modPow(g, x, p);
        pts += (x ? 'L' : 'M') + B.sx(x).toFixed(1) + ',' + B.sy(y).toFixed(1);
      }
      right.appendChild(svgEl('path', { d: pts, fill: 'none', stroke: 'var(--text-muted)', 'stroke-width': '0.8', 'stroke-opacity': '0.5' }));
      for (let x = 0; x <= xMaxR; x++) {
        const y = window.NT.modPow(g, x, p);
        const c = svgEl('circle', { cx: B.sx(x), cy: B.sy(y), r: p > 50 ? 2.2 : 3.5, fill: 'var(--accent)' });
        c.appendChild(svgEl('title', null, g + '^' + x + ' mod ' + p + ' = ' + y));
        right.appendChild(c);
      }
      right.appendChild(svgEl('text', { x: PAD.l + 8, y: 16, 'font-size': '12', 'font-weight': '600' }, 'Clock arithmetic'));
    }

    sel.addEventListener('change', draw);
    draw();
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.smooth-vs-scrambled').forEach(mount);
  });
})();

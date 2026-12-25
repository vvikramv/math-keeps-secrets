/*
 * Hash comparer: SHA-256 of two inputs side by side, with differing hex digits
 * highlighted and the number of differing bits counted.
 * Mount: <div class="hash-compare" data-a="..." data-b="..."></div>
 */
(function () {
  'use strict';

  function bitsDiffer(h1, h2) {
    let n = 0;
    for (let i = 0; i < h1.length; i++) {
      let x = parseInt(h1[i], 16) ^ parseInt(h2[i], 16);
      while (x) { n += x & 1; x >>= 1; }
    }
    return n;
  }

  function mount(host) {
    const el = window.Course.el;
    const inA = el('input', { type: 'text', value: host.dataset.a || '', 'aria-label': 'Message A', spellcheck: 'false' });
    const inB = el('input', { type: 'text', value: host.dataset.b || '', 'aria-label': 'Message B', spellcheck: 'false' });
    inA.style.width = inB.style.width = '100%';
    const outA = el('div', { class: 'hash-out' });
    const outB = el('div', { class: 'hash-out' });
    const summary = el('div', { class: 'widget-readout', 'aria-live': 'polite' });

    host.appendChild(el('label', { class: 'hash-label' }, ['Message A', inA]));
    host.appendChild(outA);
    host.appendChild(el('label', { class: 'hash-label' }, ['Message B', inB]));
    host.appendChild(outB);
    host.appendChild(summary);

    function render(target, hex, other) {
      target.innerHTML = '';
      target.appendChild(el('span', { class: 'status', text: 'SHA-256 (64 hex digits = 256 bits)' }));
      const line = el('div', { class: 'hash-hex' });
      for (let i = 0; i < hex.length; i++) {
        line.appendChild(el('span', { class: hex[i] !== other[i] ? 'diff' : '', text: hex[i] }));
      }
      target.appendChild(line);
    }

    function draw() {
      const ha = window.sha256(inA.value), hb = window.sha256(inB.value);
      render(outA, ha, hb);
      render(outB, hb, ha);
      const bits = bitsDiffer(ha, hb);
      let hexDiff = 0;
      for (let i = 0; i < 64; i++) if (ha[i] !== hb[i]) hexDiff++;
      summary.innerHTML = '';
      if (inA.value === inB.value) {
        summary.appendChild(document.createTextNode('The messages are identical, so the hashes are identical.'));
      } else {
        summary.appendChild(document.createTextNode(bits + ' of 256 bits differ (' + hexDiff + ' of 64 hex digits).'));
        summary.appendChild(el('span', { class: 'status', text: 'For unrelated outputs you would expect about 128 bits, or half, to differ.' }));
      }
    }
    inA.addEventListener('input', draw);
    inB.addEventListener('input', draw);
    draw();
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.hash-compare').forEach(mount);
  });
})();

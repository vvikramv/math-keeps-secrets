/*
 * Caesar shift explorer.
 * Mount: <div class="caesar" data-cipher="XPPE XP ..."></div>
 * The reader moves a slider to try every shift k; the page shows D(y) = (y - k) mod 26.
 */
(function () {
  'use strict';
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  function shift(text, k) {
    return text.replace(/[A-Z]/g, function (c) { return A[(A.indexOf(c) - k + 26) % 26]; });
  }

  function mount(host) {
    const el = window.Course.el;
    const cipher = host.dataset.cipher;
    const slider = el('input', { type: 'range', min: '0', max: '25', value: '0', 'aria-label': 'Shift k' });
    const kOut = el('output', { text: '0' });
    host.appendChild(el('div', { class: 'widget-controls' }, [
      el('label', null, ['Try shift k = ', kOut, slider]),
    ]));
    const ct = el('div', { class: 'widget-readout' });
    ct.appendChild(el('span', { class: 'status', text: 'Ciphertext' }));
    ct.appendChild(el('div', { text: cipher }));
    const pt = el('div', { class: 'widget-readout', 'aria-live': 'polite' });
    const mapRow = el('div', { class: 'widget-readout' });
    host.appendChild(ct);
    host.appendChild(pt);
    host.appendChild(mapRow);

    function draw() {
      const k = parseInt(slider.value, 10);
      kOut.textContent = String(k);
      pt.innerHTML = '';
      pt.appendChild(el('span', { class: 'status', text: 'Decrypted with k = ' + k + ':  each letter y becomes (y − ' + k + ') mod 26' }));
      pt.appendChild(el('div', { text: shift(cipher, k) }));
      mapRow.innerHTML = '';
      mapRow.appendChild(el('span', { class: 'status', text: 'Ciphertext letter → plaintext letter' }));
      mapRow.appendChild(el('div', { text: A.split('').map(function (c) { return c + '→' + shift(c, k); }).join('  ') }));
    }
    slider.addEventListener('input', draw);
    draw();
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.caesar').forEach(mount);
  });
})();

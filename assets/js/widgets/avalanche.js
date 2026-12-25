/*
 * W10: AES avalanche and diffusion.
 * Mount: <div class="avalanche"></div>   (needs assets/js/lib/aes.js)
 * Encrypts a 16-character message under a 16-character key, then again with one bit
 * flipped (in the message or the key). Shows both ciphertexts, the number of output bits
 * that changed, and a 4x4 grid per round marking which state bytes differ.
 */
(function () {
  'use strict';

  function bytes16(text) {
    const b = new TextEncoder().encode(text);
    const out = new Uint8Array(16).fill(0x20);
    out.set(b.slice(0, 16));
    return out;
  }
  function popcount(x) { let c = 0; while (x) { c += x & 1; x >>= 1; } return c; }

  function mount(host) {
    const el = window.Course.el, A = window.AES;
    const mIn = el('input', { type: 'text', value: 'Meet me at noon.', maxlength: '16', size: '18', 'aria-label': 'Message (16 characters)' });
    const kIn = el('input', { type: 'text', value: 'correct horse 42', maxlength: '16', size: '18', 'aria-label': 'Key (16 characters)' });
    const flipM = el('button', { type: 'button', text: 'Flip one bit of the message' });
    const flipK = el('button', { type: 'button', class: 'secondary', text: 'Flip one bit of the key' });
    const reset = el('button', { type: 'button', class: 'secondary', text: 'Undo flip' });
    host.appendChild(el('div', { class: 'widget-controls' }, [
      el('label', null, ['Message (16 characters)', mIn]), el('label', null, ['Key (16 characters)', kIn]),
      el('div', { class: 'buttons', style: 'flex-wrap:wrap' }, [flipM, flipK, reset]),
    ]));
    const out = el('div', { class: 'widget-readout', 'aria-live': 'polite' });
    host.appendChild(out);
    const grids = el('div', { class: 'aes-rounds', 'aria-label': 'Bytes that differ after each round' });
    host.appendChild(grids);

    let flip = null; // {where: 'm'|'k', bit}

    function hexSpans(a, b) {
      const span = el('span', { class: 'hash-hex' });
      const ha = A.hex(a), hb = A.hex(b);
      for (let i = 0; i < ha.length; i++) span.appendChild(el('span', { class: ha[i] !== hb[i] ? 'diff' : '', text: ha[i] }));
      return span;
    }

    function draw() {
      const m = bytes16(mIn.value), k = bytes16(kIn.value);
      const m2 = m.slice(), k2 = k.slice();
      if (flip) (flip.where === 'm' ? m2 : k2)[flip.bit >> 3] ^= 0x80 >> (flip.bit & 7);
      const r1 = A.encrypt(m, k), r2 = A.encrypt(m2, k2);
      let bits = 0; for (let i = 0; i < 16; i++) bits += popcount(r1.out[i] ^ r2.out[i]);
      out.innerHTML = '';
      out.appendChild(el('div', null, ['Ciphertext: ', el('span', { class: 'hash-hex', text: A.hex(r1.out) })]));
      if (!flip) {
        out.appendChild(el('span', { class: 'status', text: 'Press a flip button to change a single bit and encrypt again.' }));
      } else {
        const what = flip.where === 'm' ? 'message' : 'key';
        out.appendChild(el('div', null, ['After flip: ', hexSpans(r1.out, r2.out)]));
        out.appendChild(el('span', { class: 'status', text: 'Flipped bit ' + (flip.bit + 1) + ' of 128 in the ' + what + '. ' + bits + ' of the 128 ciphertext bits changed (' + Math.round(bits / 1.28) + '%). Changed hex digits are highlighted.' }));
      }
      grids.innerHTML = '';
      r1.rounds.forEach(function (s, r) {
        const t = r2.rounds[r];
        let n = 0;
        const g = el('div', { class: 'aes-grid' });
        for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
          const i = col * 4 + row, d = s[i] !== t[i];
          if (d) n++;
          g.appendChild(el('span', { class: d ? 'on' : '' }));
        }
        grids.appendChild(el('div', { class: 'aes-round' }, [g, el('span', { class: 'aes-label', text: (r === 0 ? 'Start' : 'Round ' + r) + ': ' + n + '/16' })]));
      });
    }

    function doFlip(where) { flip = { where: where, bit: Math.floor(Math.random() * 128) }; draw(); }
    flipM.addEventListener('click', function () { doFlip('m'); });
    flipK.addEventListener('click', function () { doFlip('k'); });
    reset.addEventListener('click', function () { flip = null; draw(); });
    [mIn, kIn].forEach(function (i) { i.addEventListener('input', function () { flip = null; draw(); }); });
    draw();
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.avalanche').forEach(mount);
  });
})();

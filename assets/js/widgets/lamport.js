/*
 * Lamport one-time signature on 8 bits of a hash (toy size), using SHA-256.
 * Mount: <div class="lamport"></div>   (needs lib/sha256.js)
 * Private key: 8 pairs of random secrets. Public key: the SHA-256 hash of each secret.
 * To sign, take the first 8 bits of SHA-256(message) and reveal, for each bit, the secret
 * from the matching column. Anyone verifies by hashing the revealed secrets.
 * Signing a second message reveals more secrets, and an attacker can then forge.
 */
(function () {
  'use strict';
  const BITS = 8;
  function hex(n) { const a = new Uint8Array(n); if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(a); else a.forEach(function (_, i) { a[i] = Math.floor(Math.random() * 256); }); return Array.prototype.map.call(a, function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }
  function bitsOf(msg, H) { const b = parseInt(H(msg).slice(0, 2), 16); return Array.from({ length: BITS }, function (_, i) { return (b >> (BITS - 1 - i)) & 1; }); }

  function mount(host) {
    const el = window.Course.el, H = window.sha256;
    const msgIn = el('input', { type: 'text', value: 'Release version 2.0', size: '28', 'aria-label': 'Message to sign' });
    const signBtn = el('button', { type: 'button', text: 'Sign' });
    const resetBtn = el('button', { type: 'button', class: 'secondary', text: 'New key pair' });
    const forgeBtn = el('button', { type: 'button', class: 'secondary', text: 'Attacker: forge a signature' });
    host.appendChild(el('div', { class: 'widget-controls' }, [el('label', null, ['Message', msgIn]), el('div', { class: 'buttons', style: 'flex-wrap:wrap' }, [signBtn, forgeBtn, resetBtn])]));
    const grid = el('div', { class: 'lp-grid' });
    host.appendChild(el('div', { class: 'step-table-wrap' }, [grid]));
    const out = el('div', { class: 'widget-readout prose', 'aria-live': 'polite' });
    host.appendChild(out);

    let sk, pk, revealed, signed;
    function reset() {
      sk = Array.from({ length: BITS }, function () { return [hex(16), hex(16)]; });
      pk = sk.map(function (p) { return [H(p[0]), H(p[1])]; });
      revealed = sk.map(function () { return [false, false]; });
      signed = [];
      draw('A fresh key: 16 random secrets (kept private) and their 16 hashes (the public key). Sign a message.');
    }
    function draw(msg, extra) {
      grid.innerHTML = '';
      const t = el('table', { class: 'step-table lp-table' });
      t.appendChild(el('thead', null, [el('tr', null, [el('th', { text: 'Bit' }), el('th', { text: 'Secret for 0 → its hash' }), el('th', { text: 'Secret for 1 → its hash' })])]));
      const tb = el('tbody');
      for (let i = 0; i < BITS; i++) {
        const cell = function (v) {
          const r = revealed[i][v];
          return el('td', { class: r ? 'lp-rev' : '' }, [el('span', { class: 'lp-sec', text: r ? sk[i][v].slice(0, 8) + '…' : '••••••••' }), ' → ', el('span', { class: 'lp-pk', text: pk[i][v].slice(0, 8) + '…' })]);
        };
        tb.appendChild(el('tr', { class: revealed[i][0] && revealed[i][1] ? 'lp-both' : '' }, [el('td', { text: String(i + 1) }), cell(0), cell(1)]));
      }
      t.appendChild(tb); grid.appendChild(t);
      out.innerHTML = '';
      out.appendChild(el('div', { text: msg }));
      if (extra) out.appendChild(el('span', { class: 'status', text: extra }));
    }
    signBtn.addEventListener('click', function () {
      const m = msgIn.value, b = bitsOf(m, H);
      b.forEach(function (bit, i) { revealed[i][bit] = true; });
      const ok = b.every(function (bit, i) { return H(sk[i][bit]) === pk[i][bit]; });
      signed.push(m);
      const both = revealed.filter(function (r) { return r[0] && r[1]; }).length;
      draw('Signed "' + m + '": its hash begins with the bits ' + b.join('') + ', so the signature is the 8 highlighted secrets. Verifying: hashing each one gives the public value in its row' + (ok ? ': valid.' : '.'),
        signed.length === 1 ? 'Each secret can be checked against the public key, but nobody could have produced it without the private key: SHA-256 can\'t be run backwards.'
          : 'You have now signed ' + signed.length + ' messages with one key. In ' + both + ' of the 8 rows both secrets are public (shaded). Try the attacker\'s button.');
    });
    forgeBtn.addEventListener('click', function () {
      for (let x = 1; x <= 5000; x++) {
        const cand = 'Pay $' + x + ' to the attacker';
        if (signed.indexOf(cand) >= 0) continue;
        const b = bitsOf(cand, H);
        if (b.every(function (bit, i) { return revealed[i][bit]; })) {
          const both = revealed.filter(function (r) { return r[0] && r[1]; }).length;
          draw('Forged: "' + cand + '" (hash bits ' + b.join('') + ') can be signed using only secrets that are already public. It took the attacker ' + x + ' tries.',
            'In this toy only 8 hash bits are signed, so even luck works quickly. In a real 256-bit Lamport key, each row with only one public secret halves the attacker\'s chances: after one signature a forgery needs about 2²⁵⁶ tries, after two about 2¹²⁸, after three about 2⁶⁴, after four about 2³². Here ' + both + ' of 8 rows are fully exposed. That\'s why each key signs only once, and why SLH-DSA uses a tree of many one-time keys.');
          return;
        }
      }
      draw('No forgeable message found in 5,000 tries.', signed.length ? 'The public secrets didn\'t happen to cover any of the 5,000 candidate messages. Sign another message and try again.' : 'Nothing has been signed yet, so no secrets are public.');
    });
    resetBtn.addEventListener('click', reset);
    reset();
  }
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.lamport').forEach(mount);
  });
})();

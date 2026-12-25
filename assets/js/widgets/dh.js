/*
 * W7: Diffie–Hellman key exchange with an eavesdropper.
 * Mount: <div class="dh" data-size="toy|medium|real"></div>
 * Three columns: you, what crosses the Wi-Fi (the eavesdropper's view), the server.
 * The eavesdropper can try every exponent: instant for the toy prime, a long wait
 * for the 31-bit prime, and hopeless for the real 2048-bit prime (RFC 3526 group 14).
 * BigInt throughout.
 */
(function () {
  'use strict';

  // RFC 3526, group 14: p = 2^2048 - 2^1984 - 1 + 2^64 * (floor(2^1918 pi) + 124476), g = 2.
  const P2048 = BigInt('0x' +
    'FFFFFFFFFFFFFFFFC90FDAA22168C234C4C6628B80DC1CD129024E088A67CC74020BBEA63B139B22514A08798E3404DD' +
    'EF9519B3CD3A431B302B0A6DF25F14374FE1356D6D51C245E485B576625E7EC6F44C42E9A637ED6B0BFF5CB6F406B7ED' +
    'EE386BFB5A899FA5AE9F24117C4B1FE649286651ECE45B3DC2007CB8A163BF0598DA48361C55D39A69163FA8FD24CF5F' +
    '83655D23DCA3AD961C62F356208552BB9ED529077096966D670C354E4ABC9804F1746C08CA18217C32905E462E36CE3B' +
    'E39E772C180E86039B2783A2EC07A28FB5C55DF06F4C52C9DE2BCBF6955817183995497CEA956AE515D2261898FA0510' +
    '15728E5A8AACAA68FFFFFFFFFFFFFFFF');

  const SIZES = {
    toy: { p: 23n, g: 5n, label: 'Toy: p = 23, g = 5' },
    medium: { p: 2147483647n, g: 7n, label: 'Medium: p = 2,147,483,647 (a 31-bit prime), g = 7' },
    real: { p: P2048, g: 2n, label: 'Real size: the 2048-bit prime used on the internet, g = 2' },
  };

  function modPow(b, e, n) {
    let r = 1n; b %= n;
    while (e > 0n) { if (e & 1n) r = r * b % n; b = b * b % n; e >>= 1n; }
    return r;
  }
  function bitLen(x) { return x.toString(2).length; }
  // Uniform-ish random BigInt in [lo, hi].
  function randBetween(lo, hi) {
    const span = hi - lo + 1n, bytes = Math.ceil(bitLen(span) / 8) + 8;
    const a = new Uint8Array(bytes);
    (window.crypto || {}).getRandomValues ? window.crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.floor(Math.random() * 256); });
    let x = 0n; a.forEach(function (v) { x = (x << 8n) | BigInt(v); });
    return lo + x % span;
  }
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  function sup(n) { return String(n).split('').map(function (c) { return SUP[+c]; }).join(''); }
  function group(s) { return s.replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function show(x) {
    const s = x.toString();
    if (s.length <= 24) return group(s);
    return s.slice(0, 10) + '…' + s.slice(-10) + ' (' + s.length + ' digits)';
  }

  function mount(host) {
    const el = window.Course.el;
    const sizeSel = el('select', { 'aria-label': 'Size of the prime' });
    Object.keys(SIZES).forEach(function (k) { sizeSel.appendChild(el('option', { value: k, text: SIZES[k].label })); });
    sizeSel.value = SIZES[host.dataset.size] ? host.dataset.size : 'toy';
    const aIn = el('input', { type: 'text', inputmode: 'numeric', size: '6', 'aria-label': 'Your secret a' });
    const bIn = el('input', { type: 'text', inputmode: 'numeric', size: '6', 'aria-label': 'The server\'s secret b' });
    const newBtn = el('button', { type: 'button', class: 'secondary', text: 'New random secrets' });
    const secretRow = el('div', { class: 'dh-secrets' }, [el('label', null, ['Your secret a', aIn]), el('label', null, ['Server\'s secret b', bIn])]);
    host.appendChild(el('div', { class: 'widget-controls' }, [el('label', { style: 'flex:1 1 100%' }, ['Prime', sizeSel]), secretRow, el('div', { class: 'buttons' }, [newBtn])]));

    const cols = el('div', { class: 'dh-cols' });
    host.appendChild(cols);
    const attack = el('div', { class: 'widget-readout prose dh-attack', 'aria-live': 'polite' });
    host.appendChild(attack);

    let P, G, a, b, running = null;

    function setSize() {
      const s = SIZES[sizeSel.value];
      P = s.p; G = s.g;
      const toy = sizeSel.value === 'toy';
      secretRow.style.display = toy ? '' : 'none';
      if (toy) { a = 6n; b = 15n; aIn.value = '6'; bIn.value = '15'; }
      else newSecrets();
    }
    function newSecrets() {
      a = randBetween(2n, P - 2n); b = randBetween(2n, P - 2n);
      aIn.value = a.toString(); bIn.value = b.toString();
    }
    function readToy() {
      const pa = /^\d{1,6}$/.test(aIn.value.trim()) ? BigInt(aIn.value.trim()) : null;
      const pb = /^\d{1,6}$/.test(bIn.value.trim()) ? BigInt(bIn.value.trim()) : null;
      if (pa === null || pb === null || pa < 1n || pb < 1n || pa > P - 2n || pb > P - 2n) return false;
      a = pa; b = pb; return true;
    }

    function cell(label, value, cls) {
      return el('div', { class: 'dh-item ' + (cls || '') }, [el('span', { class: 'dh-label', text: label }), el('span', { class: 'dh-val', text: value })]);
    }

    function draw() {
      stop();
      cols.innerHTML = '';
      attack.innerHTML = '';
      if (sizeSel.value === 'toy' && !readToy()) { attack.textContent = 'Secrets must be whole numbers from 1 to ' + (P - 2n) + '.'; return; }
      const A = modPow(G, a, P), B = modPow(G, b, P);
      const sYou = modPow(B, a, P), sSrv = modPow(A, b, P);
      const gp = 'g = ' + G + ', p = ' + show(P);
      cols.appendChild(el('div', { class: 'dh-col' }, [el('h4', { text: 'You' }),
        cell('Secret (never sent)', show(a), 'secret'),
        cell('Send A = gᵃ mod p', show(A)),
        cell('Receive B, compute Bᵃ mod p', show(sYou), 'shared')]));
      cols.appendChild(el('div', { class: 'dh-col dh-wire' }, [el('h4', { text: 'Eavesdropper sees' }),
        cell('Public settings', gp),
        cell('A (from you)', show(A)),
        cell('B (from the server)', show(B)),
        cell('Shared secret', 'not sent', 'unknown')]));
      cols.appendChild(el('div', { class: 'dh-col' }, [el('h4', { text: 'Server' }),
        cell('Secret (never sent)', show(b), 'secret'),
        cell('Send B = gᵇ mod p', show(B)),
        cell('Receive A, compute Aᵇ mod p', show(sSrv), 'shared')]));
      const ok = sYou === sSrv;
      attack.appendChild(el('div', { text: ok ? 'Both sides computed the same secret, gᵃᵇ mod p, without sending it.' : 'Mismatch (this should never happen).' }));

      const tryBtn = el('button', { type: 'button', class: 'secondary', text: 'Eavesdropper: try every exponent' });
      const status = el('span', { class: 'status' });
      attack.appendChild(el('div', { class: 'buttons', style: 'margin-top:0.5rem' }, [tryBtn]));
      attack.appendChild(status);
      if (sizeSel.value === 'real') {
        tryBtn.disabled = true;
        status.textContent = 'The prime has 617 digits, so there are more than 10⁶¹⁶ possible exponents. Even the best known method (a cousin of the number field sieve from Lesson 2.6) needs around 2¹¹² steps for a prime this size: far beyond every computer on Earth.';
        return;
      }
      tryBtn.addEventListener('click', function () { bruteForce(A, status, tryBtn); });
    }

    function stop() { if (running) { clearTimeout(running); running = null; } }

    function bruteForce(A, status, btn) {
      if (running) { stop(); btn.textContent = 'Eavesdropper: keep trying'; status.textContent += ' Paused.'; return; }
      btn.textContent = 'Stop';
      let k = 1n, x = G % P;
      const total = P - 1n;
      const t0 = performance.now();
      if (btn.dataset.k) { k = BigInt(btn.dataset.k); x = modPow(G, k, P); }
      const k0 = k;
      function chunk() {
        const end = performance.now() + 40;
        let n = 0;
        while (performance.now() < end) {
          for (let j = 0; j < 2000; j++) {
            if (x === A) {
              running = null; btn.disabled = true; btn.textContent = 'Found';
              status.textContent = 'Found it after ' + group(k.toString()) + ' tries: g' + sup(k) + ' mod p = A, so your secret is a = ' + k + '. With a, the eavesdropper computes Bᵃ and has the key. A small prime gives no protection.';
              return;
            }
            x = x * G % P; k++; n++;
          }
        }
        btn.dataset.k = k.toString();
        const rate = Number(k - k0) / ((performance.now() - t0) / 1000 || 1);
        const left = Number(total - k) / rate;
        status.textContent = 'Tried ' + group(k.toString()) + ' of ' + group(total.toString()) + ' exponents (' + Math.round(rate).toLocaleString() + ' per second). Worst case about ' + (left > 120 ? Math.round(left / 60) + ' more minutes' : Math.round(left) + ' more seconds') + ' here.';
        running = setTimeout(chunk, 0);
      }
      chunk();
    }

    sizeSel.addEventListener('change', function () { setSize(); draw(); });
    newBtn.addEventListener('click', function () {
      if (sizeSel.value === 'toy') { a = randBetween(2n, P - 2n); b = randBetween(2n, P - 2n); aIn.value = a.toString(); bIn.value = b.toString(); }
      else newSecrets();
      draw();
    });
    [aIn, bIn].forEach(function (i) { i.addEventListener('change', draw); });
    setSize(); draw();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { P2048: P2048, modPow: modPow };
  else document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.dh').forEach(mount);
  });
})();

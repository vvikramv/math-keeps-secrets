/*
 * W9: Toy RSA workbench.
 * Mount: <div class="rsa" data-p="61" data-q="53" data-e="17"></div>
 * Key generation (n, φ(n), d by extended Euclid), encryption/decryption, signing/verifying,
 * and the attacker's route: factor n by trial division, rebuild d, decrypt.
 * BigInt throughout. Exports helpers to Node for tests.
 */
(function () {
  'use strict';

  function modPow(b, e, n) { let r = 1n; b %= n; while (e > 0n) { if (e & 1n) r = r * b % n; b = b * b % n; e >>= 1n; } return r; }
  function gcd(a, b) { while (b) { [a, b] = [b, a % b]; } return a; }
  function inverse(a, n) {
    let r0 = n, r1 = a % n, t0 = 0n, t1 = 1n;
    while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [t0, t1] = [t1, t0 - q * t1]; }
    return r0 === 1n ? ((t0 % n) + n) % n : null;
  }
  function isPrime(n) {
    if (n < 2n) return false;
    for (const s of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) { if (n === s) return true; if (n % s === 0n) return false; }
    let d = n - 1n, r = 0; while (!(d & 1n)) { d >>= 1n; r++; }
    for (const a of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) {     // deterministic below 3.3e24
      let x = modPow(a, d, n); if (x === 1n || x === n - 1n) continue;
      let ok = false; for (let i = 1; i < r; i++) { x = x * x % n; if (x === n - 1n) { ok = true; break; } }
      if (!ok) return false;
    }
    return true;
  }
  function keygen(p, q, e) {
    const n = p * q, phi = (p - 1n) * (q - 1n);
    const d = gcd(e, phi) === 1n ? inverse(e, phi) : null;
    return { n: n, phi: phi, e: e, d: d };
  }
  // Trial division: returns {factor, tries} or null if beyond the limit.
  function trialFactor(n, limit) {
    if (n % 2n === 0n) return { factor: 2n, tries: 1 };
    let tries = 1;
    for (let f = 3n; f * f <= n; f += 2n) { tries++; if (n % f === 0n) return { factor: f, tries: tries }; if (tries > limit) return null; }
    return { factor: n, tries: tries };
  }

  const group = function (x) { return x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); };

  function mount(host) {
    const el = window.Course.el;
    const inp = function (v, label, size) { return el('input', { type: 'text', inputmode: 'numeric', value: v, size: size || '8', 'aria-label': label }); };
    const pIn = inp(host.dataset.p || '61', 'Prime p'), qIn = inp(host.dataset.q || '53', 'Prime q'), eIn = inp(host.dataset.e || '17', 'Public exponent e', '6');
    const mIn = inp('65', 'Message m', '14');
    const hIn = inp('123', 'Hash value h', '14');
    const presets = el('div', { class: 'buttons preset-row' });
    [['3', '11', '3', 'Tiny: 3 × 11'], ['61', '53', '17', 'Textbook: 61 × 53'], ['1000003', '1000033', '65537', 'Bigger: two 7-digit primes'], ['999999000001', '1000000000039', '65537', 'Bigger still: 12–13 digits']].forEach(function (s) {
      const b = el('button', { type: 'button', class: 'secondary', text: s[3] });
      b.addEventListener('click', function () {
        pIn.value = s[0]; qIn.value = s[1]; eIn.value = s[2];
        if (s[0] === '3') { mIn.value = '4'; hIn.value = '5'; } else if (s[0] === '61') { mIn.value = '65'; hIn.value = '123'; }
        draw();
      });
      presets.appendChild(b);
    });
    host.appendChild(el('div', { class: 'widget-controls' }, [el('label', null, ['Prime p', pIn]), el('label', null, ['Prime q', qIn]), el('label', null, ['Public exponent e', eIn])]));
    host.appendChild(presets);
    const keys = el('div', { class: 'widget-readout rsa-keys' });
    host.appendChild(keys);

    const encOut = el('div', { class: 'widget-readout', 'aria-live': 'polite' });
    host.appendChild(el('div', { class: 'rsa-section' }, [el('h4', { text: 'Encrypt with the public key, decrypt with the private key' }), el('div', { class: 'widget-controls' }, [el('label', null, ['Message m (a number below n)', mIn])]), encOut]));

    const tamper = el('input', { type: 'checkbox', 'aria-label': 'Tamper with the signature' });
    const sigOut = el('div', { class: 'widget-readout', 'aria-live': 'polite' });
    host.appendChild(el('div', { class: 'rsa-section' }, [el('h4', { text: 'Sign with the private key, verify with the public key' }), el('div', { class: 'widget-controls' }, [el('label', null, ['Hash of the message h (a number below n)', hIn]), el('label', { class: 'rsa-check' }, [tamper, ' Attacker changes the signature by 1'])]), sigOut]));

    const atkBtn = el('button', { type: 'button', class: 'secondary', text: 'Eavesdropper: factor n' });
    const atkOut = el('div', { class: 'widget-readout prose', 'aria-live': 'polite' });
    host.appendChild(el('div', { class: 'rsa-section' }, [el('h4', { text: 'The attacker\'s route: factor n' }), el('div', { class: 'buttons' }, [atkBtn]), atkOut]));

    let K = null;
    const big = function (v) { const t = String(v).trim(); return /^\d{1,30}$/.test(t) ? BigInt(t) : null; };

    function draw() {
      keys.innerHTML = ''; encOut.innerHTML = ''; sigOut.innerHTML = ''; atkOut.innerHTML = '';
      K = null;
      const p = big(pIn.value), q = big(qIn.value), e = big(eIn.value);
      const err = function (t) { keys.appendChild(el('div', { class: 'status', text: t })); atkBtn.disabled = true; };
      if (p === null || q === null || e === null) return err('Enter whole numbers (up to 30 digits).');
      if (!isPrime(p) || !isPrime(q)) return err((isPrime(p) ? q : p) + ' is not prime. RSA needs two primes.');
      if (p === q) return err('p and q must be different primes.');
      const k = keygen(p, q, e);
      if (e < 2n || e >= k.phi || !k.d) return err('e must be between 2 and φ(n) − 1 and share no factor with φ(n) = ' + group(k.phi) + ' (gcd(e, φ(n)) = ' + gcd(e, k.phi) + '). Try another e.');
      K = k; atkBtn.disabled = false;
      [['Public key', 'n = p × q = ' + group(k.n) + ',  e = ' + group(k.e)],
        ['Kept secret', 'p = ' + group(p) + ', q = ' + group(q) + ',  φ(n) = (p − 1)(q − 1) = ' + group(k.phi)],
        ['Private key', 'd = e⁻¹ mod φ(n) = ' + group(k.d) + '   (check: e × d = ' + group(k.e * k.d) + ' = ' + group(k.e * k.d / k.phi) + ' × φ(n) + 1)']].forEach(function (r) {
        keys.appendChild(el('div', { class: 'rsa-row' }, [el('span', { class: 'dh-label', text: r[0] }), el('span', { class: 'dh-val', text: r[1] })]));
      });
      drawEnc(); drawSig();
    }
    function drawEnc() {
      encOut.innerHTML = '';
      if (!K) return;
      const m = big(mIn.value);
      if (m === null || m >= K.n) { encOut.textContent = 'The message must be a whole number from 0 to ' + group(K.n - 1n) + '.'; return; }
      const c = modPow(m, K.e, K.n), back = modPow(c, K.d, K.n);
      encOut.appendChild(el('div', { text: 'Ciphertext c = mᵉ mod n = ' + group(m) + '^' + K.e + ' mod ' + group(K.n) + ' = ' + group(c) }));
      encOut.appendChild(el('div', { text: 'Decrypt: cᵈ mod n = ' + group(c) + '^' + group(K.d) + ' mod ' + group(K.n) + ' = ' + group(back) }));
      encOut.appendChild(el('span', { class: 'status', text: back === m ? 'Recovered the original message.' : 'Mismatch.' }));
    }
    function drawSig() {
      sigOut.innerHTML = '';
      if (!K) return;
      const h = big(hIn.value);
      if (h === null || h >= K.n) { sigOut.textContent = 'The hash value must be a whole number from 0 to ' + group(K.n - 1n) + '.'; return; }
      let s = modPow(h, K.d, K.n);
      sigOut.appendChild(el('div', { text: 'Signature s = hᵈ mod n = ' + group(s) + (tamper.checked ? ', but the attacker changes it to ' + group((s + 1n) % K.n) : '') }));
      if (tamper.checked) s = (s + 1n) % K.n;
      const v = modPow(s, K.e, K.n);
      sigOut.appendChild(el('div', { text: 'Anyone checks: sᵉ mod n = ' + group(v) + (v === h ? ', which equals h.' : ', which is not h = ' + group(h) + '.') }));
      sigOut.appendChild(el('span', { class: 'status', text: v === h ? 'Valid: only the holder of d could have produced s.' : 'Rejected: the signature doesn\'t match the message.' }));
    }
    atkBtn.addEventListener('click', function () {
      if (!K) return;
      atkOut.innerHTML = '';
      const LIMIT = 3000000;
      const t0 = performance.now();
      const r = trialFactor(K.n, LIMIT);
      const ms = Math.max(1, Math.round(performance.now() - t0));
      if (!r) {
        atkOut.appendChild(el('div', { text: 'Gave up after ' + group(BigInt(LIMIT)) + ' trial divisions (' + ms + ' ms). Trial division needs up to √n ≈ ' + group(BigInt(Math.round(Math.sqrt(Number(K.n)) / 2))) + ' tries here.' }));
        atkOut.appendChild(el('span', { class: 'status', text: 'Real RSA moduli have 617 digits or more. Even the best known method, the number field sieve, can\'t factor them.' }));
        return;
      }
      const p = r.factor, q = K.n / p;
      const phi = (p - 1n) * (q - 1n), d = inverse(K.e, phi);
      atkOut.appendChild(el('div', { text: 'Found n = ' + group(p) + ' × ' + group(q) + ' after ' + group(BigInt(r.tries)) + ' trial divisions (' + ms + ' ms).' }));
      atkOut.appendChild(el('div', { text: 'So φ(n) = ' + group(phi) + ', and the extended Euclidean algorithm gives d = ' + group(d) + '.' }));
      atkOut.appendChild(el('span', { class: 'status', text: 'With d the attacker can decrypt every message and forge every signature. RSA is only as strong as factoring is hard.' }));
    });
    [pIn, qIn, eIn].forEach(function (i) { i.addEventListener('change', draw); });
    mIn.addEventListener('input', drawEnc);
    hIn.addEventListener('input', drawSig);
    tamper.addEventListener('change', drawSig);
    draw();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { keygen: keygen, modPow: modPow, inverse: inverse, isPrime: isPrime, trialFactor: trialFactor };
  else document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.rsa').forEach(mount);
  });
})();

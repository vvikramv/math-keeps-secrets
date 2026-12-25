/*
 * W15: Capstone, a mini-HTTPS built from the course's pieces.
 * Mount: <div class="capstone"></div>   (needs lib/sha256.js, lib/hmac.js, lib/aes.js)
 * 1. Diffie–Hellman mod p = 2³¹ − 1, g = 7, with the reader's secrets.
 * 2. The server signs the transcript hash with a toy RSA key (1000003 × 1000033, e = 65537).
 * 3. Keys derived with SHA-256 from the shared secret (a simplified HKDF).
 * 4. The message is encrypted with AES-128 in counter mode and tagged with HMAC-SHA256.
 * Attack switches: an attacker swaps in its own key share (the signature check fails),
 * or flips one bit of the ciphertext (the HMAC check fails).
 */
(function () {
  'use strict';
  const P = 2147483647n, G = 7n;
  const RP = 1000003n, RQ = 1000033n, RN = RP * RQ, RE = 65537n;
  function modPow(b, e, n) { let r = 1n; b %= n; while (e > 0n) { if (e & 1n) r = r * b % n; b = b * b % n; e >>= 1n; } return r; }
  function inverse(a, n) { let r0 = n, r1 = a % n, t0 = 0n, t1 = 1n; while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [t0, t1] = [t1, t0 - q * t1]; } return ((t0 % n) + n) % n; }
  const RD = inverse(RE, (RP - 1n) * (RQ - 1n));
  const group = function (x) { return x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); };

  function derive(S, label, H) { return H(label + ':' + S.toString()); }       // hex
  function ctr(bytes, keyHex, A) {
    const key = A.fromHex(keyHex.slice(0, 32)), out = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i += 16) {
      const block = new Uint8Array(16); const c = i / 16; block[15] = c & 255; block[14] = (c >> 8) & 255;
      const ks = A.encrypt(block, key).out;
      for (let j = 0; j < 16 && i + j < bytes.length; j++) out[i + j] = bytes[i + j] ^ ks[j];
    }
    return out;
  }
  function transcriptHash(Aval, Bval, H) { return BigInt('0x' + H('ClientHello A=' + Aval + ' | ServerHello B=' + Bval)) % RN; }

  function run(opts, libs) {
    const H = libs.H, M = libs.M, A = libs.A;
    const a = opts.a, b = opts.b;
    const Aval = modPow(G, a, P), Bval = modPow(G, b, P);
    const m = 123456789n, Mval = modPow(G, m, P);
    const Bseen = opts.mitm ? Mval : Bval;
    const Syou = modPow(Bseen, a, P), Sserver = modPow(Aval, b, P);
    const hServer = transcriptHash(Aval, Bval, H), sig = modPow(hServer, RD, RN);
    const hYou = transcriptHash(Aval, Bseen, H), sigOK = modPow(sig, RE, RN) === hYou;
    const kEnc = derive(Syou, 'enc', H), kMac = derive(Syou, 'mac', H);
    const pt = new TextEncoder().encode(opts.msg);
    const ct = ctr(pt, kEnc, A);
    const tag = M(kMac, A.hex(ct));
    const ctSent = ct.slice(); if (opts.flip && ctSent.length) ctSent[0] ^= 1;
    const sEnc = derive(Sserver, 'enc', H), sMac = derive(Sserver, 'mac', H);
    const tagOK = M(sMac, A.hex(ctSent)) === tag;
    const back = new TextDecoder().decode(ctr(ctSent, sEnc, A));
    return { Aval: Aval, Bval: Bval, Mval: Mval, Bseen: Bseen, Syou: Syou, Sserver: Sserver, hServer: hServer, hYou: hYou, sig: sig, sigOK: sigOK, kEnc: kEnc, kMac: kMac, ct: ct, ctSent: ctSent, tag: tag, tagOK: tagOK, back: back };
  }

  function mount(host) {
    const el = window.Course.el;
    const libs = { H: window.sha256, M: window.hmacSha256, A: window.AES };
    const aIn = el('input', { type: 'text', inputmode: 'numeric', value: '271828', size: '11', 'aria-label': 'Your secret a' });
    const bIn = el('input', { type: 'text', inputmode: 'numeric', value: '314159', size: '11', 'aria-label': 'The server\'s secret b' });
    const msgIn = el('input', { type: 'text', value: 'My card PIN is 4321', size: '26', 'aria-label': 'Your message' });
    const mitm = el('input', { type: 'checkbox', 'aria-label': 'Attacker swaps the key share' });
    const flip = el('input', { type: 'checkbox', 'aria-label': 'Attacker flips a ciphertext bit' });
    host.appendChild(el('div', { class: 'widget-controls' }, [
      el('label', null, ['Your secret a', aIn]), el('label', null, ['Server\'s secret b', bIn]), el('label', null, ['Your message', msgIn]),
    ]));
    host.appendChild(el('div', { class: 'widget-controls' }, [
      el('label', { class: 'rsa-check' }, [mitm, ' Attacker in the middle swaps in its own key share']),
      el('label', { class: 'rsa-check' }, [flip, ' Attacker flips one bit of the encrypted message']),
    ]));
    const steps = el('ol', { class: 'cap-steps' });
    host.appendChild(steps);

    function step(title, rows, verdict, good) {
      const li = el('li', { class: 'cap-step' }, [el('h4', { text: title })]);
      rows.forEach(function (r) { li.appendChild(el('div', { class: 'dh-item' }, [el('span', { class: 'dh-label', text: r[0] }), el('span', { class: 'dh-val', text: r[1] })])); });
      if (verdict) li.appendChild(el('div', { class: 'hmac-verdict ' + (good ? 'good' : 'bad'), text: verdict }));
      steps.appendChild(li);
    }
    function draw() {
      steps.innerHTML = '';
      const pa = /^\d{1,10}$/.test(aIn.value.trim()) ? BigInt(aIn.value.trim()) : null, pb = /^\d{1,10}$/.test(bIn.value.trim()) ? BigInt(bIn.value.trim()) : null;
      if (pa === null || pb === null || pa < 2n || pb < 2n || pa > P - 2n || pb > P - 2n) { step('Choose secrets', [['', 'Enter whole numbers from 2 to 2,147,483,645.']]); return; }
      const r = run({ a: pa, b: pb, msg: msgIn.value || ' ', mitm: mitm.checked, flip: flip.checked }, libs);
      step('1 · Key exchange (Lessons 3.1, 2.4)', [
        ['Public settings', 'p = 2,147,483,647 (2³¹ − 1), g = 7'],
        ['You send A = gᵃ mod p', group(r.Aval)],
        ['Server sends B = gᵇ mod p', group(r.Bval)],
      ].concat(mitm.checked ? [['The attacker replaces B with its own M = gᵐ mod p', group(r.Mval)]] : []).concat([
        ['You compute ' + (mitm.checked ? 'Mᵃ' : 'Bᵃ') + ' mod p', group(r.Syou)],
        ['The server computes Aᵇ mod p', group(r.Sserver)],
      ]), r.Syou === r.Sserver ? 'Same shared secret, never sent.' : 'Different secrets: you now share a key with the attacker, not the server.', r.Syou === r.Sserver);
      step('2 · The server proves who it is (Lesson 3.3)', [
        ['Server\'s public RSA key', 'n = ' + group(RN) + ', e = 65537'],
        ['Server signs SHA-256 of the transcript it saw (mod n)', 'h = ' + group(r.hServer) + ' → signature s = hᵈ mod n = ' + group(r.sig)],
        ['You hash the transcript you saw', 'h = ' + group(r.hYou)],
        ['You check sᵉ mod n', group(modPow(r.sig, RE, RN))],
      ], r.sigOK ? 'Signature valid: this really is the server, and it saw the same key shares you did.' : 'Signature doesn\'t match your transcript. Someone changed a key share. Connection aborted.', r.sigOK);
      if (!r.sigOK) { steps.appendChild(el('li', { class: 'cap-step cap-note', text: 'The attacker could forward the server\'s real signature, but it covers B, not M. Making a new signature needs the server\'s private key d, which means factoring n. Steps 3–5 never happen.' })); return; }
      step('3 · Derive keys (Lesson 3.5)', [
        ['Encryption key: first 16 bytes of SHA-256("enc:" + secret)', r.kEnc.slice(0, 32)],
        ['MAC key: SHA-256("mac:" + secret)', r.kMac.slice(0, 32) + '…'],
      ]);
      step('4 · Encrypt and tag the message (Lessons 3.4, 3.5)', [
        ['Message', '"' + msgIn.value + '"'],
        ['AES-128 in counter mode', libs.A.hex(r.ct)],
        ['HMAC-SHA256 tag', r.tag.slice(0, 32) + '…'],
      ].concat(flip.checked ? [['The attacker flips one bit; what arrives', libs.A.hex(r.ctSent)]] : []));
      step('5 · The server checks and decrypts', [
        ['Recomputed tag matches?', r.tagOK ? 'yes' : 'no'],
      ].concat(r.tagOK ? [['Decrypted message', '"' + r.back + '"']] : [['Without the check, it would have read', '"' + r.back + '"']]),
      r.tagOK ? 'Delivered: secret, unaltered, and from the right person.' : 'Tag mismatch: the record is rejected. Tampering is detected even though the attacker never learned the key.', r.tagOK);
      steps.appendChild(el('li', { class: 'cap-step cap-note', text: 'What the eavesdropper saw: p, g, A, B, the signature, the ciphertext and the tag. To read the message it would need a discrete logarithm of A or B. Here that takes minutes with Figure 3.2\'s search; with the real 256-bit curves and ML-KEM of Modules 3 and 5, it is infeasible.' }));
    }
    [aIn, bIn, msgIn].forEach(function (i) { i.addEventListener('change', draw); });
    msgIn.addEventListener('input', draw);
    [mitm, flip].forEach(function (i) { i.addEventListener('change', draw); });
    draw();
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { run: run, RN: RN, RD: RD, P: P };
  else document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.capstone').forEach(mount);
  });
})();

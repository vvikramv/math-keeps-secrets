/*
 * aes.js: a small, readable AES-128 block encryption (FIPS 197), for teaching only.
 * encrypt(block16, key16, {trace: true}) returns {out, rounds}, where rounds[r] is the
 * 16-byte state after round r (r = 0 is the first AddRoundKey).
 * The S-box is computed from its definition (inverse in GF(2^8), then an affine map)
 * rather than typed in, and checked against the FIPS 197 test vector in tests/check.js.
 * Exposes window.AES in the browser, module.exports in Node.
 */
(function (root) {
  'use strict';

  // Multiplication in GF(2^8) modulo x^8 + x^4 + x^3 + x + 1 (0x11b).
  function gmul(a, b) {
    let p = 0;
    for (let i = 0; i < 8; i++) {
      if (b & 1) p ^= a;
      const hi = a & 0x80;
      a = (a << 1) & 0xff;
      if (hi) a ^= 0x1b;
      b >>= 1;
    }
    return p;
  }
  function ginv(a) { if (!a) return 0; for (let b = 1; b < 256; b++) if (gmul(a, b) === 1) return b; return 0; }

  const SBOX = new Uint8Array(256);
  for (let x = 0; x < 256; x++) {
    const b = ginv(x);
    let s = b;
    for (let i = 1; i <= 4; i++) s ^= ((b << i) | (b >> (8 - i))) & 0xff;   // affine map
    SBOX[x] = s ^ 0x63;
  }

  function expandKey(key) {
    const w = new Uint8Array(176);
    w.set(key);
    let rcon = 1;
    for (let i = 16; i < 176; i += 4) {
      let t = w.slice(i - 4, i);
      if (i % 16 === 0) {
        t = new Uint8Array([SBOX[t[1]] ^ rcon, SBOX[t[2]], SBOX[t[3]], SBOX[t[0]]]);
        rcon = gmul(rcon, 2);
      }
      for (let j = 0; j < 4; j++) w[i + j] = w[i - 16 + j] ^ t[j];
    }
    return w;
  }

  // State is 16 bytes in column order: s[c*4 + r] is row r, column c.
  function subBytes(s) { for (let i = 0; i < 16; i++) s[i] = SBOX[s[i]]; }
  function shiftRows(s) {
    const t = s.slice();
    for (let r = 1; r < 4; r++) for (let c = 0; c < 4; c++) s[c * 4 + r] = t[((c + r) % 4) * 4 + r];
  }
  function mixColumns(s) {
    for (let c = 0; c < 4; c++) {
      const a = s.slice(c * 4, c * 4 + 4);
      s[c * 4] = gmul(a[0], 2) ^ gmul(a[1], 3) ^ a[2] ^ a[3];
      s[c * 4 + 1] = a[0] ^ gmul(a[1], 2) ^ gmul(a[2], 3) ^ a[3];
      s[c * 4 + 2] = a[0] ^ a[1] ^ gmul(a[2], 2) ^ gmul(a[3], 3);
      s[c * 4 + 3] = gmul(a[0], 3) ^ a[1] ^ a[2] ^ gmul(a[3], 2);
    }
  }
  function addRoundKey(s, w, r) { for (let i = 0; i < 16; i++) s[i] ^= w[r * 16 + i]; }

  function encrypt(block, key) {
    const w = expandKey(key), s = Uint8Array.from(block), rounds = [];
    addRoundKey(s, w, 0); rounds.push(s.slice());
    for (let r = 1; r <= 10; r++) {
      subBytes(s); shiftRows(s);
      if (r < 10) mixColumns(s);
      addRoundKey(s, w, r); rounds.push(s.slice());
    }
    return { out: s, rounds: rounds };
  }

  function hex(bytes) { return Array.prototype.map.call(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }
  function fromHex(h) { const a = new Uint8Array(h.length / 2); for (let i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16); return a; }

  const api = { encrypt: encrypt, gmul: gmul, ginv: ginv, SBOX: SBOX, hex: hex, fromHex: fromHex };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AES = api;
})(this);

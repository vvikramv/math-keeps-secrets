/*
 * hmac.js: HMAC-SHA256 (RFC 2104) on top of sha256.js, for teaching only.
 * hmacSha256(key, message) -> hex string. key and message are strings (UTF-8) or Uint8Array.
 * Exposes window.hmacSha256 in the browser, module.exports in Node (pass sha256 in Node).
 */
(function (root) {
  'use strict';
  function toBytes(x) { return typeof x === 'string' ? new TextEncoder().encode(x) : x; }
  function fromHex(h) { const a = new Uint8Array(h.length / 2); for (let i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16); return a; }
  function make(sha256) {
    return function hmacSha256(key, message) {
      let k = toBytes(key);
      if (k.length > 64) k = fromHex(sha256(k));
      const ipad = new Uint8Array(64), opad = new Uint8Array(64);
      for (let i = 0; i < 64; i++) { const b = k[i] || 0; ipad[i] = b ^ 0x36; opad[i] = b ^ 0x5c; }
      const m = toBytes(message);
      const inner = new Uint8Array(64 + m.length); inner.set(ipad); inner.set(m, 64);
      const ih = fromHex(sha256(inner));
      const outer = new Uint8Array(64 + 32); outer.set(opad); outer.set(ih, 64);
      return sha256(outer);
    };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = make;
  else root.hmacSha256 = make(root.sha256);
})(this);

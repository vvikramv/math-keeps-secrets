/*
 * numtheory.js: shared number-theory helpers for the course widgets.
 * Works with Number or BigInt inputs (don't mix them in one call).
 * Loads as a plain <script> (exposes window.NT) or via require() in Node for tests.
 */
(function (root) {
  'use strict';

  function zeroOf(x) { return typeof x === 'bigint' ? 0n : 0; }
  function oneOf(x) { return typeof x === 'bigint' ? 1n : 1; }

  /** Mathematical mod: result always in [0, n), unlike JS's % for negative a. */
  function mod(a, n) {
    const r = a % n;
    return r < zeroOf(r) ? r + n : r;
  }

  /** Greatest common divisor (Euclid). */
  function gcd(a, b) {
    a = a < zeroOf(a) ? -a : a;
    b = b < zeroOf(b) ? -b : b;
    while (b !== zeroOf(b)) { const t = a % b; a = b; b = t; }
    return a;
  }

  /** Modular exponentiation by square-and-multiply: base^exp mod n (exp >= 0). */
  function modPow(base, exp, n) {
    const one = oneOf(base);
    if (n === one) return zeroOf(base);
    let result = one;
    base = mod(base, n);
    const two = typeof exp === 'bigint' ? 2n : 2;
    while (exp > zeroOf(exp)) {
      if (exp % two === one) result = (result * base) % n;
      base = (base * base) % n;
      exp = typeof exp === 'bigint' ? exp / 2n : Math.floor(exp / 2);
    }
    return result;
  }

  /**
   * The orbit of a starting value under repeated "x -> step(x) mod n",
   * stopping just before the first repeat. Returns { seq, cycleStart }:
   * seq[cycleStart] is the value the sequence would return to next.
   */
  function orbit(start, step, n) {
    const seen = new Map();
    const seq = [];
    let x = mod(start, n);
    while (!seen.has(x)) { seen.set(x, seq.length); seq.push(x); x = mod(step(x), n); }
    return { seq: seq, cycleStart: seen.get(x) };
  }

  /** Multiplicative order of a mod n (smallest k>0 with a^k ≡ 1), or null if gcd(a,n)≠1. */
  function order(a, n) {
    if (gcd(a, n) !== 1) return null;
    let k = 1, x = mod(a, n);
    while (x !== 1) { x = (x * a) % n; k++; }
    return k;
  }

  const NT = { mod: mod, gcd: gcd, modPow: modPow, orbit: orbit, order: order };
  if (typeof module !== 'undefined' && module.exports) module.exports = NT;
  else root.NT = NT;
})(typeof window !== 'undefined' ? window : this);

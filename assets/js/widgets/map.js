/*
 * The course map: every tool, its job, its mathematics, its hard problem and its quantum status.
 * Mount: <div class="course-map-table"></div>
 * Filters by job and by quantum status; click a row for "easy direction / hard direction / trapdoor".
 */
(function () {
  'use strict';
  const TOOLS = [
    { name: 'Diffie–Hellman', job: 'kex', jobText: 'Agree on a key', math: 'Powers mod a prime; generators', hard: 'Discrete logarithm', q: 'broken', lessons: ['2.1', '2.4', '3.1'],
      easy: 'Compute gᵃ mod p with square-and-multiply.', back: 'Recover a from gᵃ mod p.', key: 'Your secret exponent a.' },
    { name: 'Elliptic curves (X25519, ECDSA)', job: 'kex', jobText: 'Agree on a key; sign', math: 'Chord-and-tangent addition; implicit differentiation; inverses mod p', hard: 'Elliptic-curve discrete logarithm', q: 'broken', lessons: ['3.2'],
      easy: 'Compute aG with double-and-add.', back: 'Recover a from aG.', key: 'The secret multiplier a.' },
    { name: 'RSA', job: 'auth', jobText: 'Sign (certificates)', math: 'Euler\'s theorem mod n = pq; inverses', hard: 'Factoring', q: 'broken', lessons: ['2.3', '2.5', '3.3'],
      easy: 'Compute mᵉ mod n.', back: 'Take e-th roots mod n.', key: 'd, locked behind the factors p and q.' },
    { name: 'Certificates', job: 'auth', jobText: 'Prove who the server is', math: 'Chains of signatures to a root', hard: 'Forging the signatures (factoring or curve logs today)', q: 'broken', lessons: ['3.3'],
      easy: 'Check each signature with a public key.', back: 'Make a valid signature without the private key.', key: 'The certificate authority\'s and server\'s private keys.' },
    { name: 'AES-GCM, ChaCha20', job: 'data', jobText: 'Encrypt and seal the data', math: 'Finite field GF(2⁸); XOR; rounds', hard: 'No shortcut: trying keys', q: 'weakened', lessons: ['3.4', '4.3'],
      easy: 'Encrypt with the key.', back: 'Recover the key or plaintext from ciphertext.', key: 'The 128- or 256-bit session key.' },
    { name: 'SHA-256', job: 'data', jobText: 'Fingerprint; detect changes', math: 'Bit mixing; the birthday bound', hard: 'Collisions and preimages', q: 'safe', lessons: ['1.4', '3.5'],
      easy: 'Hash any input.', back: 'Find an input with a given hash, or two with the same hash.', key: 'None: hashes are keyless one-way functions.' },
    { name: 'HMAC, HKDF', job: 'data', jobText: 'Tamper-proof tags; derive keys', math: 'Nested hashing with a key', hard: 'Forging a tag without the key', q: 'safe', lessons: ['3.5'],
      easy: 'Compute the tag with the shared key.', back: 'Compute a valid tag without the key.', key: 'The shared MAC key from the handshake.' },
    { name: 'ML-KEM', job: 'kex', jobText: 'Agree on a key (post-quantum)', math: 'Module lattices; noisy linear equations', hard: 'Module Learning With Errors', q: 'safe', lessons: ['5.2', '5.3', '5.4'],
      easy: 'Compute a·s + e and add public rows.', back: 'Recover s from noisy equations.', key: 'The secret vector s.' },
    { name: 'ML-DSA', job: 'auth', jobText: 'Sign (post-quantum)', math: 'Module lattices', hard: 'Module lattice problems', q: 'safe', lessons: ['5.4'],
      easy: 'Sign with the secret key; anyone verifies.', back: 'Forge a signature from the public key.', key: 'The lattice secret key.' },
    { name: 'SLH-DSA', job: 'auth', jobText: 'Sign (post-quantum, hash-only)', math: 'One-time signatures; Merkle trees of hashes', hard: 'Hash one-wayness', q: 'safe', lessons: ['5.4'],
      easy: 'Reveal secrets whose hashes are public.', back: 'Find secrets matching public hashes.', key: 'The seed for all the one-time secrets.' },
    { name: 'One-time pad', job: 'data', jobText: 'Encrypt (perfectly)', math: 'XOR', hard: 'None: perfectly secret', q: 'proved', lessons: ['3.4'],
      easy: 'XOR with the pad.', back: 'Impossible: every message is equally likely.', key: 'A random pad as long as the message, used once.' },
  ];
  const Q = { broken: ['Broken by Shor', 'q-broken'], weakened: ['Weakened by Grover (use 256-bit keys)', 'q-weak'], safe: ['Believed safe', 'q-safe'], proved: ['Safe (proved)', 'q-safe'] };

  function mount(host) {
    const el = window.Course.el, root = document.body.getAttribute('data-root') || '';
    const jobSel = el('select', { 'aria-label': 'Filter by job' }, [el('option', { value: '', text: 'Every job' }), el('option', { value: 'kex', text: 'Agreeing on keys' }), el('option', { value: 'auth', text: 'Proving identity (signatures)' }), el('option', { value: 'data', text: 'Protecting the data' })]);
    const qSel = el('select', { 'aria-label': 'Filter by quantum status' }, [el('option', { value: '', text: 'Any quantum status' }), el('option', { value: 'broken', text: 'Broken by a quantum computer' }), el('option', { value: 'weakened', text: 'Weakened' }), el('option', { value: 'safe', text: 'Safe or believed safe' })]);
    host.appendChild(el('div', { class: 'widget-controls' }, [el('label', null, ['Job', jobSel]), el('label', null, ['Quantum computer', qSel])]));
    const wrap = el('div', { class: 'step-table-wrap' });
    host.appendChild(wrap);
    const out = el('div', { class: 'widget-readout prose', 'aria-live': 'polite' });
    host.appendChild(out);
    let open = null;

    function lessonLinks(ids) {
      const span = el('span');
      ids.forEach(function (id, i) {
        const l = (window.Course.lessons || []).find(function (x) { return x.id === id; });
        if (i) span.appendChild(document.createTextNode(', '));
        span.appendChild(l && l.path ? el('a', { href: root + l.path, text: id, title: l.title }) : el('span', { text: id }));
      });
      return span;
    }
    function draw() {
      const rows = TOOLS.filter(function (t) { return (!jobSel.value || t.job === jobSel.value) && (!qSel.value || t.q === qSel.value || (qSel.value === 'safe' && t.q === 'proved')); });
      const table = el('table', { class: 'map-table' });
      table.appendChild(el('thead', null, [el('tr', null, ['Tool and its job', 'Mathematics', 'Hard problem', 'Quantum computer', 'Lessons'].map(function (h) { return el('th', { text: h }); }))]));
      const tb = el('tbody');
      rows.forEach(function (t) {
        const tr = el('tr', { class: 'map-row' + (open === t ? ' open' : ''), tabindex: '0' }, [
          el('td', null, [el('strong', { text: t.name }), el('span', { class: 'map-job', text: t.jobText })]), el('td', { text: t.math }), el('td', { text: t.hard }),
          el('td', null, [el('span', { class: 'map-q ' + Q[t.q][1], text: Q[t.q][0] })]), el('td', null, [lessonLinks(t.lessons)]),
        ]);
        const toggle = function (e) { if (e.target.tagName === 'A') return; open = open === t ? null : t; draw(); };
        tr.addEventListener('click', toggle);
        tr.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(e); } });
        tb.appendChild(tr);
        if (open === t) tb.appendChild(el('tr', { class: 'map-detail' }, [el('td', { colspan: '5' }, [
          el('div', null, [el('strong', { text: 'Easy direction: ' }), t.easy]),
          el('div', null, [el('strong', { text: 'Hard direction: ' }), t.back]),
          el('div', null, [el('strong', { text: 'The secret that makes it easy: ' }), t.key]),
        ])]));
      });
      table.appendChild(tb);
      wrap.innerHTML = ''; wrap.appendChild(table);
      out.innerHTML = '';
      out.appendChild(el('div', { text: rows.length + ' of ' + TOOLS.length + ' tools shown. Click a row to see its easy direction, its hard direction and its secret.' }));
    }
    [jobSel, qSel].forEach(function (s) { s.addEventListener('change', function () { open = null; draw(); }); });
    draw();
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { TOOLS: TOOLS };
  else document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.course-map-table').forEach(mount);
  });
})();

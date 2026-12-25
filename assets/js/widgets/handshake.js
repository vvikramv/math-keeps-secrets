/*
 * W6: TLS 1.3 handshake explorer.
 * Mount: <div class="handshake" data-mode="intro|math"></div>
 *   intro (3.0): step through the messages; each shows what it carries and what the eavesdropper sees.
 *   math  (3.6): the same diagram with every message labelled by its mathematics and hard problem.
 * A sequence diagram in SVG: you (left), the eavesdropper on the Wi-Fi (middle), the server (right).
 */
(function () {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';

  // dir: 1 = you -> server, -1 = server -> you, 0 = both directions.
  const MSGS = [
    { name: 'ClientHello', dir: 1, enc: false, lesson: '3.1',
      carries: 'A fresh random number, the list of ciphers your browser supports, the name of the site you want, and your half of a key exchange: a public value computed from a secret number that never leaves your device.',
      sees: 'Everything in it, including the site\'s name. Your public key-exchange value is useless to the eavesdropper without your secret.',
      math: 'Your key share: \\(g^a\\) (Diffie–Hellman, Lesson 3.1), today almost always the elliptic-curve version \\(a \\cdot P\\) (Lesson 3.2).',
      hard: 'Discrete logarithm: recovering \\(a\\) from the public value.' },
    { name: 'ServerHello', dir: -1, enc: false, lesson: '3.1',
      carries: 'The server\'s random number, the cipher it chose from your list, and its half of the key exchange.',
      sees: 'Everything in it. After this message the eavesdropper has seen both public values, and that is all it will ever see of the key exchange.',
      math: 'The server\'s key share \\(g^b\\). Both sides now compute the same secret \\(g^{ab}\\) and feed it to a key-derivation function (HKDF, Lesson 3.5) to get the encryption keys.',
      hard: 'Discrete logarithm again: \\(g^{ab}\\) can\'t be computed from \\(g^a\\) and \\(g^b\\) alone.' },
    { name: 'Certificate', dir: -1, enc: true, lesson: '3.3',
      carries: 'The server\'s certificate: its public key and the site\'s name, signed by a certificate authority, plus the chain of signatures leading to an authority your browser already trusts.',
      sees: 'Random-looking bytes. From here on every message is encrypted with the keys just derived.',
      math: 'A chain of digital signatures (RSA or elliptic-curve), each checked with the signer\'s public key.',
      hard: 'Factoring (RSA) or the elliptic-curve discrete logarithm (ECDSA): forging a signature without the private key.' },
    { name: 'CertificateVerify', dir: -1, enc: true, lesson: '3.3',
      carries: 'A signature, made with the server\'s private key, over every message exchanged so far.',
      sees: 'Random-looking bytes.',
      math: 'A signature that checks out with the public key in the certificate. Only the holder of the matching private key could have made it, so this proves you are talking to the real server, not an impostor.',
      hard: 'Factoring or the elliptic-curve discrete logarithm.' },
    { name: 'Finished', dir: -1, enc: true, lesson: '3.5',
      carries: 'A short code (a MAC) computed from the whole conversation so far and a key derived from the shared secret.',
      sees: 'Random-looking bytes.',
      math: 'HMAC with SHA-256 over a hash of the transcript. If anyone altered any earlier message, the codes won\'t match and the connection is dropped.',
      hard: 'Finding a collision or forging a MAC for SHA-256: no shortcut known.' },
    { name: 'Finished', dir: 1, enc: true, lesson: '3.5',
      carries: 'Your browser\'s matching code, which proves to the server that you saw the same conversation and hold the same keys.',
      sees: 'Random-looking bytes.',
      math: 'HMAC with SHA-256, the same check in the other direction.',
      hard: 'Forging a MAC for SHA-256.' },
    { name: 'Application data', dir: 0, enc: true, lesson: '3.4',
      carries: 'The actual web page: your request ("send me the page") and the server\'s reply, in encrypted records.',
      sees: 'Random-looking bytes, plus their sizes and timing.',
      math: 'AES-GCM or ChaCha20-Poly1305: a fast symmetric cipher with a built-in tamper check.',
      hard: 'No known shortcut for recovering the key: the best attack is trying keys, \\(2^{128}\\) or more.' },
  ];

  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }

  function mount(host) {
    const el = window.Course.el;
    const math = host.dataset.mode === 'math';
    const prev = el('button', { type: 'button', class: 'secondary', text: 'Previous' });
    const next = el('button', { type: 'button', text: 'Next message' });
    const all = el('button', { type: 'button', class: 'secondary', text: 'Show all' });
    host.appendChild(el('div', { class: 'widget-controls' }, [el('div', { class: 'buttons' }, [prev, next, all])]));

    const W = 640, TOP = 58, ROW = 46, KEYROW = 38;
    const XY = 70, XE = 320, XS = 570;
    const rowY = function (i) { return TOP + 22 + i * ROW + (i >= 2 ? KEYROW : 0); };
    const H = rowY(MSGS.length - 1) + 40;
    const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'handshake-svg', role: 'img', 'aria-label': 'TLS 1.3 handshake sequence diagram' });
    const defs = svgEl('defs');
    ['plain', 'enc'].forEach(function (k) {
      const m = svgEl('marker', { id: 'hs-arrow-' + k + '-' + (mount.count = (mount.count || 0) + 1), viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' });
      m.appendChild(svgEl('path', { d: 'M0,0 L10,5 L0,10 z', class: 'hs-head-' + k }));
      defs.appendChild(m);
      host['marker_' + k] = m.id;
    });
    svg.appendChild(defs);
    host.appendChild(el('div', { class: 'handshake-wrap' }, [svg]));
    const panel = el('div', { class: 'widget-readout handshake-panel', 'aria-live': 'polite' });
    host.appendChild(panel);

    let shown = 1, sel = 0;

    function lessonLink(id) {
      const l = (window.Course.lessons || []).find(function (x) { return x.id === id; });
      if (l && l.path) return el('a', { href: (document.body.getAttribute('data-root') || '') + l.path, text: 'Lesson ' + id + ': ' + l.title });
      return el('span', { text: 'Lesson ' + id + (l ? ': ' + l.title : '') });
    }

    function draw() {
      svg.querySelectorAll('g.hs-layer').forEach(function (g) { g.remove(); });
      const g = svgEl('g', { class: 'hs-layer' });
      svg.appendChild(g);
      [[XY, 'You (browser)'], [XE, 'Eavesdropper on the Wi-Fi'], [XS, 'Server']].forEach(function (c, i) {
        g.appendChild(svgEl('text', { x: c[0], y: 22, 'text-anchor': 'middle', 'font-size': '13', 'font-weight': '700', class: i === 1 ? 'muted' : '' }, c[1]));
        g.appendChild(svgEl('line', { x1: c[0], y1: 32, x2: c[0], y2: H - 8, class: i === 1 ? 'hs-lane hs-lane-eve' : 'hs-lane' }));
      });
      if (shown >= 2) {
        const y = rowY(1) + 34;
        [XY, XS].forEach(function (x) {
          g.appendChild(svgEl('rect', { x: x - 58, y: y - 11, width: 116, height: 20, rx: 4, class: 'hs-keys' }));
          g.appendChild(svgEl('text', { x: x, y: y + 3, 'text-anchor': 'middle', 'font-size': '11', 'font-weight': '600' }, 'keys derived'));
        });
        g.appendChild(svgEl('text', { x: XE, y: y + 3, 'text-anchor': 'middle', 'font-size': '11', class: 'muted' }, math ? 'shared secret gᵃᵇ → HKDF' : 'can\'t compute the keys'));
      }
      MSGS.slice(0, shown).forEach(function (m, i) {
        const y = rowY(i);
        const k = m.enc ? 'enc' : 'plain';
        const grp = svgEl('g', { class: 'hs-msg' + (i === sel ? ' hs-sel' : ''), tabindex: '0', role: 'button', 'aria-label': m.name });
        grp.appendChild(svgEl('rect', { x: XY - 12, y: y - 26, width: XS - XY + 24, height: ROW - 4, rx: 6, class: 'hs-hit' }));
        const from = m.dir === -1 ? XS : XY, to = m.dir === -1 ? XY : XS;
        const attrs = { x1: from, y1: y, x2: to + (m.dir === -1 ? 6 : -6), y2: y, class: 'hs-line hs-' + k, 'marker-end': 'url(#' + host['marker_' + k] + ')' };
        if (m.dir === 0) { attrs.x1 = XY + 6; attrs['marker-start'] = 'url(#' + host['marker_' + k] + ')'; }
        grp.appendChild(svgEl('line', attrs));
        const label = m.name + (m.enc ? ' (encrypted)' : '');
        grp.appendChild(svgEl('text', { x: (XY + XE) / 2, y: y - 8, 'text-anchor': 'middle', 'font-size': '13', 'font-weight': '600', class: 'hs-label' }, label));
        if (math) grp.appendChild(svgEl('text', { x: (XE + XS) / 2, y: y - 8, 'text-anchor': 'middle', 'font-size': '11', class: 'muted hs-label' }, mathTag(i)));
        grp.appendChild(svgEl('circle', { cx: XE, cy: y, r: 5, class: m.enc ? 'hs-eye-enc' : 'hs-eye-plain' }));
        grp.addEventListener('click', function () { sel = i; draw(); });
        grp.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel = i; draw(); } });
        g.appendChild(grp);
      });

      const m = MSGS[sel];
      panel.innerHTML = '';
      panel.appendChild(el('div', { class: 'hs-title' }, [el('strong', { text: (sel + 1) + '. ' + m.name }), ' ', el('span', { class: 'muted', text: m.dir === 1 ? 'you → server' : m.dir === -1 ? 'server → you' : 'both ways' }), m.enc ? el('span', { class: 'hs-badge enc', text: 'encrypted' }) : el('span', { class: 'hs-badge plain', text: 'not encrypted' })]));
      const dl = el('dl', { class: 'hs-dl' });
      function row(t, v) { dl.appendChild(el('dt', { text: t })); dl.appendChild(el('dd', { html: v })); }
      if (math) { row('The math', m.math); row('Hard problem', m.hard); row('What the eavesdropper sees', m.sees); }
      else { row('What it carries', m.carries); row('What the eavesdropper sees', m.sees); }
      panel.appendChild(dl);
      panel.appendChild(el('span', { class: 'status' }, ['Explained in ', lessonLink(m.lesson), '.']));
      window.Course.renderMath(panel);
      prev.disabled = sel === 0;
      next.disabled = sel === MSGS.length - 1;
      all.disabled = shown === MSGS.length;
    }

    function mathTag(i) {
      return ['key share: discrete log', 'key share: discrete log', 'signatures: factoring / ECDLP', 'signature: factoring / ECDLP', 'HMAC: SHA-256', 'HMAC: SHA-256', 'AES-GCM: no shortcut known'][i];
    }

    next.addEventListener('click', function () { if (sel < MSGS.length - 1) { sel++; shown = Math.max(shown, sel + 1); } draw(); });
    prev.addEventListener('click', function () { if (sel > 0) sel--; draw(); });
    all.addEventListener('click', function () { shown = MSGS.length; draw(); });
    if (math) shown = MSGS.length;
    draw();
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.handshake').forEach(mount);
  });
})();

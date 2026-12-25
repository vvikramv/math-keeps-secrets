/*
 * Handshake size budget: how many bytes the server sends in its first flight, by algorithm.
 * Mount: <div class="tls-size"></div>
 * Model (rough, for comparison only): ServerHello ~100 bytes + key share; a chain of two
 * certificates (leaf + intermediate), each ~500 bytes of names/dates/extensions plus one
 * public key and one signature; CertificateVerify (one signature); Finished (36 bytes).
 * Compared with a typical TCP initial window of 10 packets × 1,460 bytes = 14,600 bytes.
 */
(function () {
  'use strict';
  const KEX = {
    x25519: { label: 'X25519 (today, not quantum-safe)', client: 32, server: 32 },
    mlkem: { label: 'ML-KEM-768 alone', client: 1184, server: 1088 },
    hybrid: { label: 'X25519MLKEM768 hybrid (what browsers use)', client: 1216, server: 1120 },
  };
  const SIG = {
    ecdsa: { label: 'ECDSA P-256 (today)', pk: 65, sig: 72 },
    rsa: { label: 'RSA-2048 (today)', pk: 270, sig: 256 },
    mldsa44: { label: 'ML-DSA-44', pk: 1312, sig: 2420 },
    mldsa65: { label: 'ML-DSA-65', pk: 1952, sig: 3309 },
    slh: { label: 'SLH-DSA-128s', pk: 32, sig: 7856 },
  };
  const CERT_OVERHEAD = 500, HELLO = 100, FIN = 36, PKT = 1460, WINDOW = 10 * PKT;
  function budget(k, s) {
    const K = KEX[k], S = SIG[s];
    const parts = [
      ['ServerHello + key share', HELLO + K.server, 'kex'],
      ['Leaf certificate (key + signature)', CERT_OVERHEAD + S.pk + S.sig, 'cert'],
      ['Intermediate certificate', CERT_OVERHEAD + S.pk + S.sig, 'cert'],
      ['CertificateVerify signature', S.sig, 'sig'],
      ['Finished', FIN, 'fin'],
    ];
    const total = parts.reduce(function (t, p) { return t + p[1]; }, 0);
    return { parts: parts, total: total, packets: Math.ceil(total / PKT), client: 250 + K.client };
  }
  function mount(host) {
    const el = window.Course.el;
    const kSel = el('select', { 'aria-label': 'Key exchange' }), sSel = el('select', { 'aria-label': 'Signature algorithm' });
    Object.keys(KEX).forEach(function (k) { kSel.appendChild(el('option', { value: k, text: KEX[k].label })); });
    Object.keys(SIG).forEach(function (k) { sSel.appendChild(el('option', { value: k, text: SIG[k].label })); });
    kSel.value = 'hybrid'; sSel.value = 'ecdsa';
    host.appendChild(el('div', { class: 'widget-controls' }, [el('label', null, ['Key exchange', kSel]), el('label', null, ['Certificate signatures', sSel])]));
    const bars = el('div', { class: 'ts-bars' });
    host.appendChild(bars);
    const out = el('div', { class: 'widget-readout prose', 'aria-live': 'polite' });
    host.appendChild(out);
    function draw() {
      const b = budget(kSel.value, sSel.value);
      const scale = Math.max(b.total, 30000);
      bars.innerHTML = '';
      const track = el('div', { class: 'ts-track' });
      b.parts.forEach(function (p) { track.appendChild(el('span', { class: 'ts-seg ts-' + p[2], style: 'width:' + (100 * p[1] / scale).toFixed(2) + '%', title: p[0] + ': ' + p[1].toLocaleString() + ' bytes' })); });
      track.appendChild(el('span', { class: 'ts-window', style: 'left:' + (100 * WINDOW / scale).toFixed(2) + '%' }));
      bars.appendChild(track);
      bars.appendChild(el('div', { class: 'ts-scale' }, [el('span', { text: '0' }), el('span', { class: 'ts-wlabel', style: 'left:' + (100 * WINDOW / scale).toFixed(2) + '%', text: '14.6 KB: first round trip' }), el('span', { text: (scale / 1000).toFixed(0) + ' KB' })]));
      const legend = el('ul', { class: 'ts-legend' });
      b.parts.forEach(function (p) { legend.appendChild(el('li', null, [el('span', { class: 'ts-key ts-' + p[2] }), p[0] + ': ' + p[1].toLocaleString() + ' bytes'])); });
      bars.appendChild(legend);
      out.innerHTML = '';
      out.appendChild(el('div', { text: 'Your browser sends about ' + b.client.toLocaleString() + ' bytes in ClientHello. The server answers with about ' + b.total.toLocaleString() + ' bytes: ' + b.packets + ' packet' + (b.packets === 1 ? '' : 's') + '.' }));
      out.appendChild(el('span', { class: 'status', text: b.total <= WINDOW
        ? 'That fits in the first round trip.'
        : 'That is more than a server can usually send before hearing back from the browser, so the handshake needs an extra round trip: a noticeable delay on every new connection.' }));
    }
    [kSel, sSel].forEach(function (s) { s.addEventListener('change', draw); });
    draw();
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { budget: budget, WINDOW: WINDOW, PKT: PKT };
  else document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.tls-size').forEach(mount);
  });
})();

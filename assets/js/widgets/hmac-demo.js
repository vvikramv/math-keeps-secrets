/*
 * W11b: Hash vs. MAC against an attacker who changes the message.
 * Mount: <div class="hmac-demo"></div>   (needs lib/sha256.js and lib/hmac.js)
 * You send a message with (a) its plain SHA-256 hash, (b) its HMAC tag under a shared key.
 * The attacker edits the message in transit and recomputes the plain hash, but can't
 * recompute the tag without the key.
 */
(function () {
  'use strict';
  function mount(host) {
    const el = window.Course.el;
    const msg = el('input', { type: 'text', value: 'Pay $20 to account 1234', size: '30', 'aria-label': 'Your message' });
    const key = el('input', { type: 'text', value: 'k3y-from-the-handshake', size: '24', 'aria-label': 'Shared key' });
    const evil = el('input', { type: 'text', value: 'Pay $2000 to account 6666', size: '30', 'aria-label': 'Attacker\'s message' });
    host.appendChild(el('div', { class: 'widget-controls' }, [
      el('label', null, ['Your message', msg]),
      el('label', null, ['Key shared with the server (from the handshake)', key]),
      el('label', null, ['Attacker replaces it with', evil]),
    ]));
    const out = el('div', { class: 'hmac-out' });
    host.appendChild(out);
    const short = function (h) { return h.slice(0, 16) + '…'; };

    function draw() {
      const H = window.sha256, M = window.hmacSha256;
      const h1 = H(msg.value), t1 = M(key.value, msg.value);
      const h2 = H(evil.value), t2check = M(key.value, evil.value);
      const same = msg.value === evil.value;
      out.innerHTML = '';
      function card(title, rows, verdict, good) {
        return el('div', { class: 'hmac-card' }, [el('h4', { text: title })].concat(rows.map(function (r) {
          return el('div', { class: 'dh-item' }, [el('span', { class: 'dh-label', text: r[0] }), el('span', { class: 'dh-val', text: r[1] })]);
        })).concat([el('div', { class: 'hmac-verdict ' + (good ? 'good' : 'bad'), text: verdict })]));
      }
      out.appendChild(card('Protected by a plain hash', [
        ['You send', '"' + msg.value + '" + SHA-256 ' + short(h1)],
        ['Attacker sends', '"' + evil.value + '" + SHA-256 ' + short(h2) + ' (recomputed)'],
        ['Server recomputes SHA-256 of what arrived', short(h2)],
      ], same ? 'Unchanged message: accepted.' : 'Hashes match, so the server accepts the forged message.', same));
      out.appendChild(card('Protected by HMAC with the shared key', [
        ['You send', '"' + msg.value + '" + tag ' + short(t1)],
        ['Attacker sends', '"' + evil.value + '" + tag ' + short(t1) + ' (can\'t make a new one without the key)'],
        ['Server recomputes HMAC of what arrived', short(t2check)],
      ], same ? 'Unchanged message: tags match, accepted.' : 'Tags don\'t match, so the server rejects it.', true));
    }
    [msg, key, evil].forEach(function (i) { i.addEventListener('input', draw); });
    draw();
  }
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.hmac-demo').forEach(mount);
  });
})();

/*
 * W1: Frequency-analysis cracker for a substitution cipher.
 * Mount: <div class="freq-crack" data-cipher="..." data-key="26 letters: plaintext A..Z -> ciphertext"></div>
 * Shows ciphertext letter frequencies next to typical English frequencies, lets the
 * reader assign guesses, and displays the partial decryption under each letter.
 * Guesses are saved in localStorage so the puzzle can be finished across sessions.
 */
(function () {
  'use strict';
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  // Approximate letter frequencies in English text, percent.
  const ENGLISH = { E: 12.7, T: 9.1, A: 8.2, O: 7.5, I: 7.0, N: 6.7, S: 6.3, H: 6.1, R: 6.0, D: 4.3, L: 4.0, C: 2.8, U: 2.8,
    M: 2.4, W: 2.4, F: 2.2, G: 2.0, Y: 2.0, P: 1.9, B: 1.5, V: 1.0, K: 0.8, J: 0.15, X: 0.15, Q: 0.1, Z: 0.07 };
  const SVG = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }

  function barChart(title, entries, maxPct) {
    // entries: [[letter, pct], ...] already sorted
    const W = 380, H = 150, l = 6, b = 22, t = 24;
    const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': title + ': ' + entries.slice(0, 8).map(function (e) { return e[0] + ' ' + e[1].toFixed(1) + '%'; }).join(', ') });
    svg.appendChild(svgEl('text', { x: l, y: 14, 'font-size': '12', 'font-weight': '600' }, title));
    const bw = (W - l * 2) / entries.length;
    entries.forEach(function (e, i) {
      const h = (H - b - t) * e[1] / maxPct;
      const x = l + i * bw;
      svg.appendChild(svgEl('rect', { x: x + 2, y: H - b - h, width: bw - 4, height: Math.max(h, 0.5), rx: 2, fill: 'var(--accent)', 'fill-opacity': '0.85' }));
      svg.appendChild(svgEl('text', { x: x + bw / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': '12', 'font-family': 'var(--font-mono)' }, e[0]));
    });
    return svg;
  }

  function mount(host) {
    const el = window.Course.el;
    const cipher = host.dataset.cipher;
    const key = host.dataset.key;                 // key[i] = ciphertext letter for plaintext A[i]
    const solution = {};                          // ciphertext letter -> plaintext letter
    A.split('').forEach(function (p, i) { solution[key[i]] = p; });
    const storeKey = 'freq-crack:' + cipher.slice(0, 24);

    // Counts
    const counts = {};
    let total = 0;
    for (const c of cipher) if (A.includes(c)) { counts[c] = (counts[c] || 0) + 1; total++; }
    const present = Object.keys(counts).sort(function (x, y) { return counts[y] - counts[x] || (x < y ? -1 : 1); });

    let guesses = {};
    try { guesses = JSON.parse(localStorage.getItem(storeKey)) || {}; } catch (e) { guesses = {}; }
    function persist() { try { localStorage.setItem(storeKey, JSON.stringify(guesses)); } catch (e) { /* ignore */ } }

    // ----- Frequency charts -----
    const cipherEntries = present.map(function (c) { return [c, 100 * counts[c] / total]; });
    const englishEntries = Object.keys(ENGLISH).map(function (c) { return [c, ENGLISH[c]]; });
    const maxPct = Math.max(cipherEntries[0][1], 12.7);
    const charts = el('div', { class: 'freq-charts' });
    charts.appendChild(barChart('Letters in this ciphertext, most common first', cipherEntries, maxPct));
    charts.appendChild(barChart('Letters in typical English, most common first', englishEntries, maxPct));
    host.appendChild(charts);

    // ----- Guess grid -----
    const grid = el('div', { class: 'freq-grid', role: 'group', 'aria-label': 'Your guesses: plaintext letter for each ciphertext letter' });
    const inputs = {};
    present.forEach(function (c) {
      const inp = el('input', { type: 'text', maxlength: '1', autocomplete: 'off', autocapitalize: 'characters', 'aria-label': 'Plaintext guess for ciphertext ' + c + ' (appears ' + counts[c] + ' times)' });
      inp.value = guesses[c] || '';
      inp.addEventListener('input', function () {
        const v = inp.value.toUpperCase().replace(/[^A-Z]/g, '');
        inp.value = v;
        if (v) guesses[c] = v; else delete guesses[c];
        persist();
        draw();
        if (v) { // jump to the next empty box
          const idx = present.indexOf(c);
          for (let j = 1; j < present.length; j++) {
            const nx = present[(idx + j) % present.length];
            if (!inputs[nx].value) { inputs[nx].focus(); break; }
          }
        }
      });
      inputs[c] = inp;
      grid.appendChild(el('label', { class: 'freq-cell' }, [
        el('span', { class: 'freq-c', text: c }),
        el('span', { class: 'freq-n', text: String(counts[c]) }),
        inp,
      ]));
    });
    host.appendChild(el('p', { class: 'freq-help', text: 'Each box is a ciphertext letter (with how many times it appears). Type the plaintext letter you think it stands for.' }));
    host.appendChild(grid);

    // ----- Buttons and status -----
    const hintBtn = el('button', { type: 'button', class: 'secondary', text: 'Hint: reveal one letter' });
    const clearBtn = el('button', { type: 'button', class: 'secondary', text: 'Clear all guesses' });
    const status = el('div', { class: 'freq-status', 'aria-live': 'polite' });
    host.appendChild(el('div', { class: 'widget-controls', style: 'margin-top:0.8rem' }, [el('div', { class: 'buttons' }, [hintBtn, clearBtn])]));
    host.appendChild(status);

    hintBtn.addEventListener('click', function () {
      const c = present.find(function (x) { return guesses[x] !== solution[x]; });
      if (!c) return;
      guesses[c] = solution[c];
      inputs[c].value = solution[c];
      persist();
      draw();
    });
    clearBtn.addEventListener('click', function () {
      if (!confirm('Clear all your guesses?')) return;
      guesses = {};
      present.forEach(function (c) { inputs[c].value = ''; });
      persist();
      draw();
    });

    // ----- Interlinear text -----
    const text = el('div', { class: 'freq-text', 'aria-label': 'Ciphertext with your decryption underneath' });
    host.appendChild(text);

    function draw() {
      // Duplicate guesses (two ciphertext letters given the same plaintext letter)
      const used = {};
      Object.keys(guesses).forEach(function (c) { (used[guesses[c]] = used[guesses[c]] || []).push(c); });
      present.forEach(function (c) {
        const dup = guesses[c] && used[guesses[c]].length > 1;
        inputs[c].parentNode.classList.toggle('dup', !!dup);
      });

      text.innerHTML = '';
      cipher.split(' ').forEach(function (word) {
        const w = el('span', { class: 'freq-word' });
        for (const ch of word) {
          if (A.includes(ch)) {
            const g = guesses[ch];
            w.appendChild(el('span', { class: 'freq-pair' }, [
              el('span', { class: 'freq-ct', text: ch }),
              el('span', { class: 'freq-pt' + (g ? '' : ' empty'), text: g ? g : '·' }),
            ]));
          } else {
            w.appendChild(el('span', { class: 'freq-pair punct' }, [el('span', { class: 'freq-ct', text: ch }), el('span', { class: 'freq-pt', text: ch })]));
          }
        }
        text.appendChild(w);
      });

      const correct = present.filter(function (c) { return guesses[c] === solution[c]; }).length;
      const guessed = Object.keys(guesses).length;
      const dups = Object.keys(used).filter(function (p) { return used[p].length > 1; });
      let msg = guessed + ' of ' + present.length + ' letters guessed.';
      if (dups.length) msg += ' Two ciphertext letters can’t stand for the same plaintext letter: check ' + dups.map(function (p) { return used[p].join(' and ') + ' (both ' + p + ')'; }).join('; ') + '.';
      if (correct === present.length) msg = 'Solved: every letter is correct. Read the message: it is a true story.';
      status.textContent = msg;
      status.classList.toggle('solved', correct === present.length);
    }
    draw();
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.freq-crack').forEach(mount);
  });
})();

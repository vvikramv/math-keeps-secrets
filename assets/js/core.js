/*
 * core.js: course map, navigation, progress tracking, math rendering, quiz engine.
 *
 * Every page sets on <body>:
 *   data-root    relative path to the course root, e.g. "../../"
 *   data-lesson  (lesson pages only) the lesson id, e.g. "2.1"
 */
(function () {
  'use strict';

  // ------------------------------------------------------------------
  // Course map: single source of truth for the dashboard and lesson nav.
  // A lesson with a `path` is available; without one it shows "coming soon".
  // ------------------------------------------------------------------
  const COURSE = [
    { id: '0', title: 'Why should you care?', desc: 'Break a secret message, and see why hiding the method is not security.', lessons: [
      { id: '0.1', title: 'Break a secret message', path: 'modules/0-hook/lesson-0.1.html' },
    ]},
    { id: '1', title: 'What is cryptography for?', desc: 'The goals of security, where data needs protecting, and the basic tools.', lessons: [
      { id: '1.1', title: 'The security goals', path: 'modules/1-concepts/lesson-1.1.html' },
      { id: '1.2', title: 'Data at rest and in transit', path: 'modules/1-concepts/lesson-1.2.html' },
      { id: '1.3', title: 'Symmetric and asymmetric encryption', path: 'modules/1-concepts/lesson-1.3.html' },
      { id: '1.4', title: 'Hashing: fingerprints, not locks', path: 'modules/1-concepts/lesson-1.4.html' },
    ]},
    { id: '2', title: 'The math toolkit', desc: 'Modular arithmetic, primes, inverses and the difference between easy and hard problems.', lessons: [
      { id: '2.1', title: 'Clock math', path: 'modules/2-math-toolkit/lesson-2.1.html' },
      { id: '2.2', title: 'Primes and the greatest common divisor', path: 'modules/2-math-toolkit/lesson-2.2.html' },
      { id: '2.3', title: 'Modular inverses', path: 'modules/2-math-toolkit/lesson-2.3.html' },
      { id: '2.4', title: 'Fast exponentiation', path: 'modules/2-math-toolkit/lesson-2.4.html' },
      { id: '2.5', title: 'Fermat’s and Euler’s theorems', path: 'modules/2-math-toolkit/lesson-2.5.html' },
      { id: '2.6', title: 'Easy problems and hard problems', path: 'modules/2-math-toolkit/lesson-2.6.html' },
    ]},
    { id: '3', title: 'Dissecting HTTPS', desc: 'What actually happens when you open a secure website, one piece of math at a time.', lessons: [
      { id: '3.0', title: 'The handshake, end to end', path: 'modules/3-https/lesson-3.0.html' },
      { id: '3.1', title: 'Agreeing on a secret in public: Diffie–Hellman', path: 'modules/3-https/lesson-3.1.html' },
      { id: '3.2', title: 'Elliptic curves', path: 'modules/3-https/lesson-3.2.html' },
      { id: '3.3', title: 'RSA, signatures and certificates', path: 'modules/3-https/lesson-3.3.html' },
      { id: '3.4', title: 'Encrypting the data: AES', path: 'modules/3-https/lesson-3.4.html' },
      { id: '3.5', title: 'Hashes, MACs and the birthday paradox', path: 'modules/3-https/lesson-3.5.html' },
      { id: '3.6', title: 'Putting it all together', path: 'modules/3-https/lesson-3.6.html' },
    ]},
    { id: '4', title: 'The quantum threat', desc: 'What quantum computers break, what they don’t, and where AI fits in.', lessons: [
      { id: '4.1', title: 'What a quantum computer changes', path: 'modules/4-quantum/lesson-4.1.html' },
      { id: '4.2', title: 'Shor’s algorithm', path: 'modules/4-quantum/lesson-4.2.html' },
      { id: '4.3', title: 'Grover’s algorithm', path: 'modules/4-quantum/lesson-4.3.html' },
      { id: '4.4', title: 'Harvest now, decrypt later', path: 'modules/4-quantum/lesson-4.4.html' },
      { id: '4.5', title: 'AI and cryptography', path: 'modules/4-quantum/lesson-4.5.html' },
    ]},
    { id: '5', title: 'Post-quantum cryptography', desc: 'New hard problems built from lattices and noise, and the standards already in use.', lessons: [
      { id: '5.1', title: 'What makes a problem quantum-hard?', path: 'modules/5-post-quantum/lesson-5.1.html' },
      { id: '5.2', title: 'Lattices', path: 'modules/5-post-quantum/lesson-5.2.html' },
      { id: '5.3', title: 'Learning With Errors', path: 'modules/5-post-quantum/lesson-5.3.html' },
      { id: '5.4', title: 'The new standards', path: 'modules/5-post-quantum/lesson-5.4.html' },
      { id: '5.5', title: 'Migrating the internet', path: 'modules/5-post-quantum/lesson-5.5.html' },
    ]},
    { id: '6', title: 'The big picture', desc: 'One map of everything, a capstone, and where to go next.', lessons: [
      { id: '6.1', title: 'The map', path: 'modules/6-big-picture/lesson-6.1.html' },
      { id: '6.2', title: 'Capstone: build a mini-HTTPS', path: 'modules/6-big-picture/lesson-6.2.html' },
      { id: '6.3', title: 'Areas to explore', path: 'modules/6-big-picture/lesson-6.3.html' },
    ]},
  ];

  const ALL_LESSONS = [];
  COURSE.forEach(function (m) { m.lessons.forEach(function (l) { l.module = m; ALL_LESSONS.push(l); }); });

  function findLesson(id) { return ALL_LESSONS.find(function (l) { return l.id === id; }); }

  // ------------------------------------------------------------------
  // Progress (localStorage). Fails quietly if storage is unavailable.
  // Shape: { lessons: { "2.1": { complete: bool, quiz: { answers: {qid: bool}, total: n } } } }
  // ------------------------------------------------------------------
  const STORE_KEY = 'math-keeps-secrets-progress-v1';

  const Progress = {
    available: (function () {
      try { const k = '__t'; localStorage.setItem(k, k); localStorage.removeItem(k); return true; }
      catch (e) { return false; }
    })(),
    load: function () {
      if (!this.available) return { lessons: {} };
      try { return JSON.parse(localStorage.getItem(STORE_KEY)) || { lessons: {} }; }
      catch (e) { return { lessons: {} }; }
    },
    save: function (data) {
      if (!this.available) return;
      try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
    },
    lesson: function (id) { return this.load().lessons[id] || {}; },
    update: function (id, fn) {
      const data = this.load();
      data.lessons[id] = data.lessons[id] || {};
      fn(data.lessons[id]);
      this.save(data);
    },
    reset: function () {
      if (!this.available) return;
      localStorage.removeItem(STORE_KEY);
      // Widgets that save their own state (e.g. the cipher puzzle) use these prefixes.
      // review: is the reviewers' mode (see Review below), so a reset also turns it off.
      Object.keys(localStorage).forEach(function (k) {
        if (k.indexOf('freq-crack:') === 0 || k.indexOf('review:') === 0) localStorage.removeItem(k);
      });
    },
  };

  // ------------------------------------------------------------------
  // Review mode, for course reviewers (off by default; notes are not in the published site).
  // Lessons contain <aside class="review-note" id="rn-..." data-kind="...">.
  // They are hidden by CSS unless <html> has class "review-mode".
  // Turn on with ?review in the address (remembered), off with ?review=off.
  // ------------------------------------------------------------------
  const REVIEW_KEY = 'review:on';
  const Review = {
    on: (function () {
      let on = false;
      try {
        const q = new URLSearchParams(location.search);
        if (q.has('review')) {
          if (q.get('review') === 'off') localStorage.removeItem(REVIEW_KEY);
          else localStorage.setItem(REVIEW_KEY, '1');
        }
        on = localStorage.getItem(REVIEW_KEY) === '1';
      } catch (e) { on = /[?&]review(=(?!off)|&|$)/.test(location.search); }
      if (on) document.documentElement.classList.add('review-mode');
      return on;
    })(),
  };

  const REVIEW_KINDS = { fact: 'Fact check', judgment: 'Judgment call', tone: 'Tone', pedagogy: 'Teaching choice', consistency: 'Consistency' };

  function decorateReviewNotes() {
    const notes = document.querySelectorAll('aside.review-note');
    notes.forEach(function (n, i) {
      const kind = REVIEW_KINDS[n.getAttribute('data-kind')] || 'Review';
      n.insertBefore(el('span', { class: 'callout-title', text: 'Review note ' + (i + 1) + ' · ' + kind }), n.firstChild);
    });
    if (!Review.on || !document.body.getAttribute('data-lesson')) return;
    const bar = el('div', { class: 'review-bar', role: 'status' }, [
      el('span', { text: 'Review mode · ' + notes.length + ' note' + (notes.length === 1 ? '' : 's') + ' on this page' }),
    ]);
    if (notes.length) {
      const next = el('button', { type: 'button', class: 'secondary', text: 'Next note' });
      let at = -1;
      next.addEventListener('click', function () {
        at = (at + 1) % notes.length;
        notes[at].scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      bar.appendChild(next);
    }
    const off = el('a', { href: location.pathname + '?review=off' + location.hash, text: 'Turn off' });
    bar.appendChild(off);
    document.body.appendChild(bar);
    // Links from the review checklist end in #rn-...; the note was hidden when the
    // browser first tried to scroll to it, so scroll again now that it's visible.
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (target) setTimeout(function () { target.scrollIntoView({ block: 'center' }); }, 50);
  }

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'html') node.innerHTML = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return node;
  }

  function renderMath(root) {
    if (typeof window.renderMathInElement !== 'function') return;
    window.renderMathInElement(root, {
      delimiters: [
        { left: '\\[', right: '\\]', display: true },
        { left: '\\(', right: '\\)', display: false },
      ],
      throwOnError: false,
    });
  }

  function rootPath() { return document.body.getAttribute('data-root') || ''; }

  // ------------------------------------------------------------------
  // Dashboard
  // ------------------------------------------------------------------
  function renderDashboard(container) {
    const data = Progress.load();
    const root = rootPath();
    const available = ALL_LESSONS.filter(function (l) { return l.path; });
    const done = ALL_LESSONS.filter(function (l) { return (data.lessons[l.id] || {}).complete; });

    // Summary bar
    const summary = document.getElementById('progress-summary');
    if (summary) {
      const pct = Math.round(100 * done.length / ALL_LESSONS.length);
      const next = available.find(function (l) { return !(data.lessons[l.id] || {}).complete; });
      summary.innerHTML = '';
      summary.appendChild(el('span', { text: done.length + ' of ' + ALL_LESSONS.length + ' lessons complete' }));
      const bar = el('div', { class: 'progress-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct), 'aria-label': 'Course progress' }, [el('span')]);
      bar.firstChild.style.width = pct + '%';
      summary.appendChild(bar);
      if (next) summary.appendChild(el('a', { class: 'button', href: root + next.path, text: (done.length ? 'Continue: ' : 'Start: ') + next.id + ' ' + next.title }));
      if (!Progress.available) summary.appendChild(el('span', { class: 'quiz-hint', text: 'Progress can’t be saved in this browser (local storage is blocked).' }));
    }

    container.innerHTML = '';
    COURSE.forEach(function (m) {
      const list = el('ul', { class: 'lesson-list' });
      m.lessons.forEach(function (l) {
        const p = data.lessons[l.id] || {};
        let badge = null;
        if (p.complete) badge = el('span', { class: 'badge done', text: '✓ Complete' });
        if (p.quiz && p.quiz.total) {
          const score = Object.values(p.quiz.answers || {}).filter(Boolean).length;
          const answered = Object.keys(p.quiz.answers || {}).length;
          if (answered) badge = el('span', { class: 'badge' + (p.complete ? ' done' : ''), text: (p.complete ? '✓ ' : '') + 'Quiz ' + score + '/' + p.quiz.total });
        }
        if (!l.path) badge = el('span', { class: 'badge', text: 'Coming soon' });
        const title = l.path
          ? el('a', { class: 'ltitle', href: root + l.path, text: l.title })
          : el('span', { class: 'ltitle soon', text: l.title });
        list.appendChild(el('li', null, [el('span', { class: 'lid', text: l.id }), title, badge]));
      });
      container.appendChild(el('section', { class: 'module-card', id: 'module-' + m.id, 'aria-labelledby': 'mod-' + m.id }, [
        el('div', { class: 'module-num', text: 'Module ' + m.id }),
        el('h2', { id: 'mod-' + m.id, text: m.title }),
        el('p', { class: 'module-desc', text: m.desc }),
        list,
      ]));
    });

    const resetBtn = document.getElementById('reset-progress');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      if (confirm('Erase all saved progress and quiz answers?')) { Progress.reset(); renderDashboard(container); }
    });
  }

  // ------------------------------------------------------------------
  // Lesson footer: prev / mark complete / next
  // ------------------------------------------------------------------
  function renderLessonFooter(lessonId) {
    const footer = document.getElementById('lesson-footer');
    if (!footer) return;
    const root = rootPath();
    const idx = ALL_LESSONS.findIndex(function (l) { return l.id === lessonId; });
    const prev = ALL_LESSONS[idx - 1], next = ALL_LESSONS[idx + 1];

    function navLink(lesson, cls, arrowFirst) {
      if (!lesson) return el('span', { class: cls });
      const label = (arrowFirst ? '← ' : '') + lesson.id + ' ' + lesson.title + (arrowFirst ? '' : ' →');
      if (!lesson.path) return el('span', { class: cls + ' disabled', text: label + ' (coming soon)' });
      return el('a', { class: cls, href: root + lesson.path, text: label });
    }

    const btn = el('button', { type: 'button' });
    function paint() {
      const complete = !!Progress.lesson(lessonId).complete;
      btn.textContent = complete ? '✓ Lesson complete' : 'Mark lesson complete';
      btn.className = complete ? 'secondary' : '';
      btn.setAttribute('aria-pressed', complete ? 'true' : 'false');
    }
    btn.addEventListener('click', function () {
      Progress.update(lessonId, function (p) { p.complete = !p.complete; });
      paint();
    });
    paint();

    footer.innerHTML = '';
    footer.appendChild(navLink(prev, 'prev', true));
    footer.appendChild(btn);
    footer.appendChild(navLink(next, 'next', false));
  }

  // ------------------------------------------------------------------
  // Quiz engine
  //   <section class="quiz" data-quiz-id="2.1">
  //     <script type="application/json" class="quiz-data">[ ...questions ]</script>
  //   </section>
  // Question: { id, type: "mc"|"numeric", prompt, choices?, correct (index | number), explanation }
  // First answer counts; feedback and the explanation appear immediately.
  // ------------------------------------------------------------------
  function parseIntStrict(s) {
    const t = String(s).trim().replace(/−/g, '-');
    return /^-?\d+$/.test(t) ? parseInt(t, 10) : null;
  }

  function renderQuiz(section) {
    const quizId = section.getAttribute('data-quiz-id');
    const dataNode = section.querySelector('script.quiz-data');
    if (!dataNode) return;
    let questions;
    try { questions = JSON.parse(dataNode.textContent); }
    catch (e) { section.appendChild(el('p', { class: 'quiz-hint', text: 'Quiz data could not be loaded.' })); return; }

    const host = el('div', { class: 'quiz-body' });
    section.appendChild(host);
    const summary = el('div', { class: 'quiz-summary', 'aria-live': 'polite' });

    function saved() { return ((Progress.lesson(quizId).quiz || {}).answers) || {}; }

    function record(qid, correct) {
      Progress.update(quizId, function (p) {
        p.quiz = p.quiz || { answers: {} };
        p.quiz.total = questions.length;
        if (!(qid in p.quiz.answers)) p.quiz.answers[qid] = correct;
      });
      paintSummary();
    }

    function paintSummary() {
      const answers = saved();
      const answered = Object.keys(answers).length;
      const score = Object.values(answers).filter(Boolean).length;
      summary.innerHTML = '';
      if (answered < questions.length) {
        summary.appendChild(el('span', { text: answered + ' of ' + questions.length + ' answered.' }));
      } else {
        summary.appendChild(el('strong', { text: 'Score: ' + score + ' / ' + questions.length + '. ' }));
        summary.appendChild(el('span', { text: score === questions.length ? 'Every question correct.' : 'Reread the explanations for any you missed, then try again.' }));
      }
      if (answered) {
        const reset = el('button', { type: 'button', class: 'secondary', text: 'Reset quiz' });
        reset.addEventListener('click', function () {
          Progress.update(quizId, function (p) { if (p.quiz) p.quiz.answers = {}; });
          host.innerHTML = '';
          build();
        });
        summary.appendChild(reset);
      }
    }

    function build() {
      const prior = saved();
      questions.forEach(function (q, i) {
        const box = el('div', { class: 'quiz-question', id: 'q-' + q.id });
        box.appendChild(el('div', { class: 'q-num', text: 'Question ' + (i + 1) + (q.type === 'numeric' ? ' · compute it' : '') }));
        box.appendChild(el('div', { class: 'q-prompt', html: q.prompt }));
        const feedback = el('div', { class: 'quiz-feedback', 'aria-live': 'polite' });
        const hint = el('div', { class: 'quiz-hint', 'aria-live': 'polite' });
        const checkBtn = el('button', { type: 'button', text: 'Check' });
        let lockControls;

        function showFeedback(correct) {
          feedback.className = 'quiz-feedback show ' + (correct ? 'correct' : 'incorrect');
          feedback.innerHTML = '';
          feedback.appendChild(el('span', { class: 'verdict', text: correct ? 'Correct.' : 'Not quite.' }));
          feedback.appendChild(el('div', { html: q.explanation }));
          renderMath(feedback);
          checkBtn.disabled = true;
          lockControls();
        }

        if (q.type === 'mc') {
          const fs = el('fieldset', { 'aria-label': 'Question ' + (i + 1) + ' choices' });
          const inputs = q.choices.map(function (c, ci) {
            const input = el('input', { type: 'radio', name: 'quiz-' + quizId + '-' + q.id, value: String(ci) });
            const label = el('label', { class: 'choice' }, [input, el('span', { html: c })]);
            fs.appendChild(label);
            return input;
          });
          box.appendChild(fs);
          lockControls = function () {
            inputs.forEach(function (inp, ci) {
              inp.disabled = true;
              if (ci === q.correct) inp.parentNode.classList.add('is-correct');
              else if (inp.checked) inp.parentNode.classList.add('is-wrong');
            });
          };
          checkBtn.addEventListener('click', function () {
            const chosen = inputs.findIndex(function (inp) { return inp.checked; });
            if (chosen < 0) { hint.textContent = 'Choose an answer first.'; return; }
            hint.textContent = '';
            const correct = chosen === q.correct;
            record(q.id, correct);
            showFeedback(correct);
          });
          box.appendChild(el('div', null, [checkBtn]));
          if (q.id in prior) {
            // Restore: we don't store which option was chosen, only correctness.
            if (prior[q.id]) inputs[q.correct].checked = true;
            showFeedback(prior[q.id]);
          }
        } else {
          const input = el('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', 'aria-label': 'Your answer', size: '8' });
          const row = el('div', { class: 'numeric-row' }, [input, checkBtn]);
          box.appendChild(row);
          lockControls = function () { input.disabled = true; };
          function check() {
            const v = parseIntStrict(input.value);
            if (v === null) { hint.textContent = 'Enter a whole number.'; return; }
            hint.textContent = '';
            const correct = v === q.correct;
            record(q.id, correct);
            showFeedback(correct);
          }
          checkBtn.addEventListener('click', check);
          input.addEventListener('keydown', function (e) { if (e.key === 'Enter') check(); });
          if (q.id in prior) {
            if (prior[q.id]) input.value = String(q.correct);
            showFeedback(prior[q.id]);
          }
        }
        box.appendChild(hint);
        box.appendChild(feedback);
        host.appendChild(box);
      });
      host.appendChild(summary);
      paintSummary();
      renderMath(host);
    }

    build();
  }

  // ------------------------------------------------------------------
  // Boot
  // ------------------------------------------------------------------
  // ------------------------------------------------------------------
  // Site chrome: "About" link (top right) and footer on every course page.
  // Pages with body.guide (an unpublished companion) are left alone.
  // ------------------------------------------------------------------
  const BLOG_URL = 'https://coachviksapproach.com';
  // Public feedback channels. FORM_URL is a Google Forms pre-filled link containing the
  // token LESSON, which is replaced by the current lesson id; leave '' to hide the form link.
  const REPO_URL = 'https://github.com/vvikramv/math-keeps-secrets';
  const FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSekJ5tOpqlKK5v-aTnbrqgjVy25iLG05DCyj3mShus-5F2oDg/viewform?usp=pp_url&entry.1405908667=LESSON';
  // Set by tools/build-public.js when the public site is built ('' in the working copy).
  const SITE_UPDATED = '26 December 2026';
  // Anonymous visit counter (GoatCounter), set only by tools/build-public.js for the public site,
  // so local copies never count. One image request per page view: the page path, title, referrer
  // and screen width. No cookies, nothing stored. Skipped when the browser asks not to be tracked.
  const COUNTER_URL = 'https://mathkeepssecrets.goatcounter.com/count';
  function countVisit() {
    if (!COUNTER_URL || location.protocol !== 'https:') return;
    if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl) return;
    // Same switch as GoatCounter's own script: open any page with #toggle-goatcounter to stop (or
    // restart) counting this browser's visits. It's remembered for the whole site in this browser.
    try {
      if (location.hash === '#toggle-goatcounter') {
        const off = localStorage.getItem('skipgc') === 't';
        if (off) localStorage.removeItem('skipgc'); else localStorage.setItem('skipgc', 't');
        alert(off ? 'Visits from this browser will be counted again.' : 'Visits from this browser will no longer be counted.');
      }
      if (localStorage.getItem('skipgc') === 't') return;
    } catch (e) { /* storage blocked: just count */ }
    const q = { p: location.pathname, t: document.title, r: document.referrer, s: String(screen.width), rnd: Math.random().toString(36).slice(2) };
    new Image().src = COUNTER_URL + '?' + Object.keys(q).map(function (k) { return k + '=' + encodeURIComponent(q[k]); }).join('&');
  }
  function renderChrome() {
    if (document.body.classList.contains('guide')) return;
    const root = rootPath();
    const inner = document.querySelector('.site-header .inner');
    if (inner && !inner.querySelector('.site-nav')) {
      // "Modules" drop-down: each entry jumps to that module's card on the course home page.
      const here = (findLesson(document.body.getAttribute('data-lesson') || '') || {}).module;
      const menu = el('div', { class: 'nav-menu-list', role: 'menu' });
      COURSE.forEach(function (m) {
        const built = m.lessons.some(function (l) { return l.path; });
        menu.appendChild(el('a', { class: 'nav-menu-item' + (here === m ? ' current' : ''), role: 'menuitem', href: root + 'index.html#module-' + m.id }, [
          el('span', { class: 'nav-mod-title', text: 'Module ' + m.id + ' · ' + m.title + (built ? '' : ' (coming soon)') }),
          el('span', { class: 'nav-mod-desc', text: m.desc }),
        ]));
      });
      const details = el('details', { class: 'nav-menu' }, [el('summary', { text: 'Modules' }), menu]);
      document.addEventListener('click', function (e) { if (details.open && !details.contains(e.target)) details.open = false; });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && details.open) { details.open = false; details.querySelector('summary').focus(); } });
      menu.addEventListener('click', function () { details.open = false; });
      const page = location.pathname.split('/').pop() || 'index.html';
      const link = function (href, text) { return el('a', { class: 'nav-link' + (page === href ? ' current' : ''), href: root + href, text: text }); };
      inner.appendChild(el('nav', { class: 'site-nav', 'aria-label': 'Site' }, [link('index.html', 'Home'), details, link('about.html', 'About')]));
    }
    // Keep anchor jumps clear of the sticky header, whatever height it wraps to.
    const hdr = document.querySelector('.site-header');
    if (hdr) {
      const pad = function () { document.documentElement.style.scrollPaddingTop = (hdr.offsetHeight + 12) + 'px'; };
      pad(); window.addEventListener('resize', pad);
    }
    if (!document.querySelector('footer.site-footer')) {
      const lid = document.body.getAttribute('data-lesson') || '';
      const issue = REPO_URL + '/issues/new?template=feedback.yml' + (lid ? '&lesson=' + encodeURIComponent(lid) + '&title=' + encodeURIComponent('[Lesson ' + lid + '] ') : '');
      const fb = el('div', { class: 'footer-feedback' }, [
        el('span', { class: 'beta-badge', text: 'Beta' }), ' ',
        (lid ? 'Spotted an error or something unclear in this lesson? ' : 'Spotted an error or something unclear? '),
        el('a', { href: issue, text: 'Report it on GitHub' }),
      ]);
      if (FORM_URL) { fb.appendChild(document.createTextNode(' or ')); fb.appendChild(el('a', { href: FORM_URL.replace('LESSON', encodeURIComponent(lid || 'general')), text: 'use the feedback form (no account needed)' })); }
      fb.appendChild(document.createTextNode('.' + (SITE_UPDATED ? ' Last updated ' + SITE_UPDATED + '.' : '')));
      document.body.appendChild(el('footer', { class: 'site-footer' }, [el('div', { class: 'inner' }, [
        fb,
        el('span', null, ['Built with ', el('a', { href: 'https://claude.com/claude-code', text: 'Claude Code' }), ' by Coach Vik ', el('a', { href: BLOG_URL, text: 'coachviksapproach.com' })]),
      ])]));
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    renderChrome();
    countVisit();
    renderMath(document.querySelector('main') || document.body);

    const dash = document.getElementById('course-map');
    if (dash) {
      renderDashboard(dash);
      // The cards didn't exist when the browser tried to follow #module-N, so scroll now.
      const target = location.hash && document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView();
    }

    const lessonId = document.body.getAttribute('data-lesson');
    if (lessonId) {
      const lesson = findLesson(lessonId);
      if (lesson) document.title = lesson.id + ' ' + lesson.title + ' · The Math That Keeps Secrets';
      renderLessonFooter(lessonId);
    }

    document.querySelectorAll('section.quiz[data-quiz-id]').forEach(renderQuiz);
    decorateReviewNotes();
  });

  window.Course = { COURSE: COURSE, lessons: ALL_LESSONS, Progress: Progress, Review: Review, renderMath: renderMath, el: el };
})();

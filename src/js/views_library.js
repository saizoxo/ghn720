/* ============================================================
   Offline Library: NCERT books, page reader, highlights, sticky
   notes, bookmarks, flashcards (SRS) and MCQ quiz.
   Content files live in ./library/ (manifest.js, data/, img/, search.js)
   ============================================================ */
(function () {
  'use strict';
  const N = window.NEET;
  const { $, $$, esc, fmt, ic, TODAY, addDays, fmtShort, clamp } = N;

  const LIB = () => (window.NCERT_LIB = window.NCERT_LIB || { chapters: {} });
  const man = () => (LIB().manifest || { books: [], chapters: {}, map: {}, meta: {} });
  const state = () => N.state.library;
  const HL_COLORS = [['yellow', 'Yellow'], ['green', 'Green'], ['blue', 'Blue'], ['pink', 'Pink']];
  const SUBJECTS = ['Physics', 'Chemistry', 'Biology'];
  const INTERVALS = [1, 3, 7, 16, 35, 75];

  const UI = {
    mode: 'home', bookId: null, key: null, page: 1,
    searchQ: '', searching: false, searchResults: null,
    flash: { tab: 'study', subject: 'All', dueOnly: true, cards: null, session: null, revealed: false, again: {} },
    quiz: { subject: 'All', count: 10, mode: 'practice', stage: 'setup', run: null, result: null, error: '' },
    missingMsg: ''
  };
  let sel = null, hlTimer = null, quizTimer = null, searchLoading = false, keyBound = false;

  /* ---------- small helpers ---------- */
  function subjClass(s) { return String(s || '').toLowerCase(); }
  function allChapters() { return man().books.flatMap(b => b.chapters.map(c => Object.assign({ bookId: b.id, subject: b.subject, cls: b.cls, bookLabel: b.label }, c))); }
  function bookById(id) { return man().books.find(b => b.id === id) || null; }
  function chInfo(key) { return man().chapters[key] || null; }
  function listOf(obj, key) { if (!Array.isArray(obj[key])) obj[key] = []; return obj[key]; }
  function hlFor(key) { return listOf(state().highlights, key); }
  function notesFor(key) { return listOf(state().notes, key); }
  function bmFor(key) { return listOf(state().bookmarks, key); }
  function readOf(key) { const r = state().read[key]; return r && typeof r === 'object' ? r : { max: 0, done: false, pages: 0 }; }
  function touchRead(key, page) {
    const r = state().read[key] || { max: 0, done: false, pages: 0 };
    if (page > (r.max || 0)) r.max = page;
    r.pages = Math.max(r.pages || 0, r.max || 0);
    r.ts = new Date().toISOString();
    state().read[key] = r;
    return r;
  }
  function chapterProgress(key) {
    const info = chInfo(key); if (!info) return 0;
    const r = readOf(key);
    return r.done ? 1 : clamp((r.max || 0) / Math.max(1, info.pages), 0, 1);
  }
  function annotCount(key) {
    return hlFor(key).length + notesFor(key).length + (bmFor(key).length || 0);
  }
  function shuffle(a) { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }
  function paint(scrollTop = true) { if (N.updateTopbar) N.updateTopbar(); N.renderView(); if (scrollTop) window.scrollTo(0, 0); }
  function paintKeep() { const y = window.scrollY; if (N.updateTopbar) N.updateTopbar(); N.renderView(); window.scrollTo(0, y); }
  function on(selStr, ev, fn, root) { const el = $(selStr, root || document); if (el) el.addEventListener(ev, fn); }

  /* ---------- data loading ---------- */
  function loadChapter(key) {
    return new Promise((resolve, reject) => {
      if (LIB().chapters && LIB().chapters[key]) return resolve(LIB().chapters[key]);
      const info = chInfo(key);
      if (!info) return reject(new Error('Chapter metadata missing. Is library/manifest.js present?'));
      const s = document.createElement('script');
      s.src = 'library/' + info.data;
      s.onload = () => { const d = LIB().chapters && LIB().chapters[key]; d ? resolve(d) : reject(new Error('Chapter file loaded but contained no data.')); };
      s.onerror = () => reject(new Error('Could not load library/' + info.data));
      document.head.appendChild(s);
    });
  }
  function loadSearch() {
    return new Promise((resolve, reject) => {
      if (LIB().search) return resolve(LIB().search);
      const s = document.createElement('script');
      s.src = 'library/search.js';
      s.onload = () => LIB().search ? resolve(LIB().search) : reject(new Error('Search index loaded empty.'));
      s.onerror = () => reject(new Error('Could not load library/search.js'));
      document.head.appendChild(s);
    });
  }

  /* ============================================================
     HOME
     ============================================================ */
  function libStats() {
    const chs = allChapters();
    const textChs = chs.filter(c => c.kind === 'ch');
    let hl = 0, nt = 0, bm = 0, readDone = 0, pagesSeen = 0;
    chs.forEach(c => {
      hl += hlFor(c.key).length; nt += notesFor(c.key).length; bm += bmFor(c.key).length;
      const r = readOf(c.key); if (r.done) readDone++; pagesSeen += Math.min(r.max || 0, c.pages);
    });
    const cards = allCards();
    return { chapters: textChs.length, allChapters: chs.length, pagesSeen, readDone, hl, nt, bm, cardsTotal: cards.length, cardsDue: cards.filter(isDue).length, quizTotal: allQuestions().length, annotations: hl + nt + bm };
  }

  function renderHome() {
    const m = man();
    if (!m.books || !m.books.length) {
      $('#view').innerHTML = `<div class="page-head"><div><div class="eyebrow">Library</div><h1>NCERT Library is not loaded.</h1><p class="lede">The offline library files (<code>library/manifest.js</code>, <code>library/data</code>, <code>library/img</code>) sit next to the app HTML. Open the app from the delivered folder or the Android app; a lone saved HTML copy does not include the books.</p></div></div>`;
      return;
    }
    const s = libStats();
    const lc = state().lastChapter, lcInfo = lc && chInfo(lc);
    const continueKey = lcInfo ? lc : (allChapters().find(c => chInfo(c.key)) || {}).key;
    const cInfo = continueKey && chInfo(continueKey);
    const attempts = state().quiz.attempts || [];
    const acc = attempts.length ? Math.round(attempts.reduce((a, x) => a + (x.total ? x.correct / x.total : 0), 0) / attempts.length * 100) : null;
    const recent = [];
    allChapters().forEach(c => {
      hlFor(c.key).forEach(h => recent.push({ kind: 'Highlight', key: c.key, page: h.page, text: h.text, at: h.at || '' }));
      notesFor(c.key).forEach(n => recent.push({ kind: 'Note', key: c.key, page: n.page, text: n.text, at: n.at || '' }));
    });
    recent.sort((a, b) => String(b.at).localeCompare(String(a.at)));

    $('#view').innerHTML = `
      <div class="page-head">
        <div>
          <div class="eyebrow">Offline Library · NCERT + active recall</div>
          <h1>Read the page. Mark the line. Recall it tomorrow.</h1>
          <p class="lede">All ${m.books.length} NCERT textbooks (Class XI–XII Physics, Chemistry, Biology) are bundled for offline reading, with selectable text, highlights, sticky notes, bookmarks, spaced-repetition flashcards and a verified MCQ bank. No internet needed.</p>
        </div>
        <div class="row wrap" style="gap:8px"><button class="btn" id="libCardsBtn">${ic('star', 'sm')} Flashcards <span class="tag">${s.cardsDue} due</span></button><button class="btn primary" id="libQuizBtn">${ic('target', 'sm')} Start quiz</button></div>
      </div>

      <div class="grid cols-4" style="margin-bottom:16px">
        <div class="card kpi"><div class="k-label"><span>NCERT books</span><span>${m.books.length} · ${m.meta.pages || '—'} pages</span></div><div class="k-value">${m.books.length}</div><div class="k-note">${s.chapters} chapters + answers · rationalised 2026-27 reprints</div></div>
        <div class="card kpi"><div class="k-label"><span>Chapters finished</span><span>of ${s.chapters}</span></div><div class="k-value">${s.readDone}</div><div class="n-meter meter"><i style="width:${s.chapters ? (s.readDone / s.chapters) * 100 : 0}%"></i></div><div class="k-note">${s.pagesSeen} pages visited so far</div></div>
        <div class="card kpi"><div class="k-label"><span>Your annotations</span><span>offline</span></div><div class="k-value">${s.annotations}</div><div class="k-note">${s.hl} highlights · ${s.nt} sticky notes · ${s.bm} bookmarks</div></div>
        <div class="card kpi"><div class="k-label"><span>Practice ready</span><span>cards · MCQs</span></div><div class="k-value" style="font-size:28px">${s.cardsTotal} <span style="font-size:16px;color:var(--muted)">/ ${s.quizTotal}</span></div><div class="k-note">${s.cardsDue} cards due today${acc != null ? ` · quiz avg ${acc}%` : ''}</div></div>
      </div>

      <div class="grid cols-2" style="align-items:start;margin-bottom:18px">
        <section class="card">
          <div class="card-head"><div><h3>Search inside every NCERT</h3><p>Full-text search across all books; tap a result to open the exact page</p></div></div>
          <div class="card-body">
            <form id="libSearchForm" class="lib-search-row" autocomplete="off">
              <input type="search" id="libSearch" placeholder="e.g. microsporogenesis, chemiosmotic hypothesis, hyperconjugation…" aria-label="Search NCERT text">
              <button class="btn primary" id="libSearchBtn" type="submit">${ic('search', 'sm')} Search</button>
            </form>
            <div id="libSearchOut">${renderSearchResults()}</div>
          </div>
        </section>

        <section class="card">
          <div class="card-head"><div><h3>Continue where you left off</h3><p>${cInfo ? esc(cInfo.title) : 'Start with Class XI Biology or your weakest chapter'}</p></div></div>
          <div class="card-body">
            ${cInfo ? `<div class="continue-row">
              <div class="continue-cover ${subjClass(cInfo.subject)}"><span>${esc(cInfo.subject[0])}</span><small>${esc(cInfo.cls === '11+12' ? 'XI–XII' : (cInfo.cls === '11' ? 'XI' : 'XII'))}</small></div>
              <div style="flex:1;min-width:0">
                <div class="eyebrow">${esc(cInfo.bookLabel)} · ${cInfo.subject} · Class ${esc(cInfo.cls)}</div>
                <div class="continue-title">${esc(cInfo.title)}</div>
                <div class="muted" style="font-size:12px;margin:3px 0 7px">${cInfo.pages} pages · ${Math.round(chapterProgress(cInfo.key) * 100)}% visited${annotCount(cInfo.key) ? ` · ${annotCount(cInfo.key)} annotations` : ''}</div>
                <div class="n-meter meter"><i style="width:${chapterProgress(cInfo.key) * 100}%"></i></div>
              </div>
              <button class="btn primary" data-open-ch="${cInfo.key}" data-page="${readOf(cInfo.key).max || 1}">${ic('book', 'sm')} ${readOf(cInfo.key).max ? 'Continue' : 'Open'}</button>
            </div>` : ''}
            ${recent.length ? `<div class="recent-annots"><div class="eyebrow" style="margin:12px 0 6px">Latest annotations</div>
              ${recent.slice(0, 3).map(r => { const ci = chInfo(r.key); return `<button class="recent-annot" data-open-ch="${r.key}" data-page="${r.page}"><span class="tag">${esc(r.kind)}</span><span class="ra-text">${esc(r.text.slice(0, 110))}</span><span class="ra-meta">${ci ? esc(ci.title) : ''} · p.${r.page}</span></button>`; }).join('')}
            </div>` : `<div class="note-box info" style="margin-top:12px"><b>How to use this library:</b> open a chapter, select any sentence with a long-press or drag, then highlight it, attach a sticky note, or turn it into a flashcard. Everything you mark is stored on this device and included in your JSON backup.</div>`}
          </div>
        </section>
      </div>

      <div class="section-title"><h2>NCERT bookshelf</h2><p>Latest rationalised NCERT textbooks (Reprint 2026-27) as published on ncert.nic.in. Tap a book to open its chapters.</p></div>
      <div class="lib-books">
        ${m.books.map(b => {
          const chs = b.chapters; const done = chs.filter(c => readOf(c.key).done).length;
          const pages = chs.reduce((a, c) => a + c.pages, 0);
          const prog = chs.reduce((a, c) => a + chapterProgress(c.key), 0) / Math.max(1, chs.length);
          return `<button class="lib-book subj-${subjClass(b.subject)}" data-open-book="${b.id}">
            <div class="lb-top"><span class="subj ${subjClass(b.subject)}">${esc(b.subject)}</span><span class="tag">Class ${esc(b.cls)}</span></div>
            <div class="lb-spine">${esc(b.label)}</div>
            <div class="lb-blurb">${esc(b.blurb)}</div>
            <div class="lb-stats"><span>${chs.filter(c => c.kind === 'ch').length} chapters · ${pages} pages</span><span>${done} finished</span></div>
            <div class="n-meter meter"><i style="width:${prog * 100}%"></i></div>
            <div class="lb-foot">${annotCount(b.chapters.map(c => c.key).find(k => annotCount(k)) || '') ? '' : ''}<span>${chs.reduce((a, c) => a + annotCount(c.key), 0)} annotations</span><span class="lb-open">Open ${ic('chev', 'sm')}</span></div>
          </button>`;
        }).join('')}
      </div>

      <div class="note-box info" style="margin-top:16px"><b>Scope note:</b> ${esc(m.meta.source || 'NCERT textbooks')}. These are the current rationalised NCERT books. NEET's syllabus also lists a few topics (notably <b>p-Block Elements</b> and practical chemistry) that the rationalised NCERT editions no longer print in full — use your coaching notes or an older NCERT for those, and check the Research tab's caveats. NCERT page images are the authority; extracted text is provided for search, highlights and notes and may have font-encoding glitches on a few pages.</div>
    `;

    bindHome();
  }

  function renderSearchResults() {
    if (UI.searching) return `<p class="muted" style="font-size:12px;margin-top:10px">Searching every NCERT page…</p>`;
    if (UI.searchResults === null) return `<p class="muted" style="font-size:12px;margin-top:10px;line-height:1.5">Searches all chapters and answer sections offline. Try a term from the NCERT line you are revising.</p>`;
    if (!UI.searchResults.length) return `<p class="muted" style="font-size:12px;margin-top:10px">No pages matched “${esc(UI.searchQ)}”. Check the spelling or try a shorter term.</p>`;
    return `<div class="search-results" style="margin-top:10px">${UI.searchResults.map(r => { const ci = chInfo(r.key) || {}; const i = r.text.toLowerCase().indexOf(UI.searchQ.toLowerCase()); const start = Math.max(0, i - 55), end = Math.min(r.text.length, i + UI.searchQ.length + 95); const pre = esc((start > 0 ? '…' : '') + r.text.slice(start, i)); const hit = esc(r.text.slice(i, i + UI.searchQ.length)); const post = esc(r.text.slice(i + UI.searchQ.length, end) + (end < r.text.length ? '…' : '')); return `<button class="search-hit" data-open-ch="${r.key}" data-page="${r.page}"><span class="sh-where">${esc(ci.title || r.key)} <em>· ${esc(ci.bookLabel || '')} · p.${r.page}</em></span><span class="sh-text">${pre}<mark>${hit}</mark>${post}</span></button>`; }).join('')}</div>`;
  }

  function bindHome() {
    on('#libCardsBtn', 'click', () => { UI.mode = 'flash'; UI.flash.tab = 'study'; paint(); });
    on('#libQuizBtn', 'click', () => { UI.mode = 'quiz'; UI.quiz.stage = 'setup'; paint(); });
    on('#libSearchForm', 'submit', e => { e.preventDefault(); doSearch($('#libSearch').value); });
    $$('[data-open-book]').forEach(b => b.addEventListener('click', () => openBook(b.dataset.openBook)));
    bindOpenChapter();
  }
  function bindOpenChapter(root) {
    $$('[data-open-ch]', root || document).forEach(el => el.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); openChapter(el.dataset.openCh, Number(el.dataset.page) || 1); }));
  }

  async function doSearch(q) {
    UI.searchQ = String(q || '').trim();
    if (UI.searchQ.length < 2) { UI.searchResults = []; UI.searching = false; paintKeep(); const inp = $('#libSearch'); if (inp) { inp.value = UI.searchQ; inp.focus(); } return; }
    UI.searching = true; UI.searchResults = null;
    const scroll = window.scrollY;
    paintKeep();
    try {
      await loadSearch();
      const idx = LIB().search || {}, needle = UI.searchQ.toLowerCase(), out = [];
      for (const key of Object.keys(idx)) {
        const pages = idx[key];
        for (const [pg, text] of pages) {
          const lower = text.toLowerCase(); let at = lower.indexOf(needle);
          if (at >= 0) { out.push({ key, page: pg, text }); if (out.length >= 40) break; }
        }
        if (out.length >= 40) break;
      }
      UI.searchResults = out;
    } catch (e) { UI.searchResults = []; UI.searchErr = e.message; N.toast('Search index missing. Keep library/search.js beside the app.', 'err'); }
    UI.searching = false;
    const inp = $('#libSearch'); if (inp) inp.value = UI.searchQ;
    const out = $('#libSearchOut'); if (out) out.innerHTML = renderSearchResults();
    bindOpenChapter($('#libSearchOut'));
    window.scrollTo(0, scroll);
  }

  /* ============================================================
     BOOK
     ============================================================ */
  function openBook(id) {
    UI.mode = 'book'; UI.bookId = id; state().lastBook = id; N.save();
    paint();
  }

  function renderBook() {
    const b = bookById(UI.bookId);
    if (!b) { UI.mode = 'home'; return renderHome(); }
    const chs = b.chapters;
    const done = chs.filter(c => readOf(c.key).done).length;
    const pages = chs.reduce((a, c) => a + c.pages, 0);
    const prog = chs.reduce((a, c) => a + chapterProgress(c.key), 0) / Math.max(1, chs.length);
    const firstUnread = chs.find(c => !readOf(c.key).done) || chs[0];
    $('#view').innerHTML = `
      <div class="lib-crumb"><button class="btn ghost sm" id="libBack">${ic('chev', 'sm flip')} Library</button><span class="sep">/</span><span>${esc(b.label)}</span></div>
      <div class="page-head">
        <div>
          <div class="eyebrow">${esc(b.subject)} · Class ${esc(b.cls)} · NCERT</div>
          <h1>${esc(b.label)}</h1>
          <p class="lede">${esc(b.blurb)}. ${chs.filter(c => c.kind === 'ch').length} chapters, ${pages} pages. ${done} finished · ${Math.round(prog * 100)}% visited.</p>
        </div>
        <div class="row wrap" style="gap:8px">
          <button class="btn primary" data-open-ch="${firstUnread.key}" data-page="${readOf(firstUnread.key).max || 1}">${ic('book', 'sm')} ${readOf(firstUnread.key).max ? 'Continue' : 'Start'} · ${esc(firstUnread.title.length > 26 ? firstUnread.title.slice(0, 25) + '…' : firstUnread.title)}</button>
          <button class="btn" id="bookCards">${ic('star', 'sm')} Flashcards</button>
          <button class="btn" id="bookQuiz">${ic('target', 'sm')} Quiz this subject</button>
        </div>
      </div>
      <div class="card" style="margin-bottom:16px"><div class="card-body" style="padding:14px 18px"><div class="n-meter meter"><i style="width:${prog * 100}%"></i></div><div class="muted" style="font-size:12px;margin-top:6px">${done} of ${chs.length} sections marked finished · ${annotCount(UI.key || '') ? '' : ''}${chs.reduce((a, c) => a + annotCount(c.key), 0)} annotations in this book</div></div></div>
      <div class="lib-chapters">
        ${chs.map((c, i) => {
          const r = readOf(c.key), p = chapterProgress(c.key), isRead = r.done;
          const h = hlFor(c.key).length, nt = notesFor(c.key).length, bm = bmFor(c.key).length;
          return `<button class="lib-chapter ${isRead ? 'is-done' : ''}" data-open-ch="${c.key}" data-page="${r.max || 1}">
            <span class="lc-num">${c.kind === 'answers' ? 'ANS' : String(c.num).padStart(2, '0')}</span>
            <span class="lc-main">
              <span class="lc-title">${esc(c.title)}</span>
              <span class="lc-meta">${c.pages} pages${h ? ` · ${h} highlight${h > 1 ? 's' : ''}` : ''}${nt ? ` · ${nt} note${nt > 1 ? 's' : ''}` : ''}${bm ? ` · ${bm} bookmark${bm > 1 ? 's' : ''}` : ''}${r.max ? ` · last p.${r.max}` : ''}</span>
              <span class="n-meter meter"><i style="width:${p * 100}%"></i></span>
            </span>
            <span class="lc-state">${isRead ? ic('check', 'sm') + ' Done' : p > 0 ? Math.round(p * 100) + '%' : 'Open ' + ic('chev', 'sm')}</span>
          </button>`;
        }).join('')}
      </div>`;
    on('#libBack', 'click', () => { UI.mode = 'home'; paint(); });
    on('#bookCards', 'click', () => { UI.mode = 'flash'; UI.flash.tab = 'study'; UI.flash.subject = b.subject; UI.flash.session = null; paint(); });
    on('#bookQuiz', 'click', () => { UI.mode = 'quiz'; UI.quiz.subject = b.subject; UI.quiz.stage = 'setup'; paint(); });
    bindOpenChapter();
  }

  /* ============================================================
     READER
     ============================================================ */
  function openChapter(key, page) {
    const info = chInfo(key);
    if (!info) { N.toast('Chapter not found in library manifest.', 'err'); return; }
    UI.mode = 'reader'; UI.key = key; UI.page = clamp(Number(page) || 1, 1, info.pages); UI.bookId = info.book;
    state().lastChapter = key; state().lastBook = info.book;
    touchRead(key, UI.page); N.save();
    hideHlBar();
    if (N.currentTab() !== 'library') { N.navigate('library'); return; }
    paint();
  }
  N.openLibrary = openChapter;
  N.openNCERTFor = function (chapterId, key) {
    let keys = key && chInfo(key) ? [key] : [];
    if (!keys.length && chapterId) {
      const m = man().map || {}, all = man().chapters || {};
      keys = (m[chapterId] || []).filter(k => chInfo(k));
      if (!keys.length) {
        // Fallback: a library chapter whose id or title matches the app chapter id/title.
        const ch = N.byId.get(chapterId);
        if (ch) { const t = ch.title.toLowerCase(); const hit = Object.keys(all).map(k => chInfo(k)).find(c => c && c.kind === 'ch' && c.title.toLowerCase() === t); if (hit) keys = [hit.key]; }
      }
    }
    if (!keys.length) { N.toast('No matching chapter in the current rationalised NCERT. Open Library to browse the bundled books.', 'err'); return; }
    openChapter(keys[0], 1);
  };
  // Deep-link from a lesson to the flashcard deck, pre-filtered to the subject.
  N.openFlash = function (subject) {
    UI.mode = 'flash'; UI.flash.tab = 'study'; UI.flash.session = null; UI.flash.subject = SUBJECTS.includes(subject) ? subject : 'All';
    if (N.currentTab() !== 'library') { N.navigate('library'); return; }
    paint();
  };

  function renderReader() {
    const info = chInfo(UI.key), data = LIB().chapters[UI.key];
    if (!info) { UI.mode = 'home'; return renderHome(); }
    if (!data) {
      $('#view').innerHTML = `<div class="lib-crumb"><button class="btn ghost sm" id="libBack">${ic('chev', 'sm flip')} Library</button></div><div class="card"><div class="empty">${ic('book')}<strong>Opening ${esc(info.title)}…</strong><p>Loading the offline chapter file.</p></div></div>`;
      on('#libBack', 'click', () => { UI.mode = 'home'; paint(); });
      loadChapter(UI.key).then(() => { if (UI.mode === 'reader' && UI.key === info.key) paintKeep(); else if (UI.mode === 'reader') paint(); })
        .catch(err => { $('#view').innerHTML = `<div class="lib-crumb"><button class="btn ghost sm" id="libBack">${ic('chev', 'sm flip')} Library</button></div><div class="card card-pad"><h2 class="serif" style="font-size:24px">Chapter file missing</h2><p class="muted" style="margin:8px 0">${esc(err.message)}</p><p class="muted" style="font-size:12px">Keep the <code>library/</code> folder next to the app HTML, or reinstall the Android app.</p></div>`; on('#libBack', 'click', () => { UI.mode = 'book'; paint(); }); });
      return;
    }
    const pages = data.pages; UI.page = clamp(UI.page, 1, pages.length);
    const pg = pages[UI.page - 1];
    const book = bookById(info.book); const chs = book ? book.chapters : [info];
    const idx = chs.findIndex(c => c.key === UI.key);
    const prevCh = idx > 0 ? chs[idx - 1] : null, nextCh = idx >= 0 && idx < chs.length - 1 ? chs[idx + 1] : null;
    touchRead(UI.key, UI.page);
    const zoom = state().zoom || 1;
    const hls = hlFor(UI.key).filter(h => h.page === UI.page);
    const nts = notesFor(UI.key).filter(n => n.page === UI.page);
    const bookmarked = bmFor(UI.key).some(b => b.page === UI.page);
    const r = readOf(UI.key);
    const allHls = hlFor(UI.key), allNts = notesFor(UI.key), allBms = bmFor(UI.key);

    $('#view').innerHTML = `
      <div class="reader-shell">
        <div class="reader-bar card">
          <div class="row" style="gap:6px;min-width:0">
            <button class="btn ghost sm" id="rdBack" title="Back to chapter list">${ic('chev', 'sm flip')} <span class="hide-sm">Book</span></button>
            <div class="reader-title"><div class="eyebrow">${esc(info.subject)} · ${esc(info.bookLabel)} · Class ${esc(info.cls)}${info.kind === 'answers' ? ' · Answers' : ''}</div><strong>${info.kind === 'answers' ? 'Answers' : 'Chapter ' + info.num + ' · '}${esc(info.title)}</strong></div>
          </div>
          <div class="reader-tools">
            <button class="btn ghost sm" id="rdZoom" title="Zoom page">${Math.round(zoom * 100)}%</button>
            <button class="btn ghost sm ${bookmarked ? 'active' : ''}" id="rdBm" title="${bookmarked ? 'Remove bookmark' : 'Bookmark this page'}">${ic('star', 'sm')}<span class="hide-sm">${bookmarked ? 'Bookmarked' : 'Bookmark'}</span></button>
            <button class="btn ghost sm" id="rdAnnot" title="All highlights, notes and bookmarks">${ic('journal', 'sm')}<span class="hide-sm">Notes</span> <span class="tag">${allHls.length + allNts.length + allBms.length}</span></button>
            <button class="btn ghost sm" id="rdInfo" title="Reading tips">?</button>
            <button class="btn primary sm" id="rdDone">${ic('check', 'sm')}<span class="hide-sm">${r.done ? 'Finished' : 'Mark finished'}</span></button>
          </div>
        </div>

        <div class="reader-stage z${zoom > 1.45 ? '16' : zoom > 1.15 ? '13' : '10'}" id="readerStage">
          <div class="reader-page" id="readerPage" style="aspect-ratio:${pg.w}/${pg.h}">
            <img id="readerImg" src="library/${esc(pg.img)}" width="${pg.w}" height="${pg.h}" alt="${esc(info.title)} — page ${UI.page}" draggable="false">
            ${pg.ok && pg.lines && pg.lines.length ? `<div class="reader-textlayer" aria-label="Selectable page text">${pg.lines.map(l => `<span style="left:${(l[0] / pg.w * 100).toFixed(3)}%;top:${(l[1] / pg.h * 100).toFixed(3)}%;width:${(l[2] / pg.w * 100).toFixed(3)}%;height:${(l[3] / pg.h * 100).toFixed(3)}%;font-size:${(l[3] / pg.w * 100).toFixed(3)}cqw;line-height:${(l[3] / pg.w * 100).toFixed(3)}cqw">${esc(l[4])}</span>`).join('')}</div>` : `<div class="reader-notext">Text selection is off on this page (font encoding); the page image is fully readable — use Notes to add a sticky note.</div>`}
            <div class="reader-marks">${hls.map(h => `<span class="hl-mark c-${esc(h.color || 'yellow')}" data-hl="${esc(h.id)}" style="${(h.rects || []).map(q => `left:${(q[0] * 100).toFixed(3)}%;top:${(q[1] * 100).toFixed(3)}%;width:${(q[2] * 100).toFixed(3)}%;height:${(q[3] * 100).toFixed(3)}%`).join(';')}"></span>`).join('')}</div>
            ${nts.map(n => `<button class="sticky-pin c-${esc(n.color || 'yellow')}" data-note-id="${esc(n.id)}" style="left:${(n.x * 100).toFixed(2)}%;top:${(n.y * 100).toFixed(2)}%" title="Sticky note"><span>${esc((n.text || '').slice(0, 40) || 'Note')}</span></button>`).join('')}
            ${bookmarked ? '<span class="reader-ribbon" title="Bookmarked page">Bookmark</span>' : ''}
          </div>
        </div>

        <div class="reader-nav card">
          <button class="btn sm" id="pgPrev" ${UI.page <= 1 ? 'disabled' : ''}>${ic('chev', 'sm flip')} Prev</button>
          <div class="reader-pager"><b>Page ${UI.page}</b> <span class="muted">of ${pages.length}</span> <select id="pgSel" aria-label="Jump to page">${pages.map((_, i) => `<option value="${i + 1}" ${i + 1 === UI.page ? 'selected' : ''}>Page ${i + 1}</option>`).join('')}</select></div>
          <button class="btn sm" id="pgNext" ${UI.page >= pages.length ? 'disabled' : ''}>Next ${ic('chev', 'sm')}</button>
        </div>
        <div class="reader-foot">
          <div class="row wrap" style="gap:6px">
            <button class="btn sm" id="rdAddNote">${ic('plus', 'sm')} Sticky note on page</button>
            ${prevCh ? `<button class="btn sm ghost" id="rdPrevCh">${ic('chev', 'sm flip')} ${esc(prevCh.kind === 'answers' ? 'Answers' : prevCh.title.slice(0, 30))}</button>` : ''}
            ${nextCh ? `<button class="btn sm" id="rdNextCh">${esc(nextCh.kind === 'answers' ? 'Answers' : nextCh.title.slice(0, 30))} ${ic('chev', 'sm')}</button>` : ''}
          </div>
          <div class="reader-legend muted">Select text with a drag / long-press to highlight, add a sticky note, or make a flashcard. ${pg.ok ? '' : 'This page is image-only for text selection.'}</div>
        </div>
      </div>`;

    bindReader(info, data, book, idx);
    preloadPage(pages, UI.page + 1); preloadPage(pages, UI.page - 1);
    hideHlBar();
  }

  function preloadPage(pages, n) { if (n >= 1 && n <= pages.length) { const im = new Image(); im.src = 'library/' + pages[n - 1].img; } }

  function goPage(n) {
    const info = chInfo(UI.key); if (!info) return;
    const next = clamp(n, 1, info.pages);
    if (next === UI.page) return;
    UI.page = next; touchRead(UI.key, next); N.save(); hideHlBar();
    paint(); // reader opens at top of the page area
    const shell = $('.reader-shell'); if (shell) window.scrollTo(0, 0);
  }
  function cycleZoom() { state().zoom = (state().zoom || 1) >= 1.6 ? 1 : (state().zoom || 1) >= 1.3 ? 1.6 : 1.3; N.save(); paintKeep(); }

  function toggleBookmark() {
    const list = bmFor(UI.key); const i = list.findIndex(b => b.page === UI.page);
    if (i >= 0) { list.splice(i, 1); N.toast('Bookmark removed'); } else { list.push({ id: N.uid('bm'), page: UI.page, at: new Date().toISOString() }); N.toast('Page bookmarked'); }
    N.save(); paintKeep();
  }
  function markFinished() {
    const r = state().read[UI.key] || { max: UI.page, done: false, pages: 0 };
    r.done = !r.done; r.max = Math.max(r.max || 0, UI.page); r.ts = new Date().toISOString(); state().read[UI.key] = r; N.save();
    N.toast(r.done ? 'Chapter marked finished' : 'Chapter reopened'); paintKeep();
  }

  function bindReader(info, data, book, idx) {
    on('#rdBack', 'click', () => { UI.mode = 'book'; UI.bookId = info.book; paint(); });
    on('#pgPrev', 'click', () => goPage(UI.page - 1));
    on('#pgNext', 'click', () => goPage(UI.page + 1));
    on('#pgSel', 'change', e => goPage(Number(e.target.value)));
    on('#rdZoom', 'click', cycleZoom);
    on('#rdBm', 'click', toggleBookmark);
    on('#rdDone', 'click', markFinished);
    on('#rdAnnot', 'click', openAnnotations);
    on('#rdInfo', 'click', openReaderHelp);
    on('#rdAddNote', 'click', () => {
      const n = { id: N.uid('note'), page: UI.page, x: 0.5 + (Math.random() * 0.2 - 0.1), y: 0.12 + Math.random() * 0.25, text: '', color: 'yellow', quote: '', at: new Date().toISOString(), isNew: true };
      notesFor(UI.key).push(n); N.save(); openNoteModal(UI.key, n.id);
    });
    const chs = book ? book.chapters : [];
    const prevCh = chs[idx - 1], nextCh = chs[idx + 1];
    if (prevCh) on('#rdPrevCh', 'click', () => openChapter(prevCh.key, 1));
    if (nextCh) on('#rdNextCh', 'click', () => openChapter(nextCh.key, 1));
    $$('.sticky-pin').forEach(p => p.addEventListener('click', e => { e.stopPropagation(); openNoteModal(UI.key, p.dataset.noteId); }));
    const pageEl = $('#readerPage');
    if (pageEl) pageEl.addEventListener('click', e => {
      if (e.target.closest('.sticky-pin')) return;
      const wsel = window.getSelection(); if (wsel && String(wsel).trim()) return;
      const r = pageEl.getBoundingClientRect(); if (!r.width || !r.height) return;
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      const hit = hlFor(UI.key).filter(h => h.page === UI.page).reverse().find(h => (h.rects || []).some(q => x >= q[0] && x <= q[0] + q[2] && y >= q[1] && y <= q[1] + q[3]));
      if (hit) openHighlightModal(UI.key, hit.id);
    });
    ensureHlBar();
    $$('.hl-mark').forEach(el => { /* clicks handled at page level */ });
  }

  /* ---------- selection toolbar ---------- */
  function ensureHlBar() {
    if ($('#hlBar')) return;
    const bar = document.createElement('div'); bar.id = 'hlBar'; bar.className = 'hl-bar hidden'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Selection actions');
    bar.innerHTML = `${HL_COLORS.map(c => `<button class="hl-swatch c-${c[0]}" data-hl-color="${c[0]}" title="Highlight ${c[1]}" aria-label="Highlight ${c[1]}"></button>`).join('')}<span class="hl-sep"></span><button class="hl-act" data-hl-act="note" title="Sticky note">${ic('journal', 'sm')} Note</button><button class="hl-act" data-hl-act="card" title="Make flashcard">${ic('star', 'sm')} Card</button><button class="hl-act" data-hl-act="copy" title="Copy text">Copy</button><button class="hl-act hl-x" data-hl-act="close" aria-label="Close">${ic('close', 'sm')}</button>`;
    document.body.appendChild(bar);
    bar.addEventListener('mousedown', e => e.preventDefault());
    bar.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
    bar.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; e.preventDefault(); e.stopPropagation();
      if (b.dataset.hlColor) addHighlight(b.dataset.hlColor);
      else if (b.dataset.hlAct === 'note') addNoteFromSel();
      else if (b.dataset.hlAct === 'card') cardFromSel();
      else if (b.dataset.hlAct === 'copy') copySel();
      else hideHlBar();
    });
  }
  function hideHlBar() { const b = $('#hlBar'); if (b) b.classList.add('hidden'); }
  function showHlBar(rect) {
    const bar = $('#hlBar'); if (!bar) return;
    bar.classList.remove('hidden');
    const bw = bar.offsetWidth || 330; const left = clamp(rect.left + rect.width / 2 - bw / 2, 8, Math.max(8, window.innerWidth - bw - 8));
    // Prefer below the selection: native Android/WebView handles and the system Copy bar sit above it.
    let top = rect.bottom + 14; if (top + 48 > window.innerHeight - 8) top = Math.max(8, rect.top - 58);
    bar.style.left = left + 'px'; bar.style.top = Math.max(8, top) + 'px';
  }
  function updateSelBar() {
    if (UI.mode !== 'reader' || !UI.key) { hideHlBar(); sel = null; return; }
    const s = window.getSelection();
    if (!s || s.isCollapsed || !s.rangeCount) { sel = null; hideHlBar(); return; }
    const text = s.toString().replace(/\s+/g, ' ').trim();
    if (text.length < 2) { sel = null; hideHlBar(); return; }
    const pageEl = $('#readerPage'); if (!pageEl) { hideHlBar(); return; }
    const range = s.getRangeAt(0);
    if (!pageEl.contains(range.commonAncestorContainer)) { hideHlBar(); return; }
    const pr = pageEl.getBoundingClientRect(); if (!pr.width || !pr.height) return;
    const rects = [];
    for (const r of range.getClientRects()) {
      if (r.width < 2 || r.height < 2) continue;
      const x = (r.left - pr.left) / pr.width, y = (r.top - pr.top) / pr.height, w = r.width / pr.width, h = r.height / pr.height;
      if (x > 1.05 || y > 1.05 || x + w < -0.05 || y + h < -0.05) continue;
      const rx = clamp(x, 0, 1), ry = clamp(y, 0, 1); const rw = clamp(w, 0.002, 1 - rx), rh = clamp(h, 0.002, 1 - ry);
      if (rw > 0.002 && rh > 0.002) rects.push([+rx.toFixed(4), +ry.toFixed(4), +rw.toFixed(4), +rh.toFixed(4)]);
    }
    if (!rects.length) { sel = null; hideHlBar(); return; }
    sel = { text: text.slice(0, 1500), rects, rect: range.getBoundingClientRect() };
    showHlBar(sel.rect);
  }
  document.addEventListener('selectionchange', () => {
    if (UI.mode !== 'reader') return;
    clearTimeout(hlTimer); hlTimer = setTimeout(updateSelBar, 260);
  });
  function clearSelection() { try { window.getSelection().removeAllRanges(); } catch (e) { } sel = null; hideHlBar(); }

  function addHighlight(color) {
    if (!sel) { N.toast('Select some text first.', 'err'); return; }
    hlFor(UI.key).push({ id: N.uid('hl'), page: UI.page, rects: sel.rects, color: color || 'yellow', text: sel.text, note: '', at: new Date().toISOString() });
    N.save(); clearSelection(); N.toast('Highlight saved'); paintKeep();
  }
  function addNoteFromSel() {
    if (!sel) return;
    const r = sel.rect; const pageEl = $('#readerPage'); const pr = pageEl.getBoundingClientRect();
    const x = clamp((r.left + r.width / 2 - pr.left) / pr.width, 0.04, 0.88), y = clamp((r.top - pr.top) / pr.height, 0.04, 0.82);
    const n = { id: N.uid('note'), page: UI.page, x, y, text: '', color: 'yellow', quote: sel.text.slice(0, 500), at: new Date().toISOString(), isNew: true };
    notesFor(UI.key).push(n); N.save(); clearSelection(); openNoteModal(UI.key, n.id);
  }
  function cardFromSel() {
    const info = chInfo(UI.key); const text = sel ? sel.text : '';
    if (!text) return;
    const prefill = { front: text.length > 280 ? text.slice(0, 277) + '…' : text, back: '', subject: info ? info.subject : 'Biology', chapter: info ? info.title : '', chapterKey: UI.key };
    clearSelection(); openCardForm(prefill);
  }
  function copySel() {
    if (!sel) return;
    const t = sel.text;
    const legacy = () => {
      try {
        const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove();
        N.toast(ok ? 'Copied' : 'Copy was blocked — the text stays selected, use the phone’s Copy button.', ok ? '' : 'err');
      } catch (e) { N.toast('Copy was blocked — the text stays selected, use the phone’s Copy button.', 'err'); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => N.toast('Copied'), legacy);
    else legacy();
  }

  /* ---------- annotation modals ---------- */
  function openHighlightModal(key, id) {
    const h = hlFor(key).find(x => x.id === id); if (!h) return;
    const ci = chInfo(key) || {};
    N.openModal(`<div class="modal-head"><div><div class="eyebrow">Highlight · ${esc(ci.title || '')} · p.${h.page}</div><h2>Your highlight</h2></div><button class="close-x" data-close="1" aria-label="Close">${ic('close')}</button></div>
      <div class="modal-body">
        <blockquote class="hl-quote">${esc(h.text)}</blockquote>
        <div class="field"><label for="hlNote">Sticky note on this highlight <span class="muted">(optional)</span></label><textarea id="hlNote" rows="3" placeholder="Why it matters / the trap / a mnemonic…">${esc(h.note || '')}</textarea></div>
        <div class="field"><label>Colour</label><div class="color-row">${HL_COLORS.map(c => `<button class="color-pick c-${c[0]} ${h.color === c[0] ? 'on' : ''}" data-hcolor="${c[0]}">${c[1]}</button>`).join('')}</div></div>
      </div>
      <div class="modal-foot"><button class="btn danger ghost" id="hlDelete">${ic('trash', 'sm')} Delete</button><button class="btn" id="hlMakeCard">${ic('star', 'sm')} Make flashcard</button><button class="btn primary" id="hlSave">Save</button></div>`, '');
    const root = $('#modalRoot');
    let color = h.color || 'yellow';
    $$('[data-hcolor]', root).forEach(b => b.addEventListener('click', () => { color = b.dataset.hcolor; $$('[data-hcolor]', root).forEach(x => x.classList.toggle('on', x === b)); }));
    on('#hlSave', 'click', () => { h.note = $('#hlNote').value.trim(); h.color = color; N.save(); N.closeModal(); N.toast('Highlight updated'); paintKeep(); }, root);
    on('#hlDelete', 'click', () => { const arr = hlFor(key); const i = arr.findIndex(x => x.id === id); if (i >= 0) arr.splice(i, 1); N.save(); N.closeModal(); N.toast('Highlight deleted'); paintKeep(); }, root);
    on('#hlMakeCard', 'click', () => { const info = chInfo(key) || {}; const prefill = { front: (h.text || '').slice(0, 280), back: $('#hlNote').value.trim(), subject: info.subject || 'Biology', chapter: info.title || '', chapterKey: key }; N.closeModal(); openCardForm(prefill); }, root);
  }

  function openNoteModal(key, id) {
    const n = notesFor(key).find(x => x.id === id); if (!n) return;
    const ci = chInfo(key) || {};
    N.openModal(`<div class="modal-head"><div><div class="eyebrow">Sticky note · ${esc(ci.title || '')} · p.${n.page}</div><h2>${esc(n.text || n.quote ? 'Edit note' : 'New sticky note')}</h2></div><button class="close-x" data-close="1" aria-label="Close">${ic('close')}</button></div>
      <div class="modal-body">
        ${n.quote ? `<blockquote class="hl-quote">${esc(n.quote)}</blockquote>` : ''}
        <div class="field"><label for="noteText">Note</label><textarea id="noteText" rows="4" placeholder="Write the idea in your own words — one crisp line beats a paragraph.">${esc(n.text || '')}</textarea></div>
        <div class="field"><label>Colour</label><div class="color-row">${HL_COLORS.map(c => `<button class="color-pick c-${c[0]} ${n.color === c[0] ? 'on' : ''}" data-ncolor="${c[0]}">${c[1]}</button>`).join('')}</div></div>
      </div>
      <div class="modal-foot"><button class="btn danger ghost" id="noteDelete">${ic('trash', 'sm')} Delete</button><button class="btn primary" id="noteSave">Save note</button></div>`, '');
    const root = $('#modalRoot'); let color = n.color || 'yellow';
    $$('[data-ncolor]', root).forEach(b => b.addEventListener('click', () => { color = b.dataset.ncolor; $$('[data-ncolor]', root).forEach(x => x.classList.toggle('on', x === b)); }));
    on('#noteSave', 'click', () => {
      const txt = $('#noteText').value.trim();
      if (!txt && !n.quote) { N.toast('Write something in the note.', 'err'); return; }
      n.text = txt; n.color = color; delete n.isNew; n.at = new Date().toISOString(); N.save(); N.closeModal(); N.toast('Note saved'); paintKeep();
    }, root);
    on('#noteDelete', 'click', () => { const arr = notesFor(key); const i = arr.findIndex(x => x.id === id); if (i >= 0) arr.splice(i, 1); N.save(); N.closeModal(); N.toast('Note deleted'); paintKeep(); }, root);
  }

  function openAnnotations() {
    const key = UI.key; const ci = chInfo(key) || {};
    const hs = hlFor(key).slice().sort((a, b) => a.page - b.page), ns = notesFor(key).slice().sort((a, b) => a.page - b.page), bs = bmFor(key).slice().sort((a, b) => a.page - b.page);
    const empty = !hs.length && !ns.length && !bs.length;
    N.openModal(`<div class="modal-head"><div><div class="eyebrow">${esc(ci.title || '')} · ${esc(ci.bookLabel || '')}</div><h2>Highlights, notes & bookmarks</h2><p class="muted" style="font-size:12px;margin-top:4px">${hs.length} highlights · ${ns.length} notes · ${bs.length} bookmarks</p></div><button class="close-x" data-close="1" aria-label="Close">${ic('close')}</button></div>
      <div class="modal-body annot-list">
        ${empty ? `<div class="empty">${ic('journal')}<strong>Nothing marked yet</strong><p>Select a sentence on the page to highlight it or add a sticky note.</p></div>` : ''}
        ${bs.map(b => `<div class="annot-row"><button class="annot-jump" data-jump="${b.page}"><b>Bookmark</b> · p.${b.page}</button><button class="btn xs ghost" data-del-bm="${b.id}" aria-label="Delete bookmark">${ic('trash', 'sm')}</button></div>`).join('')}
        ${hs.map(h => `<div class="annot-row"><button class="annot-jump" data-jump="${h.page}"><span class="tag"><span class="hl-dot c-${esc(h.color || 'yellow')}"></span>p.${h.page}</span><span class="annot-text">${esc(h.text)}${h.note ? `<em> — ${esc(h.note)}</em>` : ''}</span></button><button class="btn xs ghost" data-edit-hl="${esc(h.id)}" aria-label="Edit highlight">Edit</button></div>`).join('')}
        ${ns.map(n => `<div class="annot-row"><button class="annot-jump" data-jump="${n.page}"><span class="tag"><span class="hl-dot c-${esc(n.color || 'yellow')}"></span>Note · p.${n.page}</span><span class="annot-text">${esc(n.text || '(empty)')}${n.quote ? `<em> — “${esc(n.quote.slice(0, 100))}”</em>` : ''}</span></button><button class="btn xs ghost" data-edit-nt="${esc(n.id)}" aria-label="Edit note">Edit</button></div>`).join('')}
      </div>`, 'wide');
    const root = $('#modalRoot');
    $$('[data-jump]', root).forEach(b => b.addEventListener('click', () => { const p = Number(b.dataset.jump); N.closeModal(); goPage(p); }));
    $$('[data-del-bm]', root).forEach(b => b.addEventListener('click', () => { const arr = bmFor(key); const i = arr.findIndex(x => x.id === b.dataset.delBm); if (i >= 0) arr.splice(i, 1); N.save(); N.closeModal(); paintKeep(); N.toast('Bookmark removed'); }));
    $$('[data-edit-hl]', root).forEach(b => b.addEventListener('click', () => { N.closeModal(); openHighlightModal(key, b.dataset.editHl); }));
    $$('[data-edit-nt]', root).forEach(b => b.addEventListener('click', () => { N.closeModal(); openNoteModal(key, b.dataset.editNt); }));
  }

  function openReaderHelp() {
    N.openModal(`<div class="modal-head"><div><div class="eyebrow">NCERT reader</div><h2>How to read actively</h2></div><button class="close-x" data-close="1" aria-label="Close">${ic('close')}</button></div>
      <div class="modal-body" style="font-size:13.5px;line-height:1.6;color:var(--ink-2)">
        <p style="margin-bottom:8px"><b>Select text:</b> drag across a line (desktop) or long-press and drag the handles (Android). A small toolbar appears: pick a colour to highlight, add a sticky note, or turn the selection into a flashcard.</p>
        <p style="margin-bottom:8px"><b>Highlight marks:</b> tap any highlighted area on the page to add a note, change colour, make a flashcard or delete it.</p>
        <p style="margin-bottom:8px"><b>Sticky notes:</b> yellow pins on the page open the note. Use “Sticky note on page” to place one anywhere.</p>
        <p style="margin-bottom:8px"><b>Page images are the book:</b> each page is the authentic NCERT page (diagrams, equations, tables included), stored offline. Extracted text sits invisibly over it for selection and search; on a few pages with broken PDF font encoding, selection is disabled and you can still add sticky notes.</p>
        <p><b>Zoom:</b> 100% fits the screen; 130%/160% widen the page for diagrams and dense tables and let you pan sideways.</p>
      </div>
      <div class="modal-foot"><button class="btn primary" data-close="1">Got it</button></div>`);
  }

  /* ============================================================
     FLASHCARDS (SRS)
     ============================================================ */
  function builtinCards() { return Array.isArray(window.NCERT_FLASHCARDS) ? window.NCERT_FLASHCARDS : []; }
  function customCards() { return state().customCards; }
  function allCards() { return builtinCards().concat(customCards()); }
  function cardSrs(id) { return state().cards[id] || null; }
  function isDue(c) { const s = cardSrs(c.id); return !s || !s.due || s.due <= TODAY; }
  function srsBox(id) { const s = cardSrs(id); return s ? (s.box || 0) : 0; }
  function gradePreview(id, grade) {
    const s = cardSrs(id) || { box: 0 };
    if (grade === 0) return 'Today'; if (grade === 1) return '1d';
    let box = grade === 2 ? Math.min(6, (s.box || 0) + 1) : Math.min(6, (s.box || 0) + 2);
    if (box < 1) box = 1; return INTERVALS[box - 1] + 'd';
  }
  function gradeCard(id, grade) {
    const s = Object.assign({ box: 0, due: TODAY, reps: 0, lapses: 0, last: null }, cardSrs(id) || {});
    if (grade === 0) { s.lapses++; s.box = 0; s.due = TODAY; }
    else if (grade === 1) { s.box = Math.max(1, s.box); s.due = addDays(TODAY, 1); }
    else if (grade === 2) { s.box = Math.min(6, s.box + 1); if (s.box < 1) s.box = 1; s.due = addDays(TODAY, INTERVALS[s.box - 1]); }
    else { s.box = Math.min(6, s.box + 2); if (s.box < 1) s.box = 1; s.due = addDays(TODAY, INTERVALS[s.box - 1]); }
    s.reps = (s.reps || 0) + 1; s.last = TODAY; state().cards[id] = s; N.save();
  }
  function filterCards(subject, dueOnly) {
    return allCards().filter(c => (subject === 'All' || c.subject === subject) && (!dueOnly || isDue(c)));
  }

  function renderFlash() {
    const f = UI.flash;
    if (f.tab === 'manage') return renderFlashManage();
    const pool = filterCards(f.subject, f.dueOnly);
    const total = allCards().length, due = allCards().filter(isDue).length;
    const learned = allCards().filter(c => srsBox(c.id) >= 3).length;
    let body;
    if (f.session) body = renderFlashSession();
    else body = `
      <div class="quiz-setup card"><div class="card-body">
        <div class="setup-row"><div><div class="eyebrow">Subject</div><div class="seg wrap" id="fcSubj">${['All'].concat(SUBJECTS).map(s => `<button class="${f.subject === s ? 'active' : ''}" data-fc-subj="${s}">${s}</button>`).join('')}</div></div></div>
        <div class="setup-row" style="margin-top:12px"><div><div class="eyebrow">Deck</div><div class="seg" id="fcDue"><button class="${f.dueOnly ? 'active' : ''}" data-fc-due="1">Due only</button><button class="${!f.dueOnly ? 'active' : ''}" data-fc-due="0">All cards</button></div></div>
          <div class="muted" style="font-size:12px;line-height:1.5">${pool.length} card${pool.length === 1 ? '' : 's'} ready in this deck · ${due} due today across all subjects · ${learned} at box 3+</div></div>
        <div class="row wrap" style="margin-top:14px;gap:8px"><button class="btn primary" id="fcStart" ${pool.length ? '' : 'disabled'}>${ic('star', 'sm')} Start session (${pool.length})</button><button class="btn" id="fcAdd">${ic('plus', 'sm')} Add your own card</button><button class="btn ghost" id="fcManage">Manage custom cards</button></div>
        ${pool.length ? '' : `<div class="note-box info" style="margin-top:12px">${f.dueOnly ? 'No cards are due right now. Switch to “All cards” to study ahead, or come back tomorrow — the schedule is 1, 3, 7, 16, 35 and 75 days.' : 'No cards in this subject yet. Add your own below or highlight a line in the NCERT reader and press “Card”.'}</div>`}
      </div></div>
      <div class="note-box info" style="margin-top:14px"><b>How the schedule works:</b> after you reveal an answer, grade honestly — <b>Again</b> (today), <b>Hard</b> (+1 day), <b>Good</b> (+1 → 3 → 7 → 16 → 35 → 75 days per box) or <b>Easy</b> (jump two boxes). Card scheduling is stored locally and included in backups. Turn any NCERT highlight into a card from the reader to build your own deck.</div>`;
    $('#view').innerHTML = `
      <div class="lib-crumb"><button class="btn ghost sm" id="fcBack">${ic('chev', 'sm flip')} Library</button><span class="sep">/</span><span>Flashcards</span></div>
      <div class="page-head">
        <div><div class="eyebrow">Active recall · spaced repetition</div><h1>Flashcards</h1><p class="lede">${total} cards ready (${builtinCards().length} curated + ${customCards().length} yours). ${due} due today. Grade yourself honestly — the schedule does the rest.</p></div>
        <div class="row wrap" style="gap:8px"><button class="btn" id="fcQuizBtn">${ic('target', 'sm')} Switch to quiz</button></div>
      </div>${body}`;
    on('#fcBack', 'click', () => { UI.mode = 'home'; paint(); });
    on('#fcQuizBtn', 'click', () => { UI.mode = 'quiz'; UI.quiz.stage = 'setup'; UI.quiz.subject = f.subject; paint(); });
    if (f.session) { bindFlashSession(); return; }
    $$('[data-fc-subj]').forEach(b => b.addEventListener('click', () => { f.subject = b.dataset.fcSubj; paintKeep(); }));
    $$('[data-fc-due]').forEach(b => b.addEventListener('click', () => { f.dueOnly = b.dataset.fcDue === '1'; paintKeep(); }));
    on('#fcStart', 'click', () => startFlashSession());
    on('#fcAdd', 'click', () => openCardForm({ subject: f.subject === 'All' ? 'Biology' : f.subject }));
    on('#fcManage', 'click', () => { f.tab = 'manage'; paint(); });
  }

  function startFlashSession() {
    const f = UI.flash; const pool = filterCards(f.subject, f.dueOnly);
    if (!pool.length) return;
    f.cards = shuffle(pool.map(c => c.id)); f.session = { queue: f.cards.slice(), idx: 0, revealed: false, done: 0, counts: { 0: 0, 1: 0, 2: 0, 3: 0 } }; f.revealed = false; f.again = {};
    N.save(); paint();
  }
  function renderFlashSession() {
    const f = UI.flash, s = f.session, all = allCards();
    if (s.idx >= s.queue.length) {
      return `<div class="card flash-done"><div class="card-body" style="text-align:center;padding:36px 22px">
        <div class="eyebrow">Session complete</div><h2 class="serif" style="font-size:30px;margin:6px 0 10px">${s.counts[0] ? 'A few to repeat — that is the point.' : 'Deck cleared. Strong recall.'}</h2>
        <p class="muted" style="max-width:500px;margin:0 auto 16px;line-height:1.6">${s.done} review${s.done === 1 ? '' : 's'} · Again ${s.counts[0]} · Hard ${s.counts[1]} · Good ${s.counts[2]} · Easy ${s.counts[3]}. Cards graded Again are due again today; the rest return on their scheduled day.</p>
        <div class="row" style="justify-content:center;gap:8px"><button class="btn primary" id="fcFinish">Back to flashcards</button><button class="btn" id="fcAgainStart">Study another round</button></div>
      </div></div>`;
    }
    const card = all.find(c => c.id === s.queue[s.idx]);
    if (!card) { s.idx++; return renderFlashSession(); }
    const st = cardSrs(card.id);
    return `<div class="flash-card-wrap">
      <div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="tag">Card ${s.idx + 1} of ${s.queue.length}</span><span class="tag">${esc(card.subject)}${card.chapter ? ' · ' + esc(card.chapter) : ''}${card.type ? ' · ' + esc(card.type) : ''}${st ? ' · box ' + st.box : ' · new'}</span></div>
      <div class="n-meter meter" style="margin-bottom:10px"><i style="width:${Math.round(s.idx / s.queue.length * 100)}%"></i></div>
      <div class="flash-card" id="flashCard" tabindex="0" role="button" aria-label="Flip card">
        <div class="fc-face fc-front"><div class="eyebrow">${f.revealed ? 'Question' : 'Recall the answer'}</div><div class="fc-text">${fmt(card.front)}</div>${card.chapterKey && LIB().chapters[card.chapterKey] ? `<div class="muted" style="font-size:12px;margin-top:8px">NCERT: ${esc((chInfo(card.chapterKey) || {}).title || '')}</div>` : ''}</div>
        ${f.revealed ? `<div class="fc-face fc-back"><div class="eyebrow">Answer</div><div class="fc-text">${fmt(card.back)}</div></div>` : `<div class="fc-hint muted">Tap or press Space to reveal</div>`}
      </div>
      ${f.revealed ? `<div class="grade-row" id="gradeRow">
        <button class="grade-btn g0" data-grade="0"><b>Again</b><small>${gradePreview(card.id, 0)}</small></button>
        <button class="grade-btn g1" data-grade="1"><b>Hard</b><small>${gradePreview(card.id, 1)}</small></button>
        <button class="grade-btn g2" data-grade="2"><b>Good</b><small>${gradePreview(card.id, 2)}</small></button>
        <button class="grade-btn g3" data-grade="3"><b>Easy</b><small>${gradePreview(card.id, 3)}</small></button>
      </div><p class="muted" style="font-size:12px;text-align:center;margin-top:8px">Keys: Space reveal · 1 Again · 2 Hard · 3 Good · 4 Easy</p>` : `<button class="btn primary" id="fcReveal" style="width:100%;margin-top:10px">Show answer</button>`}
      <div class="row" style="justify-content:space-between;margin-top:12px"><button class="btn ghost sm" id="fcEnd">End session</button><button class="btn ghost sm" id="fcCardList">All cards</button></div>
    </div>`;
  }
  function bindFlashSession() {
    const f = UI.flash, s = f.session;
    if (s.idx >= s.queue.length) {
      on('#fcFinish', 'click', () => { f.session = null; paint(); });
      on('#fcAgainStart', 'click', () => { f.session = null; startFlashSession(); });
      return;
    }
    const flip = () => { if (!f.revealed) { f.revealed = true; paintKeep(); } };
    on('#flashCard', 'click', flip); on('#fcReveal', 'click', flip);
    $$('[data-grade]').forEach(b => b.addEventListener('click', () => gradeFlash(Number(b.dataset.grade))));
    on('#fcEnd', 'click', () => { f.session = null; paintKeep(); });
    on('#fcCardList', 'click', () => { f.session = null; f.tab = 'manage'; f.subject = 'All'; f.dueOnly = false; paint(); });
  }
  function gradeFlash(grade) {
    const f = UI.flash, s = f.session; if (!s || !f.revealed) return;
    const id = s.queue[s.idx]; gradeCard(id, grade);
    s.counts[grade] = (s.counts[grade] || 0) + 1; s.done++;
    if (grade === 0 && !f.again[id]) { f.again[id] = 1; s.queue.push(id); }
    s.idx++; f.revealed = false; N.save();
    const card = allCards().find(c => c.id === s.queue[s.idx]);
    if (card) preloadNothing();
    paintKeep();
  }
  function preloadNothing() { }

  function renderFlashManage() {
    const customs = customCards();
    $('#view').innerHTML = `
      <div class="lib-crumb"><button class="btn ghost sm" id="fcBack">${ic('chev', 'sm flip')} Library</button><span class="sep">/</span><span>Flashcards</span></div>
      <div class="page-head"><div><div class="eyebrow">Flashcards · manage</div><h1>Your cards</h1><p class="lede">${builtinCards().length} curated cards ship with the app and cannot be edited. Your own cards (${customs.length}) can be added from here or from any NCERT highlight.</p></div><div class="row" style="gap:8px"><button class="btn primary" id="fcAdd2">${ic('plus', 'sm')} Add card</button><button class="btn" id="fcStudyTab">Back to study</button></div></div>
      ${customs.length ? `<div class="lib-chapters">${customs.map(c => `<div class="custom-row"><div class="cr-main"><div class="eyebrow">${esc(c.subject)}${c.chapter ? ' · ' + esc(c.chapter) : ''}${cardSrs(c.id) ? ' · box ' + srsBox(c.id) + ' · due ' + fmtShort(cardSrs(c.id).due) : ' · new'}</div><div class="cr-front">${esc(c.front)}</div><div class="cr-back">${esc(c.back)}</div></div><div class="row" style="gap:5px"><button class="btn xs" data-edit-card="${esc(c.id)}">Edit</button><button class="btn xs ghost" data-del-card="${esc(c.id)}" aria-label="Delete card">${ic('trash', 'sm')}</button></div></div>`).join('')}</div>` : `<div class="card"><div class="empty">${ic('star')}<strong>No custom cards yet</strong><p>Highlight a line in any NCERT chapter and press “Card”, or add one manually.</p><button class="btn primary" id="fcAdd3">${ic('plus', 'sm')} Add your first card</button></div></div>`}`;
    on('#fcBack', 'click', () => { UI.mode = 'home'; paint(); });
    on('#fcStudyTab', 'click', () => { UI.flash.tab = 'study'; paint(); });
    on('#fcAdd2', 'click', () => openCardForm({ subject: 'Biology' }));
    on('#fcAdd3', 'click', () => openCardForm({ subject: 'Biology' }));
    $$('[data-edit-card]').forEach(b => b.addEventListener('click', () => { const c = customCards().find(x => x.id === b.dataset.editCard); if (c) openCardForm(Object.assign({ editId: c.id }, c)); }));
    $$('[data-del-card]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.delCard; const c = customCards().find(x => x.id === id);
      N.confirmDialog('Delete this card?', `“${esc((c && c.front || '').slice(0, 80))}” and its review schedule will be removed.`, 'Delete card', () => {
        state().customCards = customCards().filter(x => x.id !== id); delete state().cards[id]; N.save(); paintKeep(); N.toast('Card deleted');
      });
    }));
  }

  function openCardForm(prefill) {
    const p = prefill || {};
    const editing = p.editId || null;
    const selSubj = p.subject || 'Biology';
    N.openModal(`<div class="modal-head"><div><div class="eyebrow">Flashcard</div><h2>${editing ? 'Edit card' : 'Add a flashcard'}</h2></div><button class="close-x" data-close="1" aria-label="Close">${ic('close')}</button></div>
      <div class="modal-body">
        <div class="field"><label for="cfFront">Front — the prompt / question</label><textarea id="cfFront" rows="3" placeholder="e.g. Which pigment acts as the reaction centre in PS II?">${esc(p.front || '')}</textarea></div>
        <div class="field"><label for="cfBack">Back — the answer</label><textarea id="cfBack" rows="3" placeholder="e.g. P680 (chlorophyll a)">${esc(p.back || '')}</textarea></div>
        <div class="form-grid" style="grid-template-columns:1fr 1.4fr;gap:10px">
          <div class="field"><label for="cfSubj">Subject</label><select id="cfSubj"><option${selSubj === 'Physics' ? ' selected' : ''}>Physics</option><option${selSubj === 'Chemistry' ? ' selected' : ''}>Chemistry</option><option${selSubj === 'Biology' ? ' selected' : ''}>Biology</option></select></div>
          <div class="field"><label for="cfCh">Chapter (optional)</label><input type="text" id="cfCh" maxlength="80" value="${esc(p.chapter || '')}" placeholder="e.g. Photosynthesis in Higher Plants"></div>
        </div>
        ${p.chapterKey ? `<p class="muted" style="font-size:12px;margin-top:4px">Linked to your NCERT chapter: ${esc((chInfo(p.chapterKey) || {}).title || '')}.</p>` : ''}
      </div>
      <div class="modal-foot"><button class="btn" data-close="1">Cancel</button><button class="btn primary" id="cfSave">${editing ? 'Save changes' : 'Add card'}</button></div>`, '');
    const root = $('#modalRoot');
    on('#cfSave', 'click', () => {
      const front = $('#cfFront').value.trim(), back = $('#cfBack').value.trim(), subj = $('#cfSubj').value, ch = $('#cfCh').value.trim();
      if (!front || !back) { N.toast('Add both the front and the back.', 'err'); return; }
      const cards = customCards();
      if (editing) { const c = cards.find(x => x.id === editing); if (c) { c.front = front; c.back = back; c.subject = subj; c.chapter = ch; } }
      else cards.push({ id: N.uid('card'), front, back, subject: subj, chapter: ch, chapterKey: p.chapterKey || undefined, at: new Date().toISOString() });
      N.save(); N.closeModal(); N.toast(editing ? 'Card updated' : 'Card added to your deck');
      if (UI.mode === 'flash' && UI.flash.tab === 'manage') paintKeep(); else if (UI.mode === 'reader') paintKeep();
    }, root);
  }

  /* ============================================================
     QUIZ
     ============================================================ */
  function builtinQuiz() { const base = Array.isArray(window.NCERT_QUIZ) ? window.NCERT_QUIZ : []; return base.concat(Array.isArray(window.SAKURA_BANK_QUIZ) ? window.SAKURA_BANK_QUIZ : []); }
  function customQuiz() { return state().customQuiz; }
  function allQuestions() { return builtinQuiz().concat(customQuiz()); }
  function chapterQuestions(chId) {
    const c = N.byId && N.byId.get(chId);
    if (!c) return [];
    return allQuestions().filter(x => (N.resolveChapterTitle ? N.resolveChapterTitle(x.chapter || '', x.subject) : null) === chId);
  }
  function stopQuizTimer() { if (quizTimer) { clearInterval(quizTimer); quizTimer = null; } }

  function renderQuiz() {
    const q = UI.quiz;
    if (q.stage === 'run' && q.run) return renderQuizRun();
    if (q.stage === 'result' && q.result) return renderQuizResult();
    stopQuizTimer();
    const attempts = state().quiz.attempts || [];
    const acc = attempts.length ? Math.round(attempts.reduce((a, x) => a + (x.total ? x.correct / x.total : 0), 0) / attempts.length * 100) : null;
    const pool = allQuestions().filter(x => q.subject === 'All' || x.subject === q.subject);
    const counts = [10, 20, 30, 'all'];
    const customs = customQuiz();
    $('#view').innerHTML = `
      <div class="lib-crumb"><button class="btn ghost sm" id="qzBack">${ic('chev', 'sm flip')} Library</button><span class="sep">/</span><span>Quiz</span></div>
      <div class="page-head">
        <div><div class="eyebrow">MCQ practice · NEET pattern</div><h1>Quiz</h1><p class="lede">${allQuestions().length} single-correct questions (${builtinQuiz().length} curated + ${customs.length} yours), with answers and explanations. Wrong answers in practice are saved to smart revision. Practice mode teaches immediately; Test mode hides feedback until you submit.</p></div>
        <div class="row" style="gap:8px"><button class="btn" id="qzCardsBtn">${ic('star', 'sm')} Flashcards</button><button class="btn" id="qzAdd">${ic('plus', 'sm')} Add question</button></div>
      </div>
      <div class="grid cols-2" style="align-items:start">
        <section class="quiz-setup card"><div class="card-body">
          <div class="eyebrow" style="margin-bottom:6px">Subject</div>
          <div class="seg wrap" id="qzSubj">${['All'].concat(SUBJECTS).map(s => `<button class="${q.subject === s ? 'active' : ''}" data-qz-subj="${s}">${s}</button>`).join('')}</div>
          <div class="eyebrow" style="margin:14px 0 6px">Number of questions</div>
          <div class="seg" id="qzCount">${counts.map(n => `<button class="${String(q.count) === String(n) ? 'active' : ''}" data-qz-count="${n}">${n === 'all' ? 'All available' : n}</button>`).join('')}</div>
          <div class="eyebrow" style="margin:14px 0 6px">Mode</div>
          <div class="seg" id="qzMode"><button class="${q.mode === 'practice' ? 'active' : ''}" data-qz-mode="practice">Practice · instant feedback</button><button class="${q.mode === 'test' ? 'active' : ''}" data-qz-mode="test">Test · timed, review at end</button></div>
          <p class="muted" style="font-size:12px;line-height:1.55;margin:12px 0 0">${pool.length} question${pool.length === 1 ? '' : 's'} available for this subject${q.mode === 'test' ? ' · timer = 60 seconds per question' : ''}. Questions are shuffled every attempt.</p>
          <button class="btn primary" id="qzStart" style="width:100%;margin-top:14px" ${pool.length ? '' : 'disabled'}>${ic('target', 'sm')} ${pool.length ? `Start ${q.count === 'all' ? pool.length : Math.min(Number(q.count), pool.length)}-question ${q.mode}` : 'No questions in this subject yet'}</button>
          ${q.error ? `<div class="note-box warn" style="margin-top:10px">${esc(q.error)}</div>` : ''}
        </div></section>
        <div class="stack">
          <section class="card"><div class="card-head"><div><h3>Your record</h3><p>${attempts.length ? `${attempts.length} attempt${attempts.length > 1 ? 's' : ''} · average accuracy ${acc}%` : 'No attempts yet'}</p></div></div><div class="card-body" style="padding-top:4px">
            ${attempts.length ? `<div class="table-scroll" style="border:0"><table class="data" style="min-width:0"><thead><tr><th>Date</th><th>Subject</th><th>Mode</th><th class="right">Score</th></tr></thead><tbody>${attempts.slice().reverse().slice(0, 8).map(a => `<tr><td>${esc(fmtShort(a.date))}</td><td>${esc(a.subject)}</td><td>${esc(a.mode)}</td><td class="right mono"><b>${a.correct}/${a.total}</b> · ${Math.round(a.correct / Math.max(1, a.total) * 100)}%</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty" style="padding:18px 10px">${ic('target')}<strong>Your first attempt is waiting</strong><p>A 10-question practice set takes about 8 minutes and shows your weak chapters immediately.</p></div>`}
          </div></section>
          ${customs.length ? `<section class="card"><div class="card-head"><div><h3>Your custom questions (${customs.length})</h3><p>Mixed into quizzes for their subject</p></div></div><div class="card-body" style="padding-top:4px;max-height:260px;overflow:auto">${customs.map(c => `<div class="annot-row"><div class="annot-text" style="flex:1"><span class="tag">${esc(c.subject)} · ${esc(c.chapter || 'General')}</span> ${esc(c.question.slice(0, 130))}</div><button class="btn xs ghost" data-del-cq="${esc(c.id)}" aria-label="Delete question">${ic('trash', 'sm')}</button></div>`).join('')}</div></section>` : ''}
        </div>
      </div>`;
    on('#qzBack', 'click', () => { UI.mode = 'home'; paint(); });
    on('#qzCardsBtn', 'click', () => { UI.mode = 'flash'; UI.flash.tab = 'study'; UI.flash.session = null; paint(); });
    on('#qzAdd', 'click', () => openQuizForm());
    $$('[data-qz-subj]').forEach(b => b.addEventListener('click', () => { q.subject = b.dataset.qzSubj; q.error = ''; paintKeep(); }));
    $$('[data-qz-count]').forEach(b => b.addEventListener('click', () => { q.count = b.dataset.qzCount === 'all' ? 'all' : Number(b.dataset.qzCount); paintKeep(); }));
    $$('[data-qz-mode]').forEach(b => b.addEventListener('click', () => { q.mode = b.dataset.qzMode; paintKeep(); }));
    on('#qzStart', 'click', startQuiz);
    $$('[data-del-cq]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.delCq; N.confirmDialog('Delete this custom question?', 'It will be removed from your quiz pool.', 'Delete question', () => { state().customQuiz = customQuiz().filter(x => x.id !== id); N.save(); paintKeep(); N.toast('Question deleted'); });
    }));
  }

  function startQuiz() {
    const q = UI.quiz; stopQuizTimer();
    let pool = allQuestions().filter(x => q.subject === 'All' || x.subject === q.subject);
    if (!pool.length) { q.error = 'No questions available for this subject.'; paintKeep(); return; }
    pool = shuffle(pool);
    const n = q.count === 'all' ? pool.length : Math.min(Number(q.count), pool.length);
    const run = { questions: pool.slice(0, n), answers: Array(n).fill(null), revealed: Array(n).fill(false), idx: 0, mode: q.mode, startedAt: Date.now(), secondsLeft: n * 60 };
    if (run.mode === 'test' && !(run.secondsLeft > 0)) run.secondsLeft = n * 60;
    q.run = run; q.result = null; q.stage = 'run'; q.error = ''; paint();
  }

  function renderQuizRun() {
    const q = UI.quiz, run = q.run, i = clamp(run.idx, 0, run.questions.length - 1); run.idx = i;
    const item = run.questions[i]; const picked = run.answers[i]; const revealed = run.mode === 'practice' && run.revealed[i];
    const total = run.questions.length;
    $('#view').innerHTML = `
      <div class="quiz-run card">
        <div class="qz-top">
          <div class="row" style="gap:8px;min-width:0"><button class="btn ghost sm" id="qzQuit">${ic('close', 'sm')} <span class="hide-sm">Exit</span></button><span class="tag">${esc(q.subject)}</span><span class="tag">${run.mode === 'test' ? 'Test mode' : 'Practice'}</span><span class="tag hide-sm">Question ${i + 1} of ${total}</span></div>
          <div class="row" style="gap:8px">${run.mode === 'test' ? `<span class="quiz-timer mono" id="quizTimer">${fmtTimer(run.secondsLeft)}</span>` : ''}<span class="tag">Answered ${run.answers.filter(a => a != null).length}/${total}</span></div>
        </div>
        <div class="n-meter meter" style="margin-bottom:14px"><i style="width:${((i) / total) * 100}%"></i></div>
        <div class="qz-meta"><span class="eyebrow">${esc(item.subject)} · ${esc(item.chapter || 'General')}</span><span class="tag">${esc(item.difficulty || 'moderate')}</span>${item.custom ? '<span class="tag">Your question</span>' : ''}</div>
        <h2 class="qz-question">${fmt(item.question)}</h2>
        <div class="qz-options" role="group" aria-label="Answer options">
          ${item.options.map((o, oi) => {
            let cls = ''; if (revealed) { if (oi === item.answer) cls = 'correct'; else if (oi === picked) cls = 'wrong'; } else if (picked === oi) cls = 'picked';
            return `<button class="qz-opt ${cls}" data-opt="${oi}" ${revealed ? 'disabled' : ''}><span class="qz-key">${'ABCD'[oi]}</span><span>${fmt(o)}</span>${revealed && oi === item.answer ? `<span class="qz-mark">${ic('check', 'sm')}</span>` : revealed && oi === picked ? `<span class="qz-mark">${ic('close', 'sm')}</span>` : ''}</button>`;
          }).join('')}
        </div>
        ${revealed ? `<div class="qz-explain ${picked === item.answer ? 'ok' : 'bad'}"><div class="eyebrow">${picked === item.answer ? 'Correct' : 'Incorrect — correct answer: ' + 'ABCD'[item.answer]}</div><p>${fmt(item.explanation || '')}</p></div>` : ''}
        <div class="qz-nav">
          ${run.mode === 'test' ? `<button class="btn" id="qzPrev" ${i === 0 ? 'disabled' : ''}>${ic('chev', 'sm flip')} Previous</button><div class="qz-palette">${run.questions.map((_, k) => `<button class="qz-dot ${run.answers[k] != null ? 'done' : ''} ${k === i ? 'cur' : ''}" data-jump="${k}" aria-label="Question ${k + 1}">${k + 1}</button>`).join('')}</div><div class="row" style="gap:6px">${i < total - 1 ? `<button class="btn" id="qzNext">Next ${ic('chev', 'sm')}</button>` : ''}<button class="btn primary" id="qzSubmit">Submit test</button></div>` : (revealed ? `<button class="btn primary" id="qzNext" style="margin-left:auto">${i < total - 1 ? 'Next question ' + ic('chev', 'sm') : 'See result ' + ic('check', 'sm')}</button>` : `<span class="muted" style="font-size:12px">Choose an option to check your answer.</span>`)}
        </div>
      </div>`;
    const root = $('#view');
    on('#qzQuit', 'click', () => { N.confirmDialog('Leave this quiz?', 'Your answers in this attempt will not be saved.', 'Leave quiz', () => { stopQuizTimer(); UI.quiz.stage = 'setup'; UI.quiz.run = null; paint(); }); }, root);
    $$('.qz-opt', root).forEach(b => b.addEventListener('click', () => pickOption(Number(b.dataset.opt))));
    on('#qzPrev', 'click', () => { run.idx = Math.max(0, i - 1); paintKeep(); }, root);
    on('#qzNext', 'click', () => {
      if (run.mode === 'practice' && !run.revealed[i]) return;
      if (i < total - 1) { run.idx = i + 1; paintKeep(); } else if (run.mode === 'practice') finishQuiz();
    }, root);
    on('#qzSubmit', 'click', () => {
      const un = run.answers.filter(a => a == null).length;
      if (un > 0) N.confirmDialog('Submit with unanswered questions?', `${un} question${un > 1 ? 's' : ''} still blank. Blank answers score 0.`, 'Submit test', () => finishQuiz());
      else finishQuiz();
    }, root);
    $$('.qz-dot', root).forEach(b => b.addEventListener('click', () => { run.idx = Number(b.dataset.jump); paintKeep(); }));
    if (run.mode === 'test') startQuizTimer();
    $('.qz-question', root)?.scrollIntoView({ block: 'nearest' });
  }
  function fmtTimer(sec) { const s = Math.max(0, Math.floor(sec)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
  function startQuizTimer() {
    stopQuizTimer(); const run = UI.quiz.run; if (!run || run.mode !== 'test') return;
    quizTimer = setInterval(() => {
      if (UI.mode !== 'quiz' || UI.quiz.stage !== 'run' || UI.quiz.run !== run) { stopQuizTimer(); return; }
      run.secondsLeft = Math.max(0, run.secondsLeft - 1);
      const el = $('#quizTimer'); if (el) el.textContent = fmtTimer(run.secondsLeft);
      if (run.secondsLeft <= 0) { stopQuizTimer(); N.toast('Time up — submitting your test.'); finishQuiz(); }
    }, 1000);
  }
  function pickOption(oi) {
    const run = UI.quiz.run; if (!run) return; const i = run.idx;
    if (run.mode === 'practice') {
      if (run.revealed[i]) return;
      run.answers[i] = oi; run.revealed[i] = true; paintKeep();
    } else {
      run.answers[i] = run.answers[i] === oi ? null : oi; paintKeep();
    }
  }
  function finishQuiz() {
    stopQuizTimer(); const q = UI.quiz, run = q.run; if (!run) return;
    const correct = run.questions.reduce((a, item, i) => a + (run.answers[i] === item.answer ? 1 : 0), 0);
    const total = run.questions.length;
    const secs = Math.max(1, Math.round((Date.now() - run.startedAt) / 1000));
    const attempt = { id: N.uid('att'), date: TODAY, at: new Date().toISOString(), subject: q.subject, mode: run.mode, total, correct, seconds: secs };
    state().quiz.attempts.push(attempt); if (state().quiz.attempts.length > 100) state().quiz.attempts = state().quiz.attempts.slice(-100);
    // Feed every answer into the learning engine so quests count it and misses enter smart revision.
    if (N.learn && N.learn.recordAnswer) {
      run.questions.forEach((item, i) => {
        if (run.answers[i] == null) return; // unanswered questions are not mistakes
        const chId = N.resolveChapterTitle ? N.resolveChapterTitle(item.chapter || '', item.subject) : null;
        N.learn.recordAnswer({
          id: 'quiz:' + String(item.id || ('q:' + String(item.question || '').slice(0, 64))), ch: chId, subject: item.subject, type: 'mcq',
          concept: item.chapter || item.subject || 'Quiz practice', q: item.question,
          options: item.options, answer: item.answer, explain: item.explanation || ''
        }, run.answers[i] === item.answer, 'quiz');
      });
    }
    N.save();
    q.result = { run, attempt };
    q.stage = 'result'; paint();
  }
  function renderQuizResult() {
    const q = UI.quiz, res = q.result, run = res.run, attempt = res.attempt;
    const pctAcc = Math.round(attempt.correct / Math.max(1, attempt.total) * 100);
    const band = pctAcc >= 90 ? 'Excellent' : pctAcc >= 75 ? 'Strong' : pctAcc >= 60 ? 'Getting there' : 'Review the chapter and retry';
    $('#view').innerHTML = `
      <div class="card quiz-result">
        <div class="card-body">
          <div class="row wrap" style="justify-content:space-between;gap:10px"><div><div class="eyebrow">${attempt.mode === 'test' ? 'Timed test' : 'Practice'} · ${esc(attempt.subject)} · ${esc(attempt.date)}</div><h1 class="serif" style="font-size:34px;margin:4px 0">${attempt.correct} / ${attempt.total} <span style="color:var(--muted);font-size:20px">· ${pctAcc}%</span></h1><p class="muted" style="margin:0">${band} · time ${fmtTimer(attempt.seconds)} · 180-mark NEET scale reference: ${Math.round(attempt.correct * 4 - (attempt.total - attempt.correct))} / ${attempt.total * 4}</p></div>
            <div class="row" style="gap:8px"><button class="btn" id="qrSetup">New quiz</button><button class="btn primary" id="qrRetry">Retry this setup</button><button class="btn ghost" id="qrExit">Library</button></div></div>
        </div>
      </div>
      <div class="section-title"><h2>Review every question</h2><p>${attempt.total - attempt.correct} wrong or blank${attempt.total - attempt.correct === 1 ? '' : ''}. Read the explanation before moving on.</p></div>
      <div class="stack">
        ${run.questions.map((item, i) => {
          const picked = run.answers[i]; const ok = picked === item.answer;
          return `<div class="card qz-review ${ok ? 'ok' : 'bad'}"><div class="card-body" style="padding:16px 18px">
            <div class="row wrap" style="gap:6px;margin-bottom:6px"><span class="tag ${ok ? 'grade-A' : 'grade-C'}">Q${i + 1} · ${ok ? 'Correct' : picked == null ? 'Blank' : 'Wrong'}</span><span class="tag">${esc(item.subject)} · ${esc(item.chapter || '')}</span><span class="tag">${esc(item.difficulty || '')}</span></div>
            <div class="qz-rq">${fmt(item.question)}</div>
            <div class="qz-ra"><b>Your answer:</b> ${picked == null ? '<em>blank</em>' : `${'ABCD'[picked]}. ${fmt(item.options[picked])}`}</div>
            ${!ok ? `<div class="qz-ra"><b>Correct:</b> <span style="color:var(--green)">${'ABCD'[item.answer]}. ${fmt(item.options[item.answer])}</span></div>` : ''}
            <div class="qz-explain ${ok ? 'ok' : 'bad'}" style="margin-top:8px"><p>${fmt(item.explanation || '')}</p></div>
          </div></div>`;
        }).join('')}
      </div>`;
    on('#qrSetup', 'click', () => { UI.quiz.stage = 'setup'; UI.quiz.run = null; UI.quiz.result = null; paint(); });
    on('#qrRetry', 'click', () => { UI.quiz.stage = 'setup'; UI.quiz.run = null; UI.quiz.result = null; startQuiz(); });
    on('#qrExit', 'click', () => { UI.mode = 'home'; UI.quiz.stage = 'setup'; UI.quiz.run = null; paint(); });
  }

  function openQuizForm() {
    N.openModal(`<div class="modal-head"><div><div class="eyebrow">Custom MCQ</div><h2>Add a quiz question</h2></div><button class="close-x" data-close="1" aria-label="Close">${ic('close')}</button></div>
      <div class="modal-body">
        <div class="form-grid" style="grid-template-columns:1fr 1.3fr;gap:10px">
          <div class="field"><label for="cqSubj">Subject</label><select id="cqSubj"><option>Physics</option><option>Chemistry</option><option selected>Biology</option></select></div>
          <div class="field"><label for="cqCh">Chapter / topic</label><input type="text" id="cqCh" maxlength="80" placeholder="e.g. Molecular Basis of Inheritance"></div>
        </div>
        <div class="field"><label for="cqQ">Question</label><textarea id="cqQ" rows="3" placeholder="Write a single-correct NEET-style question."></textarea></div>
        <div class="form-grid" style="grid-template-columns:1fr 1fr;gap:10px">
          <div class="field"><label for="cqA">Option A</label><input type="text" id="cqA" maxlength="300"></div>
          <div class="field"><label for="cqB">Option B</label><input type="text" id="cqB" maxlength="300"></div>
          <div class="field"><label for="cqC">Option C</label><input type="text" id="cqC" maxlength="300"></div>
          <div class="field"><label for="cqD">Option D</label><input type="text" id="cqD" maxlength="300"></div>
        </div>
        <div class="form-grid" style="grid-template-columns:1fr 2fr;gap:10px">
          <div class="field"><label for="cqAns">Correct option</label><select id="cqAns"><option value="0">A</option><option value="1">B</option><option value="2">C</option><option value="3">D</option></select></div>
          <div class="field"><label for="cqDiff">Difficulty</label><select id="cqDiff"><option>easy</option><option selected>moderate</option><option>hard</option></select></div>
        </div>
        <div class="field"><label for="cqExp">Explanation (optional but recommended)</label><textarea id="cqExp" rows="2"></textarea></div>
      </div>
      <div class="modal-foot"><button class="btn" data-close="1">Cancel</button><button class="btn primary" id="cqSave">Add question</button></div>`, 'wide');
    const root = $('#modalRoot');
    on('#cqSave', 'click', () => {
      const subject = $('#cqSubj').value, chapter = $('#cqCh').value.trim(), question = $('#cqQ').value.trim();
      const options = ['#cqA', '#cqB', '#cqC', '#cqD'].map(s => $(s).value.trim());
      const answer = Number($('#cqAns').value), explanation = $('#cqExp').value.trim(), difficulty = $('#cqDiff').value;
      if (!question || options.some(o => !o)) { N.toast('Fill the question and all four options.', 'err'); return; }
      if (new Set(options.map(o => o.toLowerCase())).size < 4) { N.toast('All four options must be different.', 'err'); return; }
      state().customQuiz.push({ id: N.uid('cq'), subject, chapter: chapter || 'General', question, options, answer, explanation, difficulty, custom: true, at: new Date().toISOString() });
      N.save(); N.closeModal(); N.toast('Custom question added'); if (UI.mode === 'quiz') paintKeep();
    }, root);
  }

  /* ============================================================
     RENDER DISPATCH + KEYBOARD
     ============================================================ */
  function renderLibrary() {
    if (UI.mode !== 'quiz' || UI.quiz.stage !== 'run') stopQuizTimer();
    if (UI.mode === 'home') { hideHlBar(); return renderHome(); }
    if (UI.mode === 'book') { hideHlBar(); return renderBook(); }
    if (UI.mode === 'reader') { return renderReader(); }
    if (UI.mode === 'flash') { hideHlBar(); return renderFlash(); }
    if (UI.mode === 'quiz') { hideHlBar(); return renderQuiz(); }
    return renderHome();
  }

  N.libKey = function (e) {
    const tag = (e.target && e.target.tagName) || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tag) || (e.target && e.target.isContentEditable)) return;
    if ($('#modalRoot .modal')) return;
    if (UI.mode === 'reader' && UI.key) {
      if (e.key === 'ArrowLeft' && !e.shiftKey && !e.metaKey && !e.ctrlKey) { e.preventDefault(); goPage(UI.page - 1); }
      else if (e.key === 'ArrowRight' && !e.shiftKey && !e.metaKey && !e.ctrlKey) { e.preventDefault(); goPage(UI.page + 1); }
      else if (e.key === 'Escape') hideHlBar();
      return;
    }
    if (UI.mode === 'flash' && UI.flash.session) {
      const f = UI.flash, s = f.session; if (s.idx >= s.queue.length) return;
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!f.revealed) { f.revealed = true; paintKeep(); } else if (e.key === 'Enter') { gradeFlash(2); } return; }
      if (f.revealed && ['1', '2', '3', '4'].includes(e.key)) { e.preventDefault(); gradeFlash(Number(e.key) - 1); return; }
      if (e.key === 'Escape') { f.session = null; paintKeep(); }
    }
    if (UI.mode === 'quiz' && UI.quiz.stage === 'run' && UI.quiz.run) {
      const run = UI.quiz.run, i = run.idx, item = run.questions[i];
      if (['1', '2', '3', '4'].includes(e.key)) { e.preventDefault(); pickOption(Number(e.key) - 1); return; }
      if (['a', 'b', 'c', 'd', 'A', 'B', 'C', 'D'].includes(e.key)) { e.preventDefault(); pickOption('abcd'.indexOf(e.key.toLowerCase())); return; }
      if (e.key === 'ArrowLeft' && run.mode === 'test' && i > 0) { run.idx = i - 1; paintKeep(); }
      if (e.key === 'ArrowRight' && run.mode === 'test' && i < run.questions.length - 1) { run.idx = i + 1; paintKeep(); }
      if (e.key === 'Enter' && run.mode === 'practice' && run.revealed[i]) { e.preventDefault(); if (i < run.questions.length - 1) { run.idx = i + 1; paintKeep(); } else finishQuiz(); }
    }
  };

  N.renderLibrary = renderLibrary;
  N.libStats = libStats;
  N.chapterQuizCount = chId => chapterQuestions(chId).length;
  N.startChapterQuiz = function (chId, opts) {
    const c = N.byId && N.byId.get(chId); if (!c) return;
    let pool = chapterQuestions(chId);
    if (!pool.length) { N.toast('No quiz questions mapped to this chapter yet.', 'err'); return; }
    pool = shuffle(pool);
    const want = opts && opts.count ? Math.min(Number(opts.count), pool.length) : pool.length;
    const mode = opts && opts.mode === 'test' ? 'test' : 'practice';
    stopQuizTimer();
    UI.mode = 'quiz'; UI.quiz.subject = c.subject; UI.quiz.stage = 'run'; UI.quiz.error = '';
    UI.quiz.run = { questions: pool.slice(0, want), answers: Array(want).fill(null), revealed: Array(want).fill(false), idx: 0, mode, startedAt: Date.now(), secondsLeft: want * 60 };
    if (location.hash !== '#library') location.hash = 'library';
    paint();
  };
  N.flashDueCount = subject => allCards().filter(c => (!subject || c.subject === subject) && isDue(c)).length;
  N.flashTotal = () => allCards().length;
  N.openFlash = function (opts = {}) {
    if (typeof opts === 'string') opts = { subject: opts, dueOnly: false };
    UI.mode = 'flash'; UI.flash.tab = 'study'; UI.flash.session = null;
    UI.flash.subject = !opts.subject || opts.subject === 'All' ? 'All' : opts.subject;
    UI.flash.dueOnly = opts.dueOnly !== false;
    if (location.hash !== '#library') location.hash = 'library';
    if (opts.autoStart) startFlashSession(); else paint();
  };
  N.libUI = UI;
  // expose test hooks (harmless, read-only-ish helpers used by automated checks)
  N._lib = { allCards, allQuestions, gradeCard, isDue, filterCards, openChapter, ensureHlBar, updateSelBar };
})();

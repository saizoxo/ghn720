/* Learning path view, chapter sheet and the full-screen interactive lesson player. */
(function () {
  'use strict';
  const N = window.NEET;
  const { CHAPTERS, SUBJECTS, byId, $, $$, esc, fmt, ic, pct, fmtShort, TODAY } = N;
  const AR_OPTIONS = ['Both A and R are true and R correctly explains A', 'Both A and R are true but R does not correctly explain A', 'A is true but R is false', 'A is false but R is true'];
  const TYPE_LABEL = { mcq: 'Multiple choice', application: 'Application', assertion: 'Assertion–Reason', numeric: 'Numerical', fill: 'Fill in the blank', truefalse: 'True or false', match: 'Match the following' };

  function subjClass(s) { return String(s || '').toLowerCase(); }
  function paras(s) { return String(s || '').split(/\n{2,}/).map(p => `<p>${fmt(p).replace(/\n/g, '<br>')}</p>`).join(''); }
  function hy() { return N.state.profile.highYieldOnly !== false; }

  /* ============================================================
     Learning path (Course)
     ============================================================ */
  function nodeHtml(c, index) {
    const p = N.learn.chapterProgress(c.id);
    const unlocked = N.learn.chapterUnlocked(c.id);
    const st = N.learn.chapterRec(c.id);
    const state = p.mastered ? 'mastered' : !unlocked ? 'locked' : (p.doneCount > 0 || p.testScore > 0 || st.passed) ? 'current' : 'available';
    const label = p.mastered ? 'Mastered' : !unlocked ? 'Locked' : state === 'current' ? 'In progress' : 'Ready';
    const badge = p.mastered ? ic('check', 'sm') : !unlocked ? ic('lock', 'sm') : state === 'current' ? ic('play', 'sm') : String(index + 1);
    const aria = `${c.title} · ${label} · ${p.doneCount} of ${p.total} lessons · mastery ${p.pct}%`;
    return `<button class="lpath-node ${state}" data-open-chapter="${c.id}" aria-label="${esc(aria)}" style="animation-delay:${Math.min(index, 10) * 35}ms">
      <span class="lp-node-badge">${badge}</span>
      <span class="lp-node-body">
        <span class="lp-node-title">${esc(c.title)}</span>
        <span class="lp-node-meta">${label} · ${p.doneCount}/${p.total} lessons${p.testScore ? ` · test ${p.testScore}%` : (st.passed ? ' · passed' : '')} · ${p.pct}% mastery</span>
        <span class="lp-node-bar"><i style="width:${p.pct}%"></i></span>
      </span>
      <span class="lp-node-go">${ic('chev', 'sm')}</span>
    </button>`;
  }

  function subjectPathHtml(subject) {
    const seq = N.curriculum.sequence(subject, hy());
    const order = new Map(seq.map((c, i) => [c.id, i]));
    const units = N.curriculum.units.filter(u => u.subject === subject)
      .map(u => ({ title: u.title, chapters: u.chapters.filter(id => order.has(id)).sort((a, b) => order.get(a) - order.get(b)) }))
      .filter(u => u.chapters.length);
    const sp = N.learn.subjectProgress(subject);
    return `<section class="lpath-subj ${subjClass(subject)}">
      <header class="lpath-head">
        <div class="lpath-head-main">
          <span class="subj ${subjClass(subject)}">${esc(subject)}</span>
          <h2>${esc(subject)} path</h2>
          <p class="lpath-sub">${sp.mastered} of ${sp.total} chapters mastered · ${sp.passed} tests passed · ${sp.lessonsDone}/${sp.lessonsTotal} lessons done</p>
        </div>
        <div class="lpath-head-side">
          <div class="lpath-pct"><b>${sp.avg}%</b><span>avg mastery</span></div>
          <div class="meter lpath-meter"><i style="width:${sp.avg}%"></i></div>
        </div>
      </header>
      <div class="lpath-units">
        ${units.map((u, ui) => `<div class="lunit">
          <div class="lunit-head"><span class="lunit-n">Unit ${ui + 1}</span><h3>${esc(u.title)}</h3><span class="lunit-count">${u.chapters.length} chapter${u.chapters.length > 1 ? 's' : ''}</span></div>
          <div class="lpath">${u.chapters.map((id, ci) => nodeHtml(byId.get(id), ci)).join('')}</div>
        </div>`).join('')}
      </div>
      ${seq.length ? '' : '<div class="note-box info">No chapters in this subject under the current High-yield filter.</div>'}
    </section>`;
  }

  function renderCourseView() {
    const F = N.F.course = N.F.course || { subject: 'All' };
    const subj = F.subject || 'All';
    const showHy = hy();
    const sBand = CHAPTERS.filter(c => c.priority === 'S').length;
    const shows = SUBJECTS.filter(s => subj === 'All' || s === subj);
    const next = N.learn.learnNext();
    const due = N.learn.srsDue().length;
    const aud = N.curriculum.audit || {};
    let mastered = 0, lessonsDone = 0, totalLessons = 0;
    SUBJECTS.forEach(s => { const sp = N.learn.subjectProgress(s); mastered += sp.mastered; lessonsDone += sp.lessonsDone; totalLessons += sp.lessonsTotal; });

    const nextCard = next ? `<section class="next-lesson card">
      <div class="next-lesson-main">
        <div class="lbl">${due ? 'Smart revision due first · then continue' : 'Up next on your path'}</div>
        <h2>${esc(next.primary.chapter.title)}</h2>
        <p>${esc(next.primary.chapter.subject)} · ${next.primary.next.type === 'test' ? `Chapter test (pass 70% to unlock${next.primary.next.retake ? ' · retake to raise mastery' : ''})` : `Next: ${esc(next.primary.next.lesson.title)}`} · ${next.primary.progress.doneCount}/${next.primary.progress.total} lessons · ${next.primary.progress.pct}% mastery</p>
      </div>
      <div class="row wrap">
        ${due ? `<button class="btn" data-rev-session="daily">${ic('revision', 'sm')} Daily revision · ${due}</button>` : ''}
        <button class="btn primary" data-start-next="${next.primary.chapter.id}">${ic('play', 'sm')} ${next.primary.next.type === 'test' ? 'Start chapter test' : 'Start lesson'}</button>
        <button class="btn" data-open-chapter="${next.primary.chapter.id}">Chapter overview</button>
      </div>
    </section>` : `<div class="note-box info" style="margin-bottom:14px"><b>Every chapter on this path is mastered.</b> Keep your revisions fresh${showHy ? ' or switch High-yield off to add the A and B band chapters.' : '.'}</div>`;

    $('#view').innerHTML = `
      <div class="page-head">
        <div>
          <div class="eyebrow">Learning path · Subject → Unit → Chapter → Lessons → Mastery</div>
          <h1>Learn one lesson at a time.</h1>
          <p class="lede">${showHy ? `The ${sBand} high-yield S-band chapters` : `All ${CHAPTERS.length} chapters`} arranged in learning order, ${N.curriculum.units.length} units and ${totalLessons} short lessons. Finish a lesson to unlock the next one; pass the chapter test (70%) to unlock the next chapter. Every wrong answer is saved for revision.</p>
        </div>
        <div class="row wrap">
          <button class="btn" data-goto="syllabus">Chapter table</button>
          <button class="btn" data-goto="revision">Revision queue</button>
        </div>
      </div>

      <div class="course-bar card">
        <label class="switch-label" for="courseHy" title="S-band chapters appeared in every 2022–2026 paper; off shows all 81 chapters">
          <input class="switch" id="courseHy" type="checkbox" role="switch" ${showHy ? 'checked' : ''}>
          <span><b>High-yield only</b><span class="switch-sub">${showHy ? sBand + ' of ' + CHAPTERS.length + ' chapters' : 'all ' + CHAPTERS.length + ' shown'}</span></span>
        </label>
        <div class="course-stat"><b>${mastered}</b><span>chapters mastered</span></div>
        <div class="course-stat"><b>${lessonsDone}/${totalLessons}</b><span>lessons done</span></div>
        <div class="course-stat"><b>${due}</b><span>revision due</span></div>
        <div class="seg" id="courseSubj" role="tablist" aria-label="Filter path by subject">
          ${['All', ...SUBJECTS].map(s => `<button class="${subj === s ? 'active' : ''}" data-sub="${s}">${s}</button>`).join('')}
        </div>
      </div>

      ${nextCard}

      <div class="path-legend" aria-hidden="true">
        <span><i class="lg-dot available"></i> Ready</span><span><i class="lg-dot current"></i> In progress</span><span><i class="lg-dot mastered"></i> Mastered</span><span><i class="lg-dot locked"></i> Locked</span>
      </div>

      <div class="lpaths ${shows.length === 1 ? 'one' : ''}">${shows.map(subjectPathHtml).join('')}</div>

      <details class="course-audit card">
        <summary>Syllabus audit · ${aud.totalChapters || CHAPTERS.length} chapters · ${(aud.requested || []).length} requested chapters all included</summary>
        <div class="course-audit-body">
          <p><b>Basis:</b> ${esc(aud.basis || 'NMC NEET (UG) 2026 syllabus and the rationalised NCERT class 11–12 books.')}</p>
          <p>${esc(aud.note || 'No requested chapter is missing and there are no duplicates. Additional recommended chapters are kept and marked by band.')}</p>
          ${(aud.dropped || []).length ? `<div class="audit-dropped"><div class="eyebrow">Topics no longer in the current NCERT / NMC syllabus</div><ul>${aud.dropped.map(d => `<li><b>${esc(d.subject)}:</b> ${esc(d.topics)} — <span class="muted">${esc(d.reason)}</span></li>`).join('')}</ul></div>` : ''}
        </div>
      </details>
    `;

    $('#courseHy')?.addEventListener('change', e => {
      N.state.profile.highYieldOnly = e.target.checked;
      N.learn.checkAchievements(); N.save(); N.refresh(false);
      N.toast(e.target.checked ? 'High-yield only: S-band chapters' : 'Showing all 81 chapters');
    });
    $$('#courseSubj button').forEach(b => b.addEventListener('click', () => { N.F.course = { subject: b.dataset.sub }; N.renderCourse(); }));
    $$('[data-goto]', $('#view')).forEach(b => b.addEventListener('click', () => N.navigate(b.dataset.goto)));
  }

  /* ============================================================
     Chapter sheet
     ============================================================ */
  function openChapterLearn(chId) {
    const c = byId.get(chId); if (!c) return;
    const prog = N.learn.chapterProgress(chId);
    const unlocked = N.learn.chapterUnlocked(chId);
    const meta = N.lessonIndex(chId); if (!meta) return;
    const nx = unlocked ? N.learn.nextLesson(chId) : null;
    const rec = N.learn.chapterRec(chId);
    const doneMap = prog.doneMap;
    const nonTest = meta.lessons.filter(l => !l.test);
    const testL = meta.lessonById[meta.testId];
    const firstUndone = nonTest.findIndex(l => !doneMap[l.id]);
    const seq = N.curriculum.sequence(c.subject, hy());
    const idx = seq.findIndex(x => x.id === chId);
    const prev = idx > 0 ? seq[idx - 1] : null;
    const bank = N.bankForChapter ? N.bankForChapter(chId) : null;
    const weak = N.learn.weakTopics(chId).slice(0, 5);
    const sim = N.simForChapter ? N.simForChapter(c) : null;
    const ap = N.approachForChapter ? N.approachForChapter(c) : null;
    const keys = N.ncertKeysFor ? N.ncertKeysFor(chId) : [];
    const eg = (bank && bank.examples) || [];

    const lessonRows = nonTest.map((l, i) => {
      const done = !!doneMap[l.id]; const r = N.state.learn.lessons[l.id];
      const locked = !unlocked || (i > 0 && !doneMap[nonTest[i - 1].id] && !done);
      const isCurrent = unlocked && !done && i === firstUndone;
      const kind = l.kind === 'examples' ? 'Worked examples' : l.kind === 'practice' ? 'Practice drill' : 'Concept lesson';
      return `<button class="lk-row ${done ? 'done' : ''} ${isCurrent ? 'current' : ''} ${locked ? 'locked' : ''}" data-lk-lesson="${l.id}" ${locked ? 'disabled' : ''}>
        <span class="lk-ico">${done ? ic('check', 'sm') : locked ? ic('lock', 'sm') : isCurrent ? ic('play', 'sm') : (i + 1)}</span>
        <span class="lk-main"><b>${esc(l.shortTitle || l.title)}</b><span>${kind} · +${l.xp} XP${done && r ? ` · best ${r.best}%` : ''}${isCurrent ? ' · up next' : ''}${locked ? ' · finish the previous lesson' : ''}</span></span>
        <span class="lk-go">${locked ? '' : ic('chev', 'sm')}</span>
      </button>`;
    }).join('');

    const testLocked = !unlocked || !prog.testUnlocked;
    const testRow = `<button class="lk-row lk-test ${rec.passed ? 'done' : ''} ${testLocked ? 'locked' : (!rec.passed ? 'current' : '')}" data-lk-lesson="${meta.testId}" ${testLocked ? 'disabled' : ''}>
      <span class="lk-ico">${rec.passed ? ic('check', 'sm') : testLocked ? ic('lock', 'sm') : ic('target', 'sm')}</span>
      <span class="lk-main"><b>Chapter test</b><span>${testLocked ? 'Unlocks after all lessons' : `${rec.best ? 'Best ' + rec.best + '%' : 'Not attempted yet'} · score 70% to pass${rec.best >= 70 ? '' : ' and unlock the next chapter'} · +${testL.xp} XP`}</span></span>
      <span class="lk-go">${testLocked ? '' : ic('chev', 'sm')}</span>
    </button>`;

    let primary = '';
    if (!unlocked) primary = `<button class="btn primary" disabled>${ic('lock', 'sm')} Locked</button>`;
    else if (nx) primary = `<button class="btn primary" data-lk-start>${ic('play', 'sm')} ${nx.type === 'test' ? (nx.retake ? 'Retake chapter test' : 'Start chapter test') : (prog.doneCount > 0 ? 'Continue lesson' : 'Start first lesson')}</button>`;
    else primary = `<span class="tag grade-A">${ic('check', 'sm')} Mastered</span>`;

    N.openModal(`
      <div class="modal-head">
        <div>
          <div class="eyebrow">${esc(c.subject)} · ${esc(c.area || '')} · ${c.avg.toFixed(1)} Q/paper · ${c.priority} band</div>
          <h2>${esc(c.title)}</h2>
          <div class="detail-meta"><span class="prio ${c.priority}">${c.priority}</span><span class="tag">${esc(c.tags || '')}</span>${prog.mastered ? '<span class="tag grade-A">Mastered</span>' : rec.passed ? '<span class="tag grade-B">Test passed · keep revising</span>' : '<span class="tag">In progress</span>'}</div>
        </div>
        <button class="close-x" data-close="1" aria-label="Close">${ic('close')}</button>
      </div>
      <div class="modal-body">
        ${!unlocked && prev ? `<div class="note-box warn" style="margin-bottom:12px"><b>Locked.</b> Pass the chapter test for <b>${esc(prev.title)}</b> (70%) to unlock this chapter. Poor test scores recommend targeted revision instead of unlocking everything. <button class="btn xs" data-lk-goto="${prev.id}" style="margin-left:6px">Open previous chapter</button></div>` : ''}
        <div class="lk-top">
          <div class="lk-ring" style="--p:${prog.pct}%"><b>${prog.pct}%</b><span>mastery</span></div>
          <div class="lk-facts">
            <div class="lk-fact"><span>Lessons</span><b>${prog.doneCount} / ${prog.total}</b></div>
            <div class="lk-fact"><span>Accuracy</span><b>${Math.round(prog.acc * 100)}%</b></div>
            <div class="lk-fact"><span>Chapter test</span><b>${rec.best ? rec.best + '%' : '—'}</b></div>
            <div class="lk-fact"><span>Retention</span><b>${Math.round(prog.retention * 100)}%</b></div>
          </div>
        </div>
        <p class="lk-mastery-note">Mastery = 35% lessons + 35% chapter test + 20% accuracy + 10% retention. A chapter is <b>mastered</b> only after all lessons are done, the test is passed (≥70%) and mastery reaches 80%.</p>
        ${rec.passed && !prog.mastered ? `<div class="note-box info" style="margin-bottom:12px"><b>Test passed — not mastered yet.</b> Keep accuracy high and clear weak concepts to push mastery past 80%.</div>` : ''}
        ${rec.best > 0 && rec.best < 70 ? `<div class="note-box warn" style="margin-bottom:12px"><b>Test score ${rec.best}% — targeted revision recommended.</b> ${weak.length ? 'Revise the weak concepts below, then retake the chapter test.' : 'Redo the practice drill, then retake the test.'}</div>` : ''}
        <div class="lk-section-lbl">Lessons <span class="muted">· finish each lesson to unlock the next</span></div>
        <div class="lk-list">${lessonRows}${testRow}</div>
        ${weak.length ? `<div class="lk-weak"><div class="lk-section-lbl">Weak concepts to revise</div><div class="row wrap" style="gap:6px">${weak.map(w => `<span class="weak-chip">${fmt(w.concept)} <em>×${w.wrong}</em></span>`).join('')}</div><button class="btn sm" data-lk-revise style="margin-top:8px">${ic('revision', 'sm')} Start chapter revision</button></div>` : ''}
        ${eg.length ? `<details class="lk-examples"><summary>Solved examples · ${eg.length} chapter-specific worked examples</summary>${eg.map((e, i) => `<div class="lk-ex"><div class="lk-ex-q"><b>Q${i + 1}.</b> ${fmt(e.q)}</div><p class="lk-ex-plan"><b>Plan:</b> ${fmt(e.plan || '')}</p>${(e.steps || []).length ? `<ol>${e.steps.map(s => `<li>${fmt(s)}</li>`).join('')}</ol>` : ''}<p class="lk-ex-ans"><b>Answer:</b> ${fmt(e.answer || '')}</p></div>`).join('')}</details>` : ''}
        ${ap && ap.pq ? `<details class="lk-examples"><summary>How to approach ${esc(ap.pq.id)} · ${fmt(ap.pq.title)}</summary><p><b>First move:</b> ${fmt(ap.pq.first)}</p><p><b>Trap:</b> ${fmt(ap.pq.watch)}</p></details>` : ''}
        <div class="lesson-trap" style="margin-top:12px"><b>Trap that costs marks:</b> ${fmt(c.trap)}</div>
        <div class="lesson-actions" style="margin-top:12px">
          ${keys.length ? `<button class="btn sm" data-lk-act="ncert">${ic('book', 'sm')} Read NCERT offline</button>` : ''}
          ${sim ? `<button class="btn sm" data-lk-act="sim">${ic('play', 'sm')} Interactive diagram · ${esc(sim.title)}</button>` : ''}
          <button class="btn sm" data-lk-act="cards">${ic('star', 'sm')} Flashcards</button>
          <button class="btn sm" data-lk-act="bank">${ic('target', 'sm')} Full question bank</button>
          <button class="btn sm" data-lk-act="approach">${ic('playbook', 'sm')} Approach</button>
          <button class="btn sm" data-lk-act="chapter">${ic('syllabus', 'sm')} Chapter sheet &amp; PYQ years</button>
        </div>
        <p class="muted" style="font-size:12px;line-height:1.5;margin-top:10px">Marks ≈ ${c.marks} per paper across the last five papers (third-party estimate, ±1 per year). ${keys.length ? 'NCERT reading is bundled offline.' : 'No rationalised NCERT chapter exists for this topic.'}</p>
      </div>
      <div class="modal-foot">
        <button class="btn" data-close="1">Close</button>
        ${primary}
      </div>`, 'wide');

    const root = $('#modalRoot');
    $$('[data-lk-lesson]', root).forEach(b => b.addEventListener('click', () => {
      const lid = b.dataset.lkLesson; N.closeModal(); openLessonById(lid);
    }));
    $('[data-lk-start]', root)?.addEventListener('click', () => { N.closeModal(); startNextForChapter(chId); });
    $('[data-lk-revise]', root)?.addEventListener('click', () => { N.closeModal(); openRevision('chapter', chId); });
    $$('[data-lk-goto]', root).forEach(b => b.addEventListener('click', () => { N.closeModal(); openChapterLearn(b.dataset.lkGoto); }));
    $$('[data-lk-act]', root).forEach(b => b.addEventListener('click', () => {
      const act = b.dataset.lkAct;
      if (act === 'ncert') { N.closeModal(); const st = N.cs(chId); st.ncert.read = true; N.save(); if (N.openNCERTFor) N.openNCERTFor(chId); return; }
      if (act === 'sim') { N.closeModal(); N.F.ap = { tab: 'lab', subject: 'All', q: '', focus: '', sim: sim ? sim.id : '' }; N.navigate('approach'); return; }
      if (act === 'cards') { N.closeModal(); if (N.openFlash) N.openFlash(c.subject); else N.navigate('library'); return; }
      if (act === 'bank') { N.closeModal(); N.F.bank = { subject: 'All', chapter: chId }; N.navigate('bank'); return; }
      if (act === 'approach') { N.closeModal(); N.F.ap = { tab: 'method', subject: 'All', q: '', focus: ap && ap.pq ? ap.pq.id : '' }; N.navigate('approach'); return; }
      if (act === 'chapter') { N.closeModal(); if (N.openChapter) N.openChapter(chId); return; }
    }));
  }

  /* ============================================================
     Lesson player
     ============================================================ */
  const P = {
    open: false, mode: 'lesson', lesson: null, chId: '', title: '', steps: [], idx: 0,
    pick: null, input: '', picks: {}, checked: false, isCorrect: false, reveal: false, srs: false,
    results: [], revCorrect: 0, revAnswered: 0, summary: null
  };

  function ensureRoot() {
    let root = document.getElementById('lessonRoot');
    if (!root) { root = document.createElement('div'); root.id = 'lessonRoot'; root.className = 'lesson-root'; document.body.appendChild(root); }
    return root;
  }
  function resetStep() { P.pick = null; P.input = ''; P.picks = {}; P.checked = false; P.isCorrect = false; P.reveal = false; P.srs = false; }
  function currentStep() { return P.steps[P.idx] || null; }
  function lessonDoneMap(chId) { return N.learn.chapterProgress(chId).doneMap; }
  function lessonAllowed(meta, lesson) {
    const doneMap = lessonDoneMap(lesson.chId);
    if (doneMap[lesson.id]) return true;
    if (lesson.test) return N.learn.chapterProgress(lesson.chId).testUnlocked;
    const non = meta.lessons.filter(l => !l.test);
    const i = non.findIndex(l => l.id === lesson.id);
    return i <= 0 || !!doneMap[non[i - 1].id];
  }
  function openLessonById(lessonId) {
    const chId = String(lessonId || '').split('-')[0];
    const meta = N.lessonIndex(chId); if (!meta) return;
    const lesson = meta.lessonById[lessonId]; if (!lesson) { N.toast('Lesson not found', 'err'); return; }
    if (!N.learn.chapterUnlocked(chId)) { N.toast('Chapter locked — pass the previous chapter test first', 'err'); return; }
    if (!lessonAllowed(meta, lesson)) { N.toast('Finish the previous lesson first', 'err'); return; }
    openPlayer(lesson, {});
  }
  function startNextForChapter(chId) {
    if (!N.learn.chapterUnlocked(chId)) { N.toast('Locked — pass the previous chapter test first', 'err'); return; }
    const nx = N.learn.nextLesson(chId);
    if (!nx) { N.toast('Chapter mastered — pick another chapter on your path'); openChapterLearn(chId); return; }
    openPlayer(nx.lesson, {});
  }

  function openPlayer(lesson, opts) {
    opts = opts || {};
    const root = ensureRoot();
    P.open = true; P.mode = opts.mode || 'lesson'; P.lesson = lesson;
    P.chId = lesson.chId || ''; P.title = opts.title || lesson.title || 'Lesson';
    P.steps = lesson.steps || []; P.idx = 0; P.results = []; P.revCorrect = 0; P.revAnswered = 0; P.summary = null;
    resetStep();
    document.body.classList.add('lesson-open');
    root.hidden = false; root.classList.add('show');
    renderPlayerShell();
  }

  function renderPlayerShell() {
    const root = ensureRoot(); const xp = P.lesson && P.lesson.xp ? P.lesson.xp : 10;
    root.innerHTML = `<div class="lesson-overlay" role="dialog" aria-modal="true" aria-label="${esc(P.title)}">
      <header class="lp-top">
        <button class="lp-close" data-lp="close" aria-label="Close lesson">${ic('close')}</button>
        <div class="lp-top-title">${fmt(P.title)}</div>
        <div class="lp-bar" aria-hidden="true"><i style="width:0%"></i></div>
        <div class="lp-top-right"><span class="lp-count">1 / ${P.steps.length}</span><span class="lp-xp">${P.mode === 'revision' ? '+4 XP / correct' : `${ic('star', 'sm')} ${xp} XP`}</span></div>
      </header>
      <div class="lp-scroll" id="lpBody"></div>
      <footer class="lp-foot" id="lpFoot"></footer>
    </div>`;
    renderStep(false);
  }

  function optBtn(i, text, ans, checked, pick, key) {
    const cls = ['lp-opt', pick === i ? 'sel' : '', checked && i === ans ? 'right' : '', checked && pick === i && i !== ans ? 'wrong' : ''].filter(Boolean).join(' ');
    const mark = checked && i === ans ? `<span class="lp-opt-mark">${ic('check', 'sm')}</span>` : (checked && pick === i ? `<span class="lp-opt-mark">${ic('close', 'sm')}</span>` : '');
    return `<button type="button" class="${cls}" data-lp="opt" data-i="${i}" ${checked ? 'disabled' : ''}><span class="lp-opt-key">${key || 'ABCD'[i] || i}</span><span class="lp-opt-text">${fmt(text)}</span>${mark}</button>`;
  }

  function exerciseHtml(ex) {
    const checked = P.checked; const label = TYPE_LABEL[ex.type] || 'Question';
    const chip = ex.concept ? `<span class="lp-chip">${fmt(ex.concept)}</span>` : '';
    if (ex.type === 'match') {
      const rights = N._learnContent ? N._learnContent.seededShuffle((ex.pairs || []).map(p => p[1]), ex.id + ':rights') : (ex.pairs || []).map(p => p[1]);
      return `<div class="lp-step lp-ex"><div class="lp-exhead"><span class="lp-eyebrow">${label}</span>${chip}</div>
        <div class="lp-q">${fmt(ex.q || 'Match the following.')}</div>
        <div class="lp-match">${(ex.pairs || []).map((p, i) => `<label class="lp-match-row ${checked ? (P.picks[i] === p[1] ? 'ok' : 'bad') : ''}">
          <span class="lp-match-l">${fmt(p[0])}</span>
          <select data-lp-match="${i}" ${checked ? 'disabled' : ''}><option value="">Choose…</option>${rights.map(r => `<option value="${esc(r)}" ${P.picks[i] === r ? 'selected' : ''}>${fmt(r)}</option>`).join('')}</select>
        </label>`).join('')}</div></div>`;
    }
    let inputHtml = '';
    if (ex.type === 'fill') {
      const sent = fmt(ex.sentence || ex.q || '');
      inputHtml = checked
        ? `<div class="lp-sentence lp-sentence-done">${sent.replace('____', `<span class="lp-blank ${P.isCorrect ? 'ok' : 'bad'}">${esc(P.input || '—')}</span>`)}</div>`
        : `<div class="lp-sentence">${sent.replace('____', '<span class="lp-blank">____</span>')}</div><div class="lp-inputwrap"><input id="lpInput" class="lp-input" type="text" autocomplete="off" spellcheck="false" value="${esc(P.input)}" placeholder="Type the missing word"></div>`;
    } else if (ex.type === 'numeric') {
      inputHtml = `<div class="lp-inputwrap"><label class="lp-input-lbl" for="lpInput">Your answer${ex.unit ? ' in ' + esc(ex.unit) : ''}</label><input id="lpInput" class="lp-input" type="text" inputmode="decimal" autocomplete="off" value="${esc(P.input)}" ${checked ? 'disabled' : ''} placeholder="Type a number"></div>`;
    }
    let optsHtml = '';
    if (ex.type === 'mcq' || ex.type === 'application' || ex.type === 'assertion') {
      optsHtml = `<div class="lp-options">${(ex.options || []).map((o, i) => optBtn(i, o, ex.answer, checked, P.pick)).join('')}</div>`;
    } else if (ex.type === 'truefalse') {
      optsHtml = `<div class="lp-options lp-tf">${optBtn(0, 'True', ex.answer ? 0 : 1, checked, P.pick, 'T')}${optBtn(1, 'False', ex.answer ? 0 : 1, checked, P.pick, 'F')}</div>`;
    }
    const arHtml = ex.type === 'assertion' ? `<div class="lp-ar">
      <div class="lp-ar-row"><span class="lp-ar-key">A</span><div><b>Assertion:</b> ${fmt(ex.assertion)}</div></div>
      <div class="lp-ar-row"><span class="lp-ar-key">R</span><div><b>Reason:</b> ${fmt(ex.reason)}</div></div>
    </div>` : '';
    return `<div class="lp-step lp-ex">
      <div class="lp-exhead"><span class="lp-eyebrow">${label}</span>${chip}</div>
      ${ex.q && ex.type !== 'fill' && ex.type !== 'match' ? `<div class="lp-q">${fmt(ex.q)}</div>` : ''}
      ${arHtml}${inputHtml}${optsHtml}
    </div>`;
  }

  function stepHtml(step) {
    if (!step) return '';
    if (step.t === 'explain') {
      return `<div class="lp-step lp-explain">
        <div class="lp-eyebrow">${esc(step.eyebrow || 'Concept')}</div>
        <h2 class="lp-title">${fmt(step.title || '')}</h2>
        <div class="lp-copy">${paras(step.body || '')}</div>
        ${step.visual ? `<div class="lp-visual">${step.visual}</div>` : ''}
        ${step.meta ? `<div class="lp-meta">${fmt(step.meta)}</div>` : ''}
      </div>`;
    }
    if (step.t === 'example') {
      return `<div class="lp-step lp-example">
        <div class="lp-exhead"><span class="lp-eyebrow">${esc(step.title || 'Solved example')}</span>${step.concept ? `<span class="lp-chip">${fmt(step.concept)}</span>` : ''}</div>
        <div class="lp-q">${fmt(step.q || '')}</div>
        <p class="lp-ex-hint">${P.reveal ? 'Compare your first move with the plan below.' : 'Pause here: what is the first move? Then reveal the solution.'}</p>
        <div class="${P.reveal ? '' : 'hidden'}">
          ${step.plan ? `<div class="lp-plan"><span class="lp-plan-lbl">Plan</span>${fmt(step.plan)}</div>` : ''}
          ${(step.steps || []).length ? `<ol class="lp-ex-steps">${step.steps.map(s => `<li>${fmt(s)}</li>`).join('')}</ol>` : ''}
          ${step.answer ? `<div class="lp-answer"><span class="lp-plan-lbl">Answer</span>${fmt(step.answer)}</div>` : ''}
        </div>
      </div>`;
    }
    if (step.t === 'ex') return exerciseHtml(step.ex || {});
    return `<div class="lp-step"><div class="lp-copy">${paras(step.body || '')}</div></div>`;
  }

  function canCheck() {
    const cur = currentStep(); if (!cur || cur.t !== 'ex') return true;
    const ex = cur.ex;
    if (ex.type === 'mcq' || ex.type === 'application' || ex.type === 'assertion' || ex.type === 'truefalse') return P.pick !== null;
    if (ex.type === 'fill' || ex.type === 'numeric') return String(P.input || '').trim().length > 0;
    if (ex.type === 'match') { const n = (ex.pairs || []).length; for (let i = 0; i < n; i++) if (!P.picks[i]) return false; return true; }
    return true;
  }
  function normText(s) { return String(s == null ? '' : s).trim().toLowerCase().replace(/[\u2212\u2013\u2014]/g, '-').replace(/\s+/g, ' ').replace(/^["'“”]+|["'“”]+$/g, ''); }
  function fillOk(ex, val) {
    const v = normText(val); if (!v) return false;
    const list = [ex.displayAnswer].concat(ex.accept || []).filter(Boolean).map(normText);
    if (list.indexOf(v) >= 0) return true;
    const vn = Number(v.replace(/,/g, '')); if (isFinite(vn)) return list.some(a => { const an = Number(a.replace(/,/g, '')); return isFinite(an) && Math.abs(an - vn) < 1e-9; });
    return false;
  }
  function numericOk(ex, val) {
    const raw = String(val == null ? '' : val).trim().replace(/[,\s]/g, '').replace(/\u2212/g, '-');
    if (!raw) return false; const v = Number(raw); if (!isFinite(v)) return false;
    const tol = ex.tolerance != null ? Number(ex.tolerance) : Math.max(0.001, Math.abs(Number(ex.answer)) * 0.01);
    return Math.abs(v - Number(ex.answer)) <= tol + 1e-9;
  }
  function correctAnswerText(ex) {
    if (!ex) return '';
    if (ex.type === 'mcq' || ex.type === 'application' || ex.type === 'assertion') return (ex.options || [])[ex.answer] || '';
    if (ex.type === 'truefalse') return ex.answer ? 'True' : 'False';
    if (ex.type === 'fill') return ex.displayAnswer || (ex.accept && ex.accept[0]) || '';
    if (ex.type === 'numeric') return ex.displayAnswer || (ex.answer + (ex.unit ? ' ' + ex.unit : ''));
    return '';
  }

  function footHtml() {
    const cur = currentStep(); if (!cur) return '';
    if (cur.t === 'explain') return `<div class="lp-foot-inner"><button class="btn primary lg lp-cta" data-lp="next">Continue</button></div>`;
    if (cur.t === 'example') return `<div class="lp-foot-inner"><button class="btn primary lg lp-cta" data-lp="${P.reveal ? 'next' : 'reveal'}">${P.reveal ? 'Continue' : 'Show solution'}</button></div>`;
    if (cur.t === 'ex') {
      if (!P.checked) return `<div class="lp-foot-inner"><button class="btn primary lg lp-cta" data-lp="check" ${canCheck() ? '' : 'disabled'}>Check</button></div>`;
      const ex = cur.ex; const showCorrect = !P.isCorrect ? correctAnswerText(ex) : '';
      const last = P.idx >= P.steps.length - 1;
      return `<div class="lp-foot-inner">
        <div class="lp-feedback ${P.isCorrect ? 'ok' : 'bad'}" role="status">
          <div class="lp-fb-head">${ic(P.isCorrect ? 'check' : 'alert', 'sm')}<b>${P.isCorrect ? 'Correct!' : 'Not quite'}</b>${showCorrect ? `<span class="lp-correct">Answer: ${fmt(showCorrect)}</span>` : ''}</div>
          ${ex.explain ? `<p>${fmt(ex.explain)}</p>` : ''}
          <div class="lp-fb-meta">${ex.concept ? `<span class="lp-chip">Concept: ${fmt(ex.concept)}</span>` : ''}${!P.isCorrect ? `<span class="lp-srs-note">Saved to revision · returns tomorrow</span>` : (P.srs ? '<span class="lp-srs-note">Revision scheduled</span>' : '')}</div>
        </div>
        <button class="btn primary lg lp-cta" data-lp="next">${last ? (P.mode === 'revision' ? 'Finish revision' : (P.lesson.test ? 'See results' : 'Finish lesson')) : 'Continue'}</button>
      </div>`;
    }
    return `<div class="lp-foot-inner"><button class="btn primary lg lp-cta" data-lp="next">Continue</button></div>`;
  }

  function renderFoot() {
    const foot = $('#lpFoot'); if (!foot) return;
    const cur = currentStep(); const cls = cur && cur.t === 'ex' && P.checked ? (P.isCorrect ? ' ok' : ' bad') : '';
    foot.className = 'lp-foot' + cls;
    foot.innerHTML = footHtml();
    const input = $('#lpInput'); if (input && !P.checked) { input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (canCheck()) { if (P.cur) {} evaluate(); } } }); }
  }
  function updateTop() {
    const root = ensureRoot();
    const bar = root.querySelector('.lp-bar i'); const count = root.querySelector('.lp-count');
    if (bar) bar.style.width = (P.steps.length ? Math.round((P.idx / P.steps.length) * 100) : 0) + '%';
    if (count) count.textContent = `${P.idx + 1} / ${P.steps.length}`;
  }
  function renderStep(keepScroll) {
    const body = $('#lpBody'); if (!body) return;
    const sc = body.scrollTop; const cur = currentStep();
    body.innerHTML = cur ? stepHtml(cur) : '';
    body.scrollTop = keepScroll ? sc : 0;
    renderFoot(); updateTop();
  }

  function evaluate() {
    const cur = currentStep(); if (!cur || cur.t !== 'ex' || P.checked) return;
    const ex = cur.ex; let correct = false;
    if (ex.type === 'mcq' || ex.type === 'application' || ex.type === 'assertion') correct = P.pick === ex.answer;
    else if (ex.type === 'truefalse') correct = (P.pick === 0) === !!ex.answer;
    else if (ex.type === 'fill') correct = fillOk(ex, P.input);
    else if (ex.type === 'numeric') correct = numericOk(ex, P.input);
    else if (ex.type === 'match') correct = (ex.pairs || []).every((p, i) => P.picks[i] === p[1]);
    P.checked = true; P.isCorrect = correct;
    const res = N.learn.recordAnswer(ex, correct, P.mode === 'revision' ? 'revision' : (P.lesson.test ? 'test' : 'lesson'));
    P.srs = !!(res && res.srs);
    P.results.push({ ex, correct });
    if (P.mode === 'revision') { P.revAnswered++; if (correct) P.revCorrect++; }
    renderStep(true);
    const nextBtn = ensureRoot().querySelector('#lpFoot [data-lp="next"]'); if (nextBtn) try { nextBtn.focus({ preventScroll: true }); } catch (e) { /* optional */ }
  }

  function nextStep() {
    const cur = currentStep(); if (!cur) return;
    if (cur.t === 'example' && !P.reveal) { P.reveal = true; renderStep(false); return; }
    if (cur.t === 'ex' && !P.checked) return;
    if (P.idx < P.steps.length - 1) { P.idx++; resetStep(); renderStep(false); return; }
    if (P.mode === 'revision') return showRevisionResults();
    const correct = P.results.filter(r => r.correct).length; const total = P.results.length;
    const summary = N.learn.completeLesson(P.lesson, correct, total); P.summary = summary;
    showLessonResults(summary, correct, total);
  }

  function closePlayer() {
    const root = ensureRoot();
    root.hidden = true; root.classList.remove('show'); root.innerHTML = '';
    document.body.classList.remove('lesson-open');
    P.open = false;
    N.refresh(false);
  }
  function closeThen(fn) {
    const root = ensureRoot(); root.hidden = true; root.classList.remove('show'); root.innerHTML = '';
    document.body.classList.remove('lesson-open'); P.open = false;
    try { fn(); } finally { if (!P.open) N.refresh(false); }
  }

  function showLessonResults(summary, correct, total) {
    const root = ensureRoot(); const c = byId.get(P.chId) || {};
    const score = total ? Math.round((correct / total) * 100) : 100;
    const isTest = !!P.lesson.test;
    const msg = score === 100 ? 'Perfect — every answer correct!' : score >= 80 ? 'Strong work. Keep the streak going.' : score >= 50 ? 'Good progress. Review the misses and move on.' : 'Mistakes are data. They are saved for revision so they come back at the right time.';
    const wrongConcepts = [];
    P.results.forEach(r => { if (!r.correct && r.ex && r.ex.concept && wrongConcepts.indexOf(r.ex.concept) < 0) wrongConcepts.push(r.ex.concept); });
    const nx = N.learn.nextLesson(P.chId);
    let outcome = '';
    if (isTest) {
      if (summary.passed) {
        outcome = `<div class="lpr-outcome ok">${ic('check', 'sm')} <b>Test passed${summary.mastered ? ' · Chapter mastered!' : ''}</b><span>${summary.passedNow && summary.unlockedNext ? `Next chapter unlocked: ${esc(summary.unlockedNext.title)}` : summary.mastered ? `Mastery ${summary.mastery}% — this chapter is complete.` : `Mastery ${summary.mastery}%. Keep revising to cross 80% mastery.`}</span></div>`;
      } else {
        outcome = `<div class="lpr-outcome bad">${ic('alert', 'sm')} <b>Not yet — you need 70% to pass.</b><span>The next chapter stays locked. Do targeted revision on the weak concepts below, then retake the test.</span></div>`;
      }
    }
    let actions = '';
    if (isTest && !summary.passed) {
      actions = `<button class="btn primary lg" data-lp="revise-chapter">${ic('revision', 'sm')} Revise weak topics</button><button class="btn" data-lp="retry">Retake test</button><button class="btn" data-lp="chapter">Back to chapter</button>`;
    } else if (isTest && summary.passed) {
      actions = `${summary.passedNow && summary.unlockedNext ? `<button class="btn primary lg" data-lp="next-chapter" data-next-ch="${summary.unlockedNext.id}">${ic('play', 'sm')} Open next chapter</button>` : ''}${nx && nx.type !== 'test' ? `<button class="btn ${summary.passedNow && summary.unlockedNext ? '' : 'primary lg'}" data-lp="next-lesson">Next lesson</button>` : ''}<button class="btn ${summary.passedNow && summary.unlockedNext ? '' : 'primary lg'}" data-lp="chapter">Chapter overview</button><button class="btn" data-lp="retry">Retake test</button>`;
    } else {
      actions = `${nx ? (nx.type === 'test' ? `<button class="btn primary lg" data-lp="next-lesson">${ic('target', 'sm')} Start chapter test</button>` : `<button class="btn primary lg" data-lp="next-lesson">${ic('play', 'sm')} Next lesson</button>`) : `<button class="btn primary lg" data-lp="chapter">Chapter overview</button>`}<button class="btn" data-lp="chapter">Chapter overview</button><button class="btn" data-lp="retry">Retry lesson</button>`;
    }
    root.innerHTML = `<div class="lesson-overlay lp-results"><div class="lpr-scroll"><div class="lpr-card">
      <div class="lpr-eyebrow">${isTest ? 'Chapter test complete' : 'Lesson complete'}${c.title ? ' · ' + esc(c.title) : ''}</div>
      <div class="lpr-ring" style="--p:${score}%"><b>${score}%</b><span>${correct} / ${total} correct</span></div>
      <h2>${score === 100 ? 'Perfect!' : score >= 70 ? 'Well done!' : 'Keep building.'}</h2>
      <p class="lpr-sub">${esc(msg)}</p>
      <div class="lpr-xp">+${summary.totalXpEarned} XP${summary.achievements && summary.achievements.length ? ` · ${summary.achievements.length} achievement${summary.achievements.length > 1 ? 's' : ''} unlocked` : ''}</div>
      ${outcome}
      ${wrongConcepts.length ? `<div class="lpr-weak"><div class="lpr-weak-lbl">Saved to revision · weak concepts</div><div class="row wrap" style="gap:6px;justify-content:center">${wrongConcepts.map(w => `<span class="weak-chip">${fmt(w)}</span>`).join('')}</div></div>` : ''}
      ${isTest && summary.passed && !summary.mastered ? `<p class="lpr-note">Mastery is ${summary.mastery}%. To master the chapter (80%+): keep accuracy high, clear weak concepts in revision, and retake the test if needed.</p>` : ''}
      <div class="lpr-actions">${actions}</div>
    </div></div></div>`;
  }

  function showRevisionResults() {
    const root = ensureRoot(); const total = P.revAnswered || 0, correct = P.revCorrect || 0;
    const score = total ? Math.round((correct / total) * 100) : 0; const xp = correct * 4;
    const wrong = P.results.filter(r => !r.correct);
    const dueLeft = N.learn.srsDue().length;
    root.innerHTML = `<div class="lesson-overlay lp-results"><div class="lpr-scroll"><div class="lpr-card">
      <div class="lpr-eyebrow">Revision complete · spaced repetition</div>
      <div class="lpr-ring" style="--p:${score}%"><b>${score}%</b><span>${correct} / ${total} recalled</span></div>
      <h2>${score === 100 ? 'Recalled cleanly!' : score >= 60 ? 'Revision done.' : 'These need another look.'}</h2>
      <p class="lpr-sub">Correct items return later; missed items come back tomorrow and stay in your weak list until you recall them.</p>
      <div class="lpr-xp">+${xp} XP</div>
      ${dueLeft ? `<p class="lpr-note">${dueLeft} more item${dueLeft > 1 ? 's' : ''} still due today.</p>` : '<p class="lpr-note">Daily revision queue is clear.</p>'}
      ${wrong.length ? `<div class="lpr-weak"><div class="lpr-weak-lbl">Still weak · revise again</div><div class="row wrap" style="gap:6px;justify-content:center">${wrong.map(w => `<span class="weak-chip">${fmt(w.ex.concept || 'Concept')}</span>`).join('')}</div></div>` : ''}
      <div class="lpr-actions">${wrong.length ? `<button class="btn primary lg" data-lp="retry-wrong">Retry missed questions</button>` : ''}<button class="btn ${wrong.length ? '' : 'primary lg'}" data-lp="close">Done</button></div>
    </div></div></div>`;
  }

  function openRevision(type, chId) {
    let items = N.learn.revisionQueue(type, chId);
    if (!items.length) {
      if (chId) N.toast('No weak questions saved for this chapter yet — they appear automatically when you miss one');
      else N.toast(type === 'weekly' ? 'Nothing scheduled in the next 7 days yet' : type === 'mixed' ? 'No due or weak questions yet' : 'Daily revision queue is clear');
      return;
    }
    items = items.slice(0, 10);
    const ch = chId ? byId.get(chId) : null;
    let title = 'Daily revision'; if (type === 'weekly') title = 'Weekly revision'; else if (type === 'mixed') title = 'Mixed-subject revision'; else if (type === 'chapter') title = (ch ? ch.title : 'Chapter') + ' revision';
    openPlayer({ id: 'revision-' + Date.now(), title, xp: 0, test: false, steps: items.map(it => ({ t: 'ex', ex: it.ex })), chId: chId || '' }, { mode: 'revision', title });
  }

  function wirePlayerEvents() {
    const root = ensureRoot();
    root.addEventListener('click', e => {
      const el = e.target.closest('[data-lp]'); if (!el || !root.contains(el)) return;
      e.preventDefault(); e.stopPropagation();
      const act = el.dataset.lp;
      if (act === 'close') { closePlayer(); return; }
      if (act === 'opt') { if (P.checked) return; P.pick = Number(el.dataset.i); renderStep(true); return; }
      if (act === 'reveal') { P.reveal = true; renderStep(false); return; }
      if (act === 'check') { if (canCheck() && !P.checked) evaluate(); return; }
      if (act === 'next') { nextStep(); return; }
      if (act === 'retry') { openPlayer(P.lesson, {}); return; }
      if (act === 'chapter') { const chId = P.chId; closeThen(() => openChapterLearn(chId)); return; }
      if (act === 'revise-chapter') { const chId = P.chId; closeThen(() => openRevision('chapter', chId)); return; }
      if (act === 'next-chapter') { const id = el.dataset.nextCh; closeThen(() => openChapterLearn(id)); return; }
      if (act === 'next-lesson') {
        const chId = P.chId; const nx = N.learn.nextLesson(chId);
        if (nx) openPlayer(nx.lesson, {}); else { closeThen(() => openChapterLearn(chId)); }
        return;
      }
      if (act === 'retry-wrong') {
        const wrong = P.results.filter(r => !r.correct).map(r => ({ t: 'ex', ex: r.ex }));
        if (!wrong.length) { closePlayer(); return; }
        openPlayer({ id: 'revision-retry-' + Date.now(), title: 'Retry missed questions', xp: 0, test: false, steps: wrong, chId: '' }, { mode: 'revision', title: 'Retry missed questions' });
        return;
      }
    });
    root.addEventListener('input', e => {
      if (e.target && e.target.id === 'lpInput') { P.input = e.target.value; renderFoot(); }
    });
    root.addEventListener('change', e => {
      const m = e.target && e.target.getAttribute && e.target.getAttribute('data-lp-match');
      if (m != null) { P.picks[Number(m)] = e.target.value; renderFoot(); }
    });
    root.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target && e.target.id === 'lpInput') { e.preventDefault(); if (currentStep() && currentStep().t === 'ex' && !P.checked && canCheck()) evaluate(); }
    });
  }

  /* ============================================================
     Smart revision card (used by Revision view)
     ============================================================ */
  function smartRevisionHtml() {
    const srs = Object.values(N.state.learn.srs || {});
    const due = N.learn.srsDue(); const upcoming = N.learn.srsUpcoming(7);
    const weak = N.learn.weakTopics(); const weekly = N.learn.revisionQueue('weekly'); const mixed = N.learn.revisionQueue('mixed');
    const topWeak = weak.slice(0, 8);
    const nextDue = upcoming[0] || (srs.length ? srs.slice().sort((a, b) => String(a.due).localeCompare(String(b.due)))[0] : null);
    const fcDue = N.flashDueCount ? N.flashDueCount() : 0, fcTotal = N.flashTotal ? N.flashTotal() : 0;
    return `<section class="smart-rev card">
      <div class="smart-rev-head">
        <div>
          <div class="eyebrow">Smart revision · spaced repetition</div>
          <h2>Revise what you actually got wrong.</h2>
          <p class="muted">Every wrong answer from lessons, tests and practice is saved automatically. Easy items return later; forgotten items return sooner. ${srs.length ? `Next item due ${nextDue && nextDue.due ? fmtShort(nextDue.due) : 'today'}.` : 'Nothing saved yet.'}</p>
        </div>
        <div class="smart-rev-actions">
          <button class="btn primary" data-rev-session="daily" ${due.length ? '' : 'disabled'}>${ic('revision', 'sm')} Daily · ${due.length} due</button>
          <button class="btn" data-rev-session="weekly" ${weekly.length ? '' : 'disabled'}>Weekly · ${weekly.length}</button>
          <button class="btn" data-rev-session="mixed" ${mixed.length ? '' : 'disabled'}>Mixed subjects · ${mixed.length}</button>
          <button class="btn" data-open-flash-due ${fcDue ? '' : 'disabled'}>${ic('star', 'sm')} Flashcards · ${fcDue} due</button>
        </div>
      </div>
      <div class="smart-rev-stats">
        <div class="sr-stat"><b>${due.length}</b><span>questions due</span></div>
        <div class="sr-stat"><b>${fcDue}</b><span>flashcards due (of ${fcTotal})</span></div>
        <div class="sr-stat"><b>${upcoming.length}</b><span>questions in next 7 days</span></div>
        <div class="sr-stat"><b>${weak.length}</b><span>weak concepts</span></div>
      </div>
      ${topWeak.length ? `<div class="sr-weak"><div class="lbl">Weak topics · click to revise the chapter</div><div class="row wrap" style="gap:6px">${topWeak.map(w => `<button class="weak-chip" data-rev-chapter="${w.chId}"><span class="subj ${subjClass(w.subject)}">${esc(w.subject)}</span> ${fmt(w.concept)} <em>×${w.wrong}</em></button>`).join('')}</div></div>` : `<p class="muted" style="font-size:12.5px">Weak concepts appear here after you miss questions. ${srs.length ? '' : 'Start a lesson and answer its checks to begin.'}</p>`}
    </section>`;
  }

  /* ============================================================
     Delegated navigation for path / revision / chapter buttons
     ============================================================ */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-rev-session],[data-rev-chapter],[data-open-chapter],[data-start-next],[data-open-lesson],[data-open-flash-due]');
    if (!t || t.isConnected === false) return;
    if (t.closest('#lessonRoot')) return; // player has its own handler
    if (t.hasAttribute('data-open-flash-due')) { e.preventDefault(); if (N.openFlash) N.openFlash({ dueOnly: true, autoStart: true }); return; }
    if (t.hasAttribute('data-rev-session')) {
      e.preventDefault(); const type = t.dataset.revSession; const ch = t.dataset.revChapter || ''; openRevision(type, ch); return;
    }
    if (t.hasAttribute('data-rev-chapter')) { e.preventDefault(); openRevision('chapter', t.dataset.revChapter); return; }
    if (t.hasAttribute('data-open-chapter')) { e.preventDefault(); openChapterLearn(t.dataset.openChapter); return; }
    if (t.hasAttribute('data-start-next')) { e.preventDefault(); startNextForChapter(t.dataset.startNext); return; }
    if (t.hasAttribute('data-open-lesson')) { e.preventDefault(); openLessonById(t.dataset.openLesson); return; }
  });

  wirePlayerEvents();

  N.learnRenderCourse = renderCourseView;
  N.openChapterLearn = openChapterLearn;
  N.openRevision = openRevision;
  N.smartRevisionHtml = smartRevisionHtml;
  N.startNextForChapter = startNextForChapter;
  N.openLessonById = openLessonById;
  N.player = { open: openPlayer, close: closePlayer, get state() { return P; } };
  N.arOptions = AR_OPTIONS;
})();

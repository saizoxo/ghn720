/* Course: Duolingo-style roadmap of lessons + step-by-step lesson sheet */
(function () {
  'use strict';
  const N = window.NEET;
  const { CHAPTERS, SUBJECTS, DATA, $, $$, esc, ic, pct, fmtShort, fmtDate, TODAY } = N;
  const A = window.SAKURA_APPROACH || { examples: {} };

  /* ---------- chapter → approach (question type + playbook) and visual sim ---------- */
  const APPROACH_RULES = [
    [/Genetics|Inheritance|Variation|Evolution|Molecular Basis/i, 'PQ11', 'PB11'],
    [/Biotechnology/i, 'PQ16', 'PB15'],
    [/Ecology|Organisms and Populations|Ecosystem|Biodiversity|Microbes in Human Welfare/i, 'PQ15', 'PB14'],
    [/Photosynthesis|Respiration in Plants|Plant Growth/i, 'PQ14', 'PB13'],
    [/Reproduction in Flowering|Morphology of Flowering|Anatomy of Flowering/i, 'PQ13', 'PB13'],
    [/Cell Cycle|Cell: The Unit|Biomolecules/i, 'PQ13', 'PB11'],
    [/Human Reproduction|Reproductive Health|Body Fluids|Breathing|Excretory|Locomotion|Neural Control|Chemical Coordination|Human Health|Structural Organisation/i, 'PQ12', 'PB12'],
    [/Coordination|d- and f-Block|p-Block|Periodic|Hydrogen|s-Block/i, 'PQ10', 'PB08'],
    [/Kinetics|Solutions/i, 'PQ08', 'PB10'],
    [/Equilibrium|Thermodynamics|Electrochemistry|Redox/i, 'PQ07', 'PB09'],
    [/Organic|Hydrocarbons|Haloalkanes|Alcohols|Aldehydes|Amines/i, 'PQ09', 'PB07'],
    [/Chemical Bonding|Molecular Structure/i, 'PQ10', 'PB08'],
    [/Basic Concepts of Chemistry|Some Basic Concepts/i, 'PQ06', 'PB06'],
    [/Current Electricity|Electrostatic|Capacitance/i, 'PQ01', 'PB01'],
    [/Ray Optics|Wave Optics|Optical Instruments/i, 'PQ03', 'PB03'],
    [/Dual Nature|Atoms|Nuclei|Semiconductor/i, 'PQ04', 'PB04'],
    [/Magnetism|Electromagnetic Induction|Alternating Current|Electromagnetic Waves/i, 'PQ05', 'PB05'],
    [/Semiconductor|Current Electricity|Electrostatic|Capacitor/i, 'PQ01', 'PB01']
  ];
  const SUBJECT_DEFAULT = {
    Physics: ['PQ02', 'PB02'],
    Chemistry: ['PQ06', 'PB06'],
    Biology: ['PQ12', 'PB12']
  };
  const SUBJECT_SIM = { Physics: 'proj', Chemistry: 'vsepr', Biology: 'o2' };

  function approachForChapter(id) {
    const c = N.byId.get(id); if (!c) return null;
    const hay = `${c.title} ${c.area || ''} ${c.tags || ''} ${c.focus || ''}`;
    let pick = null;
    for (const [re, pq, pb] of APPROACH_RULES) if (re.test(hay)) { pick = [pq, pb]; break; }
    if (!pick) pick = SUBJECT_DEFAULT[c.subject] || SUBJECT_DEFAULT.Biology;
    // Subject-specific rules first: don't let a Biology word match a Physics chapter and vice versa.
    if (c.subject === 'Physics' && !/^PQ0[1-5]$/.test(pick[0])) pick = SUBJECT_DEFAULT.Physics;
    if (c.subject === 'Chemistry' && !/^PQ(06|07|08|09|10)$/.test(pick[0])) pick = SUBJECT_DEFAULT.Chemistry;
    if (c.subject === 'Biology' && !/^PQ1[1-6]$/.test(pick[0])) pick = SUBJECT_DEFAULT.Biology;
    const pq = DATA.practice.questionTypes.find(x => x.id === pick[0]) || null;
    const pb = DATA.playbooks.find(x => x.id === pick[1]) || null;
    return { pq, pb };
  }

  const SIM_RULES = [
    [/photoelectric|dual nature|atoms|nuclei|semiconductor/i, 'photo'],
    [/ray optics|optical instrument|lens/i, 'lens'],
    [/oscillation|shm/i, 'shm'],
    [/motion in a plane|projectile|units.*measurement/i, 'proj'],
    [/chemical bonding|molecular structure|vsepr/i, 'vsepr'],
    [/inheritance|variation|genetics|molecular basis/i, 'punnett'],
    [/body fluids|circulation|cardiac|health.*disease/i, 'cardiac'],
    [/breathing|exchange of gases|respiration|biomolecule|enzyme/i, 'o2']
  ];
  function simFor(c) {
    const hay = `${c.title} ${c.area || ''} ${c.tags || ''} ${c.focus || ''}`;
    const sims = (N._lab && N._lab.sims) || [];
    for (const [re, id] of SIM_RULES) if (re.test(hay)) { const s = sims.find(x => x.id === id); if (s) return s; }
    return sims.find(x => x.id === SUBJECT_SIM[c.subject]) || null;
  }
  function cardsFor(c) {
    const all = Array.isArray(window.NCERT_FLASHCARDS) ? window.NCERT_FLASHCARDS : [];
    const title = c.title.toLowerCase();
    const hits = all.filter(x => x.chapter && (x.chapter.toLowerCase() === title || title.includes(x.chapter.toLowerCase()) || x.chapter.toLowerCase().includes(title)));
    const formula = hits.filter(x => x.type === 'formula' || /formula/i.test(x.id));
    return formula.concat(hits.filter(x => !formula.includes(x)));
  }
  function ncertKeys(id) {
    const m = (window.NCERT_LIB && window.NCERT_LIB.manifest && window.NCERT_LIB.manifest.map) || {};
    return m[id] || [];
  }
  function scheduleMap() {
    const days = N.planDays(120, TODAY);
    const dateFor = {}; const deadline = N.planDeadline(TODAY);
    days.forEach(d => d.items.forEach(it => { if (!dateFor[it.chapter.id]) dateFor[it.chapter.id] = { date: d.date, stretch: d.date > deadline }; }));
    return dateFor;
  }
  function courseOverview() {
    const pool = N.planPool();
    const plan = N.planFor(TODAY, { preview: true });
    const dateFor = scheduleMap();
    const done = pool.filter(c => N.csPeek(c.id).status > 0);
    const todayIds = new Set(plan.items.map(i => i.chapter.id));
    return { pool, plan, dateFor, done, todayIds };
  }

  function nodeHtml(c, idx, ov) {
    const st = N.csPeek(c.id), isDone = st.status > 0, isToday = ov.todayIds.has(c.id);
    const sched = ov.dateFor[c.id];
    const isStretch = !isDone && !isToday && (!sched || sched.stretch);
    const state = isDone ? 'done' : isToday ? 'today' : isStretch ? 'stretch' : 'next';
    const when = isDone ? 'Learned' : isToday ? 'Today' : sched ? (sched.stretch ? 'Stretch · ' + fmtShort(sched.date) : fmtShort(sched.date)) : 'Stretch · if time';
    return `<button class="lesson-node ${state}" data-lesson="${c.id}" style="animation-delay:${Math.min(idx, 9) * 22}ms" aria-label="${esc(c.title)} · ${when}">
      <span class="node-dot">${isDone ? ic('check', 'sm') : isToday ? ic('play', 'sm') : idx + 1}</span>
      <span class="node-main">
        <span class="node-title">${esc(c.title)}</span>
        <span class="node-meta">${when} · ${c.avg.toFixed(1)} Q/paper${isDone && st.rev && st.rev.next ? ' · revise ' + fmtShort(st.rev.next) : ''}</span>
      </span>
      <span class="node-go">${ic('chev', 'sm')}</span>
    </button>`;
  }

  function renderCourse() {
    const ov = courseOverview();
    const hy = ov.plan.hy;
    const subj = (N.F.course && N.F.course.subject) || 'All';
    const sBand = CHAPTERS.filter(c => c.priority === 'S').length;
    const nextItem = ov.plan.items[0];
    const due = ov.plan.due;
    const subjList = SUBJECTS.filter(s => subj === 'All' || s === subj);

    $('#view').innerHTML = `
      <div class="page-head">
        <div>
          <h1>Your course, one lesson at a time.</h1>
          <p class="lede">${hy ? `The ${sBand} high-yield S-band chapters, split into a daily path.` : `All ${CHAPTERS.length} chapters, split into a daily path.`} Each lesson is short: read the NCERT pages, check the approach, recall one card, solve 5 PYQs, mark it learned. Miss a day and the path re-schedules itself.</p>
        </div>
        <div class="row wrap">
          <button class="btn" data-goto="syllabus">Chapter table</button>
          <button class="btn" data-goto="approach">Approach</button>
        </div>
      </div>

      <div class="course-bar card">
        <label class="switch-label" for="courseHy" title="S-band chapters appeared in every 2022–2026 paper; off shows all 81 chapters">
          <input class="switch" id="courseHy" type="checkbox" role="switch" ${hy ? 'checked' : ''}>
          <span><b>High-yield only</b><span class="switch-sub">${hy ? sBand + ' of ' + CHAPTERS.length + ' chapters' : 'all ' + CHAPTERS.length + ' shown'}</span></span>
        </label>
        <div class="course-stat"><b>${ov.done.length}/${ov.pool.length}</b><span>learned</span></div>
        <div class="course-stat"><b>${ov.plan.pace}/day</b><span>pace until ${fmtShort(ov.plan.deadline)}</span></div>
        <div class="course-stat"><b>${ov.plan.pendingCount}</b><span>still to learn</span></div>
        <div class="seg" id="courseSubj" role="tablist" aria-label="Filter roadmap by subject">
          ${['All', ...SUBJECTS].map(s => `<button class="${subj === s ? 'active' : ''}" data-sub="${s}">${s}</button>`).join('')}
        </div>
      </div>

      ${ov.plan.overflow > 0 ? `<div class="note-box warn" style="margin-bottom:14px"><b>The plan is trimmed to stay achievable.</b> ${ov.plan.overflow} lower-priority chapter${ov.plan.overflow > 1 ? 's are' : ' is'} beyond ${fmtShort(ov.plan.deadline)} at ${ov.plan.cap} new chapters/day — they are marked “Stretch” below. Focus on the scheduled lessons first; nothing is lost.</div>` : ''}

      ${nextItem || due.length ? `<section class="next-lesson card">
        <div class="next-lesson-main">
          <div class="lbl">${due.length ? 'Revision first' : 'Next lesson'}</div>
          <h2>${due.length ? `${esc(due[0].title)} is due for revision` : esc(nextItem.chapter.title)}</h2>
          <p>${due.length
            ? `${due.length} chapter${due.length > 1 ? 's' : ''} due today. Clear the revision queue, then continue the course.`
            : `${esc(nextItem.chapter.subject)} · ${nextItem.chapter.avg.toFixed(1)} Q/paper${nextItem.carriedDays ? ` · carried over from ${fmtShort(nextItem.from)} (${nextItem.carriedDays} day${nextItem.carriedDays > 1 ? 's' : ''} ago)` : ''} · read NCERT, recall, then mark learned.`}</p>
        </div>
        <div class="row wrap">
          ${due.length ? `<button class="btn" data-goto="revision">Open revision queue</button>` : ''}
          ${nextItem ? `<button class="btn primary" data-lesson="${nextItem.chapter.id}">${ic('play', 'sm')} Start lesson</button>` : ''}
        </div>
      </section>` : `<div class="note-box info" style="margin-bottom:14px"><b>Every scheduled chapter is learned.</b> Keep the revision ladder and PYQ practice going — or switch high-yield off to add the remaining chapters.</div>`}

      ${(() => {
        const week = N.planDays(7, TODAY).filter(d => d.items.length);
        if (!week.length) return '';
        return `<section class="week-strip card">
          <div class="week-strip-head">
            <div><div class="eyebrow">Day by day</div><h3>Next 7 study days</h3></div>
            <p class="muted">Preview only — finish or miss a lesson and this recomputes.</p>
          </div>
          <div class="week-days">${week.map(d => `<div class="week-day ${d.date === TODAY ? 'today' : ''}">
            <div class="wd-date"><b>${d.date === TODAY ? 'Today' : esc(fmtDate(d.date, { weekday: 'short' }))}</b><span>${fmtShort(d.date)}</span></div>
            <div class="wd-items">${d.items.map(it => `<button class="wd-item" data-lesson="${it.chapter.id}"><span class="subj ${it.chapter.subject.toLowerCase()}">${esc(it.chapter.subject)}</span><span class="wd-title">${esc(it.chapter.title)}</span></button>`).join('')}</div>
          </div>`).join('')}</div>
        </section>`;
      })()}

      <div class="tracks ${subjList.length === 1 ? 'one' : ''}">
        ${subjList.map(s => {
          const list = ov.pool.filter(c => c.subject === s).sort((a, b) => {
            const da = (ov.dateFor[a.id] && ov.dateFor[a.id].date) || '9999-12-31', db = (ov.dateFor[b.id] && ov.dateFor[b.id].date) || '9999-12-31';
            const ad = N.csPeek(a.id).status > 0 ? 0 : 1, bd = N.csPeek(b.id).status > 0 ? 0 : 1;
            return ad - bd || da.localeCompare(db) || b.avg - a.avg;
          });
          const done = list.filter(c => N.csPeek(c.id).status > 0).length;
          return `<section class="track">
            <div class="track-head">
              <div><span class="subj ${s.toLowerCase()}">${esc(s)}</span><h3>${esc(s)} path</h3></div>
              <span class="track-count">${done}/${list.length}</span>
              <div class="meter track-meter"><i style="width:${pct(done, list.length)}%"></i></div>
            </div>
            <div class="path">${list.map((c, i) => nodeHtml(c, i, ov)).join('')}</div>
          </section>`;
        }).join('')}
      </div>

      <div class="note-box info" style="margin-top:16px"><b>How the path adapts:</b> finishing a lesson (Mark learned, or ticking a PYQ year) removes it from the queue. If you skip a lesson it stays first with a “carried over” label and the rest re-spread over the days left, up to ${ov.plan.cap} new chapters a day. Revisions pile on from the 1·3·7·15·30·45-day ladder.</div>
    `;

    $('#courseHy')?.addEventListener('change', e => {
      N.state.profile.highYieldOnly = e.target.checked;
      N.save(); N.refresh(false);
      N.toast(e.target.checked ? 'High-yield only: S-band chapters' : 'Showing all 81 chapters');
    });
    $$('#courseSubj button').forEach(b => b.addEventListener('click', () => { N.F.course = { subject: b.dataset.sub }; renderCourse(); }));
    $$('[data-goto]', $('#view')).forEach(b => b.addEventListener('click', () => N.navigate(b.dataset.goto)));
    $$('[data-lesson]', $('#view')).forEach(b => b.addEventListener('click', () => openLesson(b.dataset.lesson)));
  }

  function openLesson(id) {
    const c = N.byId.get(id); if (!c) return;
    const st = N.cs(id);
    const sim = simFor(c);
    const cards = cardsFor(c);
    const card = cards[0] || null;
    const keys = ncertKeys(id);
    const hasNCERT = keys.length > 0;
    const ap = approachForChapter(id);
    const ex = ap && ap.pq && A.examples ? A.examples[ap.pq.id] : null;
    const done = st.status > 0;
    const years = ['2022', '2023', '2024', '2025', '2026'];
    const pyqDone = years.some(y => st.years && st.years[y]);
    const steps = [
      { n: 1, title: 'Read the NCERT pages', text: hasNCERT ? 'Open the offline chapter and read it with a pencil; mark lines, diagrams and exceptions.' : 'This chapter is no longer printed in full in the rationalised NCERT — use your coaching notes or an older NCERT.', done: !!st.ncert.read },
      { n: 2, title: 'Check what is tested and how to approach it', text: `${c.focus}`, done: done },
      { n: 3, title: 'Recall one card without notes', text: card ? 'Flip the card below, say the answer aloud, then reveal it.' : 'Open the flashcard deck for this subject and recall one card.', done: false },
      { n: 4, title: 'Solve 5 PYQs of this chapter', text: 'In Practice, tick a year only after you truly solved that chapter’s questions from that paper.', done: pyqDone },
      { n: 5, title: 'Mark it learned', text: 'This moves the chapter into the revision ladder (1·3·7·15·30·45 days) and frees the slot for the next lesson.', done: done }
    ];
    N.openModal(`
      <div class="modal-head">
        <div>
          <div class="eyebrow">${esc(c.subject)}${c.subject === 'Biology' && c.stream ? ' · ' + esc(c.stream) : ''} · ${esc(c.area || '')} · ${c.avg.toFixed(1)} Q/paper</div>
          <h2>${esc(c.title)}</h2>
          <div class="detail-meta"><span class="prio ${c.priority}">${c.priority}</span><span class="tag">${esc(c.tags || '')}</span>${done ? `<span class="tag grade-A">Learned · revise ${fmtShort(st.rev.next)}</span>` : `<span class="tag">Not started</span>`}</div>
        </div>
        <button class="close-x" data-close="1" aria-label="Close">${ic('close')}</button>
      </div>
      <div class="modal-body">
        <ol class="lesson-steps">
          ${steps.map(s => `<li class="lesson-step ${s.done ? 'done' : ''}">
            <span class="ls-num">${s.done ? ic('check', 'sm') : s.n}</span>
            <div><b>${esc(s.title)}</b><p>${esc(s.text)}</p></div>
          </li>`).join('')}
        </ol>

        ${ap && ap.pq ? `<section class="lesson-approach">
          <div class="lbl">How to approach questions from this chapter · ${esc(ap.pq.id)} ${esc(ap.pq.title)}</div>
          <p class="la-first"><b>First move:</b> ${esc(ap.pq.first)}</p>
          <p class="la-trap"><b>Trap:</b> ${esc(ap.pq.watch)}</p>
          ${ap.pb ? `<p class="la-pb"><b>Playbook:</b> ${esc(ap.pb.title)} — ${esc(ap.pb.steps.length)} steps, ${esc(ap.pb.formulas.length)} formulas.</p>` : ''}
          ${ex ? `<details class="lesson-example"><summary>Worked example · ${esc(c.subject)}</summary>
            <p><b>Q.</b> ${esc(ex.q)}</p><p><b>Analyse.</b> ${esc(ex.analyze)}</p><p><b>Solution.</b> ${esc(ex.solve)}</p>
          </details>` : ''}
        </section>` : ''}

        <div class="lesson-trap"><b>Trap that costs marks:</b> ${esc(c.trap)}</div>

        ${card ? `<div class="mini-recall" id="lessonCard">
          <div class="eyebrow">Quick recall · ${esc(card.type || 'card')}</div>
          <p class="mr-front">${esc(card.front)}</p>
          <p class="mr-back hidden" id="lessonCardBack">${esc(card.back)}</p>
          <button class="btn sm" id="lessonReveal">Reveal answer</button>
        </div>` : ''}

        <div class="lesson-actions">
          ${hasNCERT ? `<button class="btn primary" data-lesson-act="ncert">${ic('book', 'sm')} Read NCERT offline</button>` : ''}
          ${sim ? `<button class="btn" data-lesson-act="sim">${ic('play', 'sm')} Interactive diagram · ${esc(sim.title)}</button>` : ''}
          <button class="btn" data-lesson-act="cards">${ic('star', 'sm')} Flashcards (${cards.length})</button>
          <button class="btn" data-lesson-act="approach">${ic('playbook', 'sm')} Open Approach</button>
          <button class="btn" data-lesson-act="chapter">${ic('syllabus', 'sm')} Chapter sheet &amp; PYQ years</button>
        </div>
        <p class="muted" style="font-size:12px;line-height:1.5;margin-top:10px">Marks ~${c.marks} per paper across the last five papers (third-party estimate, ±1 per year). ${hasNCERT ? 'NCERT reading is bundled offline.' : 'No rationalised NCERT chapter exists for this topic.'}</p>
      </div>
      <div class="modal-foot">
        <button class="btn" data-close="1">Close</button>
        ${done ? `<button class="btn" data-lesson-act="revise">${ic('check', 'sm')} Mark revised today</button>` : `<button class="btn primary" data-lesson-act="learn">${ic('check', 'sm')} Mark learned</button>`}
      </div>`, 'wide');

    const root = $('#modalRoot');
    $('#lessonReveal', root)?.addEventListener('click', () => {
      const b = $('#lessonCardBack', root); if (!b) return;
      const hidden = b.classList.toggle('hidden');
      $('#lessonReveal', root).textContent = hidden ? 'Reveal answer' : 'Hide answer';
    });
    $$('[data-lesson-act]', root).forEach(b => b.addEventListener('click', () => {
      const act = b.dataset.lessonAct;
      if (act === 'ncert') { N.closeModal(); st.ncert.read = true; N.save(); N.openNCERTFor(id); return; }
      if (act === 'sim') { N.closeModal(); N.F.ap = { tab: 'lab', subject: 'All', q: '', focus: '', sim: sim ? sim.id : '' }; N.navigate('approach'); return; }
      if (act === 'cards') { N.closeModal(); if (N.openFlash) N.openFlash(c.subject); else N.navigate('library'); return; }
      if (act === 'approach') { N.closeModal(); N.F.ap = { tab: 'method', subject: 'All', q: '', focus: ap && ap.pq ? ap.pq.id : '' }; N.navigate('approach'); return; }
      if (act === 'chapter') { N.closeModal(); if (N.openChapter) N.openChapter(id); return; }
      if (act === 'learn') { N.closeModal(); N.markLearned(id); return; }
      if (act === 'revise') { N.closeModal(); const next = N.markRevised(id); N.save(); N.refresh(); N.toast(`${c.title} revised · next check ${fmtShort(next)}`); return; }
    }));
  }

  N.renderCourse = renderCourse;
  N.openLesson = openLesson;
  N.simForChapter = simFor;
  N.cardsForChapter = cardsFor;
  N.approachForChapter = approachForChapter;
  N.ncertKeysFor = ncertKeys;
})();

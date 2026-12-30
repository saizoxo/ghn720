/* Question Bank: every chapter's full analysis, worked examples, MCQs and flashcard recall in one view */
(function () {
  'use strict';
  const N = window.NEET;
  const { CHAPTERS, SUBJECTS, byId, $, $$, fmt, ic, F, TODAY } = N;
  const YEARS = ['2022', '2023', '2024', '2025', '2026'];
  const SRC_LABEL = { bank: 'Question bank', quiz: 'Curated NEET quiz', recall: 'Flashcard recall', numeric: 'Numerical', assertion: 'Assertion–Reason' };
  const DIFF_CLASS = { easy: 'grade-A', moderate: 'grade-B', hard: 'grade-C' };

  function allQuestionsFor(chId, c) {
    const L = N._learnContent || {};
    const pack = N.bankForChapter(chId) || {};
    const out = [];
    (pack.mcqs || []).forEach((m, i) => out.push({
      key: `bank-${chId}-${i + 1}`, src: 'bank', q: m.q, options: m.options || [], answer: m.answer,
      explain: m.explain || '', diff: m.diff || 'moderate', topic: m.topic || ''
    }));
    (L.QUIZ_BY && L.QUIZ_BY[chId] || []).forEach((x, i) => out.push({
      key: `quiz-${chId}-${i + 1}`, src: 'quiz', q: x.question, options: x.options || [], answer: x.answer,
      explain: x.explanation || '', diff: x.difficulty || 'moderate', topic: ''
    }));
    const cards = (L.CARDS_BY && L.CARDS_BY[chId]) || [];
    if (L.cardMcq) cards.forEach((card, i) => {
      const m = L.cardMcq(card, chId, cards, i);
      if (m) out.push({ key: m.id, src: 'recall', q: m.q, options: m.options, answer: m.answer, explain: m.explain, diff: 'easy', topic: m.concept || '' });
    });
    const extra = (window.SAKURA_EXTRA || {})[chId] || {};
    (extra.numeric || []).forEach((x, i) => out.push({
      key: `num-${chId}-${i + 1}`, src: 'numeric', q: x.q, options: [], answerText: x.display || ((x.answer != null ? x.answer : '') + (x.unit ? ' ' + x.unit : '')),
      explain: x.explain || '', diff: x.diff || 'moderate', topic: x.concept || ''
    }));
    (extra.assertion || []).forEach((x, i) => out.push({
      key: `ar-${chId}-${i + 1}`, src: 'assertion', q: x.q || 'Assertion–Reason', assertion: x.assertion, reason: x.reason,
      options: x.options || N.arOptions || [], answer: x.answer, explain: x.explain || '', diff: x.diff || 'hard', topic: x.concept || ''
    }));
    return out;
  }

  function chapterList(subject) {
    return CHAPTERS.filter(c => subject === 'All' || c.subject === subject)
      .slice().sort((a, b) => SUBJECTS.indexOf(a.subject) - SUBJECTS.indexOf(b.subject) || b.avg - a.avg || a.title.localeCompare(b.title));
  }

  function exampleHtml(e, i) {
    return `<details class="concept bank-ex" ${i === 0 ? 'open' : ''}>
      <summary>
        <span class="tag">Example ${i + 1}</span>
        <div class="c-title" style="min-width:0;flex:1">${fmt(e.q)}</div>
        <svg class="icon sum-chev"><use href="#i-chev"/></svg>
      </summary>
      <div class="c-body">
        ${e.plan ? `<div class="c-block"><div class="lbl">Plan</div><p>${fmt(e.plan)}</p></div>` : ''}
        ${(e.steps || []).length ? `<div class="c-block solve"><div class="lbl">Working</div><ol class="step-list">${e.steps.map(s => `<li>${fmt(s)}</li>`).join('')}</ol></div>` : ''}
        <div class="c-block solve"><div class="lbl">Answer</div><p><b>${fmt(e.answer || '')}</b></p></div>
      </div>
    </details>`;
  }

  function questionHtml(item, n) {
    const options = (item.options || []).map((o, i) => {
      const right = i === item.answer;
      return `<li class="bank-opt ${right ? 'right' : ''}"><span class="bank-opt-key">${'ABCD'[i] || i}</span><span>${fmt(o)}</span>${right ? `<span class="tag grade-A">Answer</span>` : ''}</li>`;
    }).join('');
    const answerText = item.options && item.options.length && item.answer != null
      ? `${'ABCD'[item.answer] || ''}. ${item.options[item.answer] || ''}`
      : (item.answerText || '');
    return `<details class="concept bank-q" data-bank-q="${fmt(item.key)}">
      <summary>
        <span class="tag mono">Q${n}</span>
        <div style="min-width:0;flex:1">
          <div class="row wrap" style="gap:6px;margin-bottom:3px">
            <span class="tag">${fmt(SRC_LABEL[item.src] || item.src)}</span>
            <span class="tag ${DIFF_CLASS[item.diff] || ''}">${fmt(item.diff || 'moderate')}</span>
            ${item.topic ? `<span class="tag">${fmt(item.topic)}</span>` : ''}
          </div>
          <div class="c-title">${fmt(item.q)}</div>
        </div>
        <svg class="icon sum-chev"><use href="#i-chev"/></svg>
      </summary>
      <div class="c-body">
        ${item.assertion ? `<div class="c-block"><div class="lbl">Assertion</div><p>${fmt(item.assertion)}</p><div class="lbl" style="margin-top:8px">Reason</div><p>${fmt(item.reason)}</p></div>` : ''}
        ${options ? `<ol class="bank-opts">${options}</ol>` : ''}
        <div class="c-block solve">
          <div class="lbl">Answer</div>
          <p><b>${fmt(answerText)}</b></p>
          ${item.explain ? `<p style="margin-top:6px">${fmt(item.explain)}</p>` : ''}
        </div>
      </div>
    </details>`;
  }

  function renderBank() {
    const f = F.bank || (F.bank = { subject: 'All', chapter: '' });
    const subject = SUBJECTS.includes(f.subject) ? f.subject : 'All';
    const list = chapterList(subject);
    let c = f.chapter && byId.get(f.chapter) ? byId.get(f.chapter) : null;
    if (!c || (subject !== 'All' && c.subject !== subject)) c = list[0];
    if (c) f.chapter = c.id;

    const totalMcqs = CHAPTERS.reduce((a, ch) => a + ((N.bankForChapter(ch.id) || {}).mcqs || []).length, 0);
    const totalEx = CHAPTERS.reduce((a, ch) => a + ((N.bankForChapter(ch.id) || {}).examples || []).length, 0);
    const sBand = CHAPTERS.filter(ch => ch.priority === 'S').length;
    const pack = c ? (N.bankForChapter(c.id) || {}) : {};
    const qs = c ? allQuestionsFor(c.id, c) : [];
    const counts = {};
    qs.forEach(q => counts[q.src] = (counts[q.src] || 0) + 1);
    const ap = pack.approach || { cue: c ? c.focus : '', first: '', trap: c ? c.trap : '' };
    const quizN = N.chapterQuizCount ? N.chapterQuizCount(c.id) : 0;

    const optionsHtml = SUBJECTS.map(sub => `<optgroup label="${sub}">${chapterList(sub).map(ch => `<option value="${ch.id}" ${c && ch.id === c.id ? 'selected' : ''}>${ch.id} · ${ch.title} (${ch.avg.toFixed(1)} Q/paper · ${ch.priority})</option>`).join('')}</optgroup>`).join('');

    const detail = c ? `
      <section class="card bank-head" style="margin-bottom:16px">
        <div class="card-body">
          <div class="row wrap" style="gap:7px;margin-bottom:8px">
            <span class="subj ${c.subject.toLowerCase()}">${c.subject}</span>
            <span class="prio ${c.priority}">${c.priority}</span>
            <span class="tag">Class ${c.cls}</span>
            <span class="tag">${c.avg.toFixed(1)} Q/paper · ~${c.marks} marks</span>
            <span class="tag">${c.pool} Qs in 2022–2026 pool</span>
          </div>
          <h2 class="serif" style="font-size:30px;margin:0 0 4px">${fmt(c.title)}</h2>
          <p class="muted" style="margin:0 0 10px">${fmt(c.area || '')} · ${fmt(c.tags || '')}</p>
          <div class="bank-years">${YEARS.map(y => `<span class="tag mono">${y}: <b>${c.counts[y]}</b></span>`).join('')}</div>
          <div class="row wrap" style="gap:8px;margin-top:12px">
            <button type="button" class="btn primary" id="bankQuizBtn" ${quizN ? '' : 'disabled'}>${ic('target', 'sm')} Practice bank MCQs · ${quizN}</button>
            <button type="button" class="btn" id="bankLessonBtn">${ic('book', 'sm')} Open chapter lessons</button>
            <button type="button" class="btn" id="bankFlashBtn">${ic('star', 'sm')} Flashcards</button>
          </div>
        </div>
      </section>

      <div class="section-title"><h2>Topic analysis &amp; approach</h2><p>What the paper asks from this chapter and the move to make before calculating.</p></div>
      <section class="card" style="margin-bottom:16px"><div class="card-body bank-analysis">
        <div class="c-block"><div class="lbl">High-yield focus</div><p>${fmt(c.focus || '')}</p></div>
        ${c.low ? `<div class="c-block"><div class="lbl">Lower-frequency syllabus area</div><p>${fmt(c.low)}</p></div>` : ''}
        ${ap.cue ? `<div class="c-block"><div class="lbl">Recognise the question by this cue</div><p>${fmt(ap.cue)}</p></div>` : ''}
        ${ap.first ? `<div class="c-block solve"><div class="lbl">First move</div><p>${fmt(ap.first)}</p></div>` : ''}
        <div class="c-block trap"><div class="lbl">Classic trap</div><p>${fmt(ap.trap || c.trap || '')}</p></div>
      </div></section>

      ${(pack.examples || []).length ? `<div class="section-title"><h2>Worked examples · ${pack.examples.length}</h2><p>Every example is worked step by step. Guess the first move before opening the plan.</p></div>
      <div style="margin-bottom:16px">${pack.examples.map(exampleHtml).join('')}</div>` : ''}

      <div class="section-title"><h2>All questions · ${qs.length}</h2><p>${Object.keys(SRC_LABEL).filter(k => counts[k]).map(k => `${SRC_LABEL[k]} ${counts[k]}`).join(' · ')}. Tap a question to reveal the answer and full explanation.</p></div>
      <div class="bank-q-list">${qs.length ? qs.map(questionHtml).join('') : `<div class="empty">${ic('target')}<strong>No questions mapped yet</strong><p>Open the chapter lessons for generated practice.</p></div>`}</div>
    ` : `<div class="empty">${ic('target')}<strong>No chapters in this subject</strong><p>Switch the subject filter.</p></div>`;

    $('#view').innerHTML = `
      <div class="page-head">
        <div>
          <div class="eyebrow">Question Bank · 81 chapters · analysis + every worked example + every MCQ</div>
          <h1>Every topic, analysed and drilled.</h1>
          <p class="lede">${CHAPTERS.length} chapters with high-yield analysis, ${totalMcqs} bank MCQs (including the extra NEET drill sets), ${totalEx} worked examples, curated quiz questions, flashcard recall and extra numerical / assertion–reason questions. ${sBand} chapters are S-band (appeared in every 2022–2026 paper).</p>
        </div>
        <div class="row wrap" style="gap:8px">
          <button class="btn" id="bankPrint">${ic('print')} Print</button>
        </div>
      </div>

      <div class="card" style="margin-bottom:16px"><div class="card-body bank-picker">
        <div class="seg wrap" id="bankSubj" role="tablist" aria-label="Filter question bank by subject">
          ${['All'].concat(SUBJECTS).map(s => `<button type="button" class="${subject === s ? 'active' : ''}" data-bank-sub="${s}">${s}</button>`).join('')}
        </div>
        <div class="bank-select-row">
          <button type="button" class="btn sm" id="bankPrev" aria-label="Previous chapter">${ic('chev', 'sm flip')}</button>
          <select id="bankChapterSel" aria-label="Choose chapter">${optionsHtml}</select>
          <button type="button" class="btn sm" id="bankNext" aria-label="Next chapter">${ic('chev', 'sm')}</button>
        </div>
        <p class="muted" style="font-size:12px;margin:8px 0 0">Chapters are ranked by average questions per paper within each subject. Source: 2022–2026 chapter counts (±1 placement), plus the 2016–2026 trend lens in Practice.</p>
      </div></div>

      ${detail}`;

    const subjButtons = $$('#bankSubj button');
    subjButtons.forEach(b => b.addEventListener('click', () => {
      f.subject = b.dataset.bankSub;
      const l = chapterList(f.subject);
      if (!c || (f.subject !== 'All' && c.subject !== f.subject)) f.chapter = l[0] ? l[0].id : '';
      renderBank();
    }));
    const sel = $('#bankChapterSel');
    if (sel) sel.addEventListener('change', () => { f.chapter = sel.value; renderBank(); });
    const idx = list.findIndex(x => c && x.id === c.id);
    const prev = $('#bankPrev'), next = $('#bankNext');
    if (prev) {
      prev.disabled = list.length < 2;
      prev.addEventListener('click', () => { if (!list.length) return; f.chapter = list[(idx - 1 + list.length) % list.length].id; renderBank(); window.scrollTo(0, 0); });
    }
    if (next) {
      next.disabled = list.length < 2;
      next.addEventListener('click', () => { if (!list.length) return; f.chapter = list[(idx + 1) % list.length].id; renderBank(); window.scrollTo(0, 0); });
    }
    $('#bankPrint')?.addEventListener('click', () => window.print());
    $('#bankQuizBtn')?.addEventListener('click', () => { if (c && N.startChapterQuiz) N.startChapterQuiz(c.id, { mode: 'practice' }); });
    $('#bankLessonBtn')?.addEventListener('click', () => { if (c && N.openChapterLearn) N.openChapterLearn(c.id); });
    $('#bankFlashBtn')?.addEventListener('click', () => { if (c && N.openFlash) N.openFlash({ subject: c.subject, dueOnly: false }); });
  }

  N.renderBank = renderBank;
  N.bankQuestionsFor = allQuestionsFor;
})();

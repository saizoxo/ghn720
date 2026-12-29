/* Learning content: curriculum units, chapter → lesson plan, exercise generation.
   Every chapter gets real lessons built from its own cards, quiz questions, worked examples
   and curated extras — never content borrowed from another chapter. */
(function () {
  'use strict';
  const N = window.NEET;
  const { CHAPTERS, byId, TODAY } = N;
  const CURR = window.SAKURA_CURRICULUM || { units: [], audit: {} };
  const BANK = window.SAKURA_BANK || {};
  const EXTRA = window.SAKURA_EXTRA || {};
  const UNITS = Array.isArray(CURR.units) ? CURR.units : [];

  /* ---------- title resolution: quiz/cards use slightly different chapter spellings ---------- */
  function normTitle(s) {
    return String(s || '').toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\b(and|the|of|in)\b/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  const normMap = new Map(), normBySubj = new Map();
  CHAPTERS.forEach(c => {
    const n = normTitle(c.title);
    // Titles such as "Thermodynamics" and "Biomolecules" exist in two subjects; resolve by subject when given.
    normBySubj.set(c.subject + '|' + n, c.id);
    normMap.set(n, normMap.has(n) && normMap.get(n) !== c.id ? null : c.id);
  });
  function resolveChapter(title, subject) {
    const n = normTitle(title);
    if (!n) return null;
    if (subject && normBySubj.has(subject + '|' + n)) return normBySubj.get(subject + '|' + n);
    if (normMap.get(n)) return normMap.get(n);
    if (subject === 'Chemistry' && n.indexOf('organic chemistry') >= 0) return 'CHE03';
    // containment match (ignore tiny fragments)
    let best = null, bestLen = 0;
    CHAPTERS.forEach(c => {
      if (subject && c.subject !== subject) return;
      const cn = normTitle(c.title);
      if (cn.length < 6 || n.length < 6) return;
      if ((n.indexOf(cn) >= 0 || cn.indexOf(n) >= 0) && cn.length > bestLen) { best = c.id; bestLen = cn.length; }
    });
    if (best) return best;
    // token overlap fallback within subject
    const nt = new Set(n.split(' ').filter(Boolean));
    let top = null, topScore = 0;
    CHAPTERS.forEach(c => {
      if (subject && c.subject !== subject) return;
      const ct = new Set(normTitle(c.title).split(' ').filter(Boolean));
      let hit = 0; nt.forEach(t => { if (ct.has(t)) hit++; });
      const score = hit / Math.max(1, Math.min(nt.size, ct.size));
      if (score > topScore) { topScore = score; top = c.id; }
    });
    return topScore >= 0.72 ? top : null;
  }

  const CARDS_BY = {}, QUIZ_BY = {};
  (Array.isArray(window.NCERT_FLASHCARDS) ? window.NCERT_FLASHCARDS : []).forEach(c => {
    const id = resolveChapter(c.chapter, c.subject);
    if (id) (CARDS_BY[id] = CARDS_BY[id] || []).push(c);
  });
  (Array.isArray(window.NCERT_QUIZ) ? window.NCERT_QUIZ : []).forEach(q => {
    const id = resolveChapter(q.chapter, q.subject);
    if (id) (QUIZ_BY[id] = QUIZ_BY[id] || []).push(q);
  });

  const BANK_QUIZ = [];
  Object.keys(BANK).forEach(chId => {
    const c = byId.get(chId); if (!c) return;
    const pack = BANK[chId] || {};
    (pack.mcqs || []).forEach((m, i) => {
      BANK_QUIZ.push({
        id: `bank-${chId.toLowerCase()}-${i + 1}`, subject: c.subject, chapter: c.title,
        difficulty: m.diff || 'moderate', question: m.q, options: (m.options || []).slice(), answer: m.answer,
        explanation: m.explain || '', bank: true
      });
    });
  });
  window.SAKURA_BANK_QUIZ = BANK_QUIZ;

  /* ---------- deterministic helpers ---------- */
  function hash(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function seededShuffle(arr, seed) {
    const a = arr.slice(); let x = hash(seed) || 1;
    for (let i = a.length - 1; i > 0; i--) { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; const j = x % (i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function shortText(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; }
  function topicOf(front) {
    let s = String(front || '').split(/[?:—–]/)[0].replace(/\s+/g, ' ').trim();
    if (!s || s.length < 3) s = String(front || '').replace(/\s+/g, ' ').trim();
    return shortText(s, 46);
  }
  function labelOf(card) { return shortText(topicOf(card.front), 90); }

  /* ---------- exercise factories ---------- */
  function cardMcq(card, chId, cards, seq) {
    const others = cards.filter(c => c.id !== card.id && c.back && c.back !== card.back);
    const distract = seededShuffle(others, `${card.id}:distract`).slice(0, 3).map(c => c.back);
    if (distract.length < 3) return null;
    const options = seededShuffle([card.back].concat(distract), `${card.id}:${seq}`);
    return {
      id: `card:${card.id}:mcq`, ch: chId, type: 'mcq', concept: topicOf(card.front),
      q: card.front, options, answer: options.indexOf(card.back), explain: card.back, source: 'card', difficulty: 'easy'
    };
  }

  const STOP = new Set(['which', 'following', 'about', 'there', 'their', 'these', 'those', 'between', 'because', 'through', 'during', 'before', 'after', 'would', 'should', 'could', 'other', 'first', 'second', 'called', 'known', 'present', 'occurs', 'found', 'using', 'given', 'respect', 'relative', 'always', 'never', 'higher', 'lower', 'smaller', 'larger']);
  function pickBlank(back) {
    const text = String(back || '');
    // plain numbers first (avoid scientific exponents that are awkward to type)
    const nums = text.match(/(?<![A-Za-z0-9.])[-−+]?\d+(?:\.\d+)?(?![A-Za-z0-9.])/g) || [];
    const numCands = [];
    nums.forEach(tok => {
      const first = text.indexOf(tok); if (first < 0) return;
      if (text.indexOf(tok, first + tok.length) >= 0) return;
      if (tok.replace(/[^0-9]/g, '').length === 0) return;
      const val = Math.abs(Number(String(tok).replace('−', '-')));
      if (!isFinite(val)) return;
      // skip numbers that are part of a year/list marker or lone 1-digit with low information
      if (val < 2 && !/\./.test(tok)) return;
      numCands.push({ tok, first, score: (tok.indexOf('.') >= 0 ? 4 : 2) + Math.min(3, tok.replace(/\D/g, '').length) });
    });
    numCands.sort((a, b) => b.score - a.score);
    if (numCands.length) return numCands[0];
    const words = text.match(/[A-Za-z][A-Za-z-]{5,}/g) || [];
    const seen = {};
    words.forEach(w => { seen[w.toLowerCase()] = (seen[w.toLowerCase()] || 0) + 1; });
    for (const w of words) {
      if (seen[w.toLowerCase()] !== 1) continue;
      if (STOP.has(w.toLowerCase())) continue;
      const at = text.indexOf(w);
      if (at <= 3) continue;
      return { tok: w, first: at, score: w.length };
    }
    return null;
  }
  function makeFill(card, chId) {
    const back = String(card.back || '');
    const pick = pickBlank(back); if (!pick) return null;
    const sentence = back.slice(0, pick.first) + '____' + back.slice(pick.first + pick.tok.length);
    const clean = pick.tok.replace(/^[−+]/, m => m === '−' ? '-' : m);
    const accept = [clean, clean.replace(/^-/, ''), clean.replace(/,/g, '')];
    return {
      id: `card:${card.id}:fill`, ch: chId, type: 'fill', concept: topicOf(card.front),
      q: card.front, sentence, accept, displayAnswer: pick.tok, explain: back, source: 'card', difficulty: 'moderate'
    };
  }
  function makeTf(card, other, chId, seq) {
    if (!card || !other || other.id === card.id) return null;
    const makeFalse = (seq % 2) === 1;
    const answerText = makeFalse ? other.back : card.back;
    const stmt = `“${shortText(card.front, 170)}” — ${answerText}`;
    return {
      id: `card:${card.id}:tf`, ch: chId, type: 'truefalse', concept: topicOf(card.front),
      q: 'True or false? This statement correctly answers the question above.',
      statement: stmt, answer: !makeFalse, explain: makeFalse ? `False. ${card.front} → ${card.back}` : card.back,
      source: 'card', difficulty: 'moderate'
    };
  }
  function makeMatch(cards, chId) {
    const use = cards.filter(c => c.front && c.back).slice(0, 3);
    if (use.length < 3) return null;
    const pairs = use.map(c => [shortText(topicOf(c.front), 70), shortText(c.back, 100)]);
    if (new Set(pairs.map(p => p[0])).size < 3 || new Set(pairs.map(p => p[1])).size < 3) return null;
    return {
      id: `match:${chId}`, ch: chId, type: 'match', concept: 'Match the recall',
      q: 'Match each question to its correct answer.', pairs,
      explain: use.map(c => `${topicOf(c.front)} → ${c.back}`).join('  •  '), source: 'card', difficulty: 'moderate'
    };
  }
  function fromQuiz(q, chId, c) {
    const diff = q.difficulty || 'moderate';
    return {
      id: `quiz:${q.id}`, ch: chId, type: diff === 'hard' ? 'application' : 'mcq', concept: topicOf(q.question),
      q: q.question, options: (q.options || []).slice(), answer: q.answer, explain: q.explanation || '', source: 'quiz', difficulty: diff, quizId: q.id, chapterTitle: c.title
    };
  }
  function fromBank(m, chId, idx, c) {
    const diff = m.diff || 'moderate';
    return {
      id: `bank:${chId}:${idx}`, ch: chId, type: diff === 'hard' ? 'application' : 'mcq', concept: topicOf(m.q),
      q: m.q, options: (m.options || []).slice(), answer: m.answer, explain: m.explain || '', source: 'bank', difficulty: diff, chapterTitle: c.title
    };
  }
  function fromExtraNumeric(x, chId, idx, c) {
    return { id: `extra:${chId}:num:${idx}`, ch: chId, type: 'numeric', concept: x.concept || topicOf(x.q), q: x.q, answer: Number(x.answer), tolerance: Number(x.tolerance || 0), unit: x.unit || '', displayAnswer: x.display || String(x.answer), explain: x.explain || '', source: 'extra', difficulty: x.diff || 'moderate' };
  }
  function fromExtraAssertion(x, chId, idx, c) {
    const opts = x.options || ['Both A and R are true and R correctly explains A', 'Both A and R are true but R does not correctly explain A', 'A is true but R is false', 'A is false but R is true'];
    return { id: `extra:${chId}:ar:${idx}`, ch: chId, type: 'assertion', concept: x.concept || topicOf(x.assertion), q: x.q || 'Assertion–Reason', assertion: x.assertion, reason: x.reason, options: opts.slice(), answer: x.answer, explain: x.explain || '', source: 'extra', difficulty: x.diff || 'hard' };
  }
  function fromExtraMatch(x, chId, idx, c) {
    return { id: `extra:${chId}:match:${idx}`, ch: chId, type: 'match', concept: x.concept || 'Match the following', q: x.q || 'Match each item with the correct partner.', pairs: (x.pairs || []).map(p => [p[0], p[1]]), explain: x.explain || (x.pairs || []).map(p => p.join(' → ')).join('  •  '), source: 'extra', difficulty: 'moderate' };
  }
  function fromExtraMcq(x, chId, idx, c) {
    return { id: `extra:${chId}:mcq:${idx}`, ch: chId, type: x.type || 'application', concept: x.concept || topicOf(x.q), q: x.q, options: x.options.slice(), answer: x.answer, explain: x.explain || '', source: 'extra', difficulty: x.diff || 'moderate' };
  }

  const AR_OPTIONS = ['Both A and R are true and R correctly explains A', 'Both A and R are true but R does not correctly explain A', 'A is true but R is false', 'A is false but R is true'];
  function normLessonEx(x, chId, li, si) {
    const id = `ex:${chId}:u${li}:${si}`;
    const base = { id, ch: chId, source: 'extra', difficulty: x.diff || 'moderate', concept: x.concept || shortText(x.q || x.assertion || x.sentence || x.statement || 'Concept', 46) };
    const type = x.type || 'mcq';
    if (type === 'fill') return Object.assign(base, { type: 'fill', q: x.q || '', sentence: x.sentence, accept: (x.accept || []).map(String), displayAnswer: x.displayAnswer || (x.accept && x.accept[0]) || '', explain: x.explain || '' });
    if (type === 'truefalse') return Object.assign(base, { type: 'truefalse', q: x.q || 'True or false?', statement: x.statement, answer: !!x.answer, explain: x.explain || '' });
    if (type === 'numeric') { const ans = Number(x.answer); return Object.assign(base, { type: 'numeric', q: x.q, answer: ans, tolerance: x.tolerance != null ? Number(x.tolerance) : Math.max(0.001, Math.abs(ans) * 0.01), unit: x.unit || '', displayAnswer: x.display || (ans + (x.unit ? ' ' + x.unit : '')), explain: x.explain || '' }); }
    if (type === 'match') return Object.assign(base, { type: 'match', q: x.q || 'Match the following.', pairs: (x.pairs || []).map(p => [p[0], p[1]]), explain: x.explain || '' });
    if (type === 'assertion') return Object.assign(base, { type: 'assertion', q: x.q || 'Assertion–Reason', assertion: x.assertion, reason: x.reason, options: (x.options || AR_OPTIONS).slice(), answer: x.answer, explain: x.explain || '' });
    return Object.assign(base, { type: type === 'mcq' ? 'mcq' : 'application', q: x.q, options: (x.options || []).slice(), answer: x.answer, explain: x.explain || '' });
  }

  /* ---------- chapter lesson builder ---------- */
  const BUILD = {};
  function chunk(arr, n) { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; }

  function approachText(c, bank) {
    if (bank && bank.approach) return `${bank.approach.cue ? 'Recognise it: ' + bank.approach.cue + '\n\n' : ''}First move: ${bank.approach.first}\n\nTrap to check: ${bank.approach.trap}`;
    return `What is tested: ${c.focus}\n\nFirst move: write what is given and what is asked, then name the law or relation that connects them before calculating.\n\nTrap to check: ${c.trap}`;
  }

  function buildChapter(chId) {
    if (BUILD[chId]) return BUILD[chId];
    const c = byId.get(chId);
    if (!c) return null;
    const cards = (CARDS_BY[chId] || []).slice();
    const quiz = (QUIZ_BY[chId] || []).slice();
    const bank = BANK[chId] || {};
    const extra = EXTRA[chId] || {};
    const lessons = [];

    const baseExplain = { t: 'explain', eyebrow: 'How to think', title: 'The approach for this chapter', body: approachText(c, bank), meta: c.subject + ' · ' + c.avg.toFixed(1) + ' Q/paper' };

    // Curated lesson sequence (e.g. Mole Concept): hand-written lessons with varied exercises.
    if (Array.isArray(extra.lessons) && extra.lessons.length) {
      extra.lessons.forEach((l, li) => {
        const steps = [];
        (l.steps || []).forEach((st, si) => {
          if (st.t === 'ex') steps.push({ t: 'ex', ex: normLessonEx(st.ex, chId, li, si) });
          else steps.push(st);
        });
        lessons.push({ id: `${chId}-u${li + 1}`, chId, kind: 'concept', title: l.title, shortTitle: l.title, steps, xp: l.xp || 10, test: false, curated: true, summary: l.summary || '' });
      });
    } else if (cards.length) {
    // Concept lessons: two key ideas at a time, each followed by a real check.
      chunk(cards, 2).forEach((pair, i) => {
        const steps = [];
        if (i === 0) steps.push(baseExplain);
        pair.forEach((card, j) => {
          steps.push({ t: 'explain', eyebrow: i === 0 && j === 0 ? 'Learn' : 'Key idea', title: shortText(topicOf(card.front), 80), body: card.back, meta: card.type || 'concept' });
          let ex = null;
          if (j === 0) ex = makeFill(card, chId) || cardMcq(card, chId, cards, i * 2 + j);
          if (!ex) ex = cardMcq(card, chId, cards, i * 2 + j);
          if (!ex) {
            const q = quiz[i * 2 + j]; if (q) ex = fromQuiz(q, chId, c);
          }
          if (!ex) ex = makeTf(card, cards[(cards.indexOf(card) + 1) % cards.length], chId, i + j);
          if (ex) steps.push({ t: 'ex', ex });
        });
        lessons.push({ id: `${chId}-c${i + 1}`, chId, kind: 'concept', title: `Concept ${i + 1} · ${pair.map(x => topicOf(x.front)).join(' & ')}`, shortTitle: `Concept ${i + 1}`, steps, xp: 10, test: false });
      });
    } else {
      // Fallback (unlikely): build a lesson from quiz + chapter focus
      const steps = [{ t: 'explain', eyebrow: 'Learn', title: c.title, body: `${c.focus}\n\nTrap: ${c.trap}`, meta: c.subject }];
      quiz.slice(0, 2).forEach(q => steps.push({ t: 'ex', ex: fromQuiz(q, chId, c) }));
      lessons.push({ id: `${chId}-c1`, chId, kind: 'concept', title: 'Concept 1 · ' + shortText(c.focus, 46), shortTitle: 'Concept 1', steps, xp: 10, test: false });
    }

    // Worked examples lesson
    const egSteps = [];
    const bankEx = (bank.examples || []).slice(0, 3);
    if (bankEx.length) {
      bankEx.forEach((e, i) => egSteps.push({ t: 'example', title: `Example ${i + 1}`, q: e.q, plan: e.plan || '', steps: e.steps || [], answer: e.answer || '', concept: topicOf(e.q) }));
    } else {
      quiz.slice(0, 2).forEach((q, i) => egSteps.push({ t: 'example', title: `Solved question ${i + 1}`, q: q.question, plan: q.explanation || 'Use the chapter approach before calculating.', steps: [], answer: (q.options || [])[q.answer] || '', concept: topicOf(q.question) }));
    }
    if (!egSteps.length && cards.length) {
      cards.slice(0, 2).forEach((card, i) => egSteps.push({ t: 'example', title: `Walkthrough ${i + 1}`, q: card.front, plan: 'Pause and answer it aloud from memory before revealing.', steps: [], answer: card.back, concept: topicOf(card.front) }));
    }
    if (!egSteps.length) egSteps.push({ t: 'example', title: 'How to think it through', q: `What is the core approach for ${c.title}?`, plan: c.focus || '', steps: [c.trap || ''].filter(Boolean), answer: 'Name the tested idea, write the relation, then practise the mixed drill.', concept: c.title });
    lessons.push({ id: `${chId}-eg`, chId, kind: 'examples', title: 'Worked examples', shortTitle: 'Worked examples', steps: [{ t: 'explain', eyebrow: 'Solved examples', title: 'Read the question, guess the first move, then reveal', body: `${c.focus}\n\nTrap: ${c.trap}` }].concat(egSteps), xp: 12, test: false });

    // Practice lesson: deliberately mixed exercise types.
    const prEx = [];
    const addEx = (ex) => { if (ex && !prEx.some(x => x.id === ex.id)) prEx.push(ex); };
    if (cards.length >= 3) addEx(makeMatch(cards, chId));
    let fillAdded = false, tfAdded = false;
    cards.forEach((card, i) => {
      if (!fillAdded) { const f = makeFill(card, chId); if (f) { addEx(f); fillAdded = true; } }
      if (!tfAdded && cards[i + 1]) { addEx(makeTf(card, cards[i + 1], chId, 0)); tfAdded = true; }
    });
    (extra.numeric || []).forEach((x, i) => addEx(fromExtraNumeric(x, chId, i, c)));
    (extra.assertion || []).forEach((x, i) => addEx(fromExtraAssertion(x, chId, i, c)));
    (extra.match || []).forEach((x, i) => addEx(fromExtraMatch(x, chId, i, c)));
    (extra.mcq || []).forEach((x, i) => addEx(fromExtraMcq(x, chId, i, c)));
    const curated = (bank.mcqs || []).map((m, i) => fromBank(m, chId, i, c)).concat(quiz.map(q => fromQuiz(q, chId, c)));
    curated.forEach(addEx);
    // top up with auto card MCQs to at least 6 distinct exercises (max 8)
    let k = 0;
    while (prEx.length < 6 && cards.length) {
      const ex = cardMcq(cards[k % cards.length], chId, cards, 40 + k); k++;
      if (ex && !prEx.some(x => x.id === ex.id)) addEx(ex);
      if (k > 30) break;
    }
    lessons.push({ id: `${chId}-pr`, chId, kind: 'practice', title: 'Mixed practice', shortTitle: 'Mixed practice', steps: prEx.slice(0, 8).map(ex => ({ t: 'ex', ex })), xp: 15, test: false });

    // Chapter test: 8 questions, balanced across available types.
    const testPool = [];
    const pushPool = ex => { if (ex && !testPool.some(x => x.id === ex.id)) testPool.push(ex); };
    (extra.lessons || []).forEach((l, li) => (l.steps || []).forEach((st, si) => { if (st.t === 'ex') pushPool(normLessonEx(st.ex, chId, li, si)); }));
    (extra.numeric || []).forEach((x, i) => pushPool(fromExtraNumeric(x, chId, i, c)));
    (extra.assertion || []).forEach((x, i) => pushPool(fromExtraAssertion(x, chId, i, c)));
    (extra.match || []).forEach((x, i) => pushPool(fromExtraMatch(x, chId, i, c)));
    (extra.mcq || []).forEach((x, i) => pushPool(fromExtraMcq(x, chId, i, c)));
    (bank.mcqs || []).forEach((m, i) => pushPool(fromBank(m, chId, i, c)));
    quiz.forEach(q => pushPool(fromQuiz(q, chId, c)));
    cards.forEach((card, i) => {
      const m = cardMcq(card, chId, cards, 90 + i); pushPool(m);
      const f = makeFill(card, chId); pushPool(f);
      if (cards[i + 1]) pushPool(makeTf(card, cards[i + 1], chId, i));
      if (i === 0 && cards.length >= 3) pushPool(makeMatch(cards, chId));
    });
    const picked = [];
    const take = (ex) => { if (ex && picked.length < 8 && !picked.some(x => x.id === ex.id)) picked.push(ex); };
    const firstByType = (t) => testPool.find(x => x.type === t);
    ['assertion', 'numeric', 'match', 'truefalse', 'fill'].forEach(t => take(firstByType(t)));
    const order = seededShuffle(testPool.filter(x => ['mcq', 'application'].indexOf(x.type) >= 0), `${chId}:test`);
    order.forEach(take);
    if (picked.length < 8) seededShuffle(testPool, `${chId}:test2`).forEach(take);
    // final shuffle so types are interleaved
    const testEx = seededShuffle(picked, `${chId}:order`);
    lessons.push({ id: `${chId}-test`, chId, kind: 'test', title: 'Chapter test', shortTitle: 'Chapter test', steps: testEx.map(ex => ({ t: 'ex', ex })), xp: 25, test: true });

    const lessonById = {}; lessons.forEach(l => { lessonById[l.id] = l; });
    const meta = { chId, lessons, lessonById, total: lessons.length, nonTest: lessons.filter(l => !l.test).length, testId: `${chId}-test` };
    BUILD[chId] = meta;
    return meta;
  }

  function sequence(subject, hy) {
    return UNITS.filter(u => u.subject === subject)
      .flatMap(u => u.chapters.map(chId => byId.get(chId)))
      .filter(c => c && (!hy || c.priority === 'S'));
  }
  function unitsFor(subject, hy) {
    return UNITS.filter(u => u.subject === subject).map(u => ({
      title: u.title, subject: u.subject,
      chapters: u.chapters.map(id => byId.get(id)).filter(c => c && (!hy || c.priority === 'S'))
    })).filter(u => u.chapters.length);
  }
  function allSequence(hy) { return ['Physics', 'Chemistry', 'Biology'].flatMap(s => sequence(s, hy)); }
  function lessonById(lessonId) {
    const chId = String(lessonId || '').split('-')[0];
    const meta = buildChapter(chId); if (!meta) return null;
    return meta.lessonById[lessonId] || null;
  }
  function chapterLessons(chId) { const m = buildChapter(chId); return m ? m.lessons : []; }
  /* Cheap counts (no exercise build) used by progress/path rendering. Must match buildChapter. */
  function chapterLessonCounts(chId) {
    const extra = EXTRA[chId] || {};
    const cards = CARDS_BY[chId] || [];
    const concept = Array.isArray(extra.lessons) && extra.lessons.length ? extra.lessons.length : (cards.length ? Math.ceil(cards.length / 2) : 1);
    return { concept, examples: 1, practice: 1, total: concept + 2, testId: `${chId}-test` };
  }
  function bankFor(chId) { return BANK[chId] || null; }

  N.curriculum = { units: UNITS, audit: CURR.audit || {}, sequence, unitsFor, allSequence };
  N.lessonIndex = buildChapter;
  N.chapterLessonCounts = chapterLessonCounts;
  N.bankForChapter = bankFor;
  N.chapterLessons = chapterLessons;
  N.lessonById = lessonById;
  N.resolveChapterTitle = resolveChapter;
  N._learnContent = { CARDS_BY, QUIZ_BY, BANK_QUIZ, hash, seededShuffle, pickBlank, makeFill, makeTf, makeMatch };
})();

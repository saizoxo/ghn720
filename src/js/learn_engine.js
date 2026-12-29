/* Learning engine: XP, streaks, daily quests, achievements, mastery, spaced repetition and the focus timer. */
(function () {
  'use strict';
  const N = window.NEET;
  const { TODAY, addDays, daysBetween, CHAPTERS, byId, toast, uid, clamp } = N;
  const SUBJECTS = ['Physics', 'Chemistry', 'Biology'];
  const SRS_INT = [1, 2, 4, 7, 14, 30];
  const XP = { revision: 4, quest: 20, achievement: 25, focus: 5, testPass: 15, perfect: 5 };

  /* ---------- state helpers ---------- */
  function L() { return N.state.learn; }
  function stats() {
    const l = L(); if (!l.stats || typeof l.stats !== 'object') l.stats = {};
    const s = l.stats; ['perfect', 'goalDays', 'focusMin', 'pomodoros'].forEach(k => { s[k] = Math.max(0, Number(s[k]) || 0); });
    return s;
  }
  function act(date = TODAY) {
    const l = L(); const a = l.activity[date] || (l.activity[date] = {});
    if (!a.subjects || typeof a.subjects !== 'object') a.subjects = {};
    if (!a.subjectQ || typeof a.subjectQ !== 'object') a.subjectQ = {};
    ['lessonIds', 'testIds', 'revIds'].forEach(k => { if (!Array.isArray(a[k])) a[k] = []; });
    ['xp', 'questions', 'correct', 'lessons', 'minutes'].forEach(k => { a[k] = Number(a[k]) || 0; });
    return a;
  }
  function chapterRec(chId) {
    const l = L(); let c = l.chapters[chId]; if (!c || typeof c !== 'object') c = l.chapters[chId] = {};
    if (!c.stats || typeof c.stats !== 'object') c.stats = { seen: 0, right: 0 };
    c.stats.seen = Number(c.stats.seen) || 0; c.stats.right = Number(c.stats.right) || 0;
    c.best = Number(c.best) || 0; c.attempts = Number(c.attempts) || 0;
    return c;
  }
  function hy() { return N.state.profile.highYieldOnly !== false; }
  function lessonDoneIds(chId) {
    const out = {}, pre = chId + '-', test = chId + '-test';
    Object.keys(L().lessons).forEach(id => { if (id.indexOf(pre) === 0 && id !== test && L().lessons[id] && L().lessons[id].date) out[id] = true; });
    return out;
  }

  /* ---------- mastery, progression, unlocking ---------- */
  function chapterProgress(chId) {
    const c = byId.get(chId);
    const counts = N.chapterLessonCounts ? N.chapterLessonCounts(chId) : { total: 5 };
    const done = lessonDoneIds(chId);
    const doneCount = Math.min(counts.total, Object.keys(done).length);
    const ch = chapterRec(chId);
    const testScore = ch.best || 0;
    const acc = ch.stats.seen ? ch.stats.right / ch.stats.seen : 0;
    const items = Object.values(L().srs).filter(x => x && x.chId === chId);
    const retention = items.length ? items.reduce((a, x) => a + clamp((x.box || 0) / 3, 0, 1), 0) / items.length : 0;
    const frac = counts.total ? doneCount / counts.total : 0;
    const pct = Math.round((0.35 * frac + 0.35 * (testScore / 100) + 0.20 * acc + 0.10 * retention) * 100);
    const mastered = frac >= 1 && testScore >= 70 && (pct >= 80 || !!ch.mastered);
    if (mastered && !ch.mastered) ch.mastered = true;
    return { ch: c, doneMap: done, doneCount, total: counts.total, frac, testScore, acc, retention, pct, mastered: !!ch.mastered || mastered, passed: !!ch.passed, testUnlocked: doneCount >= counts.total, counts };
  }
  function chapterUnlocked(chId) {
    const c = byId.get(chId); if (!c) return false;
    const seq = N.curriculum.sequence(c.subject, hy());
    const i = seq.findIndex(x => x.id === chId);
    if (i <= 0) return i === 0;
    return !!chapterRec(seq[i - 1].id).passed;
  }
  function chapterStateOf(chId) {
    const p = chapterProgress(chId);
    if (p.mastered) return 'mastered';
    if (!chapterUnlocked(chId)) return 'locked';
    const ch = chapterRec(chId);
    return (p.doneCount > 0 || p.testScore > 0 || ch.passed) ? 'current' : 'available';
  }
  function nextLesson(chId) {
    if (!chapterUnlocked(chId)) return null;
    const meta = N.lessonIndex(chId); if (!meta) return null;
    const doneMap = lessonDoneIds(chId);
    const next = meta.lessons.find(l => !l.test && !doneMap[l.id]);
    if (next) return { type: 'lesson', lesson: next, chId, ch: byId.get(chId) };
    const ch = chapterRec(chId);
    const test = meta.lessonById[meta.testId];
    if (!ch.passed) return { type: 'test', lesson: test, chId, ch: byId.get(chId) };
    if (!chapterProgress(chId).mastered) return { type: 'test', lesson: test, chId, ch: byId.get(chId), retake: true };
    return null;
  }
  function currentChapters() {
    const out = [];
    SUBJECTS.forEach(subject => {
      const seq = N.curriculum.sequence(subject, hy());
      for (let i = 0; i < seq.length; i++) {
        const c = seq[i];
        if (chapterRec(c.id).passed && chapterProgress(c.id).mastered) continue;
        if (chapterUnlocked(c.id)) { out.push({ chapter: c, next: nextLesson(c.id), progress: chapterProgress(c.id) }); break; }
      }
    });
    return out;
  }
  function learnNext() {
    const cur = currentChapters().filter(x => x.next);
    if (!cur.length) return null;
    const plan = N.planFor(TODAY, { preview: true });
    const ids = plan.items.map(i => i.chapter.id);
    const preferred = cur.find(x => ids.indexOf(x.chapter.id) >= 0) || cur[0];
    return { primary: preferred, others: cur.filter(x => x !== preferred) };
  }
  function subjectProgress(subject) {
    const chapters = CHAPTERS.filter(c => c.subject === subject);
    let mastered = 0, passed = 0, pctSum = 0, lessonsDone = 0, lessonsTotal = 0;
    chapters.forEach(c => {
      const p = chapterProgress(c.id);
      if (p.mastered) mastered++;
      if (p.passed) passed++;
      pctSum += p.pct; lessonsDone += p.doneCount; lessonsTotal += p.total;
    });
    return { subject, total: chapters.length, mastered, passed, avg: Math.round(pctSum / Math.max(1, chapters.length)), lessonsDone, lessonsTotal };
  }

  /* ---------- SRS ---------- */
  function snapshotEx(ex) {
    const o = { id: ex.id, ch: ex.ch, type: ex.type, concept: ex.concept || '', q: ex.q || '', explain: ex.explain || '', source: ex.source || '', difficulty: ex.difficulty || 'moderate' };
    ['options', 'answer', 'accept', 'displayAnswer', 'sentence', 'statement', 'pairs', 'tolerance', 'unit', 'assertion', 'reason', 'chapterTitle', 'quizId'].forEach(k => { if (ex[k] !== undefined) o[k] = ex[k]; });
    return JSON.parse(JSON.stringify(o));
  }
  function touchStreak() {
    const st = L().streak;
    if (st.last === TODAY) return;
    st.current = st.last === addDays(TODAY, -1) ? (st.current || 0) + 1 : 1;
    st.last = TODAY; st.longest = Math.max(st.longest || 0, st.current);
  }
  function afterActivity() {
    const l = L(); const a = act();
    if (a.xp >= l.dailyGoal && !a.goalMet) {
      a.goalMet = true; stats().goalDays++;
      try { N.pushNotif('goal-' + TODAY, 'streak', 'Daily goal complete', `${a.xp} XP today — goal met. Keep the streak alive tomorrow.`, 'today'); } catch (e) { /* optional */ }
    }
    if (a.questions > 0 || a.xp > 0 || a.minutes > 0 || a.lessons > 0) touchStreak();
  }
  function recordAnswer(ex, correct, mode) {
    if (!ex || !ex.id) return { correct: !!correct };
    const c = byId.get(ex.ch); const subject = c ? c.subject : (ex.subject || 'General');
    const a = act(); a.questions++; a.correct += correct ? 1 : 0;
    a.subjectQ[subject] = (a.subjectQ[subject] || 0) + 1;
    if (ex.ch) { const ch = chapterRec(ex.ch); ch.stats.seen++; if (correct) ch.stats.right++; }
    const s = L().srs; const existing = s[ex.id]; const isRev = mode === 'revision';
    let touched = false;
    if (isRev || existing || !correct) {
      const item = existing || (s[ex.id] = { id: ex.id, chId: ex.ch, subject, concept: ex.concept || 'Concept', ex: snapshotEx(ex), box: 0, due: TODAY, last: null, added: TODAY, seen: 0, right: 0, wrong: 0, lapses: 0, streak: 0 });
      if (!item.ex && ex) item.ex = snapshotEx(ex);
      item.seen = (item.seen || 0) + 1; item.last = TODAY;
      if (correct) {
        item.right = (item.right || 0) + 1;
        item.box = Math.min(5, (item.box || 0) + 1);
        item.streak = (item.streak || 0) + 1;
        let wait = SRS_INT[item.box] || 30;
        if ((item.wrong || 0) >= 3 && item.box <= 1) wait = 1; // frequently forgotten → keep it close
        item.due = addDays(TODAY, wait);
      } else {
        item.wrong = (item.wrong || 0) + 1;
        item.lapses = (item.lapses || 0) + 1;
        item.box = 0; item.streak = 0; item.due = addDays(TODAY, 1);
      }
      touched = true;
    }
    if (isRev) {
      if (a.revIds.indexOf(ex.id) < 0) a.revIds.push(ex.id);
      if (correct) { a.xp += XP.revision; L().xp += XP.revision; }
      N.save();
      checkAchievements();
    } else afterActivity();
    return { correct: !!correct, srs: touched };
  }
  function srsDue(date = TODAY) {
    return Object.values(L().srs).filter(x => x && x.ex && x.due && x.due <= date)
      .sort((a, b) => String(a.due).localeCompare(String(b.due)) || (b.lapses || 0) - (a.lapses || 0) || (a.box || 0) - (b.box || 0));
  }
  function srsUpcoming(days = 7) {
    const end = addDays(TODAY, days);
    return Object.values(L().srs).filter(x => x && x.ex && x.due && x.due > TODAY && x.due <= end)
      .sort((a, b) => String(a.due).localeCompare(String(b.due)));
  }
  function weakTopics(chId) {
    const map = {};
    Object.values(L().srs).forEach(it => {
      if (!it || !it.ex || (chId && it.chId !== chId)) return;
      const weak = (it.wrong || 0) > 0 && ((it.box || 0) < 2 || (it.wrong || 0) > (it.right || 0));
      if (!weak) return;
      const key = it.chId + '|' + (it.concept || 'Concept');
      if (!map[key]) map[key] = { key, chId: it.chId, subject: it.subject, concept: it.concept || 'Concept', chapter: (byId.get(it.chId) || {}).title || it.chId, wrong: 0, right: 0, count: 0, ids: [] };
      const g = map[key]; g.wrong += it.wrong || 0; g.right += it.right || 0; g.count++; g.ids.push(it.id);
    });
    return Object.values(map).sort((a, b) => b.wrong - a.wrong || String(a.concept).localeCompare(String(b.concept)));
  }
  function revisionQueue(type, chId) {
    const items = Object.values(L().srs).filter(x => x && x.ex);
    let list;
    if (type === 'chapter') list = items.filter(x => x.chId === chId);
    else if (type === 'weekly') list = items.filter(x => (x.due && x.due <= addDays(TODAY, 7)) || ((x.wrong || 0) > (x.right || 0)));
    else if (type === 'mixed') list = items.filter(x => (x.due && x.due <= TODAY) || ((x.wrong || 0) > 0 && ((x.box || 0) < 2 || (x.wrong || 0) > (x.right || 0))));
    else list = items.filter(x => x.due && x.due <= TODAY);
    return list.sort((a, b) => String(a.due || '').localeCompare(String(b.due || '')) || (b.lapses || 0) - (a.lapses || 0) || (a.box || 0) - (b.box || 0));
  }

  /* ---------- quests, achievements, XP ---------- */
  function questSubject() { const idx = daysBetween('2026-12-28', TODAY); return SUBJECTS[((idx % 3) + 3) % 3]; }
  function quests() {
    const a = act(); const subj = questSubject();
    const claimed = (L().quests[TODAY] && Array.isArray(L().quests[TODAY].claimed)) ? L().quests[TODAY].claimed : [];
    const list = [
      { id: 'lessons', icon: 'book', title: `Complete 3 ${subj} lessons`, target: 3, progress: a.subjects[subj] || 0, xp: XP.quest },
      { id: 'questions', icon: 'target', title: 'Answer 15 questions', target: 15, progress: a.questions, xp: XP.quest },
      { id: 'revise', icon: 'revision', title: 'Revise 2 weak topics', target: 2, progress: a.revIds.length, xp: XP.quest },
      { id: 'test', icon: 'check', title: 'Finish a chapter test', target: 1, progress: a.testIds.length, xp: XP.quest + 5 }
    ];
    return list.map(q => { const p = Math.min(q.target, q.progress || 0); return Object.assign(q, { progress: p, pct: Math.round((p / q.target) * 100), done: p >= q.target, claimed: claimed.indexOf(q.id) >= 0 }); });
  }
  function claimQuest(id) {
    const q = quests().find(x => x.id === id);
    if (!q || q.claimed || !q.done) return false;
    const rec = L().quests[TODAY] || (L().quests[TODAY] = { claimed: [] });
    if (!Array.isArray(rec.claimed)) rec.claimed = [];
    rec.claimed.push(id);
    L().xp += q.xp; act().xp += q.xp;
    afterActivity(); checkAchievements(); N.save();
    toast(`Quest done: +${q.xp} XP`);
    return true;
  }
  const ACH = [
    { id: 'first_lesson', name: 'First Lesson', desc: 'Complete your first lesson', icon: 'play', test: l => Object.keys(l.lessons).length >= 1 },
    { id: 'first_chapter', name: 'First Chapter Completed', desc: 'Pass your first chapter test', icon: 'check', test: l => Object.values(l.chapters).some(c => c && c.passed) },
    { id: 'perfect_lesson', name: 'Perfect Lesson', desc: 'Score 100% in a lesson', icon: 'star', test: (l, st) => st.perfect >= 1 },
    { id: 'streak_7', name: '7-Day Streak', desc: 'Learn on 7 days in a row', icon: 'clock', test: l => (l.streak && l.streak.current >= 7) },
    { id: 'chem_explorer', name: 'Chemistry Explorer', desc: 'Complete 10 Chemistry lessons', icon: 'book', test: l => countSubjectLessons(l, 'Chemistry') >= 10 },
    { id: 'physics_pro', name: 'Physics Pro', desc: 'Complete 10 Physics lessons', icon: 'target', test: l => countSubjectLessons(l, 'Physics') >= 10 },
    { id: 'bio_master', name: 'Biology Master', desc: 'Master 3 Biology chapters', icon: 'sakura', test: l => CHAPTERS.filter(c => c.subject === 'Biology' && (l.chapters[c.id] || {}).mastered).length >= 3 },
    { id: 'consistency_champion', name: 'Consistency Champion', desc: 'Hit your daily XP goal 7 times', icon: 'revision', test: (l, st) => st.goalDays >= 7 }
  ];
  function countSubjectLessons(l, subject) {
    let n = 0;
    Object.keys(l.lessons).forEach(id => {
      if (/-test$/.test(id)) return;
      const chId = id.split('-')[0]; const c = byId.get(chId);
      if (c && c.subject === subject) n++;
    });
    return n;
  }
  function achievements() {
    return ACH.map(a => ({ id: a.id, name: a.name, desc: a.desc, icon: a.icon, unlocked: !!L().achievements[a.id], date: (L().achievements[a.id] || {}).date || null }));
  }
  function checkAchievements() {
    const l = L(); const st = stats(); const unlocked = [];
    ACH.forEach(a => {
      if (l.achievements[a.id]) return;
      let ok = false; try { ok = !!a.test(l, st); } catch (e) { ok = false; }
      if (!ok) return;
      l.achievements[a.id] = { date: TODAY };
      l.xp += XP.achievement; act().xp += XP.achievement;
      unlocked.push(a);
      try { N.pushNotif('ach-' + a.id, 'milestone', 'Achievement unlocked: ' + a.name, a.desc + ' (+' + XP.achievement + ' XP)', 'today'); } catch (e) { /* optional */ }
      try { toast(`Achievement unlocked: ${a.name} (+${XP.achievement} XP)`); } catch (e) { /* optional */ }
    });
    return unlocked;
  }
  function levelInfo() {
    const xp = L().xp || 0; const size = 150; const level = Math.floor(xp / size) + 1; const cur = xp % size;
    const titles = ['Seedling', 'Sprout', 'Blossom', 'Scholar', 'Ace', 'Sensei', 'Legend'];
    return { level, xp, cur, next: size, pct: Math.round((cur / size) * 100), title: titles[Math.min(titles.length - 1, level - 1)] };
  }

  /* ---------- lesson completion ---------- */
  function markChapterPassed(chId) {
    const c = N.cs(chId);
    if (c.status === 0) c.status = 1;
    if (!c.rev.next) { c.rev.stage = 1; c.rev.last = TODAY; c.rev.next = addDays(TODAY, 1); }
    N.ensurePlanState && N.ensurePlanState();
  }
  function completeLesson(lesson, correct, total) {
    const l = L(); const ch = byId.get(lesson.chId); if (!ch) return null;
    const subject = ch.subject; const rec = l.lessons[lesson.id]; const firstTime = !rec;
    const score = total ? Math.round((correct / total) * 100) : 100;
    const acc = total ? correct / total : 1;
    let xpEarned = 0;
    if (firstTime) {
      let base = lesson.xp || 10;
      if (lesson.test && score >= 70) base += XP.testPass;
      xpEarned = base + Math.round(base * 0.5 * acc) + (total > 0 && correct === total ? XP.perfect : 0);
    }
    if (!rec) l.lessons[lesson.id] = { date: TODAY, firstDate: TODAY, attempts: 1, best: score, last: score, lastCorrect: correct, lastTotal: total };
    else { rec.attempts = (rec.attempts || 1) + 1; rec.best = Math.max(rec.best || 0, score); rec.last = score; rec.lastDate = TODAY; rec.lastCorrect = correct; rec.lastTotal = total; }
    const chs = chapterRec(lesson.chId);
    let passedNow = false;
    if (lesson.test) {
      chs.attempts++; chs.last = TODAY; chs.lastScore = score;
      if (score > chs.best) chs.best = score;
      if (chs.best >= 70 && !chs.passed) { chs.passed = true; passedNow = true; markChapterPassed(lesson.chId); }
    }
    if (total > 0 && correct === total) stats().perfect++;
    const a = act();
    if (a.lessonIds.indexOf(lesson.id) < 0) {
      a.lessonIds.push(lesson.id);
      if (!lesson.test) { a.lessons++; a.subjects[subject] = (a.subjects[subject] || 0) + 1; }
      if (lesson.test && a.testIds.indexOf(lesson.chId) < 0) a.testIds.push(lesson.chId);
      a.xp += xpEarned; l.xp += xpEarned;
    } else xpEarned = 0;
    afterActivity();
    // recent list (dedupe same item per day)
    l.recent = l.recent || [];
    l.recent = l.recent.filter(r => !(r.id === lesson.id && r.date === TODAY));
    l.recent.unshift({ type: lesson.test ? 'test' : 'lesson', id: lesson.id, chId: lesson.chId, chapter: ch.title, title: lesson.test ? ch.title + ' · Chapter test' : lesson.title, subject, score, date: TODAY, ts: Date.now() });
    if (l.recent.length > 16) l.recent.length = 16;
    const prog = chapterProgress(lesson.chId);
    if (prog.mastered) {
      const c = N.cs(lesson.chId); if (c.status < 3) c.status = 3;
    } else if (chs.passed) {
      const c = N.cs(lesson.chId); if (c.status < 2) c.status = 2;
    }
    if (lesson.test && passedNow) {
      try { N.pushNotif('chapter-pass-' + lesson.chId, 'milestone', 'Chapter test passed: ' + ch.title, `Score ${score}%. Mastery ${prog.pct}%.`, 'course'); } catch (e) { /* optional */ }
    }
    if (lesson.test && prog.mastered) {
      try { N.pushNotif('chapter-mastered-' + lesson.chId, 'milestone', 'Chapter mastered: ' + ch.title, `Mastery ${prog.pct}% with a passed test and strong accuracy.`, 'course'); } catch (e) { /* optional */ }
    }
    const unlocked = checkAchievements();
    N.save();
    const seq = N.curriculum.sequence(subject, hy());
    const idx = seq.findIndex(x => x.id === lesson.chId);
    const nextCh = idx >= 0 && seq[idx + 1] ? seq[idx + 1] : null;
    return {
      firstTime, xpEarned, score, passed: !!chs.passed, passedNow, mastered: prog.mastered, mastery: prog.pct,
      unlockedNext: passedNow && nextCh ? { id: nextCh.id, title: nextCh.title } : null,
      achievements: unlocked, totalXpEarned: xpEarned + unlocked.length * XP.achievement
    };
  }

  /* ---------- focus timer ---------- */
  function timer() { return N.state.timer; }
  function tDur(t) { return t.mode === 'pomodoro' ? (t.phase === 'break' ? t.breakMin : t.workMin) * 60000 : t.mode === 'countdown' ? t.countMin * 60000 : 0; }
  function tElapsed(t) {
    if (t.mode === 'stopwatch') return Math.max(0, (t.elapsedMs || 0) + (t.running && t.startedAt ? Date.now() - t.startedAt : 0));
    const dur = tDur(t);
    if (t.running && t.endsAt) return clamp(dur - (t.endsAt - Date.now()), 0, dur);
    return clamp(t.elapsedMs || 0, 0, dur);
  }
  function tRemaining(t) { return t.mode === 'stopwatch' ? tElapsed(t) : Math.max(0, tDur(t) - tElapsed(t)); }
  function fmtTimerMs(ms) {
    const total = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s).padStart(2, '0');
  }
  function timerInfo() {
    const t = timer(); const dur = tDur(t), elapsed = tElapsed(t), rem = tRemaining(t);
    return { t, dur, elapsed, rem, pct: dur ? clamp((elapsed / dur) * 100, 0, 100) : 0,
      label: t.mode === 'stopwatch' ? 'Stopwatch' : t.mode === 'countdown' ? 'Countdown' : (t.phase === 'break' ? 'Break' : 'Focus'),
      display: fmtTimerMs(rem) };
  }
  function logFocus(minutes, meta) {
    minutes = Math.round(Number(minutes) || 0); if (minutes < 1) return 0;
    meta = meta || {}; const l = L(); const a = act(); const st = stats();
    const entry = { id: uid('focus'), date: TODAY, mode: meta.mode || timer().mode, minutes, subject: meta.subject || 'All', chapterId: meta.chapterId || '', label: meta.label || '', ts: Date.now() };
    N.state.focusSessions.unshift(entry);
    if (N.state.focusSessions.length > 400) N.state.focusSessions.length = 400;
    st.focusMin += minutes; if (entry.mode === 'pomodoro' && !meta.partial) st.pomodoros++;
    a.minutes += minutes;
    if (minutes >= 10) { a.xp += XP.focus; l.xp += XP.focus; }
    const day = N.ensureDay(TODAY); day.extraMin = (Number(day.extraMin) || 0) + minutes;
    afterActivity(); checkAchievements(); N.save();
    return minutes;
  }
  function beep() {
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      const ctx = new C(); const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 660; g.gain.value = 0.06; o.connect(g); g.connect(ctx.destination); o.start();
      setTimeout(() => { try { o.stop(); ctx.close(); } catch (e) { /* optional */ } }, 180);
    } catch (e) { /* optional */ }
  }
  function focusNotify(title, body) {
    try { toast(title); } catch (e) { /* optional */ }
    try { N.pushNotif('focus-' + Date.now(), 'streak', title, body, 'today'); } catch (e) { /* optional */ }
  }
  function resetTimerState(t) { t.running = false; t.startedAt = null; t.endsAt = null; t.elapsedMs = 0; t.phase = 'work'; }
  function completeTimer() {
    const t = timer(); const now = Date.now(); beep(); setTimeout(beep, 220);
    if (t.mode === 'pomodoro') {
      if (t.phase === 'work') {
        const mins = t.workMin;
        logFocus(mins, { mode: 'pomodoro', subject: t.subject, chapterId: t.chapterId, label: 'Pomodoro · ' + (t.subject && t.subject !== 'All' ? t.subject : 'Focus') });
        t.round = (t.round || 0) + 1; t.phase = 'break'; t.elapsedMs = 0; t.startedAt = now; t.endsAt = now + t.breakMin * 60000; t.running = true;
        focusNotify('Focus block complete', `${mins} min logged. Take a ${t.breakMin}-minute break.`);
        return 'work-done';
      }
      t.phase = 'work'; t.elapsedMs = 0; t.startedAt = now; t.endsAt = now + t.workMin * 60000; t.running = true;
      focusNotify('Break over', `Back to focus for ${t.workMin} minutes.`);
      return 'break-done';
    }
    const mins = t.countMin || Math.round(tElapsed(t) / 60000);
    logFocus(mins, { mode: 'countdown', subject: t.subject, chapterId: t.chapterId, label: 'Countdown session' });
    resetTimerState(t);
    focusNotify('Countdown complete', `${mins} min logged.`);
    return 'done';
  }
  function timerStart() {
    const t = timer(); if (t.running) return;
    const now = Date.now(); const dur = tDur(t);
    if (t.mode === 'stopwatch') { t.startedAt = now; t.running = true; }
    else {
      if ((t.elapsedMs || 0) >= dur) t.elapsedMs = 0;
      t.endsAt = now + (dur - (t.elapsedMs || 0)); t.startedAt = now; t.running = true;
    }
    N.save();
  }
  function timerPause() {
    const t = timer(); if (!t.running) return;
    t.elapsedMs = tElapsed(t); t.running = false; t.startedAt = null; t.endsAt = null; N.save();
  }
  function timerLogNow() {
    const t = timer(); const mins = Math.round(tElapsed(t) / 60000);
    if (mins < 1) { toast('At least 1 minute is needed to log focus', 'err'); return 0; }
    const label = t.mode === 'pomodoro' ? (t.phase === 'break' ? 'Break (logged)' : 'Pomodoro (partial)') : t.mode === 'stopwatch' ? 'Stopwatch session' : 'Countdown (partial)';
    logFocus(mins, { mode: t.mode, subject: t.subject, chapterId: t.chapterId, label, partial: t.mode === 'pomodoro' });
    resetTimerState(t); N.save();
    toast(`${mins} focus minute${mins > 1 ? 's' : ''} logged`);
    return mins;
  }
  function timerReset() { const t = timer(); resetTimerState(t); N.save(); }
  function timerSet(opts) {
    const t = timer(); opts = opts || {};
    if (opts.mode && opts.mode !== t.mode) { t.mode = opts.mode; resetTimerState(t); }
    if (opts.workMin != null) t.workMin = clamp(Number(opts.workMin) || 25, 5, 90);
    if (opts.breakMin != null) t.breakMin = clamp(Number(opts.breakMin) || 5, 1, 30);
    if (opts.countMin != null) t.countMin = clamp(Number(opts.countMin) || 30, 5, 180);
    if (opts.subject != null) t.subject = opts.subject;
    if (opts.chapterId != null) t.chapterId = opts.chapterId;
    if (opts.label != null) t.label = opts.label;
    if (!t.running && (opts.workMin != null || opts.breakMin != null || opts.countMin != null)) { t.elapsedMs = 0; t.startedAt = null; t.endsAt = null; t.phase = 'work'; }
    N.save();
  }
  function timerTick() {
    const t = timer(); if (!t.running) return { changed: false, running: false };
    if (t.mode === 'stopwatch') return { changed: false, running: true, rem: tElapsed(t) };
    if (t.endsAt && Date.now() >= t.endsAt) { const ev = completeTimer(); N.save(); return { changed: true, event: ev }; }
    return { changed: false, running: true, rem: tRemaining(t) };
  }
  function timerCheckOnLoad() {
    const t = timer();
    if (!t.running) return;
    if (t.mode === 'stopwatch') { t.startedAt = Date.now(); N.save(); return; }
    if (!t.endsAt) { t.running = false; N.save(); return; }
    if (Date.now() >= t.endsAt) { completeTimer(); N.save(); }
  }
  function timerSync() {
    const t = timer();
    if (t.running && t.mode === 'stopwatch') { t.elapsedMs = tElapsed(t); t.startedAt = Date.now(); N.save(); }
  }
  function updateTimerDom() {
    const info = timerInfo();
    N.$$('[data-timer-display]').forEach(el => { el.textContent = info.display; });
    N.$$('[data-timer-bar]').forEach(el => { el.style.width = info.pct.toFixed(1) + '%'; });
    N.$$('[data-timer-label]').forEach(el => { el.textContent = info.label; });
    N.$$('[data-timer-toggle-txt]').forEach(el => { el.textContent = info.t.running ? 'Pause' : (info.t.mode === 'stopwatch' ? (info.elapsed > 0 ? 'Resume' : 'Start') : (info.elapsed > 0 ? 'Resume' : 'Start')); });
  }
  function focus7() { let m = 0; for (let i = 6; i >= 0; i--) { const a = L().activity[addDays(TODAY, -i)]; if (a) m += Number(a.minutes) || 0; } return m; }

  /* ---------- boot init ---------- */
  function learnInit() {
    const l = L(); if (!l.streak || typeof l.streak !== 'object') l.streak = { current: 0, longest: 0, last: null };
    const st = l.streak;
    if (st.last && daysBetween(st.last, TODAY) > 1) st.current = 0;
    if (!st.last && Object.keys(l.activity).length) st.last = null;
    stats();
    // prune old daily activity / quest claims to keep saved state small
    const keepFrom = addDays(TODAY, -120);
    Object.keys(l.activity).forEach(d => { if (d < keepFrom) delete l.activity[d]; });
    Object.keys(l.quests).forEach(d => { if (d < keepFrom) delete l.quests[d]; });
    Object.keys(l.srs).forEach(id => { const it = l.srs[id]; if (!it || !it.ex) delete l.srs[id]; });
    if (l.recent.length > 16) l.recent.length = 16;
    if (N.state.focusSessions.length > 400) N.state.focusSessions.length = 400;
    timerCheckOnLoad();
    N.save();
  }

  N.learn = {
    act, chapterRec, chapterProgress, chapterUnlocked, chapterStateOf, nextLesson, currentChapters, learnNext,
    subjectProgress, recordAnswer, srsDue, srsUpcoming, weakTopics, revisionQueue, snapshotEx,
    quests, claimQuest, achievements, checkAchievements, levelInfo, completeLesson, xpToday: () => act().xp, focusToday: () => act().minutes,
    focus7, learnInit, logFocus
  };
  N.timer = { get info() { return timerInfo(); }, start: timerStart, pause: timerPause, logNow: timerLogNow, reset: timerReset, set: timerSet, tick: timerTick, checkOnLoad: timerCheckOnLoad, sync: timerSync, fmt: fmtTimerMs, updateDom: updateTimerDom };
})();

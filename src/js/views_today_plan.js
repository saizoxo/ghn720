/* Today dashboard + Plan views */
(function () {
  'use strict';
  const N = window.NEET;
  const { DATA, CHAPTERS, SUBJECTS, byId, $, $$, esc, pct, hm, ic, fmtDate, fmtShort, TODAY, addDays, weekdayIdx } = N;

  function sparkBars(counts) {
    const max = Math.max(1, ...Object.values(counts));
    return `<span class="spark" aria-hidden="true">${['2022', '2023', '2024', '2025', '2026'].map(y => `<i style="height:${Math.max(12, Math.round((counts[y] / max) * 100))}%" class="${y === '2026' ? 'hi' : ''}"></i>`).join('')}</span>`;
  }

  function sevenDayChart() {
    const days = []; for (let i = 6; i >= 0; i--) { const d = addDays(TODAY, -i); days.push({ d, h: N.dayHours(d) }); }
    const goal = N.state.profile.dailyGoal || 10;
    const max = Math.max(goal, 10, ...days.map(x => x.h)) + 1;
    const W = 360, H = 140, base = 108, top = 12, plotH = base - top;
    const bars = days.map((x, i) => {
      const bw = 26, gap = (W - 36 - 7 * bw) / 6, bx = 18 + i * (bw + gap);
      const bh = Math.max(2, (x.h / max) * plotH), y = base - bh;
      const label = fmtDate(x.d, { weekday: 'short' }).slice(0, 2);
      return `<g><rect x="${bx}" y="${y}" width="${bw}" height="${bh}" rx="3" fill="${x.d === TODAY ? 'var(--teal)' : 'var(--line-strong)'}" opacity="${x.d === TODAY ? 1 : .72}"><title>${fmtShort(x.d)}: ${hm(x.h)}</title></rect>
        <text x="${bx + bw / 2}" y="${H - 15}" text-anchor="middle">${label}</text>
        ${x.h > 0 ? `<text x="${bx + bw / 2}" y="${Math.max(9, y - 4)}" text-anchor="middle" style="fill:var(--ink-2)">${x.h.toFixed(1)}</text>` : ''}</g>`;
    }).join('');
    const gy = base - (goal / max) * plotH;
    return `<svg class="bar-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Study hours in the last seven days">
      <line x1="18" y1="${base}" x2="${W - 18}" y2="${base}" stroke="var(--line)" stroke-width="1"/>
      <line x1="18" y1="${gy}" x2="${W - 18}" y2="${gy}" stroke="var(--gold)" stroke-width="1" stroke-dasharray="4 4"/>
      <text x="${W - 18}" y="${gy - 4}" text-anchor="end" style="fill:var(--gold)">goal ${goal}h</text>
      ${bars}
    </svg>`;
  }

  function dayRouteList(tpl, editable = true) {
    const d = N.state.days[TODAY] || {};
    return tpl.map(b => {
      const done = editable && d.blocks && d.blocks[b.id];
      return `<div class="route-item ${done ? 'done' : ''}">
        ${editable ? `<input type="checkbox" class="check js-block" data-block="${b.id}" ${done ? 'checked' : ''} aria-label="Mark ${esc(b.name)} done">` : `<span></span>`}
        <div class="time">${esc(b.time)}</div>
        <div class="route-main"><div class="r-name">${esc(b.name)} <span class="subj ${b.subject.toLowerCase()}">${esc(b.subject)}</span></div><div class="r-detail">${esc(b.detail)}</div></div>
        <div class="r-hrs">${b.hours.toFixed(2).replace(/0$/, '')} h</div>
      </div>`;
    }).join('');
  }

  /* ---------- dashboard pieces ---------- */
  function goalCardHtml() {
    const l = N.state.learn, goal = l.dailyGoal || 60, xpToday = N.learn.xpToday();
    const gp = Math.min(100, Math.round((xpToday / goal) * 100));
    const lvl = N.learn.levelInfo();
    const met = xpToday >= goal;
    return `<section class="dash-card goal-card card">
      <div class="dash-card-top"><div class="eyebrow">Today’s goal</div>${met ? `<span class="tag grade-A">${ic('check', 'sm')} Goal met</span>` : `<span class="tag">${Math.max(0, goal - xpToday)} XP to go</span>`}</div>
      <div class="goal-row">
        <div class="dash-ring" style="--p:${gp}%" aria-label="${xpToday} of ${goal} XP today"><b>${xpToday}</b><span>of ${goal} XP</span></div>
        <div class="goal-side">
          <div class="lvl-line"><b>Level ${lvl.level}</b><span class="tag">${esc(lvl.title)}</span></div>
          <div class="meter"><i style="width:${lvl.pct}%"></i></div>
          <div class="goal-meta"><span>${lvl.cur} / ${lvl.next} XP to level ${lvl.level + 1}</span><span class="mono">${l.xp} XP total</span></div>
        </div>
      </div>
      <p class="dash-note">${met ? 'Daily XP goal complete — anything more today is bonus and keeps the streak safe.' : 'Earn XP from lessons (+10–15), chapter tests (+25) and quests (+20).'}</p>
    </section>`;
  }

  function streakCardHtml() {
    const st = N.state.learn.streak || { current: 0, longest: 0, last: null };
    const hist = [];
    for (let i = 6; i >= 0; i--) {
      const d = addDays(TODAY, -i), a = N.state.learn.activity[d];
      const active = !!(a && ((Number(a.xp) || 0) > 0 || (Number(a.questions) || 0) > 0 || (Number(a.minutes) || 0) > 0 || (Number(a.lessons) || 0) > 0));
      hist.push({ d, active, label: fmtDate(d, { weekday: 'narrow' }), xp: a ? Number(a.xp) || 0 : 0 });
    }
    return `<section class="dash-card streak-card card">
      <div class="dash-card-top"><div class="eyebrow">Streak</div><span class="tag">best ${st.longest || 0} days</span></div>
      <div class="streak-row"><div class="streak-num">${st.current || 0}<small> day${(st.current || 0) === 1 ? '' : 's'}</small></div><span class="streak-lbl">${st.current ? 'Keep it alive today' : 'Start today'}</span></div>
      <div class="streak-days" aria-hidden="true">${hist.map(x => `<span class="sday ${x.active ? 'on' : ''} ${x.d === TODAY ? 'today' : ''}" title="${fmtShort(x.d)} · ${x.active ? x.xp + ' XP' : 'no activity'}"><i>${x.active ? ic('check', 'sm') : ''}</i><em>${x.label}</em></span>`).join('')}</div>
      <p class="dash-note">Any lesson, revision answer or focused minute keeps the streak. Longest: ${st.longest || 0} day${(st.longest || 0) === 1 ? '' : 's'}.</p>
    </section>`;
  }

  function timerCardHtml() {
    const info = N.timer.info, t = info.t;
    const modes = [['pomodoro', 'Pomodoro'], ['stopwatch', 'Stopwatch'], ['countdown', 'Countdown']];
    const todayMin = N.learn.focusToday(), week = N.learn.focus7();
    const settings = t.mode === 'pomodoro'
      ? `<label class="timer-field"><span>Focus</span><input type="number" id="timerWorkMin" min="5" max="90" step="5" value="${t.workMin}"><em>min</em></label><label class="timer-field"><span>Break</span><input type="number" id="timerBreakMin" min="1" max="30" step="1" value="${t.breakMin}"><em>min</em></label>`
      : t.mode === 'countdown'
        ? `<label class="timer-field"><span>Minutes</span><input type="number" id="timerCountMin" min="5" max="180" step="5" value="${t.countMin}"><em>min</em></label>`
        : `<span class="timer-free">Counts up until you pause or log it.</span>`;
    return `<section class="timer-card card" aria-label="Focus timer">
      <div class="timer-head">
        <div><div class="eyebrow">Study timer</div><div class="timer-mode-lbl" data-timer-label>${esc(info.label)}${t.mode === 'pomodoro' && t.round ? ` · round ${t.round + 1}` : ''}</div></div>
        <div class="seg timer-modes" role="tablist" aria-label="Timer mode">${modes.map(m => `<button type="button" class="${t.mode === m[0] ? 'active' : ''}" data-timer-mode="${m[0]}">${m[1]}</button>`).join('')}</div>
      </div>
      <div class="timer-main">
        <div class="timer-display" data-timer-display role="timer" aria-live="off">${info.display}</div>
        <div class="timer-bar" aria-hidden="true"><i data-timer-bar style="width:${info.pct.toFixed(1)}%"></i></div>
        <div class="timer-controls">
          <button type="button" class="btn primary lg" id="timerToggle">${ic(info.t.running ? 'clock' : 'play', 'sm')} <span data-timer-toggle-txt>${info.t.running ? 'Pause' : (info.elapsed > 0 ? 'Resume' : 'Start')}</span></button>
          <button type="button" class="btn" id="timerReset" ${t.running || info.elapsed > 0 ? '' : 'disabled'}>${ic('reset', 'sm')} Reset</button>
          <button type="button" class="btn" id="timerLog" ${info.elapsed >= 60000 ? '' : 'disabled'} title="Log the elapsed minutes now">Log focus</button>
        </div>
      </div>
      <div class="timer-foot">
        <div class="timer-settings">${settings}<label class="timer-field"><span>Subject</span><select id="timerSubject">${['All', ...SUBJECTS].map(s => `<option value="${s}" ${t.subject === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>
        <div class="timer-stats"><span><b>${todayMin}</b> min today</span><span><b>${week}</b> min in 7 days</span>${t.mode === 'pomodoro' ? `<span><b>${N.state.learn.stats ? N.state.learn.stats.pomodoros || 0 : 0}</b> pomodoros</span>` : ''}</div>
      </div>
      <p class="dash-note">Every logged focus session adds to today’s study hours and your streak. Pomodoro switches to a break automatically; coming back after a break starts the next round.</p>
    </section>`;
  }

  function nextCardHtml(pl) {
    const nxt = N.learn.learnNext();
    const dueCount = N.learn.srsDue().length;
    if (!nxt || !nxt.primary) {
      return `<section class="focus-card card done"><div class="focus-main">
        <div class="focus-kicker">Path complete</div>
        <h2>Every chapter on this path is mastered.</h2>
        <p class="focus-lede">Keep the revision queue fresh${pl.hy ? ', or switch High-yield only off to add the rest of the syllabus.' : '.'}</p>
        <div class="row wrap" style="margin-top:12px"><button class="btn primary" data-goto="course">Open learning path</button>${dueCount ? `<button class="btn" data-rev-session="daily">${ic('revision', 'sm')} Daily revision · ${dueCount}</button>` : ''}<button class="btn" data-goto="revision">Revision queue</button></div>
      </div></section>`;
    }
    const p = nxt.primary, c = p.chapter, nx = p.next, pr = p.progress;
    const unit = (N.curriculum.units.find(u => (u.chapters || []).indexOf(c.id) >= 0) || {}).title || '';
    const seq = N.curriculum.sequence(c.subject, pl.hy);
    const idx = seq.findIndex(x => x.id === c.id);
    const isTest = nx.type === 'test';
    const sub = isTest
      ? (nx.retake ? 'Retake the chapter test to raise mastery past 80%.' : `Chapter test · score 70% to pass and unlock the next chapter${idx >= 0 && seq[idx + 1] ? ` (${esc(seq[idx + 1].title)})` : ''}.`)
      : `${esc(nx.lesson.kind === 'examples' ? 'Worked examples' : nx.lesson.kind === 'practice' ? 'Mixed practice' : 'Concept lesson')} · ${esc(nx.lesson.title)}`;
    return `<section class="focus-card card">
      <div class="focus-main">
        <div class="focus-kicker">${dueCount ? `Revision due first · ${dueCount} item${dueCount > 1 ? 's' : ''} waiting` : 'Up next on your path'}</div>
        <h2>${esc(c.title)}</h2>
        <div class="focus-meta">
          <span class="subj ${c.subject.toLowerCase()}">${esc(c.subject)}</span>
          ${unit ? `<span class="tag">${esc(unit)}</span>` : ''}
          <span class="tag">${esc(nx.lesson.shortTitle || nx.lesson.title)}</span>
          ${p.next.retake ? '<span class="tag">Retake</span>' : ''}
        </div>
        <p class="focus-lede">${sub}</p>
        <div class="row wrap" style="margin-top:14px">
          <button type="button" class="btn primary lg" data-start-next="${c.id}">${ic(isTest ? 'target' : 'play', 'sm')} ${isTest ? (nx.retake ? 'Retake chapter test' : 'Start chapter test') : (pr.doneCount > 0 ? 'Continue lesson' : 'Start lesson')}</button>
          <button type="button" class="btn" data-open-chapter="${c.id}">Chapter overview</button>
          ${dueCount ? `<button type="button" class="btn" data-rev-session="daily">${ic('revision', 'sm')} Daily revision · ${dueCount}</button>` : ''}
        </div>
      </div>
      <div class="focus-side">
        <div class="focus-ring" style="--p:${pr.pct}%" aria-hidden="true"><b>${pr.pct}%</b><span>chapter mastery</span></div>
        <div class="focus-facts">
          <span><b>${pr.doneCount}/${pr.total}</b> lessons done</span>
          <span>Test <b>${pr.testScore ? pr.testScore + '%' : 'not taken'}</b></span>
          <span><b>${Math.round(pr.acc * 100)}%</b> accuracy</span>
        </div>
      </div>
    </section>`;
  }

  function questsCardHtml() {
    const qs = N.learn.quests(), done = qs.filter(q => q.done).length, claimed = qs.filter(q => q.claimed).length;
    return `<section class="card quests-card">
      <div class="dash-card-top"><div><div class="eyebrow">Daily quests</div><h3>Small wins that add up</h3></div><span class="tag">${claimed}/${qs.length} claimed</span></div>
      <div class="quest-list">
        ${qs.map(q => `<div class="quest-row ${q.done ? 'done' : ''} ${q.claimed ? 'claimed' : ''}">
          <span class="quest-ico">${ic(q.icon, 'sm')}</span>
          <div class="quest-main">
            <b>${esc(q.title)}</b>
            <div class="meter"><i style="width:${q.pct}%"></i></div>
            <span class="quest-prog">${q.progress} / ${q.target}${q.done ? ' · complete' : ''}</span>
          </div>
          ${q.claimed ? `<span class="tag grade-A">${ic('check', 'sm')} Claimed</span>` : q.done ? `<button type="button" class="btn sm primary" data-quest-claim="${q.id}">Claim +${q.xp} XP</button>` : `<span class="quest-xp">+${q.xp} XP</span>`}
        </div>`).join('')}
      </div>
      <p class="dash-note">${done === qs.length ? 'All quests complete. Claim each reward above.' : 'Quests come from what you actually do today and reset at midnight.'}</p>
    </section>`;
  }

  function subjectCardHtml() {
    return `<section class="card subjprog-card">
      <div class="dash-card-top"><div><div class="eyebrow">Subject progress</div><h3>Where each subject stands</h3></div><span class="tag">mastery</span></div>
      <div class="subjprog-list">
        ${SUBJECTS.map(s => {
          const sp = N.learn.subjectProgress(s);
          return `<button type="button" class="subjprog-row" data-path-subj="${s}">
            <span class="subj ${s.toLowerCase()}">${esc(s)}</span>
            <span class="subjprog-mid">
              <span class="subjprog-line"><b>${sp.avg}% avg mastery</b><em>${sp.mastered} mastered · ${sp.lessonsDone}/${sp.lessonsTotal} lessons</em></span>
              <span class="meter"><i style="width:${sp.avg}%"></i></span>
            </span>
            <span class="subjprog-go">${ic('chev', 'sm')}</span>
          </button>`;
        }).join('')}
      </div>
      <p class="dash-note">Tap a subject to open its unit-by-unit learning path.</p>
    </section>`;
  }

  function revisionCardHtml() {
    const due = N.learn.srsDue(), weak = N.learn.weakTopics().slice(0, 6);
    const upcoming = N.learn.srsUpcoming(7).slice(0, 4);
    const weekly = N.learn.revisionQueue('weekly').length, mixed = N.learn.revisionQueue('mixed').length;
    const fcDue = N.flashDueCount ? N.flashDueCount() : 0, fcTotal = N.flashTotal ? N.flashTotal() : 0;
    return `<section class="card rev-dash-card">
      <div class="dash-card-top"><div><div class="eyebrow">Smart revision</div><h3>What is coming back</h3></div><span class="tag">${due.length + fcDue} due today</span></div>
      <div class="row wrap" style="gap:6px;margin-bottom:10px">
        <button type="button" class="btn sm primary" data-rev-session="daily" ${due.length ? '' : 'disabled'}>${ic('revision', 'sm')} Questions · ${due.length}</button>
        <button type="button" class="btn sm" data-open-flash-due ${fcDue ? '' : 'disabled'}>${ic('star', 'sm')} Flashcards · ${fcDue}</button>
        <button type="button" class="btn sm" data-rev-session="weekly" ${weekly ? '' : 'disabled'}>Weekly · ${weekly}</button>
        <button type="button" class="btn sm" data-rev-session="mixed" ${mixed ? '' : 'disabled'}>Mixed · ${mixed}</button>
      </div>
      ${weak.length ? `<div class="rev-block"><div class="lbl">Weak topics</div><div class="row wrap" style="gap:6px">${weak.map(w => `<button type="button" class="weak-chip" data-rev-chapter="${w.chId}"><span class="subj ${String(w.subject).toLowerCase()}">${esc(w.subject)}</span> ${esc(w.concept)} <em>×${w.wrong}</em></button>`).join('')}</div></div>`
        : `<p class="dash-note" style="margin-top:0">No weak topics yet. Every wrong answer in a lesson, test or quiz is saved automatically and comes back tomorrow.</p>`}
      ${upcoming.length ? `<div class="rev-block"><div class="lbl">Scheduled next 7 days</div><div class="rev-up-list">${upcoming.map(it => `<div class="rev-up-row"><span class="tag mono">${fmtShort(it.due)}</span><span class="rev-up-title">${esc(it.concept || 'Concept')}<em>${esc((byId.get(it.chId) || {}).title || '')}</em></span></div>`).join('')}</div></div>` : ''}
    </section>`;
  }

  function recentCardHtml() {
    const recent = (N.state.learn.recent || []).slice(0, 5);
    return `<section class="card recent-card">
      <div class="dash-card-top"><div><div class="eyebrow">Recently completed</div><h3>Your last wins</h3></div><span class="tag">${(N.state.learn.recent || []).length} logged</span></div>
      ${recent.length ? `<div class="recent-list">${recent.map(r => r.type === 'test'
        ? `<button type="button" class="recent-row" data-open-chapter="${r.chId}"><span class="recent-ico">${ic('target', 'sm')}</span><span class="recent-main"><b>${esc(r.title)}</b><em>${esc(r.chapter)} · ${esc(fmtShort(r.date))}</em></span><span class="recent-score ${r.score >= 70 ? 'ok' : 'bad'}">${r.score}%</span></button>`
        : `<button type="button" class="recent-row" data-open-lesson="${r.id}"><span class="recent-ico">${ic('check', 'sm')}</span><span class="recent-main"><b>${esc(r.title)}</b><em>${esc(r.chapter)} · ${esc(r.subject)} · ${esc(fmtShort(r.date))}</em></span><span class="recent-score ${r.score >= 70 ? 'ok' : 'bad'}">${r.score}%</span></button>`).join('')}</div>`
        : `<div class="empty" style="padding:14px 8px">${ic('book')}<strong>No lessons finished yet</strong><p>Start the lesson above — it takes a few minutes and everything is saved on this device.</p></div>`}
    </section>`;
  }

  function achievementsCardHtml() {
    const ach = N.learn.achievements(), un = ach.filter(a => a.unlocked).length;
    return `<section class="card ach-card">
      <div class="dash-card-top"><div><div class="eyebrow">Achievements</div><h3>Milestones</h3></div><span class="tag">${un} of ${ach.length} unlocked</span></div>
      <div class="ach-grid">
        ${ach.map(a => `<div class="ach-item ${a.unlocked ? 'on' : ''}">
          <span class="ach-ico">${ic(a.icon, 'sm')}</span>
          <span class="ach-main"><b>${esc(a.name)}</b><em>${a.unlocked ? 'Unlocked ' + esc(fmtShort(a.date)) : esc(a.desc)}</em></span>
        </div>`).join('')}
      </div>
      <p class="dash-note">Each new achievement awards +25 XP automatically.</p>
    </section>`;
  }

  function renderToday() {
    const ph = N.getPhase(), dl = N.daysLeft(), hours = N.dayHours(TODAY), tpl = N.dayTemplate(TODAY);
    const totalH = tpl.reduce((a, b) => a + b.hours, 0);
    const pl = N.planFor(TODAY);
    const day = N.ensureDay(TODAY);
    const name = (N.state.profile.name || '').trim();
    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const doneBlocks = tpl.filter(b => day.blocks[b.id]).length;
    const doneHabits = Object.values(day.habits).filter(Boolean).length;
    const learned = N.learnedCount();
    const sBand = CHAPTERS.filter(c => c.priority === 'S').length;
    const walk = !N.state.profile.walkthroughDone;
    const dueCount = N.learn.srsDue().length;
    const fcDue = N.flashDueCount ? N.flashDueCount() : 0;
    const dueChap = pl.due;

    const revisionBanner = dueChap.length ? `<section class="rev-banner card">
      <div>
        <div class="lbl">Revision ladder due · ${dueChap.length} chapter${dueChap.length > 1 ? 's' : ''}</div>
        <b>${esc(dueChap[0].title)}</b>
        <span class="muted">${esc(dueChap[0].subject)}${N.revisionOverdueDays(dueChap[0]) > 0 ? ` · ${N.revisionOverdueDays(dueChap[0])} day${N.revisionOverdueDays(dueChap[0]) > 1 ? 's' : ''} late` : ' · due today'}${dueCount ? ` · ${dueCount} saved question${dueCount > 1 ? 's' : ''} also due` : ''}</span>
      </div>
      <div class="row wrap">
        ${dueCount ? `<button type="button" class="btn sm primary" data-rev-session="daily">${ic('revision', 'sm')} Revise saved questions · ${dueCount}</button>` : ''}
        ${fcDue ? `<button type="button" class="btn sm ${dueCount ? '' : 'primary'}" data-open-flash-due>${ic('star', 'sm')} Flashcards · ${fcDue}</button>` : ''}
        <button type="button" class="btn sm" data-action="review-chapter" data-id="${dueChap[0].id}">${ic('check', 'sm')} Chapter revised</button>
      </div>
    </section>` : '';

    const planNote = pl.overflow > 0 ? `<div class="note-box warn" style="margin-bottom:14px"><b>Your plan is trimmed to stay achievable.</b> ${pl.overflow} lower-priority chapter${pl.overflow > 1 ? 's are' : ' is'} beyond ${fmtShort(pl.deadline)} at ${pl.cap} new chapters a day — they stay marked as stretch on the path. Stay with the scheduled lessons first.</div>` : '';

    const onboard = walk ? `<section class="onboard card">
      <div>
        <div class="lbl">New here? Start with this</div>
        <h3>Three things make Sakura work</h3>
        <ol class="onboard-list">
          <li><b>Open your path.</b> Today always names the next lesson; the Course tab shows every subject as units and chapters.</li>
          <li><b>Finish the lesson.</b> Each lesson teaches a concept, asks varied questions and explains every answer. Pass the chapter test (70%) to unlock the next chapter.</li>
          <li><b>Come back tomorrow.</b> Wrong answers return in Revision, quests and XP keep you moving, and a missed day never piles up silently.</li>
        </ol>
        <div class="row wrap" style="margin-top:10px">
          <button type="button" class="btn primary sm" id="twStart">Start first lesson</button>
          <button type="button" class="btn sm" id="twShow">Show the full walkthrough</button>
          <button type="button" class="btn sm ghost" id="twDismiss">I know my way around</button>
        </div>
      </div>
    </section>` : '';

    $('#view').innerHTML = `
      <section class="today-top">
        <div>
          <div class="today-kicker">${esc(fmtDate(TODAY, { weekday: 'long', day: 'numeric', month: 'long' }))} · Day ${ph.day || 0} of ${ph.len} · Phase ${ph.phase.id}: ${esc(ph.phase.name)}</div>
          <h1 class="today-h1">${greet}${name ? ', ' + esc(name) : ''}.</h1>
          <p class="today-sub"><b>${dl}</b> days to NEET UG 2027 · <b>${learned}</b> of ${CHAPTERS.length} chapters learned · revision due <b>${dueCount}</b></p>
        </div>
        <label class="switch-label" for="todayHy" title="S-band chapters appeared in every 2022–2026 paper; off shows all 81 chapters">
          <input class="switch" id="todayHy" type="checkbox" role="switch" ${pl.hy ? 'checked' : ''}>
          <span><b>High-yield only</b><span class="switch-sub">${pl.hy ? sBand + ' of ' + CHAPTERS.length + ' chapters' : 'all ' + CHAPTERS.length + ' chapters'}</span></span>
        </label>
      </section>

      ${onboard}
      ${revisionBanner}
      ${planNote}

      <div class="dash-grid">
        ${goalCardHtml()}
        ${streakCardHtml()}
        ${timerCardHtml()}
      </div>

      ${nextCardHtml(pl)}

      <div class="dash-two">
        ${questsCardHtml()}
        ${subjectCardHtml()}
      </div>

      <div class="dash-two">
        ${revisionCardHtml()}
        ${recentCardHtml()}
      </div>

      ${achievementsCardHtml()}

      <section class="today-tools">
        <details class="today-details card" ${doneBlocks && doneBlocks < tpl.length ? 'open' : ''}>
          <summary><span>${weekdayIdx(TODAY) === 0 ? 'Sunday mock route' : 'Today’s study blocks'}</span><span class="sum-meta">${doneBlocks}/${tpl.length} checked · ${hours.toFixed(1)} of ${totalH.toFixed(0)} h</span></summary>
          <div class="today-details-body">
            <div class="route-list" id="routeList">${dayRouteList(tpl, true)}</div>
            <div class="route-foot">
              <div class="quick-log"><span>Extra focused minutes</span>
                ${[15, 30, 45, 60].map(m => `<button type="button" class="btn xs" data-extra="${m}">+${m}m</button>`).join('')}
                ${day.extraMin ? `<button type="button" class="btn xs ghost" id="extraReset">Reset +${day.extraMin}m</button>` : ''}
              </div>
              <div class="habit-grid">
                <label class="habit-row"><span class="check-label"><input type="checkbox" class="check js-habit" data-habit="ncert" ${day.habits.ncert ? 'checked' : ''}><span>NCERT: 20 pages read with a pencil</span></span></label>
                <label class="habit-row"><span class="check-label"><input type="checkbox" class="check js-habit" data-habit="pyq" ${day.habits.pyq ? 'checked' : ''}><span>30+ timed PYQs attempted</span></span></label>
                <label class="habit-row"><span class="check-label"><input type="checkbox" class="check js-habit" data-habit="errors" ${day.habits.errors ? 'checked' : ''}><span>Error log updated with a fix</span></span></label>
                <label class="habit-row"><span class="check-label"><input type="checkbox" class="check js-habit" data-habit="sleep" ${day.habits.sleep ? 'checked' : ''}><span>Lights out by 22:15 · 7–8 h sleep</span></span></label>
              </div>
              <p class="muted" style="font-size:12px;margin:10px 0 4px">${doneHabits}/4 daily anchors done. One line for tonight:</p>
              <textarea id="dayNote" rows="2" placeholder="What actually got done, what needs fixing tomorrow…">${esc(day.note || '')}</textarea>
            </div>
          </div>
        </details>

        <details class="today-details card">
          <summary><span>Progress &amp; readiness</span><span class="sum-meta">${N.readiness().score}/100 readiness · ${learned}/${CHAPTERS.length} learned</span></summary>
          <div class="today-details-body">
            <div class="grid cols-4" style="margin-bottom:14px">
              <div class="card kpi"><div class="k-label"><span>Today’s hours</span><span>${hm(hours)}</span></div><div class="k-value">${hours.toFixed(1)}<small> / ${totalH.toFixed(0)} h</small></div><div class="meter"><i style="width:${pct(hours, totalH)}%"></i></div></div>
              <div class="card kpi"><div class="k-label"><span>Weighted mastery</span><span>${learned}/${CHAPTERS.length}</span></div><div class="k-value">${N.weightedMastery().toFixed(0)}<small>%</small></div><div class="meter"><i style="width:${N.weightedMastery()}%"></i></div></div>
              <div class="card kpi"><div class="k-label"><span>PYQ coverage</span><span>2022–2026</span></div><div class="k-value">${N.pyqCoverage().pct.toFixed(0)}<small>%</small></div><div class="meter coral"><i style="width:${N.pyqCoverage().pct}%"></i></div></div>
              <div class="card kpi"><div class="k-label"><span>Mock average</span><span>${N.mockStats().n} logged</span></div><div class="k-value">${N.mockStats().n ? Math.round(N.mockStats().avg) : '—'}<small> / 720</small></div><div class="meter gold"><i style="width:${N.mockStats().avgPct}%"></i></div></div>
            </div>
            <div class="grid cols-2">
              <div>${sevenDayChart()}<div class="row spread" style="margin-top:8px"><span class="muted" style="font-size:12px">7-day total <b class="mono" style="color:var(--ink)">${hm(N.study7())}</b></span><span class="muted" style="font-size:12px">Learning streak <b class="mono" style="color:var(--ink)">${N.state.learn.streak.current || 0} days</b></span></div></div>
              <div class="ready-parts">${N.readiness().parts.map(p => `<div class="ready-part"><span>${esc(p[0])} <span class="muted">· ${p[2]}%</span></span><div class="meter"><i style="width:${p[1]}%"></i></div><span class="rp-val">${Math.round(p[1])}%</span></div>`).join('')}<p class="muted" style="font-size:12px;margin-top:10px;line-height:1.5">A coaching-style readiness signal, not a predicted score. Log mocks and tick PYQ years you have actually solved to move it fastest.</p></div>
            </div>
          </div>
        </details>
      </section>`;

    bindToday();
    if (N.timer.updateDom) N.timer.updateDom();
  }

  function bindToday() {
    const view = $('#view');
    $$('.js-block', view).forEach(cb => cb.addEventListener('change', () => {
      const d = N.ensureDay(TODAY); d.blocks[cb.dataset.block] = cb.checked; N.syncSmartNotifications(); N.save(); N.refresh();
    }));
    $$('.js-habit', view).forEach(cb => cb.addEventListener('change', () => {
      const d = N.ensureDay(TODAY); d.habits[cb.dataset.habit] = cb.checked; N.syncSmartNotifications(); N.save(); N.refresh();
    }));
    $$('[data-extra]', view).forEach(b => b.addEventListener('click', () => {
      const d = N.ensureDay(TODAY); d.extraMin = (Number(d.extraMin) || 0) + Number(b.dataset.extra); N.syncSmartNotifications(); N.save(); N.refresh();
    }));
    const reset = $('#extraReset'); if (reset) reset.addEventListener('click', () => { const d = N.ensureDay(TODAY); d.extraMin = 0; N.save(); N.refresh(); });
    const note = $('#dayNote'); if (note) note.addEventListener('change', () => { const d = N.ensureDay(TODAY); d.note = note.value; N.save(); N.toast('Evening note saved'); });
    $$('[data-goto]', view).forEach(b => b.addEventListener('click', () => N.navigate(b.dataset.goto)));
    $$('[data-open-flash-due]', view).forEach(b => b.addEventListener('click', () => { if (N.openFlash) N.openFlash({ dueOnly: true, autoStart: true }); }));
    $$('[data-path-subj]', view).forEach(b => b.addEventListener('click', () => { N.F.course = { subject: b.dataset.pathSubj }; N.navigate('course'); }));
    $$('[data-quest-claim]', view).forEach(b => b.addEventListener('click', () => {
      if (N.learn.claimQuest(b.dataset.questClaim)) N.refresh(true);
    }));

    /* Timer controls */
    $$('[data-timer-mode]', view).forEach(b => b.addEventListener('click', () => { N.timer.set({ mode: b.dataset.timerMode }); N.refresh(true); }));
    const tog = $('#timerToggle'); if (tog) tog.addEventListener('click', () => {
      if (N.state.timer.running) N.timer.pause(); else N.timer.start();
      N.refresh(true);
    });
    const tReset = $('#timerReset'); if (tReset) tReset.addEventListener('click', () => { N.timer.reset(); N.refresh(true); });
    const tLog = $('#timerLog'); if (tLog) tLog.addEventListener('click', () => { if (N.timer.logNow()) N.refresh(true); });
    const tWork = $('#timerWorkMin'); if (tWork) tWork.addEventListener('change', () => { N.timer.set({ workMin: Number(tWork.value) }); N.refresh(true); });
    const tBreak = $('#timerBreakMin'); if (tBreak) tBreak.addEventListener('change', () => { N.timer.set({ breakMin: Number(tBreak.value) }); N.refresh(true); });
    const tCount = $('#timerCountMin'); if (tCount) tCount.addEventListener('change', () => { N.timer.set({ countMin: Number(tCount.value) }); N.refresh(true); });
    const tSubj = $('#timerSubject'); if (tSubj) tSubj.addEventListener('change', () => { N.timer.set({ subject: tSubj.value }); N.refresh(true); });

    $('#todayHy')?.addEventListener('change', e => {
      N.state.profile.highYieldOnly = e.target.checked;
      N.save(); N.refresh(false);
      N.toast(e.target.checked ? 'High-yield only: S-band chapters' : 'Showing all 81 chapters');
    });
    const twDismiss = $('#twDismiss'); if (twDismiss) twDismiss.addEventListener('click', () => { N.state.profile.walkthroughDone = true; N.save(); N.refresh(false); });
    const twShow = $('#twShow'); if (twShow) twShow.addEventListener('click', () => openWalkthrough());
    const twStart = $('#twStart'); if (twStart) twStart.addEventListener('click', () => {
      N.state.profile.walkthroughDone = true; N.save();
      const next = N.learn.learnNext();
      if (next && next.primary && N.startNextForChapter) N.startNextForChapter(next.primary.chapter.id);
      else N.refresh(false);
    });
  }

  function openWalkthrough() {
    const sBand = CHAPTERS.filter(c => c.priority === 'S').length;
    N.openModal(`<div class="modal-head"><div><div class="eyebrow">Sakura walkthrough</div><h2>How to use the app, start to finish</h2></div><button class="close-x" data-close="1" aria-label="Close">${ic('close')}</button></div>
      <div class="modal-body">
        <ol class="guide-steps">
          <li><b>Open Today.</b><p>It shows your daily XP goal, streak, quests and the one lesson to do next. The Course tab has the full learning path: subject → unit → chapter → lessons → chapter test → mastery.</p></li>
          <li><b>Do the lesson.</b><p>Tap <em>Start lesson</em>. Each lesson teaches the concept in short explanations with diagrams or worked examples, then asks varied questions — multiple choice, fill in the blank, true/false, numerical, assertion–reason, match and application — with instant feedback and the reason behind every answer.</p></li>
          <li><b>Pass the chapter test to unlock the next chapter.</b><p>Finish every lesson in a chapter to unlock its test. Score 70% to pass; the next chapter then opens. Mastery is computed from lessons done, test score, accuracy and retention, so a chapter is only “Mastered” at 80%+. A weak test recommends targeted revision instead of unlocking everything.</p></li>
          <li><b>Revise what you get wrong.</b><p>Every missed question is saved automatically. Easy items come back in a few days, forgotten ones come back tomorrow. Daily, weekly, chapter and mixed-subject revision sessions live in Revision, alongside the chapter revision ladder.</p></li>
          <li><b>Keep the streak with quests and focus sessions.</b><p>Lessons, chapter tests, quests and achievements earn XP. The focus timer (Pomodoro, stopwatch or countdown) logs focused minutes into today’s study hours.</p></li>
          <li><b>When you want to know how to think about a question.</b><p>Approach has the 4-step routine, ${DATA.practice.questionTypes.length} question types each with a solved example, ${DATA.playbooks.length} subject playbooks, ${DATA.repeated.length} repeated concepts and 8 interactive diagrams in the Visual Lab.</p></li>
          <li><b>High-yield only.</b><p>The switch on Today, Course, Syllabus and Practice is ON by default and shows the ${sBand} S-band chapters that appeared in every 2022–2026 paper. Switch it off to see all ${CHAPTERS.length} chapters; your choice is remembered.</p></li>
          <li><b>Your data is saved on this device.</b><p>Every tap saves automatically to browser storage plus a rolling backup copy; the Android app also mirrors the state to a private file and survives WebView storage resets. Notifications appear in the bell icon and in the Android tray. Export a backup from Research → Backup &amp; restore before changing phones.</p></li>
        </ol>
      </div>
      <div class="modal-foot"><button class="btn" data-close="1">Close</button><button class="btn primary" id="guideDone">Got it — mark walkthrough seen</button></div>`, 'wide');
    $('#guideDone')?.addEventListener('click', () => { N.state.profile.walkthroughDone = true; N.save(); N.closeModal(); N.refresh(false); });
  }

  function templateRows(blocks) {
    return blocks.map(b => `<div class="tpl-row"><div class="tt">${esc(b.time)}</div><div><div class="tn">${esc(b.name)} <span class="subj ${b.subject.toLowerCase()}">${esc(b.subject)}</span></div><div class="td">${esc(b.detail)}</div></div><div class="th">${b.hours.toFixed(2).replace(/0$/, '')} h</div></div>`).join('');
  }

  function renderPlan() {
    const ph = N.getPhase(), dl = N.daysLeft();
    const todayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][weekdayIdx(TODAY)];
    $('#view').innerHTML = `
      <div class="page-head">
        <div><div class="eyebrow">Macro plan · 28 Dec 2026 → 2 May 2027</div><h1>Eighteen weeks, one direction.</h1><p class="lede">A 10-hour day only works when the week has a job. This plan moves from coverage → high-yield mastery → PYQ language → mock repair → calm recall. Dates are fixed; the daily blocks are a template, not a cage. Your day-to-day lessons live in Course.</p></div>
        <div class="row wrap"><button class="btn primary" data-goto="course">Course path</button><button class="btn" id="printPlan">${ic('print')} Print plan</button></div>
      </div>

      <section class="card card-pad" style="margin-bottom:16px">
        <div class="spread wrap" style="align-items:flex-start">
          <div style="max-width:780px">
            <div class="eyebrow">${ph.state === 'active' ? `Live now · day ${ph.day} of ${ph.len}` : ph.state === 'upcoming' ? `Starts ${fmtDate(ph.phase.start)}` : 'Exam window'}</div>
            <h2 style="font-size:28px;margin:5px 0 6px">Phase ${ph.phase.id} · ${esc(ph.phase.name)}</h2>
            <p style="color:var(--ink-2);font-size:13.5px;line-height:1.55">${esc(ph.phase.goal)}</p>
            <div class="row wrap" style="margin-top:10px"><span class="tag">${fmtShort(ph.phase.start)} → ${fmtShort(ph.phase.end)}</span><span class="tag">${ph.phase.weeks} weeks</span><span class="tag">${dl} days to exam</span></div>
          </div>
          <div style="min-width:230px;flex:1">
            <div class="eyebrow" style="margin-bottom:7px">Phase targets</div>
            <div class="mini-rule">${ph.phase.targets.map((t, i) => `<div><b>0${i + 1}</b><span>${esc(t)}</span></div>`).join('')}</div>
            <div class="meter" style="margin-top:13px;height:7px"><i style="width:${ph.pct}%"></i></div>
          </div>
        </div>
        <div class="note-box info" style="margin-top:14px"><b>Milestone:</b> ${esc(ph.phase.milestone)}</div>
      </section>

      <div class="section-title"><h2>The five phases</h2><p>Compounding beats cramming. Do not skip the repair phase.</p></div>
      <div class="roadmap">
        ${DATA.phases.map((p, i) => {
          const active = i === ph.index, done = TODAY > p.end || (i < ph.index);
          return `<div class="phase-card ${active && ph.state === 'active' ? 'active' : ''} ${done ? 'done' : ''}"><div class="p-num"><span>PHASE 0${p.id}</span><span>${p.weeks} wk</span></div><h4>${esc(p.name)}</h4><p>${esc(p.goal)}</p><div class="p-date">${fmtShort(p.start)} → ${fmtShort(p.end)}${active ? ' · NOW' : ''}</div></div>`;
        }).join('')}
      </div>

      <div class="section-title"><h2>The week that makes 10 hours count</h2><p>Each day has a bias, not a different syllabus. Sunday is sacred: mock + analysis.</p></div>
      <div class="table-scroll">
        <table class="data week-table">
          <thead><tr><th>Day</th><th>Morning block</th><th>Afternoon block</th><th>Timed PYQ / test</th><th>Night</th><th>Bias</th></tr></thead>
          <tbody>${DATA.weekPlan.map(w => `<tr style="${w.day === todayName ? 'background:var(--teal-soft)' : ''}"><td>${w.day}${w.day === todayName ? ' · today' : ''}</td><td>${esc(w.am)}</td><td>${esc(w.pm)}</td><td>${esc(w.pyq)}</td><td>${esc(w.night)}</td><td><span class="tag">${esc(w.subject)}</span></td></tr>`).join('')}</tbody>
        </table>
      </div>

      <div class="section-title"><h2>Daily templates</h2><p>9 h 45 m – 10 h 05 m of focused work, with real breaks. Adjust start times to your body clock; keep the sequence.</p></div>
      <div class="tpl-grid">
        <section class="card">
          <div class="card-head"><div><h3>Monday–Saturday · 10 h 00 m</h3><p>3 subjects daily · Biology twice · one timed PYQ block · error log before night recall</p></div><span class="tag grade-A">Weekday</span></div>
          <div class="card-body"><div class="tpl-list">${templateRows(DATA.daily.blocks)}</div></div>
          <div class="card-foot">Breaks: 15 min at 09:00, 11:15, 13:00; lunch + walk 13:00–14:00; 15 min at 15:15, 16:45; dinner + reset 18:15–20:30. Phone stays outside the study room during blocks.</div>
        </section>
        <div class="stack">
          <section class="card">
            <div class="card-head"><div><h3>Sunday · mock day ≈ 10 h</h3><p>One full mock, then more time analysing it than feeling it.</p></div><span class="tag grade-B">Sunday</span></div>
            <div class="card-body"><div class="tpl-list">${templateRows(DATA.daily.sunday)}</div></div>
          </section>
          <section class="card card-pad">
            <div class="eyebrow" style="margin-bottom:10px">Eight rules that protect the hours</div>
            <ul class="rules-list">
              <li><b>01</b><span><b>Sleep is study.</b> 7–8 h, same wake time. A tired brain reads NCERT without encoding it.</span></li>
              <li><b>02</b><span><b>One screen, one task.</b> Phone in another room during blocks; use a paper timer or the focus timer.</span></li>
              <li><b>03</b><span><b>Theory before PYQ, same day.</b> Every chapter learned must see 15–20 questions within 24 hours.</span></li>
              <li><b>04</b><span><b>Error log over new notes.</b> If a day collapses, save the error log and revision, not the extra chapter.</span></li>
              <li><b>05</b><span><b>NCERT owns Biology.</b> Your notes are for traps and diagrams, not a replacement for the book.</span></li>
              <li><b>06</b><span><b>No new topics after 25 April 2027.</b> Taper means consolidate; last week is not for fresh chapters.</span></li>
              <li><b>07</b><span><b>Weekly review is 45 minutes.</b> Read hours, mock trend, error types, next week’s three priorities.</span></li>
              <li><b>08</b><span><b>If you miss a day, never miss two.</b> Restart with the smallest block — 30 min active recall — not with guilt.</span></li>
            </ul>
          </section>
          <section class="card card-pad">
            <div class="eyebrow" style="margin-bottom:10px">Personal settings</div>
            <div class="form-grid" style="grid-template-columns:1fr auto;align-items:end">
              <div class="field"><label for="profileName">Name used in greeting</label><input id="profileName" type="text" maxlength="28" placeholder="e.g. Aisha" value="${esc(N.state.profile.name || '')}"></div>
              <button class="btn primary" id="saveProfile">Save</button>
            </div>
            <div class="form-grid" style="grid-template-columns:1fr auto;align-items:end;margin-top:10px">
              <div class="field"><label for="goalHours">Daily focused-hour goal</label><input id="goalHours" type="number" min="6" max="14" step="0.5" value="${N.state.profile.dailyGoal || 10}"></div>
              <button class="btn" id="saveGoal">Update goal</button>
            </div>
            <div class="form-grid" style="grid-template-columns:1fr auto;align-items:end;margin-top:10px">
              <div class="field"><label for="goalXp">Daily XP goal</label><input id="goalXp" type="number" min="20" max="300" step="10" value="${N.state.learn.dailyGoal}"></div>
              <button class="btn" id="saveXpGoal">Update XP goal</button>
            </div>
          </section>
        </div>
      </div>`;

    const btn = $('#printPlan'); if (btn) btn.addEventListener('click', () => window.print());
    $$('[data-goto]', $('#view')).forEach(b => b.addEventListener('click', () => N.navigate(b.dataset.goto)));
    $('#saveProfile')?.addEventListener('click', () => { N.state.profile.name = ($('#profileName').value || '').trim(); N.save(); N.refresh(); N.toast('Saved'); });
    $('#saveGoal')?.addEventListener('click', () => { const v = Number($('#goalHours').value); if (!isFinite(v) || v < 6 || v > 14) { N.toast('Enter a goal between 6 and 14 hours', 'err'); return; } N.state.profile.dailyGoal = v; N.save(); N.refresh(); N.toast('Daily goal updated'); });
    $('#saveXpGoal')?.addEventListener('click', () => { const v = Math.round(Number($('#goalXp').value)); if (!isFinite(v) || v < 20 || v > 300) { N.toast('Enter an XP goal between 20 and 300', 'err'); return; } N.state.learn.dailyGoal = v; N.save(); N.refresh(); N.toast('Daily XP goal updated'); });
  }

  N.renderToday = renderToday;
  N.renderPlan = renderPlan;
  N.openWalkthrough = openWalkthrough;
  N.sparkBars = sparkBars;
  N.escape = esc;
})();

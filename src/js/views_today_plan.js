/* Today + Plan views */
(function () {
  'use strict';
  const N = window.NEET;
  const { DATA, CHAPTERS, byId, $, $$, esc, pct, hm, ic, fmtDate, fmtShort, TODAY, addDays, weekdayIdx } = N;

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

  function approachSnippet(c) {
    if (!c || !N.approachForChapter) return null;
    const a = N.approachForChapter(c.id);
    if (!a || !a.pq) return null;
    return `<div class="focus-approach">
      <div class="lbl">How to approach it · ${esc(a.pq.id)} ${esc(a.pq.title)}</div>
      <p>${esc(a.pq.first)}</p>
      <p class="focus-trap"><b>Trap:</b> ${esc(a.pq.watch)}</p>
    </div>`;
  }

  function lessonMeta(c, item) {
    const carry = item && item.carriedDays > 0;
    return `<div class="focus-meta">
      <span class="subj ${c.subject.toLowerCase()}">${esc(c.subject)}</span>
      <span class="tag">${c.avg.toFixed(1)} Q/paper</span>
      <span class="tag">${c.priority} band</span>
      ${carry ? `<span class="tag carry">Carried over ${item.carriedDays} day${item.carriedDays > 1 ? 's' : ''} · was due ${fmtShort(item.from)}</span>` : ''}
    </div>`;
  }

  function renderToday() {
    const ph = N.getPhase(), dl = N.daysLeft(), hours = N.dayHours(TODAY), tpl = N.dayTemplate(TODAY);
    const totalH = tpl.reduce((a, b) => a + b.hours, 0);
    const pl = N.planFor(TODAY);
    const due = pl.due;
    const next = pl.items[0] || null;
    const rest = pl.items.slice(1);
    const upcoming = N.revisionUpcoming(3).slice(0, 2);
    const day = N.ensureDay(TODAY);
    const name = (N.state.profile.name || '').trim();
    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const doneBlocks = tpl.filter(b => day.blocks[b.id]).length;
    const doneHabits = Object.values(day.habits).filter(Boolean).length;
    const learned = N.learnedCount();
    const sBand = CHAPTERS.filter(c => c.priority === 'S').length;
    const walk = !N.state.profile.walkthroughDone;

    const revisionBanner = due.length ? `<section class="rev-banner card">
      <div>
        <div class="lbl">Revision first · ${due.length} due</div>
        <b>${esc(due[0].title)}</b>
        <span class="muted">${esc(due[0].subject)}${N.revisionOverdueDays(due[0]) > 0 ? ` · ${N.revisionOverdueDays(due[0])} day${N.revisionOverdueDays(due[0]) > 1 ? 's' : ''} late` : ' · due today'}</span>
      </div>
      <div class="row wrap">
        <button class="btn sm" data-goto="revision">Open queue</button>
        <button class="btn sm primary" data-action="review-chapter" data-id="${due[0].id}">${ic('check', 'sm')} Revised</button>
      </div>
    </section>` : '';

    const focusCard = next ? `<section class="focus-card card">
      <div class="focus-main">
        <div class="focus-kicker">${due.length ? 'Then start the next lesson' : 'Do this now'}</div>
        <h2>${esc(next.chapter.title)}</h2>
        ${lessonMeta(next.chapter, next)}
        <p class="focus-lede">Read the NCERT pages with a pencil, read the approach, recall one card, solve 5 PYQs — then mark it learned. About 75–90 minutes.</p>
        ${approachSnippet(next.chapter) || ''}
        <div class="row wrap" style="margin-top:14px">
          <button class="btn primary lg" data-today-lesson="${next.chapter.id}">${ic('play', 'sm')} Start lesson</button>
          <button class="btn" data-action="mark-learned" data-id="${next.chapter.id}">${ic('check', 'sm')} Mark learned</button>
        </div>
      </div>
      <div class="focus-side">
        <div class="focus-ring" style="--p:${pct(pl.doneCount, pl.poolCount).toFixed(1)}%" aria-hidden="true"><b>${pl.doneCount}</b><span>of ${pl.poolCount} learned</span></div>
        <div class="focus-facts">
          <span><b>${pl.pace}</b> new chapter${pl.pace === 1 ? '' : 's'} / day</span>
          <span>until <b>${fmtShort(pl.deadline)}</b></span>
          <span><b>${pl.pendingCount}</b> still to learn${pl.hy ? ' · S band' : ''}</span>
        </div>
      </div>
    </section>` : `<section class="focus-card card done"><div class="focus-main">
        <div class="focus-kicker">Course complete</div>
        <h2>Every scheduled chapter is learned.</h2>
        <p class="focus-lede">Keep the revision ladder and PYQ practice going${pl.hy ? ', or switch High-yield only off to add the other chapters.' : '.'}</p>
        <div class="row wrap" style="margin-top:12px"><button class="btn primary" data-goto="revision">Open revision queue</button><button class="btn" data-goto="pyq">Practice PYQs</button>${pl.hy ? `<button class="btn" id="todayHyOff">Show all 81 chapters</button>` : ''}</div>
      </div></section>`;

    const upNext = (rest.length || upcoming.length) ? `<section class="upnext">
      ${rest.length ? `<div class="upnext-col"><div class="lbl">Also queued today</div>${rest.map(it => `<button class="upnext-row" data-today-lesson="${it.chapter.id}"><span class="subj ${it.chapter.subject.toLowerCase()}">${esc(it.chapter.subject)}</span><span class="upnext-title">${esc(it.chapter.title)}</span><span class="upnext-go">${ic('chev', 'sm')}</span></button>`).join('')}</div>` : ''}
      ${upcoming.length ? `<div class="upnext-col"><div class="lbl">Coming up for revision</div>${upcoming.map(c => `<button class="upnext-row" data-goto="revision"><span class="tag">${fmtShort(N.csPeek(c.id).rev.next)}</span><span class="upnext-title">${esc(c.title)}</span><span class="upnext-go">${ic('chev', 'sm')}</span></button>`).join('')}</div>` : ''}
    </section>` : '';

    const planNote = pl.overflow > 0 ? `<div class="note-box warn" style="margin-bottom:14px"><b>Your plan is trimmed to stay achievable.</b> ${pl.overflow} lower-priority chapter${pl.overflow > 1 ? 's are' : ' is'} marked “stretch” in Course because only ${pl.span} days remain until ${fmtShort(pl.deadline)} at ${pl.cap} new chapters a day. Stay with the scheduled lessons first.</div>` : '';

    const onboard = walk ? `<section class="onboard card">
      <div>
        <div class="lbl">New here? Start with this</div>
        <h3>Three things make Sakura work</h3>
        <ol class="onboard-list">
          <li><b>Open Today.</b> It names the one lesson to do now.</li>
          <li><b>Finish the lesson.</b> Read, check the approach, solve, then tap <em>Mark learned</em>.</li>
          <li><b>Come back tomorrow.</b> Revisions are scheduled for you, and a missed day is re-spread — nothing piles up silently.</li>
        </ol>
        <div class="row wrap" style="margin-top:10px">
          <button class="btn primary sm" id="twStart">Start first lesson</button>
          <button class="btn sm" id="twShow">Show the full walkthrough</button>
          <button class="btn sm ghost" id="twDismiss">I know my way around</button>
        </div>
      </div>
    </section>` : '';

    $('#view').innerHTML = `
      <section class="today-top">
        <div>
          <div class="today-kicker">${esc(fmtDate(TODAY, { weekday: 'long', day: 'numeric', month: 'long' }))} · Day ${ph.day || 0} of ${ph.len} · Phase ${ph.phase.id}: ${esc(ph.phase.name)}</div>
          <h1 class="today-h1">${greet}${name ? ', ' + esc(name) : ''}.</h1>
          <p class="today-sub"><b>${dl}</b> days to NEET UG 2027 · <b>${pl.doneCount}</b> of ${pl.poolCount} chapters learned · revision due <b>${due.length}</b></p>
        </div>
        <label class="switch-label" for="todayHy" title="S-band chapters appeared in every 2022–2026 paper; off shows all 81 chapters">
          <input class="switch" id="todayHy" type="checkbox" role="switch" ${pl.hy ? 'checked' : ''}>
          <span><b>High-yield only</b><span class="switch-sub">${pl.hy ? sBand + ' of ' + CHAPTERS.length + ' chapters' : 'all ' + CHAPTERS.length + ' chapters'}</span></span>
        </label>
      </section>

      ${onboard}
      ${revisionBanner}
      ${planNote}
      ${focusCard}
      ${upNext}

      <section class="today-tools">
        <details class="today-details card" ${doneBlocks && doneBlocks < tpl.length ? 'open' : ''}>
          <summary><span>${weekdayIdx(TODAY) === 0 ? 'Sunday mock route' : 'Today’s study blocks'}</span><span class="sum-meta">${doneBlocks}/${tpl.length} checked · ${hours.toFixed(1)} of ${totalH.toFixed(0)} h</span></summary>
          <div class="today-details-body">
            <div class="route-list" id="routeList">${dayRouteList(tpl, true)}</div>
            <div class="route-foot">
              <div class="quick-log"><span>Extra focused minutes</span>
                ${[15, 30, 45, 60].map(m => `<button class="btn xs" data-extra="${m}">+${m}m</button>`).join('')}
                ${day.extraMin ? `<button class="btn xs ghost" id="extraReset">Reset +${day.extraMin}m</button>` : ''}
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
              <div>${sevenDayChart()}<div class="row spread" style="margin-top:8px"><span class="muted" style="font-size:12px">7-day total <b class="mono" style="color:var(--ink)">${hm(N.study7())}</b></span><span class="muted" style="font-size:12px">Streak <b class="mono" style="color:var(--ink)">${N.studyStreak()} days</b></span></div></div>
              <div class="ready-parts">${N.readiness().parts.map(p => `<div class="ready-part"><span>${esc(p[0])} <span class="muted">· ${p[2]}%</span></span><div class="meter"><i style="width:${p[1]}%"></i></div><span class="rp-val">${Math.round(p[1])}%</span></div>`).join('')}<p class="muted" style="font-size:12px;margin-top:10px;line-height:1.5">A coaching-style readiness signal, not a predicted score. Log mocks and tick PYQ years you have actually solved to move it fastest.</p></div>
            </div>
          </div>
        </details>
      </section>`;

    bindToday();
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
    $$('[data-today-lesson]', view).forEach(b => b.addEventListener('click', () => { if (N.openLesson) N.openLesson(b.dataset.todayLesson); }));
    $('#todayHy')?.addEventListener('change', e => {
      N.state.profile.highYieldOnly = e.target.checked;
      N.save(); N.refresh(false);
      N.toast(e.target.checked ? 'High-yield only: S-band chapters' : 'Showing all 81 chapters');
    });
    const hyOff = $('#todayHyOff'); if (hyOff) hyOff.addEventListener('click', () => { N.state.profile.highYieldOnly = false; N.save(); N.refresh(false); });
    const twDismiss = $('#twDismiss'); if (twDismiss) twDismiss.addEventListener('click', () => { N.state.profile.walkthroughDone = true; N.save(); N.refresh(false); });
    const twShow = $('#twShow'); if (twShow) twShow.addEventListener('click', () => openWalkthrough());
    const twStart = $('#twStart'); if (twStart) twStart.addEventListener('click', () => {
      N.state.profile.walkthroughDone = true; N.save(); N.refresh(false);
      const first = N.planFor(TODAY).items[0];
      if (first && N.openLesson) N.openLesson(first.chapter.id);
    });
  }

  function openWalkthrough() {
    const sBand = CHAPTERS.filter(c => c.priority === 'S').length;
    N.openModal(`<div class="modal-head"><div><div class="eyebrow">Sakura walkthrough</div><h2>How to use the app, start to finish</h2></div><button class="close-x" data-close="1" aria-label="Close">${ic('close')}</button></div>
      <div class="modal-body">
        <ol class="guide-steps">
          <li><b>Open Today.</b><p>It shows one thing to do now: revision if something is due, then the next lesson. Next lessons are also on the Course tab as a subject-wise path.</p></li>
          <li><b>Do the lesson.</b><p>Tap <em>Start lesson</em>. The sheet walks you through four steps: read the NCERT pages offline, read the approach for that chapter, reveal one flashcard, solve 5 PYQs. The lesson also links to the interactive diagram, flashcards, the chapter sheet and the full Approach page.</p></li>
          <li><b>Tap “Mark learned”.</b><p>The chapter leaves your course queue and enters the revision ladder: 1 → 3 → 7 → 15 → 30 → 45 days. When a revision is due it appears at the top of Today and in Revision. Tap “Revised” after you have actually recalled it without notes; the next date moves out automatically.</p></li>
          <li><b>Practise and log.</b><p>In Practice, tick a PYQ year only after you have truly solved that chapter’s questions from that paper. Log every wrong or guessed question in Revision → Error log, then re-solve it 48 hours later and mark it fixed.</p></li>
          <li><b>When you want to know how to think about a question.</b><p>Approach has the 4-step routine, ${DATA.practice.questionTypes.length} question types each with a solved example, ${DATA.playbooks.length} subject playbooks, ${DATA.repeated.length} repeated concepts and 8 interactive diagrams in the Visual Lab.</p></li>
          <li><b>If you miss a day or a chapter, nothing breaks.</b><p>The lesson stays at the front of the queue and is labelled “carried over”; the rest are re-spread over the remaining days up to ${N.planCapacity(TODAY).cap} new chapters a day. If the days left cannot fit everything, extra chapters are clearly marked as stretch instead of silently piling up.</p></li>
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
        <div class="row wrap"><button class="btn primary" data-goto="course">Course roadmap</button><button class="btn" id="printPlan">${ic('print')} Print plan</button></div>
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
              <li><b>02</b><span><b>One screen, one task.</b> Phone in another room during blocks; use a paper timer or the journal.</span></li>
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
          </section>
        </div>
      </div>`;

    const btn = $('#printPlan'); if (btn) btn.addEventListener('click', () => window.print());
    $$('[data-goto]', $('#view')).forEach(b => b.addEventListener('click', () => N.navigate(b.dataset.goto)));
    $('#saveProfile')?.addEventListener('click', () => { N.state.profile.name = ($('#profileName').value || '').trim(); N.save(); N.refresh(); N.toast('Saved'); });
    $('#saveGoal')?.addEventListener('click', () => { const v = Number($('#goalHours').value); if (!isFinite(v) || v < 6 || v > 14) { N.toast('Enter a goal between 6 and 14 hours', 'err'); return; } N.state.profile.dailyGoal = v; N.save(); N.refresh(); N.toast('Daily goal updated'); });
  }

  N.renderToday = renderToday;
  N.renderPlan = renderPlan;
  N.openWalkthrough = openWalkthrough;
  N.sparkBars = sparkBars;
  N.escape = esc;
})();

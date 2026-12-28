/* Today + Plan views */
(function () {
  'use strict';
  const N = window.NEET;
  const { DATA, CHAPTERS, byId, $, $$, esc, pct, hm, ic, fmtDate, fmtShort, TODAY, addDays, weekdayIdx, daysBetween } = N;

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

  function highYieldNow() {
    const due = N.revisionDue().slice(0, 3);
    const picked = due.map(c => ({ c, why: 'Revision due', due: true }));
    const ids = new Set(picked.map(x => x.c.id));
    CHAPTERS.filter(c => c.priority === 'S' && !ids.has(c.id))
      .sort((a, b) => N.csPeek(a.id).status - N.csPeek(b.id).status || b.avg - a.avg)
      .slice(0, Math.max(3, 6 - picked.length))
      .forEach(c => picked.push({ c, why: N.csPeek(c.id).status === 0 ? 'Not started · S priority' : 'S priority · consolidate', due: false }));
    return picked.slice(0, 6);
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

  function renderToday() {
    const ph = N.getPhase(), dl = N.daysLeft(), hours = N.dayHours(TODAY), tpl = N.dayTemplate(TODAY);
    const totalH = tpl.reduce((a, b) => a + b.hours, 0);
    const learned = N.learnedCount(), mastery = N.weightedMastery(), pyq = N.pyqCoverage(), ready = N.readiness(), ms = N.mockStats();
    const day = N.ensureDay(TODAY);
    const name = (N.state.profile.name || '').trim();
    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const dayTpl = weekdayIdx(TODAY) === 0 ? 'Sunday mock day' : 'Weekday route';
    const doneBlocks = tpl.filter(b => day.blocks[b.id]).length;
    const hy = highYieldNow();
    const dueCount = N.revisionDue().length;
    const doneHabits = Object.values(day.habits).filter(Boolean).length;
    const upcoming = N.revisionUpcoming(3).slice(0, 2);

    $('#view').innerHTML = `
      <section class="hero">
        <div>
          <div class="eyebrow">${esc(fmtDate(TODAY, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))} · ${esc(dayTpl)}</div>
          <h1>${greet}${name ? ', ' + esc(name) : ''}.<br>Own every mark.</h1>
          <p>${esc(ph.state === 'active' ? `Phase ${ph.phase.id} · ${ph.phase.name}: ${ph.phase.goal}` : ph.state === 'upcoming' ? `Plan starts ${fmtShort(ph.phase.start)}. Use today to set up and begin Phase 1.` : 'The exam window is here. Trust your revision ladder and stay calm.')}</p>
          <div class="phase-line">
            <span>${dl > 0 ? dl + ' days to 2 May 2027' : 'Exam window'}</span>
            <span>${hm(studyStreakSafe())} study streak</span>
            <span>${ready.score}/100 readiness</span>
            <span>Target ${N.state.profile.goalScore || 720}/720</span>
          </div>
          <div class="phase-bar"><i style="width:${ph.state === 'upcoming' ? 0 : ph.pct}%"></i></div>
        </div>
        <div class="hero-count">
          <span class="num">${dl}</span>
          <span class="lbl">days left</span>
        </div>
      </section>

      <div class="grid cols-4" style="margin-top:16px">
        <div class="card kpi"><div class="k-label"><span>Today’s focused hours</span><span>${hm(hours)}</span></div><div class="k-value">${hours.toFixed(1)}<small> / ${totalH.toFixed(0)} h</small></div><div class="meter"><i style="width:${pct(hours, totalH)}%"></i></div><div class="k-note">${doneBlocks}/${tpl.length} blocks checked${day.extraMin ? ` · +${day.extraMin}m extra` : ''}</div></div>
        <div class="card kpi"><div class="k-label"><span>Syllabus mastery</span><span>${learned}/81 learned</span></div><div class="k-value">${mastery.toFixed(0)}<small>%</small></div><div class="meter"><i style="width:${mastery}%"></i></div><div class="k-note">Weighted by exam marks, not chapter count</div></div>
        <div class="card kpi"><div class="k-label"><span>PYQ coverage</span><span>2022–2026 pool</span></div><div class="k-value">${pyq.pct.toFixed(0)}<small>%</small></div><div class="meter coral"><i style="width:${pyq.pct}%"></i></div><div class="k-note">${N.pyqCoveredCount()} of ${Math.round(pyq.pool)} estimated questions ticked</div></div>
        <div class="card kpi"><div class="k-label"><span>Mock average</span><span>${ms.n} logged</span></div><div class="k-value">${ms.n ? Math.round(ms.avg) : '—'}<small> / 720</small></div><div class="meter gold"><i style="width:${ms.avgPct}%"></i></div><div class="k-note">${ms.n ? `Best ${ms.best}/720 · last ${ms.last}/720` : 'Log your first full mock in Mocks'}</div></div>
      </div>

      <div class="dash-grid" style="margin-top:18px">
        <div class="stack">
          <section class="card">
            <div class="card-head">
              <div><h3>${weekdayIdx(TODAY) === 0 ? 'Sunday mock route' : 'Today’s 10-hour route'}</h3><p>${weekdayIdx(TODAY) === 0 ? 'Test, analyse, repair, review. The score is feedback, not identity.' : 'Tick blocks as you finish. Deep work is hours × attention, not hours × presence.'}</p></div>
              <div class="route-progress" style="min-width:150px"><div class="meter"><i id="routeMeter" style="width:${pct(doneBlocks, tpl.length)}%"></i></div><span class="mono" style="font-size:11px;color:var(--muted)">${doneBlocks}/${tpl.length}</span></div>
            </div>
            <div class="card-body">
              <div class="route-list" id="routeList">${dayRouteList(tpl, true)}</div>
            </div>
            <div class="card-foot">
              <div class="spread wrap">
                <div class="quick-log"><span>Extra focused minutes</span>
                  ${[15, 30, 45, 60].map(m => `<button class="btn xs" data-extra="${m}">+${m}m</button>`).join('')}
                  ${day.extraMin ? `<button class="btn xs ghost" id="extraReset">Reset +${day.extraMin}m</button>` : ''}
                </div>
                <span class="mono" style="font-size:11px">Evening note autosaves</span>
              </div>
              <textarea id="dayNote" rows="2" style="margin-top:10px;min-height:58px" placeholder="One line for tonight: what actually got done, what needs fixing tomorrow…">${esc(day.note || '')}</textarea>
            </div>
          </section>

          <section class="grid cols-2">
            <div class="card">
              <div class="card-head"><div><h3>Next 72 hours</h3><p>Spaced revision queue from your syllabus tracker</p></div><button class="btn xs" data-goto="revision">Open Revision</button></div>
              <div class="card-body">
                ${dueCount ? `<div class="note-box warn" style="margin-bottom:10px"><b>${dueCount} chapter${dueCount > 1 ? 's' : ''} due now.</b> Clear them before new theory — this queue is your memory insurance.</div>` : `<div class="note-box info" style="margin-bottom:10px"><b>Nothing overdue.</b> Mark a chapter Learned/Revised in Syllabus to start its 1–3–7–15–30-day ladder.</div>`}
                ${upcoming.length ? upcoming.map(c => `<div class="next-due" style="margin-top:6px"><span><b>${esc(c.title)}</b> <span class="muted">· ${esc(c.subject)}</span></span><span class="mono" style="color:var(--gold)">${fmtShort(N.csPeek(c.id).rev.next)}</span></div>`).join('') : `<p class="muted" style="font-size:12px">${N.learnedCount() === 0 ? 'No chapters started yet. Open Syllabus → set status → your revision dates appear automatically.' : 'No revisions due in the next 3 days.'}</p>`}
              </div>
            </div>
            <div class="card">
              <div class="card-head"><div><h3>Seven-day rhythm</h3><p>Focused hours per day against your ${N.state.profile.dailyGoal || 10}h goal</p></div></div>
              <div class="card-body">${sevenDayChart()}<div class="row spread" style="margin-top:8px"><span class="muted" style="font-size:11.5px">7-day total <b class="mono" style="color:var(--ink)">${hm(N.study7())}</b></span><span class="muted" style="font-size:11.5px">Streak <b class="mono" style="color:var(--ink)">${studyStreakSafe()} days</b></span></div></div>
            </div>
          </section>
        </div>

        <div class="stack dash-side">
          <section class="ready-card">
            <div class="ready-top"><div><div class="eyebrow">Readiness index</div><div class="ready-score">${ready.score}<small>/100</small></div></div><span class="ready-band">${esc(ready.band)}</span></div>
            <div class="ready-parts">${ready.parts.map(p => `<div class="ready-part"><span>${esc(p[0])} <span class="muted">· ${p[2]}%</span></span><div class="meter"><i style="width:${p[1]}%"></i></div><span class="rp-val">${Math.round(p[1])}%</span></div>`).join('')}</div>
            <div class="ready-note">A coaching-style readiness signal, not a predicted score. Syllabus mastery 35% · PYQ coverage 25% · mock average 25% · 7-day consistency 15%. To move it fastest: log mocks and tick PYQ years you have actually solved.</div>
          </section>

          <section class="card">
            <div class="card-head"><div><h3>High-yield now</h3><p>Due revisions first, then the heaviest untouched S chapters</p></div></div>
            <div class="card-body">
              <div class="hy-list">
                ${hy.map(x => `<div class="hy-row" data-action="open-chapter" data-id="${x.c.id}" role="button" tabindex="0">
                  <span class="prio ${x.c.priority}">${x.c.priority}</span>
                  <div><div class="hy-title">${esc(x.c.title)}</div><div class="hy-sub">${esc(x.c.subject)} · ${x.c.avg} Q/paper · ${x.due ? 'revision due' : esc(x.why)}</div></div>
                  <span class="tag">${x.due ? fmtShort(N.csPeek(x.c.id).rev.next) : 'Open'}</span>
                </div>`).join('')}
              </div>
              <button class="btn sm" style="width:100%;margin-top:12px" data-goto="syllabus">Open all 81 chapters</button>
            </div>
          </section>

          <section class="card">
            <div class="card-head"><div><h3>Daily anchors</h3><p>${doneHabits}/4 done · protect these before adding more</p></div></div>
            <div class="card-body">
              <label class="habit-row"><span class="check-label"><input type="checkbox" class="check js-habit" data-habit="ncert" ${day.habits.ncert ? 'checked' : ''}><span>NCERT: 20 pages read with a pencil</span></span></label>
              <label class="habit-row"><span class="check-label"><input type="checkbox" class="check js-habit" data-habit="pyq" ${day.habits.pyq ? 'checked' : ''}><span>30+ timed PYQs attempted</span></span></label>
              <label class="habit-row"><span class="check-label"><input type="checkbox" class="check js-habit" data-habit="errors" ${day.habits.errors ? 'checked' : ''}><span>Error log updated with a fix</span></span></label>
              <label class="habit-row"><span class="check-label"><input type="checkbox" class="check js-habit" data-habit="sleep" ${day.habits.sleep ? 'checked' : ''}><span>Lights out by 22:15 · 7–8 h sleep</span></span></label>
            </div>
          </section>

          <section class="card card-pad">
            <div class="eyebrow" style="margin-bottom:9px">Non-negotiables for 720</div>
            <div class="mini-rule">
              <div><b>01</b><span>NCERT Biology is the question paper. Read the lines, not just the chapter.</span></div>
              <div><b>02</b><span>Every wrong PYQ returns in 48 hours. A marked mistake is not a fixed mistake.</span></div>
              <div><b>03</b><span>Accuracy before speed. In NEET, three blind guesses can erase one solid chapter.</span></div>
            </div>
          </section>
        </div>
      </div>`;

    bindToday();
  }

  function studyStreakSafe() { return N.studyStreak(); }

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
  }

  function templateRows(blocks) {
    return blocks.map(b => `<div class="tpl-row"><div class="tt">${esc(b.time)}</div><div><div class="tn">${esc(b.name)} <span class="subj ${b.subject.toLowerCase()}">${esc(b.subject)}</span></div><div class="td">${esc(b.detail)}</div></div><div class="th">${b.hours.toFixed(2).replace(/0$/, '')} h</div></div>`).join('');
  }

  function renderPlan() {
    const ph = N.getPhase(), dl = N.daysLeft();
    const todayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][weekdayIdx(TODAY)];
    $('#view').innerHTML = `
      <div class="page-head">
        <div><div class="eyebrow">Macro plan · 28 Dec 2026 → 2 May 2027</div><h1>Eighteen weeks, one direction.</h1><p class="lede">A 10-hour day only works when the week has a job. This plan moves from coverage → high-yield mastery → PYQ language → mock repair → calm recall. Dates are fixed; the daily blocks are a template, not a cage.</p></div>
        <button class="btn" id="printPlan">${ic('print')} Print plan</button>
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
    $('#saveProfile')?.addEventListener('click', () => { N.state.profile.name = ($('#profileName').value || '').trim(); N.save(); N.refresh(); N.toast('Saved'); });
    $('#saveGoal')?.addEventListener('click', () => { const v = Number($('#goalHours').value); if (!isFinite(v) || v < 6 || v > 14) { N.toast('Enter a goal between 6 and 14 hours', 'err'); return; } N.state.profile.dailyGoal = v; N.save(); N.refresh(); N.toast('Daily goal updated'); });
  }

  N.renderToday = renderToday;
  N.renderPlan = renderPlan;
  N.sparkBars = sparkBars;
  N.escape = esc;
})();

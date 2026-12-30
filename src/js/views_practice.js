/* Practice Plan: 18-week question schedule, must-do types, priority topics, revision ladder */
(function () {
  'use strict';
  const N = window.NEET;
  const { DATA, CHAPTERS, SUBJECTS, $, $$, esc, fmt, ic } = N;
  const START = '2026-12-28';

  function weekRange(n) {
    const a = N.addDays(START, (n - 1) * 7), b = N.addDays(START, (n - 1) * 7 + 6);
    return `${N.fmtShort(a)} – ${N.fmtShort(b)}`;
  }

  function qtHtml(q) {
    return `<details class="concept">
      <summary>
        <span class="tag">${esc(q.id)}</span>
        <div style="min-width:0;flex:1">
          <div class="row wrap" style="gap:7px"><span class="subj ${q.subject.toLowerCase()}">${esc(q.subject)}</span><span class="c-title">${esc(q.title)}</span></div>
          <div class="c-span">Recognise: ${fmt(q.cue)}</div>
        </div>
        <svg class="icon sum-chev"><use href="#i-chev"/></svg>
      </summary>
      <div class="c-body">
        <div class="c-block solve"><div class="lbl">First move</div><p>${fmt(q.first)}</p></div>
        <div class="c-block trap"><div class="lbl">Watch the trap</div><p>${fmt(q.watch)}</p></div>
      </div>
    </details>`;
  }

  function practiceHtml() {
    const PR = DATA.practice;
    if (!PR) return '<div class="note-box warn">Practice plan data is not loaded.</div>';
    const totalQ = PR.schedule.reduce((a, s) => a + s.perDay * 6, 0);
    const sCh = CHAPTERS.filter(c => c.priority === 'S').sort((a, b) => b.avg - a.avg);
    const topCh = sCh.slice(0, 15);
    const sTopics = sCh.reduce((a, c) => a + c.pool, 0);
    const elapsed = Math.floor((N.parseDate(N.TODAY) - N.parseDate(START)) / 86400000 / 7) + 1;
    const curWeek = elapsed < 1 ? 1 : elapsed > 18 ? 18 : elapsed;
    const phaseName = id => (PR.phases.find(p => p.id === id) || {}).name || 'Phase ' + id;
    const subjSeg = (s) => ['All', ...SUBJECTS].map(x => `<button class="${s === x ? 'active' : ''}" data-prac-sub="${x}">${x}</button>`).join('');

    const typesBy = s => PR.questionTypes.filter(q => s === 'All' || q.subject === s);
    const state = (N.F.prac = N.F.prac || { subject: 'All' });

    return `
      <div class="grid cols-4" style="margin-bottom:16px">
        <div class="card kpi"><div class="k-label"><span>Priority chapters</span><span>S band</span></div><div class="k-value">${sCh.length}<small> / ${CHAPTERS.length}</small></div><div class="k-note">≈ ${sTopics} estimated Qs in 5 papers (${Math.round(sTopics / 5)} Q/paper)</div></div>
        <div class="card kpi"><div class="k-label"><span>Question target</span><span>18 weeks</span></div><div class="k-value">${totalQ.toLocaleString('en-IN')}<small> Qs</small></div><div class="k-note">Mon–Sat new + re-solved; Sunday mock separate</div></div>
        <div class="card kpi"><div class="k-label"><span>Current week</span><span>of 18</span></div><div class="k-value">W${curWeek}<small> · ${esc(phaseName((PR.schedule[curWeek - 1] || {}).phase || 1))}</small></div><div class="k-note">${esc(weekRange(curWeek))} · ${PR.schedule[curWeek - 1].perDay} Q/day target</div></div>
        <div class="card kpi"><div class="k-label"><span>Mock cadence</span><span>Sunday</span></div><div class="k-value">1<small> full mock / week</small></div><div class="k-note">3 h 20 min paper + 2.5 h analysis. From W10 a full PYQ paper every 3 days.</div></div>
      </div>

      <div class="note-box info" style="margin-bottom:16px"><b>How this fits a 10-hour day:</b> questions are not an “extra” after theory. The daily route already carries 12–15 Physics numericals, 20 Chemistry PYQs, 15 Biology PYQs and a 25–30 question timed mixed set — about 70–80 questions. This plan raises that to the phase target by converting passive reading time into re-solve and timed-set time. Every re-solved wrong question counts toward the daily number.</div>

      <div class="section-title"><h2>Phase targets</h2><p>Questions per day (Mon–Sat) rise with the phase, then taper before the exam.</p></div>
      <div class="insight-grid" style="margin-bottom:8px">
        ${PR.phases.map(p => `<div class="insight">
          <div class="eyebrow">${esc(p.weeks)}</div>
          <b>${esc(p.name)} · ${p.perDay} Q/day</b>
          <p style="margin-top:4px"><b style="font-family:var(--sans);font-size:12px;color:var(--ink)">${esc(p.mix)}</b></p>
          <p style="margin-top:6px">${esc(p.rule)}</p>
        </div>`).join('')}
      </div>

      <div class="section-title"><h2>18-week question schedule</h2><p>Start 28 Dec 2026 → exam 2 May 2027. “Q/day” applies Monday–Saturday; Sunday is mock + analysis.</p></div>
      <div class="card" style="overflow:hidden"><div class="chart-wrap"><table class="table prac-table">
        <thead><tr><th>Week</th><th>Dates</th><th>Phase</th><th class="right">Q/day</th><th class="right">Q/week</th><th>What to solve</th><th>Timed work</th><th>Re-solve rule</th></tr></thead>
        <tbody>${PR.schedule.map(s => `<tr class="${s.week === curWeek ? 'is-now' : ''}">
          <td class="num"><b>W${s.week}</b>${s.week === curWeek ? ' <span class="tag grade-A">now</span>' : ''}</td>
          <td class="mono" style="font-size:12px;white-space:nowrap">${esc(weekRange(s.week))}</td>
          <td style="font-size:12px">${esc(phaseName(s.phase))}</td>
          <td class="right num">${s.perDay}</td>
          <td class="right num">${s.perDay * 6}</td>
          <td style="font-size:12px;line-height:1.45">${esc(s.focus)}</td>
          <td style="font-size:12px">${esc(s.timed)}</td>
          <td style="font-size:12px">${esc(s.re)}</td>
        </tr>`).join('')}</tbody>
      </table></div></div>
      <p class="muted" style="font-size:12px;margin-top:8px;line-height:1.55">Daily target = new questions + re-solved wrong questions. Sunday mock (180 Q) is additional. If a day slips, do not move the week forward — drop new questions first and keep the 48 h re-solve.</p>

      <div class="section-title"><h2>The weekly rhythm</h2><p>Same seven-day shape each week; only the phase target and chapter list change.</p></div>
      <div class="card" style="overflow:hidden"><div class="chart-wrap"><table class="table">
        <thead><tr><th>Day</th><th>Question mix</th><th>Bias</th></tr></thead>
        <tbody>${PR.weeklyRhythm.map(w => `<tr><td><b>${esc(w.day)}</b></td><td style="font-size:12.5px">${esc(w.questions)}</td><td style="font-size:12.5px;color:var(--muted)">${esc(w.focus)}</td></tr>`).join('')}</tbody>
      </table></div></div>

      <div class="section-title"><h2>Must-practise question types · ${typesBy(state.subject).length}</h2><p>Every high-frequency question family, with the recognition cue, first move and the trap that costs the mark.</p></div>
      <div class="filter-bar"><div class="seg" id="pracSubj">${subjSeg(state.subject)}</div><span class="muted" style="font-size:12px">${typesBy(state.subject).length} question types shown</span></div>
      <div id="pracTypes">${typesBy(state.subject).map(qtHtml).join('')}</div>

      <div class="section-title"><h2>High-priority topics to revise &amp; practise</h2><p>Top 15 S-band chapters by 5-year average. Inside each: the subtopics that appear most, and the lower-frequency areas still in the 2026 syllabus.</p></div>
      <div class="card"><div class="card-body" style="padding-top:14px">
        ${topCh.map((c, i) => `<details class="concept">
          <summary>
            <span class="tag">${String(i + 1).padStart(2, '0')}</span>
            <div style="min-width:0;flex:1">
              <div class="row wrap" style="gap:7px"><span class="subj ${c.subject.toLowerCase()}">${esc(c.subject)}</span><span class="c-title">${esc(c.title)}</span></div>
              <div class="c-span">${c.avg.toFixed(1)} Q/paper · ${c.pool} Qs in 2022–2026 · ${esc(c.tags || '')}</div>
            </div>
            <svg class="icon sum-chev"><use href="#i-chev"/></svg>
          </summary>
          <div class="c-body">
            <div class="c-block"><div class="lbl">Frequently tested subtopics</div><div class="formula-row">${String(c.focus || '').split(';').map(x => `<span class="formula-chip">${esc(x.trim())}</span>`).join('')}</div></div>
            <div class="c-block"><div class="lbl">Appears less often — still in the 2026 syllabus</div><p>${esc(c.low || '—')}</p></div>
            <div class="c-block trap"><div class="lbl">Classic trap</div><p>${esc(c.trap || '')}</p></div>
          </div>
        </details>`).join('')}
      </div></div>

      <div class="section-title"><h2>Must-do practice sets</h2><p>If a week goes sideways, these five lines protect the score.</p></div>
      <div class="card"><div class="card-body" style="padding-top:14px"><ul class="trap-list" style="gap:8px;font-size:13px">${PR.mustDo.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>

      <div class="section-title"><h2>Revision priority ladder</h2><p>What returns, and how often, so revision is scheduled instead of felt.</p></div>
      <div class="insight-grid">
        ${PR.revisionPriority.map(r => `<div class="insight"><div class="eyebrow">${esc(r.band)}</div><b style="font-size:15px;margin-top:5px">${esc(r.why)}</b><ul class="trap-list" style="margin-top:8px">${r.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('')}
      </div>

      <div class="section-title"><h2>Rules that make question practice count</h2><p>Six non-negotiables. They matter more than the number of questions.</p></div>
      <div class="card"><div class="card-body" style="padding-top:14px"><div class="grid cols-2" style="gap:10px">${PR.rules.map((x, i) => `<div class="note-box" style="display:flex;gap:10px"><b class="mono" style="color:var(--coral)">${String(i + 1).padStart(2, '0')}</b><span>${esc(x)}</span></div>`).join('')}</div></div></div>
    `;
  }

  function wirePractice(root) {
    if (!root) return;
    const state = N.F.prac = N.F.prac || { subject: 'All' };
    root.querySelectorAll('[data-prac-sub]').forEach(b => b.addEventListener('click', () => {
      state.subject = b.dataset.pracSub;
      const box = document.getElementById('pracPlanRoot'); if (!box) return;
      box.innerHTML = practiceHtml(); wirePractice(box);
    }));
  }

  N.practiceHtml = practiceHtml;
  N.wirePractice = wirePractice;
})();

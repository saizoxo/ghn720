/* PYQ Lab: five-year heatmap, decade lens, subtopic focus, session log */
(function () {
  'use strict';
  const N = window.NEET;
  const { DATA, CHAPTERS, SUBJECTS, $, $$, esc, fmt, pct, ic, fmtShort, TODAY, F, heatCls } = N;
  const YEARS = ['2022', '2023', '2024', '2025', '2026'];

  function subjStats(sub) {
    const list = CHAPTERS.filter(c => c.subject === sub);
    const paperAvg = list.reduce((a, c) => a + c.avg, 0);
    const pool = list.reduce((a, c) => a + c.pool, 0);
    let solved = 0;
    list.forEach(c => { const st = N.csPeek(c.id); YEARS.forEach(y => { if (st.years[y]) solved += c.avg; }); });
    const s = list.filter(c => c.priority === 'S').length;
    return { sub, list, paperAvg, pool, solved, cover: pct(solved, pool), s };
  }

  function accuracyPill(c, q) {
    const a = q > 0 ? Math.round((c / q) * 100) : 0;
    const cls = a >= 80 ? 'good' : a >= 60 ? 'mid' : 'low';
    return `<span class="pct-pill ${cls}">${a}%</span>`;
  }

  function renderPYQ() {
    const sub = F.pyq.subject;
    const stats = SUBJECTS.map(subjStats);
    const hy = N.state.profile.highYieldOnly !== false;
    const sBand = CHAPTERS.filter(c => c.priority === 'S').length;
    const list = CHAPTERS.filter(c => (sub === 'All' || c.subject === sub) && (!hy || c.priority === 'S')).slice().sort((a, b) => N.sortChapters(a, b));
    const sessions = N.state.sessions.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || String(b.id).localeCompare(String(a.id)));
    const ss = N.sessionStats();
    const totalMin = N.state.sessions.reduce((a, s) => a + (Number(s.minutes) || 0), 0);

    // 5-year raw totals by subject for the caveat line
    const rawBySub = SUBJECTS.map(s => ({ s, raw: CHAPTERS.filter(c => c.subject === s).reduce((a, c) => a + YEARS.reduce((x, y) => x + (Number(c.counts[y]) || 0), 0), 0) }));

    $('#view').innerHTML = `
      <div class="page-head">
        <div>
          <div class="eyebrow">PYQ Lab · 2022–2026 count heatmap + 2016–2026 decade lens</div>
          <h1>Learn the paper’s habits, not just its chapters.</h1>
          <p class="lede">NEET repeats ideas, not exact questions. This board shows where the marks have lived in the last five measured papers, how the paper changed since 2016, and what the longer record can honestly say. Tick a year when you have truly solved that chapter’s questions from that paper.</p>
        </div>
        <div class="row wrap" style="justify-content:flex-end">
          <label class="switch-label" for="pyqHy" title="S-band chapters appeared in every 2022–2026 paper; off shows all 81 chapters">
            <input class="switch" id="pyqHy" type="checkbox" role="switch" ${hy ? 'checked' : ''}>
            <span><b>High-yield only</b><span class="switch-sub">S band · ${hy ? sBand + ' of ' + CHAPTERS.length : CHAPTERS.length + ' shown'}</span></span>
          </label>
          <button class="btn" id="pyqPrint">${ic('print')} Print</button>
        </div>
      </div>

      <div class="subject-strip">
        ${stats.map(s => `<div class="subj-stat">
          <div class="ss-top"><span class="subj ${s.sub.toLowerCase()}">${esc(s.sub)}</span><span class="mono" style="font-size:10.5px;color:var(--muted)">${s.s} S-chapters</span></div>
          <div class="ss-val">${s.cover.toFixed(0)}<span class="muted" style="font-family:var(--sans);font-size:13px">% pool ticked</span></div>
          <div class="meter ${s.sub === 'Chemistry' ? 'coral' : s.sub === 'Biology' ? 'gold' : ''}" style="margin-top:9px"><i style="width:${s.cover}%"></i></div>
          <div class="ss-note">${Math.round(s.solved)} of ${Math.round(s.pool)} estimated Qs · ~${s.paperAvg.toFixed(0)} Q/paper</div>
        </div>`).join('')}
      </div>

      <section class="card" style="margin-bottom:18px">
        <div class="card-head">
          <div><h3>Five-year chapter heatmap</h3><p>Raw question counts per year${hy ? ' for the ' + list.length + ' S-band chapters (high-yield mode)' : ''} — click any cell to mark “solved”. Hover for details; use Syllabus for notes and status.</p></div>
          <div class="seg" id="pyqSeg" role="tablist" aria-label="Filter heatmap by subject">
            ${['All', ...SUBJECTS].map(s => `<button class="${sub === s ? 'active' : ''}" data-sub="${s}">${s}</button>`).join('')}
          </div>
        </div>
        <div class="card-body">
          <div class="row wrap" style="justify-content:space-between;margin-bottom:10px">
            <div class="heat-legend"><span>fewer</span>${[0, 1, 2, 3, 4, 5].map(n => `<span class="heat ${heatCls(n)}" style="border:0">${n === 5 ? '5+' : n}</span>`).join('')}<span>more Qs</span></div>
            <span class="muted" style="font-size:12px">Gold outline = year ticked as solved</span>
          </div>
          <div class="table-scroll">
            <table class="data">
              <thead><tr>
                <th style="width:300px">Chapter</th>
                ${YEARS.map(y => `<th class="center">${y}${y === '2026' ? '*' : ''}</th>`).join('')}
                <th class="right">Avg / paper</th><th class="right">5-yr pool</th><th style="width:130px">Solved share</th>
              </tr></thead>
              <tbody>
                ${list.map(c => {
                  const st = N.csPeek(c.id);
                  const done = YEARS.filter(y => st.years[y]).length;
                  return `<tr>
                    <td><div class="row" style="align-items:flex-start;gap:9px;cursor:pointer" data-action="open-chapter" data-id="${c.id}" role="button" tabindex="0">
                      <span class="prio ${c.priority}">${c.priority}</span>
                      <div><div class="ch-title">${esc(c.title)}</div><div class="ch-meta"><span>${sub === 'All' ? esc(c.subject) + ' · ' : ''}Class ${esc(c.cls)}</span></div></div>
                    </div></td>
                    ${YEARS.map(y => `<td class="center"><button class="heat ${heatCls(c.counts[y])} ${st.years[y] ? 'checked' : ''}" data-action="toggle-year" data-id="${c.id}" data-year="${y}" title="${esc(c.title)} · ${y}: ${c.counts[y]} Q. Click to mark ${st.years[y] ? 'not solved' : 'solved'}.">${c.counts[y]}</button></td>`).join('')}
                    <td class="right num" style="font-weight:700">${c.avg.toFixed(1)}</td>
                    <td class="right num">${c.pool}</td>
                    <td><div class="row" style="gap:7px"><div class="meter" style="margin:0;flex:1"><i style="width:${done * 20}%"></i></div><span class="mono" style="font-size:10.5px;color:var(--muted);width:26px;text-align:right">${done}/5</span></div></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
          <p class="muted" style="font-size:12px;margin-top:10px;line-height:1.55">*2026 = 21 June 2026 re-examination. Source: Vishnu Smart Info 2022–2026 chapter count (one paper per year), cross-checked with PW, ALLEN, Selfstudys and Unacademy. Raw counts sum to ${rawBySub.map(x => x.s + ' ' + x.raw).join(', ')} (~908) against the stated paper total of 960 (5 × 192); averages per paper do sum cleanly to 45 / 45 / 90, so placement of a single question between chapters may be off. Treat every cell as ±1 question. NTA publishes no official chapter-wise weightage.</p>
        </div>
      </section>

      <div class="section-title"><h2>How the paper evolved · 2016–2026</h2><p>NEET was not held in 2015. 2016–2026 gives 11 exam years and 14 sittings including re-exams.</p></div>
      <div class="timeline-scroll" tabindex="0" aria-label="NEET exam history timeline">
        ${DATA.timeline.map(t => `<div class="tl-card ${['2021', '2024', '2025', '2026'].includes(t.year) ? 'hot' : ''}">
          <div class="tl-year">${esc(t.year)}</div>
          <div class="tl-tag">${esc(t.tag)}</div>
          <p>${fmt(t.note)}</p>
          <div class="tl-pat">${fmt(t.pattern)}</div>
        </div>`).join('')}
      </div>

      <div class="section-title"><h2>The 10–15 year lens · what the data can and cannot say</h2><p>Read this before trusting any weightage table, including ours.</p></div>
      <div class="insight-grid">
        ${(DATA.longRun || []).map(x => `<div class="insight"><div class="row" style="justify-content:space-between;gap:6px"><span class="eyebrow">${esc(x.k)}</span><span class="tag">${esc(x.v)}</span></div><p style="margin-top:7px;color:var(--ink-2)">${esc(x.text)}</p></div>`).join('')}
      </div>

      <div class="section-title"><h2>What the paper keeps asking</h2><p>${DATA.repeated.length} repeated concepts distilled from paper trends. Open Approach for the full solving method and traps.</p></div>
      <div class="insight-grid">
        ${DATA.repeated.slice(0, 9).map(r => `<div class="insight">
          <div class="row wrap" style="gap:6px;margin-bottom:6px"><span class="subj ${r.subject.toLowerCase()}">${esc(r.subject)}</span><span class="mono" style="font-size:9.5px;color:var(--muted)">${esc(r.span)}</span></div>
          <b>${fmt(r.title)}</b><p>${fmt(r.pattern)}</p>
        </div>`).join('')}
      </div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-goto="playbook">Open the full Playbook · ${DATA.repeated.length} repeated concepts + ${DATA.playbooks.length} subject playbooks</button></div>

      <div class="section-title"><h2>Chapter-wise frequency &amp; subtopic lens</h2><p>${list.length} ${hy ? 'S-band ' : ''}chapters${sub === 'All' ? '' : ' in ' + esc(sub)} ranked by 5-year average. Open a chapter for frequently tested subtopics, lower-frequency syllabus areas and the classic trap.</p></div>
      <div class="card"><div class="card-body" style="padding-top:14px">
        ${list.slice().sort((a, b) => b.avg - a.avg).map((c, i) => `<details class="concept">
          <summary>
            <span class="tag">${String(i + 1).padStart(2, '0')}</span>
            <div style="min-width:0;flex:1">
              <div class="row wrap" style="gap:7px"><span class="subj ${c.subject.toLowerCase()}">${esc(c.subject)}</span><span class="c-title">${esc(c.title)}</span><span class="tag">${esc(c.priority)} band</span></div>
              <div class="c-span">${c.avg.toFixed(1)} Q/paper · ${c.pool} Qs in 2022–2026 (${YEARS.map(y => c.counts[y]).join(' · ')})</div>
            </div>
            <svg class="icon sum-chev"><use href="#i-chev"/></svg>
          </summary>
          <div class="c-body">
            <div class="c-block"><div class="lbl">Frequently tested subtopics</div><div class="formula-row">${String(c.focus || '').split(';').map(x => `<span class="formula-chip">${fmt(x.trim())}</span>`).join('')}</div></div>
            <div class="c-block"><div class="lbl">Appears less often — still in the syllabus</div><p>${fmt(c.low || '—')}</p></div>
            <div class="c-block trap"><div class="lbl">Classic trap</div><p>${fmt(c.trap || '')}</p></div>
          </div>
        </details>`).join('')}
      </div></div>

      <div class="section-title"><h2>PYQ session log</h2><p>Every timed set you solve goes here. Accuracy and volume together tell you whether a chapter is actually ready.</p></div>
      <div class="grid cols-2" style="align-items:start">
        <section class="card">
          <div class="card-head"><div><h3>Log a timed PYQ session</h3><p>A set of 15–30 questions is a session. Chapter-wise or mixed.</p></div></div>
          <div class="card-body">
            <div class="form-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
              <div class="field"><label for="psDate">Date</label><input type="date" id="psDate" value="${TODAY}" max="${TODAY}"></div>
              <div class="field"><label for="psSubject">Subject</label><select id="psSubject"><option>Physics</option><option>Chemistry</option><option>Biology</option><option>Mixed</option></select></div>
              <div class="field span-2"><label for="psSource">Source / chapter</label><input type="text" id="psSource" maxlength="90" placeholder="e.g. 2024 PYQ · Electrostatics + Current Electricity"></div>
              <div class="field"><label for="psQ">Questions</label><input type="number" id="psQ" min="1" max="200" step="1" placeholder="25"></div>
              <div class="field"><label for="psC">Correct (careful with −1!)</label><input type="number" id="psC" min="0" max="200" step="1" placeholder="19"></div>
              <div class="field"><label for="psMin">Minutes</label><input type="number" id="psMin" min="1" max="400" step="1" placeholder="35"></div>
              <div class="field" style="align-content:end"><button class="btn primary" id="psAdd">${ic('plus', 'sm')} Add session</button></div>
            </div>
            <div class="note-box" style="margin-top:12px">Score in NEET is <b>4 × correct − 1 × wrong</b>, not just correct count. If you record raw correct out of attempted, note that guesses cost marks. Keep a separate error-log entry for every wrong or guessed question in Revision.</div>
          </div>
          <div class="card-foot">${N.state.sessions.length} session${N.state.sessions.length === 1 ? '' : 's'} logged · ${ss.q} questions · ${ss.acc}% accuracy · ${Math.round(totalMin)} min</div>
        </section>

        <section class="card">
          <div class="card-head"><div><h3>Recent sessions</h3><p>Newest first · delete a row if you logged it wrong</p></div></div>
          <div class="card-body" style="max-height:430px;overflow:auto">
            ${sessions.length ? `<div class="table-scroll" style="border:0"><table class="data" style="min-width:520px">
              <thead><tr><th>Date</th><th>Session</th><th class="right">Correct</th><th class="right">Acc.</th><th class="right">Min</th><th></th></tr></thead>
              <tbody>${sessions.slice(0, 40).map(s => `<tr>
                <td class="mono" style="font-size:12px;white-space:nowrap">${esc(fmtShort(s.date))}</td>
                <td><div class="row" style="gap:6px"><span class="subj ${String(s.subject).toLowerCase()}">${esc(s.subject)}</span><span style="font-size:12px">${esc(s.source)}</span></div></td>
                <td class="right mono">${s.correct}/${s.questions}</td>
                <td class="right">${accuracyPill(s.correct, s.questions)}</td>
                <td class="right mono">${Number(s.minutes) || 0}</td>
                <td class="right"><button class="btn xs ghost" data-action="session-delete" data-id="${esc(s.id)}" title="Delete session" aria-label="Delete session">${ic('trash', 'sm')}</button></td>
              </tr>`).join('')}</tbody>
            </table></div>` : `<div class="empty">${ic('pyq')}<strong>No sessions yet</strong><p>Log the first timed set you solve. Start with 15 questions in 18 minutes.</p></div>`}
          </div>
        </section>
      </div>`;

    $$('#pyqSeg button').forEach(b => b.addEventListener('click', () => { F.pyq.subject = b.dataset.sub; renderPYQ(); }));
    $('#pyqHy')?.addEventListener('change', e => {
      N.state.profile.highYieldOnly = e.target.checked;
      N.save(); renderPYQ();
      N.toast(e.target.checked ? 'High-yield only: S-band chapters' : 'Showing all 81 chapters');
    });
    $('#pyqPrint')?.addEventListener('click', () => window.print());
    $$('[data-goto]', $('#view')).forEach(b => b.addEventListener('click', () => N.navigate(b.dataset.goto)));

    $('#psAdd')?.addEventListener('click', () => {
      const date = $('#psDate').value || TODAY;
      const subject = $('#psSubject').value;
      const source = $('#psSource').value.trim();
      const q = Number($('#psQ').value), c = Number($('#psC').value), m = Number($('#psMin').value);
      if (!source) { N.toast('Add a short source label (paper year or chapter).', 'err'); return; }
      if (!Number.isFinite(q) || q < 1 || q > 200) { N.toast('Questions must be between 1 and 200.', 'err'); return; }
      if (!Number.isFinite(c) || c < 0 || c > q) { N.toast('Correct must be between 0 and the number of questions.', 'err'); return; }
      if (!Number.isFinite(m) || m < 1 || m > 400) { N.toast('Minutes must be between 1 and 400.', 'err'); return; }
      if (date > TODAY) { N.toast('Session date cannot be in the future.', 'err'); return; }
      N.state.sessions.push({ id: N.uid('ses'), date, subject, source, questions: q, correct: c, minutes: m });
      N.save(); N.refresh(); N.toast('Session logged');
    });

    // keyboard support for role=button rows (open chapter)
    $$('[data-action="open-chapter"][role="button"]', $('#view')).forEach(el => el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); N.openChapter(el.dataset.id); }
    }));
  }

  N.renderPYQ = renderPYQ;
})();

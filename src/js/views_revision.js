/* Revision queue + error log */
(function () {
  'use strict';
  const N = window.NEET;
  const { CHAPTERS, $, $$, esc, fmt, ic, fmtShort, fmtDate, TODAY, F } = N;

  const ERR_TYPES = ['Concept gap', 'Silly mistake', 'Blind guess', 'Time pressure', 'Calculation slip', 'NCERT line', 'Formula slip', 'Misread question'];
  const TYPE_CLASS = { 'Concept gap': 'coral', 'Silly mistake': 'gold', 'Blind guess': 'blue', 'Time pressure': 'teal', 'Calculation slip': 'gold', 'NCERT line': 'teal', 'Formula slip': 'gold', 'Misread question': 'coral' };

  function typeTag(t) {
    return `<span class="subj" style="background:var(--${TYPE_CLASS[t] || 'bg'}-soft,var(--bg-2));color:var(--${TYPE_CLASS[t] || 'ink'},var(--ink-2))">${esc(t)}</span>`;
  }

  function renderRevision() {
    const due = N.revisionDue();
    const upcoming = N.revisionUpcoming(7);
    const errors = N.state.errors.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || String(b.id).localeCompare(String(a.id)));
    const open = errors.filter(e => !e.resolved), done = errors.filter(e => e.resolved);
    const show = F.err.show;
    const list = show === 'open' ? open : show === 'resolved' ? done : errors;
    const scheduled = CHAPTERS.filter(c => N.csPeek(c.id).rev.next).length;

    $('#view').innerHTML = `
      <div class="page-head">
        <div>
          <div class="eyebrow">Revision & error log · spaced repetition + 1 · 3 · 7 · 15 · 30 · 45 days</div>
          <h1>What you revise is what you keep.</h1>
          <p class="lede">Wrong answers from lessons, chapter tests and quizzes are saved automatically and rescheduled by how well you recalled them. The chapter ladder and the error log sit below: one wrong question, one missing idea, one fix — then re-solve it in 48 hours.</p>
        </div>
        <button class="btn" id="revPrint">${ic('print')} Print</button>
      </div>

      ${N.smartRevisionHtml ? N.smartRevisionHtml() : ''}

      <div class="grid cols-4" style="margin-bottom:16px">
        <div class="card kpi"><div class="k-label"><span>Revision due now</span><span>chapters · cards</span></div><div class="k-value" style="color:${due.length + (N.flashDueCount ? N.flashDueCount() : 0) ? 'var(--coral)' : 'var(--ink)'}">${due.length + (N.flashDueCount ? N.flashDueCount() : 0)}</div><div class="k-note">${due.length} chapter${due.length === 1 ? '' : 's'} due · ${N.flashDueCount ? N.flashDueCount() : 0} flashcards due · ${upcoming.length} chapters in next 7 days</div></div>
        <div class="card kpi"><div class="k-label"><span>Open errors</span><span>not yet fixed</span></div><div class="k-value">${open.length}</div><div class="k-note">Re-solve each one without notes within 48 h</div></div>
        <div class="card kpi"><div class="k-label"><span>Resolved errors</span><span>closed</span></div><div class="k-value">${done.length}</div><div class="n-meter meter"><i style="width:${errors.length ? (done.length / errors.length) * 100 : 0}%"></i></div><div class="k-note">${errors.length ? Math.round((done.length / errors.length) * 100) : 0}% of logged mistakes closed</div></div>
        <div class="card kpi"><div class="k-label"><span>Top error type</span><span>all time</span></div><div class="k-value" style="font-size:20px;line-height:1.2">${esc(topType(errors))}</div><div class="k-note">${topTypeNote(errors)}</div></div>
      </div>

      <div class="section-title"><h2>Chapter revision ladder</h2><p>Chapters you have passed flow through the 1 · 3 · 7 · 15 · 30 · 45-day ladder. Clear due items before new theory; if a chapter is due and you ignore it, it silently slips away.</p></div>
      <section class="card" style="margin-bottom:18px">
        <div class="card-head"><div><h3>Due now · ${due.length}</h3><p>Sorted by most overdue</p></div></div>
        <div class="card-body" style="padding-top:2px">
          ${due.length ? `<div class="table-scroll" style="border:0"><table class="data" style="min-width:700px">
            <thead><tr><th style="width:320px">Chapter</th><th>Overdue</th><th>Stage</th><th>Last revised</th><th class="right">Action</th></tr></thead>
            <tbody>${due.map(c => {
              const st = N.csPeek(c.id), od = N.revisionOverdueDays(c);
              return `<tr>
                <td><div class="row" style="align-items:flex-start;gap:9px"><span class="prio ${c.priority}">${c.priority}</span><div><div class="ch-title" style="cursor:pointer" data-action="open-chapter" data-id="${c.id}">${esc(c.title)}</div><div class="ch-meta"><span>${esc(c.subject)} · Class ${esc(c.cls)}</span></div></div></div></td>
                <td>${od > 0 ? `<span class="due-flag">${od} day${od > 1 ? 's' : ''} late</span>` : '<span class="tag">Due today</span>'}</td>
                <td class="mono" style="font-size:12px">${st.rev.stage || 0} / 5</td>
                <td class="mono" style="font-size:12px;color:var(--muted)">${st.rev.last ? esc(fmtShort(st.rev.last)) : '—'}</td>
                <td class="right"><div class="row" style="justify-content:flex-end;gap:6px"><button class="btn xs" data-action="open-chapter" data-id="${c.id}">Read notes</button><button class="btn xs primary" data-action="review-chapter" data-id="${c.id}">${ic('check', 'sm')} Revised</button></div></td>
              </tr>`;
            }).join('')}</tbody></table></div>` : `<div class="empty">${ic('revision')}<strong>Queue is clear</strong><p>${N.learnedCount() ? 'No chapter is due today. Next up in the 7-day list below.' : 'Pass a chapter test or tick a PYQ year to start the chapter revision ladder.'}</p></div>`}
        </div>
      </section>

      ${upcoming.length ? `<section class="card" style="margin-bottom:18px">
        <div class="card-head"><div><h3>Coming up in the next 7 days</h3><p>Glance, don’t cram — these enter the queue automatically.</p></div></div>
        <div class="card-body" style="padding-top:0"><div class="row wrap" style="gap:7px">
          ${upcoming.map(c => `<span class="tag" style="padding:5px 8px;font-family:var(--sans);font-size:12px"><b class="mono" style="color:var(--gold)">${esc(fmtShort(N.csPeek(c.id).rev.next))}</b> ${esc(c.title)} <span class="muted">· ${esc(c.subject)}</span></span>`).join('')}
        </div></div>
      </section>` : ''}

      <div class="section-title"><h2>Error log</h2><p>Rule: every wrong or guessed question becomes one line here the same day. Then re-solve it 48 hours later and close it.</p></div>
      <div class="grid cols-2" style="align-items:start">
        <section class="card">
          <div class="card-head"><div><h3>Log a mistake</h3><p>Be specific about the fix, not just the topic.</p></div></div>
          <div class="card-body">
            <div class="form-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
              <div class="field"><label for="errDate">Date</label><input type="date" id="errDate" value="${TODAY}" max="${TODAY}"></div>
              <div class="field"><label for="errSubject">Subject</label><select id="errSubject"><option>Physics</option><option>Chemistry</option><option>Biology</option></select></div>
              <div class="field"><label for="errType">Error type</label><select id="errType">${ERR_TYPES.map(t => `<option>${t}</option>`).join('')}</select></div>
              <div class="field"><label for="errSource">Source (paper / mock)</label><input type="text" id="errSource" maxlength="60" placeholder="e.g. 2024 PYQ · Q34"></div>
              <div class="field span-2"><label for="errTopic">Chapter / topic</label><input type="text" id="errTopic" maxlength="120" placeholder="e.g. Photoelectric effect — stopping potential vs intensity"></div>
              <div class="field span-2"><label for="errFix">What exactly went wrong, and the fix in one line</label><textarea id="errFix" rows="3" placeholder="I thought intensity changes stopping potential. Fix: Kmax = hν − φ = eV₀; intensity changes only saturation current."></textarea></div>
              <div class="field span-2"><button class="btn primary" id="errAdd" style="width:100%">${ic('plus', 'sm')} Add to error log</button></div>
            </div>
          </div>
          <div class="card-foot">Tip: log the question stem in 5–8 words so you can find it later. “Photoelectric — V₀ vs intensity” beats “Modern physics mistake”.</div>
        </section>

        <section class="card">
          <div class="card-head">
            <div><h3>Error notebook</h3><p>${open.length} open · ${done.length} resolved</p></div>
            <div class="seg" id="errSeg">
              ${[['open', 'Open'], ['resolved', 'Resolved'], ['all', 'All']].map(x => `<button class="${show === x[0] ? 'active' : ''}" data-show="${x[0]}">${x[1]}</button>`).join('')}
            </div>
          </div>
          <div class="card-body" style="max-height:620px;overflow:auto">
            ${list.length ? list.map(e => `<div class="err-item ${e.resolved ? 'resolved' : ''}">
              <div>
                <div class="row wrap" style="gap:6px;margin-bottom:5px"><span class="subj ${String(e.subject).toLowerCase()}">${esc(e.subject)}</span>${typeTag(e.type)}<span class="mono" style="font-size:10px;color:var(--muted)">${esc(fmtShort(e.date))}${e.source ? ' · ' + esc(e.source) : ''}</span></div>
                <div class="err-topic">${fmt(e.topic)}</div>
                <div class="err-fix">${fmt(e.fix)}</div>
              </div>
              <div class="row" style="gap:5px">
                <button class="btn xs ${e.resolved ? '' : 'primary'}" data-action="error-toggle" data-id="${esc(e.id)}" title="${e.resolved ? 'Reopen' : 'Mark fixed'}">${e.resolved ? 'Reopen' : ic('check', 'sm') + ' Fixed'}</button>
                <button class="btn xs ghost" data-action="error-delete" data-id="${esc(e.id)}" title="Delete" aria-label="Delete error">${ic('trash', 'sm')}</button>
              </div>
            </div>`).join('') : `<div class="empty">${ic('check')}<strong>${show === 'resolved' ? 'Nothing resolved yet' : 'No errors logged here'}</strong><p>${show === 'open' ? 'Log a mistake from today’s PYQ set or mock. The fix line is the whole point.' : 'Keep going — every closed error is a mark protected.'}</p></div>`}
          </div>
        </section>
      </div>

      <div class="note-box info" style="margin-top:16px"><b>The 48-hour re-solve rule:</b> two days after logging an error, open the original question and solve it from scratch without looking at your note. If you still miss it, the error stays open and you write a sharper fix. Only close it when you can explain the trap out loud in 20 seconds.</div>
    `;

    $$('#errSeg button').forEach(b => b.addEventListener('click', () => { F.err.show = b.dataset.show; renderRevision(); }));
    $$('[data-open-flash-due]').forEach(b => b.addEventListener('click', () => { if (N.openFlash) N.openFlash({ dueOnly: true, autoStart: true }); }));
    $('#errAdd')?.addEventListener('click', () => {
      const date = $('#errDate').value || TODAY, subject = $('#errSubject').value, type = $('#errType').value;
      const source = $('#errSource').value.trim(), topic = $('#errTopic').value.trim(), fix = $('#errFix').value.trim();
      if (!topic) { N.toast('Add the chapter or topic.', 'err'); return; }
      if (!fix) { N.toast('Write the fix in one line — that is the useful part.', 'err'); return; }
      if (date > TODAY) { N.toast('Error date cannot be in the future.', 'err'); return; }
      N.state.errors.push({ id: N.uid('err'), date, subject, type, source, topic, fix, resolved: false });
      N.save(); N.syncSmartNotifications(); N.refresh(); N.toast('Error logged. Re-solve it in 48 hours.');
    });
    $('#revPrint')?.addEventListener('click', () => window.print());
  }

  function topType(errors) {
    if (!errors.length) return '—';
    const m = {}; errors.forEach(e => m[e.type] = (m[e.type] || 0) + 1);
    return Object.keys(m).sort((a, b) => m[b] - m[a])[0];
  }
  function topTypeNote(errors) {
    if (!errors.length) return 'Log mistakes to see your pattern';
    const m = {}; errors.forEach(e => m[e.type] = (m[e.type] || 0) + 1);
    const k = topType(errors);
    return `${m[k]} of ${errors.length} logged errors`;
  }

  N.renderRevision = renderRevision;
})();

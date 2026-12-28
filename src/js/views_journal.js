/* Daily journal: 5-minute honest reflection */
(function () {
  'use strict';
  const N = window.NEET;
  const { $, $$, esc, ic, fmtDate, fmtShort, TODAY, parseDate } = N;

  const PROMPTS = [
    'Which chapter did you actually understand today — and how do you know?',
    'What did you avoid today? Name it without judging yourself, then plan the smallest first step.',
    'Which mistake from today will you re-solve tomorrow morning?',
    'Where did the hours leak — phone, fatigue, wandering mind, or unclear plan?',
    'What is one line you read in NCERT that you could not explain to a friend?',
    'If tomorrow had only three hours, what would you protect first?',
    'What went better than yesterday? Do more of that.',
  ];

  function entryOf(date) { return N.state.journal[date] || {}; }
  function hasEntry(e) { return !!(e && [e.wins, e.learned, e.struggle, e.tomorrow].some(v => v && String(v).trim())); }

  function renderJournal() {
    const sel = N.state.journal[selDateSafe()] ? selDateSafe() : selDateSafe();
    const date = selDateSafe();
    const entry = entryOf(date);
    const prompt = PROMPTS[Math.abs(N.daysBetween('2027-01-01', date)) % PROMPTS.length];
    const streak = N.journalStreak();
    const isToday = date === TODAY;
    const allDates = Object.keys(N.state.journal).filter(d => hasEntry(N.state.journal[d]) || N.state.journal[d].energy || N.state.journal[d].focus).sort().reverse();
    const last30 = allDates.filter(d => d >= N.addDays(TODAY, -29)).length;
    const avgEnergy = avgField(allDates, 'energy');
    const avgFocus = avgField(allDates, 'focus');
    let energy = Number(entry.energy) || 0, focus = Number(entry.focus) || 0;

    $('#view').innerHTML = `
      <div class="page-head">
        <div>
          <div class="eyebrow">Journal · private, on-device</div>
          <h1>Five minutes to close the day.</h1>
          <p class="lede">A 10-hour day can hide drift. Write four short lines: what worked, what you learned, what pulled you down, and the first thing tomorrow. Entries never leave this device.</p>
        </div>
        <button class="btn" id="journalToday" ${isToday ? 'disabled' : ''}>Back to today</button>
      </div>

      <div class="journal-grid">
        <section class="card">
          <div class="card-head">
            <div>
              <h3>${isToday ? 'Today’s entry' : 'Journal entry'}</h3>
              <p>${esc(fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}${entry.updatedAt ? ` · last saved ${N.timeAgo(entry.updatedAt)}` : ''}</p>
            </div>
            <div class="field" style="min-width:160px">
              <label for="journalDate">Entry date</label>
              <input type="date" id="journalDate" max="${TODAY}" value="${esc(date)}">
            </div>
          </div>
          <div class="card-body">
            <div class="note-box" style="margin-bottom:14px"><div class="eyebrow" style="margin-bottom:4px">Prompt of the day</div><div class="journal-prompt" style="margin-bottom:0">${esc(prompt)}</div></div>
            <div class="journal-form">
              <div class="journal-row">
                <div class="field"><label for="jWins">1 · What went well</label><textarea id="jWins" rows="3" placeholder="A chapter that clicked, a clean mock section, a distraction you resisted…">${esc(entry.wins || '')}</textarea></div>
                <div class="field"><label for="jLearned">2 · What I learned</label><textarea id="jLearned" rows="3" placeholder="Three facts, one formula, one trap you can recall tomorrow…">${esc(entry.learned || '')}</textarea></div>
                <div class="field"><label for="jStruggle">3 · What pulled me down</label><textarea id="jStruggle" rows="3" placeholder="A concept, a comparison, phone scrolling, poor sleep, comparison with others…">${esc(entry.struggle || '')}</textarea></div>
              </div>
              <div class="field"><label for="jTomorrow">4 · First three things tomorrow (in order)</label><textarea id="jTomorrow" rows="2" placeholder="1. Re-solve the 6 wrong questions from today’s PYQ set.&#10;2. …&#10;3. …">${esc(entry.tomorrow || '')}</textarea></div>
              <div class="journal-row">
                <div class="field">
                  <label>Energy today · ${energy ? energy + '/5' : 'not rated'}</label>
                  <div class="scale-row" id="energyScale">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-v="${n}" class="${energy === n ? 'active' : ''}">${n}</button>`).join('')}</div>
                </div>
                <div class="field">
                  <label>Focus / clarity · ${focus ? focus + '/5' : 'not rated'}</label>
                  <div class="scale-row" id="focusScale">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-v="${n}" class="${focus === n ? 'active' : ''}">${n}</button>`).join('')}</div>
                </div>
                <div class="field" style="align-content:end">
                  <label style="visibility:hidden">Save</label>
                  <button class="btn primary" id="journalSave" style="width:100%">${ic('check', 'sm')} Save ${isToday ? 'today’s' : 'this'} entry</button>
                </div>
              </div>
            </div>
          </div>
          <div class="card-foot">Aim for two minutes of writing, not ten. If you feel stuck, answer only prompt 3 — the honest obstacle is the most useful line.</div>
        </section>

        <aside class="stack">
          <section class="card card-pad">
            <div class="eyebrow" style="margin-bottom:9px">Writing rhythm</div>
            <div class="grid cols-3" style="gap:10px">
              <div><div class="kpi-label eyebrow">Streak</div><div class="serif" style="font-size:28px;line-height:1">${streak}<span class="muted" style="font-size:12px;font-family:var(--sans)"> d</span></div></div>
              <div><div class="eyebrow">Last 30 d</div><div class="serif" style="font-size:28px;line-height:1">${last30}<span class="muted" style="font-size:12px;font-family:var(--sans)"> entries</span></div></div>
              <div><div class="eyebrow">Avg energy</div><div class="serif" style="font-size:28px;line-height:1">${avgEnergy ? avgEnergy.toFixed(1) : '—'}<span class="muted" style="font-size:12px;font-family:var(--sans)"> /5</span></div></div>
            </div>
            <p class="muted" style="font-size:11.5px;margin-top:11px;line-height:1.5">Average focus ${avgFocus ? avgFocus.toFixed(1) : '—'} /5. If energy is low for three days in a row, fix sleep and food before adding hours.</p>
          </section>

          <section class="card">
            <div class="card-head"><div><h3>Past entries</h3><p>${allDates.length} saved · newest first</p></div></div>
            <div class="card-body" style="max-height:560px;overflow:auto">
              ${allDates.length ? allDates.map(d => {
                const e = N.state.journal[d];
                const bits = [['Wins', e.wins], ['Learned', e.learned], ['Struggle', e.struggle], ['Tomorrow', e.tomorrow]].filter(x => x[1] && x[1].trim());
                return `<article class="journal-entry">
                  <div class="je-head">
                    <span class="je-date">${esc(fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' }))}</span>
                    <span class="je-mood">${e.energy ? 'energy ' + e.energy + '/5' : ''}${e.energy && e.focus ? ' · ' : ''}${e.focus ? 'focus ' + e.focus + '/5' : ''}</span>
                  </div>
                  ${bits.map(b => `<div class="je-text"><b style="font-family:var(--mono);font-size:9.5px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted)">${b[0]}</b> ${esc(b[1].length > 260 ? b[1].slice(0, 260) + '…' : b[1])}</div>`).join('')}
                  <div class="row" style="margin-top:8px;gap:6px">
                    <button class="btn xs" data-action="journal-edit" data-date="${d}">Edit</button>
                    <button class="btn xs ghost" data-action="journal-delete" data-date="${d}" style="color:var(--coral)">Delete</button>
                  </div>
                </article>`;
              }).join('') : `<div class="empty">${ic('journal')}<strong>No entries yet</strong><p>Write tonight’s four lines. Tomorrow-you will thank you.</p></div>`}
            </div>
          </section>
        </aside>
      </div>`;

    const rerender = () => renderJournal();
    $('#journalDate')?.addEventListener('change', e => { if (e.target.value && e.target.value <= TODAY) { N.journalSelected = e.target.value; rerender(); } });
    $('#journalToday')?.addEventListener('click', () => { N.journalSelected = TODAY; rerender(); });
    $$('#energyScale button').forEach(b => b.addEventListener('click', () => { const v = Number(b.dataset.v); energy = energy === v ? 0 : v; $$('#energyScale button').forEach(x => x.classList.toggle('active', Number(x.dataset.v) === energy)); }));
    $$('#focusScale button').forEach(b => b.addEventListener('click', () => { const v = Number(b.dataset.v); focus = focus === v ? 0 : v; $$('#focusScale button').forEach(x => x.classList.toggle('active', Number(x.dataset.v) === focus)); }));
    $('#journalSave')?.addEventListener('click', () => {
      const entry = { wins: $('#jWins').value.trim(), learned: $('#jLearned').value.trim(), struggle: $('#jStruggle').value.trim(), tomorrow: $('#jTomorrow').value.trim(), energy, focus, updatedAt: new Date().toISOString() };
      const any = [entry.wins, entry.learned, entry.struggle, entry.tomorrow].some(Boolean);
      if (!any) { N.toast('Write at least one line before saving.', 'err'); return; }
      N.state.journal[date] = entry; N.journalSelected = date; N.save(); N.syncSmartNotifications(); N.toast(`Journal saved for ${fmtShort(date)}`); N.refresh();
    });
  }

  function selDateSafe() { return (N.journalSelected && N.journalSelected <= TODAY) ? N.journalSelected : TODAY; }
  function avgField(dates, key) {
    const vals = dates.map(d => Number(N.state.journal[d][key])).filter(v => v > 0);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  }

  N.renderJournal = renderJournal;
})();

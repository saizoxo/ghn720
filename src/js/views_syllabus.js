/* Syllabus command board + chapter detail modal */
(function () {
  'use strict';
  const N = window.NEET;
  const { CHAPTERS, byId, SUBJECTS, STATUS, $, $$, esc, pct, ic, fmtShort, TODAY, F } = N;

  const NCERT_BOOKS = [
    { code: 'kebo1', range: '0-19', subject: 'Biology', cls: '11', label: 'Class XI Biology' },
    { code: 'lebo1', range: '0-16', subject: 'Biology', cls: '12', label: 'Class XII Biology' },
    { code: 'kech1', range: '0-9', subject: 'Chemistry', cls: '11', label: 'Class XI Chemistry · Part 1' },
    { code: 'kech2', range: '0-8', subject: 'Chemistry', cls: '11', label: 'Class XI Chemistry · Part 2' },
    { code: 'lech1', range: '0-9', subject: 'Chemistry', cls: '12', label: 'Class XII Chemistry · Part 1' },
    { code: 'lech2', range: '0-8', subject: 'Chemistry', cls: '12', label: 'Class XII Chemistry · Part 2' },
    { code: 'keph1', range: '0-8', subject: 'Physics', cls: '11', label: 'Class XI Physics · Part 1' },
    { code: 'keph2', range: '0-7', subject: 'Physics', cls: '11', label: 'Class XI Physics · Part 2' },
    { code: 'leph1', range: '0-8', subject: 'Physics', cls: '12', label: 'Class XII Physics · Part 1' },
    { code: 'leph2', range: '0-7', subject: 'Physics', cls: '12', label: 'Class XII Physics · Part 2' },
  ];
  const ncertUrl = b => `https://ncert.nic.in/textbook.php?${b.code}=${b.range}`;
  function ncertLinks(subject, cls) {
    return NCERT_BOOKS.filter(b => b.subject === subject && b.cls === String(cls));
  }
  function heatCls(n) { return 'h' + Math.max(0, Math.min(5, Number(n) || 0)); }
  function prioLabel(p) { return p === 'S' ? 'S · highest yield' : p === 'A' ? 'A · solid yield' : 'B · niche / read once'; }
  function statusKey(st) { return st || 0; }
  function revCell(c, st) {
    if (!st.status && !st.rev.next) return '<span class="muted">—</span>';
    if (!st.rev.next) return '<span class="muted">Set at Learned</span>';
    if (st.rev.next <= TODAY) return `<span class="due-flag">Due ${fmtShort(st.rev.next)}</span>`;
    return `<span class="mono" style="font-size:12px;color:var(--muted)">${fmtShort(st.rev.next)}</span>`;
  }

  function subjectStats() {
    return SUBJECTS.map(sub => {
      const list = CHAPTERS.filter(c => c.subject === sub);
      const learned = list.filter(c => N.csPeek(c.id).status > 0).length;
      const mastered = list.filter(c => N.csPeek(c.id).status === 3).length;
      const marks = list.reduce((a, c) => a + c.marks, 0);
      const got = list.reduce((a, c) => a + c.marks * [0, .55, .82, 1][N.csPeek(c.id).status || 0], 0);
      return { sub, total: list.length, learned, mastered, weighted: pct(got, marks), marks };
    });
  }

  function renderSyllabus() {
    const f = F.syl;
    const q = f.q.trim().toLowerCase();
    const hy = N.state.profile.highYieldOnly !== false;
    const sBand = CHAPTERS.filter(c => c.priority === 'S').length;
    let list = CHAPTERS.filter(c => {
      if (f.subject !== 'All' && c.subject !== f.subject) return false;
      if (hy && c.priority !== 'S') return false;
      if (!hy && f.prio !== 'All' && c.priority !== f.prio) return false;
      const st = N.csPeek(c.id);
      if (f.status === 'due') { if (!(st.status > 0 && st.rev.next && st.rev.next <= TODAY)) return false; }
      else if (f.status === 'not') { if (st.status !== 0) return false; }
      else if (f.status !== 'All') { if (st.status !== Number(f.status)) return false; }
      if (q) {
        const hay = [c.title, c.area, c.stream, c.tags, c.focus, c.trap, c.subject].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    list = list.slice().sort((a, b) => {
      if (f.sort === 'name') return a.title.localeCompare(b.title);
      if (f.sort === 'prio') return 'SAB'.indexOf(a.priority) - 'SAB'.indexOf(b.priority) || b.avg - a.avg;
      if (f.sort === 'due') {
        const an = N.csPeek(a.id).rev.next || '9999', bn = N.csPeek(b.id).rev.next || '9999';
        return an.localeCompare(bn) || b.avg - a.avg;
      }
      if (f.sort === 'weak') return N.csPeek(a.id).conf - N.csPeek(b.id).conf || b.avg - a.avg;
      return N.sortChapters(a, b);
    });

    const stats = subjectStats();
    const mastered = CHAPTERS.filter(c => N.csPeek(c.id).status === 3).length;
    const started = CHAPTERS.filter(c => N.csPeek(c.id).status > 0).length;

    $('#view').innerHTML = `
      <div class="page-head">
        <div>
          <div class="eyebrow">Syllabus tracker · 81 chapters · NMC 2026 syllabus</div>
          <h1>Every chapter, its weight, your status.</h1>
          <p class="lede">Chapters are ranked S / A / B from five-year average questions. Tick PYQ years when you have genuinely solved that chapter’s questions; set status when you have learned or revised it. The revision ladder starts automatically at “Learned”.<br>${hy ? `<b>High-yield mode is ON:</b> showing only the ${sBand} S-band chapters — each appeared in every 2022–2026 paper (≈3.3 Q/paper). Switch it off to see all ${CHAPTERS.length}.` : `<b>High-yield mode is OFF:</b> showing all ${CHAPTERS.length} chapters. The ${sBand} S-band chapters are the repeatedly tested core.`}</p>
        </div>
        <div class="row wrap">
          <button class="btn" id="sylPrint">${ic('print')} Print</button>
          <button class="btn" id="sylResetFilters">${ic('reset')} Reset filters</button>
        </div>
      </div>

      <div class="grid cols-4" style="margin-bottom:16px">
        ${stats.map(s => `<div class="card kpi">
          <div class="k-label"><span>${esc(s.sub)}</span><span>${s.learned}/${s.total} started</span></div>
          <div class="k-value">${s.weighted.toFixed(0)}<small>% weighted</small></div>
          <div class="meter ${s.sub === 'Physics' ? '' : s.sub === 'Chemistry' ? 'coral' : 'gold'}"><i style="width:${s.weighted}%"></i></div>
          <div class="k-note">${s.mastered} mastered · ~${s.marks} marks/paper</div>
        </div>`).join('')}
        <div class="card kpi">
          <div class="k-label"><span>All subjects</span><span>${mastered} mastered</span></div>
          <div class="k-value">${started}<small> / 81 started</small></div>
          <div class="meter"><i style="width:${pct(started, 81)}%"></i></div>
          <div class="k-note">Weighted mastery ${N.weightedMastery().toFixed(0)}% · revision due ${N.revisionDue().length}</div>
        </div>
      </div>

      <div class="filter-bar">
        <div class="search-wrap">${ic('search')}<input id="sylSearch" type="search" placeholder="Search chapters, topics, traps…  (press /)" value="${esc(f.q)}" aria-label="Search chapters"></div>
        <label class="switch-label" for="sylHy" title="S-band chapters appeared in every 2022–2026 paper; off shows all 81 chapters">
          <input class="switch" id="sylHy" type="checkbox" role="switch" ${hy ? 'checked' : ''}>
          <span><b>High-yield only</b><span class="switch-sub">S band · ${hy ? sBand + ' of ' + CHAPTERS.length : CHAPTERS.length + ' shown'}</span></span>
        </label>
        <select id="sylSubject" aria-label="Filter by subject">
          <option value="All"${f.subject === 'All' ? ' selected' : ''}>All subjects</option>
          ${SUBJECTS.map(s => `<option value="${s}"${f.subject === s ? ' selected' : ''}>${s}</option>`).join('')}
        </select>
        ${hy ? '' : `<select id="sylPrio" aria-label="Filter by priority">
          <option value="All"${f.prio === 'All' ? ' selected' : ''}>All priorities</option>
          <option value="S"${f.prio === 'S' ? ' selected' : ''}>S · highest yield</option>
          <option value="A"${f.prio === 'A' ? ' selected' : ''}>A · solid yield</option>
          <option value="B"${f.prio === 'B' ? ' selected' : ''}>B · niche</option>
        </select>`}
        <select id="sylStatus" aria-label="Filter by status">
          <option value="All"${f.status === 'All' ? ' selected' : ''}>All statuses</option>
          <option value="not"${f.status === 'not' ? ' selected' : ''}>Not started</option>
          <option value="1"${f.status === '1' ? ' selected' : ''}>Learned</option>
          <option value="2"${f.status === '2' ? ' selected' : ''}>Revised</option>
          <option value="3"${f.status === '3' ? ' selected' : ''}>Mastered</option>
          <option value="due"${f.status === 'due' ? ' selected' : ''}>Revision due</option>
        </select>
        <select id="sylSort" aria-label="Sort chapters">
          <option value="avg"${f.sort === 'avg' ? ' selected' : ''}>Sort: subject + weight</option>
          <option value="prio"${f.sort === 'prio' ? ' selected' : ''}>Sort: priority</option>
          <option value="weak"${f.sort === 'weak' ? ' selected' : ''}>Sort: weakest confidence first</option>
          <option value="due"${f.sort === 'due' ? ' selected' : ''}>Sort: revision date</option>
          <option value="name"${f.sort === 'name' ? ' selected' : ''}>Sort: A–Z</option>
        </select>
        <span class="muted" style="font-size:12px;margin-left:auto"><b class="mono" style="color:var(--ink)">${list.length}</b> of ${CHAPTERS.length} chapters</span>
      </div>

      <div class="table-scroll">
        <table class="data">
          <thead><tr>
            <th style="width:290px">Chapter</th>
            <th class="center">2022</th><th class="center">2023</th><th class="center">2024</th><th class="center">2025</th><th class="center">2026*</th>
            <th class="right">Avg Q</th>
            <th style="width:130px">Status</th>
            <th>Next revision</th>
            <th></th>
          </tr></thead>
          <tbody>
            ${list.length ? list.map(c => {
              const st = N.csPeek(c.id);
              return `<tr class="clickable js-ch-row" data-id="${c.id}">
                <td><div class="row" style="align-items:flex-start;gap:9px">
                  <span class="prio ${c.priority}" title="${prioLabel(c.priority)}">${c.priority}</span>
                  <div><div class="ch-title">${esc(c.title)}</div>
                    <div class="ch-meta"><span>${esc(c.subject)}${c.subject === 'Biology' && c.stream ? ' · ' + esc(c.stream) : ''} · Class ${esc(c.cls)}</span><span class="tag">${esc(c.area)}</span></div>
                  </div></div></td>
                ${['2022', '2023', '2024', '2025', '2026'].map(y => `<td class="center"><button class="heat ${heatCls(c.counts[y])} ${st.years[y] ? 'checked' : ''}" data-action="toggle-year" data-id="${c.id}" data-year="${y}" title="${y}: ${c.counts[y]} question(s). Click to mark ${st.years[y] ? 'not solved' : 'solved'}.">${c.counts[y]}</button></td>`).join('')}
                <td class="right num" style="font-weight:700">${c.avg.toFixed(1)}</td>
                <td><select class="status-select js-status" data-id="${c.id}" aria-label="Status for ${esc(c.title)}">
                  ${STATUS.map((s, i) => `<option value="${i}"${st.status === i ? ' selected' : ''}>${s}</option>`).join('')}
                </select></td>
                <td>${revCell(c, st)}</td>
                <td class="right"><button class="btn xs" data-action="open-chapter" data-id="${c.id}">Open</button></td>
              </tr>`;
            }).join('') : `<tr><td colspan="10"><div class="empty">${ic('book')}<strong>No chapters match</strong><p>${hy ? 'No S-band chapters match. Switch off High-yield only to search all 81.' : 'Clear the search or reset the filters.'}</p></div></td></tr>`}
          </tbody>
        </table>
      </div>
      <p class="muted" style="font-size:12px;margin-top:9px;line-height:1.5">*2026 counts use the 21 June 2026 re-examination. Counts are third-party estimates compiled from one paper per year (Vishnu Smart Info) and cross-checked with PW, ALLEN, Selfstudys and Unacademy — NTA publishes no official chapter-wise weightage. Raw counts do not always sum to the exact paper total; plan with the Avg Q and pool numbers, and treat year cells as a heatmap (±1 question).</p>
    `;

    const view = $('#view');
    const search = $('#sylSearch');
    search?.addEventListener('input', () => { F.syl.q = search.value; renderSyllabus(); const s2 = $('#sylSearch'); if (s2) { s2.focus(); s2.setSelectionRange(s2.value.length, s2.value.length); } });
    $('#sylHy')?.addEventListener('change', e => {
      N.state.profile.highYieldOnly = e.target.checked;
      if (e.target.checked) F.syl.prio = 'All';
      N.save(); renderSyllabus();
      N.toast(e.target.checked ? 'High-yield only: S-band chapters' : 'Showing all 81 chapters');
    });
    $('#sylSubject')?.addEventListener('change', e => { F.syl.subject = e.target.value; renderSyllabus(); });
    $('#sylPrio')?.addEventListener('change', e => { F.syl.prio = e.target.value; renderSyllabus(); });
    $('#sylStatus')?.addEventListener('change', e => { F.syl.status = e.target.value; renderSyllabus(); });
    $('#sylSort')?.addEventListener('change', e => { F.syl.sort = e.target.value; renderSyllabus(); });
    $('#sylResetFilters')?.addEventListener('click', () => { F.syl = { q: '', subject: 'All', status: 'All', prio: 'All', sort: 'avg' }; renderSyllabus(); });
    $('#sylPrint')?.addEventListener('click', () => window.print());
    $$('.js-status', view).forEach(sel => sel.addEventListener('click', e => e.stopPropagation()));
    $$('.js-status', view).forEach(sel => sel.addEventListener('change', () => {
      const id = sel.dataset.id, c = N.cs(id); c.status = Number(sel.value);
      if (c.status > 0 && !c.rev.next) { c.rev.stage = 1; c.rev.last = TODAY; c.rev.next = N.addDays(TODAY, 1); }
      if (c.status === 0) { c.rev.stage = 0; c.rev.next = null; }
      N.save(); N.refresh(false);
    }));
    $$('.js-ch-row', view).forEach(row => row.addEventListener('click', e => {
      if (e.target.closest('button, select, input, a, label')) return;
      openChapter(row.dataset.id);
    }));
  }

  function openChapter(id) {
    const c = byId.get(id); if (!c) return;
    const st = N.cs(id);
    const years = ['2022', '2023', '2024', '2025', '2026'];
    const total5 = years.reduce((a, y) => a + (Number(c.counts[y]) || 0), 0);
    const links = ncertLinks(c.subject, c.cls);
    const revTxt = st.rev.next ? (st.rev.next <= TODAY ? `Due now (${fmtShort(st.rev.next)})` : `Next check ${N.fmtDate(st.rev.next)}`) : 'Not scheduled — set status to Learned to start the ladder.';
    N.openModal(`
      <div class="modal-head">
        <div>
          <div class="eyebrow">${esc(c.subject)}${c.subject === 'Biology' && c.stream ? ' · ' + esc(c.stream) : ''} · Class ${esc(c.cls)} · ${esc(c.area)}</div>
          <h2>${esc(c.title)}</h2>
          <div class="detail-meta">
            <span class="prio ${c.priority}">${c.priority}</span>
            <span class="tag">${prioLabel(c.priority)}</span>
            <span class="tag">${esc(c.tags || '')}</span>
            ${c.rising ? '<span class="trend rising">Rising trend</span>' : ''}${c.volatile ? '<span class="trend volatile">Volatile counts</span>' : ''}
          </div>
        </div>
        <button class="close-x" data-close="1" aria-label="Close">${ic('close')}</button>
      </div>
      <div class="modal-body">
        <div class="grid cols-4" style="gap:10px">
          <div class="note-box"><div class="eyebrow">5-year average</div><div class="serif" style="font-size:24px;margin-top:3px">${c.avg.toFixed(1)} <span class="muted" style="font-size:12px;font-family:var(--sans)">Q/paper</span></div></div>
          <div class="note-box"><div class="eyebrow">Estimated pool</div><div class="serif" style="font-size:24px;margin-top:3px">${c.pool} <span class="muted" style="font-size:12px;font-family:var(--sans)">Qs / 5 yr</span></div></div>
          <div class="note-box"><div class="eyebrow">Raw count sum</div><div class="serif" style="font-size:24px;margin-top:3px">${total5} <span class="muted" style="font-size:12px;font-family:var(--sans)">≈ ${c.marks} marks</span></div></div>
          <div class="note-box"><div class="eyebrow">Your confidence</div><div class="serif" style="font-size:24px;margin-top:3px">${st.conf || 0}<span class="muted" style="font-size:12px;font-family:var(--sans)"> / 5</span></div></div>
        </div>

        <div class="detail-section focus"><h4>What is tested</h4><p>${esc(c.focus)}</p></div>
        <div class="detail-section trap"><h4>Traps & exam craft</h4><p>${esc(c.trap)}</p></div>

        <div class="detail-section">
          <h4>Your status</h4>
          <div class="row wrap" style="justify-content:space-between">
            <div class="status-btns" id="chStatusBtns">
              ${STATUS.map((s, i) => `<button class="${st.status === i ? 'active' : ''}" data-status="${i}">${s}</button>`).join('')}
            </div>
            <div class="row" style="gap:8px">
              <span class="muted" style="font-size:12px">Confidence</span>
              <span class="conf-stars" id="chConf">
                ${[1, 2, 3, 4, 5].map(i => `<button class="${i <= st.conf ? 'on' : ''}" data-conf="${i}" aria-label="Confidence ${i} of 5">${ic('star', 'sm')}</button>`).join('')}
              </span>
            </div>
          </div>
          <div class="note-box" style="margin-top:11px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <span><b>Revision:</b> ${esc(revTxt)} <span class="muted">· stage ${st.rev.stage || 0}/5</span></span>
            <button class="btn sm primary" id="chRevise" ${st.status > 0 || st.rev.next ? '' : 'disabled'}>${ic('check', 'sm')} Mark revised today</button>
          </div>
          ${st.status === 0 ? '<p class="muted" style="font-size:12px;margin-top:6px">Tip: tick any PYQ year below or choose “Learned” to start the revision ladder.</p>' : ''}
        </div>

        <div class="detail-section">
          <h4>PYQ years solved (2022–2026)</h4>
          <div class="year-checks">
            ${years.map(y => `<label class="year-check"><input type="checkbox" class="js-yr" data-year="${y}" ${st.years[y] ? 'checked' : ''}><span><b class="mono">${y}</b> · ${c.counts[y]} Q${c.counts[y] === 1 ? '' : 's'}</span></label>`).join('')}
          </div>
          <p class="muted" style="font-size:12px;margin-top:8px">Only tick a year if you have actually solved that year’s questions for this chapter. Older papers (2016–2021) are still useful, but filter out topics removed from the current NMC syllabus.</p>
        </div>

        <div class="detail-section">
          <h4>NCERT reading</h4>
          <div class="row wrap" style="gap:12px">
            <label class="year-check"><input type="checkbox" id="chNcertRead" ${st.ncert.read ? 'checked' : ''}><span>Read once, pencil in hand</span></label>
            <label class="year-check"><input type="checkbox" id="chNcertBack" ${st.ncert.back ? 'checked' : ''}><span>Back exercises / diagrams / examples done</span></label>
          </div>
          <div class="row wrap" style="margin-top:9px;gap:6px">
            ${links.map(b => `<a class="btn xs" href="${ncertUrl(b)}" target="_blank" rel="noopener">${ic('external', 'sm')} NCERT ${esc(b.label)}</a>`).join('')}
            <span class="muted" style="font-size:12px;align-self:center">Official NCERT pages (need internet).</span>
          </div>
        </div>

        <div class="detail-section">
          <h4>Your notes & mistakes for this chapter</h4>
          <textarea id="chNotes" rows="3" placeholder="Write the one idea you keep forgetting, the trap you fell for, a mnemonic, or a formula you must recall in 5 seconds…">${esc(st.notes || '')}</textarea>
          <div class="row" style="margin-top:8px;justify-content:space-between"><span class="muted" style="font-size:12px" id="chNoteState">Saved automatically when you click outside the box.</span><button class="btn sm primary" id="chNoteSave">Save note</button></div>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn" data-close="1">Close</button>
        <button class="btn primary" id="chCloseNext">Save & close</button>
      </div>`, 'wide');

    const root = $('#modalRoot');
    const rerenderAfter = () => { N.save(); N.syncSmartNotifications(); N.refresh(); openChapter(id); };
    $$('#chStatusBtns button', root).forEach(b => b.addEventListener('click', () => {
      const v = Number(b.dataset.status), ch = N.cs(id); ch.status = v;
      if (v > 0 && !ch.rev.next) { ch.rev.stage = 1; ch.rev.last = TODAY; ch.rev.next = N.addDays(TODAY, 1); }
      if (v === 0) { ch.rev.stage = 0; ch.rev.next = null; }
      rerenderAfter(); N.toast(`Status: ${STATUS[v]}`);
    }));
    $$('#chConf button', root).forEach(b => b.addEventListener('click', () => {
      const v = Number(b.dataset.conf), ch = N.cs(id); ch.conf = ch.conf === v ? 0 : v;
      rerenderAfter();
    }));
    const revBtn = $('#chRevise', root); if (revBtn) revBtn.addEventListener('click', () => {
      const next = N.markRevised(id); rerenderAfter(); N.toast(`Revised · next check ${fmtShort(next)}`);
    });
    $$('.js-yr', root).forEach(cb => cb.addEventListener('change', () => {
      const ch = N.cs(id), y = cb.dataset.year; ch.years[y] = cb.checked;
      if (cb.checked && ch.status === 0) { ch.status = 1; if (!ch.rev.next) { ch.rev.stage = 1; ch.rev.last = TODAY; ch.rev.next = N.addDays(TODAY, 1); } }
      rerenderAfter();
    }));
    const nr = $('#chNcertRead', root); if (nr) nr.addEventListener('change', () => { N.cs(id).ncert.read = nr.checked; N.save(); N.refresh(); });
    const nb = $('#chNcertBack', root); if (nb) nb.addEventListener('change', () => { N.cs(id).ncert.back = nb.checked; N.save(); N.refresh(); });
    const notes = $('#chNotes', root);
    const saveNote = silent => { const ch = N.cs(id); ch.notes = notes.value; N.save(); const el = $('#chNoteState'); if (el) el.textContent = 'Note saved.'; if (!silent) { N.toast('Note saved'); N.refresh(); } };
    notes.addEventListener('change', () => saveNote(true));
    $('#chNoteSave', root).addEventListener('click', () => { saveNote(false); });
    $('#chCloseNext', root).addEventListener('click', () => { saveNote(true); N.closeModal(); N.refresh(); });
  }

  N.renderSyllabus = renderSyllabus;
  N.openChapter = openChapter;
  N.NCERT_BOOKS = NCERT_BOOKS;
  N.ncertUrl = ncertUrl;
  N.ncertLinks = ncertLinks;
  N.heatCls = heatCls;
})();

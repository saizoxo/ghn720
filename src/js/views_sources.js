/* Research, NCERT shelf, official downloads, online NTA check and backups */
(function () {
  'use strict';
  const N = window.NEET;
  const { DATA, $, $$, esc, ic, fmtDate, fmtShort, TODAY } = N;

  const OFFICIAL_PAPERS = [
    { year: 2026, label: 'NEET (UG) 2026 re-exam · Set 80', url: 'https://www.nta.gov.in/uploads/Paper_20260623155537_6ab3a8804c.pdf' },
    { year: 2026, label: 'NEET (UG) 2026 re-exam · Set 70', url: 'https://www.nta.gov.in/uploads/Paper_20260623155453_cdd32bb64f.pdf' },
    { year: 2026, label: 'NEET (UG) 2026 re-exam · Set 60', url: 'https://www.nta.gov.in/uploads/Paper_20260623155400_eb1669a606.pdf' },
    { year: 2026, label: 'NEET (UG) 2026 re-exam · Set 50', url: 'https://www.nta.gov.in/uploads/Paper_20260623154909_38180b55f2.pdf' },
    { year: 2025, label: 'NEET (UG) 2025 · English 45', url: 'https://www.nta.gov.in/uploads/Paper_20251004204701_227d5d1f_17e2403270.pdf' },
    { year: 2025, label: 'NEET (UG) 2025 · English 46', url: 'https://www.nta.gov.in/uploads/Paper_20251004204701_62e8e606_8c024f3d32.pdf' },
    { year: 2025, label: 'NEET (UG) 2025 · English 47', url: 'https://www.nta.gov.in/uploads/Paper_20251004204701_d35f908c_f2929252f4.pdf' },
    { year: 2025, label: 'NEET (UG) 2025 · English 48', url: 'https://www.nta.gov.in/uploads/Paper_20251004204701_b008f0fd_2eb1312261.pdf' },
  ];
  const NTA_EXAM_API = 'https://www.nta.gov.in/cms/api/exams/neet';
  const NTA_PAPERS_API = 'https://www.nta.gov.in/cms/api/past-papers?locale=en&populate%5B0%5D=document&pagination%5Bpage%5D=1&pagination%5BpageSize%5D=100&exam=neet';

  function onlineSnapshot() {
    const o = N.state.online;
    return `<div class="update-box">
      <div class="update-status">
        <div class="us-main"><span class="dot" style="background:${o.lastCheck ? 'var(--green)' : 'var(--muted)'}"></span><span>${o.lastCheck ? `Last checked <b>${esc(fmtDate(o.lastCheck, { day: 'numeric', month: 'short', year: 'numeric' }))}</b> · ${esc(o.error ? 'failed' : 'success')}` : 'Never checked from this device'}</span></div>
        <button class="btn sm primary" id="ntaCheck">${ic('globe', 'sm')} Check NTA now</button>
      </div>
      ${o.error ? `<div class="note-box warn"><b>Last check could not complete:</b> ${esc(o.error)}. You may be offline, or NTA’s site blocked the request. Everything in this app still works; use the official links below when you have a connection.</div>` : ''}
      ${o.lastCheck && !o.error ? `<div class="note-box ${o.changed ? 'info' : ''}">
        <div style="font-weight:650;margin-bottom:3px">${esc(o.title || 'NEET (UG)')} · status: ${esc(o.status || '—')}</div>
        <div>${esc(o.summary || 'No status text returned.')}</div>
        ${o.examDate ? `<div style="margin-top:5px">NTA API lists exam date: <b>${esc(fmtDate(o.examDate))}</b>${o.examDate !== N.state.profile.targetDate ? ` — your app targets <b>${esc(fmtDate(N.state.profile.targetDate))}</b>. <button class="btn xs" id="useNtaDate" style="margin-left:4px">Use NTA date</button>` : ' (matches your app target)'}</div>` : ''}
        ${o.changed ? '<div style="margin-top:5px"><b>Something changed since your last check.</b> Read it on the official page before changing your plan.</div>' : ''}
      </div>` : ''}
      <p class="muted" style="font-size:12px;line-height:1.5;margin:0">This is the only part of the app that uses the internet, and only when you press the button. The app is offline-first: no account, no tracking, no server, no CDN. If the check fails, nothing is lost. NTA publishes the 2027 bulletin in February 2027; treat the 2 May 2027 date as NTA’s indicative calendar until then. The live check works in the Android app; plain browsers block cross-site reads of nta.gov.in, so on the web use the official links below.</p>
    </div>`;
  }

  async function checkNta() {
    if (navigator.onLine === false) { N.toast('You are offline. Reconnect to check NTA.', 'err'); return; }
    const btn = $('#ntaCheck'); if (btn) { btn.disabled = true; btn.innerHTML = 'Checking…'; }
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 14000);
    const o = N.state.online;
    const prevFp = o.examFingerprint || null;
    const prevCheck = o.lastCheck;
    try {
      const [exRes, ppRes] = await Promise.allSettled([
        fetch(NTA_EXAM_API, { signal: ctrl.signal, cache: 'no-store', headers: { Accept: 'application/json' } }),
        fetch(NTA_PAPERS_API, { signal: ctrl.signal, cache: 'no-store', headers: { Accept: 'application/json' } })
      ]);
      clearTimeout(timer);
      let exam = null, papers = null, errs = [];
      if (exRes.status === 'fulfilled' && exRes.value.ok) { try { const j = await exRes.value.json(); exam = j.data || j; } catch (e) { errs.push('exam page JSON'); } } else { errs.push('exam page request'); }
      if (ppRes.status === 'fulfilled' && ppRes.value.ok) { try { const j = await ppRes.value.json(); papers = Array.isArray(j.data) ? j.data : []; } catch (e) { errs.push('past-papers JSON'); } } else { errs.push('past-papers request'); }
      if (!exam && !papers) throw new Error('NTA did not return readable data');
      const stamp = new Date().toISOString();
      o.lastCheck = stamp;
      if (exam) {
        const statusTxt = (exam.statusText && (exam.statusText.en || exam.statusText)) || '';
        const exDate = typeof exam.examDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(exam.examDate) ? exam.examDate.slice(0, 10) : null;
        const fp = JSON.stringify([exam.title && (exam.title.en || exam.title), exam.status, statusTxt, exDate]);
        o.title = (exam.title && (exam.title.en || exam.title)) || 'NEET (UG)';
        o.status = exam.status || '';
        o.statusText = statusTxt;
        o.summary = statusTxt || (exam.lede && (exam.lede.en || exam.lede)) || 'Status retrieved.';
        o.examDate = exDate;
        o.changed = !!(prevCheck && prevFp && fp !== prevFp);
        o.examFingerprint = fp;
        if (prevFp && fp !== prevFp) N.pushNotif('nta-' + stamp, 'system', 'NTA NEET page changed', `${o.title}: ${o.summary}`, 'sources');
      }
      if (papers) {
        const mapped = papers.filter(p => p && p.document && p.document.url).map(p => ({
          year: p.year || 0,
          title: p.title || p.document.name || 'NEET paper',
          url: /^https?:/.test(p.document.url) ? p.document.url : 'https://www.nta.gov.in' + p.document.url,
          type: p.paperType || ''
        }));
        if (mapped.length) o.papers = mapped.slice(0, 120);
      }
      o.error = errs.length ? ('Partial check: ' + errs.join(', ') + ' unavailable') : '';
      N.save(); N.syncSmartNotifications(); N.toast(o.error ? 'NTA check partly succeeded' : 'NTA check complete');
      if (N.currentTab() === 'sources') N.refresh(false);
    } catch (e) {
      clearTimeout(timer);
      o.lastCheck = o.lastCheck || new Date().toISOString();
      const crossSite = (typeof location !== 'undefined') && /^https?:$/.test(location.protocol) && !/(^|\.)nta\.gov\.in$/.test(location.hostname);
      o.error = e && e.name === 'AbortError' ? 'request timed out after 14 seconds'
        : crossSite && e && e.name === 'TypeError' ? 'the browser blocks this web page from reading nta.gov.in directly (cross-site request). Open the official NTA page below, or use the Android app where this check runs outside the browser sandbox'
        : (e && e.message ? e.message : 'network error');
      N.save(); N.toast('Could not reach NTA. Offline features unaffected.', 'err');
      if (N.currentTab() === 'sources') N.refresh(false);
    }
  }

  function renderSources() {
    const o = N.state.online;
    const dynamic = (o.papers || []).filter(p => p.year >= 2025 && /english|english\s*\d+/i.test(p.title)).slice(0, 10);
    const src = DATA.sources;

    $('#view').innerHTML = `
      <div class="page-head">
        <div>
          <div class="eyebrow">Research · sources, method, caveats & updates</div>
          <h1>Trust the evidence. Label the estimates.</h1>
          <p class="lede">This app separates official NTA/NMC facts from third-party chapter-weightage estimates, shows how each number was built, and flags what is uncertain. The library and all study tools work offline; this page’s live check and download links need internet.</p>
        </div>
        <button class="btn" id="srcPrint">${ic('print')} Print</button>
      </div>

      <div class="grid cols-2" style="align-items:start;margin-bottom:18px">
        <section class="card">
          <div class="card-head"><div><h3>NTA update check</h3><p>Reads NTA’s public NEET page data and caches the result locally</p></div><span class="tag grade-A">Official source</span></div>
          <div class="card-body" id="ntaBox">${onlineSnapshot()}</div>
        </section>

        <section class="card">
          <div class="card-head"><div><h3>Official downloads</h3><p>Question papers and syllabus notices from NTA — open when online</p></div><span class="tag grade-A">Primary</span></div>
          <div class="card-body">
            <div class="eyebrow" style="margin-bottom:6px">Syllabus & notices</div>
            <div class="dl-item"><div><div class="dl-name">NEET (UG) 2026 syllabus · NMC notice, 22 Dec 2025</div><div class="dl-meta">PDF · the latest published syllabus, used for 2027 planning</div></div><a class="btn xs" href="https://nta.ac.in/Download/Notice/Notice_20260108180635.pdf" target="_blank" rel="noopener">${ic('external', 'sm')} Open</a></div>
            <div class="dl-item"><div><div class="dl-name">NEET (UG) 2025 syllabus · NMC notice, 30 Dec 2024</div><div class="dl-meta">PDF · checked against 2026: content effectively identical</div></div><a class="btn xs" href="https://nta.ac.in/Download/Notice/Notice_20241230193629.pdf" target="_blank" rel="noopener">${ic('external', 'sm')} Open</a></div>
            <div class="dl-item"><div><div class="dl-name">NTA NEET (UG) 2027 exam page</div><div class="dl-meta">Indicative calendar, bulletin and application links</div></div><a class="btn xs" href="https://www.nta.gov.in/exams/neet/" target="_blank" rel="noopener">${ic('external', 'sm')} Open</a></div>
            <div class="eyebrow" style="margin:14px 0 6px">Question papers · official scans</div>
            ${(dynamic.length ? dynamic : OFFICIAL_PAPERS).map(p => `<div class="dl-item"><div><div class="dl-name">${esc(p.label || p.title)}</div><div class="dl-meta">${esc(String(p.year))} · NTA PDF${p.type && p.type !== 'question_paper' ? ' · ' + esc(p.type) : ''}</div></div><a class="btn xs" href="${esc(p.url)}" target="_blank" rel="noopener">${ic('download', 'sm')} PDF</a></div>`).join('')}
            <p class="muted" style="font-size:12px;margin-top:10px;line-height:1.5">${dynamic.length ? 'List refreshed from NTA’s public papers API on your last check.' : 'Curated from NTA’s public papers repository. Press “Check NTA now” to fetch the live list.'} The 2025–2026 official scans are image-only PDFs; the app’s PYQ Lab tracks chapters and years so you can work through them alongside a printed/coaching question bank.</p>
          </div>
        </section>
      </div>

      <section class="card" style="margin-bottom:18px">
        <div class="card-head"><div><h3>NCERT shelf</h3><p>All ten NCERT books for Class XI–XII Physics, Chemistry and Biology are built into the Library tab as offline readers. Official pages below open on ncert.nic.in when online.</p></div><button class="btn sm primary" data-goto="library">Open Library</button></div>
        <div class="card-body">
          <div class="table-scroll" style="border:0"><table class="data" style="min-width:620px">
            <thead><tr><th>Subject</th><th>Book</th><th>Code</th><th class="right">Official NCERT page</th></tr></thead>
            <tbody>${(N.NCERT_BOOKS || []).map(b => `<tr><td><span class="subj ${b.subject.toLowerCase()}">${esc(b.subject)}</span></td><td style="font-weight:600">${esc(b.label)}</td><td class="mono" style="font-size:12px;color:var(--muted)">${esc(b.code)}</td><td class="right"><a class="btn xs" href="${esc(N.ncertUrl(b))}" target="_blank" rel="noopener">${ic('external', 'sm')} ncert.nic.in</a></td></tr>`).join('')}</tbody>
          </table></div>
          <div class="note-box info" style="margin-top:12px"><b>How to read NCERT for NEET:</b> Biology — every line, every diagram label, every box and every table; the exam is largely a close reading of it. Chemistry — physical chemistry concepts and numericals, inorganic chemistry facts and exceptions, organic chemistry reasoning (NCERT is necessary but not sufficient for reactions). Physics — derivations, solved examples, and back exercises; most NEET numericals are one-step versions of these. In the built-in reader, select any sentence to highlight it or turn it into a flashcard.</div>
        </div>
      </section>

      <div class="grid cols-2" style="align-items:start;margin-bottom:18px">
        <section class="card">
          <div class="card-head"><div><h3>Sources & evidence grades</h3><p>Grade A = official NTA/NMC; Grade B = third-party coaching analysis (useful, not authoritative)</p></div></div>
          <div class="card-body">
            ${src.map(s => `<div class="src-item">
              <div class="src-grade ${esc(s.grade)}">${esc(s.grade)}</div>
              <div>
                <div class="src-title"><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a> <span class="tag" style="margin-left:4px">${esc(s.type)}</span></div>
                <div class="src-note">${esc(s.note)}</div>
                <div class="src-note" style="margin-top:2px"><b>Used for:</b> ${esc(s.use)}</div>
              </div>
              <div class="src-action"><a class="btn xs" href="${esc(s.url)}" target="_blank" rel="noopener">${ic('external', 'sm')} Open</a></div>
            </div>`).join('')}
          </div>
        </section>

        <div class="stack">
          <section class="card">
            <div class="card-head"><div><h3>Methodology · how the numbers were built</h3><p>Reproducible logic, not a black box</p></div></div>
            <div class="card-body">
              <div class="method-steps">
                <div class="method-step"><div><b>Fix the exam window</b><p>2016–2026 is the continuous NEET era (no NEET in 2015). Exact chapter counts cover 2022–2026 (five papers); 2016–2021 are covered as pattern eras and through official/standard PYQ books, not invented chapter counts.</p></div></div>
                <div class="method-step"><div><b>Locate official facts first</b><p>NTA’s NEET 2027 page supplies the indicative exam date, pattern and bulletin month. NMC’s 2026 syllabus notice (22 Dec 2025) supplies the chapter universe; the 2025 notice was compared and is effectively identical in content.</p></div></div>
                <div class="method-step"><div><b>Collect third-party counts, one paper per year</b><p>Chapter-wise 2022–2026 question counts come from Vishnu Smart Info (2026 = 21 June re-exam). PW, ALLEN, Selfstudys and Unacademy are used to cross-check which chapters are high-yield, because coaching tables differ on individual chapters.</p></div></div>
                <div class="method-step"><div><b>Normalise to the current 45 / 45 / 90 pattern</b><p>Each chapter’s share is averaged over the five papers and converted to the current paper size (45 Physics + 45 Chemistry + 90 Biology), giving Avg Q/paper and a 5-year pool = round(avg × 5). Priority bands: S = highest-yield, A = solid, B = niche / read-once.</p></div></div>
                <div class="method-step"><div><b>Score practice, not vibes</b><p>Readiness index = 35% marks-weighted chapter mastery + 25% PYQ coverage + 25% mock average + 15% seven-day consistency. It is a coaching signal to guide effort, not a predicted NEET score. A 720/720 total needs near-perfect accuracy; the app optimises the inputs you control.</p></div></div>
              </div>
            </div>
          </section>

          <section class="card">
            <div class="card-head"><div><h3>Caveats & data limits</h3><p>Read before treating any table as truth</p></div></div>
            <div class="card-body">
              <ul class="caveat-list">
                <li><b>NTA does not publish chapter-wise weightage.</b> Every chapter count or priority band here is a third-party estimate.</li>
                <li><b>Raw counts do not add up perfectly.</b> The source’s five-year raw counts total 908 (Physics 240, Chemistry 215, Biology 453) against the stated 960. Averages per paper do sum to ≈45 / 45 / 90, so use Avg Q and pool for planning and treat single-year cells as ±1 question.</li>
                <li><b>2026 counts come from the 21 June 2026 re-exam</b>, not the cancelled 3 May main paper. A re-exam can have a somewhat different chapter mix.</li>
                <li><b>2025–2026 official scans are image-only</b>; this research did not OCR every question. Counts rely on the third-party table and cross-checks.</li>
                <li><b>2027 details are not final.</b> The 2 May 2027 date is NTA’s indicative “first Sunday of May 2027”; the information bulletin is expected in February 2027. Verify before booking anything.</li>
                <li><b>No app can guarantee AIR 1.</b> This app organises NCERT, the syllabus, PYQ practice, revisions, playbooks, mocks and error repair. Rank depends on sustained execution, accuracy and exam-day decisions — the app measures and schedules those, it cannot make them for you.</li>
                <li><b>Older PYQs need filtering.</b> The 2024 syllabus was reduced; 2025–2026 restored and revised topics. Always check a legacy question against the latest NMC syllabus before spending time on it.</li>
              </ul>
            </div>
          </section>
        </div>
      </div>

      <section class="card">
        <div class="card-head"><div><h3>Your data · backup, restore & reset</h3><p>Everything lives in this browser / app on this device. Nothing is uploaded.</p></div></div>
        <div class="card-body">
          <div class="grid cols-2" style="align-items:start">
            <div>
              <div class="eyebrow" style="margin-bottom:8px">Keep a backup</div>
              <div class="row wrap">
                <button class="btn primary" id="srcExport">${ic('download', 'sm')} Download backup (JSON)</button>
                <button class="btn" id="srcAppCopy">${ic('download', 'sm')} Save a fresh app copy (HTML)</button>
                <button class="btn" id="srcPrint2">${ic('print', 'sm')} Print this page</button>
              </div>
              <p class="muted" style="font-size:12px;margin-top:9px;line-height:1.5">Backup includes chapter status, confidence, notes, PYQ ticks, journal, mocks, sessions, errors, notifications, online cache and theme. Importing a backup replaces local data, so export first. On Android, the app also saves backup files to its Documents folder when available.</p>
            </div>
            <div>
              <div class="eyebrow" style="margin-bottom:8px">Restore or start over</div>
              <div class="row wrap">
                <label class="btn" for="srcImport" role="button" tabindex="0">${ic('upload', 'sm')} Import backup file</label>
                <input type="file" id="srcImport" accept="application/json,.json" class="hidden">
                <button class="btn danger" id="srcReset">${ic('reset', 'sm')} Reset all local data</button>
              </div>
              <p class="muted" style="font-size:12px;margin-top:9px;line-height:1.5">Data model version ${esc(String(N.state.version || 2))} · app v${esc(N.APP_VERSION)} · generated 27 Dec 2026. If the app feels stale after an update, import your backup into the new copy.</p>
            </div>
          </div>
        </div>
        <div class="card-foot">Offline-first · zero network requests on load · the only optional network call is “Check NTA now” on this page (and NCERT links / official PDF downloads you tap).</div>
      </section>`;

    $('#ntaCheck')?.addEventListener('click', checkNta);
    $('#useNtaDate')?.addEventListener('click', () => {
      const d = N.state.online.examDate; if (!d) return;
      N.state.profile.targetDate = d; N.save(); N.refresh(); N.toast('Countdown target updated to ' + fmtDate(d));
    });
    $$('[data-goto]', $('#view')).forEach(b => b.addEventListener('click', () => N.navigate(b.dataset.goto)));
    $('#srcPrint')?.addEventListener('click', () => window.print());
    $('#srcPrint2')?.addEventListener('click', () => window.print());
    $('#srcExport')?.addEventListener('click', N.exportBackup);
    $('#srcAppCopy')?.addEventListener('click', N.saveAppCopy);
    $('#srcImport')?.addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) N.importBackup(f); e.target.value = ''; });
    const impLabel = $('label[for="srcImport"]'); if (impLabel) impLabel.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#srcImport').click(); } });
    $('#srcReset')?.addEventListener('click', N.resetAll);
  }

  N.renderSources = renderSources;
  N.checkNta = checkNta;
})();

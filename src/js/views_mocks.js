/* Mocks: score entry, trend chart and honest interpretation */
(function () {
  'use strict';
  const N = window.NEET;
  const { $, $$, esc, ic, fmtShort, TODAY } = N;

  function bandFor(p) {
    if (p >= 95) return { label: 'AIR-1 zone', cls: 'good', note: 'Top-100 form. Protect accuracy and sleep; do not chase new topics.' };
    if (p >= 87) return { label: 'Top-college zone', cls: 'good', note: 'Government MBBS range in most states. Now it is about consistency and silly-error control.' };
    if (p >= 75) return { label: 'Strong', cls: 'mid', note: 'Good base. Audit which subject leaks the most marks and fix the top three chapters.' };
    if (p >= 60) return { label: 'Developing', cls: 'mid', note: 'Concepts are landing. Increase timed PYQs and re-solve every wrong question.' };
    return { label: 'Foundation', cls: 'low', note: 'Do not panic. Return to NCERT + basic PYQs; log one clean mock after every two weeks.' };
  }

  function trendChart(ms) {
    if (!ms.length) return '';
    const W = 660, H = 224, L = 36, R = 16, T = 14, B = 28;
    const pw = W - L - R, ph = H - T - B;
    const y = v => T + ph - (Math.max(0, Math.min(720, v)) / 720) * ph;
    const n = ms.length;
    const x = i => n === 1 ? L + pw / 2 : L + (i / (n - 1)) * pw;
    const pts = ms.map((m, i) => ({ x: x(i), y: y(m.total), m }));
    const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const area = `${path} L${pts[pts.length - 1].x.toFixed(1)},${T + ph} L${pts[0].x.toFixed(1)},${T + ph} Z`;
    const grid = [0, 180, 360, 540, 720].map(v => `<line x1="${L}" y1="${y(v)}" x2="${W - R}" y2="${y(v)}" stroke="var(--line)" stroke-width="1" ${v === 360 || v === 540 ? 'stroke-dasharray="3 4"' : ''}/><text x="${L - 6}" y="${y(v) + 3}" text-anchor="end">${v}</text>`).join('');
    const labels = pts.map((p, i) => {
      const step = Math.ceil(n / 9);
      if (n > 9 && i % step !== 0 && i !== n - 1) return '';
      return `<text x="${p.x}" y="${H - 8}" text-anchor="middle">${esc(fmtShort(p.m.date))}</text>`;
    }).join('');
    const dots = pts.map(p => `<g><circle cx="${p.x}" cy="${p.y}" r="4.2" fill="var(--panel)" stroke="var(--teal)" stroke-width="2.2"><title>${esc(fmtShort(p.m.date))} · ${esc(p.m.name || 'Mock')} · ${p.m.total}/720</title></circle>${n <= 12 ? `<text x="${p.x}" y="${p.y - 9}" text-anchor="middle" style="fill:var(--ink-2)">${p.m.total}</text>` : ''}</g>`).join('');
    return `<div class="chart-wrap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Mock total score trend">
      <defs><linearGradient id="mockFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--teal)" stop-opacity=".22"/><stop offset="100%" stop-color="var(--teal)" stop-opacity=".02"/></linearGradient></defs>
      ${grid}
      <path d="${area}" fill="url(#mockFill)"/>
      <path d="${path}" fill="none" stroke="var(--teal)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
      ${dots}${labels}
    </svg></div>`;
  }

  function renderMocks() {
    const ms = N.state.mocks.map(m => ({ ...m, total: Number(m.phy) + Number(m.chem) + Number(m.bio) })).sort((a, b) => (a.date || '').localeCompare(b.date || '') || String(a.id).localeCompare(String(b.id)));
    const stats = N.mockStats();
    const recent = ms.slice(-5);
    const avg = key => ms.length ? ms.reduce((a, m) => a + Number(m[key]), 0) / ms.length : 0;
    const band = bandFor(stats.avgPct);
    const lastBand = ms.length ? bandFor((ms[ms.length - 1].total / 720) * 100) : null;
    let best = null; ms.forEach(m => { if (!best || m.total > best.total) best = m; });

    $('#view').innerHTML = `
      <div class="page-head">
        <div>
          <div class="eyebrow">Mocks · full-length 720-mark simulations</div>
          <h1>Your score is feedback. The analysis is the marks.</h1>
          <p class="lede">Log every full-length mock under strict 3 h 20 min conditions. Watch the five-mock average, not one bad day. Each Sunday mock should buy you 2.5 hours of analysis: classify every wrong question as concept, silly, guess or time.</p>
        </div>
        <button class="btn" id="mockPrint">${ic('print')} Print</button>
      </div>

      <div class="grid cols-4" style="margin-bottom:16px">
        <div class="card kpi"><div class="k-label"><span>Mocks logged</span><span>full length</span></div><div class="k-value">${stats.n}</div><div class="k-note">${stats.n ? `Latest ${ms[ms.length - 1].total} / 720` : 'First mock is a baseline, nothing more'}</div></div>
        <div class="card kpi"><div class="k-label"><span>Average</span><span>${stats.avgPct.toFixed(0)}%</span></div><div class="k-value">${stats.n ? Math.round(stats.avg) : '—'}<small> / 720</small></div><div class="meter gold"><i style="width:${stats.avgPct}%"></i></div><div class="k-note">${stats.n ? `Gap to 720: ${Math.max(0, 720 - Math.round(stats.avg))} marks` : 'No average yet'}</div></div>
        <div class="card kpi"><div class="k-label"><span>Best</span><span>${stats.bestPct.toFixed(0)}%</span></div><div class="k-value">${stats.n ? stats.best : '—'}<small> / 720</small></div><div class="meter"><i style="width:${stats.bestPct}%"></i></div><div class="k-note">${best ? esc(best.name || 'Mock') + ' · ' + esc(fmtShort(best.date)) : 'Log a mock to see your best'}</div></div>
        <div class="card kpi"><div class="k-label"><span>Subject averages</span><span>Phy / Chem / Bio</span></div><div class="k-value" style="font-size:22px">${stats.n ? `${Math.round(avg('phy'))} · ${Math.round(avg('chem'))} · ${Math.round(avg('bio'))}` : '—'}</div><div class="k-note">${stats.n ? `out of 180 · 180 · 360 · likely your ${['Physics', 'Chemistry', 'Biology'][[avg('phy') / 180, avg('chem') / 180, avg('bio') / 360].indexOf(Math.min(avg('phy') / 180, avg('chem') / 180, avg('bio') / 360))]} drags most` : 'Subject-wise averages appear after logging'}</div></div>
      </div>

      <div class="grid cols-2" style="align-items:start;margin-bottom:16px">
        <section class="card">
          <div class="card-head"><div><h3>Score trend</h3><p>Total marks per mock · out of 720</p></div>${stats.n ? `<span class="pct-pill ${band.cls}">${esc(band.label)}</span>` : ''}</div>
          <div class="card-body">${stats.n ? trendChart(ms) + `<div class="note-box" style="margin-top:10px"><b>Read it like a mentor:</b> ${esc(band.note)} ${lastBand && recent.length >= 2 ? `Latest mock sits in the <b>${esc(lastBand.label)}</b> band.` : ''}</div>` : `<div class="empty">${ic('mocks')}<strong>No trend yet</strong><p>Log your first full mock. A single score tells you where you are; a trend tells you where you are going.</p></div>`}</div>
          ${stats.n ? `<div class="card-foot">Band labels are coaching heuristics, not official cutoffs. NEET cutoffs vary by category, state and year.</div>` : ''}
        </section>

        <section class="card">
          <div class="card-head"><div><h3>Log a mock</h3><p>Scores must be valid for each subject. Negative marking is already reflected in the score you enter.</p></div></div>
          <div class="card-body">
            <div class="form-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
              <div class="field"><label for="mkDate">Date</label><input type="date" id="mkDate" value="${TODAY}" max="${TODAY}"></div>
              <div class="field"><label for="mkName">Label (optional)</label><input type="text" id="mkName" maxlength="40" placeholder="Mock ${stats.n + 1} · e.g. Allen full test"></div>
              <div class="field"><label for="mkPhy">Physics · −45 to 180</label><input type="number" id="mkPhy" min="0" max="180" step="1" placeholder="0–180"></div>
              <div class="field"><label for="mkChem">Chemistry · 0 to 180</label><input type="number" id="mkChem" min="0" max="180" step="1" placeholder="0–180"></div>
              <div class="field"><label for="mkBio">Biology · 0 to 360</label><input type="number" id="mkBio" min="0" max="360" step="1" placeholder="0–360"></div>
              <div class="field"><label>Total preview</label><div class="row" style="height:38px;border:1px solid var(--line);border-radius:6px;background:var(--panel-2);padding:0 10px;justify-content:space-between"><b class="mono" id="mkTotal">— / 720</b><span class="mono" id="mkPct" style="font-size:11px;color:var(--muted)">—%</span></div></div>
              <div class="field span-2"><button class="btn primary" id="mkAdd" style="width:100%">${ic('plus', 'sm')} Save mock score</button></div>
            </div>
            <div class="note-box" style="margin-top:12px">Silly errors are cheaper to fix than concept errors. Count them separately: if you lost 40+ marks to silly mistakes, your next two weeks are about accuracy habits, not new theory.</div>
          </div>
        </section>
      </div>

      <section class="card">
        <div class="card-head"><div><h3>All mocks</h3><p>Newest first · ${ms.length} total</p></div></div>
        <div class="card-body" style="padding-top:0">
          ${ms.length ? `<div class="table-scroll" style="border:0"><table class="data mock-table" style="min-width:720px">
            <thead><tr><th>Date</th><th>Mock</th><th class="right">Physics /180</th><th class="right">Chemistry /180</th><th class="right">Biology /360</th><th class="right">Total /720</th><th class="right">Score %</th><th></th></tr></thead>
            <tbody>${ms.slice().reverse().map(m => {
              const p = (m.total / 720) * 100, b = bandFor(p);
              return `<tr>
                <td class="mono" style="font-size:11.5px;white-space:nowrap">${esc(fmtShort(m.date))}</td>
                <td style="font-weight:600">${esc(m.name || 'Full mock')}</td>
                <td class="right mono">${Number(m.phy)}</td><td class="right mono">${Number(m.chem)}</td><td class="right mono">${Number(m.bio)}</td>
                <td class="right mono" style="font-weight:700">${m.total}</td>
                <td class="right"><span class="pct-pill ${b.cls}" title="${esc(b.label)}">${p.toFixed(1)}%</span></td>
                <td class="right"><button class="btn xs ghost" data-action="mock-delete" data-id="${esc(m.id)}" title="Delete mock" aria-label="Delete mock">${ic('trash', 'sm')}</button></td>
              </tr>`;
            }).join('')}</tbody>
          </table></div>` : `<div class="empty">${ic('mocks')}<strong>No mocks logged</strong><p>Schedule your first full-length mock this Sunday at 07:00.</p></div>`}
        </div>
      </section>`;

    const upd = () => {
      const p = Number($('#mkPhy').value) || 0, c = Number($('#mkChem').value) || 0, b = Number($('#mkBio').value) || 0;
      const tot = p + c + b;
      $('#mkTotal').textContent = `${tot} / 720`;
      $('#mkPct').textContent = `${((tot / 720) * 100).toFixed(1)}%`;
    };
    ['#mkPhy', '#mkChem', '#mkBio'].forEach(id => $(id).addEventListener('input', upd));
    $('#mkAdd').addEventListener('click', () => {
      const date = $('#mkDate').value || TODAY;
      const name = $('#mkName').value.trim();
      const p = Number($('#mkPhy').value), c = Number($('#mkChem').value), b = Number($('#mkBio').value);
      if (![p, c, b].every(Number.isFinite)) { N.toast('Enter a score for all three subjects (0 if unattempted).', 'err'); return; }
      if (p < 0 || p > 180 || c < 0 || c > 180 || b < 0 || b > 360) { N.toast('Scores must fit: Physics 0–180, Chemistry 0–180, Biology 0–360.', 'err'); return; }
      if (date > TODAY) { N.toast('Mock date cannot be in the future.', 'err'); return; }
      N.state.mocks.push({ id: N.uid('mock'), date, name: name || `Mock ${N.state.mocks.length + 1}`, phy: p, chem: c, bio: b });
      N.save(); N.syncSmartNotifications(); N.refresh(); N.toast('Mock saved. Now analyse it while it is fresh.');
    });
    $('#mockPrint')?.addEventListener('click', () => window.print());
  }

  N.renderMocks = renderMocks;
})();

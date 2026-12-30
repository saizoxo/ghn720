/* Playbook: repeated concepts + subject solving playbooks + Visual Lab + Practice Plan */
(function () {
  'use strict';
  const N = window.NEET;
  const { DATA, SUBJECTS, $, $$, esc, fmt, ic, F } = N;

  function conceptHtml(r) {
    return `<details class="concept">
      <summary>
        <span class="tag">${esc(r.id)}</span>
        <div style="min-width:0;flex:1">
          <div class="row wrap" style="gap:7px"><span class="subj ${r.subject.toLowerCase()}">${esc(r.subject)}</span><span class="c-title">${esc(r.title)}</span></div>
          <div class="c-span">${fmt(r.span)}</div>
        </div>
        <svg class="icon sum-chev"><use href="#i-chev"/></svg>
      </summary>
      <div class="c-body">
        <div class="c-block"><div class="lbl">How it appears</div><p>${fmt(r.pattern)}</p></div>
        <div class="c-block"><div class="lbl">Recognition cue</div><p>${fmt(r.cue)}</p></div>
        <div class="c-block solve"><div class="lbl">Solving approach</div><p>${fmt(r.solve)}</p></div>
        <div class="c-block trap"><div class="lbl">Trap / discriminator</div><p>${fmt(r.trap)}</p></div>
      </div>
    </details>`;
  }

  function playbookHtml(p) {
    return `<details class="pb">
      <summary>
        <span class="tag">${esc(p.id)}</span>
        <div style="min-width:0;flex:1">
          <div class="row wrap" style="gap:7px"><span class="subj ${p.subject.toLowerCase()}">${esc(p.subject)}</span><span class="c-title">${esc(p.title)}</span></div>
          <div class="c-span">${fmt(p.when)}</div>
        </div>
        <svg class="icon sum-chev"><use href="#i-chev"/></svg>
      </summary>
      <div class="c-body">
        <div class="c-block"><div class="lbl">When to use it</div><p>${fmt(p.when)}</p></div>
        <div class="c-block"><div class="lbl">Steps</div><ol class="step-list">${p.steps.map(s => `<li>${fmt(s)}</li>`).join('')}</ol></div>
        <div class="c-block"><div class="lbl">Formulas & anchor facts</div><div class="formula-row">${p.formulas.map(f => `<span class="formula-chip">${fmt(f)}</span>`).join('')}</div></div>
        <div class="c-block trap"><div class="lbl">Traps that cost marks</div><ul class="trap-list">${p.traps.map(t => `<li>${fmt(t)}</li>`).join('')}</ul></div>
      </div>
    </details>`;
  }

  function match(item, q) {
    if (!q) return true;
    return JSON.stringify(item).toLowerCase().includes(q);
  }

  const HEAD = {
    concepts: { eyebrow: 'Playbook · repeated concepts', h1: 'Pattern first. Then method. Then speed.', lede: 'The first block lists ideas NEET keeps returning to, with how each is dressed up and where students lose the mark. The second block gives subject-level procedures: when to use them, the steps, the formulas to have ready, and the traps to check before marking.' },
    books: { eyebrow: 'Playbook · repeated concepts', h1: 'Pattern first. Then method. Then speed.', lede: 'The first block lists ideas NEET keeps returning to, with how each is dressed up and where students lose the mark. The second block gives subject-level procedures: when to use them, the steps, the formulas to have ready, and the traps to check before marking.' },
    lab: { eyebrow: 'Playbook · Visual Lab', h1: 'See the relation. Then the formula sticks.', lede: 'Eight interactive simulations for formulas and processes that are easier to see than to memorise: move the sliders, read the formula change, and note the one insight NEET tests from it.' },
    plan: { eyebrow: 'Playbook · Practice plan', h1: 'Practice is scheduled, not improvised.', lede: 'A dated 18-week question schedule, the must-practise question types, the high-priority topics with frequent and rare subtopics, and the revision ladder — all sized to fit inside a 10-hour study day.' },
  };

  function renderPlaybook() {
    const f = F.pb;
    const tab = f.tab || 'concepts';
    const head = HEAD[tab] || HEAD.concepts;
    const reps = DATA.repeated.filter(r => (f.subject === 'All' || r.subject === f.subject) && match(r, f.q.trim().toLowerCase()));
    const pbs = DATA.playbooks.filter(p => (f.subject === 'All' || p.subject === f.subject) && match(p, f.q.trim().toLowerCase()));
    const tabBtn = (id, label, count) => `<button class="${tab === id ? 'active' : ''}" data-pb-tab="${id}" role="tab" aria-selected="${tab === id}">${label} · ${count}</button>`;
    const tabs = `<div class="filter-bar" style="margin-bottom:14px">
      <div class="seg" id="pbTabs" role="tablist" aria-label="Playbook sections">
        ${tabBtn('concepts', 'Concepts &amp; playbooks', DATA.repeated.length + DATA.playbooks.length)}
        ${tabBtn('lab', 'Visual Lab', (N._lab && N._lab.sims.length) || 8)}
        ${tabBtn('plan', 'Practice plan', (DATA.practice && DATA.practice.schedule.length) || 18)}
      </div>
      <span class="muted" style="font-size:12px;margin-left:auto">${tab === 'concepts' ? '20 repeated concepts · 15 subject playbooks' : tab === 'lab' ? '8 interactive sims · offline' : '18-week schedule · 16 question types'}</span>
    </div>`;
    const headHtml = `<div class="page-head"><div><div class="eyebrow">${esc(head.eyebrow)}</div><h1>${esc(head.h1)}</h1><p class="lede">${esc(head.lede)}</p></div>${tab === 'concepts' ? `<div class="row wrap"><button class="btn" id="pbPrint">${ic('print')} Print all</button></div>` : ''}</div>${tabs}`;
    const wireTabs = () => { $$('#pbTabs button').forEach(b => b.addEventListener('click', () => { F.pb.tab = b.dataset.pbTab; renderPlaybook(); window.scrollTo(0, 0); })); };

    if (tab === 'lab') {
      $('#view').innerHTML = headHtml + N.labHtml();
      wireTabs(); N.wireLab();
      return;
    }
    if (tab === 'plan') {
      $('#view').innerHTML = headHtml + `<div id="pracPlanRoot">${N.practiceHtml()}</div>`;
      wireTabs(); N.wirePractice($('#pracPlanRoot'));
      return;
    }

    $('#view').innerHTML = headHtml + `
      <div class="filter-bar">
        <div class="seg" id="pbSubj">
          ${['All', ...SUBJECTS].map(s => `<button class="${f.subject === s ? 'active' : ''}" data-sub="${s}">${s}</button>`).join('')}
        </div>
        <div class="search-wrap">${ic('search')}<input id="pbSearch" type="search" placeholder="Search “sign convention”, “lac operon”, “Cannizzaro”…" value="${esc(f.q)}" aria-label="Search playbook"></div>
        <button class="btn sm" id="pbExpand">Expand shown</button>
        <button class="btn sm" id="pbCollapse">Collapse all</button>
        <span class="muted" style="font-size:12px;margin-left:auto"><b class="mono" style="color:var(--ink)">${reps.length}</b> concepts · <b class="mono" style="color:var(--ink)">${pbs.length}</b> playbooks</span>
      </div>

      <div class="section-title"><h2>Repeated concepts · ${reps.length}</h2><p>Read the cue, hide the answer, say your approach aloud, then compare.</p></div>
      <div id="pbConcepts">
        ${reps.length ? reps.map(conceptHtml).join('') : `<div class="card"><div class="empty">${ic('playbook')}<strong>No concepts match</strong><p>Try a shorter search term or switch subject to All.</p></div></div>`}
      </div>

      <div class="section-title"><h2>Subject playbooks · ${pbs.length}</h2><p>Print these and keep them at the front of each subject notebook.</p></div>
      <div id="pbBooks">
        ${pbs.length ? pbs.map(playbookHtml).join('') : `<div class="card"><div class="empty">${ic('playbook')}<strong>No playbooks match</strong><p>Switch subject to All or clear the search.</p></div></div>`}
      </div>

      <div class="note-box warn" style="margin-top:18px"><b>How to use a playbook when you are stuck:</b> read the question once, name the chapter and cue, write the first step from the playbook, then look at the options. If you have no first step within 20 seconds in a mock, mark it for review and move — one stubborn question is worth the same 4 marks as an easy one, but costs five times the time.</div>
    `;

    wireTabs();
    $$('#pbSubj button').forEach(b => b.addEventListener('click', () => { F.pb.subject = b.dataset.sub; renderPlaybook(); }));
    const search = $('#pbSearch');
    search.addEventListener('input', () => { F.pb.q = search.value; renderPlaybook(); const s2 = $('#pbSearch'); if (s2) { s2.focus(); s2.setSelectionRange(s2.value.length, s2.value.length); } });
    $('#pbExpand').addEventListener('click', () => $$('#view details').forEach(d => d.open = true));
    $('#pbCollapse').addEventListener('click', () => $$('#view details').forEach(d => d.open = false));
    $('#pbPrint').addEventListener('click', () => { $$('#view details').forEach(d => d.open = true); setTimeout(() => window.print(), 30); });
  }

  N.renderPlaybook = renderPlaybook;
})();

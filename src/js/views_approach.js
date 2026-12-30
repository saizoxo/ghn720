/* Approach: question method, solved examples, subject playbooks, repeated concepts and the visual lab */
(function () {
  'use strict';
  const N = window.NEET;
  const { DATA, SUBJECTS, $, $$, esc, fmt, ic, F } = N;
  const A = window.SAKURA_APPROACH || { steps: [], examples: {}, pbToQ: {} };

  function match(item, q) { return !q || JSON.stringify(item).toLowerCase().includes(q); }

  function exampleHtml(pq) {
    const ex = A.examples && A.examples[pq.id];
    if (!ex) return '';
    return `<div class="ap-example">
      <div class="ap-ex-label">Worked example · solved</div>
      <div class="ap-ex-row"><span>Question</span><p>${fmt(ex.q)}</p></div>
      <div class="ap-ex-row"><span>Analyse</span><p>${fmt(ex.analyze)}</p></div>
      <div class="ap-ex-row solve"><span>Solution</span><p>${fmt(ex.solve)}</p></div>
    </div>`;
  }

  function questionHtml(pq, open) {
    return `<details class="concept ap-q" data-pq="${esc(pq.id)}" ${open ? 'open' : ''}>
      <summary>
        <span class="tag">${esc(pq.id)}</span>
        <div style="min-width:0;flex:1">
          <div class="row wrap" style="gap:7px"><span class="subj ${pq.subject.toLowerCase()}">${esc(pq.subject)}</span><span class="c-title">${esc(pq.title)}</span></div>
          <div class="c-span">${fmt(pq.cue)}</div>
        </div>
        <svg class="icon sum-chev"><use href="#i-chev"/></svg>
      </summary>
      <div class="c-body">
        <div class="c-block"><div class="lbl">Question analysis · what to notice</div><p>${fmt(pq.cue)}</p></div>
        <div class="c-block solve"><div class="lbl">First move</div><p>${fmt(pq.first)}</p></div>
        <div class="c-block trap"><div class="lbl">Trap to check before you mark</div><p>${fmt(pq.watch)}</p></div>
        ${exampleHtml(pq)}
      </div>
    </details>`;
  }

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
    const qid = A.pbToQ && A.pbToQ[p.id];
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
        <div class="c-block solve"><div class="lbl">Steps</div><ol class="step-list">${p.steps.map(s => `<li>${fmt(s)}</li>`).join('')}</ol></div>
        <div class="c-block"><div class="lbl">Formulas &amp; anchor facts</div><div class="formula-row">${p.formulas.map(f => `<span class="formula-chip">${fmt(f)}</span>`).join('')}</div></div>
        <div class="c-block trap"><div class="lbl">Traps that cost marks</div><ul class="trap-list">${p.traps.map(t => `<li>${fmt(t)}</li>`).join('')}</ul></div>
        ${qid ? `<div class="row wrap" style="margin-top:10px"><button class="btn sm" data-ap-q="${esc(qid)}">${ic('play', 'sm')} See a solved example for this approach</button></div>` : ''}
      </div>
    </details>`;
  }

  function renderApproach() {
    const f = F.ap;
    const tab = f.tab || 'method';
    const q = (f.q || '').trim().toLowerCase();
    const subj = f.subject || 'All';
    const tabs = [
      ['method', 'Method &amp; solved examples', DATA.practice.questionTypes.length],
      ['playbooks', 'Subject playbooks', DATA.playbooks.length],
      ['concepts', 'Repeated concepts', DATA.repeated.length],
      ['lab', 'Visual Lab', (N._lab && N._lab.sims.length) || 8]
    ];
    const tabBtn = (id, label, count) => `<button class="${tab === id ? 'active' : ''}" data-ap-tab="${id}" role="tab" aria-selected="${tab === id}">${label} <span class="ap-count">${count}</span></button>`;
    const isList = tab !== 'lab';
    const head = `<div class="page-head">
      <div>
        <h1>How to think when you’re stuck.</h1>
        <p class="lede">Every question type below comes with a question-analysis routine, the first move, the trap, and a fully worked example. The playbooks hold subject procedures; the Visual Lab lets you drag the variables and watch the formula change.</p>
      </div>
      <div class="row wrap">${isList ? `<button class="btn" id="apPrint">${ic('print')} Print</button>` : ''}</div>
    </div>
    <div class="filter-bar" style="margin-bottom:14px">
      <div class="seg wrap" id="apTabs" role="tablist" aria-label="Approach sections">${tabs.map(t => tabBtn(t[0], t[1], t[2])).join('')}</div>
    </div>`;

    const wireTabs = () => $$('#apTabs button').forEach(b => b.addEventListener('click', () => { F.ap.tab = b.dataset.apTab; if (b.dataset.apTab !== 'lab') F.ap.focus = ''; renderApproach(); window.scrollTo(0, 0); }));

    if (tab === 'lab') {
      $('#view').innerHTML = head + N.labHtml(F.ap.sim || '');
      wireTabs(); N.wireLab();
      const back = $('#labBack');
      if (back) back.addEventListener('click', () => { F.ap.sim = ''; renderApproach(); });
      return;
    }

    const showSearch = tab === 'method' || tab === 'playbooks' || tab === 'concepts';
    let filterHtml = '';
    if (showSearch) {
      filterHtml = `<div class="filter-bar">
        <div class="seg" id="apSubj">${['All', ...SUBJECTS].map(s => `<button class="${subj === s ? 'active' : ''}" data-sub="${s}">${s}</button>`).join('')}</div>
        <div class="search-wrap">${ic('search')}<input id="apSearch" type="search" placeholder="Search a question type, cue, formula, trap…" value="${esc(f.q || '')}" aria-label="Search approach"></div>
        ${tab !== 'concepts' ? `<button class="btn sm" id="apExpand">Expand all</button><button class="btn sm" id="apCollapse">Collapse all</button>` : ''}
      </div>`;
    }

    let body = '';
    if (tab === 'method') {
      const list = DATA.practice.questionTypes.filter(p => (subj === 'All' || p.subject === subj) && match(p, q));
      body = `<section class="ap-steps card card-pad">
          <div class="eyebrow">The 4-step question routine</div>
          <div class="ap-step-grid">${A.steps.map(s => `<div class="ap-step"><b>${s.n}</b><div><strong>${fmt(s.title)}</strong><p>${fmt(s.text)}</p></div></div>`).join('')}</div>
        </section>
        <div class="section-title"><h2>Question types · ${list.length}</h2><p>Open a type, read the analysis, then cover the solution and try the example yourself.</p></div>
        <div>${list.length ? list.map(pq => questionHtml(pq, F.ap.focus === pq.id)).join('') : `<div class="card"><div class="empty">${ic('playbook')}<strong>No question type matches</strong><p>Try a shorter search term or switch subject to All.</p></div></div>`}</div>
        <div class="note-box info" style="margin-top:16px"><b>Use it in a mock:</b> read the last line first, say the first move, then start. If no first move comes within 20 seconds, mark the question for review and move on. One stubborn question is worth the same 4 marks as an easy one.</div>`;
    } else if (tab === 'playbooks') {
      const pbs = DATA.playbooks.filter(p => (subj === 'All' || p.subject === subj) && match(p, q));
      body = `<div class="section-title" style="margin-top:4px"><h2>Subject playbooks · ${pbs.length}</h2><p>When to use each procedure, the steps, formulas to have ready, and the traps to check.</p></div>
        <div>${pbs.length ? pbs.map(playbookHtml).join('') : `<div class="card"><div class="empty">${ic('playbook')}<strong>No playbook matches</strong><p>Switch subject to All or clear the search.</p></div></div>`}</div>`;
    } else if (tab === 'concepts') {
      const reps = DATA.repeated.filter(r => (subj === 'All' || r.subject === subj) && match(r, q));
      body = `<div class="section-title" style="margin-top:4px"><h2>Repeated concepts · ${reps.length}</h2><p>Ideas NEET keeps returning to, with how each is dressed up and where students lose the mark.</p></div>
        <div>${reps.length ? reps.map(conceptHtml).join('') : `<div class="card"><div class="empty">${ic('playbook')}<strong>No concept matches</strong><p>Try a shorter search term or switch subject to All.</p></div></div>`}</div>`;
    }

    $('#view').innerHTML = head + filterHtml + body;
    wireTabs();

    $$('#apSubj button').forEach(b => b.addEventListener('click', () => { F.ap.subject = b.dataset.sub; renderApproach(); }));
    const search = $('#apSearch');
    if (search) search.addEventListener('input', () => { F.ap.q = search.value; F.ap.focus = ''; renderApproach(); const s2 = $('#apSearch'); if (s2) { s2.focus(); s2.setSelectionRange(s2.value.length, s2.value.length); } });
    const expand = $('#apExpand'); if (expand) expand.addEventListener('click', () => $$('#view details').forEach(d => d.open = true));
    const collapse = $('#apCollapse'); if (collapse) collapse.addEventListener('click', () => $$('#view details').forEach(d => d.open = false));
    const print = $('#apPrint'); if (print) print.addEventListener('click', () => { $$('#view details').forEach(d => d.open = true); setTimeout(() => window.print(), 30); });
    $$('[data-ap-q]', $('#view')).forEach(b => b.addEventListener('click', () => { F.ap.tab = 'method'; F.ap.focus = b.dataset.apQ; F.ap.subject = 'All'; F.ap.q = ''; renderApproach(); window.scrollTo(0, 0); }));
    if (F.ap.focus) {
      const el = $(`[data-pq="${F.ap.focus}"]`);
      if (el) { el.open = true; if (el.scrollIntoView) el.scrollIntoView({ block: 'start' }); }
    }
    F.ap.focus = '';
  }

  N.renderApproach = renderApproach;
})();

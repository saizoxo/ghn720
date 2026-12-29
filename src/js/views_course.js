/* Course helpers: chapter → approach, matched interactive diagram, cards and NCERT keys.
   The learning-path view itself lives in views_learn.js. */
(function () {
  'use strict';
  const N = window.NEET;
  const { DATA, $, $$, esc, fmtShort, TODAY } = N;

  /* ---------- chapter → approach (question type + playbook) ---------- */
  const APPROACH_RULES = [
    [/Genetics|Inheritance|Variation|Evolution|Molecular Basis/i, 'PQ11', 'PB11'],
    [/Biotechnology/i, 'PQ16', 'PB15'],
    [/Ecology|Organisms and Populations|Ecosystem|Biodiversity|Microbes in Human Welfare/i, 'PQ15', 'PB14'],
    [/Photosynthesis|Respiration in Plants|Plant Growth/i, 'PQ14', 'PB13'],
    [/Reproduction in Flowering|Morphology of Flowering|Anatomy of Flowering/i, 'PQ13', 'PB13'],
    [/Cell Cycle|Cell: The Unit|Biomolecules/i, 'PQ13', 'PB11'],
    [/Human Reproduction|Reproductive Health|Body Fluids|Breathing|Excretory|Locomotion|Neural Control|Chemical Coordination|Human Health|Structural Organisation/i, 'PQ12', 'PB12'],
    [/Coordination|d- and f-Block|p-Block|Periodic|Hydrogen|s-Block/i, 'PQ10', 'PB08'],
    [/Kinetics|Solutions/i, 'PQ08', 'PB10'],
    [/Equilibrium|Thermodynamics|Electrochemistry|Redox/i, 'PQ07', 'PB09'],
    [/Organic|Hydrocarbons|Haloalkanes|Alcohols|Aldehydes|Amines/i, 'PQ09', 'PB07'],
    [/Chemical Bonding|Molecular Structure/i, 'PQ10', 'PB08'],
    [/Basic Concepts of Chemistry|Some Basic Concepts/i, 'PQ06', 'PB06'],
    [/Current Electricity|Electrostatic|Capacitance/i, 'PQ01', 'PB01'],
    [/Ray Optics|Wave Optics|Optical Instruments/i, 'PQ03', 'PB03'],
    [/Dual Nature|Atoms|Nuclei|Semiconductor/i, 'PQ04', 'PB04'],
    [/Magnetism|Electromagnetic Induction|Alternating Current|Electromagnetic Waves/i, 'PQ05', 'PB05'],
    [/Semiconductor|Current Electricity|Electrostatic|Capacitor/i, 'PQ01', 'PB01']
  ];
  const SUBJECT_DEFAULT = {
    Physics: ['PQ02', 'PB02'],
    Chemistry: ['PQ06', 'PB06'],
    Biology: ['PQ12', 'PB12']
  };

  function approachForChapter(id) {
    const c = N.byId.get(id); if (!c) return null;
    const hay = `${c.title} ${c.area || ''} ${c.tags || ''} ${c.focus || ''}`;
    let pick = null;
    for (const [re, pq, pb] of APPROACH_RULES) if (re.test(hay)) { pick = [pq, pb]; break; }
    if (!pick) pick = SUBJECT_DEFAULT[c.subject] || SUBJECT_DEFAULT.Biology;
    // Subject-specific rules first: don't let a Biology word match a Physics chapter and vice versa.
    if (c.subject === 'Physics' && !/^PQ0[1-5]$/.test(pick[0])) pick = SUBJECT_DEFAULT.Physics;
    if (c.subject === 'Chemistry' && !/^PQ(06|07|08|09|10)$/.test(pick[0])) pick = SUBJECT_DEFAULT.Chemistry;
    if (c.subject === 'Biology' && !/^PQ1[1-6]$/.test(pick[0])) pick = SUBJECT_DEFAULT.Biology;
    const pq = DATA.practice.questionTypes.find(x => x.id === pick[0]) || null;
    const pb = DATA.playbooks.find(x => x.id === pick[1]) || null;
    return { pq, pb };
  }

  /* Only a genuinely matching simulation is shown. No generic subject fallback:
     a projectile sim on an electricity chapter is worse than no sim at all. */
  const SIM_RULES = [
    [/photoelectric|dual nature|\batoms\b|nuclei|semiconductor/i, 'photo'],
    [/ray optics|optical instrument|\blens\b/i, 'lens'],
    [/oscillation|simple harmonic|\bshm\b/i, 'shm'],
    [/motion in a plane|projectile/i, 'proj'],
    [/chemical bonding|molecular structure|vsepr/i, 'vsepr'],
    [/inheritance|variation|genetics|molecular basis/i, 'punnett'],
    [/body fluids|circulation|cardiac/i, 'cardiac'],
    [/breathing|exchange of gases|respiration/i, 'o2']
  ];
  function simFor(c) {
    if (!c) return null;
    const hay = `${c.title} ${c.area || ''} ${c.tags || ''} ${c.focus || ''}`;
    const sims = (N._lab && N._lab.sims) || [];
    for (const [re, id] of SIM_RULES) if (re.test(hay)) { const s = sims.find(x => x.id === id); if (s) return s; }
    return null;
  }
  function cardsFor(c) {
    const all = Array.isArray(window.NCERT_FLASHCARDS) ? window.NCERT_FLASHCARDS : [];
    const title = c.title.toLowerCase();
    const hits = all.filter(x => x.chapter && (!x.subject || x.subject === c.subject) && (x.chapter.toLowerCase() === title || title.includes(x.chapter.toLowerCase()) || x.chapter.toLowerCase().includes(title)));
    const formula = hits.filter(x => x.type === 'formula' || /formula/i.test(x.id));
    return formula.concat(hits.filter(x => !formula.includes(x)));
  }
  function ncertKeys(id) {
    const m = (window.NCERT_LIB && window.NCERT_LIB.manifest && window.NCERT_LIB.manifest.map) || {};
    return m[id] || [];
  }

  /* Delegates — views_learn.js owns both screens. */
  function renderCourse() {
    if (N.learnRenderCourse) return N.learnRenderCourse();
    $('#view').innerHTML = '<div class="note-box warn">Learning path failed to load.</div>';
  }
  function openLesson(id) {
    if (N.openChapterLearn) return N.openChapterLearn(id);
  }

  N.renderCourse = renderCourse;
  N.openLesson = openLesson;
  N.simForChapter = simFor;
  N.cardsForChapter = cardsFor;
  N.approachForChapter = approachForChapter;
  N.ncertKeysFor = ncertKeys;
})();

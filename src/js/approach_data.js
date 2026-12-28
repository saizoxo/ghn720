/* Approach data: the 4-step question method and one fully worked example for every NEET question type. */
window.SAKURA_APPROACH = {
  steps: [
    { n: 1, title: 'Circle what is asked', text: 'Read the last line first. Note the quantity, the units wanted, and whether the question says “correct”, “incorrect”, “minimum” or “maximum”.' },
    { n: 2, title: 'List what is given', text: 'Write the given values with units and convert to SI. In Biology, underline the organism, stage or structure named — one word changes the answer.' },
    { n: 3, title: 'Name the cue and the approach', text: 'Match the wording to a question type below (circuit, ratio, sequence, pedigree, graph…). Say the first move out loud before touching options.' },
    { n: 4, title: 'Execute, then check the trap', text: 'Do the first move on paper, compare with the options, then read the “watch the trap” line. If nothing starts within 20 seconds, mark for review and move.' }
  ],
  pbToQ: { PB01: 'PQ01', PB02: 'PQ02', PB03: 'PQ03', PB04: 'PQ04', PB05: 'PQ05', PB06: 'PQ06', PB07: 'PQ09', PB08: 'PQ10', PB09: 'PQ07', PB10: 'PQ08', PB11: 'PQ11', PB12: 'PQ12', PB13: 'PQ13', PB14: 'PQ15', PB15: 'PQ16' },
  examples: {
    PQ01: {
      q: 'In a metre bridge, the balance point is 40 cm from the left end when a 6 Ω resistor is in the left gap. Find the resistance in the right gap.',
      analyze: 'Cue: metre bridge + balance point. Bridge is balanced → galvanometer branch carries no current → R/S = l/(100 − l). Length from the same (left) end: l = 40 cm.',
      solve: '6/S = 40/60 = 2/3 → S = 6 × 3/2 = 9 Ω.'
    },
    PQ02: {
      q: 'A 2 kg block starts from rest at the top of a frictionless incline of height 5 m. Find its speed at the bottom. (g = 10 m/s²)',
      analyze: 'Asks for speed from a height; no time and no tension requested → energy is faster than F = ma. Frictionless → mechanical energy conserved.',
      solve: 'mgh = ½mv² → v = √(2gh) = √(2 × 10 × 5) = √100 = 10 m/s. Mass cancels, so 2 kg is extra information.'
    },
    PQ03: {
      q: 'An object is placed 30 cm from a convex lens of focal length 10 cm. Find the image distance and magnification.',
      analyze: 'Lens numerical → Cartesian signs first: object on the incident side u = −30 cm; convex lens f = +10 cm. Use 1/v − 1/u = 1/f.',
      solve: '1/v = 1/f + 1/u = 1/10 − 1/30 = 2/30 → v = +15 cm. m = v/u = 15/(−30) = −0.5 → real, inverted, half the object’s size.'
    },
    PQ04: {
      q: 'Light of wavelength 400 nm falls on a metal of work function 2.0 eV. Find the maximum kinetic energy of the emitted photoelectrons.',
      analyze: 'Photon energy from λ: E(eV) = 1240/λ(nm). Photoelectric equation Kmax = hν − φ = E − φ. Intensity is not mentioned, so it is irrelevant to Kmax.',
      solve: 'E = 1240/400 = 3.1 eV. Kmax = 3.1 − 2.0 = 1.1 eV (stopping potential V₀ = 1.1 V).'
    },
    PQ05: {
      q: 'A series LCR circuit has L = 2 H, C = 8 µF and R = 10 Ω. Find the resonant angular frequency and the impedance at resonance.',
      analyze: 'Resonance → X_L = X_C → ω₀ = 1/√(LC). At resonance the reactances cancel, so impedance is purely resistive Z = R. Convert µF to F.',
      solve: 'LC = 2 × 8×10⁻⁶ = 16×10⁻⁶ s² → √(LC) = 4×10⁻³ s → ω₀ = 1/(4×10⁻³) = 250 rad/s (f₀ = 250/2π ≈ 39.8 Hz). Z = R = 10 Ω.'
    },
    PQ06: {
      q: '2 mol of H₂ reacts with 1.5 mol of O₂ to form water. Which is the limiting reagent and how many moles of water form?',
      analyze: 'Two reactant amounts given → limiting-reagent problem. Balance first: 2H₂ + O₂ → 2H₂O. Divide moles by stoichiometric coefficient and compare.',
      solve: 'H₂: 2/2 = 1; O₂: 1.5/1 = 1.5 → H₂ is limiting. From 2H₂ → 2H₂O, water = 2 mol. (0.5 mol O₂ is left over.)'
    },
    PQ07: {
      q: 'Find the pH of 0.1 M acetic acid. (Ka = 1.8 × 10⁻⁵; log 1.34 ≈ 0.13)',
      analyze: 'Weak acid, no salt → use the weak-acid approximation [H⁺] = √(Ka·C). Check validity: Ka is small and C is not tiny, so the approximation is fine.',
      solve: '[H⁺] = √(1.8×10⁻⁵ × 0.1) = √(1.8×10⁻⁶) = 1.34×10⁻³ M → pH = −log(1.34×10⁻³) = 3 − 0.13 = 2.87.'
    },
    PQ08: {
      q: 'A first-order reaction has a half-life of 10 minutes. What fraction of the reactant remains after 30 minutes?',
      analyze: 'First order + half-life given → use the half-life count instead of integrating: t½ is constant, independent of starting concentration.',
      solve: '30 min = 3 half-lives → remaining = (1/2)³ = 1/8 = 12.5%. (First-order t½ = 0.693/k, so k ≈ 0.0693 min⁻¹ if the rate constant is asked.)'
    },
    PQ09: {
      q: 'Ethanol is heated under reflux with excess acidified K₂Cr₂O₇. Identify the main organic product.',
      analyze: 'Primary alcohol + strong oxidant + reflux (no immediate distillation) → oxidation does not stop at the aldehyde. Acidified dichromate oxidises through ethanal to the carboxylic acid.',
      solve: 'CH₃CH₂OH → CH₃CHO → CH₃COOH. Main product: ethanoic acid (acetic acid). If ethanal is distilled off as it forms (its boiling point is about 20 °C, while ethanol boils near 78 °C), the product stops at ethanal.'
    },
    PQ10: {
      q: 'For [Co(NH₃)₆]³⁺, find the oxidation state of cobalt, the number of unpaired d-electrons, the magnetic moment and the hybridisation.',
      analyze: 'NH₃ is neutral → complex charge equals metal oxidation state: Co³⁺. Co (Z = 27) → Co³⁺ has 3d⁶. NH₃ is a strong-field ligand → pair the d-electrons. Magnetic moment μ = √(n(n+2)) BM.',
      solve: 'Co³⁺: 3d⁶; strong field + octahedral → t₂g⁶ e_g⁰, n = 0 → μ = 0 BM (diamagnetic). Six lone-pair donors → d²sp³ hybridisation, inner-orbital octahedral complex.'
    },
    PQ11: {
      q: 'Two carrier parents (Aa × Aa) for an autosomal recessive disease have two children. What is the chance that both children are affected?',
      analyze: 'Per-child probability from a monohybrid cross: Aa × Aa → 1 AA : 2 Aa : 1 aa, so affected (aa) = 1/4. Each pregnancy is an independent event, so multiply for both children.',
      solve: 'P(both affected) = (1/4) × (1/4) = 1/16. Do not just multiply by 2: exactly one affected child has probability 2 × (1/4) × (3/4) = 3/8, and at least one affected is 1 − (3/4)² = 7/16.'
    },
    PQ12: {
      q: 'A person has a heart rate of 72 beats/min and a stroke volume of 70 mL. Find the cardiac output and the duration of one cardiac cycle.',
      analyze: 'Cardiac output = stroke volume × heart rate. Cycle length = time per beat = 60 s / heart rate. Keep units consistent (mL/min or L/min).',
      solve: 'CO = 70 × 72 = 5040 mL/min ≈ 5.04 L/min. Cycle length = 60/72 = 0.83 s per beat.'
    },
    PQ13: {
      q: 'In the embryo sac of a typical angiosperm, state the ploidy of (a) synergids, (b) antipodals, (c) secondary nucleus, (d) endosperm, (e) nucellus.',
      analyze: 'Build the ploidy table. The female gametophyte is haploid (n): egg, synergids and antipodals are n. Two polar nuclei (n + n) fuse to form the secondary nucleus (2n). Triple fusion adds one male gamete (n) → endosperm 3n. Maternal sporophyte tissue (nucellus, integument) is 2n.',
      solve: '(a) n, (b) n, (c) 2n, (d) 3n, (e) 2n. Check: only endosperm and the zygote’s future embryo differ — zygote is 2n.'
    },
    PQ14: {
      q: 'How many ATP molecules are needed per CO₂ fixed in the C4 pathway, and in which cells does RuBisCO act?',
      analyze: 'C4 adds a CO₂-pump cost before the Calvin cycle: PEP carboxylase in mesophyll fixes HCO₃⁻ to oxaloacetate, which moves to bundle-sheath cells and releases CO₂ next to RuBisCO. Pump cost = 2 ATP per CO₂; Calvin cycle = 3 ATP + 2 NADPH per CO₂.',
      solve: 'Total = 5 ATP + 2 NADPH per CO₂ fixed (vs 3 ATP + 2 NADPH in C3). RuBisCO is confined to the bundle-sheath cells, which is why C4 plants show no photorespiration.'
    },
    PQ15: {
      q: 'If producers fix 10,000 J of energy, how much energy is available to tertiary consumers according to the 10% law?',
      analyze: 'Trace the levels from the source using 10% transfer at each step and count the steps carefully. Producer → primary consumer (herbivore) → secondary consumer → tertiary consumer: three transfers.',
      solve: '10,000 → 1,000 J → 100 J → 10 J. Available to tertiary consumers = 10 J.'
    },
    PQ16: {
      q: 'Which enzyme joins DNA fragments with complementary sticky ends, and in agarose gel electrophoresis which fragments travel farthest towards the anode?',
      analyze: 'Two separate jobs. Joining sticky ends is the job of DNA ligase (forms phosphodiester bonds). In electrophoresis, DNA is negatively charged and moves to the anode (+) through the gel pores.',
      solve: 'DNA ligase joins the fragments. Smaller fragments move farther through the gel pores, so the smallest fragments travel farthest toward the anode.'
    }
  }
};

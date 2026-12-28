/* Visual Lab: eight interactive concept simulations for the Playbook */
(function () {
  'use strict';
  const N = window.NEET;
  const { esc, ic } = N;

  const LAB = {
    proj: { v: 20, a: 45 },
    shm: { A: 5, w: 2 },
    lens: { f: 10, u: 30 },
    photo: { nu: 8, metal: 'Cs', I: 3 },
    vsepr: { mol: 'CH4' },
    punnett: { p1: 'Aa', p2: 'Aa' },
    cardiac: { hr: 72, t: 20 },
    o2: { po2: 40, co2: 40, ph: 7.4, temp: 37 },
  };

  const METALS = [['Cs', 'Caesium', 2.14], ['Na', 'Sodium', 2.28], ['Zn', 'Zinc', 4.3], ['Cu', 'Copper', 4.65], ['Pt', 'Platinum', 6.35]];

  const MOL = {
    CO2: { name: 'Carbon dioxide', ax: 'AX₂', lp: 0, geom: 'Linear', shape: 'Linear', hyb: 'sp', ang: '180°', bonds: [0, 180], lpDir: [] },
    BF3: { name: 'Boron trifluoride', ax: 'AX₃', lp: 0, geom: 'Trigonal planar', shape: 'Trigonal planar', hyb: 'sp²', ang: '120°', bonds: [90, 210, 330], lpDir: [] },
    SO2: { name: 'Sulfur dioxide', ax: 'AX₂E', lp: 1, geom: 'Trigonal planar', shape: 'Bent', hyb: 'sp²', ang: '≈119°', bonds: [30, 150], lpDir: [270] },
    CH4: { name: 'Methane', ax: 'AX₄', lp: 0, geom: 'Tetrahedral', shape: 'Tetrahedral', hyb: 'sp³', ang: '109.5°', bonds: [50, 130, 230, 310], lpDir: [] },
    NH3: { name: 'Ammonia', ax: 'AX₃E', lp: 1, geom: 'Tetrahedral', shape: 'Trigonal pyramidal', hyb: 'sp³', ang: '107°', bonds: [30, 150, 270], lpDir: [90] },
    H2O: { name: 'Water', ax: 'AX₂E₂', lp: 2, geom: 'Tetrahedral', shape: 'Bent', hyb: 'sp³', ang: '104.5°', bonds: [40, 140], lpDir: [270, 310] },
    PCl5: { name: 'Phosphorus pentachloride', ax: 'AX₅', lp: 0, geom: 'Trigonal bipyramidal', shape: 'Trigonal bipyramidal', hyb: 'sp³d', ang: '90°, 120°', bonds: [90, 270, 0, 120, 240], lpDir: [] },
    SF4: { name: 'Sulfur tetrafluoride', ax: 'AX₄E', lp: 1, geom: 'Trigonal bipyramidal', shape: 'Seesaw', hyb: 'sp³d', ang: '< 90°, < 120°', bonds: [0, 180, 120, 240], lpDir: [300] },
    ClF3: { name: 'Chlorine trifluoride', ax: 'AX₃E₂', lp: 2, geom: 'Trigonal bipyramidal', shape: 'T-shaped', hyb: 'sp³d', ang: '< 90°', bonds: [0, 180, 270], lpDir: [90, 60] },
    XeF2: { name: 'Xenon difluoride', ax: 'AX₂E₃', lp: 3, geom: 'Trigonal bipyramidal', shape: 'Linear', hyb: 'sp³d', ang: '180°', bonds: [0, 180], lpDir: [90, 270, 60] },
    SF6: { name: 'Sulfur hexafluoride', ax: 'AX₆', lp: 0, geom: 'Octahedral', shape: 'Octahedral', hyb: 'sp³d²', ang: '90°', bonds: [0, 60, 120, 180, 240, 300], lpDir: [] },
    BrF5: { name: 'Bromine pentafluoride', ax: 'AX₅E', lp: 1, geom: 'Octahedral', shape: 'Square pyramidal', hyb: 'sp³d²', ang: '≈90°', bonds: [0, 90, 180, 270, 135], lpDir: [315] },
    XeF4: { name: 'Xenon tetrafluoride', ax: 'AX₄E₂', lp: 2, geom: 'Octahedral', shape: 'Square planar', hyb: 'sp³d²', ang: '90°', bonds: [0, 90, 180, 270], lpDir: [45, 225] },
  };

  const SIMS = [
    { id: 'proj', subject: 'Physics', title: 'Projectile motion', chip: 'R = v² sin 2θ / g', formula: 'T = 2v sinθ / g · H = v² sin²θ / 2g · R = v² sin 2θ / g (level ground)',
      controls: `<label>Speed <b><span data-val="proj.v">20</span> m/s</b><input type="range" data-sim="proj" data-key="v" min="5" max="40" step="1" value="20"></label>
        <label>Angle <b><span data-val="proj.a">45</span>°</b><input type="range" data-sim="proj" data-key="a" min="10" max="85" step="1" value="45"></label>` },
    { id: 'shm', subject: 'Physics', title: 'SHM: amplitude, frequency, energy', chip: 'x = A sin(ωt)', formula: 'T = 2π/ω · v_max = Aω · a_max = Aω² · E ∝ A²ω² (m = 1 kg here)',
      controls: `<label>Amplitude <b><span data-val="shm.A">5</span> cm</b><input type="range" data-sim="shm" data-key="A" min="1" max="10" step="0.5" value="5"></label>
        <label>Angular frequency ω <b><span data-val="shm.w">2</span> rad/s</b><input type="range" data-sim="shm" data-key="w" min="0.5" max="4" step="0.1" value="2"></label>` },
    { id: 'lens', subject: 'Physics', title: 'Convex lens: ray diagram & sign convention', chip: '1/v − 1/u = 1/f', formula: 'u = −object distance; f > 0 for convex lens · m = v/u · P(D) = 100/f(cm)',
      controls: `<label>Focal length f <b><span data-val="lens.f">10</span> cm</b><input type="range" data-sim="lens" data-key="f" min="5" max="20" step="1" value="10"></label>
        <label>Object distance <b><span data-val="lens.u">30</span> cm</b><input type="range" data-sim="lens" data-key="u" min="5" max="60" step="1" value="30"></label>` },
    { id: 'photo', subject: 'Physics', title: 'Photoelectric effect', chip: 'K_max = hν − φ', formula: 'E(eV) = 4.1357×10⁻¹⁵ × ν(Hz) · K_max = hν − φ = eV₀ · threshold ν₀ = φ/h',
      controls: `<label>Frequency <b><span data-val="photo.nu">8</span> ×10¹⁴ Hz</b><input type="range" data-sim="photo" data-key="nu" min="3" max="20" step="0.1" value="8"></label>
        <label>Metal <select data-sim="photo" data-key="metal">${METALS.map(m => `<option value="${m[0]}">${m[1]} (φ = ${m[2]} eV)</option>`).join('')}</select></label>
        <label>Intensity (photons/s) <b><span data-val="photo.I">3</span>×</b><input type="range" data-sim="photo" data-key="I" min="1" max="5" step="1" value="3"></label>` },
    { id: 'vsepr', subject: 'Chemistry', title: 'VSEPR: shape from domains', chip: 'σ bonds + lone pairs', formula: 'Count e⁻ domains around central atom → electron geometry → remove lone-pair repulsion for molecular shape',
      controls: `<label>Molecule <select data-sim="vsepr" data-key="mol">${Object.keys(MOL).map(k => `<option value="${k}">${k} — ${MOL[k].name}</option>`).join('')}</select></label>` },
    { id: 'punnett', subject: 'Biology', title: 'Punnett square & phenotype ratio', chip: 'Aa × Aa → 3 : 1', formula: 'Each parent gives one allele per gamete; combine in the square; count phenotypes (dominant = at least one A)',
      controls: `<label>Parent 1 <select data-sim="punnett" data-key="p1">${['AA', 'Aa', 'aa'].map(g => `<option value="${g}">${g}</option>`).join('')}</select></label>
        <label>Parent 2 <select data-sim="punnett" data-key="p2">${['AA', 'Aa', 'aa'].map(g => `<option value="${g}">${g}</option>`).join('')}</select></label>` },
    { id: 'cardiac', subject: 'Biology', title: 'Cardiac cycle & ECG', chip: 'CO = SV × HR', formula: 'Cardiac cycle = 60/HR s · CO = stroke volume × heart rate (SV ≈ 70 mL) · phases scale with cycle length at rest',
      controls: `<label>Heart rate <b><span data-val="cardiac.hr">72</span> bpm</b><input type="range" data-sim="cardiac" data-key="hr" min="40" max="180" step="1" value="72"></label>
        <label>Position in cycle <b><span data-val="cardiac.t">20</span>%</b><input type="range" data-sim="cardiac" data-key="t" min="0" max="99" step="1" value="20"></label>` },
    { id: 'o2', subject: 'Biology', title: 'Oxyhaemoglobin dissociation curve', chip: 'Bohr shift', formula: 'Hill curve: S = Pⁿ/(P₅₀ⁿ + Pⁿ), n ≈ 2.7 · P₅₀ normal ≈ 26–27 mmHg · right shift = lower affinity = more unloading',
      controls: `<label>Tissue PO₂ <b><span data-val="o2.po2">40</span> mmHg</b><input type="range" data-sim="o2" data-key="po2" min="10" max="100" step="1" value="40"></label>
        <label>PCO₂ <b><span data-val="o2.co2">40</span> mmHg</b><input type="range" data-sim="o2" data-key="co2" min="20" max="80" step="1" value="40"></label>
        <label>pH <b><span data-val="o2.ph">7.4</span></b><input type="range" data-sim="o2" data-key="ph" min="7.2" max="7.8" step="0.01" value="7.4"></label>
        <label>Temperature <b><span data-val="o2.temp">37</span> °C</b><input type="range" data-sim="o2" data-key="temp" min="35" max="43" step="0.1" value="37"></label>` },
  ];

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const f2 = x => (Math.round(x * 100) / 100).toString();
  const svg = (w, h, body, label) => `<svg class="lab-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;
  const stat = (k, v, s = '') => `<div class="lab-stat"><span>${k}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;

  /* ---------- 1. projectile ---------- */
  function outProj() {
    const { v, a } = LAB.proj, th = a * Math.PI / 180, g = 10;
    const vx = v * Math.cos(th), vy = v * Math.sin(th), T = 2 * vy / g, H = vy * vy / (2 * g), R = v * v * Math.sin(2 * th) / g;
    const Rmax = v * v / g, sc = Math.min(300 / Math.max(R, 1), 122 / Math.max(H, 1));
    const X = t => 20 + vx * t * sc, Y = t => 158 - (vy * t - 0.5 * g * t * t) * sc;
    let pts = ''; for (let i = 0; i <= 40; i++) pts += `${X(T * i / 40).toFixed(1)},${Y(T * i / 40).toFixed(1)} `;
    const gx = 20 + R * sc, gy = 158 - H * sc;
    const body = `<line class="lab-axis" x1="14" y1="158" x2="334" y2="158"/><line class="lab-axis" x1="20" y1="158" x2="20" y2="14"/>
      <polyline class="lab-curve" points="${pts}"/><circle class="lab-dot" cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" r="4"/>
      <line class="lab-dash" x1="${gx.toFixed(1)}" y1="${gy.toFixed(1)}" x2="${gx.toFixed(1)}" y2="158"/>
      <text class="lab-lbl" x="${Math.min(300, gx + 6).toFixed(1)}" y="${Math.max(24, gy - 5).toFixed(1)}">H = ${f2(H)} m</text>
      <text class="lab-lbl" x="220" y="174">R = ${f2(R)} m</text>`;
    return `${svg(340, 180, body, 'Projectile trajectory')}
      <div class="lab-stats">${stat('Range R', f2(R) + ' m')}${stat('Max height H', f2(H) + ' m')}${stat('Time of flight T', f2(T) + ' s')}${stat('vₓ (constant)', f2(vx) + ' m/s')}</div>
      <p class="lab-insight">At 45° the range is maximum for this speed (${f2(Rmax)} m). θ and 90°−θ give the same range; ${a === 45 ? 'you are at the maximum.' : `try ${90 - a}° to see the twin trajectory.`}</p>`;
  }

  /* ---------- 2. SHM ---------- */
  function outShm() {
    const { A, w } = LAB.shm, T = 2 * Math.PI / w, vmax = A * w, amax = A * w * w, E = 0.5 * Math.pow(A / 100, 2) * w * w;
    let pts = ''; for (let i = 0; i <= 120; i++) { const t = 2 * T * i / 120; pts += `${(30 + 290 * i / 120).toFixed(1)},${(80 - A * 6 * Math.sin(w * t)).toFixed(1)} `; }
    const body = `<line class="lab-axis" x1="22" y1="80" x2="332" y2="80"/><line class="lab-axis" x1="30" y1="12" x2="30" y2="148"/>
      <polyline class="lab-curve" points="${pts}"/>
      <line class="lab-dash" x1="30" y1="${80 - A * 6}" x2="320" y2="${80 - A * 6}"/><text class="lab-lbl" x="272" y="${76 - A * 6}">+A = ${A} cm</text>
      <text class="lab-lbl" x="150" y="166">time → two full periods (T = ${f2(T)} s)</text>`;
    return `${svg(340, 174, body, 'SHM displacement-time graph')}
      <div class="lab-stats">${stat('Period T', f2(T) + ' s')}${stat('Frequency f', f2(1 / T) + ' Hz')}${stat('v_max = Aω', f2(vmax) + ' cm/s')}${stat('a_max = Aω²', f2(amax) + ' cm/s²')}${stat('Energy ∝ A²ω²', (E * 1000).toFixed(2) + ' mJ')}${stat('At x = A', 'v = 0, a max')}</div>
      <p class="lab-insight">Doubling A doubles v_max and quadruples energy; doubling ω halves T and quadruples both v_max and energy. At the mean position x = 0, speed is maximum and acceleration is zero.</p>`;
  }

  /* ---------- 3. lens ---------- */
  function outLens() {
    const f = LAB.lens.f, ud = LAB.lens.u, u = -ud, P = 100 / f, lx = 168, ax = 104;
    if (ud === f) {
      // Object exactly at F: rays leave parallel, so no finite image forms.
      const objX = lx - 78, tipY = ax - 34, yA = tipY + (ax - tipY) * (350 - lx) / 78, yB = ax + (ax - tipY) * (350 - lx) / 78;
      const body = `<line class="lab-axis" x1="10" y1="${ax}" x2="350" y2="${ax}"/>
        <line class="lab-curve2" x1="${lx}" y1="${ax - 66}" x2="${lx}" y2="${ax + 66}"/>
        <path class="lab-arrow" d="M${lx - 6},${ax - 66} L${lx},${ax - 76} L${lx + 6},${ax - 66} M${lx - 6},${ax + 66} L${lx},${ax + 76} L${lx + 6},${ax + 66}"/>
        <line class="lab-dash" x1="${lx + 78}" y1="${ax - 5}" x2="${lx + 78}" y2="${ax + 5}"/><text class="lab-lbl" x="${lx + 74}" y="${ax + 18}">F′</text>
        <line class="lab-curve2" x1="${objX}" y1="${ax}" x2="${objX}" y2="${tipY}"/><circle class="lab-dot" cx="${objX}" cy="${tipY}" r="2.6"/>
        <line class="lab-ray" x1="${objX}" y1="${tipY}" x2="${lx}" y2="${tipY}"/><line class="lab-ray" x1="${lx}" y1="${tipY}" x2="350" y2="${yA.toFixed(1)}"/>
        <line class="lab-ray" x1="${objX}" y1="${tipY}" x2="350" y2="${yB.toFixed(1)}"/>
        <text class="lab-lbl" x="190" y="24">outgoing rays are parallel → no finite image</text>
        <text class="lab-lbl" x="${objX - 22}" y="${ax + 18}">object at F</text>`;
      return `${svg(360, 190, body, 'Convex lens ray diagram: object at focus')}
        <div class="lab-stats">${stat('u (sign)', u + ' cm')}${stat('v (image)', 'at infinity')}${stat('Magnification m', 'no finite image')}${stat('Power P', f2(P) + ' D')}${stat('Nature', 'Rays emerge parallel')}${stat('Position', 'None')}</div>
        <p class="lab-insight">Object exactly at F: the two drawn rays leave the lens parallel, so they never meet. Move the object just past F for a huge real image, or just inside F for a magnified virtual image.</p>`;
    }
    const v = f * ud / (ud - f), real = v > 0, m = -v / ud;
    const reach = 150 / Math.max(ud, Math.abs(v));
    const objX = lx - reach * ud, imgX = lx + reach * v, tipX = objX;
    // shrink the drawn object when |m| is huge so the image arrow always fits the canvas and the rays stay exact
    const hObj = Math.min(34, 68 / Math.max(1, Math.abs(m))), tipY = ax - hObj, hImg = hObj * m, iy = ax - hImg;
    const fx = lx + reach * f;
    const rayA = { x2: 350, y2: tipY + (ax - tipY) * (350 - lx) / (fx - lx) };
    const rayB = { x2: 350, y2: ax + (ax - tipY) * (350 - lx) / (lx - tipX) };
    const body = `<line class="lab-axis" x1="10" y1="${ax}" x2="350" y2="${ax}"/>
      <line class="lab-curve2" x1="${lx}" y1="${ax - 66}" x2="${lx}" y2="${ax + 66}"/>
      <path class="lab-arrow" d="M${lx - 6},${ax - 66} L${lx},${ax - 76} L${lx + 6},${ax - 66} M${lx - 6},${ax + 66} L${lx},${ax + 76} L${lx + 6},${ax + 66}"/>
      <line class="lab-dash" x1="${fx.toFixed(1)}" y1="${ax - 5}" x2="${fx.toFixed(1)}" y2="${ax + 5}"/><text class="lab-lbl" x="${(fx - 4).toFixed(1)}" y="${ax + 17}">F′</text>
      <line class="lab-curve2" x1="${tipX.toFixed(1)}" y1="${ax}" x2="${tipX.toFixed(1)}" y2="${tipY.toFixed(1)}"/><circle class="lab-dot" cx="${tipX.toFixed(1)}" cy="${tipY.toFixed(1)}" r="2.6"/>
      <line class="lab-ray" x1="${tipX.toFixed(1)}" y1="${tipY.toFixed(1)}" x2="${lx}" y2="${tipY.toFixed(1)}"/>
      <line class="lab-ray" x1="${lx}" y1="${tipY.toFixed(1)}" x2="${rayA.x2}" y2="${rayA.y2.toFixed(1)}"/>
      <line class="lab-ray" x1="${tipX.toFixed(1)}" y1="${tipY.toFixed(1)}" x2="${rayB.x2}" y2="${rayB.y2.toFixed(1)}"/>
      ${real ? '' : `<line class="lab-dash" x1="${lx}" y1="${tipY.toFixed(1)}" x2="${imgX.toFixed(1)}" y2="${iy.toFixed(1)}"/><line class="lab-dash" x1="${lx}" y1="${ax}" x2="${imgX.toFixed(1)}" y2="${iy.toFixed(1)}"/>`}
      <line class="lab-img${real ? '' : ' lab-img-virtual'}" x1="${imgX.toFixed(1)}" y1="${ax}" x2="${imgX.toFixed(1)}" y2="${iy.toFixed(1)}"/>
      <path class="lab-img${real ? '' : ' lab-img-virtual'}" fill="none" d="M${(imgX - 4).toFixed(1)},${(iy + (real ? -8 : 8)).toFixed(1)} L${imgX.toFixed(1)},${iy.toFixed(1)} L${(imgX + 4).toFixed(1)},${(iy + (real ? -8 : 8)).toFixed(1)}"/>
      <text class="lab-lbl" x="${clamp(imgX - 26, 6, 286).toFixed(1)}" y="${real ? ax + 18 : 22}">${real ? 'real, inverted' : 'virtual, erect'}</text>
      <text class="lab-lbl" x="${clamp(objX - 10, 6, 300).toFixed(1)}" y="${ax + 18}">object</text>`;
    return `${svg(360, 190, body, 'Convex lens ray diagram')}
      <div class="lab-stats">${stat('u (sign)', u + ' cm')}${stat('v (image)', f2(v) + ' cm')}${stat('Magnification m', f2(m) + '×', Math.abs(m) > 1 ? 'magnified' : 'diminished')}${stat('Power P', f2(P) + ' D')}${stat('Nature', real ? 'Real, inverted' : 'Virtual, erect')}${stat('Position', real ? 'opposite side' : 'same side as object')}</div>
      <p class="lab-insight">${ud > f ? 'Object beyond F: image is real and inverted. Move it inside F to see the virtual, erect, magnified image.' : 'Object inside F: rays diverge after the lens; extend them backwards (dashed) to meet at the virtual image.'} ${Math.abs(m) > 1 ? 'Here |m| > 1 (magnified).' : Math.abs(m) < 1 ? 'Here |m| < 1 (diminished).' : 'Here |m| = 1.'}</p>`;
  }

  /* ---------- 4. photoelectric ---------- */
  function outPhoto() {
    const { nu, metal, I } = LAB.photo, met = METALS.find(x => x[0] === metal) || METALS[0], phi = met[2];
    const E = 0.41357 * nu, K = E - phi, emit = K > 0, V0 = emit ? K : 0, nu0 = phi / 0.41357;
    const len = e => Math.max(0, Math.min(270, e * 32));
    const body = `<text class="lab-lbl" x="12" y="24">Photon energy hν = ${f2(E)} eV</text>
      <rect class="lab-bar-bg" x="12" y="32" width="276" height="16" rx="3"/><rect class="lab-bar" x="12" y="32" width="${len(E).toFixed(1)}" height="16" rx="3"/>
      <line class="lab-thresh" x1="${(12 + len(phi)).toFixed(1)}" y1="26" x2="${(12 + len(phi)).toFixed(1)}" y2="56"/><text class="lab-lbl" x="${Math.min(250, 16 + len(phi)).toFixed(1)}" y="70">φ = ${phi} eV</text>
      <text class="lab-lbl" x="12" y="96">Kinetic energy K_max = ${emit ? f2(K) + ' eV' : '0 (no emission)'}</text>
      <rect class="lab-bar-bg" x="12" y="104" width="276" height="16" rx="3"/><rect class="lab-bar2" x="12" y="104" width="${emit ? len(K).toFixed(1) : 0}" height="16" rx="3"/>
      <text class="lab-lbl" x="12" y="142">Current ∝ intensity: ${emit ? '<tspan class="lab-ok">photons in = ' + I + '× → photocurrent flows</tspan>' : '<tspan class="lab-no">ν below threshold → zero current at any intensity</tspan>'}</text>`;
    return `${svg(340, 156, body, 'Photoelectric energy bar chart')}
      <div class="lab-stats">${stat('Photon energy', f2(E) + ' eV')}${stat('Work function φ', phi + ' eV')}${stat('Threshold ν₀', f2(nu0) + ' ×10¹⁴ Hz')}${stat('K_max', emit ? f2(K) + ' eV' : '0 eV')}${stat('Stopping potential V₀', emit ? f2(V0) + ' V' : '0 V')}${stat('Emission', emit ? 'Yes' : 'No')}</div>
      <p class="lab-insight">Increase intensity: the current bar scales but V₀ stays ${f2(V0)} V. Increase frequency: K_max and V₀ rise, with slope h/e. Below ν₀ = ${f2(nu0)} ×10¹⁴ Hz no electron leaves, however intense the light.</p>`;
  }

  /* ---------- 5. VSEPR ---------- */
  function outVsepr() {
    const k = LAB.vsepr.mol, m = MOL[k] || MOL.CH4, cx = 150, cy = 88, r = 46;
    const pt = (ang, rr) => [cx + rr * Math.cos(ang * Math.PI / 180), cy - rr * Math.sin(ang * Math.PI / 180)];
    const bonds = m.bonds.map(a => { const [x, y] = pt(a, r); return `<line class="lab-bond" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/><circle class="lab-atom" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8"/>`; }).join('');
    const lps = m.lpDir.map(a => { const [x, y] = pt(a, 31), [x2, y2] = pt(a + 14, 27); return `<circle class="lab-lp" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2"/><circle class="lab-lp" cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="3.2"/>`; }).join('');
    const body = `${lps}${bonds}<circle class="lab-center" cx="${cx}" cy="${cy}" r="11"/><text class="lab-lbl" x="${cx}" y="${cy + 4}" text-anchor="middle" style="font-weight:700;fill:var(--panel)">${esc(k.replace(/[0-9]+/g, ''))}</text>
      <text class="lab-lbl" x="304" y="84" text-anchor="middle">${esc(m.shape)}</text><text class="lab-lbl" x="304" y="102" text-anchor="middle">${esc(m.ang)}</text>`;
    return `${svg(360, 168, body, 'Molecular geometry diagram')}
      <div class="lab-stats">${stat('Formula', k)}${stat('VSEPR type', m.ax)}${stat('Lone pairs', String(m.lp))}${stat('Electron geometry', m.geom)}${stat('Molecular shape', m.shape)}${stat('Hybridisation', m.hyb)}${stat('Bond angle', m.ang)}</div>
      <p class="lab-insight"><b>${esc(m.name)}</b> — ${m.lp ? `${m.lp} lone pair${m.lp > 1 ? 's' : ''} push${m.lp > 1 ? '' : 's'} bonds closer than the ideal ${m.geom.toLowerCase()} angle, so the shape is ${m.shape.toLowerCase()}.` : `No lone pair on the central atom, so the molecular shape is the same as the electron geometry (${m.shape.toLowerCase()}).`}</p>`;
  }

  /* ---------- 6. Punnett ---------- */
  function outPunnett() {
    const { p1, p2 } = LAB.punnett, g = x => x === 'AA' ? ['A'] : x === 'aa' ? ['a'] : ['A', 'a'];
    const a = g(p1), b = g(p2), cells = [], counts = {};
    a.forEach(x => b.forEach(y => { const z = (x + y).split('').sort().join(''); cells.push(z); counts[z] = (counts[z] || 0) + 1; }));
    const dom = cells.filter(z => z.includes('A')).length, rec = cells.length - dom;
    const gg = (x, y) => y ? gg(y, x % y) : x;
    const d = gg(dom, rec) || 1, ratio = `${dom / d} : ${rec / d}`;
    const grid = `<table class="pn-table"><tr><th></th>${b.map(x => `<th>${x}</th>`).join('')}</tr>${a.map((x, i) => `<tr><th>${x}</th>${b.map((y, j) => `<td>${cells[i * b.length + j]}</td>`).join('')}</tr>`).join('')}</table>`;
    return `<div class="pn-wrap">${grid}<div class="lab-stats" style="flex:1;min-width:200px">${stat('Cross', `${p1} × ${p2}`)}${stat('Genotype ratio', Object.keys(counts).sort().map(k => `${k} ${counts[k]}`).join(' · '))}${stat('Phenotype ratio', ratio, 'dominant : recessive')}</div></div>
      <div class="lab-ratio"><span class="lab-ratio-dom" style="flex:${dom}"></span><span class="lab-ratio-rec" style="flex:${rec}"></span></div>
      <p class="lab-insight">${p1 === 'Aa' && p2 === 'Aa' ? 'Classic monohybrid F₂: 3 dominant : 1 recessive; genotype 1 AA : 2 Aa : 1 aa.' : rec === 0 ? 'At least one parent is AA, so every child shows the dominant phenotype.' : dom === 0 ? 'Both parents are aa, so every child is aa (recessive).' : 'This is a test-cross-like ratio: 1 dominant : 1 recessive when one parent is heterozygous and the other homozygous recessive.'}</p>`;
  }

  /* ---------- 7. cardiac cycle ---------- */
  function outCardiac() {
    const { hr, t } = LAB.cardiac, cyc = 60 / hr, fr = t / 100;
    const phases = [
      { a: 0, b: 0.125, name: 'Atrial systole', valves: 'AV valves open · semilunar valves closed', ecg: 'P wave → atrial depolarisation' },
      { a: 0.125, b: 0.5, name: 'Ventricular systole', valves: 'AV valves closed · semilunar valves open (ejection)', ecg: 'QRS → ventricular depolarisation (T wave late)' },
      { a: 0.5, b: 1, name: 'Joint diastole', valves: 'All chambers relaxed · AV valves open · semilunar valves closed', ecg: 'T wave → ventricular repolarisation; then baseline' },
    ];
    const ph = phases.find(p => fr >= p.a && fr < p.b) || phases[2];
    const ecg = x => {
      const bump = (c, w, amp) => amp * Math.exp(-Math.pow((x - c) / w, 2));
      return bump(0.06, 0.018, 0.18) - bump(0.135, 0.007, 0.14) + bump(0.158, 0.008, 0.95) - bump(0.182, 0.009, 0.26) + bump(0.32, 0.045, 0.30);
    };
    let pts = ''; for (let i = 0; i <= 200; i++) { const x = i / 200; pts += `${(24 + x * 308).toFixed(1)},${(92 - ecg(x) * 62).toFixed(1)} `; }
    const curX = 24 + fr * 308;
    const names = phases.map(p => `<rect class="lab-phase ph-${phases.indexOf(p)}" x="${(24 + p.a * 308).toFixed(1)}" y="122" width="${((p.b - p.a) * 308).toFixed(1)}" height="18" rx="3"/>`).join('');
    const body = `<rect class="lab-phase-band" x="${(24 + ph.a * 308).toFixed(1)}" y="14" width="${((ph.b - ph.a) * 308).toFixed(1)}" height="108"/>
      <polyline class="lab-curve" points="${pts}"/><line class="lab-cursor" x1="${curX.toFixed(1)}" y1="12" x2="${curX.toFixed(1)}" y2="118"/><circle class="lab-dot" cx="${curX.toFixed(1)}" cy="${(92 - ecg(fr) * 62).toFixed(1)}" r="4"/>
      ${names}<text class="lab-lbl" x="24" y="154">atrial systole</text><text class="lab-lbl" x="120" y="154">ventricular systole</text><text class="lab-lbl" x="252" y="154">joint diastole</text>`;
    return `${svg(340, 162, body, 'ECG trace through the cardiac cycle')}
      <div class="lab-stats">${stat('Cycle length', f2(cyc) + ' s', '60/HR')}${stat('Current phase', ph.name)}${stat('ECG at cursor', ph.ecg)}${stat('Cardiac output', f2(hr * 70 / 1000) + ' L/min', 'HR × 70 mL')}${stat('Valves', ph.valves)}</div>
      <p class="lab-insight">Drag the “position in cycle” slider. Valves open and close because of pressure differences, not nerve impulses. Faster heart rate shortens the cycle (mostly diastole), so filling time falls.</p>`;
  }

  /* ---------- 8. O2 dissociation ---------- */
  function outO2() {
    const { po2, co2, ph, temp } = LAB.o2;
    const p50 = clamp(26 * (1 + 0.008 * (co2 - 40) + 0.6 * (7.4 - ph) + 0.045 * (temp - 37)), 12, 55);
    const sat = (p, p5) => 100 * Math.pow(p, 2.7) / (Math.pow(p5, 2.7) + Math.pow(p, 2.7));
    const px = p => 34 + p / 100 * 290, py = v => 152 - v / 100 * 130;
    const path = p5 => { let d = ''; for (let i = 0; i <= 60; i++) { const p = i / 60 * 100; d += `${i ? 'L' : 'M'}${px(p).toFixed(1)},${py(sat(p, p5)).toFixed(1)} `; } return d; };
    const sHere = sat(po2, p50), p50dir = p50 > 27.5 ? 'right shift (lower affinity → more O₂ unloading)' : p50 < 24.5 ? 'left shift (higher affinity → holds O₂ tighter)' : 'normal position';
    const body = `<line class="lab-axis" x1="34" y1="152" x2="334" y2="152"/><line class="lab-axis" x1="34" y1="16" x2="34" y2="152"/>
      <path class="lab-curve2" d="${path(26)}"/><path class="lab-curve" d="${path(p50)}"/>
      <line class="lab-dash" x1="${px(po2).toFixed(1)}" y1="${py(sHere).toFixed(1)}" x2="${px(po2).toFixed(1)}" y2="152"/><line class="lab-dash" x1="34" y1="${py(sHere).toFixed(1)}" x2="${px(po2).toFixed(1)}" y2="${py(sHere).toFixed(1)}"/>
      <circle class="lab-dot" cx="${px(po2).toFixed(1)}" cy="${py(sHere).toFixed(1)}" r="4.5"/>
      <text class="lab-lbl" x="160" y="14">dashed = normal (P₅₀ = 26 mmHg); solid = current</text>
      <text class="lab-lbl" x="38" y="170">0</text><text class="lab-lbl" x="168" y="170">PO₂ 50 mmHg</text><text class="lab-lbl" x="300" y="170">100</text>
      <text class="lab-lbl" x="36" y="26">100%</text>`;
    return `${svg(340, 176, body, 'Oxygen dissociation curve')}
      <div class="lab-stats">${stat('P₅₀ (current)', f2(p50) + ' mmHg')}${stat('Shift', p50dir)}${stat('Saturation at PO₂ ' + po2, f2(sHere) + '%')}${stat('Arterial (PO₂ 100)', f2(sat(100, p50)) + '%')}</div>
      <p class="lab-insight">Raise PCO₂, lower pH or raise temperature: the curve shifts right — at tissue PO₂ (≈40 mmHg) haemoglobin releases more O₂. In the lungs the opposite conditions load O₂. This is the Bohr effect.</p>`;
  }

  const OUT = { proj: outProj, shm: outShm, lens: outLens, photo: outPhoto, vsepr: outVsepr, punnett: outPunnett, cardiac: outCardiac, o2: outO2 };

  function labHtml(onlyId) {
    const only = onlyId && SIMS.some(s => s.id === onlyId) ? SIMS.filter(s => s.id === onlyId) : null;
    const list = only || SIMS;
    return `${only ? `<div class="row wrap" style="margin-bottom:12px"><button class="btn sm" id="labBack">${ic('chev', 'sm flip')} All 8 interactive diagrams</button></div>` : `<div class="note-box info" style="margin-bottom:14px"><b>Visual Lab:</b> move the sliders and watch the formula change shape. Each simulation is a high-frequency NEET concept where the marks come from seeing the relation, not memorising the statement. Everything runs offline.</div>`}
      <div class="lab-grid${only ? ' lab-single' : ''}" id="labRoot">${list.map(s => `<section class="card lab-card" data-lab-card="${s.id}">
        <div class="card-head"><div><div class="eyebrow">${esc(s.subject)} · interactive</div><h3>${esc(s.title)}</h3></div><span class="tag">${esc(s.chip)}</span></div>
        <div class="card-body">
          <div class="lab-controls">${s.controls}</div>
          <div class="lab-output" data-lab-out="${s.id}">${OUT[s.id]()}</div>
          <p class="lab-formula"><b>Formula:</b> ${esc(s.formula)}</p>
        </div>
      </section>`).join('')}</div>`;
  }

  function syncLabels(card, sim) {
    card.querySelectorAll('[data-val]').forEach(el => {
      const [s, k] = el.dataset.val.split('.');
      if (s === sim && k in LAB[sim]) {
        const v = LAB[sim][k];
        el.textContent = k === 'ph' ? Number(v).toFixed(2) : (typeof v === 'number' ? (Number.isInteger(v) ? v : f2(v)) : v);
      }
    });
  }
  function updateSim(sim) {
    const root = document.getElementById('labRoot'); if (!root) return;
    const card = root.querySelector(`[data-lab-card="${sim}"]`); if (!card || !OUT[sim]) return;
    syncLabels(card, sim);
    const outp = card.querySelector(`[data-lab-out="${sim}"]`);
    if (outp) outp.innerHTML = OUT[sim]();
  }
  function wireLab() {
    const root = document.getElementById('labRoot'); if (!root) return;
    const handler = e => {
      const el = e.target.closest('[data-sim]'); if (!el) return;
      const sim = el.dataset.sim, key = el.dataset.key;
      if (!LAB[sim]) return;
      const numeric = el.type === 'range' || el.type === 'number';
      LAB[sim][key] = numeric ? Number(el.value) : el.value;
      updateSim(sim);
    };
    root.addEventListener('input', handler);
    root.addEventListener('change', handler);
  }

  N.labHtml = labHtml;
  N.wireLab = wireLab;
  N._lab = { LAB, OUT, updateSim, sims: SIMS };
})();

/* ============================================================
   Sakura — NEET UG 2027. Core state, adaptive plan & helpers.
   Offline-first. All progress stays on this device (localStorage + native file bridge on Android).
   ============================================================ */
(function () {
  'use strict';

  const DATA = window.NEET_DATA;
  const CHAPTERS = DATA.chapters;
  const byId = new Map(CHAPTERS.map(c => [c.id, c]));
  const SUBJECTS = ['Physics', 'Chemistry', 'Biology'];
  const STATUS = ['Not started', 'Learned', 'Revised', 'Mastered'];
  const REV_INTERVALS = [1, 3, 7, 15, 30, 45];
  const KEY = 'neet27_command_v2';
  const APP_VERSION = '1.0.0';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------- dates ---------- */
  const pad = n => String(n).padStart(2, '0');
  const dstr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const TODAY = dstr(new Date());
  function parseDate(s) { const p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function addDays(s, n) { const d = parseDate(s); d.setDate(d.getDate() + n); return dstr(d); }
  function daysBetween(a, b) { const A = parseDate(a), B = parseDate(b); return Math.round((Date.UTC(B.getFullYear(), B.getMonth(), B.getDate()) - Date.UTC(A.getFullYear(), A.getMonth(), A.getDate())) / 86400000); }
  function fmtDate(s, opt = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) { return parseDate(s).toLocaleDateString('en-IN', opt); }
  function fmtShort(s) { return fmtDate(s, { day: 'numeric', month: 'short' }); }
  function weekdayIdx(s) { return parseDate(s).getDay(); }

  /* ---------- escaping & small utils ---------- */
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])); }
  /* Math typography: escape, then render ^/_ as real sup/sub and math a/b as stacked fractions. */
const MATH_CH = /[A-Za-z0-9\u0370-\u03ff°%∞√^_{}\[\]().+\-−×·±\u00b2\u00b3\u00b9\u2070-\u209f\u2080-\u209c]/;
function isPH(c) { return c >= '\uE000' && c <= '\uF8FF'; }
function isMath(c) { return c && (isPH(c) || MATH_CH.test(c)); }
function mathSide(t) {
  if (!t || t.length > 56) return false;
  if (/[=,;:?!]/.test(t)) return false;
  let depth = 0;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) depth = Math.max(0, depth - 1);
    else if (/\s/.test(c) && depth === 0) return false;
  }
  if (depth !== 0) return false;
  if (/[0-9\u0370-\u03ff√^_+\-−×·±°%∞\u00b2\u00b3\u00b9\u2070-\u209f]/.test(t)) return /[A-Za-z0-9\u0370-\u03ff]/.test(t);
  if (/^[A-Za-z\u0370-\u03ff]$/.test(t)) return true;
  if (/^[A-Za-z]{2}$/.test(t)) return /[A-Z]/.test(t);
  if (/^[A-Za-z]{3}$/.test(t)) return /^[a-z][A-Z]/.test(t) || /^[a-z]{2}[A-Z]$/.test(t);
  return false;
}
function scanLeft(s, end) {
  let i = end, dp = 0, db = 0, dc = 0, start = i + 1;
  while (i >= 0) {
    const c = s[i];
    if (/\s/.test(c)) { if (dp || db || dc) { i--; continue; } break; }
    if (isPH(c)) break;
    if (c === ')') { dp++; start = i; i--; continue; }
    if (c === ']') { db++; start = i; i--; continue; }
    if (c === '}') { dc++; start = i; i--; continue; }
    if (c === '(') { if (!dp || db || dc) break; dp--; start = i; i--; continue; }
    if (c === '[') { if (!db || dp || dc) break; db--; start = i; i--; continue; }
    if (c === '{') { if (!dc || dp || db) break; dc--; start = i; i--; continue; }
    if (dp || db || dc) { if (c === '\n') break; start = i; i--; continue; }
    if ((c === '+' || c === '-' || c === '−') && !(i > 0 && '^_({'.includes(s[i - 1]))) break;
    if (c === '/' || c === '=' || c === ';' || c === ':' || c === '?' || c === '!' || c === ',') break;
    if (c === '.') { const p = s[i - 1], n = s[i + 1]; if (!(p && n && /\d/.test(p) && /\d/.test(n))) break; }
    if (!isMath(c)) break;
    start = i; i--;
  }
  if (dp || db || dc) return null;
  return start;
}
function scanRight(s, start) {
  let i = start, dp = 0, db = 0, dc = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { if (dp || db || dc) { i++; continue; } break; }
    if (isPH(c)) break;
    if (c === '(') {
      if (dp === 0 && db === 0 && dc === 0 && !(i === start || (i === start + 1 && s[start] === '√'))) break;
      dp++; i++; continue;
    }
    if (c === ')') { if (!dp) break; dp--; i++; continue; }
    if (c === '[') { if (db || dp || dc) break; db++; i++; continue; }
    if (c === ']') { if (!db) break; db--; i++; continue; }
    if (c === '{') {
      if (dc === 0 && !(i > start && '^_'.includes(s[i - 1]))) break;
      dc++; i++; continue;
    }
    if (c === '}') { if (!dc) break; dc--; i++; continue; }
    if (dp || db || dc) { if (c === '\n') break; i++; continue; }
    if ((c === '+' || c === '-' || c === '−') && !(i === start || (i > 0 && '^_('.includes(s[i - 1])))) break;
    if (c === '/' || c === '=' || c === ';' || c === ':' || c === '?' || c === '!' || c === ',') break;
    if (c === '.') { const p = s[i - 1], n = s[i + 1]; if (!(p && n && /\d/.test(p) && /\d/.test(n))) break; }
    if (!isMath(c)) break;
    i++;
  }
  if (dp || db || dc) return null;
  return i;
}
const UNIT_WORD = /^(?:m|s|N|J|g|kg|km|h|mol|K|A|V|W|C|Pa|Hz|L|mL|cm|mm|nm|Ω|M|ppm|eV|MeV|kJ|cal|bar|atm|torr|rad|sr|cd|Bq|Gy|Sv|min|day|yr|°C|°)[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]?$/;
function isUnitSide(t) { return t.split(/[·\s]+/).every(x => UNIT_WORD.test(x)); }
function isChemSide(t) { return /^(?:[A-Z][a-z]?[\d₀₁₂₃₄₅₆₇₈₉]*[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]*){1,8}$/.test(t) && /[A-Z]/.test(t); }
function badFrac(left, right, s, re) {
  if ((isUnitSide(left) && isUnitSide(right)) || (isUnitSide(left) && /^\d+(?:\.\d+)?$/.test(right))) return true;
  if (/^[A-Za-z]$/.test(left) && /^[A-Za-z]$/.test(right)) return true;
  if (/^[IVX]+$/.test(left) || /^[IVX]+$/.test(right)) return true;
  if (/[°]/.test(left + right)) return true;
  if (isChemSide(left) && isChemSide(right)) return true;
  if (/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]/.test(left) && !/[A-Za-z0-9)\]}]/.test(left.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]/g, ''))) return true;
  if (/^\d+$/.test(right) && /\s/.test(left)) return true;
  return false;
}
function prepFracs(src) {
  let s = src;
  const fracs = [];
  let idx = 0, guard = 0;
  while (idx < s.length && guard++ < 600) {
    if (s[idx] !== '/') { idx++; continue; }
    let li = idx - 1, ri = idx + 1;
    while (li >= 0 && s[li] === ' ') li--;
    while (ri < s.length && s[ri] === ' ') ri++;
    if (li < 0 || ri >= s.length) { idx++; continue; }
    const ls = scanLeft(s, li);
    if (ls == null) { idx++; continue; }
    const re = scanRight(s, ri);
    if (re == null) { idx = ls + 1; continue; }
    const left = s.slice(ls, li + 1), right = s.slice(ri, re);
    if (!left || !right || !mathSide(left) || !mathSide(right)) { idx++; continue; }
    if (badFrac(left, right, s, re)) { idx++; continue; }
    if (/^\d+(?:\.\d+)?$/.test(right) && /^ +[a-z]{2,}\b/.test(s.slice(re))) { idx++; continue; }
    if (/^\d+(?:\.\d+)?$/.test(left) && /^\d+(?:\.\d+)?$/.test(right) && (s[ls - 1] === '/' || s[re] === '/')) { idx++; continue; }
    if (/^\d+(?:\.\d+)?$/.test(left) && /[a-z]{2,} +$/.test(s.slice(0, ls))) { idx++; continue; }
    const ph = String.fromCharCode(0xE000 + fracs.length);
    fracs.push([left, right]);
    s = s.slice(0, ls) + ph + s.slice(re);
    idx = ls + 1;
  }
  return { s, fracs };
}
function takeSub(s, pos) {
  if (s[pos] === '{') {
    let d = 1, j = pos + 1;
    while (j < s.length && d) { if (s[j] === '{') d++; else if (s[j] === '}') d--; if (d) j++; }
    if (d) return null; return { text: s.slice(pos + 1, j), end: j + 1 };
  }
  let m;
  if ((m = /^\d+/.exec(s.slice(pos)))) return { text: m[0], end: pos + m[0].length };
  if ((m = /^[A-Z][A-Za-z0-9]*/.exec(s.slice(pos)))) return { text: m[0], end: pos + m[0].length };
  if ((m = /^[a-z]+/.exec(s.slice(pos)))) return { text: m[0], end: pos + m[0].length };
  if ((m = /^[\u0370-\u03ff]+/.exec(s.slice(pos)))) return { text: m[0], end: pos + m[0].length };
  return null;
}
function takeSup(s, pos) {
  if (s[pos] === '{') {
    let d = 1, j = pos + 1;
    while (j < s.length && d) { if (s[j] === '{') d++; else if (s[j] === '}') d--; if (d) j++; }
    if (d) return null; return { text: s.slice(pos + 1, j), end: j + 1 };
  }
  if (s[pos] === '(') {
    let d = 1, j = pos + 1;
    while (j < s.length && d) { if (s[j] === '(') d++; else if (s[j] === ')') d--; if (d) j++; }
    if (d) return null; return { text: s.slice(pos + 1, j), end: j + 1 };
  }
  let m;
  let tok = null, end = pos;
  if ((m = /^[−\-+]?\d+(?:\.\d+)?/.exec(s.slice(pos)))) { tok = m[0]; end = pos + tok.length; }
  else if ((m = /^Δ[A-Za-z]*/.exec(s.slice(pos)))) { tok = m[0]; end = pos + tok.length; }
  else if ((m = /^[A-Z][A-Za-z]*/.exec(s.slice(pos)))) { tok = m[0]; end = pos + tok.length; }
  else if (/^[A-Za-z\u0370-\u03ff]/.test(s[pos] || '')) { tok = s[pos]; end = pos + 1; }
  if (tok == null) return null;
  if (s[end] === '_') { const sub = takeSub(s, end + 1); if (sub) { tok += '_' + sub.text; end = sub.end; } }
  return { text: tok, end };
}
function render(str, fracs) {
  let out = '', buf = '';
  const flush = () => { if (buf) { out += esc(buf); buf = ''; } };
  let j = 0;
  while (j < str.length) {
    const c = str[j];
    if (isPH(c)) {
      flush();
      const pair = fracs[c.charCodeAt(0) - 0xE000];
      if (pair) out += fracHtml(pair[0], pair[1]); else out += c;
      j++; continue;
    }
    if (c === '^') {
      const t = takeSup(str, j + 1);
      if (t) { flush(); out += '<sup>' + render(t.text, fracs) + '</sup>'; j = t.end; continue; }
    } else if (c === '_' && j > 0 && /[A-Za-z0-9\u0370-\u03ff)\]²³¹⁰-⁹]/.test(str[j - 1])) {
      const t = takeSub(str, j + 1);
      if (t) { flush(); out += '<sub>' + render(t.text, fracs) + '</sub>'; j = t.end; continue; }
    }
    buf += c; j++;
  }
  flush();
  return out;
}
function fracHtml(num, den) {
  return '<span class="mfrac"><span class="mnum">' + fmtCore(num) + '</span><span class="mden">' + fmtCore(den) + '</span></span>';
}
function fmtCore(raw) {
  const pr = prepFracs(String(raw == null ? '' : raw));
  return { __html: render(pr.s, pr.fracs) }.__html;
}
function fmt(raw) { return fmtCore(raw); }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pct = (a, b) => b > 0 ? clamp((a / b) * 100, 0, 100) : 0;
  function hm(hours) { const h = Math.floor(hours + 1e-9), m = Math.round((hours - h) * 60); return m ? `${h}h ${m}m` : `${h}h`; }
  function ic(name, cls = '') { return `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`; }
  function uid(prefix) { return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`; }
  function sortChapters(a, b) { return SUBJECTS.indexOf(a.subject) - SUBJECTS.indexOf(b.subject) || b.avg - a.avg || a.title.localeCompare(b.title); }

  /* ---------- state ---------- */
  function defaultChapter() { return { status: 0, conf: 0, notes: '', years: {}, rev: { stage: 0, next: null, last: null }, ncert: { read: false, back: false } }; }
  function defaultDay() { return { blocks: {}, extraMin: 0, habits: { ncert: false, pyq: false, errors: false, sleep: false }, note: '' }; }
  function defaultLibrary() {
    return { read: {}, bookmarks: {}, highlights: {}, notes: {}, cards: {}, customCards: [], customQuiz: [], quiz: { attempts: [] }, zoom: 1, lastChapter: null, lastBook: null };
  }
  function normalizeLibrary(obj) {
    const lib = Object.assign(defaultLibrary(), obj && typeof obj === 'object' ? obj : {});
    ['read', 'bookmarks', 'highlights', 'notes', 'cards'].forEach(k => { if (!lib[k] || typeof lib[k] !== 'object' || Array.isArray(lib[k])) lib[k] = {}; });
    if (!Array.isArray(lib.customCards)) lib.customCards = [];
    if (!Array.isArray(lib.customQuiz)) lib.customQuiz = [];
    if (!lib.quiz || typeof lib.quiz !== 'object') lib.quiz = { attempts: [] };
    if (!Array.isArray(lib.quiz.attempts)) lib.quiz.attempts = [];
    lib.zoom = clamp(Number(lib.zoom) || 1, 1, 1.6);
    lib.hlColors = lib.hlColors || {};
    return lib;
  }
  function defaultPlan() { return { firstAssigned: {}, doneOn: {}, seenOn: null, missedDays: 0, lastGap: 0 }; }
  function normalizePlan(p) {
    const d = defaultPlan();
    if (!p || typeof p !== 'object' || Array.isArray(p)) return d;
    const out = Object.assign(d, p);
    if (!out.firstAssigned || typeof out.firstAssigned !== 'object' || Array.isArray(out.firstAssigned)) out.firstAssigned = {};
    if (!out.doneOn || typeof out.doneOn !== 'object' || Array.isArray(out.doneOn)) out.doneOn = {};
    out.missedDays = Number(out.missedDays) || 0; out.lastGap = Number(out.lastGap) || 0;
    return out;
  }
  function defaultLearn() {
    return {
      xp: 0, dailyGoal: 60, lessons: {}, chapters: {}, srs: {}, activity: {}, quests: {}, achievements: {},
      streak: { current: 0, longest: 0, last: null }, recent: []
    };
  }
  function normalizeLearn(l) {
    const d = defaultLearn();
    if (!l || typeof l !== 'object' || Array.isArray(l)) return d;
    const out = Object.assign(d, l);
    ['lessons', 'chapters', 'srs', 'activity', 'quests', 'achievements'].forEach(k => { if (!out[k] || typeof out[k] !== 'object' || Array.isArray(out[k])) out[k] = {}; });
    out.xp = Math.max(0, Number(out.xp) || 0);
    out.dailyGoal = clamp(Number(out.dailyGoal) || 60, 20, 300);
    if (!Array.isArray(out.recent)) out.recent = [];
    if (!out.streak || typeof out.streak !== 'object') out.streak = { current: 0, longest: 0, last: null };
    out.streak.current = Math.max(0, Number(out.streak.current) || 0);
    out.streak.longest = Math.max(out.streak.current, Number(out.streak.longest) || 0);
    Object.keys(out.srs).forEach(id => {
      const it = out.srs[id]; if (!it || typeof it !== 'object') { delete out.srs[id]; return; }
      it.box = clamp(Number(it.box) || 0, 0, 5);
      it.seen = Number(it.seen) || 0; it.right = Number(it.right) || 0; it.wrong = Number(it.wrong) || 0;
    });
    Object.keys(out.activity).forEach(date => { const a = out.activity[date]; if (!a || typeof a !== 'object') out.activity[date] = {}; });
    Object.keys(out.quests).forEach(date => { const q = out.quests[date]; if (!q || typeof q !== 'object') out.quests[date] = { claimed: [] }; if (!Array.isArray(q.claimed)) q.claimed = []; });
    return out;
  }
  function defaultTimer() {
    return { mode: 'pomodoro', running: false, startedAt: null, endsAt: null, elapsedMs: 0, workMin: 25, breakMin: 5, countMin: 30, phase: 'work', round: 0, label: '', subject: 'All', chapterId: '' };
  }
  function normalizeTimer(t) {
    const d = defaultTimer();
    if (!t || typeof t !== 'object' || Array.isArray(t)) return d;
    const out = Object.assign(d, t);
    if (['pomodoro', 'stopwatch', 'countdown'].indexOf(out.mode) < 0) out.mode = 'pomodoro';
    if (['work', 'break'].indexOf(out.phase) < 0) out.phase = 'work';
    out.workMin = clamp(Number(out.workMin) || 25, 5, 90);
    out.breakMin = clamp(Number(out.breakMin) || 5, 1, 30);
    out.countMin = clamp(Number(out.countMin) || 30, 5, 180);
    out.elapsedMs = Math.max(0, Number(out.elapsedMs) || 0);
    out.round = Math.max(0, Number(out.round) || 0);
    out.running = !!out.running;
    out.startedAt = Number(out.startedAt) || null;
    out.endsAt = Number(out.endsAt) || null;
    out.subject = out.subject || 'All'; out.label = out.label || ''; out.chapterId = out.chapterId || '';
    return out;
  }
  function defaultState() {
    return {
      version: 2, profile: { name: '', targetDate: DATA.meta.targetDate, dailyGoal: 10, goalScore: 720, highYieldOnly: true },
      theme: 'light', chapters: {}, days: {}, sessions: [], mocks: [], errors: [], journal: {}, plan: defaultPlan(),
      library: defaultLibrary(),
      learn: defaultLearn(), timer: defaultTimer(), focusSessions: [],
      notifications: [], online: { lastCheck: null, summary: '', ntaTitle: '', status: '', statusText: '', examDate: null, papers: [], knownPaperUrls: [], examFingerprint: null, error: '' }
    };
  }
  let state = defaultState();
  /* Persistence: localStorage is the primary store; a second key holds a rolling copy; on Android the
     native bridge also writes the same JSON to a file in app storage so progress survives WebView
     storage eviction. Load picks the newest valid copy of the three, so a corrupted write never wipes data. */
  const KEY_BAK = KEY + '_bak';
  const STORE_TAG = 'n720-state';
  let lastSavedBody = '';
  function nativeBridge() {
    const b = window.AndroidN720;
    return b && typeof b.saveState === 'function' && typeof b.loadState === 'function' ? b : null;
  }
  function unpackState(raw) {
    if (!raw) return null;
    try {
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return null;
      if (p.tag === STORE_TAG) return p.state && typeof p.state === 'object' ? { state: p.state, savedAt: Number(p.savedAt) || 0 } : null;
      if (Array.isArray(p) || !(p.chapters || p.days || p.library || p.profile || p.mocks || p.sessions)) return null;
      return { state: p, savedAt: 0 }; // legacy raw state (pre-envelope)
    } catch (e) { return null; }
  }
  function hydrateState(parsed) {
    parsed = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    const base = defaultState();
    const s = Object.assign(base, parsed);
    s.profile = Object.assign(base.profile, parsed.profile || {});
    s.profile.highYieldOnly = s.profile.highYieldOnly !== false;
    s.online = Object.assign(base.online, parsed.online || {});
    s.library = normalizeLibrary(parsed.library);
    s.plan = normalizePlan(parsed.plan);
    s.learn = normalizeLearn(parsed.learn);
    s.timer = normalizeTimer(parsed.timer);
    if (!Array.isArray(s.focusSessions)) s.focusSessions = [];
    ['chapters', 'days', 'journal'].forEach(k => { if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {}; });
    // v1 bug: errors was object-coerced on boot. Heal legacy {} / object maps back to an array.
    if (!Array.isArray(s.errors)) s.errors = s.errors && typeof s.errors === 'object' ? Object.values(s.errors).filter(e => e && typeof e === 'object' && e.topic) : [];
    if (!Array.isArray(s.notifications)) s.notifications = [];
    ['sessions', 'mocks'].forEach(k => { if (!Array.isArray(s[k])) s[k] = []; });
    if (!Array.isArray(s.online.knownPaperUrls)) s.online.knownPaperUrls = [];
    if (!Array.isArray(s.online.papers)) s.online.papers = [];
    return s;
  }
  function loadState() {
    const found = [];
    const add = (raw, src) => { const u = unpackState(raw); if (u) found.push({ state: u.state, savedAt: u.savedAt, src }); };
    try { add(localStorage.getItem(KEY), 'main'); } catch (e) { /* storage blocked */ }
    try { add(localStorage.getItem(KEY_BAK), 'backup'); } catch (e) { /* storage blocked */ }
    try { const b = nativeBridge(); if (b) add(b.loadState(), 'native'); } catch (e) { /* bridge unavailable */ }
    if (!found.length) return defaultState();
    const rank = { main: 3, native: 2, backup: 1 };
    found.sort((a, b) => b.savedAt - a.savedAt || rank[b.src] - rank[a.src]);
    return hydrateState(found[0].state);
  }
  function save() {
    let body;
    try { body = JSON.stringify(state); } catch (e) { toast('Could not save on this device. Export a backup now.', 'err'); return false; }
    if (body === lastSavedBody) return true;
    const payload = `{"tag":"${STORE_TAG}","savedAt":${Date.now()},"state":${body}}`;
    let ok = false, lsOk = true;
    try { localStorage.setItem(KEY, payload); } catch (e) { lsOk = false; }
    if (lsOk) {
      ok = true;
      try { localStorage.setItem(KEY_BAK, payload); } catch (e) { try { localStorage.removeItem(KEY_BAK); } catch (_) {} }
    } else {
      // Main write failed (usually quota): free the rolling copy, retry main; if the state is still too big, keep the newest copy in the backup key.
      try { localStorage.removeItem(KEY_BAK); localStorage.setItem(KEY, payload); ok = true; }
      catch (e) { try { localStorage.setItem(KEY_BAK, payload); ok = true; } catch (_) {} }
    }
    const b = nativeBridge();
    if (b) { try { if (b.saveState(payload) !== false) ok = true; } catch (e) { /* localStorage remains the store */ } }
    if (!ok) { toast('Could not save on this device. Export a backup now.', 'err'); return false; }
    lastSavedBody = body;
    const el = $('#savedBadge'); if (el) { const d = new Date(); el.textContent = `Saved ${pad(d.getHours())}:${pad(d.getMinutes())}`; }
    return true;
  }
  state = loadState();
  save(); // heal a recovered or legacy copy straight away and initialise storage on first run
  function cs(id) {
    if (!state.chapters[id]) state.chapters[id] = defaultChapter();
    const c = state.chapters[id];
    if (!c.rev) c.rev = { stage: 0, next: null, last: null };
    if (!c.years) c.years = {};
    if (!c.ncert) c.ncert = { read: false, back: false };
    return c;
  }
  function csPeek(id) { return state.chapters[id] || defaultChapter(); }
  function ensureDay(date) {
    if (!state.days[date]) state.days[date] = defaultDay();
    const d = state.days[date];
    if (!d.blocks) d.blocks = {};
    if (!d.habits) d.habits = { ncert: false, pyq: false, errors: false, sleep: false };
    return d;
  }
  function dayTemplate(date) { return weekdayIdx(date) === 0 ? DATA.daily.sunday : DATA.daily.blocks; }
  function dayHours(date) {
    const d = state.days[date]; if (!d) return 0;
    const tpl = dayTemplate(date); let h = 0;
    tpl.forEach(b => { if (d.blocks && d.blocks[b.id]) h += b.hours; });
    return h + (Number(d.extraMin) || 0) / 60;
  }

  /* ---------- adaptive study plan ----------
     The plan is derived, not fixed: pending chapters (S-band only while High-yield is ON) are
     re-spread over the remaining days every time you open the app. Miss a day or a chapter and
     it stays at the front of the queue with a "carried over" label; the daily pace rises up to
     the cap. If the remaining days cannot fit everything, lower-priority chapters are explicitly
     marked as overflow instead of creating a fake backlog. */
  function ensurePlanState() {
    if (!state.plan || typeof state.plan !== 'object') state.plan = defaultPlan();
    const p = state.plan;
    if (!p.firstAssigned || typeof p.firstAssigned !== 'object' || Array.isArray(p.firstAssigned)) p.firstAssigned = {};
    if (!p.doneOn || typeof p.doneOn !== 'object' || Array.isArray(p.doneOn)) p.doneOn = {};
    return p;
  }
  function interleaveSubjects(list) {
    const buckets = SUBJECTS.map(s => list.filter(c => c.subject === s).sort((a, b) => b.avg - a.avg || a.title.localeCompare(b.title)));
    const out = []; let more = true;
    for (let i = 0; more; i++) { more = false; buckets.forEach(b => { if (b[i]) { out.push(b[i]); more = true; } }); }
    return out;
  }
  function planPool() {
    const hy = state.profile.highYieldOnly !== false;
    return CHAPTERS.filter(c => !hy || c.priority === 'S');
  }
  function planPending(pool) {
    const pending = (pool || planPool()).filter(c => csPeek(c.id).status === 0);
    return ['S', 'A', 'B'].flatMap(band => interleaveSubjects(pending.filter(c => c.priority === band)));
  }
  function planDeadline(today) {
    const target = state.profile.targetDate || DATA.meta.targetDate;
    const taper = addDays(target, -14);
    const firstMilestone = DATA.phases[0] && DATA.phases[0].end ? DATA.phases[0].end : taper;
    if (today <= firstMilestone) return firstMilestone < taper ? firstMilestone : taper;
    return addDays(target, -1);
  }
  function planCapacity(today) {
    const pool = planPool(), pending = planPending(pool);
    const deadline = planDeadline(today);
    const span = Math.max(1, daysBetween(today, deadline) + 1);
    const cap = state.profile.highYieldOnly !== false ? 2 : 3;
    const pace = pending.length ? clamp(Math.ceil(pending.length / span), 1, cap) : 0;
    const feasible = Math.min(pending.length, pace * span);
    return { pool, pending, deadline, span, cap, pace, feasible, overflow: Math.max(0, pending.length - feasible) };
  }
  function adaptivePlan(today = TODAY, opts = {}) {
    const x = planCapacity(today);
    const plan = ensurePlanState();
    const items = x.pending.slice(0, x.pace).map(c => {
      if (!opts.preview && !plan.firstAssigned[c.id]) plan.firstAssigned[c.id] = today;
      const from = plan.firstAssigned[c.id] || today;
      return { chapter: c, from, carriedDays: Math.max(0, daysBetween(from, today)) };
    });
    return {
      hy: state.profile.highYieldOnly !== false, poolCount: x.pool.length, doneCount: x.pool.length - x.pending.length,
      pendingCount: x.pending.length, deadline: x.deadline, span: x.span, cap: x.cap, pace: x.pace,
      feasible: x.feasible, overflow: x.overflow, items, carried: items.filter(i => i.carriedDays > 0),
      overflowChapters: x.pending.slice(x.feasible), due: revisionDue(), overdue: revisionDue(), upcoming: revisionUpcoming(3)
    };
  }
  function notePlanDay(today = TODAY) {
    const plan = ensurePlanState();
    if (!plan.seenOn) { plan.seenOn = today; plan.lastGap = 0; return 0; }
    if (today > plan.seenOn) {
      const gap = daysBetween(plan.seenOn, today);
      plan.lastGap = gap; plan.missedDays = (Number(plan.missedDays) || 0) + gap; plan.seenOn = today;
      return gap;
    }
    return 0;
  }
  function nextPlanDays(days = 5, today = TODAY) {
    // Pure preview: assumes each day's targets are completed; never mutates saved state.
    const out = []; const plan = ensurePlanState();
    let pending = planPending(planPool());
    const cap = state.profile.highYieldOnly !== false ? 2 : 3;
    for (let i = 0; i < days; i++) {
      const d = addDays(today, i);
      const span = Math.max(1, daysBetween(d, planDeadline(d)) + 1);
      const pace = pending.length ? clamp(Math.ceil(pending.length / span), 1, cap) : 0;
      const take = pending.slice(0, pace);
      out.push({ date: d, pace, pendingBefore: pending.length, items: take.map(c => ({ chapter: c, carriedDays: i === 0 && plan.firstAssigned[c.id] ? Math.max(0, daysBetween(plan.firstAssigned[c.id], d)) : 0 })) });
      pending = pending.slice(take.length);
    }
    return out;
  }

  /* ---------- derived metrics ---------- */
  function getPhase() {
    const phases = DATA.phases;
    for (let i = 0; i < phases.length; i++) {
      const p = phases[i];
      if (TODAY >= p.start && TODAY <= p.end) {
        const len = daysBetween(p.start, p.end) + 1, day = daysBetween(p.start, TODAY) + 1;
        return { phase: p, index: i, day, len, pct: pct(day, len), state: 'active' };
      }
    }
    if (TODAY < phases[0].start) return { phase: phases[0], index: 0, day: 0, len: daysBetween(phases[0].start, phases[0].end) + 1, pct: 0, state: 'upcoming' };
    const last = phases[phases.length - 1];
    return { phase: last, index: phases.length - 1, day: daysBetween(last.start, last.end) + 1, len: daysBetween(last.start, last.end) + 1, pct: 100, state: 'done' };
  }
  function daysLeft() { return Math.max(0, daysBetween(TODAY, state.profile.targetDate || DATA.meta.targetDate)); }
  function learnedCount() { return CHAPTERS.filter(c => csPeek(c.id).status > 0).length; }
  function weightedMastery() {
    const total = CHAPTERS.reduce((a, c) => a + c.marks, 0);
    const prog = [0, 0.55, 0.82, 1];
    const got = CHAPTERS.reduce((a, c) => a + c.marks * prog[clamp(csPeek(c.id).status, 0, 3)], 0);
    return pct(got, total);
  }
  function pyqCoverage() {
    let cover = 0, pool = 0;
    CHAPTERS.forEach(c => { pool += c.pool; const st = csPeek(c.id); ['2022', '2023', '2024', '2025', '2026'].forEach(y => { if (st.years && st.years[y]) cover += c.avg; }); });
    return { cover, pool, pct: pct(cover, pool) };
  }
  function pyqCoveredCount() { return Math.round(pyqCoverage().cover); }
  function mockStats() {
    const ms = state.mocks.slice().sort((a, b) => a.date.localeCompare(b.date));
    if (!ms.length) return { n: 0, avg: 0, best: 0, last: 0, avgPct: 0, bestPct: 0 };
    const totals = ms.map(m => Number(m.phy) + Number(m.chem) + Number(m.bio));
    const avg = totals.reduce((a, b) => a + b, 0) / totals.length;
    return { n: ms.length, avg, best: Math.max(...totals), last: totals[totals.length - 1], avgPct: pct(avg, 720), bestPct: pct(Math.max(...totals), 720) };
  }
  function study7() { let h = 0; for (let i = 6; i >= 0; i--) h += dayHours(addDays(TODAY, -i)); return h; }
  function readiness() {
    const mastery = weightedMastery(), pyqC = pyqCoverage().pct, mock = mockStats().avgPct, consistency = pct(study7(), 7 * state.profile.dailyGoal);
    const score = Math.round(0.35 * mastery + 0.25 * pyqC + 0.25 * mock + 0.15 * consistency);
    const band = score >= 85 ? 'Peak form' : score >= 70 ? 'On track' : score >= 50 ? 'Building' : 'Foundation';
    return { score, band, parts: [['Syllabus mastery', mastery, 35], ['PYQ coverage', pyqC, 25], ['Mock average', mock, 25], ['7-day consistency', consistency, 15]] };
  }
  function revisionDue() { return CHAPTERS.filter(c => { const st = csPeek(c.id); return st.status > 0 && st.rev && st.rev.next && st.rev.next <= TODAY; }).sort((a, b) => csPeek(a.id).rev.next.localeCompare(csPeek(b.id).rev.next)); }
  function revisionUpcoming(days = 7) {
    const end = addDays(TODAY, days);
    return CHAPTERS.filter(c => { const st = csPeek(c.id); return st.status > 0 && st.rev && st.rev.next && st.rev.next > TODAY && st.rev.next <= end; }).sort((a, b) => csPeek(a.id).rev.next.localeCompare(csPeek(b.id).rev.next));
  }
  function revisionOverdueDays(ch) { return Math.max(0, -daysBetween(TODAY, csPeek(ch.id).rev.next)); }
  function markRevised(id) {
    const c = cs(id), stage = Math.min((c.rev.stage || 0) + 1, REV_INTERVALS.length - 1);
    c.rev.stage = stage; c.rev.last = TODAY; c.rev.next = addDays(TODAY, REV_INTERVALS[Math.min(stage, REV_INTERVALS.length - 1)]);
    if (c.status < 2) c.status = 2;
    if (stage >= REV_INTERVALS.length - 1 && c.status < 3) c.status = 3;
    return c.rev.next;
  }
  function studyStreak() {
    let n = 0; let d = TODAY;
    const has = date => dayHours(date) > 0 || state.sessions.some(s => s.date === date) || state.mocks.some(m => m.date === date) || !!(state.journal[date] && Object.keys(state.journal[date]).length);
    if (!has(d)) d = addDays(d, -1);
    for (let i = 0; i < 3650; i++) { if (has(d)) { n++; d = addDays(d, -1); } else break; }
    return n;
  }
  function sessionStats() {
    const q = state.sessions.reduce((a, s) => a + (Number(s.questions) || 0), 0);
    const c = state.sessions.reduce((a, s) => a + (Number(s.correct) || 0), 0);
    return { q, c, acc: q ? Math.round((c / q) * 100) : 0 };
  }
  function openErrors() { return state.errors.filter(e => !e.resolved); }
  function journalStreak() {
    let n = 0, d = TODAY;
    const has = date => { const j = state.journal[date]; return j && [j.wins, j.learned, j.struggle, j.tomorrow].some(v => v && String(v).trim()); };
    if (!has(d)) d = addDays(d, -1);
    for (let i = 0; i < 3650; i++) { if (has(d)) { n++; d = addDays(d, -1); } else break; }
    return n;
  }

  /* ---------- modal, toast, confirm ---------- */
  let lastFocus = null;
  function openModal(html, cls = '') {
    lastFocus = document.activeElement;
    const root = $('#modalRoot');
    root.innerHTML = `<div class="modal-back" data-close="1"><div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div></div>`;
    document.body.style.overflow = 'hidden';
    const first = root.querySelector('button, input, select, textarea, a'); if (first) setTimeout(() => first.focus(), 30);
  }
  function closeModal() {
    const root = $('#modalRoot'); if (!root.innerHTML) return;
    root.innerHTML = ''; document.body.style.overflow = '';
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }
  function confirmDialog(title, body, label, onYes, danger = true) {
    openModal(`<div class="modal-head"><div><div class="eyebrow">Please confirm</div><h2>${esc(title)}</h2></div><button class="close-x" data-close="1" aria-label="Close">${ic('close')}</button></div>
      <div class="modal-body"><p style="font-size:13.5px;color:var(--ink-2);line-height:1.55">${body}</p></div>
      <div class="modal-foot"><button class="btn" data-close="1">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" id="confirmYes">${esc(label)}</button></div>`, 'narrow');
    $('#confirmYes').addEventListener('click', () => { closeModal(); onYes(); });
  }
  function toast(msg, type = 'ok') {
    const wrap = $('#toastWrap'); if (!wrap) return;
    const el = document.createElement('div'); el.className = `toast ${type === 'err' ? 'err' : ''}`;
    el.innerHTML = `${ic(type === 'err' ? 'alert' : 'check')}<span>${esc(msg)}</span>`;
    wrap.appendChild(el); setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; el.style.transition = 'all .25s'; setTimeout(() => el.remove(), 260); }, 2800);
  }

  /* ---------- notifications ---------- */
  function pushNotif(id, type, title, body, tab) {
    if (state.notifications.some(n => n.id === id)) return false;
    state.notifications.unshift({ id, type, title, body, tab, time: new Date().toISOString(), read: false });
    state.notifications = state.notifications.slice(0, 60);
    // Mirror fresh reminders to the Android notification tray when available.
    try { if (window.AndroidN720 && typeof window.AndroidN720.notify === 'function') window.AndroidN720.notify(title, body); } catch (e) { /* optional */ }
    return true;
  }
  function syncSmartNotifications() {
    notePlanDay();
    const ap = adaptivePlan(TODAY);
    if (ap.carried.length) {
      const names = ap.carried.slice(0, 2).map(x => x.chapter.title).join(', ');
      pushNotif(`carry-${TODAY}`, 'system', `${ap.carried.length} chapter${ap.carried.length > 1 ? 's' : ''} moved into today`, `${names}${ap.carried.length > 2 ? ' + more' : ''} stayed at the top of your queue. Your plan re-spread the rest automatically — nothing is lost.`, 'today');
    }
    if (ap.overflow > 0) pushNotif(`overflow-${TODAY}`, 'system', `Plan trimmed to stay achievable`, `${ap.overflow} lower-priority chapter${ap.overflow > 1 ? 's are' : ' is'} beyond the remaining days at ${ap.cap} new chapters/day. Focus on the scheduled ones first.`, 'course');
    const due = revisionDue().length;
    if (due > 0) pushNotif(`rev-${TODAY}`, 'revision', `${due} revision${due > 1 ? 's' : ''} due today`, 'Clear overdue revisions before starting a new theory block. The 1–3–7–15–30-day ladder protects what you already learned.', 'revision');
    const ph = getPhase();
    if (ph.state === 'active') pushNotif(`phase-${ph.phase.id}`, 'phase', `Phase ${ph.phase.id} · ${ph.phase.name} is live`, ph.phase.goal, 'plan');
    const dl = daysLeft();
    [100, 50, 30, 14, 7, 3, 1].forEach(n => { if (dl === n) pushNotif(`days-${n}-${state.profile.targetDate}`, 'countdown', `${n} day${n > 1 ? 's' : ''} to NEET UG 2027`, n <= 7 ? 'Taper mode: revise your own notes, re-solve PYQs and protect sleep. No new topics.' : 'Check your phase targets and adjust this week’s three priorities.', n <= 7 ? 'plan' : 'today'); });
    const totalH = dayTemplate(TODAY).reduce((a, b) => a + b.hours, 0);
    const d = state.days[TODAY];
    if (d && d.blocks && dayTemplate(TODAY).every(b => d.blocks[b.id]) && dayHours(TODAY) >= totalH * 0.9) pushNotif(`done-${TODAY}`, 'streak', 'Full route complete today', `${hm(dayHours(TODAY))} logged. Close the books, write three lines in the journal, and sleep.`, 'journal');
    const lc = learnedCount();
    [20, 40, 60, 80].forEach(n => { if (lc >= n) pushNotif(`learned-${n}`, 'milestone', `${n} of 81 chapters learned`, 'Keep the PYQ coverage moving with the theory — don’t let coverage run ahead of practice.', 'syllabus'); });
    if (state.notifications.length === 0) pushNotif('welcome', 'system', 'Your Sakura study plan is ready', 'Open Today for the one lesson to do now. Everything works offline and saves on this device automatically. Approach has the thinking method, solved examples, playbooks and interactive diagrams.', 'today');
  }
  function unreadCount() { return state.notifications.filter(n => !n.read).length; }
  function openNotifications() {
    const list = state.notifications.slice(0, 40);
    const body = list.length ? `<div class="notif-list">${list.map(n => `<div class="notif-item ${n.read ? '' : 'unread'}">
        <span class="n-dot"></span>
        <div><div class="n-title">${esc(n.title)}</div><div class="n-body">${esc(n.body)}</div></div>
        <div style="text-align:right"><div class="n-time">${timeAgo(n.time)}</div>${n.tab ? `<button class="btn xs" style="margin-top:6px" data-notif-go="${esc(n.tab)}" data-notif-id="${esc(n.id)}">Open</button>` : ''}</div>
      </div>`).join('')}</div>` : `<div class="empty">${ic('bell')}<strong>All quiet</strong><p>Reminders about revisions, mocks, milestones and NTA updates will appear here.</p></div>`;
    openModal(`<div class="modal-head"><div><div class="eyebrow">Inbox</div><h2>Notifications</h2><p class="muted" style="font-size:12px;margin-top:4px">In-app reminders generated on this device. No server or push account needed.</p></div><button class="close-x" data-close="1" aria-label="Close">${ic('close')}</button></div>
      <div class="modal-body">${body}</div>
      <div class="modal-foot"><button class="btn sm" id="clearNotifs" ${list.length ? '' : 'disabled'}>Clear read</button><button class="btn primary sm" id="markAllRead" ${list.length ? '' : 'disabled'}>Mark all read</button></div>`, 'wide');
    $('#markAllRead')?.addEventListener('click', () => { state.notifications.forEach(n => n.read = true); save(); closeModal(); refresh(); toast('All notifications marked read'); });
    $('#clearNotifs')?.addEventListener('click', () => { state.notifications = state.notifications.filter(n => !n.read); save(); closeModal(); refresh(); });
    $$('[data-notif-go]', $('#modalRoot')).forEach(b => b.addEventListener('click', () => { const n = state.notifications.find(x => x.id === b.dataset.notifId); if (n) n.read = true; save(); closeModal(); navigate(b.dataset.notifGo); }));
  }
  function timeAgo(iso) {
    const diff = Math.max(0, Date.now() - new Date(iso).getTime());
    const m = Math.floor(diff / 60000); if (m < 1) return 'now'; if (m < 60) return `${m}m ago`; const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`; return `${Math.floor(h / 24)}d ago`;
  }
  function updateNotifBadge() {
    const n = unreadCount(), dot = $('#notifDot'); if (!dot) return;
    dot.textContent = n > 9 ? '9+' : String(n); dot.classList.toggle('hidden', n === 0);
    const qDue = revisionDue().length, fDue = window.NEET && window.NEET.flashDueCount ? window.NEET.flashDueCount() : 0, due = qDue + fDue;
    const nav = $('#navDueCount'); if (nav) { nav.textContent = due > 99 ? '99+' : due; nav.classList.toggle('hidden', due === 0); nav.title = `${qDue} chapter revision${qDue === 1 ? '' : 's'} + ${fDue} flashcard${fDue === 1 ? '' : 's'} due`; }
  }

  /* ---------- theme, routing, topbar ---------- */
  const TABS = { today: 'Today', course: 'Course', bank: 'Question Bank', approach: 'Approach', library: 'Library', plan: 'Plan', syllabus: 'Syllabus', journal: 'Journal', pyq: 'Practice', playbook: 'Approach', mocks: 'Mocks', revision: 'Revision', sources: 'Research' };
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme === 'dark' ? 'dark' : 'light');
    const dark = state.theme === 'dark';
    $$('.theme-ico').forEach(el => el.innerHTML = `<use href="#i-${dark ? 'sun' : 'moon'}"/>`);
    $$('.theme-txt').forEach(el => el.textContent = dark ? 'Light mode' : 'Dark mode');
  }
  function toggleTheme() { state.theme = state.theme === 'dark' ? 'light' : 'dark'; applyTheme(); save(); }
  function currentTab() { const h = location.hash.replace('#', ''); return TABS[h] ? h : 'today'; }
  function navigate(tab) { if (!TABS[tab]) tab = 'today'; if (location.hash === '#' + tab) { closeModal(); refresh(); } else location.hash = tab; }
  function updateTopbar() {
    const tab = currentTab();
    const activeTab = tab === 'playbook' ? 'approach' : tab;
    $$('.rail button[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === activeTab));
    const ct = $('#crumbTab'); if (ct) ct.textContent = TABS[tab];
    const cd = $('#crumbDate'); if (cd) cd.textContent = fmtDate(TODAY);
    const tc = $('#topCount'); if (tc) tc.textContent = daysLeft();
    updateNotifBadge(); updateNetStatus();
  }
  function refresh(keepScroll = true) {
    syncSmartNotifications(); save();
    const y = window.scrollY; updateTopbar(); if (window.NEET && window.NEET.renderView) window.NEET.renderView(); if (keepScroll) window.scrollTo(0, y);
  }
  function updateNetStatus() {
    const on = navigator.onLine !== false;
    const chip = $('#netChip'), txt = $('#netChipText'), rail = $('#railNet');
    if (chip) { chip.classList.toggle('offline', !on); chip.title = on ? 'Online: NTA updates and downloads available. Everything else works offline.' : 'Offline: all features except live NTA check and web downloads work.'; }
    if (txt) txt.textContent = on ? 'Online' : 'Offline';
    if (rail) rail.innerHTML = `<span class="dot" style="${on ? '' : 'background:#e17f67'}"></span><span>${on ? 'Online · local-first' : 'Offline · local-only'}</span>`;
  }
  function applyThemeIcons() { $$('#themeBtnRail use, #themeBtnTop use').forEach(u => { u.setAttribute('href', state.theme === 'dark' ? '#i-sun' : '#i-moon'); }); const sp = $('#themeBtnRail span'); if (sp) sp.textContent = state.theme === 'dark' ? 'Light mode' : 'Dark mode'; }

  /* ---------- downloads / backup ---------- */
  function downloadFile(name, content, mime = 'application/json') {
    // Android WebView bridge saves into Downloads/Sakura (or the app Download folder on API 26-28) and returns the path.
    if (window.AndroidN720 && typeof window.AndroidN720.saveTextFile === 'function') {
      try {
        const res = window.AndroidN720.saveTextFile(name, String(content), mime);
        if (typeof res === 'string' && res) { toast('Saved to ' + res); return true; }
        if (res === true) { toast('Saved ' + name); return true; }
        toast('Could not save ' + name + ' on this device. Open the web app to download it.', 'err'); return false;
      } catch (e) { toast('Could not save ' + name + ' on this device.', 'err'); return false; }
    }
    const blob = new Blob([content], { type: mime }); const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return true;
  }
  function exportBackup() {
    const data = Object.assign({}, state, { exportedAt: new Date().toISOString(), app: 'Sakura · NEET UG 2027', appVersion: APP_VERSION });
    if (downloadFile(`sakura-backup-${TODAY}.json`, JSON.stringify(data, null, 2))) toast('Backup saved. Keep it safe; restore from Research → Backup.');
  }
  function saveAppCopy() {
    try {
      const clone = document.documentElement.cloneNode(true);
      const v = clone.querySelector('#view'); if (v) v.innerHTML = '';
      const mr = clone.querySelector('#modalRoot'); if (mr) mr.innerHTML = '';
      const tw = clone.querySelector('#toastWrap'); if (tw) tw.innerHTML = '';
      clone.setAttribute('data-theme', state.theme === 'dark' ? 'dark' : 'light');
      if (downloadFile('sakura-app-shell.html', '<!doctype html>\n' + clone.outerHTML, 'text/html')) toast('App shell saved. It needs the library/ folder beside it for the NCERT books; progress stays in this device’s storage.');
    } catch (e) { toast('Could not create app copy in this browser.', 'err'); }
  }
  function importBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(String(reader.result));
        if (!obj || typeof obj !== 'object' || (!obj.chapters && !obj.mocks && !obj.sessions && !obj.profile)) throw new Error('Not a Sakura backup');
        confirmDialog('Replace all local data?', 'This will overwrite every chapter status, journal entry, mock, PYQ log and setting on this device with the backup file. Export your current data first if unsure.', 'Import & replace', () => {
          const keep = state.theme;
          state = hydrateState(obj);
          state.theme = keep;
          syncSmartNotifications(); save(); applyTheme(); applyThemeIcons(); refresh(false); toast('Backup restored');
        });
      } catch (e) { toast('Invalid backup file: ' + e.message, 'err'); }
    };
    reader.readAsText(file);
  }
  function resetAll() {
    confirmDialog('Reset everything?', 'This permanently removes all progress on this device: chapter status, revisions, journal, mocks, PYQs, error log, notifications and cached NTA info. There is no undo unless you exported a backup.', 'Erase all data', () => {
      const theme = state.theme; state = defaultState(); state.theme = theme; state.notifications = []; syncSmartNotifications(); save(); applyTheme(); applyThemeIcons(); refresh(false); toast('All local data reset');
    });
  }

  /* ---------- global click / key handlers ---------- */
  document.addEventListener('click', e => {
    // If the clicked node was replaced by a re-render inside its own handler, ignore the stale bubble.
    if (e.target && e.target.isConnected === false) return;
    const closer = e.target.closest('[data-close]');
    if (closer) {
      // A click inside the modal panel must not close it just because the backdrop is a [data-close] ancestor.
      if (closer.classList.contains('modal-back') && e.target !== closer) { /* fall through to other actions */ }
      else { e.preventDefault(); closeModal(); return; }
    }
    const nav = e.target.closest('.rail button[data-tab]');
    if (nav) { e.preventDefault(); navigate(nav.dataset.tab); return; }
    const themeBtn = e.target.closest('#themeBtnRail, #themeBtnTop'); if (themeBtn) { toggleTheme(); return; }
    if (e.target.closest('#printBtn')) { window.print(); return; }
    if (e.target.closest('#backupBtn')) { exportBackup(); return; }
    if (e.target.closest('#notifBtn')) { openNotifications(); return; }
    const actEl = e.target.closest('[data-action]');
    if (actEl) {
      const action = actEl.dataset.action, id = actEl.dataset.id;
      if (action === 'open-chapter') { e.preventDefault(); if (window.NEET.openChapter) window.NEET.openChapter(id); return; }
      if (action === 'toggle-year') { e.preventDefault(); e.stopPropagation(); toggleYear(id, actEl.dataset.year); return; }
      if (action === 'review-chapter') { e.preventDefault(); const next = markRevised(id); save(); refresh(); toast(`${byId.get(id).title} revised · next check ${fmtShort(next)}`); return; }
      if (action === 'mark-learned') { e.preventDefault(); markLearned(id); return; }
      if (action === 'journal-edit') { e.preventDefault(); journalSelected = actEl.dataset.date; navigate('journal'); return; }
      if (action === 'journal-delete') { e.preventDefault(); const date = actEl.dataset.date; confirmDialog('Delete this journal entry?', `The entry for ${fmtDate(date)} will be removed from this device.`, 'Delete entry', () => { delete state.journal[date]; save(); refresh(); toast('Journal entry deleted'); }); return; }
      if (action === 'error-toggle') { e.preventDefault(); const err = state.errors.find(x => x.id === id); if (err) { err.resolved = !err.resolved; save(); refresh(); } return; }
      if (action === 'error-delete') { e.preventDefault(); confirmDialog('Delete this error-log item?', 'It will be removed from your revision record.', 'Delete item', () => { state.errors = state.errors.filter(x => x.id !== id); save(); refresh(); }); return; }
      if (action === 'session-delete') { e.preventDefault(); confirmDialog('Delete this PYQ session?', 'The logged session will be removed; chapter year ticks are not changed automatically.', 'Delete session', () => { state.sessions = state.sessions.filter(x => x.id !== id); save(); refresh(); }); return; }
      if (action === 'mock-delete') { e.preventDefault(); confirmDialog('Delete this mock?', 'The mock score and trend point will be removed.', 'Delete mock', () => { state.mocks = state.mocks.filter(x => x.id !== id); save(); refresh(); }); return; }
      if (action === 'block') { return; }
      if (action === 'open-ncert') { e.preventDefault(); if (window.NEET.openNCERTFor) window.NEET.openNCERTFor(actEl.dataset.chapter, actEl.dataset.key); return; }
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if ($('#modalRoot').innerHTML) closeModal(); }
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { const s = $('#sylSearch') || $('#pbSearch') || $('#journalSearch') || $('#libSearch'); if (s) { e.preventDefault(); s.focus(); } }
    if (window.NEET && window.NEET.libKey) window.NEET.libKey(e);
  });
  window.addEventListener('online', () => { updateNetStatus(); toast('Back online — NTA update check is available in Research'); });
  window.addEventListener('offline', () => { updateNetStatus(); toast('Offline — everything still works; changes are saved locally'); });
  window.addEventListener('hashchange', () => { closeModal(); updateTopbar(); if (window.NEET && window.NEET.renderView) window.NEET.renderView(); window.scrollTo(0, 0); });

  function toggleYear(id, year) {
    const c = cs(id), y = String(year); c.years[y] = !c.years[y];
    if (c.years[y] && c.status === 0) { c.status = 1; if (!c.rev.next) { c.rev.stage = 1; c.rev.next = addDays(TODAY, 1); c.rev.last = TODAY; } }
    syncSmartNotifications(); save(); refresh();
  }
  function markLearned(id) {
    const ch = byId.get(id); if (!ch) return;
    const c = cs(id);
    if (c.status === 0) c.status = 1;
    if (!c.rev.next) { c.rev.stage = 1; c.rev.last = TODAY; c.rev.next = addDays(TODAY, 1); }
    ensurePlanState().doneOn[id] = TODAY;
    syncSmartNotifications(); save(); refresh();
    toast(`${ch.title} · learned. Revision check ${fmtShort(c.rev.next)}`);
  }

  /* expose internals for view modules */
  window.NEET = {
    DATA, CHAPTERS, byId, SUBJECTS, STATUS, REV_INTERVALS, APP_VERSION, KEY,
    $, $$, esc, fmt, clamp, pct, hm, ic, uid, sortChapters, pad, dstr, parseDate, addDays, daysBetween, fmtDate, fmtShort, weekdayIdx, TODAY,
    get state() { return state; }, set state(v) { state = v; }, save, cs, csPeek, ensureDay, dayTemplate, dayHours, getPhase, daysLeft, learnedCount, weightedMastery, pyqCoverage, pyqCoveredCount, mockStats, study7, readiness, revisionDue, revisionUpcoming, revisionOverdueDays, markRevised, studyStreak, sessionStats, openErrors, journalStreak,
    planFor: adaptivePlan, planDays: nextPlanDays, planCapacity, notePlanDay, planPool, planPending, planDeadline, markLearned, hydrateState, cs,
    openModal, closeModal, confirmDialog, toast, pushNotif, syncSmartNotifications, unreadCount, openNotifications, timeAgo, updateNotifBadge,
    applyTheme, applyThemeIcons, toggleTheme, currentTab, navigate, updateTopbar, refresh, updateNetStatus,
    downloadFile, exportBackup, saveAppCopy, importBackup, resetAll, toggleYear,
    get journalSelected() { return journalSelected; }, set journalSelected(v) { journalSelected = v; },
    renderView: () => {}, // replaced in boot
    get F() { return F; }, get filters() { return F; }
  };
  let journalSelected = TODAY;
  const F = {
    syl: { q: '', subject: 'All', status: 'All', prio: 'All', sort: 'avg' },
    sylMode: 'chapters',
    pyq: { subject: 'All', sort: 'avg' },
    pb: { subject: 'All', q: '', tab: 'concepts' },
    ap: { tab: 'method', subject: 'All', q: '' },
    plan: { tab: 'roadmap' },
    err: { show: 'open' },
    bank: { subject: 'All', chapter: '' }
  };
})();

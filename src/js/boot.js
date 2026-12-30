/* Boot: router, theme, initial render */
(function () {
  'use strict';
  const N = window.NEET;
  const { $, $$, syncSmartNotifications, updateTopbar, updateNetStatus, applyTheme, applyThemeIcons } = N;

  const RENDER = {
    today: () => N.renderToday(),
    course: () => N.renderCourse(),
    bank: () => N.renderBank ? N.renderBank() : N.navigate('library'),
    plan: () => N.renderPlan(),
    syllabus: () => N.renderSyllabus(),
    journal: () => N.renderJournal(),
    pyq: () => N.renderPYQ(),
    approach: () => N.renderApproach ? N.renderApproach() : N.renderPlaybook(),
    playbook: () => N.renderApproach ? N.renderApproach() : N.renderPlaybook(),
    mocks: () => N.renderMocks(),
    revision: () => N.renderRevision(),
    sources: () => N.renderSources(),
    library: () => { if (N.renderLibrary) N.renderLibrary(); else $('#view').innerHTML = '<div class="empty"><strong>Library is not built yet.</strong></div>'; },
  };

  N.renderView = function () {
    const tab = N.currentTab();
    try {
      (RENDER[tab] || RENDER.today)();
    } catch (e) {
      // A view error should never blank the app.
      console.error('View error', tab, e);
      $('#view').innerHTML = `<div class="card card-pad"><h2 class="serif" style="font-size:24px">This screen hit an error.</h2>
        <p class="muted" style="margin:8px 0 12px">Your data is safe on this device. Try switching tabs or reloading the app. Error: ${N.esc(e && e.message ? e.message : String(e))}</p>
        <button class="btn primary" onclick="location.hash='today';location.reload()">Reload app</button></div>`;
    }
  };

  function boot() {
    applyTheme(); applyThemeIcons();
    if (N.learn && N.learn.learnInit) N.learn.learnInit();
    syncSmartNotifications();
    N.save();
    updateTopbar(); updateNetStatus(); N.renderView();
    const saved = $('#savedBadge'); if (saved) saved.textContent = 'Saved locally';
    // Ask the browser to keep this origin's storage (web preview / PWA). Android already mirrors state to a private file.
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* optional */ }
    // If the calendar day rolls over while the app is open, reload once so "Today" stays true.
    setInterval(() => { if (N.dstr(new Date()) !== N.TODAY) location.reload(); }, 60000);
    // Focus timer: one tick per second; only a phase/state change needs a re-render.
    setInterval(() => {
      if (!N.timer) return;
      const r = N.timer.tick();
      if (r && r.changed) { if (N.refresh) N.refresh(false); else N.timer.updateDom(); }
      else N.timer.updateDom();
    }, 1000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || !N.timer) return;
      N.timer.sync();
      const r = N.timer.tick();
      if (r && r.changed) N.refresh(false); else N.timer.updateDom();
    });
    window.addEventListener('pagehide', () => { if (N.timer) N.timer.sync(); });
    // Make the file input label keyboard-activatable everywhere
    document.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('label[role="button"]')) { e.preventDefault(); const id = e.target.getAttribute('for'); const el = id && document.getElementById(id); if (el) el.click(); }
    });
    window.addEventListener('beforeprint', () => { $$('#view details').forEach(d => d.open = true); });
    // Very light scroll parallax for the decorative layers (disabled when the user prefers reduced motion).
    try {
      if (!window.matchMedia || !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        let syRaf = 0;
        window.addEventListener('scroll', () => {
          if (syRaf) return;
          syRaf = requestAnimationFrame(() => { syRaf = 0; document.documentElement.style.setProperty('--sy', String(Math.min(window.scrollY || 0, 900))); });
        }, { passive: true });
      }
    } catch (e) { /* optional */ }
    // Installable web app: the service worker caches the shell and every library item you open.
    // It only exists over http(s); the Android APK and a saved local index.html skip this silently.
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

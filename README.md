# Sakura — NEET UG 2027 Command Center

Sakura is an offline-first study cockpit for NEET UG 2027: 81-chapter PYQ board, 10 NCERT textbooks in a reader with highlights and sticky notes, 650 flashcards, 150 MCQs, an 18-week question-practice plan, and 8 interactive concept simulators. No account, no server, no CDN — every feature works with the network off.

**Exam target:** 2 May 2027 (NTA indicative date at build time; editable in the app).

## Get it

| | |
|---|---|
| **Web app (installable / works offline)** | https://saizoxo.github.io/ghn720/ |
| **Android APK (latest CI build)** | https://github.com/saizoxo/ghn720/releases/download/apk-latest/Sakura-debug.apk |
| **Source** | https://github.com/saizoxo/ghn720 |

- **Web:** open the Pages link, then use the browser menu → *Install app* (it is a PWA: the service worker caches the app shell and each library chapter/page as you open it, so it keeps working offline). For a no-install offline copy, *Save page as* → complete webpage — `index.html` needs only the sibling `library/` folder.
- **Android (launcher name “Sakura”):** open the APK link on the phone, allow *Install unknown apps* for the browser, and install. The file is `Sakura-debug.apk`, a debug-signed build produced by GitHub Actions on every push (min Android 8.0 / API 26). It is large (~115 MB) because all 1,753 NCERT pages are bundled for offline reading.

## What is inside

| Area | Details |
|---|---|
| **Today** | 10-hour daily template, today's blocks, habits, streak and readiness. |
| **Library** | 10 NCERT books (Class 11 & 12, reprint 2026-27), 87 chapter/answer entries, 1,753 page images; search, zoom, bookmarks, mark-finished, highlights (4 colours), sticky notes, make-a-flashcard-from-highlight. |
| **Flashcards** | **650 cards** — 91 curated, 162 auto focus/trap (2 per chapter), 397 authored deck cards (Physics 140, Chemistry 111, Biology 146; formula + fact cards). Every chapter has at least 7 cards. Spaced repetition (6 boxes, Again/Hard/Good/Easy), custom cards. |
| **Quiz** | 150 curated MCQs with explanations; practice mode and timed test mode; question palette, review, history, custom questions. |
| **Plan / Syllabus** | Phase plan, 18-week schedule, all 81 chapters with status, confidence, PYQ year ticks, revision dates. |
| **PYQ Lab** | 2022–2026 solved-count heatmap, 2016–2026 exam timeline, **10–15 year lens** (what the record can and cannot say), **chapter-wise frequency + subtopic lens** (frequently tested subtopics and lower-frequency areas still in the 2026 syllabus), session log. |
| **Playbook** | Three sub-tabs: **Concepts & playbooks** (20 repeated concepts + 15 subject playbooks), **Visual Lab** (8 offline simulators: projectile motion, SHM, convex lens ray diagram, photoelectric effect, VSEPR shapes, Punnett square, cardiac cycle/ECG, oxygen–haemoglobin curve), **Practice plan** (phase targets, 18-week question schedule, weekly rhythm, 16 must-practise question types, top-15 priority chapters with frequent vs lower-frequency subtopics, revision ladder, 6 rules). |
| **Mocks / Revision / Journal** | Full-mock logging out of 720, mistake log with open/resolved states and re-solve dates, daily journal and wins. |
| **Research** | Sources, evidence caveats, backup export/import, app-copy export, reset. |

## Data and persistence

- Everything is stored **on the device**; nothing is uploaded.
- **Web:** `localStorage` key `neet27_command_v2` plus a rolling copy `neet27_command_v2_bak`.
- **Android:** the same JSON is also written to the app's private file `n720-state.json` (write to `.tmp`, then atomic rename) through the `AndroidN720` bridge, and WebView DOM storage is enabled.
- On boot the app loads the **newest valid copy** of the three (main / backup / native), normalises it, and immediately re-saves. A corrupted or half-written copy is skipped instead of wiping data; pre-envelope saves migrate automatically.
- **Web offline cache:** `sw.js` pre-caches the app shell, library manifest and search index, and caches each NCERT chapter JSON and page image you open; unopened chapters on the web need one online visit first. The Android APK bundles all pages. Clearing site data removes progress, backups and the cache.
- **Backup:** Research → *Your data* → Export backup (JSON) and Import backup. On Android exports land in `Downloads/n720`.
- The only network use is the optional NTA update check and opening external source links in the browser.

## Evidence and honesty

- **NTA publishes no official chapter-wise weightage.** Chapter counts (2022–2026) are a question-by-question third-party count (Vishnu Smart Info) cross-checked against PW, ALLEN, Selfstudys and Unacademy; raw totals are 908 vs 960 nominal, so treat every cell as **±1 question**.
- **2015:** NEET was not held. **2016–2021:** per-chapter counts are not published consistently and are **not shown as numbers** here; older papers are used only as extra practice for chapters retained in the 2026 syllabus.
- **2026** uses the 21 June 2026 re-examination. **2021–2024** papers had 200 questions (10 optional per subject); **2025–2026** returned to 180 compulsory.
- The 2024 rationalised syllabus removed whole chapters; **p-Block (CHE13)** and **Practical (CHE20)** have no rationalised NCERT chapter in the bundled library. Past questions from deleted topics are outside today's syllabus.
- 138 of the 1,753 scanned pages have no usable text layer and are shown **image-only** with a notice; no text was invented.
- Subtopic "frequently tested" vs "lower-frequency" notes are study guidance from the available papers and NCERT, not an official blueprint. Nothing here guarantees a rank — verify facts against current NCERT and NTA notices.

## Build locally

Requires Python 3 (standard library only). Android needs JDK 17 and Gradle 8.7 (or Android Studio).

```bash
python3 src/tools/build_appdata.py     # regenerate src/data.js (if you edit tools/*.py or chapters_enriched.json)
python3 src/tools/gen_decks.py         # regenerate src/content/deck_*.json from src/tools/decks/*.tsv
python3 src/tools/check_decks.py       # confirm decks: parity, coverage, duplicates, no placeholders
python3 src/build.py                   # -> dist/index.html + dist/library/ + dist/.nojekyll
python3 -m http.server -d dist 8080    # open http://localhost:8080/
```

- **Web deploy:** `.github/workflows/ship.yml` rebuilds `dist/` on every push to `main` and deploys it to GitHub Pages.
- **APK:** the same workflow copies `dist/` into `android/app/src/main/assets/www/`, builds the debug APK with Gradle, and replaces the `Sakura-debug.apk` asset on the rolling `apk-latest` release.

## Layout

```
src/
  build.py                 single-file bundler (inlines CSS, data, JS, flashcards, quiz)
  template.html, app.css, data.js
  js/                      core.js, boot.js, views_*.js (today, plan, syllabus, library, pyq, lab, practice, playbook, ...)
  content/                 quiz_*.json, cards_*.json, deck_*.json (generated)
  tools/                   build_appdata.py, extra_data.py, chapters_enriched.json, gen_decks.py, check_decks.py, decks/*.tsv
  library/                 manifest.js, search.js, data/*.json, img/** (1,753 WebP pages)
  web/                     manifest.webmanifest, sw.js, icon-*.png (copied to dist root)
android/                   minimal WebView wrapper (MainActivity.java + bridge), Gradle project
.github/workflows/ship.yml Pages deploy + APK build/publish
```

## Sources

- NTA / NMC notices, syllabus and official papers (information bulletins, syllabus PDFs, 2022–2026 papers).
- NCERT textbooks, reprint 2026-27 (codes `keph1 keph2 leph1 leph2 kech1 kech2 lech1 lech2 kebo1 lebo1`).
- Third-party chapter-count cross-checks: Vishnu Smart Info (primary count), PW, ALLEN, Selfstudys, Unacademy. Full URLs and caveats are listed in the app under **Research → Sources**.

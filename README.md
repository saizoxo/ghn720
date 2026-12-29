# Sakura — NEET UG 2027

Sakura is an offline-first NEET UG 2027 study app built around one guided course. Today names the single lesson to do now; if you miss a day or a chapter it carries over and the remaining lessons are re-spread over the days left (with any overflow marked as stretch instead of piling up). Each lesson opens the offline NCERT pages, the question approach, a quick-recall card, worked examples, interactive diagrams and PYQ practice. Everything works with the network off: 10 NCERT textbooks, 650 flashcards, 502 MCQs, 81-chapter bank (worked examples + approach for every chapter), PYQ heatmap, revision ladder and mocks. No account, no server, no CDN.

**Exam target:** 2 May 2027 (NTA indicative date at build time; editable in the app).

## Get it

| | |
|---|---|
| **Web app (installable / works offline)** | https://saizoxo.github.io/ghn720/ |
| **Android APK (latest CI build)** | https://github.com/saizoxo/ghn720/releases/download/apk-latest/Sakura.apk |
| **Source** | https://github.com/saizoxo/ghn720 |

- **Web:** open the Pages link, then use the browser menu → *Install app*. It is a PWA: the service worker caches the app shell, the library index and every chapter/page you open, and drops the old cache whenever a new build is deployed. For a no-install offline copy, use Research → *Save app shell* — the saved HTML needs the sibling `library/` folder to open NCERT chapters.
- **Android (launcher name “Sakura”):** open the APK link on the phone, allow *Install unknown apps* for the browser, and install. The file `Sakura.apk` is a signed release build produced by GitHub Actions on every push (min Android 8.0 / API 26). It uses the same committed signing key each build and an increasing `versionCode`, so a newer APK updates the installed app in place without losing progress. It is large (~115 MB) because all 1,753 NCERT pages are bundled for offline reading.

## What is inside

| Area | Details |
|---|---|
| **Today** | Action-first: revision due first, then the single next lesson with its approach and a *Start lesson* button. Study blocks, habits, 7-day chart, readiness and other KPIs sit in collapsed *details* panels below. |
| **Course** | Duolingo-style roadmap of per-subject paths (done / today / next / stretch). Lesson sheet: read NCERT offline → check what is tested and the first move + trap + worked example → reveal a quick-recall card → solve PYQs → mark learned. Opens the interactive diagram, flashcards, Approach and chapter sheet directly. |
| **Library** | 10 NCERT books (Class 11 & 12, reprint 2026-27), 87 chapter/answer entries, 1,753 page images; search, zoom, bookmarks, mark-finished, highlights (4 colours), sticky notes, make-a-flashcard-from-highlight. |
| **Flashcards** | **650 cards** — 91 curated, 162 auto focus/trap (2 per chapter), 397 authored deck cards (Physics 140, Chemistry 111, Biology 146; formula + fact cards). Every chapter has at least 7 cards. Spaced repetition (6 boxes, Again/Hard/Good/Easy), custom cards. |
| **Quiz** | **502 MCQs** — 150 curated + 352 chapter-bank questions, all with explanations; every chapter has a strategy note, 2–4 worked examples and at least 4 bank MCQs; practice mode and timed test mode; question palette, review, history, custom questions. |
| **Approach** | How to think when stuck: the 4-step question routine, 16 question types each with question analysis, first move, trap and a fully worked solved example; 15 subject playbooks; 20 repeated concepts; 8 interactive Visual Lab diagrams (openable directly from any lesson). |
| **Plan / Syllabus** | Phase plan, 18-week schedule, High-yield only switch (persisted; ON = 27 S-band chapters, OFF = all 81), chapter table with status, confidence, PYQ year ticks and revision dates. |
| **PYQ Lab** | 2022–2026 solved-count heatmap, 2016–2026 exam timeline, **10–15 year lens** (what the record can and cannot say), **chapter-wise frequency + subtopic lens** (frequently tested subtopics and lower-frequency areas still in the 2026 syllabus), session log. |
| **Visual Lab** (inside Approach) | 8 offline simulators: projectile motion, SHM, convex lens ray diagram, photoelectric effect, VSEPR shapes, Punnett square, cardiac cycle/ECG, oxygen–haemoglobin curve. Practice plan (phase targets, 18-week schedule, 16 question types, revision ladder) remains available under the legacy playbook data and in Plan. |
| **Mocks / Revision / Journal** | Full-mock logging out of 720, mistake log with open/resolved states and re-solve dates, daily journal and wins. |
| **Research** | Sources, evidence caveats, backup export/import, app-copy export, reset. |

## Data and persistence

- Everything is stored **on the device**; nothing is uploaded.
- **Web:** `localStorage` key `neet27_command_v2` plus a rolling copy `neet27_command_v2_bak`.
- **Android:** the same JSON is also written to the app's private file `sakura-state.json` (write to `.tmp`, then atomic rename) through the `AndroidN720` bridge, and WebView DOM storage is enabled. Reminders are posted to the Android notification tray (`POST_NOTIFICATIONS` is requested on Android 13+).
- On boot the app loads the **newest valid copy** of the three (main / backup / native), normalises it, and immediately re-saves. A corrupted or half-written copy is skipped instead of wiping data; legacy saves (including the old object-shaped error log) migrate automatically. The app also asks the browser for persistent storage.
- **Web offline cache:** `sw.js` pre-caches the app shell, library manifest and search index, caches each NCERT chapter file and page image you open, and refreshes cached library files in the background. Its cache name is stamped with the build ID, so a new deploy activates a fresh cache and deletes old ones. Unopened chapters on the web need one online visit first; the Android APK bundles all pages. Clearing site data removes progress, backups and the cache.
- **Backup:** Research → *Your data* → Export backup (JSON) and Import backup. On Android exports land in `Downloads/Sakura/` (API 29+) or the app's own `Android/data/com.n720.app/files/Download/Sakura/` folder (API 26–28, shown in the confirmation message).
- The only network use is the optional NTA update check and opening external source links in the browser. In the Android app the check reads NTA's public API directly; in a plain web browser NTA blocks cross-site reads, so the app explains that and links to the official page instead.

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
- **APK:** the same workflow copies `dist/` into `android/app/src/main/assets/www/`, builds the signed release APK with Gradle (`android/sakura.keystore`, `-PversionCode=${{ github.run_number }}`), and replaces `Sakura.apk` on the rolling `apk-latest` release. Because the signing key is committed, do not reuse it for a public Play Store listing; keep it private to this single-user app.

## Layout

```
src/
  build.py                 single-file bundler (inlines CSS, data, JS, flashcards, quiz)
  template.html, app.css, data.js
  js/                      core.js, boot.js, approach_data.js, views_*.js (today/plan, course, approach, syllabus, library, pyq, lab, practice, mocks, revision, journal, sources)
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

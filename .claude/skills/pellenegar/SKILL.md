---
name: pellenegar
description: "Pellenegar (پله‌نگار, 'stepwise snapshots') — the owner's release method for web apps: every visible change becomes a new immutable numbered folder (t/00, t/01, … or p/NN), an archive index lists all steps newest-first, and the root URL always serves the latest step. Use whenever building, changing or publishing a version of a web app/prototype for this owner, when the user mentions نسخه‌ی تازه، پله، /t/NN، اسنپ‌شات، نسخه‌بندی, or asks to 'make a new version' of an existing app."
---

# Pellenegar — پله‌نگار (stepwise snapshots)

Every change the owner can *see* is a new step. Old steps are never edited, so any step can be opened, compared or rolled back to by a link.

## Layout
```
<app-root>/                 ← latest view (root pages load assets from t/NN/)
<app-root>/t/index.html     ← archive: newest first, number, date (Jalali), one-line change, link
<app-root>/t/00/ 01/ 02/ …  ← immutable snapshots, self-contained, relative paths only
<app-root>/api/…            ← shared server code (versioned by file name, e.g. v1.php), never inside t/NN
```
Some projects use another folder name (e.g. `p/NN` + `p/snapshots.json` in harfyad.ir). Follow the project's AGENTS.md if it says so.

## Making a new step
1. Read the project's AGENTS.md/README; find the highest existing number N. The new step is N+1, two Latin digits minimum. Never reuse or fill a gap.
2. Build the new folder from the best previous step (or from scratch if the owner asks — and then don't read the old step, to keep the design fresh).
3. Keep the step self-contained: fonts, licences, images local; all paths relative; no CDN. Local/demo data uses a storage key that includes the step number (e.g. `app-lab-01`) so steps never overwrite each other's data. No service worker inside a snapshot.
4. Detect "lab vs root" at runtime from the URL (`/t/NN/`): inside a snapshot the app is a local lab; at the root it may talk to the shared API.
5. Add the row at the TOP of `t/index.html` (number, Jalali date, what changed, link) and mark the previous latest as archive.
6. Point the root at the new step (generate root pages that load `t/NN/...`; a script like `scripts/sharif_release.py NN` does this and writes `SHA256SUMS`).
7. Write `SHA256SUMS` for the snapshot. After publishing, the snapshot bytes must never change; a fix is a new step.

## Verify before handing over
- `node --check` every changed JS file; lint server code (`php -l`).
- Open root, `t/`, and `t/NN/` in a headless browser at ~390px, 1440px and ≥1920px; click the main flows; zero console errors; look at screenshots.
- `git diff --stat` shows no changes under older `t/` folders.

## Report to the owner (Persian, short)
Step number, what changed, full links (root, `t/`, `t/NN/`), test results, what was not done, and the next suggested step.

**PASS WITH MANUAL CHECKS**

WO-1.7 (Backup and restore). Five Acceptance lines are verified. One line is 👤 and needs the owner. No line failed.

## Manual check for the owner (laptop, Chrome, about 5 minutes)

- [ ] **👤 A real download lands in the laptop's Downloads and restores from there.** Run TESTING.md § WO-1.7 steps 1 and 3–5 in a Chrome Guest window, at localhost:5178 or the live site after deploy. Write down which one you used.
  1. Restore `data/samples/portfolios-2026-2027-sample-backup.json`.
  2. Press the gold nag's *Download backup* and confirm the file is in Downloads in File Explorer.
  3. DevTools → Application → *Clear site data*, then reload.
  4. Drag the file from Explorer onto the dashed box and press *Replace 2026-2027*. Both sample classes should come back.

## Acceptance

1. **✅ Download → clear site data → restore: identical in content.** I ran this in the browser at localhost:5178 under `node tools/serve.mjs`, with the CSP on.
   - I restored the sample through the drop target, then clicked the nag's *Download backup*. It produced `Portfolios 2026-2027 backup 2026-12-14.json` from a `blob:http://localhost:5178/…` address.
   - The captured file matched the open document, with `rev` and `updatedAt` set aside.
   - I deleted the `portfolios` IndexedDB, localStorage, the service worker and its caches, and reloaded. The app showed one empty 2026-2027 and no `portfolios_lastBackupAt` key.
   - I dropped the file and pressed *Replace*. Both the open document and the stored record were identical to the file in content (`true`/`true`). `rev` went 8 → 9 and `updatedAt` was re-stamped.
   - Node agrees: `backup.test.mjs` "download → clear site data → restore".
2. **✅ The confirmation names both sides with counts; Cancel leaves the document untouched.**
   - The heading read *Replace 2026-2027?*. Left side: "0 classes · 0 students | 0 students with a Drive folder | 0 prints · 0 filings | Last changed Dec 14, 2026, 6:43 am". Right side: "2 classes · 4 students | 3 … Drive folder | 1 print · 2 filings | Last changed Dec 10, 2026, 3:20 pm".
   - Focus was on `restoreCancelBtn`, and the stored record was unchanged while the question was open.
   - A real click on Cancel showed "✓ Restore cancelled. Nothing on this computer has been changed." The stored record was identical to before and the app still had 0 students.
   - The swap: `store.js` `restore()` (`structuredClone` of the incoming file, `backend.put` before `current = doc`) never writes into the open document, as Traps requires.
3. **✅ Malformed, non-Portfolios and Planbook files are each refused with their own message.** I dropped each on `#backupDrop`.
   - The three messages differ: "could not be read: it is not a JSON file…", "is JSON, but it is not a Portfolios backup…" and "is a Planbook backup, not a Portfolios one…".
   - Each ends with "Nothing on this computer has been changed.", no confirmation was drawn, and the stored record was unchanged.
   - I also ran `parseBackup` on the real-shaped `c:\dev\hwg-rubricPrint\data\planbook-sample-backup.json`. It returned kind `planbook`, refused by name.
4. **✅ A newer `schemaVersion` is refused.** A file with schema 2 got "written by a newer version of Portfolios (schema 2, this build reads 1)… Nothing on this computer has been changed." There was no confirmation and nothing was written. The refusal comes from `migrateDocument()`, called in `backup-file.js:198`.
5. **✅ The nag.**
   - Down on the empty year. Up after the restore: "There is no backup of 2026-2027 from this browser yet."
   - The nag's button hid it and set `{"2026-2027":<now>}`.
   - Set to 8 days ago, a `visibilitychange` brought it up: "Your last 2026-2027 backup was 8 days ago." At 6 days it was down.
   - The 7-day and 7-day-plus-1-ms edges are covered in Node.
6. **🙋 A real download in Downloads, restored from there.** I proved the bytes the download hands over, and that those bytes restore after a wipe. What still needs a person: Chrome actually writing the file into the real Downloads folder, and a real drag from File Explorer. My drop was a scripted `DataTransfer`.

## Mechanical pass

- `node tools/test.mjs`: every line `ok` (check-core, ARCH-10 manifests, addresses, backup, check-core.test, headers, install-banner, manifests, nav, prefs, store, sw), then `all passed`, exit 0.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`: `0 violations · 1 warning`, `PASS — 0 violations across 1 app`, exit 0. The warning is the old one at `mockups/interface.html:96 [SHAPE-01]`.
- `git status --short`: the expected modified files, plus untracked `app/shell/backup.js`, `app/shell/backup-file.js`, `tools/tests/backup.test.mjs`, the five fixtures plus a README in `data/samples/` (nothing else under `data/`), and the WO-1.7 brief and result.
- `git log -1`: `8c5704a WO-1.6…`, the brief's starting commit, so nothing was committed.
- Standing sweep, all clean:
  - No dependency manifest, no `prefers-color-scheme` or `data-theme`, no CSS custom property.
  - localStorage is touched only through `prefs.js`. The new `lastBackupAt` key holds year labels and timestamps only, and is whitelisted and tested.
  - `app/core/` still holds only READMEs. No `.env` was touched.
  - The fixtures are fictional (`fakeFolderId…`, "Ivy Sample").
  - The one new address is a `blob:` address, listed in `addresses.test.mjs`. The file name carries only the year and the date.
- Console over the whole browser run: 0 errors. The only warning was the existing `apple-mobile-web-app-capable` one, with no CSP refusals.

## Fixture assumption

Planbook's nag shipped with a bug its one-year fixture could not show. Here the same bug would hide if the nag's timestamp were one per browser instead of one per year.
- **Broken here:** I restored a second year (2025-2026) holding students after 2026-2027 had been downloaded. The nag was up for 2025-2026 and down again on switching back to 2026-2027.
- **The Planbook refusal:** it would pass only because the hand-made fixture carries all five Planbook-only keys. The real rubricPrint sample carries all five too, and it is refused by name.
- **Residual, hypothetical:** a Planbook document with none of those keys would be refused as "newer version of Portfolios" instead of by name. It would still be refused, and nothing would apply.

## Boundary findings (not Acceptance failures; the owner decides)

- **Code no Acceptance line covers.** Nobody wrote acceptance lines for these:
  - The confirmation's *Download what is here first* button (`backup.js` `downloadReplaced`, `index.html` `#restoreKeepBtn`). It is rubricPrint §26's second guard, and the brief pointed at §26.
  - A refusal when more than one file is dropped.
  - A 64 MB size guard.
  - The "students with a Drive folder" count. This one is an addition inside a deliverable, not a new feature.
- **Small wording issue.** A last-backup time in the future makes the nag say "There is no backup of … yet" (`backup.js:482`).
- **Small timing gap.** The confirmation's "on this computer now" side is read from disk (`readStored`), so edits still inside the save debounce are not counted on screen. They are still flushed before the swap.
- **Ticks are honest.** The phase file's Acceptance boxes are unticked. Its Status line reads `🔍 AWAITING VERDICT — 2026-12-14`, which is the pipeline's vocabulary. TESTING.md ticks the five lines that were actually run and leaves the 👤 line open.
- **Why it exists survives.** The file holds the whole document, unfiltered, and the swap is build, validate, then swap.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md`
- `c:\dev\portfolios\.claude\dispatch\WO-1.7-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-1.7-result.md`
- `c:\dev\portfolios\app\shell\backup-file.js`
- `c:\dev\portfolios\app\shell\backup.js`
- `c:\dev\portfolios\app\shell\store.js` (diff)
- `c:\dev\portfolios\app\shell\prefs.js` (diff)
- `c:\dev\portfolios\app\shell\shell.js` (diff)
- `c:\dev\portfolios\app\index.html` (diff)
- `c:\dev\portfolios\app\sw.js` (diff)
- `c:\dev\portfolios\tools\tests\backup.test.mjs`
- `c:\dev\portfolios\tools\tests\addresses.test.mjs` (diff)
- `c:\dev\portfolios\tools\tests\prefs.test.mjs` (diff)
- `c:\dev\portfolios\TESTING.md` (diff)
- `c:\dev\portfolios\data\samples\*`

I removed the fictional data I restored into the Playwright browser profile. My `node tools/serve.mjs` (background task bra9yxh1f, port 5178) could not be stopped: the auto-mode check refused `taskkill` on its process id. It ends when this run ends; if it does not, stop it by hand.

## What comes next

The next row of the running order is **#8 WO-1.8, The id rules, in code**. It depends only on WO-1.2, which is done, so it can be dispatched now.

**#9 WO-1.9 stays blocked until WO-1.7 is ✅ DONE.** That needs the owner's 👤 Downloads run above. WO-1.9 also needs WO-1.8.

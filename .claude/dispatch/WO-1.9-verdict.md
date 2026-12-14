**PASS**

WO-1.9 (CSV import and the Roster screen) passes. All six Acceptance lines are verified from here, the mechanical checks are clean, and the standing sweep found nothing. The Acceptance list itself has no 👤 line. TESTING.md § WO-1.9 does list 👤 hand-run steps 5–8, and they are still open (listed at the end). This project usually marks a work order DONE only after the owner's sitting, so plan for that before ticking it.

## Acceptance list

1. **Node tests: quotes, commas in names, CRLF, a byte-order mark, an empty trailing line, a missing column.** ✅
   - `node tools/tests/csv.test.mjs` printed 14 `ok`. They include "a quoted cell is one cell", "commas in names", "CRLF is one ending…", "a UTF-8 byte-order mark is dropped", "an empty trailing line adds no row" and "a missing column: a short row is short".
   - `roster-csv.test.mjs` printed 28 `ok`. They include "a missing column: a short row reads its missing cells as empty" and "no name column is a problem".
   - I read the fixture's bytes myself: `roster-block-c-no-ids.csv` starts `ef bb bf` and has 7 CR and 7 LF. So the CRLF test really runs on CRLF, which the new `.gitattributes` line `data/samples/*.csv -text` keeps.

2. **Each header variant in the fixtures is matched, and the match is on screen before anything is saved.** ✅
   - `tools/tests/roster-csv.test.mjs:111-123` checks the mapping of every column in six fixtures.
   - In the browser, the check view for block-c showed all four columns, each with a menu and its first value: Student Name → Full name, Section → Class, Portfolio → Folder, Email → Not imported. While it was open the document was still `rev` 1 with 0 students.

3. **A file without an id column shows the count of codes, and mints them only on confirm.** ✅
   - I wrapped `crypto.getRandomValues` in a counter. Reading the file made 0 draws.
   - The dialog said "No id column: 5 codes will be made", and the button said "Make 5 codes and import 5 students".
   - Pressing it made 6 draws (5 codes and 1 class id) in one save, `rev` 1 → 2. All 5 students have `idFrom: "random"` and 6-character codes.
   - `roster-csv.js` contains no `Math.random` and no counter-built id. Its only mention of `1001` is the comment explaining the trap.

4. **Each refusal leaves the year document unchanged, and the message names the row and the id.** ✅
   - I fed one file holding an in-file clash, a clash with an id already in the year, a row with no name, and a `2026|0042` id. I got four messages, each naming its row and id: "Rows 3 and 4 both have the id “MB2026”…", "Row 5: the id “CWEKAS” already belongs to Adeyemi, Joy…", "Row 6 has no name (it has the id “NN2026”)…", "Row 7: the id “2026|0042” has “|” (U+007C)…".
   - The import button was disabled. I enabled it by force and clicked it anyway: `rev` stayed 2 → 2, the raw IndexedDB `years` record was byte-identical before and after, and the dialog stayed open.
   - `importRoster()` (`app/shell/roster-csv.js:482-495`) plans the import again against the open document and never calls `store.update` unless the plan is ready.

5. **With nothing imported, the app says so on every screen and offers the import.** ✅
   - With no classes, all four panels' `[data-no-roster]` states were showing (print, file, assignments, roster) and every `[data-with-roster]` was hidden.
   - On screen, Assignments and File a scan each showed their own sentence and an "Import a class list…" button, and that button opened the import.
   - Print and Roster cannot be reached without a class; `nav.js` does that on purpose. There is no sample class anywhere in `app/` outside the CSP spike's test name.

6. **A folder link is stored as its folder id; a malformed one is named, not stored.** ✅
   - The import stored `fakeFolderIdForSampleRosterJA01` (from a link ending `?usp=sharing`), `…MB02` (from a `/drive/u/0/folders/` link) and `…JR05` (from a bare id).
   - Row 4's `/file/d/…` link was named in the gold note before import, Chen was saved with no `folderId`, and `drive.google.com` appears nowhere in the saved document.

## Mechanical pass

- `node tools/test.mjs` printed `ok` for the seam check, the manifest check and all 13 test files (csv and roster-csv included), then `all passed`, exit 0.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed `0 violations · 1 warning` and `PASS`, exit 0. The warning is the existing `mockups/interface.html:96` SHAPE-01 9px, which is not this work order's.
- `git status --short` shows only WO-1.9's files: 11 modified, plus the new `csv.js`, `roster-csv.js`, `roster.js`, 8 fixtures, 2 tests and the dispatch files.
- `git log -1` is `d9a34e2 WO-1.8`, the brief's starting commit, so nothing was committed.
- Standing sweep, all clean:
  - no dependency manifest, no `prefers-color-scheme` or `data-theme`, no CSS custom property;
  - no new `localStorage`, no `innerHTML`, no inline handler; the one `<script>` is a module file;
  - nothing under `app/core/` imports anything;
  - no `.env` touched;
  - the fixtures are fictional: `.invalid` emails and `fake…` folder ids;
  - the only `new URL` parses a folder cell, and nothing navigates or fetches. `location.href` stayed `http://localhost:5178/` throughout.
- Browser console: no errors, and only Chrome's existing `apple-mobile-web-app-capable` deprecation warning.
- A name typed as `Bo <img src=x>` rendered as text, with 0 `<img>` in the roster.
- At 390 px wide the Roster screen lays out without breaking.

## Fixture assumption

- **Class names compared by exact case.** Every fixture spells its class names identically on every row, and that is the one case where this cannot show.
  - Within one file, classes are grouped by exact, case-sensitive name (`roster-csv.js:396-402`), but against the year they are compared trimmed and case-insensitive (`classKey`, line 131).
  - So a file with `Period 1` and `period 1` would create two classes, and a later file could not name either. Not an Acceptance line, so not a ❌. It is worth folding into WO-1.11.
- **The refusals were tested against one open year.** A year switch mid-dialog is covered because the plan is made again at import time (Node test "the plan is made again at the import").
- **The "nothing saved" checks could pass trivially on an empty year.** I ran them on a year that already held a class, against the raw IndexedDB record, so they did not.

## Boundaries

- **Out of scope was honoured:** no editing of ids, no reconciling into an existing class, no Drive calls.
- **Extras the implementer added, each recorded in the result and conservative:**
  - `newId('c')` in `app/shell/ids.js`: classes need an id, and core-contract § 2 names it.
  - Two extra refusals, `class_exists` and `row_no_class`. These refuse rather than half-do WO-1.11's work.
  - A 2 MB size cap and a "that is a JSON file" refusal.
  - The `.gitattributes` line that keeps the fixture's bytes.

  None of them undoes **Why it exists**. Small note: the `class_exists` message gives a count of rows, not their row numbers.
- **Ticks:** the phase file has no ticks. Its Status line now reads "🔍 AWAITING VERDICT", which is the orchestrator's, and the implementer reports it did not touch Status. TESTING.md ticks the six Acceptance lines (none is 👤), and each tick matched what I found. No 👤 step is ticked.
- **What my check left behind:** the Playwright browser profile now holds the fictional Block C and Block N in its 2026-2027. That is the test browser, not the owner's. Its screenshots are in `c:\dev\portfolios\.playwright-mcp\`, which `.gitignore` excludes. The server I started is stopped.

## Owner's hand-run steps (TESTING.md § WO-1.9, still open)

- [ ] Laptop, Chrome Guest window: step 5, a real Excel or Google Sheets CSV export imported.
- [ ] iPad, installed app, in the empty 2027-2028 year:
  - step 6, the Files picker and the class name field (no zoom when tapped);
  - step 7, 44 px taps, which includes WO-1.3 step 2's deferred class-tab check;
  - step 8, the class survives a force-quit, which includes WO-1.6 step 7's deferred check.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md`
- `c:\dev\portfolios\.claude\dispatch\WO-1.9-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-1.9-result.md`
- `c:\dev\portfolios\app\shell\csv.js`
- `c:\dev\portfolios\app\shell\roster-csv.js`
- `c:\dev\portfolios\app\shell\roster.js`
- `c:\dev\portfolios\app\shell\shell.js` and `ids.js` and `nav.js` (diffs)
- `c:\dev\portfolios\app\index.html` and `c:\dev\portfolios\app\sw.js` (diffs)
- `c:\dev\portfolios\docs\data-model.md` § The standalone's year document
- `c:\dev\portfolios\tools\tests\csv.test.mjs` and `roster-csv.test.mjs`
- `c:\dev\portfolios\data\samples\roster-*.csv` and the `data\samples\README.md` diff
- `c:\dev\portfolios\TESTING.md` (diff)

## What comes next

Row 10, **WO-1.10: an id typed by hand, locked at first print** (S, 🚩). It depends only on WO-1.9. Row 11, WO-1.11 (re-import reconciles on ids), also depends only on WO-1.9. Both are met once the owner accepts WO-1.9 and marks it done; whether to do the TESTING.md 👤 sitting first is the owner's call.

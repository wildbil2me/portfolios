**PASS**

All six Acceptance lines for WO-2.7 are verified, the tests and the conformance check are clean, and no line needs a person.

## Acceptance (read from `plans/work-orders/phase-2-signin-folders.md`, lines 453-460)

1. **✅ A class with three students missing a folder shows a callout naming the three, on the Roster screen and on the Print panel.**
   - I served the app and added a made-up year through the page's own store. "Verify Block A" has 5 students, 3 of them with no folder.
   - The Print screen showed a caution callout above "Not built yet". It read "3 students in Verify Block A have no folder yet" and named Adeyemi, Okafor and Park, each with a Set folder… button, then a Set up folders… button.
   - The Roster screen showed the same callout between the count tiles and the table. The "No folder yet" tile read 3.
   - The two callouts are `app/index.html` `#printGaps` and `#rosterGaps`. Both are drawn by `paintFolderGaps()` in `app/shell/roster.js`, from the one function `folderGaps()`.

2. **✅ A class where everyone has a folder shows no callout in either place.**
   - On "Verify Block B", where both students have folders, both callouts were hidden and empty.

3. **✅ Setting a folder (by any route) removes that student from both lists without a reload.**
   - In the browser I started from Joy's Set folder… on the Print screen, gave the dialog one made-up folder, and clicked the real "Save 1 folder" button. `rev` went from 9 to 10 and the page did not reload.
   - After the save, the Print callout read "2 students…" (Okafor, Park) and focus landed on "Set folder for Okafor, Sam". The Roster callout listed the same two, the tile read 2, and All classes read "⚠ 2 with no folder".
   - The other routes I checked in `app/shell/shell.js`:
     - `afterImport`, `afterIdEdit`, `afterFolderSetup` and `afterClassDelete` all call `paint()`.
     - `afterClassChange` (the add-student and new-class dialogs) goes through `afterImport`.
     - A restore, a year switch and another window's save go through `afterYearChange` → `setClasses` → `paint()`.
     - `paint()` calls `paintFolderGaps()` before `applyReadOnly()`.
   - The Node tests also cover Set up folders…'s save, a CSV re-import with a folder column, and a plain store write, on the real store.

4. **✅ All classes shows each class's count, and it matches the class's own list.**
   - All classes now has a second panel, "Who has no folder yet", on its Assignments screen. It showed A "⚠ 3 with no folder", B "✓ All have folders", C "⚠ 1 with no folder".
   - Block C's 1 is Ivy, who is also on Block A's roster. After the save it read A "⚠ 2". Each count is `folderGaps(doc, id).length`, so it cannot differ from the class's own list.
   - The brief left the placement open. The implementer chose this panel rather than the class tabs, and I accept that choice. The count does not appear on All classes' File a scan screen.

5. **✅ `folderGaps()` is tested in bare Node: roster order, dropped students left out, a class with none.**
   - The first five cases of `tools/tests/folder-gaps.test.mjs` cover:
     - roster order, including a reordered roster giving a reordered list;
     - dropped Omar left out of every class's list;
     - a student moved off one roster still listed in the other class;
     - an empty list for Block B, for an unknown class, for an empty id and for no year;
     - an orphan roster id left out, and an id listed twice listed once;
     - the document unchanged after the call.

6. **✅ `node tools/test.mjs` passes, and the conformance check shows no new violation.** The output is quoted below.

## Mechanical pass

- **`node tools/test.mjs`**: exit 0.
  - It printed `ok check-core.mjs: 11 file(s) under app/core/` and `ok no dependency manifest outside .git/ (ARCH-10)`.
  - Every test file printed `ok`, including `tools/tests/folder-gaps.test.mjs` and `sw.test.mjs`, followed by `all passed`.
- **`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`**: exit 0.
  - It printed `0 violations · 1 warning`. The warning is the existing `mockups/interface.html:96 [SHAPE-01]`, which this work order did not touch.
  - It ended `PASS — 0 violations across 1 app`.
- **`git status --short`**:
  - Modified: `TESTING.md`, `app/index.html`, `app/shell/roster.js`, `app/shell/shell.css`, `app/shell/shell.js`, `app/sw.js`, `plans/work-orders/phase-2-signin-folders.md`.
  - New: `.claude/dispatch/WO-2.7-brief.md`, `.claude/dispatch/WO-2.7-result.md`, `app/shell/folder-gaps.js`, `tools/tests/folder-gaps.test.mjs`.
  - The only change to the phase file is the Status line, set to "🔍 AWAITING VERDICT", which is the pipeline's own change. Its Acceptance boxes are still `[ ]`.
- **`git log -1`**: `3d9fe78`, the starting commit named in the brief. Nothing was committed or pushed.
- **Standing sweep**: clean.
  - No dependency manifest, no `prefers-color-scheme` or `data-theme`, no CSS custom property, and no `rem` in the diff.
  - No new `localStorage` use or new web address. `folder-gaps.js` uses no network or storage.
  - Nothing new imports into `app/core/`.
  - The fixtures are made-up names and ids, and no `.env` file was touched.
  - Names are written as `textContent`, never as markup.
- **Browser console**: 0 errors. The only warning is the existing `apple-mobile-web-app-capable` deprecation notice.
- **Service worker**: the cache is `portfolios-shell-v32` (`app/sw.js:82`), and `./shell/folder-gaps.js` is on the `SHELL` list. On my first load the browser still showed the old v31 page, and one reload brought v32. That is a normal service-worker update, not a defect of this work order.
- **Clean-up**: I removed my made-up year from the test browser's store afterwards, and stopped the server I had started (PID 118468).

## Boundaries

- **Out of scope was respected.** There is no question at print time and no WO-2.5 paste-a-link dialog, and dropped students are left out.
- **Additions beyond the deliverables, all serving them, none a finding:**
  - `classGapCounts()` and the word helpers.
  - Moving focus after a save: the button that opened the dialog is redrawn away, and without this focus would drop to the page body.
  - A page-wide `.panel + .panel` spacing rule.
  - The "No folder yet" tile now counts `folderGaps()`, which leaves out a roster id with no student record. This is what makes the tile and the callout agree.
- **Set folder… before WO-2.5.** Each name's button opens the same picker as Set up folders… (`data-folders-setup`), and the callout says so in words, including that pasting one student's link "is coming in a later update". The brief allowed this choice. It fixes one student today and is honestly labelled.
- **Ticks.** The six `[x]` lines in `TESTING.md` each carry evidence I could confirm. The 👤 iPad line is left `[ ]`.
- **Small note, not a failure.** The implementer added that 👤 line (44px taps on the iPad, and how a class of thirty reads), which is not one of the Acceptance lines. It is harmless, and the owner can run or drop it.
- **The reasoning survived.** The warning is in place before printing is built, and nothing blocks: the callout says the sheets "can be printed and scanned".

## Fixture assumption

**A bug in the "one list" could hide if:**
- every class's roster happened to be in the same order as the students list;
- no student sat on two rosters;
- no dropped student had a missing folder.

**The test data rules each of these out:**
- the test reorders a roster and gets a reordered list;
- Ivy is in Block A and Block C, and setting her folder drops her from both counts (tested in Node, and seen in the browser for Block A);
- Omar, with no folder, is on no roster;
- an archived class and an empty folder id are both in the data.

**What this pass could not exercise.** Another window's save is checked only by reading the code path (`onReload` → `afterYearChange` → `setClasses` → `paint`), not by running a second window.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-2-signin-folders.md`
- `c:\dev\portfolios\.claude\dispatch\WO-2.7-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-2.7-result.md`
- `c:\dev\portfolios\app\shell\folder-gaps.js`
- `c:\dev\portfolios\tools\tests\folder-gaps.test.mjs`
- `c:\dev\portfolios\app\shell\roster.js`
- `c:\dev\portfolios\app\shell\shell.js`
- `c:\dev\portfolios\app\shell\shell.css`
- `c:\dev\portfolios\app\index.html`
- `c:\dev\portfolios\app\sw.js`
- `c:\dev\portfolios\TESTING.md`
- `c:\dev\portfolios\plans\work-orders\run-order.md`

## What comes next

Row 15 of `c:\dev\portfolios\plans\work-orders\run-order.md` is **WO-2.5, One student's folder**. Its one dependency, WO-2.3, is done, so it can start once the owner accepts WO-2.7. It is marked ✂, a trim candidate at the Dec 23 review.

When WO-2.5 is built, it should point the callouts' per-name Set folder… buttons at its own dialog, as the comment at `app/shell/roster.js` (the "SET FOLDER…, UNTIL WO-2.5" note) says. Row 22, WO-3.11, also depends on this work order and is unblocked by it.

I have dispatched nothing.

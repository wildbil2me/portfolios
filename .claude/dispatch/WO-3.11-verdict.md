**PASS WITH MANUAL CHECKS**

There are no failures. Three Acceptance lines are verified. The fourth (line 3) is verified for all three answers on the one-student path. What is left is one physical check: the whole-class "Set up their folders…" with a real Google sign-in and a save.

## Acceptance

1. **All current students are ticked by default, in roster order; unticking one removes their copy.** ✅ verified
   - I ran this in headless Chromium against http://localhost:5178, after importing `data/samples/roster-two-periods-with-ids.csv` through the import dialog.
   - Period 2 listed "Nguyen, Priya" then "Fitzgerald, Eamon". That is the CSV's order, not alphabetical. Both showed "✓ Print" with `aria-pressed=true`, and the tile read "2 COVER SHEETS".
   - I clicked Priya's own Print toggle; the implementer only unticked through Leave them out. Her row turned "Left out of this print.", the toggle showed `pressed=false` and her +1 went `disabled`. The tile went to "1 COVER SHEET", focus stayed on her toggle, and the live region said "Nguyen, Priya left out. 1 cover sheet in all."
   - Rule: `app/shell/print-students.js:98-120` (`rosterStudents`) and `:133-156` (`studentsStep`). Dropped students, ids with no record, and repeated ids follow `folderGaps()`'s own rules (`app/shell/folder-gaps.js:44-58`).
2. **+1 adds a second identical copy for that student, next to the first.** ✅ verified
   - In the browser, +1 on Eamon showed "✓ +1" with `pressed=true` and "2 cover sheets, one after the other.". The tile went to 2, focus stayed on that +1, and the announcement was "Fitzgerald, Eamon: 2 copies. 2 cover sheets in all. …".
   - Code: `print-students.js:144` pushes `{ ...copy }` straight after the first.
   - The Node test (`tools/tests/print-students.test.mjs:177-227`) checks the +1 in the middle of the roster (Ana between Zed and Kofi), so adjacency is actually tested. It also runs real pdf-lib `buildClassPdf()`, getting `expected` `[ANA222, KOF333, KOF333, MIA444]`, and confirms `stampCopy` gives byte-identical copies.
3. **With a student missing a folder, the question appears with its three choices, and each does what it says.** 🙋 needs a human, for one path only. All three answers work in the browser on the one-student path:
   - **Question:** it opened for ticked, no-folder students only.
     - With Priya unticked, it named Eamon alone, and its third button was "Set up their folder…" with `data-folder-one=Q2NV7K`.
     - With two students, the third button was "Set up their folders…" with `data-folders-setup`.
   - **Set up their folder…:** it opened Eamon's folder dialog. I pasted a fictional id and pressed Save folder. The question closed, and Eamon stayed ticked with his +1 intact (the choices survive the save's repaint).
   - **Print anyway:** I ticked Priya again, which reopened the question for her alone. Print anyway closed it and kept her ticked ("No folder yet: printing anyway, filed once they have one."). Focus moved to `#printStudentsStatus`, and the announcement was "Printing anyway for Nguyen, Priya. 3 cover sheets in all."
   - **Leave them out:** on Period 1 (Mason with no folder, Sofia with one), Leave them out unticked Mason only, and the tile went from 2 to 1.
   - **Kept per class:** Period 2's choices were still there when I came back to it.
   - **Never blocks:** nothing else on the screen is disabled while the question is open.
   - **Still physical:** "Set up their folders…" when 2 or more students have no folder. It opens the Roster's existing whole-class Picker (`app/shell/shell.js:456-457`, then `afterFolderSetup` at `:645-657`). Nobody has run that Picker from the Print screen with a real Google account and saved, and checked that the question then closes.
4. **`node tools/test.mjs` passes.** ✅ verified: I ran it, it exited 0 and printed "all passed" (every line `ok`, including `print-students.test.mjs` and `sw.test.mjs`).

## Mechanical pass
- `node tools/test.mjs`: "all passed", exit 0.
- Conformance (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`): "0 violations · 1 warning". The warning is the old `mockups/interface.html:96 [SHAPE-01]`. Result: "PASS — 0 violations across 1 app".
- `git status --short`: M TESTING.md, app/index.html, app/shell/print.js, app/shell/shell.css, app/shell/shell.js, app/sw.js, plans/work-orders/phase-3-print.md (only the orchestrator's Status line), tools/tests/print-prompt.test.mjs, tools/tests/print-tabs.test.mjs. Untracked: the brief, the result, app/shell/print-students.js, tools/tests/print-students.test.mjs.
- `git log -1`: still `3ea43a7`, the brief's starting commit. Nothing was committed or pushed.
- Standing sweep, all clean:
  - No `package.json`, lockfile, `deno.json` or `node_modules`.
  - No `prefers-color-scheme`, `data-theme` or CSS custom property in the changed files.
  - `print-students.js` has no storage, fetch or location call. Choices live in a module `Map`.
  - After the whole run, localStorage held only `portfolios_openScreen`, `portfolios_openClassId` and `portfolios_openYear`, all preferences.
  - Nothing under `app/core/` changed.
  - No `.env` was touched, and no real student data was added.
- Browser:
  - 0 console messages and 0 exceptions.
  - All 54 requests went to localhost:5178.
  - The address stayed `http://localhost:5178/` throughout.
- The Playwright MCP browser was held by another session. I drove the cached `chrome-headless-shell` 1234 over the DevTools protocol instead, with scripts in the scratchpad. A server was already on port 5178 that I did not start, so I used it and left it running. I stopped only the browser and watcher I started (PIDs 82196 and 107892).

## Fixture assumption
- **Roster order:** a bug here hides if roster order equals alphabetical order. Both fixtures break that: ZED111 is first in Node, and Nguyen comes before Fitzgerald in the CSV.
- **+1 next to the first:** a bug hides if only one student is ticked, or the +1 is on the last one. The test puts the +1 in the middle.
- **The question asks only ticked students:** a bug hides if every no-folder student stays ticked. The test unticks them, and Period 1 mixes a student with a folder and one without.
- **Page padding:** a bug hides if every prompt has an even page count. The test covers 1, 2 and 3 pages.
- **The one gap:** the browser fixture has only two students per class. A multi-student Leave them out next to other ticked students is shown only in Node (Zed and Ana stay while Kofi and Mia are dropped).

## Boundaries
- **Out of scope:** honoured. There is no print button, PDF build, record or upload, and `studentsForPrint()` and `chosenStudents()` write nothing.
- **Reasoning:** survives. Everyone is ticked by default (the absent too), the step asks and never blocks, and it reuses `folderGaps()` instead of a second rule.
- **Ticks:** the implementer ticked the four Acceptance lines in TESTING.md, which `plans/work-orders/README.md:44` allows. None is a 👤 line, and the phase file's boxes are untouched.

Notes, not failures:
- The Print screen now shows two no-folder callouts: WO-2.7's `#printGaps` at the top and this step's question. After Print anyway the top one still names the student. That is by WO-2.7's design, but worth a look for clutter.
- The implementer reported a gap that was already there: a finished export repaints without `applyReadOnly`, so in a read-only window the Set up… button can look enabled, though shell.js still refuses the click.

## Owner checklist (one sitting, laptop with Chrome, signed in to Google)
You have 1 thing to run, plus the implementer's optional steps:
- [ ] Use a class with 2 or more students who have no folder. On the Print screen, tap the question's "Set up their folders…", pick their folders in Google's Picker and save. Confirm the question closes and those students stay ticked. This is TESTING.md § WO-3.11 "At the desk", step 4, taken through to a save.
- (Optional, as the implementer listed them) The rest of TESTING.md § WO-3.11: "At the desk" steps 1–6, and "On the iPad" in Safari, steps 1, 2 and 4, for the 44 px targets and the wrapping on a narrow screen.

## Files inspected
- c:/dev/portfolios/plans/work-orders/phase-3-print.md (WO-3.11, WO-3.12)
- c:/dev/portfolios/.claude/dispatch/WO-3.11-brief.md and c:/dev/portfolios/.claude/dispatch/WO-3.11-result.md
- c:/dev/portfolios/app/shell/print-students.js
- c:/dev/portfolios/app/shell/folder-gaps.js
- c:/dev/portfolios/app/shell/print.js, c:/dev/portfolios/app/shell/shell.js, c:/dev/portfolios/app/index.html, c:/dev/portfolios/app/shell/shell.css, c:/dev/portfolios/app/sw.js (diffs)
- c:/dev/portfolios/tools/tests/print-students.test.mjs, plus the diffs to print-prompt.test.mjs and print-tabs.test.mjs
- c:/dev/portfolios/TESTING.md (§ WO-3.11)
- c:/dev/portfolios/plans/work-orders/README.md
- c:/dev/portfolios/plans/work-orders/run-order.md

## What comes next
Row 23 of `plans/work-orders/run-order.md` is **WO-3.12 Print, confirm, record** (M, 🚩). It depends on WO-3.8 (done), WO-3.10 (done, `3ea43a7`), WO-4.1 (✅ DONE 2026-12-16) and WO-3.11.

Its dependencies are met once the owner accepts WO-3.11. It reads `chosenStudents()` (`app/shell/print.js`), which returns `copies` in `buildClassPdf()`'s own form, or `{ ok:false, reason:'folder_question' }` while the question is open.

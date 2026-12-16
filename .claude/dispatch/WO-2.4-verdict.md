**PASS WITH MANUAL CHECKS**

WO-2.4 has no failed lines. The mechanical pass is clean. The one line left is the owner's live-site check on real folders, marked 🙋 and 👤.

**Manual check for the owner, in one sitting.** On the laptop, in Chrome, on https://portfolios.hwgteach.com, signed in, using one class's real folders:
- [ ] Open the class's Roster and note `rev`. Tap Set up folders…, then Shift-click the class's folder range and press Select.
- [ ] Read every proposal against its folder name by eye.
- [ ] Resolve every unsure or unmatched entry by hand, then Save.
- [ ] The Roster shows no "No folder yet", and `rev` has gone up by one.
- [ ] Record the counts only in TESTING.md § WO-2.4 (never names), then tick the line.

## Acceptance

1. **✅ `matchFolders()` proposes only one-to-one matches; every ambiguous case lands in `ambiguous`.**
   - `app/core/logic/folder-match.js:214-233` treats a group as `matched` only when it has exactly 1 folder and 1 student. Every other group goes to `ambiguous` whole, with one of the reasons `same_name`, `several_folders`, `several_students` or `several_each`.
   - `node tools/tests/folder-match.test.mjs` printed 30 ok and "all passed". It covers same-name students with 0, 1 and 2 folders, two folders for one student, one folder for two students, a knot of both, two Maria Garcias in different classes, O'Brien and Smith-Jones, no partial or nearest match, and 30 folders against 30 students.
   - In the browser, Maria Garcia (Period 1) and María García (Period 2), with one "Garcia, Maria – Portfolio" folder, showed as unsure and were not proposed.
2. **✅ `folder-match.js` imports nothing, and the seam check passes.**
   - The file has no import.
   - `node tools/test.mjs` printed `ok check-core.mjs: 9 file(s) under app/core/`.
   - The header cites core-contract.md § 4 at lines 9-11.
   - core-contract.md § 1 has the new row.
3. **✅ After a pick, the dialog shows every folder, and the counts add up.**
   - I gave `showFolderSetup()` 8 fictional folders at localhost:5178.
   - The tiles read Matched 4, Unsure 1, No student 3, which adds up to 8.
   - Every folder appeared, including one with no name ("A folder with no name", reason "no name to match on").
   - The handoff from Google's own Picker is WO-2.3's, already proven live. A real pick is covered again in line 7.
4. **✅ A student with a different folder is shown old → new and unticked; saving without ticking it changes nothing.**
   - In the browser, the row read "Old Liam → O'Brien, Liam – Portfolio" with `aria-pressed="false"`, the ⚠ Changes badge and a caution callout.
   - Saving with it unticked left `oldF` / "Old Liam" as they were.
   - Ticked on a second run, it saved `f2`, and `first`/`last` were untouched.
   - `defaultTicks()` is at `roster-folders.js:141-145`.
5. **✅ An unmatched student can be given an unmatched folder by hand, and it saves.**
   - Through the page's own `change` listener, I chose "Okafor S – Portfolio" for Sam and the unsure Garcia folder for Period 1's Maria. Both saved.
   - Choosing one folder for two students disabled Save and named both students in the error callout.
6. **✅ Save writes exactly the ticked rows in one save; Cancel writes nothing.**
   - Cancel left `rev` at 2 and every folder as it was.
   - Save (a real click) took `rev` from 2 to 3. It wrote exactly the 3 ticked plus 2 chosen students. The unticked change, María (P2) and Theo were unchanged.
   - The second run went from 3 to 4.
   - `folder-setup.test.mjs` printed 19 ok (one put, `rev` + 1, everything else byte-identical).
7. **🙋 The owner's live-site check on real folders.** What I established here: the dialog, the ticks, choosing by hand and the one save all work on fictional data at localhost. What remains: the real Picker, real folder names checked by eye, and the Roster ending with no "No folder yet". It is a 👤 line and is correctly unticked in the phase file and in TESTING.md.
8. **✅ `node tools/test.mjs` passes, and the conformance check shows no new violation.** Both outputs are below.

## Mechanical pass

- `node tools/test.mjs`: 39 `ok` lines, including `folder-match.test.mjs`, `folder-setup.test.mjs` and `picker.test.mjs`, then "all passed", exit 0.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`: "0 violations · 1 warning", "PASS", exit 0. The warning is `mockups/interface.html:96 [SHAPE-01]`, which was there before.
- `git status --short`: 11 files modified (TESTING.md, app/core/logic/README.md, app/index.html, edit-strip.js, roster.js, shell.css, shell.js, sw.js, docs/core-contract.md, the phase file, picker.test.mjs) and new files (folder-match.js, roster-folders.js, the two tests, and the brief and result).
- `git log -1` is `b12388d`, the brief's starting commit, so nothing was committed or pushed.
- The phase file's only change is the Status line, set to "🔍 AWAITING VERDICT" (the pipeline's). No acceptance box is ticked.
- **The standing sweep is clean.** I found:
  - no dependency manifest;
  - no `prefers-color-scheme`, `data-theme` or CSS custom property in the diff;
  - no new `localStorage` use;
  - no import outside `app/core/` from the core;
  - no address, `href`, `fetch` or `location` in the new code;
  - no `.env` touched;
  - only fictional names in fixtures and in TESTING.md.
- **Browser console:** 0 errors. Its one warning is the old `apple-mobile-web-app-capable` deprecation.
- **Other checks passed:** the cache is now `portfolios-shell-v27`, and both new files are on the service worker's cached file list (`SHELL`).

## Fixture assumption

A bug in matching would stay hidden if every student's name were unique across the whole year and the pick covered only the opened class. The matching pool is every current class, so a same-name student in another class turns a clean pair into an unsure one. My fixture broke that assumption on purpose: two Maria Garcias in different periods, with one folder of that name. They went to unsure, and the Period 2 student was listed by hand, so the rule holds.

The second hidden case is a re-run over students who already have folders. My second pass covered it: the repeat stayed ticked and the change stayed unticked.

## Notes (not failures, for the owner's judgement)

- **Toggles, not checkboxes.** The work order says checkboxes, but the style book has no checkbox, so the implementer used TOGGLE-01 toggles with `aria-pressed`. I think that is right.
- **Some students are counted, not listed.** Unmatched students in classes the pick never touched appear only as a count ("N students in other classes are not listed"), not by name. The other classes' students are not lost, but the line says unmatched students are listed.
- **A folder already held by another student starts ticked.** A proposal whose folder is already another student's is still a `sets`, ticked by default. It shows "already the folder of …", but saving it leaves two students on one folder. The hand-pick menus don't show that at all. On a 🚩 work order this may deserve to start unticked, or be refused. That is the owner's call.
- **Students who already have folders appear in the hand-pick list.** On a re-run, they show under "Students with no folder from this pick" (the screenshot showed 5 such rows). It is noisy, not wrong.
- **Set up folders… is now disabled in a read-only window.** This goes beyond the work order's text, but the brief asked for it.
- **An older CSS bug, not this work order's:** `shell.css:259` and `:264` combine so that a hovered `.class-action-btn.primary` has text the same colour as its background (`rgb(74,95,187)` on `rgb(74,95,187)`). The Save label disappears under the cursor. Both lines predate this change, and it affects every primary button.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-2-signin-folders.md`
- `c:\dev\portfolios\.claude\dispatch\WO-2.4-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-2.4-result.md`
- `c:\dev\portfolios\app\core\logic\folder-match.js`
- `c:\dev\portfolios\app\shell\roster-folders.js`
- `c:\dev\portfolios\app\shell\roster.js` (diff)
- `c:\dev\portfolios\app\shell\shell.js`, `edit-strip.js`, `shell.css`, `c:\dev\portfolios\app\index.html`, `c:\dev\portfolios\app\sw.js` (diffs)
- `c:\dev\portfolios\docs\core-contract.md`, `c:\dev\portfolios\app\core\logic\README.md` (diffs)
- `c:\dev\portfolios\tools\tests\folder-match.test.mjs`, `folder-setup.test.mjs`, `picker.test.mjs` (diff)
- `c:\dev\portfolios\TESTING.md` (diff)
- `c:\dev\portfolios\design\RULES.md` (TOGGLE-01/02)
- `c:\dev\portfolios\plans\work-orders\run-order.md`

The browser test wrote fictional data to the localhost test profile and then emptied it again (`rev` is now 5). I stopped the server I started (PID 11892).

## What comes next

Run order row 11 is **WO-4.3, The boundary rule** (S, 🚩). Its one dependency, WO-3.1, is ✅ DONE as of 2026-12-15, so it is unblocked. WO-2.6, which depends on WO-2.4, is row 16 and also needs WO-2.5. Nothing has been dispatched.

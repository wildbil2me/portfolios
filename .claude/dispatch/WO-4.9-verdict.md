**PASS**

WO-4.9 (Mixed classes and assignments in one scan) passes. All three Acceptance lines check out from files and output I produced myself, and the mechanical pass is clean. No Acceptance line needs a person. Nothing was committed or pushed: `git log -1` is `7b67ea1`, the brief's starting commit.

## Acceptance

1. **A mixed scan shows each assignment and class as its own group, with the right counts.** ✅ verified.
   - **In Node.** I wrote my own script in the scratchpad, using the repo's `mixedBackup()` and `mixedScanPlan()` with `reviewOf()` and `reviewGroups()`. It printed:
     - the sum `{"scanned":39,"ready":38,"unresolved":1}`, with Held at 1 section · 1 page;
     - "Unit 3/4: Sample essay" at 8 sections · 17 pages ready: Block 2 is 4 · 8, Block 4 is 2 · 5, Block 10 is 2 · 4;
     - "Unit 5: Sample lab report" at 5 sections · 21 pages ready: Block 2 is 2 · 8, Block 4 is 3 · 13.
   - **The arithmetic holds.** 17 + 21 = 38 ready, plus 1 unresolved = 39 scanned, and 13 ready + 1 held = 14 rows.
   - **The student on two rosters is grouped correctly.** Cedar, Esme is on the Block 2 and Block 4 rosters. Her essay sits under Block 2 and her lab report under Block 4. The fixture has her lab report printed in Block 2 (Oct 8) and again in Block 4 (Oct 9), so the "newest print job" rule gives a different answer from "first roster". The test therefore proves that rule.
   - **In a real browser.** The Playwright browser was held by another session, so I drove headless Chrome over CDP myself. I served the app, imported `/shell/file-review.js` in the page and called `paintReview` into the real `#reviewList` with the real `shell.css`.
     - The sum line read "38 pages ready + 1 unresolved = 39 scanned".
     - There were 3 h3 headings (Held and the two assignments) and 5 h4 headings with the counts above.
     - Each of the 3 top-level children had `role="listitem"`, and 14 rows were drawn.
     - The assignment strip is 13px/700 on `rgb(248,249,252)`. The class label is 10px/700 uppercase `#6b7a8d`. The padding is 20px, and 14px at 375px.
     - I read both screenshots, at 1280px and 375px, and the layout is correct.
     - The only console message was the existing `apple-mobile-web-app-capable` deprecation warning.
   - **The code.** The grouping is `reviewGroups()` and `groupNode()` in `app/shell/file-review.js`. It reuses `classNameFor()` (line 315) rather than adding a second rule for a student's class.

2. **The soft length flag compares a section only with others of the same assignment.** ✅ verified.
   - `app/core/logic/quarantine.js` is unchanged; `git diff` shows nothing for it. Its norm was already keyed by assignment, so this deliverable is a test.
   - The new check in `tools/tests/quarantine.test.mjs` (around lines 208–244) uses lengths where a whole-scan median of 3 would flag every lab report. It asserts that the norms are `[2,4,2,4,2,2,4,4,2]` and that only the 3-page essay and the 5-page lab report are flagged.
   - My own run agrees: only Pine, Lark (essay) and Spruce, Nell (lab) carry Long, and the 375px screenshot shows the text "…of this assignment…".

3. **`node tools/test.mjs` passes.** ✅ verified. Exit 0, 60 `ok` lines, then `all passed`.

## Mechanical pass

- `node tools/test.mjs`: exit 0, 60 `ok`, `all passed`. `file-review.test.mjs` on its own shows its 8 `WO-4.9:` checks as ok.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`: `0 violations · 1 warning` and `PASS`. The warning, `mockups/interface.html:96 [SHAPE-01]`, was there before and is not in a file this work order touched.
- `git status --short`:
  - modified: `TESTING.md`, `app/shell/file-review.js`, `app/shell/shell.css`, `app/sw.js`, `data/samples/README.md`, `plans/work-orders/phase-4-split-review.md`, `tools/make-review-scan.mjs`, `tools/tests/file-review.test.mjs`, `tools/tests/quarantine.test.mjs`;
  - new: `.claude/dispatch/WO-4.9-brief.md`, `.claude/dispatch/WO-4.9-result.md`, `data/samples/portfolios-2024-2025-review-mixed-backup.json`.
  - The phase-file change is only the orchestrator's 🔍 AWAITING VERDICT status line.
- **Sweep, all clean.** No dependency manifest. No `prefers-color-scheme` or `data-theme`, and no custom property in the new CSS. The diff adds no `localStorage`, `fetch` or `location` use and no new import, and nothing in core changed. The new fixture is fictional: RV-series ids and `fakeFolderId…` folders. No `.env` was touched.
- The service worker cache moved to v50 with a note. No new shell file was added, and `sw.test.mjs` is ok.
- I started the server on port 5178 and my headless Chrome myself, and stopped both by their process ids (the server was pid 31428).

## Fixture assumption

- **Two-roster student.** A bug that grouped by "first roster" would be invisible if every two-roster student had been printed only by their first class. The fixture breaks this: Esme's lab report was printed last in Block 4, her second roster.
- **Per-assignment norm.** A whole-scan norm would be invisible if both assignments had the same length. The fixture breaks this too: 2 pages against 4, so a whole-scan median of 3 would flag differently.
- **Neither covers two classes with the same name.** Groups are keyed by class name, so two different classes both called "Block 2" would share a heading. The implementer raised this too; no roster rule is known to prevent it.

## Boundaries

- **Ticks.** The three ticks in TESTING.md's WO-4.9 section are true. The 🙋 at-desk steps are left unticked, and the phase file's Acceptance boxes are still unticked.
- **Small extras beyond the Deliverables**, which I consider acceptable:
  - the Long text adds "of this assignment" when a scan has more than one assignment;
  - a committed fixture and a `make-review-scan.mjs --mixed` option, for the at-desk run.
- **Out of scope honoured.** Nothing from WO-4.10 or WO-4.13, and no controls at the group level.
- **The reasoning survived.** The code still carries no class: the class comes from the roster and print jobs.
- **Found by the implementer, not in scope, for the owner to place.** In a mixed scan, `review.js` `assignmentFor()` (WO-4.8) gives a split-off or uncoded section the assignment of the coded section before it. So Assign… can offer the wrong assignment's students. The section stays held until a person acts, so nothing is filed wrongly by itself.
- **Optional, not an Acceptance line.** TESTING.md § WO-4.9 has a 7-step at-desk run in Chrome on the laptop. I did not drop the 6.7MB PDF through the file picker; I painted from the same decoded pages instead.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-4-split-review.md`
- `c:\dev\portfolios\.claude\dispatch\WO-4.9-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-4.9-result.md`
- `c:\dev\portfolios\app\shell\file-review.js`
- `c:\dev\portfolios\app\shell\shell.css`
- `c:\dev\portfolios\app\sw.js`
- `c:\dev\portfolios\tools\tests\quarantine.test.mjs`
- `c:\dev\portfolios\tools\tests\file-review.test.mjs`
- `c:\dev\portfolios\data\samples\portfolios-2024-2025-review-mixed-backup.json`
- `c:\dev\portfolios\TESTING.md`
- `c:\dev\portfolios\plans\work-orders\run-order.md`

Screenshots, if you want to look: `C:\Users\wtoomey\AppData\Local\Temp\claude\s\169133199023\scratchpad\w1280.png` and `C:\Users\wtoomey\AppData\Local\Temp\claude\s\169133199023\scratchpad\w375.png`.

## What comes next

Row 34 (WO-4.13) is deferred to Ship 2, so the next row to run is row 35, WO-5.2 Upload one PDF per confirmed section (🚩; test folders only until row 37). It depends on WO-4.7 and WO-2.2:

- **WO-4.7** is ✅ DONE.
- **WO-2.2** is still 🔨 IN PROGRESS. It owes only line 4's real revoke, which is to be run with WO-5.6's 🙋 line.

The orchestrator should decide whether that open WO-2.2 line blocks WO-5.2. Nothing has been dispatched.

**PASS WITH MANUAL CHECKS**

WO-4.15 has no ❌. All three Acceptance lines pass, checked by Node tests I ran myself and by reading the code. I could not look at it in a browser: the Playwright browser was locked by another session ("Browser is already in use for …mcp-chrome-8a018f7", the same error twice). So the browser step is left for the desk run below.

## Manual check for the owner

You have 1 thing to run: the 8-step desk run in `TESTING.md` § WO-4.15, "At the desk", on the laptop in Chrome, about 5 minutes. From here I could confirm that `data/review-mixed-scan.pdf` and `data/samples/portfolios-2024-2025-review-mixed-backup.json` both exist, and that the logic behind each step passes in Node. Only a screen can show:
- the pills drawn and turning solid green,
- focus landing on the first pill,
- the panel's wording laid out,
- the step 6 line and file name for Birch, Dov,
- the service worker moving to v51.

## Acceptance

1. **In a mixed scan, a held section with no code of its own can be assigned only after an assignment is chosen, and the row's line and file name then carry that assignment.** ✅
   - `app/shell/file-review.js` `assignChoices()`:
     - asks only when the section has no code and `assignmentsIn(split).length > 1`;
     - in that case `assignmentId` is `chosen` (if it is one of the options) or null, and never `assignmentFor()` or the fallback.
   - `app/shell/file.js:591`: `pickStudent` returns null while `drawn.assignmentId` is null, and line 593 hands the chosen assignment to `assign()`.
   - Test "WO-4.15: split off at the boundary…" covers:
     - no pill pressed, no student button and no search before a choice;
     - after choosing the lab report, its missing list, which the test asserts is not the essay's;
     - Finn's line `Sample Block 2 · Unit 5: Sample lab report · Pages 3–6 …`, his file `Unit 5 - Sample lab report - …`, and the stored code is the lab report's;
     - the sum balances after every step (34+5, then 38+1).
   - The cover-unread case and the "forgotten when the section changes" case are also tested.
2. **A section with its own code, and every section of a one-assignment scan, is assigned as before.** ✅
   - Code: `ask` is false when `own` is set or the scan names only one assignment, and then the WO-4.8 path runs unchanged.
   - Tests:
     - "…a section with its own code keeps its code's assignment…": held Wren and excluded Nell show no pills, and a passed-in choice is ignored.
     - "…a one-assignment scan's panel is as before": no pills, no filed-under line, the same first line, 3 missing students, focus in the search.
   - Every earlier WO-4.8, WO-4.11 and WO-4.14 check still passes.
3. **`node tools/test.mjs` passes.** ✅ I ran it, it printed `all passed`, and a second run printed `EXIT=0`.

## Mechanical pass

- `node tools/test.mjs`: every file `ok`, then `all passed`, exit 0.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`: `0 violations · 1 warning` (the old `mockups/interface.html:96 SHAPE-01`), then `PASS`.
- `git status --short` shows the ten files the result lists as modified, plus the brief and the result. HEAD is still `59f6fb3`, the brief's starting commit, so nothing was committed or pushed.
- Sweep:
  - no `package.json`, `deno.json` or `node_modules`;
  - no `prefers-color-scheme`, `data-theme` or `var(--` in any changed file;
  - no `localStorage` in the changed shell files;
  - the core change, `assignmentsIn()`, is pure, and the seam check passes;
  - no new address is built anywhere;
  - the pill attributes hold only the section's page and an index, and a test asserts no student id, name or assignment id appears in any attribute;
  - no `.env` was touched.
- Style: `.pill` matches the style book specimen (`design/style-guide.html:215-219`, coarse at :697), and TOGGLE-01 and TOGGLE-02 are both met (the solid on-state, `aria-pressed`, and `role="group"` with an `aria-label`).

## Boundaries

- **Out of scope was honoured.** No re-assigning of an already-assigned section, no guessing from the name crop or the page count, and nothing written to the record (the test checks `JSON.stringify(mixedYear) === mixedBefore` and `requests === 0`).
- **Ticks.**
  - The phase file's Acceptance boxes are not ticked. Its Status line reads `🔍 AWAITING VERDICT`, a status change, not a tick.
  - The implementer ticked the three Node-checked lines in `TESTING.md` § WO-4.15. Each tick's evidence holds, and no 🙋 line is ticked.
- **The reasoning survived.** The neighbour guess (`assignmentFor`) is no longer used for a section with no code in a mixed scan, which is the rubricPrint §3 point the work order exists for.
- **One judgement call by the implementer, documented, not a defect.** "Codes read for two or more" also counts codes given by `assign()` and those of excluded sections. A one-assignment scan cannot become mixed this way, because its only assignment is the one assigned.

## The fixture assumption

A bug here would be invisible if:
- the two assignments had the same students missing, or
- the boundary section's neighbour happened to be the right assignment.

The test data breaks both:
- The split is placed where `assignmentFor()` gives the essay but the pages are the lab report's, and the test asserts that guess is wrong.
- Block 10 printed only the essay, so the two missing lists differ, and the test asserts `notDeepEqual`.

Still assumed: the mixed year has only two assignments, both in the scan. "Others this year" is tested only by a third assignment added to a copy of the year and painted directly, not through the click path. The Node tests cover only one direction (essay before, lab after). Desk step 3 covers the other direction (lab before, essay after).

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-4-split-review.md` (WO-4.15, from the git diff)
- `c:\dev\portfolios\.claude\dispatch\WO-4.15-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-4.15-result.md`
- `c:\dev\portfolios\app\core\logic\review.js`
- `c:\dev\portfolios\app\shell\file-review.js`
- `c:\dev\portfolios\app\shell\file.js`
- `c:\dev\portfolios\app\shell\shell.js`
- `c:\dev\portfolios\app\shell\shell.css`
- `c:\dev\portfolios\app\sw.js` (v51)
- `c:\dev\portfolios\tools\tests\file-review.test.mjs`
- `c:\dev\portfolios\tools\tests\review.test.mjs`
- `c:\dev\portfolios\TESTING.md` § WO-4.15
- `c:\dev\portfolios\design\style-guide.html` and `c:\dev\portfolios\design\RULES.md` (TOGGLE-01, TOGGLE-02)
- `c:\dev\portfolios\plans\work-orders\run-order.md`

I wrote one throwaway fixture server, `C:\Users\wtoomey\AppData\Local\Temp\claude\s\495944803857\scratchpad\vserve.mjs`, outside the repo. I ran it on port 5179 for the browser check and stopped it (PID 19184) when the browser turned out to be locked.

## What comes next

This was row 33a of `plans/work-orders/run-order.md`. Row 34 (WO-4.13) is deferred to Ship 2. Row 35 is WO-5.2, "Upload one PDF per confirmed section". It depends on WO-4.7 (done) and WO-2.2, which is still `🔨 IN PROGRESS` and is owed a real revoke run with WO-5.6's 🙋 line (`phase-2-signin-folders.md:160`). WO-5.2 is therefore still blocked on WO-2.2, unless the owner decides otherwise.

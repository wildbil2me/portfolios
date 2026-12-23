# Result — WO-4.15 Choose the assignment when a scan holds more than one

Implementer, 2026-12-23. Nothing is committed or pushed. The phase file's Status and Acceptance boxes, ROADMAP and CHANGELOG are untouched; the CHANGELOG entry is drafted below.

## 1. Acceptance

1. **In a mixed scan, a held section with no code of its own can be assigned only after an assignment is chosen, and the row's line and file name then carry that assignment.** Met (Node).
   - **Code.**
     - `assignChoices(split, index, doc, query, fallback, chosen = null)` in `app/shell/file-review.js` decides whether to ask. It sets `ask` when the section has no code and `assignmentsIn(split)` holds two or more assignments.
     - When it asks, `assignmentId` is `chosen`, if that is among the `options`, and otherwise null. Neither `assignmentFor()` nor the expected-assignment fallback is used.
     - The panel draws the pills (`assignmentPills()`) and lists or searches nothing until an assignment is chosen.
     - `pickStudent()` gets its assignment from `scan.choices` (`drawn.assignmentId`), so before a choice it returns null.
   - **Test.** `tools/tests/file-review.test.mjs`, "WO-4.15: split off at the boundary…". The mixed fixture is split in the test: the lab-report cover on page 3 is missed, so pages 3–6 join Ada's essay, and they are split off at page 3.
     - `assignmentFor()` = the essay (the wrong guess, asserted).
     - The panel reads "This scan holds more than one assignment. Which one are pages 3–6 for?" with two pills in a `role="group"`, none pressed, and no student button and no search.
     - `pickStudent(…,'0')` → null. Sum 34 + 5 = 39.
     - After `chooseAssignment()` on the lab report: "These pages will be filed under Unit 5: Sample lab report.", and the missing list is the lab report's (computed from the prints, and different from the essay's).
     - After picking Finn: the line is `Sample Block 2 · Unit 5: Sample lab report · Pages 3–6 · 4 pages · 3 blank pages, kept · assigned by you`, the file is `fileName(Finn, LAB)` (`Unit 5 - Sample lab report - …`), the stored code is the lab report's, and the sum is 38 + 1 = 39.
     - A `cover_unread` page 3 asks too, and the choice is forgotten when the section changes.
   - **Mutation check.** I forced `ask = false`, ran the tests and got 3 FAIL, then restored the file and got 0 FAIL.
2. **A section with its own code, and every section of a one-assignment scan, is assigned as before.** Met (Node).
   - **Mixed scan, sections with their own code.** "WO-4.15: a section with its own code…": the held Short essay (Wren) and an excluded lab report (Nell) show no pill and "Whose is it? Printed <own assignment>…". `assignChoices` with `chosen = ESSAY` on Nell gives `ask:false, options:[], assignmentId: LAB`.
   - **One-assignment scan.** "WO-4.15: a one-assignment scan's panel is as before": no `.review-assignments` and no filed-under line, the same first line, 3 missing students, and focus in the search.
   - **Earlier checks.** Every WO-4.8, WO-4.11 and WO-4.14 check passes unchanged.
3. **`node tools/test.mjs` passes.** Met.
   - `node tools/test.mjs` exited 0, printed 60 `ok` file lines and then `all passed` (read after it exited).
   - `node tools/tests/file-review.test.mjs`: 48 `ok`, no FAIL.
   - Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed `0 violations · 1 warning` (the old `mockups/interface.html:96 SHAPE-01`) and `PASS`.

I ticked the three lines in `TESTING.md` § WO-4.15. The phase file's boxes are left for the orchestrator.

**Not checked.** I did not render it in a real browser: no screenshot of the pills, and no check of the real focus ring or the coarse-pointer sizes. The CSS is asserted by regex in the tests. TESTING.md has an 8-step at-desk run (🙋) for this. Its numbers (33 + 6, then 35 + 4, Birch, Dov's line and file name, Nell becoming Short) come from a Node script I ran over the real fixture plan, not from clicking through the page.

## 2. Files changed

- `app/core/logic/review.js`: `assignmentsIn(sections)` (pure), and header docs, including a note on `assignmentFor()`'s limit.
- `app/shell/file-review.js`:
  - the header paragraph;
  - `assignChoices()` (the `chosen` argument, and `ask` and `options` in its result);
  - `assignmentPills()`;
  - the panel's question, the filed-under line and the hint.
- `app/shell/file.js`: `scan.chosen`, `choicesFor()`, `chooseAssignment()`; the choice is forgotten in `changed()`; `toggleAssign()` puts focus on the first pill; header docs.
- `app/shell/shell.js`: imports `chooseAssignment`, adds the `data-review-assignment` click and its header doc line.
- `app/shell/shell.css`: `.pill` (the style book's values) and its hover, `:active` and `.active` states; `.review-assignments`, `.review-assignments-other`; `.pill` added to the BTN-06 grouped selector; the coarse block gives `.pill` 44px and "Others" 13px.
- `app/sw.js`: CACHE v50 → v51, with a note. No new file.
- `tools/tests/file-review.test.mjs`: 7 checks and a header bullet.
- `tools/tests/review.test.mjs`: 1 check for `assignmentsIn`.
- `TESTING.md`: the § WO-4.15 section, after WO-4.9.

## 3. Decisions the work order left open

- **What counts as "more than one assignment".** It is every coded section, including assigned and excluded ones: `assignmentsIn()` is the same rule `reviewRows()` already uses for its `mixed` flag. In a one-assignment scan an assign can only use that one assignment, so a one-assignment scan never turns mixed by itself. A code naming an assignment the year does not have also counts, so the panel asks rather than guessing; that assignment is not offered, since it has no title and nothing to file under.
- **Where the scan's assignments come from.** The scan's own are listed in page order of their first section, then the year's others in the year's order, after the words "Others this year:".
- **The control.** I used pills (TOGGLE-01: exactly one of the row is chosen, so the solid green on-state; TOGGLE-02: `aria-pressed` and `role="group"` with an `aria-label`). This is the first `.pill` in `shell.css`, copied from the style book's values. Titles are cut with an ellipsis, with the whole title in `title`. Each button carries the section's key and its place in the list, never an assignment id, following the student buttons' habit.
- **Where the choice is kept.** It lives in `scan.chosen`, keyed by the section's first page, in the page only. `changed()` clears it for touched sections, so a split, exclude or assign never carries a choice over to other pages.
- **The expected-assignment fallback.** In a mixed scan it is not used for a code-less section. The work order says "with none chosen".
- **A cover seen but not read.** Its panel asks too, and "Someone else…" appears only once an assignment is chosen, as before when none was known. "Not a cover" stays.

## 4. Declined temptations and conventions set

- **Declined:**
  - changing an already-assigned section's assignment (out of scope);
  - any guess from the name crop or the page count;
  - showing the "filed under" line in one-assignment scans as well (the panel there must be unchanged);
  - regenerating or extending `make-review-scan.mjs --mixed`: splitting the fixture in the test was smaller.
- **Conventions set:**
  - `.pill` in `shell.css` is the app's single-choice control;
  - the hooks `data-review-assignment="<page>"` and `data-review-assignment-choice="<n>"`, with the ids kept by `file.js` in `scan.choices[key].options`.
- **Noticed, not acted on.** `assignmentFor()` is now used only for its own-code branch, plus the one-assignment case where any neighbour is right; its neighbour branches stay for one-assignment scans.

## 5. Draft CHANGELOG entry

```
### Changed
- Review: in a scan that holds more than one assignment, a held section with no code of its own (pages
  before the first cover, a cover whose code could not be read, pages split off) now asks which assignment
  it is for, one pill per assignment (the scan's first, then the year's others), none chosen, and says
  "These pages will be filed under <title>." before a student is picked; the missing students and the
  search are then that assignment's. Before, it took the assignment of the section beside it, which at the
  boundary between two assignments was the wrong one. Sections with their own code, and every section of a
  one-assignment scan, are unchanged. Nothing is written. (WO-4.15)
```

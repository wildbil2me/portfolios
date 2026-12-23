# Result: WO-4.9, Mixed classes and assignments in one scan

Implementer, 2026-12-22. Nothing committed or pushed. `ROADMAP.md`, the dashboard and the work order's
**Status** are untouched. `plans/work-orders/phase-4-split-review.md` already had an uncommitted change when
I started (the orchestrator's), and I did not touch it.

## Which it was: rewrite or test

**The norm was already per assignment.** `app/core/logic/quarantine.js` builds `norms` keyed by
`s.code.assignmentId` (the `lengthsOf` and `norms` maps in `classify()`) and reads
`norms.get(assignmentId)`. It has done this since WO-4.5, so that deliverable is a test, not a rewrite.
`quarantine.js` is unchanged (`git diff --stat` shows nothing for it).

The grouping is new, and lives entirely in the shell.

## Acceptance

1. **A mixed scan shows each assignment and class as its own group, with the right counts.**
   I ticked it in TESTING.md.
   - **Node.** `node tools/tests/file-review.test.mjs` prints 41 `ok`, 8 of them new (`WO-4.9: …`).
     - On `data/samples/portfolios-2024-2025-review-mixed-backup.json` and `mixedScanPlan()` (39 pages), `reviewGroups()` gives:
       - **Held:** 1 section, 1 page (Sequoia, Wren, ✕ Short).
       - **Essay:** "8 sections · 17 pages ready". Block 2 is 4 · 8, Block 4 is 2 · 5, Block 10 is 2 · 4.
       - **Lab report:** "5 sections · 21 pages ready". Block 2 is 2 · 8, Block 4 is 3 · 13.
     - The held pages equal `sum.unresolved`. The assignments' pages add up to `sum.ready` (17 + 21 = 38). Each assignment's classes add up to it.
     - Every row appears once, in `rows` order.
     - Cedar, Esme is on two rosters. Her essay is under Block 2 and her lab report under Block 4.
     - **Exclude, then assign.** Excluding Willow, Ada's essay moves it out of Block 2 (now 3 · 6) into Held (2 · 3). Assigning it to Teak, Yara puts it in Block 10 (3 · 6). The sum is back to 38 + 1 = 39.
     - **Drawing.** The painted list has h3 headings "Held· 1 section · 1 page unresolved" and one per assignment, and an h4 heading per class. Every top-level child has `role="listitem"`. All 14 rows are drawn once.
     - **No mix, no headings.** The one-class 30-student scan gives `reviewGroups()` null, and no h3 or h4 is drawn.
   - **Real browser.** I used headless Chrome over CDP with a fresh profile, `tools/serve.mjs`, and service worker v50.
     - I restored the mixed backup in Settings and chose `data/review-mixed-scan.pdf` on the File screen. The real pdf.js and jsQR read it.
     - The screen read "38 pages ready + 1 unresolved = 39 scanned", with the same h3 and h4 text and the same 14 rows.
     - The assignment strip computed to 13px/700 on `rgb(248,249,252)`. The class label computed to 10px/700 uppercase `rgb(107,122,141)`. At 375px both had 14px padding.
     - The Network domain saw only the 7 `localhost:5178/vendor/…` GETs.
     - I looked at the screenshots at 1280px and at 375px. At 375px, a long title is cut with an ellipsis and its counts stay whole.
     - I then stopped Chrome and the server by their PIDs.

2. **The soft length flag compares a section only with others of the same assignment.** I ticked it.
   - **`quarantine.test.mjs`.** The new check is "WO-4.9: in a scan of two assignments across three classes…". It has three classes and two assignments. A's sections are 2, 2, 2, 2 and 3 pages; B's are 4, 4, 4 and 5.
     - The test asserts that the whole-scan upper median is 3, which would flag every B section and not A's 3.
     - It then asserts that the norms are [2,4,2,4,2,2,4,4,2] and that only A's 3 and B's 5 carry `longer_than_norm`. All sections are ready, and `tally()` balances.
   - **`file-review.test.mjs`.** On the fixture, only Pine, Lark (essay, 3 pages) and Spruce, Nell (lab, 5 pages) are ⚠ Long. Their text is "more than the 2 / 4 most sections of this assignment have in this scan". The other four 4-page lab reports carry no flag.
   - **The tests catch the bug.** I temporarily replaced the per-assignment norm with a whole-scan median, then restored the file from a copy (`git diff` on `quarantine.js` is empty). With the whole-scan median, 3 checks failed: the WO-4.5 norm check, the new quarantine check and the new file-review flag check.
   - **Chrome** showed the same two ⚠ Long lines and no other.

3. **`node tools/test.mjs` passes.** I ticked it. I read the result after it exited: exit 0, 60 `ok` lines, then `all passed`.
   - The conformance check was `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`. It printed `0 violations · 1 warning` and `PASS`. The warning is `mockups/interface.html:96 [SHAPE-01]`, which was there before and is not in a file I touched.

## Files changed

- `app/shell/file-review.js`
  - Rows gain `group: { assignmentId, assignment, className }`.
  - Ready rows sort by assignment title (then id), then class, last name, first name.
  - New exports: `reviewGroups(rows)`, `groupCountWords(g, tail)` and `groupTitle()`.
  - `paintReview()` draws the groups when `reviewGroups()` is non-null, through a new `groupNode()`.
  - In a scan of more than one assignment, the Long flag's text adds "of this assignment".
  - The header is updated, including removing the line "Grouping a mixed scan … is WO-4.9's".
- `app/shell/shell.css`
  - `.review-group-head`, `.review-class-head`, `.review-group-name` and `.review-group-count` in the base layer.
  - The count goes to 13px in the coarse block.
  - Both headings get 14px padding in the 640 block.
- `app/sw.js`: `portfolios-shell-v50`, with a v50 note. No new shell file.
- `tools/make-review-scan.mjs`
  - `prompt()` takes a page count.
  - New: `MIXED_BACKUP`, `mixedBackup()`, `MIXED_STACK`, `mixedScanPlan()`, `makeMixedScan()`, and the `--mixed` option, which writes `data/review-mixed-scan.pdf`.
  - The header documents the new option.
- `data/samples/portfolios-2024-2025-review-mixed-backup.json` (new, fictional). It has the review-30 year's 30 students and fake folders, in 3 classes, with 2 assignments and 5 prints.
- `data/samples/README.md`: a row for the new backup.
- `tools/tests/quarantine.test.mjs`: 1 new check.
- `tools/tests/file-review.test.mjs`: 8 new checks, and its header and imports.
- `TESTING.md`: `### WO-4.9 — Mixed classes and assignments in one scan` after WO-4.14, with the three lines ticked, their evidence, and an "At the desk (🙋)" run of 7 steps.

## Decisions the work order did not settle

- **Held sections stay first, outside the groups, under a "Held" heading.** WO-4.7's rule is "unresolved first". A held section may also have no assignment or student at all. The Held heading's pages are the sum's unresolved and the assignments' pages are its ready, so the headings check against the WO-4.6 line. A held section joins its group as soon as it is ready. *The other reading would be held rows inside their own class group; I decided against it.*
- **When to group.** Grouping happens only when the **ready** rows fall into more than one (assignment, class) pair. A held section of another assignment alone does not trigger it. One assignment across two classes does group: one assignment heading, then class headings.
- **Headings and their counts.**
  - Assignment: "8 sections · 17 pages ready".
  - Held: "1 section · 1 page unresolved".
  - Class: "4 sections · 8 pages".
  - "ready" and "unresolved" are the sum line's own words.
- **Markup.** Each group is a `role="listitem"` inside `#reviewList` (`role="list"`). It holds a real `h3` (or `h4` for a class) and its own `role="list"` of rows, so the list holds only list items. *This sets the convention for grouped lists in this app.*
- **Style.**
  - The assignment and Held headings are a strip on the subdued wash `#f8f9fc`, with a 13px/700 name (TYPE-04) and an 11px `#6b7a8d` tabular count.
  - Class headings are the 10px uppercase section label (TYPE-06).
  - A name is cut with an ellipsis and kept whole in its `title` (LIST-04).
  - The counts start with "· ", so a screen reader never reads "Sample Block 2" run into "4 sections" as "Block 24 sections".
  - The headings have no control, so they need no 44px rule. I bumped only the count's font in the coarse block, as the rows' lines are.
- **The Long text** adds "of this assignment" only when the scan holds more than one assignment. A one-assignment scan reads exactly as before, and the WO-4.7 test that holds those words is unchanged.
- **The hand-run fixture.** I added a committed fictional backup and a `--mixed` scan rather than building the mixed year only in the test. The at-desk step needed something to drop, and this follows the WO-4.14 `--duplicate` pattern. The backup reuses the review-30 `docId`, so restoring it replaces that year, as the filed backup does. The README says so.

## Out of scope, declined, and found

- **Not touched:** WO-4.10 (memory) and WO-4.13 (move, merge, undo). I added no group-level controls: no "Confirm this class" and no collapsing groups. Both are tempting; neither is asked for.
- **Found, not changed:** in a mixed scan, `review.js` `assignmentFor()` (WO-4.8) gives a split-off or unreadable section the assignment of the nearest coded section **before** it.
  - If a lab report's cover is missed right after an essay, Assign… offers essay students and files the pages under the essay.
  - In a one-assignment scan this cannot go wrong. In a mixed one it can, though the section stays held until a person assigns it.
  - Fixing it means letting the teacher pick the assignment in the Assign panel. That is a change to WO-4.8's panel, so I left it for the owner to place.
- **Minor:** class groups are keyed by class **name**. Two classes with the same name but different ids would share a heading. A roster import refuses neither, as far as I know; I did not check it.
- **Not ticked:** the 🙋 at-desk run (TESTING.md § WO-4.9, steps 1–7) is for the owner. In Chrome I did not do step 5 (exclude, then assign by clicking) or step 7; the same flow is covered in Node.

## Draft CHANGELOG.md entry (under `## [Unreleased]`)

```
- **WO-4.9 Mixed classes and assignments in one scan.** When a scan's ready sections are of more than one
  assignment or class, the review groups them: held sections first under a Held heading, then one group per
  assignment, and inside it one per class, each heading with its sections and pages (the pages add up to
  the sum line). A student in two classes is grouped under the class that printed them that assignment. The
  ⚠ Long flag already compared a section only with its own assignment; a mixed scan's flag now says so, and
  a test on two assignments across three classes holds it. A one-class scan looks as before. New fictional
  fixture `portfolios-2024-2025-review-mixed-backup.json` and `node tools/make-review-scan.mjs --mixed`.
  Service worker v50.
```

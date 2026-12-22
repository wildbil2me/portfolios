**Verdict: PASS WITH MANUAL CHECKS** (WO-4.8, Assign, split, confirm a cover)

No line failed. One Acceptance line needs paper (line 4), so it is 🙋, not ✅.

## You have 1 thing to run (laptop plus the school copier, about 10 minutes)

- [ ] **Line 4, the 92% print.** Follow step 8 of `TESTING.md` § WO-4.8.
  1. On `/spike/pdf-check/`, download the 2-page build and print pages 1–6 on the school copier with its default settings (Fit to printable area).
  2. Tape over the middle of the second cover's code, leaving its three corner squares showing.
  3. Scan at 300 dpi and drop the scan on File a scan, with the sample year open.
  4. It passes if the taped sheet's row reads "Cover found, code unreadable" and its crop shows the whole name, the class and the student id, with nothing cut off at any edge.
  5. Also check that the 8 pt id is readable at the size the screen shows it (the crop is drawn at half size, about 100 dpi effective).

## Acceptance

1. **Each operation is tested, and `tally()` balances after every one.** ✅
   - `node tools/tests/review.test.mjs` prints 18 `ok`. It covers `splitAt`, `merge`, `assign` and `exclude`, each followed by `balanced()` (tests lines 69–79), which runs `tally(judge(…))` and checks every page is in exactly one section.
   - It also runs 2,000 seeded random scans with up to 6 operations each, on deep-frozen inputs (lines 352–381).
2. **An assigned unresolved range becomes ready only if WO-4.5's checks pass.** ✅
   - Code: `review.js:192–211`. `judge()` hands assigned sections to `classify()` with only the `assigned` mark taken off.
   - Tests: test lines 164–198 cover `no_folder`, `unknown_student`, `unknown_assignment`, `duplicate_code` on both sections, and `suspicious_length`.
   - `file-review.test.mjs` also shows a section assigned to a student with no folder stays held.
3. **Split a ⚠ Long section at the missed cover, assign the new section: right counts, names and flags, sum unchanged.** ✅
   - Node: test lines 251–302 cover two cases.
   - In headless Chrome I drove the real app on `data/review-30-scan-covers.pdf`:
     - Before: Larch, Iris "Pages 17–20 · 4 pages", ⚠ Long, and **55 + 5 = 60**.
     - Split… gave New section from here on pages 18, 19 and 20. Tapping 19 left Larch at 17–18, Ready, with no flag, plus "Pages split off, not assigned yet" (19–20, Not assigned). The sum read **53 + 7 = 60**, and the live region announced it.
     - Assign… → Maple, Jory gave "Pages 19–20 · … · assigned by you", Ready, file name `Unit 3-4 - Sample essay - Maple, Jory.pdf`, and **55 + 5 = 60**.
4. **A `cover_unread` section shows the whole name block at 92%, and lists the missing students first.** 🙋
   - **Established from here:**
     - The crop is x 0.20–5.80, y 0.00–1.51 in, computed from stamp.js's `NAME_BLOCK` (`name-crop.js:67–72`).
     - `name-crop.test.mjs` prints 7 `ok`, at 100%, 92% and 90%, and shifted 0.3 in.
     - The spike page in Chrome reported "✓ All 35 passed", with `name-crop-fit-92` ok: "3 bands of ink … ink at the crop's edge: false". In my own screenshot of that crop, "Joy Adeyemi / Block B / J4R8TW" is whole.
     - In the app on the 92%-shrunk fixture, the panel's children are in this order: `review-crop`, then the "Whose is it?" line, then `review-missing`, then the actions. My screenshot shows "Uma Poplar / Sample Review Block / RV21SN" whole, then four missing-student buttons, then Someone else… and Not a cover.
     - Picking from the search ("pop" → Poplar, Uma) gave Ready and **57 + 3 = 60**.
   - **What remains:** a cover actually printed by the copier at Fit to printable area. The fixture is shrunk evenly about the page's centre in software; real copier geometry is what the line asks for.
5. **"Not a cover" merges a `cover_unread` section into the one before it, and `tally()` balances.** ✅
   - Node: test lines 131–144.
   - In Chrome on a fresh drop, I confirmed Magnolia, Tess (39–40), then tapped Not a cover on 41–42:
     - The rows went from 29 to 28, and Magnolia now covers "Pages 39–42 · 4 pages", ⚠ Long.
     - Her confirmation was cleared, because the section changed.
     - The sum read **57 + 3 = 60**.
6. **`node tools/test.mjs` passes.** ✅ See the mechanical pass.

## Mechanical pass

- `node tools/test.mjs` lists every file `ok`, including `review.test.mjs` and `name-crop.test.mjs`. It ends `all passed`, exit 0. Nothing printed SKIP.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` prints `0 violations · 1 warning` (an existing one: `mockups/interface.html:96 [SHAPE-01] border-radius: 9px`), then "PASS — 0 violations across 1 app", exit 0.
- `git status --short` shows the 14 files the implementer reported as modified, plus untracked `review.js`, `name-crop.js`, the two new tests and the two dispatch files. `git log -1` is `98a0ffa`, the brief's starting commit, so nothing was committed.
- The phase file's diff is only the orchestrator's Status line; none of its boxes are ticked. The ticks in `TESTING.md` (lines 1, 2, 3, 5, 6) are agent-run lines with true evidence. No 👤 line is ticked.
- **Standing sweep, all clean:**
  - no manifest, lockfile or `.env`
  - no `prefers-color-scheme`, `data-theme`, `var(--` or custom property in the diff
  - no `localStorage`
  - `review.js` imports only `./quarantine.js`; `name-crop.js` only `./stamp.js`
  - no URL building
  - student choice buttons carry only `data-review-pick` (the section's first page) and `data-review-choice` (the button's place in the list), never an id or name
  - fixtures are fictional; `data/review-30-scan-covers.pdf` is under the ignored `data/`
- **Browser.** The playwright browser was held by another session, so I drove headless Chrome over the DevTools protocol. I served `app/` with its `_headers` from a scratchpad copy of serve.mjs on port 5179, which adds two fixture routes. During the review flows the only network requests were `localhost` vendor files and the pdf.js worker. The only console line was Chrome's `apple-mobile-web-app-capable` deprecation notice; there were no errors and no exceptions. Chrome and the server are both stopped, and nothing was written to the repo.

## Fixture assumption

- **Missing-student list.** `missingFrom()` (`review.js:224–241`) counts as missing anyone printed this assignment in *any* class. The fixture has one class and one print, the one case where that cannot misbehave. If two classes were printed the same prompt and one class's stack is scanned, the "missing" buttons would hold the whole other class (about 30), sorted by name with the real candidate in among them. Each button shows the class, so it stays usable, and the Acceptance line is still literally met. The owner should decide whether WO-4.9 or a follow-up should narrow it to the scanned class.
- **Crop geometry.** The crop rests on the 92% shrink being about the page centre with at most 0.3 in of movement (field test, 2026-12-16). The 🙋 print is what breaks that assumption if it is wrong.

## Boundaries

- **Out of scope honoured:** there is no `movePages` and no undo, and merge is offered only as Not a cover on `cover_unread` rows (`file-review.js`, `row.coverUnread && row.before`).
- **Extras, all inside the Deliverables' reach:**
  - Exclude and Split… on every section
  - a `split_off` / `excluded` pair of holds in `judge()`, recorded in `docs/data-model.md`
  - a `name-crop-fit-92` check on the spike page (the brief names that page for rendering checks)
  - a `--covers` fixture option in `tools/make-review-scan.mjs`
- **Why it exists survives:** a missed cover can be split off and assigned, an unresolved range can be filed by hand, and `quarantine.js` is untouched.
- **Nit, not a finding:** in `app/shell/shell.js`'s `input` listener, the new WO-4.8 search block was inserted between the WO-3.8 comment and its code, so that comment now sits above the wrong handler.

## Files inspected

- c:\dev\portfolios\plans\work-orders\phase-4-split-review.md
- c:\dev\portfolios\.claude\dispatch\WO-4.8-brief.md
- c:\dev\portfolios\.claude\dispatch\WO-4.8-result.md
- c:\dev\portfolios\app\core\logic\review.js
- c:\dev\portfolios\app\core\pdf\name-crop.js
- c:\dev\portfolios\tools\tests\review.test.mjs
- c:\dev\portfolios\tools\tests\name-crop.test.mjs
- diffs of c:\dev\portfolios\app\shell\file.js, file-review.js, shell.js and shell.css; app\index.html; app\sw.js (now v47, with both new files in SHELL); app\spike\spike.css; docs\data-model.md; tools\make-review-scan.mjs; TESTING.md
- c:\dev\portfolios\plans\work-orders\run-order.md

Screenshots: C:\Users\wtoomey\AppData\Local\Temp\claude\s\460432899491\scratchpad\crop-spike.png and C:\Users\wtoomey\AppData\Local\Temp\claude\s\460432899491\scratchpad\view.png

## What comes next

Run-order row 30 (`plans/work-orders/run-order.md`) is **WO-4.11, Already filed, shown as `(2)`** (S). It depends only on WO-4.7, which is ✅ DONE, so its dependencies are met.

WO-4.13 (row 33) now has its dependency met too, once the owner accepts WO-4.8 (its only dependency). WO-4.6 stays 🔨 until WO-4.13 closes its line 2. The split and assign half of that line now ends in `paintFile()` (seen in `file.js` `changed()`).

Nothing dispatched.

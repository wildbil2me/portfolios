# Result: WO-4.6, the arithmetic on screen

Implementer, 2026-12-22. Nothing committed or pushed. Status, ROADMAP and CHANGELOG are untouched.

## 1. Acceptance, line by line

**[x] The sum shows on every review, and matches the scan's page count.**
- **What I built.** `app/core/logic/tally.js` exports `tally(sections, scanned)`, which returns `{ scanned, ready, unresolved }` in pages. `file-review.js` has a new `reviewOf(pages, doc)` that returns `{ sections, rows, sum, problem }` from one call. `paintReview` writes `sumWords()` into a new `<p class="review-sum" id="scanSum">`, which is the first thing in `#scanReview`, above the tiles. `scanned` is `pages.length`, the PDF's own page count.
- **Node.** `tools/tests/file-review.test.mjs`, check "the sum shows on every review and matches the scan's page count…":
  - the 30-student fixture reads `57 pages ready + 3 unresolved = 60 scanned`;
  - the short variant reads `55 pages ready + 4 unresolved = 59 scanned`;
  - a 1-page scan reads `0 pages ready + 1 unresolved = 1 scanned`.
  
  Each time `sum.scanned === results.length`, and the `srLive` announcement contains the same words. The first WO-4.7 check now also asserts the sum line and the tiles.
- **Chrome.** Headless Chrome 159 over CDP at localhost:5178. I restored the fixture backup through Settings, then read both fixture PDFs with the real pdf.js and jsQR.
  - `review-30-scan.pdf` (60 pages per `make-review-scan.mjs`) gave `57 pages ready + 3 unresolved = 60 scanned` at 14px, weight 600, `tabular-nums`. The tiles read `57 PAGES READY / 3 PAGES UNRESOLVED / 60 PAGES SCANNED / 30 BLANK, KEPT`. The live region read "Read 60 pages: 57 pages ready + 3 unresolved = 60 scanned. 28 sections ready, 2 held. The review is below." Clicking Confirm all ready left the line unchanged.
  - The short PDF (59 pages) gave `55 pages ready + 4 unresolved = 59 scanned`.
  - At 390 px with touch, `(pointer: coarse)` matches. The line is 342×21, one line, and scrollWidth is 390.
  - Screenshots, not in the repo: `C:\Users\wtoomey\AppData\Local\Temp\claude\s\866494802145\scratchpad\review-1280.png` and `review-390.png`.

**[ ] After any move, merge, split or assignment (WO-4.8, once built), it is recomputed and still balances.**
Not ticked, because WO-4.8 does not exist yet.
- **What is in place.** `reviewOf()` is the only path from a scan to both its rows and its sum. `paintFile()` is the only thing that draws them, and `rowsOf()`, `toggleConfirm` and `confirmAllReady` go through it too. Any WO-4.8 change that ends in a paint is therefore summed again.
- **Shown on the changes that exist now.** `file-review.test.mjs`, check "it is recomputed on every paint, and still balances…":
  - a folder removed moves that section's pages from ready to unresolved, and the line still reads `= 60 scanned`;
  - with the folder put back it returns to 57 + 3;
  - a Confirm repaints it unchanged.

**[x] A test shows `tally()` throws if a page is missing or doubled.**
`tools/tests/tally.test.mjs` (13 `ok`):
- **Missing.** A page lost in the middle, at the start, or at the end, where only the passed `scanned` can catch it. Also a scan with pages but no sections.
- **Doubled.** Two sections overlapping, and the same section given twice.
- **Net-zero.** A page doubled while another is lost, which sum correctly and are still caught page by page.
- **Past the end.** A section that runs past the last page.
- **Error type.** Every one is a plain `Error`, not a `TypeError`. Its message names pages and counts only, and a test checks it carries no id. Example: `pages do not add up: page 3 is in no section (4 ready + 0 unresolved = 4, not the 5 pages scanned). This is a bug, not a paper problem.`
- **On screen.** `file-review.test.mjs`, check "if the pages ever do not add up…": a scan whose page count is one more than its sections cover gets `reviewOf().sum === null`, `#scanReview` hidden, and the danger callout. The review is drawn again once the pages add up.

**[x] With a `cover_unread` section held (WO-4.12), `tally()` counts its pages as unresolved and still balances.**
- `tally.test.mjs`, check "a cover_unread section held (WO-4.12)…": in a class of 30 on a 3-page assignment, ST0012's pages 37–39 are `unresolved`/`cover_unread`, and `tally` returns `{ scanned: 90, ready: 87, unresolved: 3 }`. A scan holding only a seen cover and its pages gives 0 + 4 = 4.
- `quarantine.test.mjs`: `balances()` is removed, and its three uses now call `tally()`.
- Also "every split of 2,000 seeded random scans balances after classify()".

**[x] `node tools/test.mjs` passes.**
- `node tools/test.mjs` printed every file `ok`, including `tools/tests/tally.test.mjs`, then `all passed`, exit 0. It was re-run after the last edit: `TEST_EXIT=0`.
- Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` gave `0 violations · 1 warning`. The warning is the existing one in `mockups/interface.html:96`. Result `PASS`.

## 2. Files changed
- `app/core/logic/tally.js`: new.
- `tools/tests/tally.test.mjs`: new.
- `app/shell/file-review.js`:
  - imports `tally`;
  - adds `reviewOf()`, `sumWords()` and `sumProblemWords()`;
  - `reviewCounts(rows, sum)` now takes tally's sum, not `scanned`, and also returns `pagesReady` and `pagesUnresolved`;
  - `paintReview` draws the sum line, and the tiles are now counts of pages.
- `app/shell/file.js`:
  - `IDS.sum`;
  - `reviewFor()` replaces `rowsOf()`'s body;
  - `paintFile` withholds the review and shows the callout when the pages do not add up;
  - the read's announcement carries the sum;
  - a header section on the arithmetic.
- `app/index.html`: `<p class="review-sum" id="scanSum">` plus a note in the comment.
- `app/shell/shell.css`: `.review-sum`, plus a note in the coarse block. The sum line is text, not a control, so it needs no 44px target.
- `app/sw.js`: `./core/logic/tally.js` added to SHELL, and CACHE bumped to `portfolios-shell-v46` with its note.
- `tools/tests/file-review.test.mjs`: the tile assertion changed, `scanSum` added to IDS, the import list and sw list extended, and 3 new checks.
- `tools/tests/quarantine.test.mjs`: `balances()` replaced by `tally()`.
- `TESTING.md`: `### WO-4.6 — The arithmetic on screen` after WO-4.7's section.
- `plans/work-orders/phase-4-split-review.md` already showed as modified before I started (the orchestrator's status line). I did not touch it.
- I regenerated `data/review-30-scan.pdf` and `data/review-30-scan-short.pdf` with `make-review-scan.mjs`. They are fictional and gitignored.

## 3. Decisions the work order did not settle
1. **`tally(sections, scanned)` takes the scan's page count as an optional second argument.** The work order writes `tally(sections)`, but that alone cannot see a page lost at the end of the scan. rubricPrint's `split.mjs` checks against `doc.numPages`, the PDF's own count, and I lifted that. If `scanned` is left out, it defaults to the last page any section reaches, so `tally(sections)` still works for WO-4.8's tests. The shell always passes it.
2. **What `tally()` checks.** It does not only compare sums: every page from 1 to `scanned` must be in exactly one section, so a page doubled while another is lost is still caught.
   - A bad shape throws a `TypeError`: status not `'ready'`/`'unresolved'`, `pages` not equal to `to - from + 1`, or `from < 1`. This matches `quarantine.js`.
   - An imbalance throws a plain `Error`. The message wording is lifted from rubricPrint: "This is a bug, not a paper problem."
   - WO-4.8's excluded section must carry `status: 'unresolved'`. That is how the work order describes it ("kept in the arithmetic as unresolved").
3. **The tiles changed: every tile is now pages.** They were pages scanned / sections ready / sections unresolved / blank. They are now pages ready / pages unresolved / pages scanned / blank, kept, in the sum's order.
   - Section counts now appear only in words, on the line above the list ("2 sections are held… 28 sections are ready"). That keeps "57 pages ready" from sitting beside a bare "28 READY", which is the confusion the brief warned about.
   - This changes WO-4.7's screen. Its TESTING step 5 ("60 / 28 / 2 / 30") is now stale. I left WO-4.7's section as written and said so at the top of WO-4.6's section.
4. **"Always visible" means always shown, first in the review, on every review. The line is not pinned.**
   - The sum is never conditional: it shows whenever a review shows, including on an empty scan.
   - It is not sticky, so on a 30-row review it scrolls off with the list. A sticky line under the app's own sticky header was not tested on the iPad, and I judged it more than the work order asked.
   - If the owner reads "always visible" as pinned, that is a small CSS follow-up: `position: sticky` on `.review-sum`, offset below the header.
5. **When `tally()` throws, the review is withheld.** A thrown error is a bug (core-contract § 4), but the work order says a vanished page must be impossible to miss. So `reviewOf()` catches the throw and returns `problem`, and `paintFile()` then hides the review and shows the danger callout naming the page. That means nothing can be confirmed from a scan whose pages do not add up. The read's announcement says the same.

## 4. Declined, and conventions set
- **Declined:**
  - WO-4.8's operations, including any review.js stub;
  - a sticky sum line (decision 4);
  - updating WO-4.7's TESTING step 5;
  - a `docs/core-contract.md` note that `tally` takes `scanned` (§ 3 already says the split returns "the arithmetic").
- **Conventions set:**
  - `reviewOf()` is the one place that pairs rows with their sum, and every future review change should paint through it;
  - an imbalance message names pages and counts, never a student.

## 5. Draft CHANGELOG entry
```
### Added
- WO-4.6 — The arithmetic on screen: `tally(sections, scanned)` in `app/core/logic/tally.js` holds every
  page of a scan to exactly one section and returns pages ready + pages unresolved = pages scanned, throwing
  (a bug) when they do not add up. The review now opens with "57 pages ready + 3 unresolved = 60 scanned",
  recomputed on every paint, and its tiles count pages in the sum's order; a review whose pages do not add
  up is withheld behind a danger callout. `quarantine.test.mjs`'s hand-written `balances()` is replaced by
  `tally()`. Service worker v46.
```

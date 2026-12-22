**Verdict: PASS.** WO-4.6 (the arithmetic on screen) meets all five Acceptance lines, the mechanical pass is clean, and nothing needs a device. Line 2 is the one to read: it can only be met in part until WO-4.8 exists, and its box is rightly left unticked.

## Acceptance

1. **"The sum shows on every review, and matches the scan's page count": ✅ verified.**
   - I drove headless Chrome myself over the DevTools protocol, because the Playwright browser was already in use. I restored `data/samples/portfolios-2024-2025-review-30-backup.json` through Settings, opened Sample Review Block → File a scan, and set the real PDFs on `#scanFile`.
   - `review-30-scan.pdf`: the screen read "Read review-30-scan.pdf: 60 pages". The sum line read `57 pages ready + 3 unresolved = 60 scanned`, as the first element of `#scanReview`. The tiles read `57 PAGES READY | 3 PAGES UNRESOLVED | 60 PAGES SCANNED | 30 BLANK, KEPT`, and the live region carried the same sum.
   - `review-30-scan-short.pdf`: 59 pages, `55 pages ready + 4 unresolved = 59 scanned`.
   - Style: 14px, weight 600, `tabular-nums`, colour #1a1a2e.
   - At 390px with touch, `(pointer: coarse)` is true, the line is 342x21 and scrollWidth is 390.
   - The scanned figure is `pages.length` (`app/shell/file-review.js:136`). `app/core/pdf/read-scan.js:184-199` pushes exactly one result per page of `numPages`, so the figure is the PDF's own page count.
   - Console: only the old `apple-mobile-web-app-capable` deprecation warning. Service worker cache is `portfolios-shell-v46`.
2. **"After any move, merge, split or assignment (WO-4.8, once built), it is recomputed and still balances": ✅ as far as it can exist today.** The box stays open for WO-4.8 by the line's own wording.
   - `reviewOf()` (`file-review.js:132-140`) is the only path from a scan to its rows and its sum. `paintFile`, `rowsOf`, `toggleConfirm`, `confirmAllReady` and `readScanFile` all go through it (`app/shell/file.js:149-152`, 174, 272, 331, 349).
   - Nothing else in `app/shell/` calls `judgeScan` or `reviewRows`.
   - Recompute seen working: in Chrome, the sum was unchanged after Confirm all ready on both PDFs. In Node, `file-review.test.mjs` "it is recomputed on every paint" shows a folder removed moving that section's pages from ready to unresolved while the total still reads 60.
3. **"A test shows `tally()` throws if a page is missing or doubled": ✅ verified.** I ran `node tools/tests/tally.test.mjs`: 13 `ok`, exit 0.
   - Missing pages are tested at the start, middle and end of a scan. Doubled pages are tested as an overlap and as the same section given twice. A page doubled while another is lost (which sums right) is still caught. So is a section running past the end.
   - Every one throws a plain `Error`, as `app/core/logic/tally.js:68-80` shows.
4. **"With a `cover_unread` section held (WO-4.12), `tally()` counts its pages as unresolved and still balances": ✅ verified.**
   - `tally.test.mjs` "a cover_unread section held…" gives `{ scanned: 90, ready: 87, unresolved: 3 }`, and 0 + 4 = 4 for a scan holding only a seen cover and its pages.
   - `balances()` is removed from `tools/tests/quarantine.test.mjs`, and its three uses now call `tally()`.
5. **"`node tools/test.mjs` passes": ✅ verified.** It printed `ok` for every file, including `tally.test.mjs`, then `all passed`, exit 0.

## Mechanical pass

- `node tools/test.mjs`: `all passed`, exit 0. The seam check passes, and `tally.js` imports nothing.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`: `0 violations · 1 warning`. The warning is the existing one at `mockups/interface.html:96` (SHAPE-01). Result `PASS`.
- `git status --short`: the 9 modified and 4 new files the result lists, nothing else.
- `git log -1`: still `5d35630 WO-4.7: done — the review screen`. Nothing was committed or pushed.
- The phase file differs only in the orchestrator's status line, which now reads 🔍 AWAITING VERDICT. No Acceptance box in the phase file is ticked.
- Standing sweep found nothing:
  - no dependency manifest or `.env` file;
  - no dark mode, `data-theme` or CSS custom property;
  - no `localStorage` use and no new address;
  - no student data: `tally.js` errors name pages and counts only, and a test checks that.

## Fixture assumption

For a bug to be invisible, the sections would have to always tile the scan exactly, with no section ever changing status. Three things break that:
- `tally.test.mjs` hand-builds gaps, overlaps and overruns, and runs 2,000 seeded random scans through `splitPages` and `classify`.
- `file-review.test.mjs` fakes a scan that claims 61 pages to show the review is withheld behind the danger callout.
- The folder-removal test changes a section from ready to held.

Two related gaps, neither currently a defect:
- The sum is taken over `classify()`'s sections, not the rows drawn. Rows map one-to-one onto sections (`file-review.js:227`), so the two cannot differ.
- "Scanned" is the reader's result count rather than a second, independent page count. The reader cannot drop a page, because a page that fails stops the whole read.

## For the owner (not failures)

- **The tiles changed.** They now count pages (ready / unresolved / scanned / blank) instead of sections. That changes WO-4.7's screen, and its hand-run step at `TESTING.md:3592` ("60 / 28 / 2 / 30") is now stale. The note at `TESTING.md:3618` says "step 5 below", but that step is above. This was a reasonable answer to the brief's "keep the two from being confused".
- **"Always visible" is read as first in the review on every review, not pinned.** On a 30-row review the line scrolls away. If you want it pinned, it's a small CSS change (`position: sticky` on `.review-sum`).
- **`tally()` takes an optional `scanned` argument** beyond the `tally(sections)` the work order names, so a page lost at the end of a scan can be caught. Without the argument it still works as written.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-4-split-review.md`
- `c:\dev\portfolios\.claude\dispatch\WO-4.6-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-4.6-result.md`
- `c:\dev\portfolios\app\core\logic\tally.js`
- `c:\dev\portfolios\app\shell\file-review.js`
- `c:\dev\portfolios\app\shell\file.js`
- `c:\dev\portfolios\app\core\pdf\read-scan.js`
- `c:\dev\portfolios\app\index.html`
- `c:\dev\portfolios\app\shell\shell.css`
- `c:\dev\portfolios\app\sw.js`
- `c:\dev\portfolios\tools\tests\tally.test.mjs`
- `c:\dev\portfolios\tools\tests\file-review.test.mjs`
- `c:\dev\portfolios\tools\tests\quarantine.test.mjs`
- `c:\dev\portfolios\TESTING.md`
- `c:\dev\portfolios\plans\work-orders\run-order.md`

The Chrome driver script and screenshot are at `C:\Users\wtoomey\AppData\Local\Temp\claude\s\866494802145\scratchpad\v46\drive.mjs` and `C:\Users\wtoomey\AppData\Local\Temp\claude\s\866494802145\scratchpad\v46\shot-1280.png`. The server I started is stopped.

## What comes next

Row 29 of `plans/work-orders/run-order.md` is **WO-4.8, Move, merge, split, assign** (size L). It depends on WO-4.7 (committed 5d35630) and WO-4.12 (committed c6526a0), so its dependencies are met. When it is built, it closes WO-4.6's open line 2 by calling `tally()` after every operation and painting through `reviewOf()`. I have not dispatched it.

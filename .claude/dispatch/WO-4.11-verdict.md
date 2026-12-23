**PASS**

WO-4.11 passes. All four Acceptance lines are verified, the tests and conformance check are clean, and nothing needs a device or paper. Two things below need a decision from you, but neither fails the work order.

## Things for you to decide

1. **There is no way yet for the teacher to "confirm both" copies of a duplicate.** The second Deliverable says that if the teacher confirms both sections, the second is numbered after the first. The numbering is built and tested: page order, held or ready, and an excluded section never counts. But today a `duplicate_code` section is held, so it has no Confirm button. Assigning it to the same student holds it again, which was WO-4.8's choice. So that half of the Deliverable can't be reached from the screen. No Acceptance line covers it, so it is not a failure. The implementer correctly did not build a "Keep both" control. You need to decide whether that control goes in WO-4.13 or in its own work order. The implementer's report raises the same point in its § 3.
2. **The phase file has no ticks.** All four lines in `plans/work-orders/phase-4-split-review.md:562-565` are still `[ ]`. The auto-mode check blocked the implementer's edit, and they did not try another way. The ticks and their evidence are in `TESTING.md` § WO-4.11 instead. Every tick there is backed by evidence I found, and none of the four is a 👤 line. Ticking the phase file is for you or the orchestrator.

## Acceptance

- **With one earlier filing in the record, the section's file name ends `(2)` and says why.** ✅
  - **Code:** `suffixFor` and `suffixesFor` are in `app/core/logic/naming.js`. `reviewRows()` in `app/shell/file-review.js` works out the suffixes before the rows are sorted, then passes each one to `fileName()`. The reason line is drawn as its own `row-sub` under the file name.
  - **Browser, my own run** (headless Chrome over DevTools, fresh profile): I restored `data/samples/portfolios-2024-2025-review-30-filed-backup.json` through Settings. The confirmation read "1 print · 3 filings". I then loaded `data/review-30-scan.pdf` on File a scan.
  - Bram Alder's row reads "File name: Unit 3-4 - Sample essay - Alder, Bram (2).pdf" with "Already filed once: this will be (2)" directly under it.
  - Cleo Rowan's row reads "(3).pdf" with "Already filed twice: this will be (3)".
  - The sum line read "57 pages ready + 3 unresolved = 60 scanned".
  - **Node:** `naming.test.mjs` checks 0, 1, 2 and 9 earlier filings, and that only the same student and assignment count. `file-review.test.mjs` checks the rows.
- **With none, there is no suffix.** ✅
  - In the browser, 28 of the 30 file names have no `(n)`, and only the two suffixed rows have a reason line.
  - Node: the test "with no filing in the record, no section has a suffix" uses the plain review-30 year.
- **The suffix is computed from the record only; no request goes to Drive.** ✅
  - `naming.js` has no imports. `filingsOf(doc)` (`file-review.js:113`) reads `doc.portfolios.filings`.
  - My network log covered everything from loading the PDF onward. It held only my own fetch of the PDF and the seven `/vendor/…` files from localhost, and no other address.
  - `performance.getEntriesByType('resource')` found nothing outside the page's own origin.
  - In Node, a counting `fetch` stayed at 0 calls, and the frozen document did not change.
- **`node tools/test.mjs` passes.** ✅ I ran it: every test file printed `ok`, then `all passed`, exit 0.

Other checks:
- **Second Deliverable:** both copies held as `duplicate_code` was already true from WO-4.5 and is unchanged. The test "two sections for one student…" checks that both are held, the copies are numbered in page order, and excluding the first leaves the second ready as `(2)`.
- **After an assign:** a section excluded and then assigned back keeps its `(2)`; there is a test for it.

## Mechanical pass

- `node tools/test.mjs` printed `ok` for every test file and then `all passed`, exit 0.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed `0 violations · 1 warning` (the old `mockups/interface.html:96` SHAPE-01 warning) and `PASS`.
- `git status --short` lists these as modified: `TESTING.md`, `app/core/logic/naming.js`, `app/shell/file-review.js`, `app/sw.js`, `data/samples/README.md`, the phase-4 file (only the orchestrator's Status line), `tools/tests/file-review.test.mjs` and `tools/tests/naming.test.mjs`. Untracked: the brief, the result and the new filed-backup fixture.
- `git log -1` is still `f3b345e`, the brief's starting commit, so nothing was committed or pushed.
- **Standing sweep** of the diff, all clear:
  - no manifest, lockfile or `node_modules`;
  - no `prefers-color-scheme`, `data-theme` or CSS custom property;
  - no `localStorage`;
  - no URL or query string added;
  - `naming.js` imports nothing;
  - the fixture uses the fictional tree names and `fake…` ids;
  - no `.env` touched.
- The service worker was bumped from v47 to v48.

**How I ran the browser check:** the Playwright browser was already in use, so I could not use it. I served `app/` plus `data/` from a scratch server on port 5179 so the page could load the fixture and the PDF itself. That server does not apply `_headers`, so the CSP was not in force during my run. This WO adds no new address, so that does not affect the network line. I stopped Chrome and both scratch processes afterwards.

## Fixture assumption

**What would hide a bug:** the filed fixture has only one assignment. A bug that counted filings by student alone would give the same result there.
- **Does the data break it?** Yes. `naming.test.mjs` has a filing for the same student under `a_other02` and one for another student under the same assignment, and checks that only the matching pair counts. `suffixesFor` has a section with a different assignment, and that section stays unnumbered.

**A second one:** if duplicate sections were always next to each other, numbering in sorted row order could not be told apart from numbering in page order.
- **Does the data break it?** Yes. The test puts the duplicate at the end of the stack, and the numbers are worked out before the rows are sorted (`file-review.js:280`).

## Scope

There is no Out of scope section. `suffixesFor`, the extra wordings (twice, N times, earlier in this scan) and the new fixture all exist to serve the second Deliverable and the brief's hand check. I count none of them as unrequested extras. `fileName()`'s contract is unchanged. Why it exists still holds: the count comes from the record only, never from listing the student's Drive folder.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-4-split-review.md`
- `c:\dev\portfolios\.claude\dispatch\WO-4.11-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-4.11-result.md`
- `c:\dev\portfolios\app\core\logic\naming.js`
- `c:\dev\portfolios\app\shell\file-review.js`
- `c:\dev\portfolios\app\sw.js`
- `c:\dev\portfolios\tools\tests\naming.test.mjs`
- `c:\dev\portfolios\tools\tests\file-review.test.mjs`
- `c:\dev\portfolios\data\samples\portfolios-2024-2025-review-30-filed-backup.json`
- `c:\dev\portfolios\data\samples\README.md`
- `c:\dev\portfolios\TESTING.md`
- `c:\dev\portfolios\docs\data-model.md` (§ Filings, § Derived)
- `c:\dev\portfolios\plans\work-orders\run-order.md`

## What comes next

Row 31 of `plans/work-orders/run-order.md` is **WO-4.10, Memory, measured and said** (S, ✂). It depends on WO-4.2 and WO-4.7, and both are ✅ DONE as of 2026-12-22, so it is not blocked. WO-4.11 also clears the way for row 37, WO-5.5 "`(2)` and `(3)`, never an overwrite", which still waits on WO-5.4. I have not dispatched anything.

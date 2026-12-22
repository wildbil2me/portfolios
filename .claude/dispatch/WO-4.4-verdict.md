**PASS WITH MANUAL CHECKS** — WO-4.4, Every page kept, blanks labelled

No line failed. One check needs the owner's eyes: the two real field-test scans are run by hand. The work order's second deliverable was also not built as written. The written approach was not possible, and the owner needs to accept the change, or not, before WO-4.4 is closed (see "One owner decision" below).

## Acceptance list (read fresh from `plans/work-orders/phase-4-split-review.md:234`)

- **🙋 On the field-test scan, the backs are labelled blank and the marked pages are not; misses recorded with the threshold in `TESTING.md`.**
  - **What I could check:**
    - `TESTING.md` § WO-4.4 records the threshold (grey below 192, under 0.5 %, at 50 dpi), the ink figures per scan, and "Misses: none". `app/core/logic/blank.js:34-54` records the same.
    - In the browser at `/spike/pdf-check/`, the page showed "✓ All 34 passed." and no console errors. The only console message was the old `apple-mobile-web-app-capable` deprecation warning.
    - The `blank-labels-class-30` check printed, for both the 2-page and 1-page builds: "looks blank: 30; mislabelled pages []", and "the same with labels on and off: true".
  - **What I could not check:** running the real 62-page scans. My browser tools have no file upload; the file chooser opened and I could not fill it. So the implementer's "31 labelled blank, every even page, no odd page" is still a claim.
  - **First load, not a defect:** on the first load, `blank-labels-class-30` failed with "TypeError: a grey histogram is an array of 256 counts". The tab was still running the old service worker's (v43) `read-scan.js`. After one reload it was on v44 and passed. This is the documented service worker update, and step 1 of the at-desk steps warns about it.
- **✅ The page count of every section is the same with blank detection on or off (a test).**
  - `tools/tests/blank.test.mjs:181-191` runs 2,000 seeded random scans with labels on and with `null`. It checks `from`/`to`/`code`/`issue`, one `perPage` entry per page, the total page count, and that `classify()` gives the same answers.
  - `:193-207` is a class of 30 with a blank back after every cover.
  - Both were `ok` in my run.
- **✅ No code path drops or skips a blank page (a grep for any filter on `blank`).**
  - `blank.test.mjs:262-277` is the grep, run as a test over `app/` (not `vendor/`), with an explained allow-list. A listed line that disappears also fails, and `:279-290` shows that planted drops are caught.
  - I read the 9 allowed lines: 2 skip blank CSV rows in `roster-csv.js` (rows of a file, not pages), and 7 only count pages in the spike page. None are in `app/core/`.
  - I also read `labelBlanks` (`blank.js:93-121`). It loops `from..to` and pushes every page.
  - `quarantine.js` copies `perPage` and never reads `.blank`.
- **✅ `node tools/test.mjs` passes.** My run below.

## One owner decision

The second deliverable says the histogram comes "from the thumbnail it already renders, so no page is rendered twice". That thumbnail does not exist: `app/core/pdf/read-code.js:28` reads "ONLY THE CROP IS RENDERED", and `:74-81` draws only the top-right corner of the page.

- **What was built instead:** `read-scan.js:118-128` (`readGreys`) draws each page whole at 50 dpi.
  - It uses one extra canvas, reused across the scan.
  - It draws on the crop pass, before `page.cleanup()` (`:181-187`), from the page already open.
  - So each page is now drawn twice: once for the crop, once whole at 50 dpi.
- **Cost:** about 0.9 MB of canvas. The implementer measured about 5–12 ms a page; I did not re-time it.
- **Why I did not fail it:** the corner alone could not meet acceptance line 1, and the intent of the rule (flat memory, one reused canvas for each job) holds.
- **What it changes elsewhere:** the canvas counts in done WO-4.2/4.12 tests went up by one, and stay constant for any scan length (`tools/tests/read-scan.test.mjs`).
- **For the owner:** accept this, and ideally have the work order's deliverable text changed to match, before closing.

Smaller additions beyond the three deliverables, each in service of them:

- `quarantine.js` checks the shape of `perPage` and carries it through.
- `labelBlanks()` and `perPage` set a convention that WO-4.7 and WO-4.8 will use.
- The PDF check page gained ink and blank badges and the `blank-labels-class-30` check (the brief allows rendering checks there).
- `sw.js` went from v43 to v44, with `blank.js` added to SHELL.

No review-screen label and no `tally()` were built. This WO had no Out of scope list, and the brief's reading of its scope was respected.

## Mechanical pass

- `node tools/test.mjs`: every file `ok`, including `blank.test.mjs`, `read-scan.test.mjs` and `quarantine.test.mjs`; `all passed`, exit 0. No SKIP lines.
- `conformance.mjs c:/dev/portfolios --skip design/`: "0 violations · 1 warning" (the old `mockups/interface.html:96 [SHAPE-01]`); "PASS — 0 violations across 1 app".
- `git status --short`: the 8 modified and 4 untracked files listed in the result, nothing else. `.playwright-mcp/` is gitignored.
- `git log -1`: `c6526a0`, the brief's starting commit. Nothing was committed or pushed.
- **Standing sweep:**
  - No dependency manifest; the test runner checks this.
  - No `prefers-color-scheme`, `data-theme`, CSS custom property, `localStorage`, `fetch` or address added in the diff.
  - `blank.js` imports nothing; `check-core` passes.
  - No student data added: test ids are fictional, and `TESTING.md` holds only counts, page numbers and ink percentages.
  - No `.env` touched.
- The only phase-file change is the orchestrator's 🔍 status line; no Acceptance box is ticked there. The `[x]` ticks are in `TESTING.md`, written by the implementer as the brief asks.

## Fixture assumption

Both field-test scans' backs are the prompt's page 2: two printed lines and nothing written. The only written page is one pencil sheet, page 15 (1.10 %).

- **Narrow margin:** backs read up to 0.30 % and covers from 0.76 %, either side of 0.5 %.
- **What this data cannot show:**
  - A back with a small amount of faint writing, under 0.5 %, would be labelled blank. That is harmless here, because a label drops nothing, which is the whole point of rubricPrint §5.
  - A prompt whose page 2 carries heavier print would go unlabelled, which is the safe way round.
  - Pages that are not US Letter or are landscape. The threshold is a fraction of the page, so it should carry over.
- **What it does break:** the on/off and no-drop claims are tested on random labels, not on this data, so the narrow field-test set cannot hide a page being dropped.

## Owner checklist (you have 1 thing to run, about 3 minutes, on the laptop in Chrome)

- [ ] Follow `TESTING.md` § WO-4.4 "At the desk", steps 1–6.
  - Run `node tools/serve.mjs` and open http://localhost:5178/spike/pdf-check/. Reload once if a check fails on the first load.
  - In "Read a scan end to end", with 30 covers expected, choose `data/scan_wtoomey_2026-12-16-08-11-54.pdf`.
  - Pass: it reads "31 labelled blank", every even page carries a blank badge, and no odd page does (pencil page 15 is not labelled).
  - Optionally repeat with `…08-31-22.pdf`.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-4-split-review.md`
- `c:\dev\portfolios\.claude\dispatch\WO-4.4-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-4.4-result.md`
- `c:\dev\portfolios\app\core\logic\blank.js`
- `c:\dev\portfolios\app\core\logic\quarantine.js`
- `c:\dev\portfolios\app\core\pdf\read-scan.js`
- `c:\dev\portfolios\app\core\pdf\read-code.js`
- `c:\dev\portfolios\app\sw.js`
- `c:\dev\portfolios\app\spike\pdf-check\index.html`
- `c:\dev\portfolios\tools\tests\blank.test.mjs`
- `c:\dev\portfolios\tools\tests\read-scan.test.mjs` (diff)
- `c:\dev\portfolios\TESTING.md` (§ WO-4.4)
- `c:\dev\portfolios\plans\work-orders\run-order.md`

## What comes next

Row 27 of `run-order.md` is WO-4.7, The review screen (M). It depends on WO-4.2 (✅ done 2026-12-22) and WO-4.5 (✅ done 2026-12-16), so its dependencies are met. It does not depend on WO-4.4, though it will show WO-4.4's `perPage`/`blank` labels. The `/wo` for it is yours to start.

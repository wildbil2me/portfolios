**Verdict: PASS**

All five Acceptance lines check out, the mechanical pass is clean, and nothing is left for you to run. I checked everything myself in the browser, including the short-section scan the implementer had not run in Chrome.

## Acceptance

1. ✅ **A 30-student scan with one leading page and one unreadable code shows 28 ready and 2 unresolved, the unresolved first, each with its page range and reason.** I loaded the fixture year and gave the real `data/review-30-scan.pdf` to the File screen, which read it with the real pdf.js and jsQR.
   - The counts read "60 Pages scanned · 28 Ready · 2 Unresolved · 30 Blank, kept".
   - Row 1 is "Pages before the first cover", "Page 1 · 1 page", with a red ✕ No cover and its "Held: …" sentence.
   - Row 2 is "Cover sheet not read", "Pages 29–30 · 2 pages", with a red ✕ Unreadable code and "Held: the code on page 29 …".
   - The 28 ready rows follow in name order, Acacia, Arlo to Walnut, Zeb.
   - The progress line counted "Reading page n of 60…", then "…read whole: page 1, 1 of 31…" for the deep pass, then "Read review-30-scan.pdf: 60 pages in 82 seconds".
   - The code does this in `app/shell/file-review.js:242-245`: held sections first, then ready ones sorted by class, last name and first name.
2. ✅ **Each section shows its thumbnails, file name and flags; a short section's flag is firm, a long one's soft.**
   - In Chrome every row has one 80×104 canvas per page, and each blank page is labelled Blank.
   - The file names read like "File name: Unit 3-4 - Sample essay - Alder, Bram.pdf".
   - Hazel, Gwen (pages 12–14) is Ready with a gold ⚠ Long and "Not held: 3 pages, more than the 2 …".
   - I also ran `review-30-scan-short.pdf` in Chrome: 59 / 27 / 3 / 29. The third held row is Poplar, Uma, "Page 41 · 1 page", with a red ✕ Short, "Held: 1 page, fewer than the 2 printed", and no Confirm button.
3. ✅ **Reviewing writes nothing (`rev` unchanged) and makes no request to Google.**
   - In IndexedDB, the 2024-2025 record had `rev` 4 after the restore. After the read, one Confirm and Confirm all ready (28 of 28 pressed, then the button disabled), plus a 2 s wait, it was still `rev` 4, and its `updatedAt` was still the restore's time.
   - The browser's record of every request after the file was chosen lists 7 files, all `/vendor/…` on this site (pdf-lib, fontkit, jsQR, pdf.js and its worker, and the two Noto fonts). None went to Google.
   - In the code, `file.js` and `file-review.js` use only `store.getDoc()`. A grep found no `fetch`, storage or address use in them.
   - I treated that request record as the network panel: it is the same list of requests. One limit: it does not show anything pdf.js's worker might fetch on its own.
4. ✅ **`naming.js` is Node-tested, including a name with `/` and `:`.** `node tools/tests/naming.test.mjs` printed 10 `ok`. The check "a name and a title with / and : are written with neither" is at `naming.test.mjs:40`. `naming.js` imports nothing.
5. ✅ **`node tools/test.mjs` passes, and conformance shows no new violation.** Both outputs are below.

## Mechanical pass

- **`node tools/test.mjs`:** every file `ok` (including `naming.test.mjs`, `read-scan.test.mjs`, `libs.test.mjs` and `sw.test.mjs`), then `all passed`, exit 0. `file-review.test.mjs` has no line in the part of the output I kept, but run alone it printed all 14 checks `ok`.
- **Conformance:** `0 violations · 1 warning` (the old `mockups/interface.html:96` SHAPE-01 warning), then `PASS — 0 violations across 1 app.`, exit 0.
- **`git status --short`:** 11 modified and 9 untracked files, matching the result report's list plus the dispatch brief and result. `.playwright-mcp/` is git-ignored.
- **`git log -1`:** `b4a3bf1`, the brief's starting commit, so nothing was committed or pushed.
- **Standing sweep:**
  - No `package.json`, lockfile, `deno.json` or `node_modules`.
  - No `prefers-color-scheme`, `data-theme` or CSS custom property in the changed files.
  - No `localStorage` use in the new code; its only mention is inside a test's regex.
  - `naming.js` has no imports.
  - The fixture's 30 students are made up, named for trees (`RV01HN`…, `fakeFolderIdR001`…).
  - Thumbnails are canvases, so no address is built from a name, id or token.
  - No `.env` touched.
- **Browser console:** 0 errors. One warning, about the deprecated `apple-mobile-web-app-capable` meta tag, which was already there.

## Fixture assumption

- **One class.** The fixture has a single class, so the "by class" half of "ready ones by class and name" cannot show a bug here: only the name order was tested in practice. The code sorts by class name first (`file-review.js:243`), and WO-4.9's two-assignment, three-class scan is where that first gets real data.
- **`expectedCovers()` follows the class tab.** It counts covers for the class open on the tabs (`file-review.js:266`). If the teacher reads a scan while a different class is open, fewer covers may be expected and the deep pass may not run. That changes only when the deep pass runs, never what a section is, and the fixture cannot show it.
- **What the fixture does break.** Every student's second page is blank, but the long section's extra page has ink, and the short variant really drops a page. So the blank labels and both length flags are exercised.

## Things to know (no fix needed)

- **The implementer changed WO-4.2's file.** `app/core/pdf/read-scan.js` gained an optional `onThumbnail` hook. It is not out of scope: it serves the thumbnail deliverable and the phase's memory rule, since the thumbnails are copied from a drawing the reader already makes, with no extra render. Two new tests in `read-scan.test.mjs` count the renders and canvases.
- **WO-4.10's sentence was rightly left out.** If WO-4.10 is cut at the Dec 23 review, its "if trimmed" fallback says the File screen's own work order adds "Scans of up to about 60 pages have been read on this laptop." The implementer did not add it because that decision has not been made. Whoever decides it should carry that sentence.
- **The phase file has no ticks.** Its only change is WO-4.7's status line, now "🔍 AWAITING VERDICT". `TESTING.md` § WO-4.7 has implementer ticks with evidence, and none of those lines is a 👤 line.
- **Speed.** The read took 82 s in this Chromium (the implementer's run took 44 s), because the deep pass ran on 31 pages.

## Files inspected

- c:\dev\portfolios\plans\work-orders\phase-4-split-review.md
- c:\dev\portfolios\.claude\dispatch\WO-4.7-brief.md
- c:\dev\portfolios\.claude\dispatch\WO-4.7-result.md
- c:\dev\portfolios\app\core\logic\naming.js
- c:\dev\portfolios\app\shell\file.js
- c:\dev\portfolios\app\shell\file-review.js
- The diffs of c:\dev\portfolios\app\core\pdf\read-scan.js, c:\dev\portfolios\app\index.html, c:\dev\portfolios\app\shell\shell.js, c:\dev\portfolios\app\shell\shell.css and c:\dev\portfolios\app\sw.js
- c:\dev\portfolios\tools\tests\file-review.test.mjs (lines 152–414)
- c:\dev\portfolios\tools\tests\naming.test.mjs (check names)
- c:\dev\portfolios\tools\make-review-scan.mjs (header)
- c:\dev\portfolios\data\samples\portfolios-2024-2025-review-30-backup.json
- The diffs of c:\dev\portfolios\TESTING.md and c:\dev\portfolios\data\samples\README.md
- c:\dev\portfolios\plans\work-orders\run-order.md

## How I tested in the browser

I served `tools/serve.mjs`, plus a throwaway same-site relay on port 5179 at C:\Users\wtoomey\AppData\Local\Temp\claude\s\570883326711\scratchpad\proxy.mjs, so the git-ignored fixture PDFs could be handed to the file input. Both are stopped. The fixture year 2024-2025 is now restored in the Playwright browser's own storage, not in your own browser.

## What comes next

Row 28 of `run-order.md` is **WO-4.6 The arithmetic on screen** (🚩). It depends on WO-4.5 (done) and WO-4.7 (this one), so it is unblocked once you close WO-4.7. After it come row 29, WO-4.8 (depends on WO-4.7 and WO-4.12, both met), and row 30, WO-4.11. WO-5.2 (row 33) also waits on WO-4.7, and on WO-2.2.

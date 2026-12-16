**PASS WITH MANUAL CHECKS**

Nothing failed. The scan check page works, the tests pass, and the repo holds no scan. Three Acceptance lines (2, 3 and the post-sitting half of 4) depend on the owner's copier sitting and can't be closed from here.

## Acceptance

1. **✅ The check page reads a scanned PDF and reports hit rate, time and memory, with no name shown.**
   - **Built-in checks:** I served the page and loaded http://localhost:5178/spike/pdf-check/. `#result` reached `pass` with no failed checks.
     - `scan-read-class-30` printed "30 of 30 covers read (100 %), from 60 scanned pages … 60 pages in 3.6 s; 58 ms a page on average".
     - `scan-read-synthetic` printed "2 of 3 … from 7 scanned pages … Missed: P2X9HD".
   - **My own test through the panel:** I captured the 2-page build's blob, reversed its page order, removed pages 3–4 (one student), and fed it to `input#scanFile`.
     - Status read "✓ Read 58 pages: 29 of 30 covers on the fast path."
     - `missed: ["J4R8TW"]`, `others: []`, 58 rows.
     - Time line, memory line ("not measured by Chrome: …; Task Manager figure not typed in yet; JS heap …"), position line and page sizes were all present.
   - **No names:** none of Hương, Adeyemi, Łukasz, Joy or Nguyễn appear anywhere in `#scanPanel`'s text.
   - **Console:** 0 errors. One warning, which was already there before this change: the deprecated `apple-mobile-web-app-capable` meta tag.
   - **Code:** in `app/spike/pdf-check/pdf-check.js`, `readScanPages()` calls `readCode(libs, page, scanCanvas)` alone, reuses one OffscreenCanvas, runs `page.cleanup()` on every page and `task.destroy()` at the end.
   - **Memory source:** `measureUserAgentSpecificMemory()` is used when the page is cross-origin isolated. Otherwise the report says why and takes the Task Manager figure the owner types in. The work order allows that fallback.
   - **Codes, not names:** `scan-report.js` `classify()` keeps only ids or `PF…` text. A QR that isn't ours keeps only its kind.

2. **🙋 The owner's sitting on the school copier at 300 dpi, recorded in `docs/field-test-<date>.md`.**
   - **Done from here:** `docs/field-test-TEMPLATE.md` exists, and every measured cell is marked ⏳. It has a table for the marks, two scan columns (300 dpi and default settings), a table for every miss, the position table and the comparison row against rubricPrint's 5 of 5. TESTING.md § WO-4.1 has a 14-step checklist for the sitting.
   - **Still physical:** printing, marking, scanning and reading the scans at the copier.

3. **🙋 Hit rate recorded against rubricPrint's 5 of 5, and the verdict in qr-spec.md § 8.**
   - **Done from here:** `docs/qr-spec.md` § 8 has only "Verdict: pending WO-4.1's sitting". No verdict was invented, as the brief required.
   - **Still to do:** this needs the sitting's numbers and the owner's decision. It is not ticked anywhere.

4. **✅ No scan or sheet image in the repo** (as of now).
   - `git status --short` lists only text files.
   - I searched the whole tree, ignored files included, for `.pdf`, `.png`, `.jpg`, `.jpeg` and `.tif*` outside `.git/`, `app/` and `tools/tests/fixtures/`. The only hit was `./mockups/cover-sheets-mockup.pdf`, which is in the repo's first commit and is not a scan.
   - **This must be re-run after the sitting** (checklist step 14).
   - I deleted my own panel screenshot from the git-ignored `.playwright-mcp/`.

5. **✅ `node tools/test.mjs` passes.** Every file `ok`, including `scan-report.test.mjs`; "all passed"; EXIT=0.

## Mechanical pass
- `node tools/test.mjs`: "ok check-core.mjs: 8 file(s) under app/core/", "ok no dependency manifest outside .git/ (ARCH-10)", 33 test files `ok`, "all passed", EXIT=0.
- `conformance.mjs --skip design/`: "0 violations · 1 warning" (the old `mockups/interface.html:96 [SHAPE-01]`), "PASS", EXIT=0.
- `git status --short`: 6 modified files (TESTING.md, the two pdf-check files, spike.css, qr-spec.md, the phase file's Status line, which the orchestrator changed) and 5 untracked (brief, result, scan-report.js, the template, scan-report.test.mjs).
- `git log -1`: still `027eac6 WO-3.5`, so nothing was committed or pushed.
- **Standing sweep, all clean:**
  - No dependency manifest.
  - No `prefers-color-scheme`, `data-theme` or custom properties.
  - No storage use in the new code.
  - Nothing new builds an address. The only `createObjectURL` (pdf-check.js:392) is WO-3.5's existing download.
  - `app/core/` is untouched. The new code imports only `core/logic/payload.js`, `core/pdf/read-code.js` and `shell/libs.js`.
  - No `.env` touched.
  - The only names are the fictional CLASS_30.

## The fixture assumption
- **What the shipped checks assume:** every page has exactly the generated geometry. Covers come in order, upright, on odd pages, one per student, US Letter, with no offset or scaling.
- **What I broke:** order (reversed) and count (one student removed). The panel still reported correctly.
- **What no machine data here can break:** `readCode()` crops a fixed window in page inches. A real copier that scales ("fit to page", A4 media), shifts the image, adds `/Rotate`, or feeds the stack upside down makes every cover miss the same way. That would look like a symbol defect when it's really a scan-setting problem.
- **What the owner should do about it:** before judging the symbol, read the panel's "Page sizes" and "Where the codes landed" lines. If they are off the 8.50 × 11.00 in and x 7.30–8.10 / y 0.30–1.10 in that qr-spec.md § 4 expects, the misses come from the copier's setup, not the symbol. The template records both lines.

## Boundaries
- **Out of scope:** no deep pass, no core `read-scan.js`, no COOP/COEP headers, WO-4.2 and WO-4.10 not revised.
- **Minor finding, not a failure:** the implementer added a few extras no Acceptance line asks for: per-page position and tilt, page sizes, an Otsu-versus-raw-greys flag, and a `performance.memory` heap hint. They follow from the work order's "the table to compare against" (rubricPrint's position table) and are a handful of lines, but the owner should accept them knowingly.
- **Wording nit:** TESTING.md step 3 says "Copy … (`git mv`)" before the sitting, but `git mv` moves the file, and the template's banner says to rename it after the sitting.
- **Ticks:** TESTING.md ticks lines 1, 4 and 5 only. Each is true by my own checks, and no 👤/🙋 line is ticked. The phase file's Acceptance boxes are unticked.
- **Why it exists survived:** the check measures the fast path alone and makes no change to the symbol.

## Manual checks (one sitting by Fri 2026-12-18: the school copier, plus the laptop running Chrome at http://localhost:5178/spike/pdf-check/)
- [ ] Download the 2-page, 30-student build and print it duplex at 100 % on US Letter.
- [ ] Mark the sheets: pen on every sheet, one folded, one with a sticky note near the code, one crumpled and flattened, one with lined paper behind it.
- [ ] Scan A: face-up, 300 dpi, one PDF. Scan B: the copier's default settings. Keep both in `data/`.
- [ ] Read each scan in the panel with Chrome's Task Manager open, and type in the peak memory figure.
- [ ] Rename the template to `docs/field-test-<date>.md` and fill it. Check page sizes and code positions before blaming the symbol for a miss.
- [ ] Write the owner's verdict into qr-spec.md § 8.
- [ ] Re-run the `.pdf`/image search (Acceptance line 4).
- [ ] Then the maintenance step: revise WO-4.2 and WO-4.10.

## Files inspected
- c:\dev\portfolios\plans\work-orders\phase-4-split-review.md
- c:\dev\portfolios\.claude\dispatch\WO-4.1-brief.md
- c:\dev\portfolios\.claude\dispatch\WO-4.1-result.md
- c:\dev\portfolios\app\spike\pdf-check\pdf-check.js
- c:\dev\portfolios\app\spike\pdf-check\index.html
- c:\dev\portfolios\app\spike\pdf-check\scan-report.js
- c:\dev\portfolios\app\spike\spike.css
- c:\dev\portfolios\app\core\pdf\read-code.js
- c:\dev\portfolios\tools\tests\scan-report.test.mjs
- c:\dev\portfolios\docs\field-test-TEMPLATE.md
- c:\dev\portfolios\docs\qr-spec.md
- c:\dev\portfolios\TESTING.md
- c:\dev\portfolios\plans\work-orders\run-order.md

## What comes next
- **Next row:** row 7 of `plans/work-orders/run-order.md`, **WO-2.1 Google sign-in**. Its one dependency, WO-1.18, is ✅ DONE (2026-12-15), so it is unblocked.
- **The sitting doesn't hold it up:** run-order row 6 says "rows 7–22 go on meanwhile".
- **What does wait for the sitting:** WO-4.2 and WO-4.10 stay provisional until WO-4.1's sitting and maintenance step are done.

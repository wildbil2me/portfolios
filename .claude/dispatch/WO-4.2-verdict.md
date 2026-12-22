**PASS WITH MANUAL CHECKS**

I found no failures. One line needs the owner: reading a real copier scan, which I left alone because the scans in `data/` carry real student codes.

**You have 1 thing to run** (on the laptop, Chrome, about 5 minutes; the steps are in TESTING.md § WO-4.2 "At the desk"):
- [ ] Run `node tools/serve.mjs` and open http://localhost:5178/spike/pdf-check/. In the panel "Read a scan end to end", leave expected at 30 and choose `data/scan_wtoomey_2026-12-16-08-11-54.pdf`. It passes at "30 of 30 covers". Record the crop, deep and none counts and the time in TESTING.md. Then run it again with expected at 31, so the deep pass runs on real paper. It should still find 30, with deep at 0. Note the time.

## Acceptance (`plans/work-orders/phase-4-split-review.md:181-198`, read fresh)

1. ✅ **Pages shrunk to 92% and to 90% are read on the crop.**
   - Node: `read-scan.test.mjs:139-147` passes; I ran it.
   - Browser, real pdf.js: `read-scan-fit-92` and `read-scan-fit-90` both PASS, with paths `1:crop(K7M3QX) 2:none 3:crop(J4R8TW) 4:none 5:crop(P2X9HD) 6:none; deep-read pages []; 1 canvas(es) made`.
2. ✅ **A page saved sideways is read on the crop.**
   - Browser: `read-scan-sideways-90`, `-sideways-270` and `-synthetic-fit-sideways` PASS. The fixtures are 792×612 pages with a real `/Rotate` (`pdf-check.js` `reshape()`).
   - The Node stand-in draws symbols in upright coordinates, so it does not really test rotation. The browser checks do.
3. ✅ **The deep pass runs only when the crop comes up short, and only on pages where it found nothing.**
   - Code: `read-scan.js:148-149`.
   - Node: `:167-195`. With expected met, nothing is deep-read. With one cover short, 200 dpi renders land on pages 2, 3, 4 and 6 only, each the whole page at 1700×2200.
   - Browser: `read-scan-deep` reads pages `[2, 3, 4, 5, 6]` and never page 1.
4. ✅ **A cover upside down and a code moved down are found and marked `deep`.**
   - Browser: `read-scan-deep` gives `3:deep(J4R8TW) 5:deep(P2X9HD)`.
   - I also drove the panel with a fictional PDF I built in the page, with one cover drawn 180° in the bottom-left. It showed "✓ Read 6 pages: 3 of 3 covers (crop 2, deep 1)" with `Page 3 · J4R8TW ✓ DEEP`.
5. ✅ **A make-up scan deep-reads only the pages with no code.**
   - Node: `:207-213`.
   - Browser: `read-scan-make-up` gives `1:deep(J4R8TW) 2:none 3:crop(K7M3QX) 4:none; deep-read pages [1, 2, 4]`.
6. ✅ **One crop canvas and one deep canvas per scan, and every page cleaned up.**
   - Code: one crop canvas at `read-scan.js:124`. The deep canvas is made lazily at `:153`. `cleanup()` runs in a `finally` at `:142` and `:159`.
   - Node: `:249-287`. The 3-page and 50-page scans both make 2 canvases, with 2 cleanups per page.
   - Browser: `read-scan-class-30-memory` gives "deep-read 30 pages, all even … 2 canvas(es) made; every page cleaned up after each read: true; 60 pages in 28942 ms".
7. ✅ **`CROP` is unchanged.**
   - `read-code.js:51` still reads `{ x0: 0.65, y0: 0.00, x1: 1.00, y1: 0.30 }`. `git diff` shows only a header comment changed.
   - Test `:125-137` parses the Crop window row of `docs/qr-spec.md:99` and compares it with `CROP`.
8. 🙋 **A real scan read end to end, with the counts recorded.**
   - Established here: the panel works end to end on a fictional scan, and its status line and per-path counts render. TESTING.md has steps the owner can run cold.
   - What remains is physical: reading the real field-test scan and recording its counts. The line is unticked in both TESTING.md and the phase file.
9. ✅ **`node tools/test.mjs` and the seam check pass.** Output below.

## Mechanical pass

- **`node tools/test.mjs`** printed `ok check-core.mjs: 14 file(s) under app/core/`, then `ok no dependency manifest outside .git/ (ARCH-10)`. Every test file was `ok`, `read-scan.test.mjs` and `sw.test.mjs` among them, and it ended `all passed` with exit 0. No SKIP.
- **`node tools/test.mjs`, the read-scan file by name:** all 21 checks were `ok`.
- **`conformance.mjs --skip design/`** printed `0 violations · 1 warning`. The warning is the existing `mockups/interface.html:96 [SHAPE-01]`. It ended `PASS`, exit 0.
- **`git status --short`:** modified are TESTING.md, `app/core/pdf/read-code.js`, `app/spike/pdf-check/index.html`, `app/spike/pdf-check/pdf-check.js`, `app/sw.js` and the phase file (its Status line, changed by the orchestrator). New are `app/core/pdf/read-scan.js`, `tools/tests/read-scan.test.mjs` and the two dispatch files. `git log -1` is still `0f25bb7`, so nothing was committed.
- **Standing sweep:** I found none of the following:
  - a dependency manifest;
  - `prefers-color-scheme` or `data-theme`, or a CSS custom property;
  - `localStorage`;
  - `innerHTML` added;
  - an address built from data.

  `read-scan.js` imports only `../logic/payload.js`, `../logic/otsu.js` and `./read-code.js`. Nothing changed in `data/samples/`. No `.env` appears in the changed files.
- **Browser** (`/spike/pdf-check/`): "✓ All 32 passed." The console showed 0 errors and 1 warning, the existing `apple-mobile-web-app-capable` deprecation. I stopped the server I started (PID 28640).

## Boundaries

- **Out of scope was respected.** There is no memory measurement and no `'seen'` path. The crop window and the symbol are unchanged, and codes are not filtered by assignment.
- **The added code is on the work order's list.** The end-to-end panel is the deliverable named "a scan read end to end, with the count found on each path". The SW cache bump to v42 and the SHELL entry follow `sw.js`'s own rule, and `sw.test` passes.
- **Ticks are honest.** The implementer ticked TESTING.md lines only where I found the evidence, and left the 🙋 line unticked. Nothing in the phase file is ticked.
- **The reasoning survived.** The deep pass is gated on `coversFound < expected`, not on every miss, which is rubricPrint's rule.

## Fixture assumption

- **Pages that are not covers.** For the "only short scans go deep" logic to look right by accident, every page without a cover would have to be blank in the crop.
  - The fixtures break this one way: a page whose crop decodes a QR that is not ours counts as found and is not deep-read (Node `:215-220`).
  - They do not test a scan where the crop reads the same cover code twice, for example a student's cover scanned twice. `coversFound` counts it once, which is the safe direction: it makes the deep pass more likely, never less.
- **The 180° tries.** The upside-down fixtures would pass even without the 180° tries, because jsQR decodes rotated symbols on its own. The implementer's mutation run showed that, and only the order check catches the turns being removed. That is acceptable, since the work order asks for the tries and not for proof that they are needed.
- **Mixed scans.** Codes are not filtered by assignment, so a mixed scan could look full while one assignment is short. That is WO-4.9's to settle and is noted in the result.

## Files inspected

- c:\dev\portfolios\plans\work-orders\phase-4-split-review.md
- c:\dev\portfolios\.claude\dispatch\WO-4.2-brief.md
- c:\dev\portfolios\.claude\dispatch\WO-4.2-result.md
- c:\dev\portfolios\app\core\pdf\read-scan.js
- c:\dev\portfolios\app\core\pdf\read-code.js
- c:\dev\portfolios\app\core\logic\otsu.js
- c:\dev\portfolios\tools\tests\read-scan.test.mjs
- c:\dev\portfolios\app\spike\pdf-check\pdf-check.js
- c:\dev\portfolios\app\spike\pdf-check\index.html
- c:\dev\portfolios\app\sw.js
- c:\dev\portfolios\TESTING.md
- c:\dev\portfolios\docs\qr-spec.md
- c:\dev\portfolios\plans\work-orders\run-order.md

## What comes next

Row 25 of `plans/work-orders/run-order.md` is **WO-4.12, A cover seen but not read** (S). It depends only on WO-4.2. Once the owner accepts this verdict, and runs or defers the 🙋 line, nothing blocks it. Rows 26 (WO-4.4, which needs WO-4.2 and WO-4.3) and 27 (WO-4.7, which needs WO-4.2 and WO-4.5) are unblocked by this as well.

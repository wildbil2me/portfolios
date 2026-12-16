PASS

WO-3.4 (Read a code, and preflight). Verified cold on 2026-12-15 against `c:\dev\portfolios\plans\work-orders\phase-3-print.md` lines 212–249.

## Acceptance

1. **`otsu.js` is tested in Node on a known histogram and on an all-white one.** ✅ I ran `node tools/tests/otsu.test.mjs` and it exited 0 with 12 `ok` lines. These include:
   - "a known histogram: two levels, 20 and 220 … (20)"
   - "a known histogram worked by hand: 0×2, 1×1, 6×1, 7×2 splits at 1 … (361)"
   - "brute force agrees on 50 random histograms"
   - "an all-white histogram has no two classes: -1, so nothing is black"

   `app/core/logic/otsu.js:50` returns -1 when fewer than 2 grey levels are occupied, and `:73` then makes every pixel white.

2. **Preflight passes a correctly stamped class on `/spike/pdf-check/`, and names the student and page for each of the three broken samples, with the right failure for each.** ✅ I served the app and drove the page with Playwright. `#result` reached `state: "pass"`. The page's checks read:
   - `preflight-correct`: "passed; Nguyễn Thị Hương p1 decoded, in its rectangle; Joy Adeyemi p3 …; Łukasz Żółć p5 …; failures: none; 6 pages in 776 ms"
   - `preflight-wrong-payload`: "blocked; 1 failure(s): Joy Adeyemi (J4R8TW), page 3: preflight_decode, found "PF1|J4R8TW|a_wrong00001", expected "PF1|J4R8TW|a_k3j9x0q2mz""
   - `preflight-moved`: "… Joy Adeyemi (J4R8TW), page 3: preflight_position, symbol at x 7.00–7.80, y 0.30–1.10 in"
   - `preflight-extra-code`: "… Joy Adeyemi (J4R8TW), page 4: preflight_extra_code, found "PF1|P2X9HD|a_k3j9x0q2mz" (ours)"

   Each broken check passes only when preflight blocks with exactly one failure, of that reason, for J4R8TW, on that page (`brokenCheck()` in `pdf-check.js`). The console had 0 errors. Its one warning is the old `apple-mobile-web-app-capable` deprecation from the page's meta tag, unrelated to this work.

3. **`readCode()` renders the crop, not the page (the canvas it uses is the crop's size at 300 dpi).** ✅ I read `canvas#cropRender` directly in the browser: 893 × 990, `data-dpi="300"`. A whole page would be 2550 × 3300.
   - In the code, `app/core/pdf/read-code.js:74-81` sizes the canvas from `cropRect()` and renders with a viewport offset by (-1657, 0).
   - In Node, `read-code.test.mjs` printed "on US Letter at 300 dpi the crop is 893 × 990 px from (1657, 0)".
   - `read-code.js` never creates a canvas.

4. **The code is reported at x 7.30–8.10 in, y 0.30–1.10 in, ± 0.02 in, for the correct sample.** ✅ The `read-code` check printed "decoded "PF1|K7M3QX|a_k3j9x0q2mz" (after Otsu); symbol at x 7.300–8.100, y 0.300–1.100 in". That is exact, well inside ± 0.02 in.

5. **`node tools/test.mjs` passes, and the seam check passes.** ✅ It exited 0. It printed "ok check-core.mjs: 7 file(s) under app/core/", then "ok no dependency manifest outside .git/ (ARCH-10)", then every test `ok` including `otsu.test.mjs` and `read-code.test.mjs`, then "all passed".

## Mechanical pass

- `node tools/test.mjs`: exit 0, "all passed" (quoted above).
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`: "0 violations · 1 warning · 2 stale", "PASS".
  - The warning is the old `mockups/interface.html:96 [SHAPE-01]`.
  - The 2 stale files are `design/RULES.md` and `design/style-guide.html` (the vendored copy has 156 rules, the canonical style book 155, ARCH-09).
  - `design/` was last changed in c5f7931 (Dec 13) and this work did not touch it, so the canonical style book changed. That is not a WO-3.4 finding, but the owner should re-copy `design/`.
- `git status --short`: only the work order's files are changed, plus the orchestrator's Status line in `phase-3-print.md`. `git log -1` is still 3208c90, the brief's starting commit, so nothing was committed or pushed.
- Standing sweep over the new and changed files:
  - no dependency manifest, `.env` or `node_modules`;
  - no `prefers-color-scheme`, `data-theme` or CSS custom property;
  - no `localStorage`, `sessionStorage` or `indexedDB`;
  - core imports stay inside `app/core/`: otsu, payload, read-code and stamp;
  - no address carries a name or id;
  - the fixtures are fictional (Joy Adeyemi and others, the same ones WO-3.3 uses).
- `app/sw.js`: `CACHE` is bumped to `portfolios-shell-v20`, and the three new core files are on `SHELL`. `sw.test.mjs` passes.

## Fixture assumption I named, and how I broke it

The spike's class has three copies of **equal** length (2 pages each, codes on pages 1, 3 and 5). If the logic that maps pages to copies were wrong, that layout could hide it. I ran my own probe in the browser, importing the core modules directly, and none of the bugs it looked for were there:

- **Copies of 1, 3 and 2 pages:** preflight passed and put each copy's first page at 1, 2 and 5, which is correct.
- **The same layout with the middle copy unstamped:** exactly one failure, `preflight_decode`, J4R8TW, page 2, found null.
- **The right PDF with the `expected` order swapped:** two `preflight_decode` failures, on pages 2 and 5, each naming the code it actually found.
- **A short `expected`:** preflight throws "the PDF has 6 pages and the copies expected add up to 1".

A second assumption is that every page is Letter, so the reused canvas never changes size. The Node test covers an A4 page and a rotated page as `not_letter`.

## For the owner (not failures)

- **The canvas for preflight.** `preflight()` takes an optional 4th argument, `canvas`. Without one, it creates an `OffscreenCanvas` itself (`app/core/pdf/preflight.js:96`). The work order's signature is kept, and the seam check allows this, but it is a browser global used inside `core/pdf/`. It is documented in the file header and in the implementer's result §3.
- **The raw-greys retry.** `read-code.js:92-95` gives jsQR one try on the untouched pixels when the thresholded crop decodes nothing. This comes unchanged from rubricPrint's `readCode()` and stays inside the crop, so it is not the deep pass that Out of scope excludes. Preflight and the splitter share it, so it does not split their paths.
- **Ticks.** The implementer ticked all five WO-3.4 lines in `TESTING.md`, which the brief allows. All five are true by my own runs, and none is a 👤 line. The five Acceptance boxes in `phase-3-print.md` are still `[ ]`, for the orchestrator to tick.
- **Out of scope was honoured.** There is no deep pass, no stamp-area warning, and no real class PDF: the spike's `joinCopies()` only builds samples for the page.
- **Why it exists survives.** Preflight goes through the same `readCode()` crop and Otsu path that Phase 4 will import (`CROP`, `DPI` and `cropRect` are exported from `read-code.js`).

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-3-print.md`
- `c:\dev\portfolios\plans\work-orders\run-order.md`
- `c:\dev\portfolios\docs\qr-spec.md` § 2–7
- `c:\dev\portfolios\app\core\logic\otsu.js`
- `c:\dev\portfolios\app\core\pdf\read-code.js`
- `c:\dev\portfolios\app\core\pdf\preflight.js`
- `c:\dev\portfolios\app\spike\pdf-check\pdf-check.js`
- `c:\dev\portfolios\app\spike\pdf-check\index.html`
- `c:\dev\portfolios\app\sw.js`
- `c:\dev\portfolios\TESTING.md` (the WO-3.4 section)
- `c:\dev\portfolios\tools\tests\otsu.test.mjs` and `c:\dev\portfolios\tools\tests\read-code.test.mjs` (I ran both)
- `c:\dev\portfolios\.claude\dispatch\WO-3.4-brief.md` and `c:\dev\portfolios\.claude\dispatch\WO-3.4-result.md`

The local server is stopped. Playwright wrote its output to `.playwright-mcp/`, which `.gitignore` covers.

## What comes next

Row 5 of `c:\dev\portfolios\plans\work-orders\run-order.md` is **WO-3.5, One PDF per class, padded for duplex** (S). Its only dependency is WO-3.4, which is met once the owner accepts this verdict. Its note says "Book the copier sitting now", because row 6 (WO-4.1, the field test on real paper) depends only on WO-3.5.

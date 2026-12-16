# Result — WO-3.4 Read a code, and preflight

Implementer, 2026-12-15. Nothing committed or pushed. Status, roadmap, dashboard and CHANGELOG untouched.

## 1. Acceptance, line by line

**`otsu.js` is tested in Node on a known histogram and on an all-white one.** Met.
`node tools/tests/otsu.test.mjs` printed 12 `ok` lines and no FAIL. The known histograms:
- two levels (20 × 100 and 220 × 300) → 20;
- a hand-worked one (0×2, 1×1, 6×1, 7×2) → 1, the largest between-class variance (361; the working is in the test's comment);
- a page-like crop (paper 240–250, ink 15–40) → a value between the two that matches a brute-force search;
- 50 random histograms, each matching the brute force.

All-white (255 × 893·990) → `-1`, and `binarize()` of an all-white crop stays all white. The test also covers:
- one level, or none → `-1`;
- a histogram that is not 256 levels throws;
- the Rec. 601 luma weights;
- the input is never changed, and a handed buffer is reused;
- a grey, noisy, low-contrast code decodes with the vendored jsQR after `binarize()`.

**Preflight passes a correctly stamped class on `/spike/pdf-check/`, and names the student and page for each of the three broken samples, with the right failure for each.** Met, in headless Chrome.
I ran `node tools/serve.mjs` and loaded http://localhost:5178/spike/pdf-check/ in headless Chrome 
(`--headless=new`, fresh profile), driven over the DevTools protocol by a scratch script outside the repo
(`...\scratchpad\cdp\run.mjs`, Node's built-in WebSocket, no package). After it finished, `#result` read
`"state": "pass"`, no check had `"ok": false`, and no console message or exception was logged. The rows:
- `preflight-correct`: "passed; Nguyễn Thị Hương p1 decoded, in its rectangle; Joy Adeyemi p3 decoded, in its rectangle; Łukasz Żółć p5 decoded, in its rectangle; failures: none; 6 pages in 765 ms"
- `preflight-wrong-payload`: "blocked; 1 failure(s): Joy Adeyemi (J4R8TW), page 3: preflight_decode, found "PF1|J4R8TW|a_wrong00001", expected "PF1|J4R8TW|a_k3j9x0q2mz""
- `preflight-moved`: "blocked; 1 failure(s): Joy Adeyemi (J4R8TW), page 3: preflight_position, symbol at x 7.00–7.80, y 0.30–1.10 in"
- `preflight-extra-code`: "blocked; 1 failure(s): Joy Adeyemi (J4R8TW), page 4: preflight_extra_code, found "PF1|P2X9HD|a_k3j9x0q2mz" (ours)"

A broken row passes only when preflight blocks with **exactly one** failure, of that reason, for J4R8TW, on
that page (`brokenCheck()` in pdf-check.js). The same judgement is checked in Node against a stand-in pdf.js
page in `tools/tests/read-code.test.mjs`. That test also covers `not_letter` (A4 and /Rotate 90), a `PF2`
code on a later page (`unknown_format`), a non-PF code left alone, and nothing decoded (`found: null`).

**`readCode()` renders the crop, not the page (the canvas it uses is the crop's size at 300 dpi).** Met.
The `read-code` row says "canvas 893 × 990 px (the crop is 892.5 × 990.0 at 300 dpi; the page would be
2550 × 3300)". The script read `#cropRender` directly as `893x990`, shown on the page.

In Node, `read-code.test.mjs` checks:
- `cropRect(2550, 3300)` deep-equals `{ left: 1657, top: 0, width: 893, height: 990 }`;
- readCode sizes the handed canvas to 893 × 990 and renders with viewport offset (-1657, 0);
- a reused canvas is not resized.

The first browser run showed 893 × **991**, because 3300 × 0.30 is 990.0000000000001 in JS. I fixed it
with an epsilon in `cropRect()`, and the re-run gives 990.

**The code is reported at x 7.30–8.10 in, y 0.30–1.10 in, ± 0.02 in, for the correct sample.** Met. The
`read-code` row says "decoded "PF1|K7M3QX|a_k3j9x0q2mz" (after Otsu); symbol at x 7.300–8.100, y 0.300–1.100
in (want 7.30–8.10, 0.30–1.10 ± 0.02)". These are jsQR's corners as converted by readCode() into page inches.

**`node tools/test.mjs` passes, and the seam check passes.** Met. The last run's output:
- every line `ok`, including `tools/tests/otsu.test.mjs` and `tools/tests/read-code.test.mjs`;
- `check-core.mjs: 7 file(s) under app/core/`;
- `all passed`.

Conformance (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`) printed
`0 violations · 1 warning · 2 stale`, `PASS`:
- the warning is the existing `mockups/interface.html:96 [SHAPE-01]`;
- "2 stale" is `design/RULES.md` and `design/style-guide.html` against the canonical style book (156 rules vs 155, ARCH-09). I did not touch `design/`, and the brief's last-run note did not mention it, so the canonical repo probably changed since. Worth a re-copy by the owner.

**Ticking:** I ticked all five lines in TESTING.md's `### WO-3.4`. My attempt to tick them in
`plans/work-orders/phase-3-print.md` was refused by the permission classifier, so they are still `[ ]` there.
The orchestrator can tick them. The uncommitted change already in that file (the Status line) is the
orchestrator's, not mine.

## 2. Files changed

- `app/core/logic/otsu.js` (new): `greyHistogram`, `otsuThreshold`, `binarize`.
- `app/core/pdf/read-code.js` (new): `readCode(libs, page, canvas)`, `cropRect`, `CROP`, `DPI`.
- `app/core/pdf/preflight.js` (new): `preflight(libs, pdfBytes, expected, canvas?)`, `FOOTPRINT`.
- `tools/tests/otsu.test.mjs` (new), `tools/tests/read-code.test.mjs` (new).
- `app/spike/pdf-check/pdf-check.js`: five checks (`preflight-correct`, `preflight-wrong-payload`, `preflight-moved`, `preflight-extra-code`, `read-code`) and the sample-making for them.
- `app/spike/pdf-check/index.html`: a "Crop window, page 1" panel with `canvas#cropRender`, and the header comment.
- `app/sw.js`: the three new core files on `SHELL`, and `CACHE` bumped to `portfolios-shell-v20` with its note.
- `TESTING.md`: `### WO-3.4 — Read a code, and preflight` after WO-3.3's.

## 3. Decisions the work order did not settle

- **The shape of `expected`:** `[{ studentId, assignmentId, pages }]` in PDF order, where `pages` counts the copy's padding blank. WO-3.5 knows exactly this when it builds the class PDF.
  - An `expected` that does not add up to the PDF's page count, or is empty, **throws**, because the core made both (core-contract § 4: a throw is a bug).
- **Failures name the student by `studentId`**, like `stampCopy`'s refusals and core-contract § 4. The shell turns the id into a name; the spike page does that with its fictional roster.
- **The result shape** follows core-contract § 3's "a preflight result per student": `{ ok, pages, copies: [{ studentId, firstPage, pages, decoded, inRectangle, box }], failures }`. `failures` are in page order and every one is collected (preflight does not stop at the first).
- **The canvas for preflight:** the work order's signature has no canvas, and read-code must not make one from `document`. So preflight takes an **optional fourth argument** `canvas`. When none is given it makes one `OffscreenCanvas` and reuses it for the whole run.
  - The four preflight rows use that fallback path.
  - The `read-code` row uses a handed `<canvas>`.
  - Both paths are therefore exercised in the browser.
- **Otsu on a uniform histogram returns `-1`**, so "everything is white". rubricPrint's code returned its default of 128, which would make an all-dark-grey crop all black. For a crop, "no two classes" should mean "no ink".
- **The raw-greys retry is kept** from rubricPrint's `readCode()`: if the thresholded crop decodes nothing, jsQR gets one try on the untouched pixels. `readCode` reports `thresholded: true|false`. This is still the crop path, not the deep pass. jsQR's own `inversionAttempts` is left at its default, as rubricPrint has it.
- **`not_letter` in preflight** uses the same rule as `stamp.js`: ±1 pt off 612 × 792, or any /Rotate. It is judged from pdf.js's `page.view` and `page.rotate`. A not-Letter page is still read, so all its failures are reported together.
- **Position is checked whenever page 1 decoded anything**, right payload or wrong, against the footprint 7.19–8.21 × 0.19–1.21 in (qr-spec § 4). When nothing decoded, `inRectangle` is `null`.
- **`preflight_extra_code` follows § 7's wording:** any page other than a copy's page 1 whose crop decodes text that `readPayload()` classifies as anything but `not_ours`. That covers `ours`, `unknown_format` and `unreadable_payload`. A non-PF QR on a prompt page is a picture, not a failure. No second classifier was written.
- **The checks are judged inside `preflight.js`**, not in a new `core/logic/` file. The work order names only three files, and the judgement is a footprint comparison plus `readPayload()`. If Phase 4 wants the same judgement, moving it to logic is a small, clean step.
- **The broken samples:**
  - wrong payload: Joy's copy stamped for `a_wrong00001`;
  - moved: Joy's page 1 redrawn 0.3 in to the left with pdf-lib's `embedPages` + `drawPage`, so the whole page moves with the symbol;
  - extra code: a real PNG image of another student's PF code, embedded with `embedPng` on Joy's page 2 at x 6.20–7.00, y 1.60–2.40 in. The PNG is built from pixels and `OffscreenCanvas.convertToBlob`, so no data: URL and no colour string.

## 4. Out of scope declined, and conventions set

- **Declined:**
  - the deep full-page pass (WO-4.2);
  - the stamp-area warning (WO-3.10);
  - a `not_letter` broken sample on the spike page (the work order asks for three; Node covers `not_letter` instead);
  - joining copies with padding into a real class PDF (WO-3.5: the spike's `joinCopies()` exists only for the check);
  - re-copying the stale `design/` files.
- **Conventions set:**
  - Rendering code in `core/pdf/` takes the canvas as an argument and sizes it itself, reusing it when the size already matches.
  - A per-canvas scratch buffer for the thresholded pixels is kept in a module-level `WeakMap` keyed by the canvas. That is the only module-level state, and it is weak.
  - `CROP`, `DPI` and `cropRect` are exported from `read-code.js`, so Phase 4 imports the one crop.
  - `FOOTPRINT` is exported from `preflight.js`.
  - Node tests for code that renders use a stand-in pdf.js page and canvas that draw qr-encode.js modules (`read-code.test.mjs`). The real jsQR and otsu.js decode them, and the true render is left to the browser page.

**How the verifier reads the new checks:** wait until `#result[data-state]` is `pass` or `fail`, then parse
`#result`'s text as JSON and look up the ids `preflight-correct`, `preflight-wrong-payload`, `preflight-moved`,
`preflight-extra-code` and `read-code`. Each `detail` names what was found. `canvas#cropRender` (`data-dpi="300"`)
is the canvas readCode rendered page 1's crop into. Its `width` × `height` should be 893 × 990, and one pixel is
1/300 in, offset from the page's top-left by (1657 px, 0).

## 5. Draft CHANGELOG entry

```
### Added
- WO-3.4: reading a code, and preflight. `core/logic/otsu.js` thresholds a crop before jsQR sees it
  (rubricPrint §12: 2/5 → 5/5 on paper); `core/pdf/read-code.js` renders only the crop window
  (x 0.65–1.00, y 0–0.30) at 300 dpi into a canvas it is handed, and returns the text and the symbol's
  corners in page inches; `core/pdf/preflight.js` reads every page of a generated PDF and blocks on
  `preflight_decode`, `preflight_position`, `preflight_extra_code` and `not_letter`, each naming the student
  and page (qr-spec.md § 7). `/spike/pdf-check/` runs it over a correct class and three broken ones.
  Node tests: `otsu.test.mjs`, `read-code.test.mjs`. Service worker cache v20.
```

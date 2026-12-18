# WO-3.10 result: Warn when the stamp areas hold something

Implementer, 2026-12-17. Nothing committed or pushed. Status, ROADMAP and CHANGELOG were not touched.

## 1. Acceptance

**Line 1: "The clean sample shows no warning; the "Name:" sample warns and allows printing; the top-right image blocks, naming the corner."** Ticked in TESTING.md.

- **Spike page, headless Chromium.** Playwright opened http://localhost:5178/spike/pdf-check/. `#result` state was `pass`, 24 of 24 checks, with 0 console errors. This was run twice, the second time after the last edit.
  - `stamp-areas-clean`: "name block clear; footprint clear; problems []; verdict clear (printing allowed); danger callout: none; caution callout: none"
  - `stamp-areas-name-line`: "name block NOT clear (1856 px, x 0.753–4.673, y 0.587–0.733 in); footprint clear; problems [{"reason":"stamp_area_not_empty","area":"nameBlock","blocks":false}]; verdict warn (printing allowed)". The caution callout's words were included.
  - `stamp-areas-corner-image` (an embedded PNG): "footprint NOT clear (12600 px, x 7.247–8.047, y 0.3–1 in); problems [...footprint, blocks: true]; verdict block (printing BLOCKED); danger callout: "Page 1 of this tab has something in its top-right corner …"".
  - `canvas#areasRender` is 1275 × 182 px, `data-dpi` 150. A screenshot showed only the top band, with the grey square at the right.
- **Print screen, headless Chromium, Google stood in.** Playwright used route interception for `www.googleapis.com` and `docs.googleapis.com`. The script was adapted from WO-3.9's: a fictional CSV roster, a stand-in Picker and a fake token. The stand-in export draws three different page 1s.
  - Clean: neither callout.
  - "Name:" line: the caution callout (⚠) is shown. The live region said "PDF ready: 1 page. Page 1 already has something where the name is printed. You can still print."
  - A box in the top-right corner: the danger callout (✕), "…something in its top-right corner…". The live region said "…Page 1’s top-right corner is not empty, so cover sheets cannot be printed from this tab."
  - This ran at 1280 px and at 390 px with touch. Screenshots were checked by eye.
  - In this run the corner object was a vector rectangle, not an image. The spike run covers an embedded image.
- **Node:** `node tools/tests/print-export.test.mjs` printed 29 `ok` and "all passed". It includes six "WO-3.10:" checks:
  - verdicts `clear`, `warn` and `block`, and `unchecked` (does not block) when the check throws
  - both callouts hidden while exporting and after a refusal
  - the check runs once, on the same bytes that are kept
- **What "allows" and "blocks" means right now.** No print button exists until WO-3.12. So "blocks" is the danger callout plus `chosenSnapshot(key).stampAreas.verdict === 'block'`. WO-3.12 has to read that verdict. "Allows" is verdict `warn`.
- **Not shown:** a real Google Doc export. TESTING.md has "At the desk" steps 1–5 for it.

**Line 2: "The check renders page 1 only."** Ticked.

- **Chromium:** `stamp-areas-page-1-only` used a 3-page prompt whose pages 2 and 3 hold the Name line and the image, run through a pdf.js wrapper that counts calls. Result: "the PDF has 3 pages; getPage() asked for [1]; rendered [1]; name block clear; footprint clear".
- **Node:** `node tools/tests/stamp-areas.test.mjs` printed 13 `ok`.
  - "page 1 only…": `opened.asked` is `[1]`. Page 1 rendered once at 1275 × 182. Pages 2 and 3 rendered 0 times.
  - A source check: the file has exactly one `getPage(`, and it is `getPage(1)`.

**Line 3: "`node tools/test.mjs` passes."** Ticked.

- `node tools/test.mjs` exited 0 with "all passed": 50 `ok` lines (the seam check, the manifest check and 48 test files).
- Conformance (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`): "0 violations · 1 warning" (the existing `mockups/interface.html:96 [SHAPE-01]`), PASS.

## 2. Files changed

New:
- `app/core/pdf/stamp-areas.js`
  - `checkStampAreas(libs, pdfBytes, canvas?)` → `{ page: 1, dpi, nameBlock, footprint }`, each `{ clear, pixels, box }`
  - also `stampAreaProblems`, `inkIn`, `bandSize`, `AREAS`, `AREA_DPI`, `WHITE_FLOOR`
- `app/shell/print-stamp-areas.js`: the verdict, the words, the two callouts and the announcement
- `tools/tests/stamp-areas.test.mjs`

Modified:
- `app/shell/print-export.js`
  - runs the check after the export, before the snapshot upload (the upload is unchanged)
  - `result.areas`
  - `chosenSnapshot()` gains `stampAreas: { verdict, areas }`
  - `paintExport` draws the callouts
  - the announcement adds the areas sentence
  - new `deps.checkStampAreas` for tests
- `app/index.html`: two callout divs in `#printExport`, `#printAreasFootprint` (danger) and `#printAreasName` (caution), plus a comment. The "Next, not built yet" line is unchanged and still true.
- `app/shell/print.js`: comments only.
- `app/core/pdf/preflight.js`: a comment only. It used to say the stamp-area check "never blocks", which this work order makes false.
- `app/sw.js`: v38 → v39, and both new files added to SHELL.
- `app/spike/pdf-check/pdf-check.js` and `index.html`: four checks, the `#areasRender` panel and a comment.
- `tools/tests/print-export.test.mjs`
  - stand-in `checkStampAreas` in `stand()`
  - the expected import list
  - `chosenSnapshot`'s new field
  - new WO-3.10 section
- `TESTING.md`: `### WO-3.10` under Phase 3, after WO-3.9.

(`plans/work-orders/phase-3-print.md` was already modified by the orchestrator. I did not touch it.)

## 3. Decisions the work order did not settle

1. **Where the check runs.** It runs inside `print-export.js` `runExport`, on the exported bytes, after the export and before the snapshot upload. Doing it there:
   - reuses the libraries already loaded
   - adds no importer of `libs.js`
   - ties the result to exactly those bytes
   - makes "Change… and choose the Doc again" re-check automatically

   The words and painting live in a separate shell file, one concern per file. When WO-3.12 moves the upload, the check stays where it is.
2. **Resolution and what counts as ink.**
   - Resolution: 150 dpi, rendering only the band of the page's full width × its top 1.21 in (1275 × 182 px, about 70 ms).
   - Ink: a pixel counts when its centre is inside the box. It is non-white when any channel is below 245, the threshold the WO-3.3 spike check already used for the name's ink.
   - There is no minimum pixel count: the work order says "any non-white pixels".
3. **Rectangles.** They are taken from code that already holds qr-spec § 4: `NAME_BLOCK` from `stamp.js` and `FOOTPRINT` from `preflight.js`. This way the stamper, preflight and this check cannot drift apart. A Node test asserts they equal § 4's numbers.
4. **A check that throws.** The result is `areas: null`, which gives verdict `unchecked`: a caution callout that does not block. The reasoning is that WO-3.12's preflight reads every code back anyway. The owner may prefer to block here instead.
5. **No button on either callout.** The fix is in the Doc, followed by Change… → choose the Doc again, which re-exports. That matches the existing tab-step wording, and since no new control was added there is nothing new to size to 44px.
6. **Reason name.** It is `stamp_area_not_empty`, with `area: 'footprint' | 'nameBlock'` and `blocks` true or false. qr-spec § 7 names only the warning. § 4 says the footprint blocks.

**For the owner to know.** Google Docs' default top margin is 1 in, and the default right margin ends text at 7.5 in. So a default Doc's first body line sits inside the name block, which warns. If that line runs the full width, it also reaches the footprint (x ≥ 7.19 in) and **blocks**. That follows the spec and DESIGN.md's 1.25 in margin, but it may block often with real prompts. At-the-desk step 5 asks the owner to look at exactly this case.

## 4. Out-of-scope temptations declined, and conventions set

- **Not done:** skipping the snapshot upload when the footprint blocks (the brief says leave the upload alone; WO-3.12 moves it anyway).
- **Not done:** a "Check again" button.
- **Not done:** a tolerance for faint marks.
- **Not done:** showing where the ink was found in the callout. The core returns `box`, but the words stay plain.
- **Convention set:** a shell file that only reads a core answer and paints it, `print-stamp-areas.js`, which imports only the core. The Print screen's other steps own their state; this one has none.

## 5. Draft CHANGELOG entry

```
### Added
- **Print: page 1 is checked where the stamp goes (WO-3.10).** As soon as a tab's PDF is made, its page 1
  is rendered (top band only, 150 dpi) and checked for anything in the name block or the code's corner
  (`core/pdf/stamp-areas.js`, qr-spec.md § 4). Something at the top left, such as a "Name: ____" line, shows
  a caution callout and printing stays allowed; anything in the top-right corner shows a danger callout
  that blocks printing until the Doc's corner is emptied. `/spike/pdf-check/` gains a clean, a "Name:" and
  a top-right-image sample, and a page-1-only check. Service worker v39.
```

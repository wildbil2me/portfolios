# Result — WO-4.4 Every page kept, blanks labelled

Implementer, 2026-12-22. No commit, no push. Status, ROADMAP, the dashboard and CHANGELOG are untouched.
(The phase file's only change is the orchestrator's 🔨 status line, which was there before I started.)

## Read this first: the work order's premise was wrong, and I went another way

The deliverable says `read-scan.js` reports each page's histogram "from the thumbnail it already renders,
so no page is rendered twice". **There is no thumbnail.** The crop pass draws only the crop window: the
top-right corner of the page (x 0.65–1.00, y 0.00–0.30), about 10 % of it. A histogram of that corner
would miss writing anywhere else on the page. On a back, that is almost all the writing. So it cannot meet
"marked pages are not labelled blank".

What I built: on the crop pass, each page is **also drawn whole at 50 dpi** (425 × 550 px, about a
quarter of the crop's pixels). It goes into **one more canvas, reused across the scan**. It is drawn from
the page already open for the crop, **before `page.cleanup()`**, so pdf.js reuses the scan image it has
already decoded. The deep pass adds nothing. Strictly, each page now has two draws on the crop pass, so
the literal "no page is rendered twice" is not met. Its purpose was not to add real cost, and that holds.
Measured in the same tab, scan A, three runs each:

- crop only: 6.2, 5.8 and 5.6 s
- crop plus the 50 dpi page: 6.5, 6.5 and 6.2 s

That is about 5–12 ms a page. The verifier should judge whether this is acceptable. The only other
option was the crop corner, which defeats the work order's purpose.

Side effect: the canvas counts asserted by WO-4.2 and WO-4.12 tests went up by one: 2 canvases for a
crop-only scan, 3 with the deep pass. I updated those assertions in `read-scan.test.mjs` and in the PDF
check page, so the count no longer grows with length. That edits a done work order's evidence.

## 1. Acceptance

- [x] **On the field-test scan, the duplex backs are labelled blank and the marked pages are not; misses
  are recorded with the threshold in `TESTING.md`.**
  - **How I ran it:** headless Chrome over the DevTools protocol, from a scratch script outside the repo,
    on `/spike/pdf-check/`. I used the "Read a scan end to end" panel with Covers expected 30, and read
    back only counts, page numbers and ink figures.
  - **Scan A** (`…08-11-54.pdf`): "✓ Read 62 pages: 30 of 30 covers (crop 30, deep 0), 0 seen, not read;
    31 labelled blank." Blank pages are every even page, 2, 4 … 62: the 30 printed backs plus page 16, the
    lined sheet's blank side. No odd page is labelled: no cover, and not the pencil page 15.
  - **Scan B** (`…08-31-22.pdf`): the same result.
  - **Misses:** none.
  - **Ground truth:** I checked it by eye on a 40 dpi contact sheet, kept in the scratchpad only and since
    deleted. The backs are the prompt's page 2 (two printed lines) with nothing written on them. The "pen
    across most sheets" is not visible on the scans; only two covers have pen, drawn round the code.
  - **Threshold and figures:** in `TESTING.md` § WO-4.4, as a table per scan.
  - **Browser check `blank-labels-class-30`** (the page shows "✓ All 34 passed", no console message):
    - 2-page build: "looks blank: 30; mislabelled pages []"
    - 1-page build: its 30 padding blanks, "mislabelled pages []"
  - **Not done:** I did not tick the optional 🙋 at-desk steps. They are written for the owner.
- [x] **The page count of every section is the same with blank detection on or off (a test).**
  - **The test:** `tools/tests/blank.test.mjs`, "…on or off (2,000 random scans of 0–60 pages, seeded)".
    Labels on and labels off (`null`) give the same `from`/`to`/`code`/`issue`, and `perPage` has one
    entry per page in both. `classify()` gives the same `pages`, status, reasons and flags. There is also
    a class-of-30 case.
  - **Mutation:** making `labelBlanks()` leave blanks out of `perPage` failed 6 checks. I restored the
    file and confirmed with `diff`.
- [x] **No code path drops or skips a blank page (a grep for any filter on `blank`).**
  - **The grep is a test:** `blank.test.mjs` "no code path drops or skips a blank page". It reads code
    lines under `app/`, skipping `vendor/` and comments. A line that names a blank fails if it or the line
    before it uses a filter, splice, slice, continue or similar operation, unless the line is listed in
    the test with a reason.
  - **What it found:** 9 lines, all listed:
    - 2 in `shell/roster-csv.js`: these skip blank CSV rows, not pages.
    - 7 in `spike/pdf-check/pdf-check.js`: these count pages for the report.
    - None in `app/core/`.
  - **The guard itself:** a listed line that disappears also fails, and planted drops are caught.
  - **Structural check:** `blank.js` imports nothing. `split.js` and `quarantine.js` do not import it,
    and `quarantine.js` never reads `.blank`.
- [x] **`node tools/test.mjs` passes.** The final run printed `all passed`. Conformance (`--skip design/`)
  printed "PASS — 0 violations across 1 app"; in the earlier full output it was "0 violations · 1
  warning", the old mockup warning.

Other mutations, each restored:
- `INK_LEVEL` set to 160: 3 checks failed in `blank.test`.
- `quarantine` not carrying `perPage`: 1 failed.
- The grey levels drawn into the crop canvas: 1 failed in `read-scan.test`.

## 2. Files changed

- **New**
  - `app/core/logic/blank.js`
  - `tools/tests/blank.test.mjs`
- **Modified**
  - `app/core/pdf/read-scan.js`: `histogram` added to each result; `readGreys()`; the grey-level canvas.
  - `app/core/logic/quarantine.js`: copies `perPage` through, checks its shape, reads nothing from it.
  - `tools/tests/read-scan.test.mjs`: canvas and render counts; the histogram is stripped from older
    comparisons; two new checks.
  - `app/spike/pdf-check/pdf-check.js` and `index.html`:
    - per-page ink and a "blank" badge, using existing spike.css classes only;
    - a count line and a status suffix;
    - JSON `blank`, `perPage[].ink` and `.blank`;
    - the `blank-labels-class-30` check;
    - tally counts.
  - `app/sw.js`: v43 to v44; `blank.js` added to SHELL.
  - `TESTING.md`: `### WO-4.4` between WO-4.3 and WO-4.5.

## 3. Decisions the work order did not settle

- **Where the histogram comes from:** the 50 dpi whole-page draw, explained above.
- **The threshold:**
  - **Values:** ink is grey < 192, blank is an ink fraction under 0.5 %, at 50 dpi.
  - **Why grey 192:** below 160, the dense pencil page measured *less* ink than a printed back.
  - **Why 50 dpi:** at 24 and 36 dpi, pencil fades away. At 100 dpi, the blue rules on lined paper start
    to count.
  - **Margins:** backs are at most 0.30 %, covers at least 0.76 %. These are not wide.
  - **Meaning:** "blank" means nothing written and at most a few printed lines. A prompt page with heavy
    print and no writing stays unlabelled, which is the safe way round. A page whose only ink is a code
    would be labelled blank. That is not seen in the field test, and is recorded in `TESTING.md`.
- **Shape (sets a convention for WO-4.7 and WO-4.8):**
  - **The new field:** sections carry `perPage: [{ page }, { page, blank: true }]`, added by
    `labelBlanks(sections, blank)` *after* `splitPages()`. `blank` is per-page true/false/null, or `null`
    for detection off.
  - **Why not `pages`:** `classify()` already uses `pages` for a number.
  - **Why not inside `splitPages`:** keeping it out keeps rule 1 structural, since split.js cannot see
    blanks.
  - **Why classify copies it:** so it reaches the review.
- **The grep as a test with an explained allow-list,** keyed by file and exact code text, in the style of
  `addresses.test.mjs`.

## 4. Out-of-scope temptations declined, conventions set

- **Declined:**
  - review-screen labels (WO-4.7);
  - `tally()` (WO-4.6);
  - keeping the 50 dpi thumbnails as images for WO-4.7's strip. That would be the natural reuse later,
    but it is a memory question for WO-4.10;
  - an inset margin to ignore scanner edge shadows (not needed on this copier's scans);
  - DESIGN.md, data-model.md and the core README were not updated. WO-4.7 may want `perPage` named in
    data-model or core-contract.
- **Conventions:** `perPage` as the per-page list on a section; `BLANK_DPI` exported from logic and
  imported by the pdf reader (the reader decides nothing about blanks).

## 5. Draft CHANGELOG entry

```
### Added
- Blank pages labelled, never dropped (WO-4.4, rubricPrint §5): `core/logic/blank.js` — `looksBlank()`
  (under 0.5 % of the page darker than grey 192, at 50 dpi; chosen from the field-test scans) and
  `labelBlanks()`, which gives each section a `perPage` list with `blank: true` where a page looks blank.
  `readScan()` reports each page's grey histogram, drawn whole at 50 dpi on the crop pass from the page
  already open. `classify()` carries `perPage` through and judges nothing by it. On both field-test scans
  every back is labelled blank and no cover or written page is. A test fails on any filter or skip on a
  blank page in `app/`. The PDF check page shows each page's ink and a blank badge. Service worker v44.
```

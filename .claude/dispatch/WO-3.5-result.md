# Result — WO-3.5 One PDF per class, padded for duplex

Implementer, 2026-12-15. Nothing committed or pushed. Status, roadmap, dashboard and CHANGELOG are untouched.
I tried to tick the five Acceptance boxes in `plans/work-orders/phase-3-print.md`, which the brief allows,
but the permission system refused the edit. That file is unchanged by me and the boxes are still `[ ]`.
The ticks and their evidence are in `TESTING.md` § WO-3.5.

## 1. Acceptance

- **A 3-page prompt for 30 students gives 120 pages, every fourth one blank; a 2-page prompt gives 60.** Met.
  - `node tools/tests/class-pdf.test.mjs` passes two checks:
    - "a 3-page prompt for 30 students gives 120 pages, every fourth one blank and no other". The test reads
      the PDF back and finds blanks at exactly pages 4, 8, …, 120.
    - "a 2-page prompt for 30 students gives 60 pages, none blank".
  - Also tested: a 1-page prompt for 3 students gives 6 pages, alternating copy and blank. A 4-page prompt
    gives 12 pages with no blanks.
  - In the browser on `/spike/pdf-check/`, the rows say:
    - `preflight-class-30-3-page`: "120 pages (want 120)"
    - `preflight-class-30-2-page`: "60 pages (want 60)"
    - `preflight-class-30-1-page`: "60 pages (want 60)"
- **`padded` is true only for an odd page count.** Met.
  - The test "`padded` is true only for an odd page count…" gives `[pages, padded]` of `[1,true] [2,false]
    [3,true] [4,false]`.
  - The browser rows say "padded true (want true)" for 1 and 3 pages and "padded false (want false)" for 2.
- **Preflight passes the 30-student builds for all three samples on `/spike/pdf-check/`.** Met.
  - Headless Chromium, driven by Playwright from a script in my scratchpad (not in the repo), against
    `node tools/serve.mjs`. It printed `state pass` after 62.6 s, with no console errors.
  - Each of the three class-30 rows says "preflight passed, 30 of 30 copies decoded and in their
    rectangles; failures: none".
  - Build and preflight times: 2-page 7.5 s and 7.8 s; 1-page 7.4 s and 7.7 s; 3-page 7.5 s and 16.4 s.
  - The WO-3.2 to WO-3.4 rows all still pass.
- **Two builds of the same class are the same bytes.** Met.
  - The test "two builds of the same class are the same bytes, whatever Math.random says" builds the
    30-student, 3-page class twice, with `Math.random` set to a different value for each build.
  - A control check, "a different class gives different bytes", also passes.
- **`node tools/test.mjs` passes.** Met.
  - Output read after it exited: "ok check-core.mjs: 8 file(s) under app/core/", 34 `ok` lines, `all passed`.
  - Conformance (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`):
    `0 violations · 1 warning` (the existing `mockups/interface.html:96 [SHAPE-01]`), `PASS`.

**Measured size of each 30-student build** (in the browser; Node gives the same to within a few KB):

| Build | Size |
|---|---|
| 2-page | **1.36 MB** (1,424,521 bytes) |
| 1-page | **1.35 MB** (1,416,135 bytes) |
| 3-page | **1.38 MB** (1,449,708 bytes) |

Without font sharing, the same 30 two-page copies joined in a Node probe came to **13.80 MB**.

**How the verifier reads the new checks**
- Wait for `#result`'s `data-state` to be `pass` or `fail`. This takes about 60 s on this laptop.
- The JSON check ids are `preflight-class-30-2-page`, `preflight-class-30-1-page` and
  `preflight-class-30-3-page`. Each `detail` gives the page count against the expected count, `pages` and
  `padded`, the preflight verdict with copies decoded and in their rectangles, any failures, the size in MB
  and bytes, and the times.
- The "Field-test builds" panel, placed above "Stamped sample", has one row per build:
  - `div#build-2-page` (it comes first and is labelled "the field-test build"), `#build-1-page` and
    `#build-3-page`.
  - Each row carries `data-pages`, `data-padded`, `data-preflight` (`pass` or `fail`) and `data-bytes`.
  - Each row has a visible line, `#build-<n>-page-detail`, such as "60 pages · padded: no · preflight passed
    · 1.36 MB · field-test-2-page-30-students.pdf", and a badge.
  - The buttons are `button#download-2-page`, `#download-1-page` and `#download-3-page`. Each is disabled
    until its build's preflight passes.
  - Clicking one downloads through a `blob:` URL and `<a download>`. Playwright saw the download
    `field-test-2-page-30-students.pdf` at 1,424,521 bytes, with URL scheme `blob`. Nothing opens a print
    dialog or a new window.
- I also rendered pages 1, 55 and 57 of the downloaded file with the vendored pdf.js and looked at them.
  "Nguyễn Thị Hương" and "Vũ Hoàng Yến" draw whole from the shared font, with the code at the top right.

## 2. Files changed

- `app/core/pdf/class-pdf.js` (new): `buildClassPdf()`.
- `tools/tests/class-pdf.test.mjs` (new): 15 checks, about 35 s.
- `app/spike/pdf-check/index.html`: the "Field-test builds" panel, and the header comment for WO-3.5 and
  for scripts.
- `app/spike/pdf-check/pdf-check.js`:
  - `samplePrompt(PDFLib, pages = 2)` now takes a page count.
  - Added `CLASS_30`; `CLASS` is now its first three.
  - The correct class of three is built with `buildClassPdf()`.
  - Added the three class-30 checks, the build rows and the download.
- `tools/tests/addresses.test.mjs`: one new SINKS entry for the download's `a.href = URL.createObjectURL(`.
- `app/sw.js`: `./core/pdf/class-pdf.js` added to SHELL and CACHE bumped to `portfolios-shell-v21`.
  `sw.test.mjs` failed until I did, because every shipped file under `app/core/` must be on SHELL. Rule 2.
- `TESTING.md`: `### WO-3.5 — One PDF per class, padded for duplex`, with the print steps for the owner.

## 3. Decisions the work order did not settle

- **How `expected` describes a padded copy.** Each copy's `pages` counts the blank (`pages + 1` when padded).
  - This is what `preflight.js`'s header already said: "`pages` is that copy's page count, its blank
    padding page included".
  - So the blank belongs to the copy before it. Preflight reads it as a later page of that copy, where any
    PF code would fail `preflight_extra_code`, and the next copy's page 1 starts after it.
  - `buildClassPdf()` also returns this list as `expected`. The spike does not use it: it builds its own
    `expected`, so the module is not checked against itself.
- **The fonts are shared.**
  - After joining, every `/FontFile`, `/FontFile2` or `/FontFile3` stream whose dictionary and bytes match
    one already seen is dropped, and its descriptor is pointed at the first.
  - Streams are walked in object-number order and compared byte for byte, so the output stays
    byte-identical.
  - Each copy keeps its own font dictionary, `/W` widths and `/ToUnicode` map. Only the font program is
    shared.
  - The test checks that the class holds exactly 2 font files (60 descriptors point to them), and that
    each one, inflated, equals the vendored Bold or Regular byte for byte.
  - pdf.js rendered and preflighted all 240 pages. The gaps this leaves in the object numbers cause no
    problem.
  - The same pass shares a prompt's own embedded fonts, since a Google Docs export embeds its fonts in
    every copy.
- **The return shape.**
  - Success returns `{ ok: true, bytes, pages, padded, expected }`.
  - `pages` is the prompt's page count, before padding (data-model.md: "pages in one copy, before
    padding").
  - `padded` is always a boolean. The print record should write it only when true (data-model.md: absent
    means no blank). That is WO-3.12's job.
- **Refusals.**
  - A refusal returns `{ ok: false, refused: [...] }`, holding every `stampCopy()` refusal unchanged, in
    print order. The teacher sees every student who cannot be printed at once, and no PDF is made with a
    student missing.
  - `not_letter` is listed once and stamping stops, because it is the prompt's fault and the same for
    everyone.
  - I did not invent a new reason name.
- **An empty `copies` throws** (`TypeError`), because it is the caller's bug.
- **The blank** is `addPage([612, 792])`. Its dictionary is only Type, Parent, Resources (empty) and
  MediaBox, with no Contents and no Annots. The test asserts exactly that key set.
- **The spike's broken samples still use `joinCopies()`.** They swap one copy's bytes for a broken copy,
  which `buildClassPdf()` cannot make. Only the correct class was "the same job", so only it was replaced.
- **The 30 fictional names** use random-code-style ids (no `0 O 1 I L`). The list includes Vietnamese
  (Nguyễn Thị Hương, Trần Văn Bảo, Lê Minh Châu, Phạm Quốc Đạt, Đặng Thu Thảo, Vũ Hoàng Yến), Polish,
  Danish, Spanish, French and Czech names, plus plainly made-up surnames (Sample, Testwell, Example,
  Placeholder, Fakeda…).

## 4. Out-of-scope temptations declined; conventions set

- **Declined:**
  - Making `stampCopy` faster. About 250 ms a copy, mostly embedding and deflating the whole fonts, so a
    30-student build takes about 7.5 s.
  - Deduplicating every identical stream, such as a prompt's images. Only font files are shared, as the
    work order asks. A Docs export with large images would still repeat them 30 times.
  - The Latin-only font cut. That is the owner's call.
  - Fixing data-model.md's example, which shows `"pages": 2` beside `"padded": true`. By this work order's
    rule a 2-page prompt is never padded, so the example contradicts it; it is worth a one-line doc fix
    later.
- **Conventions set:**
  - A core builder that stamps many copies returns `{ ok: false, refused: [...] }`, with each item the
    per-copy refusal unchanged.
  - The check page's downloadable artefacts are rows `#build-<n>-page`, with `data-*` attributes for
    scripts, and buttons that stay disabled until preflight passes.

## 5. Draft CHANGELOG entry (under `## [Unreleased]`)

```
### Added
- One PDF per class, padded for duplex (WO-3.5). `app/core/pdf/class-pdf.js`'s `buildClassPdf()` stamps
  every student's copy in order and joins them into one file, with a blank US Letter page after each copy
  when the prompt's page count is odd (qr-spec.md § 6), and returns `pages` and `padded` for the print
  record. Byte-identical for the same input. One copy of each embedded font file is shared across the
  class, so a 30-student build is about 1.4 MB instead of about 14 MB.
- `/spike/pdf-check/` builds a fictional class of 30 from a 1-, 2- and 3-page sample, preflights each, and
  offers each passing build for download: the 2-page build is the one WO-4.1's field test prints.
- `tools/tests/class-pdf.test.mjs`: page counts and padding, the blank's emptiness, order, byte-identity,
  the shared fonts, and refusals.

### Changed
- The service worker's shell cache is `portfolios-shell-v21`, with `core/pdf/class-pdf.js` on it.
```

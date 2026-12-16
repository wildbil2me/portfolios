# Result — WO-3.3 Stamp page 1

Implementer, 2026-12-15. Nothing committed or pushed. The work order's Status, the roadmap, the dashboard
and CHANGELOG.md are untouched, and so are the Acceptance boxes in `plans/work-orders/phase-3-print.md`.
I ticked only the TESTING.md lines, each with its evidence.

## The one thing to read first: the work order's `subset: true` breaks every name

With `embedFont(bytes, { subset: true, customName: 'PFName' })`, as the work order, the phase preamble and
libraries.md require, **fontkit 1.1.1 writes a corrupt font**. Noto Sans 2.015 uses the short `loca`
format, which needs every glyph's length to be even. fontkit's `TTFSubset._addGlyph` copies glyphs without
padding them, so after the first odd-length glyph every offset is wrong. I saw it in three ways:

- In pdf.js on `/spike/pdf-check/`, "Nguyễn Thị Hương" rendered as "Ng h g" and "Block B" did not render
  at all. The position-only measurement still passed.
- In Node, the extracted subset font for "Joy Adeyemi" gives "Trying to access beyond buffer length" on
  `o` and `m`, and an empty outline for `d`.
- The new glyph test, run with `subset: true`, fails for all three names.

**What I did:** `stamp.js` embeds both faces whole, `subset: false`, and keeps `customName` ('PFName' for
the name, 'PFLabel' for the label). It is still byte-identical (the tests pass). That is because
`customName` is what fixes the font name, and pdf-lib's other generated names come from
`SimpleRNG.withSeed(1)`. The cost is size: about 489 KB per copy (both faces), measured on a one-page
prompt. WO-3.5 should know this: a class assembled with `copyPages` will carry a font copy per student
(roughly 15 MB for 30 copies) unless it dedupes. Subsetting can come back with a fontkit that pads glyphs
(upstream foliojs/fontkit fixed this) or with a Noto Sans converted to the long `loca` format. Both are
library changes and outside this work order.

I took this as "Why it exists" overriding a literal setting. The Why says a name must never be printed
with letters missing, and `subset: true` prints every name that way. I recorded a dated correction in
`docs/libraries.md` § Proven before vendoring, in the style of WO-3.2's "Corrected in" note. I did **not**
edit the phase file's "already decided" list or the work order text, which still say `subset: true`. The
orchestrator or owner should correct those, or reverse my call.

## 1. Acceptance

- **The byte-identical test passes for all three names.** Met. `node tools/tests/stamp.test.mjs` prints
  `ok byte-identical: two runs for "Joy Adeyemi" / "Nguyễn Thị Hương" / "Łukasz Żółć" give the same bytes,
  whatever Math.random says`.
  - Each case runs A, then another student's copy, then A again, with `Math.random` set to a different
    constant for each run.
  - `ok byte-identical needs its settings…` asserts no Producer, CreationDate or ModDate; the fonts
    `/PFName`, `/PFLabel` and `Courier`; and no XObject on page 1.
  - Mutation check, done by hand and reverted. Removing `updateMetadata: false` fails both the byte test
    and the settings test. Removing `customName` fails the settings test but **not** the byte test, because
    pdf-lib 1.17.1's suffix comes from the seeded RNG, not `Math.random`. So the settings test is the guard
    for the name.
- **A name with a character Noto Sans lacks is refused by name, and nothing is drawn.** Met.
  - `ok "中"… refused as name_not_drawable…` deep-equals `{ ok:false, reason:'name_not_drawable',
    studentId:'K7M3QX', field:'name', character:'中', codePoint:0x4e2d }`, with no `bytes` key.
  - A label containing 中 gives `field:'label'`.
  - A newline in a name is refused (`\p{Cc}`).
  - The check (`hasGlyphForCodePoint` on a `libs.fontkit.create(libs.fonts.bold)` font) runs before the
    prompt is even loaded.
- **A 40-character name stays inside the name block (the test reads its drawn width).** Met.
  - The test decodes page 1's content stream, tracks `Tf`, `Tm` and `cm`, and sums each glyph's width from
    the embedded font's `/W` array. It also reads the text back through `/ToUnicode`.
  - `WWWWWWWWWWWWWWWWWWW MMMMMMMMMMMMMMMMMMMM` (40 characters) is drawn as
    `WWWWWWWWWWWWWWWWWWW MMMMMMMMMMMMMM…` at 11 pt, 0.500–5.494 in.
  - `Maximiliana-Wilhelmina Throckmorton-Ayer` (40 characters) is drawn whole at 14 pt, 0.500–4.810 in.
  - Both lines are inside 0.50–5.50 in across, and inside 0.30–1.21 in down using Noto Sans's ascent and
    descent.
- **Pages after page 1 are unchanged.** Met. On a three-page fictional prompt, pages 2 and 3 pass three
  comparisons:
  - Every decoded content stream is byte-equal.
  - The MediaBox is equal.
  - The page copied alone into an empty `PDFDocument` saves to identical bytes, from the prompt and from
    the copy.

  Page 1's original text and streams also survive untouched.
- **On `/spike/pdf-check/`, a stamped sample…** Met, by me. The verifier is meant to measure it
  independently.
  - Setup: headless Chrome (a fresh profile, driven over CDP by a scratch script in my scratchpad, not in
    the repo) against `node tools/serve.mjs`.
  - Result: `state: pass`. The `stamp-page-1` row reads "code x 7.3–8.1, y 0.3–1.1 in (want x 7.30–8.10,
    y 0.30–1.10); name block ink x 0.503–2.323, y 0.333–0.923 in (inside x 0.50–5.50, y 0.30–1.21);
    2550 × 3300 px at 300 dpi".
  - I saved the top of the canvas as a PNG and looked at it: "Nguyễn Thị Hương" whole, "Block B" in gray,
    `K7M3QX` in Courier, and the QR at the top right.
  - **How to measure:** wait for `#result[data-state]` to be `pass` or `fail`. `canvas#stampRender` is page
    1 at 300 dpi (`data-dpi="300"`), with pixel (0,0) at the page's top-left, so inches = px / 300.
    - The sample prompt's body starts 1.75 in down, so the top 1.5 in holds only the stamp.
    - The page's own measure takes the box of pixels with R+G+B < 384 right of 6.9 in (the code), and of
      pixels with any channel < 245 left of it (the name block), within the top 1.5 in. It passes at
      ±2 px.
    - **The check measures position only.** A broken font would still pass it, as it did with
      `subset: true`. Glyph integrity is the Node test's job, and a look at the canvas.
- **`node tools/test.mjs` passes, and the seam check passes.** Met.
  - `node tools/test.mjs` → every file `ok`, including `stamp.test.mjs` and `sw.test.mjs`, then `all
    passed`. I read this after it exited, on the final tree.
  - `node tools/check-core.mjs` → "check-core: ok, 4 file(s) under app/core/, nothing reaches outside the
    core".
  - Conformance → `0 violations · 1 warning` (the old `mockups/interface.html:96 [SHAPE-01]`), `PASS`.

## 2. Files changed

- `app/core/pdf/stamp.js` (new): `stampCopy`, plus exported `SYMBOL`, `NAME_BLOCK` and `LETTER` (the spec's
  numbers in pt).
- `tools/tests/stamp.test.mjs` (new): 31 checks.
- `app/sw.js`: `./core/pdf/stamp.js` added to SHELL; CACHE bumped v18 → v19, with a note.
- `app/spike/pdf-check/pdf-check.js`: imports `stampCopy`. Adds the `stamp-page-1` check: it generates a
  fictional prompt, stamps it, renders page 1 with pdf.js at 300 dpi and measures the pixels.
- `app/spike/pdf-check/index.html`: a "Stamped sample, page 1" panel with `canvas#stampRender`, and the
  header comment extended.
- `app/spike/spike.css`: `.page-render`, which uses px and no control. No 44px rule is needed: a canvas is
  not a control.
- `docs/libraries.md`: the dated correction about `subset: true`.
- `TESTING.md`: `### WO-3.3 — Stamp page 1`.

## 3. Decisions the work order did not settle

- **`subset: false`.** See the section above.
- **Two font names.** 'PFName' (Bold, the name) and 'PFLabel' (Regular, the label), so two embedded fonts
  never share a BaseFont in one file.
- **The student id in Courier.** qr-spec § 5 says monospace, and no monospace font is vendored. pdf-lib's
  built-in Courier needs no embedding. The trap is about *names*: ids are ASCII from ids.js's alphabet,
  checked by `buildPayload` first, so Courier covers every possible id.
- **Return shape.** `{ ok:true, bytes }`, or `{ ok:false, reason, … }` following payload.js.
  - `name_not_drawable` carries `field` ('name' or 'label'), `character`, `codePoint` and `studentId`.
  - `id_not_encodable` passes payload.js's `field` and `why` through, plus `studentId`.
  - `not_letter` carries `page` (1-based), `width`, `height` and `rotation`, and no studentId (it is the
    prompt's fault).
- **The label is checked too.** A label is drawn in Noto Sans, so an undrawable label character is refused
  as `name_not_drawable` with `field:'label'` (no new reason name). A label too long for 5.0 in is cut with
  "…" at 10 pt. The work order specifies this only for names.
- **`/Rotate` counts as `not_letter`.** A Letter page with `/Rotate` other than 0 is refused, because the
  code would land in the wrong corner.
- **MediaBox origin.** Coordinates are offset by the MediaBox's corner, which need not be 0 0. This is
  tested.
- **NFC.** Names and labels are NFC-normalized before checking and drawing, because pdf-lib does not
  position combining marks.
- **Trimming and empties.** Names and labels are trimmed. Control characters are refused. An empty label
  draws nothing and embeds no Regular face. An empty name draws nothing (not refused: not specified).
- **The quiet zone is left alone, not painted white.** Painting white would hide prompt content silently,
  and whether the footprint is white is the preflight's to judge (WO-3.4).
- **Layout.** Line 1's baseline = block top + Bold ascent (1.069 em) × 14 pt, so stacked Vietnamese accents
  stay in the box. Lines 2 and 3 follow at fixed leadings of 16 and 13 pt; the frame does not move when a
  name shrinks. The shrink goes in quarter points down to 11 pt, then cuts by whole code point, trimming
  trailing spaces, and adds "…".
- **The code as one path.** One `re` per horizontal run of dark modules, all filled with a single `f`
  inside q/Q, with coordinates rounded to 0.0001 pt.
- **The sample prompts are generated with pdf-lib** in the test and on the check page. There is no fixture
  file.
- **Bad input throws.** Unparseable bytes, or a PDF with zero pages, throw: the export is checked upstream,
  so either one is a caller bug.

## 4. Out-of-scope temptations declined, and conventions set

- **Declined:**
  - Decoding the stamped code with jsQR, in Node or on the check page (WO-3.4).
  - Checking that the stamp area is empty (WO-3.4).
  - Padding to an even page count, and assembling a class (WO-3.5).
  - Fixing subsetting by converting the font's `loca` or upgrading fontkit: a library change.
  - Caching the parsed fontkit font across calls. Each call parses Bold, plus Regular when there is a
    label; worth a look in WO-3.5.
- **Conventions set:**
  - `core/pdf/` refusals carry `studentId` when the student is the cause.
  - `core/pdf/` modules export their spec rectangles in pt (`SYMBOL`, `NAME_BLOCK`, `LETTER`), so the check
    page and the tests share them.
  - The PDF test reader in `stamp.test.mjs` reads back from content-stream operators, `/W` and
    `/ToUnicode`. It is local to that file; WO-3.4 may want to lift it into `tools/tests/lib/`.

## 5. Draft CHANGELOG.md entry

```
### Added
- **Stamp page 1** (WO-3.3): `core/pdf/stamp.js` stamps one student's copy of a prompt: name (Noto Sans
  Bold 14 pt, shrunk to 11 pt then cut with "…" inside 5.0 in), class label and student id at qr-spec.md
  § 4's name block, and the version-3 code as vector squares at x 7.30–8.10 in, y 0.30–1.10 in. Page 1
  only; every later page is the prompt's, byte for byte. Refuses by name: `id_not_encodable`,
  `name_not_drawable` (naming the character), `not_letter`. Byte-identical run after run.
  `tools/tests/stamp.test.mjs` reads it all back from the PDF's own operators; `/spike/pdf-check/` renders
  a stamped sample at 300 dpi.

### Changed
- **The name fonts are embedded whole, not subset.** fontkit 1.1.1's subsetter corrupts Noto Sans (short
  `loca`, unpadded glyphs): names rendered with letters missing. About 480 KB per copy; still
  byte-identical. docs/libraries.md corrected.
```

# Brief — WO-3.3 Stamp page 1

Dispatched 2026-12-15 by the wo-orchestrator (`/wo next`: row 3 of `plans/work-orders/run-order.md`; its
one dependency, WO-3.2, is ✅ DONE; rows 1–2 are ✅ DONE).

## 1. The work order, quoted in full from `plans/work-orders/phase-3-print.md`

## WO-3.3 — Stamp page 1

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-3.2
**Closes roadmap** Phase 3 → "🚩 Stamp page 1 only: name and class label top left, QR top right in its fixed
rectangle, `PF1|studentId|assignmentId`, byte mode, capped version (rubricPrint §2, §4)."

**Why it exists.** This is the code on paper. Its position is a contract with the reader (rubricPrint §2), a
name it cannot draw must be refused rather than printed with letters missing, and a reprint must be the same
bytes, so a lost sheet is interchangeable with the original (rubricPrint §7).

**Reference.** qr-spec.md § 4–6; libraries.md § Proven before vendoring (the two required settings, vector
squares, and the CJK trap: pdf-lib draws an empty box for a missing glyph and raises nothing).

**Deliverables**
- `app/core/pdf/stamp.js`: `stampCopy(libs, promptBytes, { student, label, assignmentId })` → the copy's
  bytes, or a named refusal: `id_not_encodable`, `name_not_drawable` (naming the character), `not_letter`
  (any page off 612 × 792 by more than 1 pt).
  - Page 1 only: the name block at qr-spec.md § 4's box, with § 5's three lines, sizes and colours; a long
    name shrunk to 11 pt at most, then truncated with "…" inside 5.0 in.
  - The QR from WO-3.1's matrix, drawn as filled squares at x 7.30–8.10 in, y 0.30–1.10 in, the quiet zone
    left white.
  - Every character checked with `hasGlyphForCodePoint()` before drawing.
  - `updateMetadata: false`; the font embedded with `subset: true, customName: 'PFName'`.
- `tools/tests/stamp.test.mjs`, in Node through the vendored loader: two runs over the same input give the
  same bytes (for `Joy Adeyemi`, `Nguyễn Thị Hương`, `Łukasz Żółć`); `中` is refused as
  `name_not_drawable`; an A4 prompt is `not_letter`; pages 2 onwards are byte-for-byte the prompt's; the
  symbol's squares sit inside the rectangle (read back from the page's drawing operators).

**Out of scope**
- Reading the code back off a rendered page (WO-3.4). Padding and assembling a class (WO-3.5).

**Acceptance**
- [ ] The byte-identical test passes for all three names.
- [ ] A name with a character Noto Sans lacks is refused by name, and nothing is drawn.
- [ ] A 40-character name stays inside the name block (the test reads its drawn width).
- [ ] Pages after page 1 are unchanged.
- [ ] On `/spike/pdf-check/`, a stamped sample prompt opens with the name block and the code where
      qr-spec.md § 4 puts them (the verifier measures them in the rendered page).
- [ ] `node tools/test.mjs` passes, and the seam check passes.

**Traps**
- **An image QR** breaks byte-identity: pdf-lib names embedded images randomly. Vector squares only.
- **Helvetica for a "simple" name.** One font for every name, or the byte-identity and glyph checks cover
  half the class.


The phase file's preamble also binds this work order (read it in full, lines 1–45 of the phase file): the
"already decided" list (version 3 exactly, error correction M, byte mode, 0.80 in, vector squares at
qr-spec.md § 4's rectangle, **US Letter only**, the student id in the name block, not under the code;
byte-identical output needs `updateMetadata: false` and `embedFont(…, { subset: true, customName: 'PFName' })`,
and the QR drawn as vector squares, not an image), and **"Testing PDFs without a build or a package
manager"**: pdf-lib, fontkit and jsQR load in Node from `app/vendor/`; rendering is not Node-testable, so
rendering checks happen in a browser on `/spike/pdf-check/`, which the verifier drives with Playwright.
Ordering rule 1: the core's printing comes before the screen's (no Google, no screen in this work order).

## 2. What to read first

- `c:\dev\portfolios\CLAUDE.md`
- `docs/qr-spec.md` — all of it, but § 4–6 above all: the stamper takes its numbers from it and nowhere else.
- `docs/libraries.md` — § Proven before vendoring (the two required settings, vector squares, the CJK
  trap: pdf-lib draws an empty box for a missing glyph and raises nothing) and § How the core gets them.
- `docs/core-contract.md` § 1–3 and § 5 (what belongs in `app/core/pdf/`), and `app/core/pdf/README.md`
  (the `libs` object shape WO-3.2 documented, including `fonts: { regular, bold }`).
- `docs/data-model.md` § Prints.
- rubricPrint, field-tested source: `c:\dev\hwg-rubricPrint\docs\decisions.md` § 2 (the code is the
  anchor), § 4 (the payload), § 10 (the printed sheet is paper); and for § 7 of this work order's "Why"
  (a reprint is the same bytes) see the reprint rule wherever decisions.md states it. Its stamping code is
  in `c:\dev\hwg-rubricPrint\app\` (`app.js`, `qr.js`) if you want to see how it was done there; lift
  ideas, not dependencies.

## 3. The state it starts from

- Last commit: `60d49b6 WO-3.2: record the live /spike/ redirect check in TESTING.md` (2026-12-15). Tree
  clean.
- WO-3.1 left `app/core/logic/payload.js` (`buildPayload(studentId, assignmentId)`, `readPayload(text)`)
  and `app/core/logic/qr-encode.js` (`encodeQr(text)`, `QR_VERSION = 3`, `QR_SIZE = 29`). Use the matrix
  from `encodeQr`; do not write a second encoder.
- WO-3.2 left:
  - `app/shell/libs.js`: `loadPdfLibs()` → `{ PDFLib, fontkit, pdfjs, jsQR, fonts }`, `fonts` being
    `{ regular, bold }` as frozen `Uint8Array`s; `VENDORED`, the one list of vendored file names.
  - `tools/tests/lib/vendored.mjs`: the Node loader for pdf-lib, fontkit, jsQR and the fonts. Use it in
    `stamp.test.mjs`; the runner ignores `tools/tests/lib/` by name.
  - `app/spike/pdf-check/` (`index.html`, `pdf-check.js`): to add a check, append `{ id, label, run(libs) }`
    to `CHECKS` in `pdf-check.js`; `#result` carries `data-state` `running|pass|fail` and JSON
    `{ state, checks: [{ id, ok, detail }] }`. The fifth Acceptance line needs a check here that stamps a
    fictional sample prompt and renders page 1 so the verifier can measure the name block and the code.
  - `tools/tests/libs.test.mjs`: `IMPORTERS`, the allow-list of files that may import `libs.js`.
  - The service worker at `const CACHE = 'portfolios-shell-v18'` in `app/sw.js`. Bump it if you add or
    change any file on `SHELL` (read the sw.js header rules 1–2).
- `app/core/pdf/` holds only `README.md`. There is no sample prompt PDF in the repo yet; if you add one
  (fictional, US Letter, plus an A4 one for `not_letter`), put it under `tools/tests/fixtures/` or generate
  it in the test with pdf-lib, and say which in the result. No real Doc, no real student.
- The seam check (`tools/check-core.mjs`) refuses any import outside `app/core/` from `app/core/`, and any
  library read as a global: `stamp.js` gets pdf-lib, fontkit and the fonts only from its `libs` argument.
- Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`. At the
  last run: `0 violations · 1 warning` (`mockups/interface.html:96 [SHAPE-01]`, predating this work).
- `TESTING.md` has `## Phase 3 — Print cover sheets` with `### WO-3.1` and `### WO-3.2` sections.

## 4. Standing constraints

- Buildless: no `package.json`, no dependency, no bundler, no framework. Libraries only as `ARCH-10`
  allows, recorded in `docs/libraries.md` in the same change.
- The core never imports a shell, a roster source, a store or a library path (`docs/core-contract.md`).
  `node tools/test.mjs` passes before you report.
- Every visible element from the style book in `design/`, and the conformance check passes with 0 violations.
- No student data in the repo, `localStorage` or any web address. Fictional fixtures in `data/samples/` only.
- Never read, create or check for a `.env` file.
- Honor **Out of scope** literally.
- No `git commit` or `git push`.

## 5. Where to report

- Your report: `c:\dev\portfolios\.claude\dispatch\WO-3.3-result.md` — what you built, every Acceptance
  line with the command or file that shows it, what you decided and why, and anything left open (including
  how the verifier should measure the rendered page on `/spike/pdf-check/`).
- `TESTING.md`: a section `### WO-3.3 — Stamp page 1` under `## Phase 3 — Print cover sheets`, after
  WO-3.2's.
- Do not edit the work order's Status, the roadmap, the dashboard or `CHANGELOG.md`; the orchestrator
  handles those on the owner's say-so. You may tick Acceptance lines you genuinely checked by command.

# Brief — WO-3.4 Read a code, and preflight

Dispatched 2026-12-15 by the wo-orchestrator (`/wo next`: row 4 of `plans/work-orders/run-order.md`; its
one dependency, WO-3.3, is ✅ DONE; rows 1–3 are ✅ DONE; no row was skipped).

## 1. The work order, quoted in full from `plans/work-orders/phase-3-print.md`

## WO-3.4 — Read a code, and preflight

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-3.3
**Closes roadmap** Phase 3 → "🚩 **Preflight**: decode the generated PDF through the splitter's own crop;
block printing if any code fails or sits outside its rectangle (rubricPrint's `verify-sheet`)."

**Why it exists.** A sheet whose code will not read is found out when the scan comes back, a day and thirty
sheets later. Reading every generated copy through **the same crop and binarize path the splitter uses**
finds it before paper is spent (rubricPrint's `verify-sheet`). Building the reader here also gives Phase 4
its fast path, tested on clean PDFs first.

**Reference.** qr-spec.md § 4 (the crop window) and § 7 (the checks); rubricPrint `tools/lib/pdf.mjs` and
`tools/verify-sheet.mjs`; rubricPrint `docs/decisions.md` §12 (Otsu before jsQR: 2/5 → 5/5 on real paper).

**Deliverables**
- `app/core/logic/otsu.js`: the threshold of a grey-level histogram, pure, Node-tested.
- `app/core/pdf/read-code.js`: `readCode(libs, page, canvas)` renders **only the crop window** (x 0.65–1.00,
  y 0.00–0.30 of the page) at 300 dpi into a canvas it is handed and reuses, thresholds it with `otsu.js`,
  decodes with jsQR, and returns the text and the symbol's corners in page inches, or nothing. Classifying
  the text is `payload.js`'s `readPayload()`.
- `app/core/pdf/preflight.js`: `preflight(libs, pdfBytes, expected)` runs qr-spec.md § 7's four blocking
  checks over every page (`preflight_decode`, `preflight_position`, `preflight_extra_code`, `not_letter`),
  each failure naming the student and page.
- On `/spike/pdf-check/`: preflight over a stamped sample, and over three broken ones (a copy stamped with the
  wrong payload, a symbol moved 0.3 in, a code-like image on page 2).

**Out of scope**
- The deep full-page pass for a code the crop misses (Phase 4, WO-4.2). Preflight is on clean, generated
  PDFs, where the crop is enough; a generated copy that needs the deep pass is a failed preflight.
- The stamp-area warning (WO-3.10).

**Acceptance**
- [ ] `otsu.js` is tested in Node on a known histogram and on an all-white one.
- [ ] Preflight passes a correctly stamped class on `/spike/pdf-check/`, and names the student and page for
      each of the three broken samples, with the right failure for each.
- [ ] `readCode()` renders the crop, not the page (the canvas it uses is the crop's size at 300 dpi).
- [ ] The code is reported at x 7.30–8.10 in, y 0.30–1.10 in, ± 0.02 in, for the correct sample.
- [ ] `node tools/test.mjs` passes, and the seam check passes.


### The phase file's standing context (also quoted from `phase-3-print.md`, lines 6–49)

Read before starting anything here: [`../../docs/qr-spec.md`](../../docs/qr-spec.md) (all of it: it is the
code on paper, and the stamper and the reader take their numbers from it and nowhere else),
[`../../docs/core-contract.md`](../../docs/core-contract.md) § 1–3, [`../../docs/data-model.md`](../../docs/data-model.md)
§ Prints, [`../../docs/libraries.md`](../../docs/libraries.md) (§ Proven before vendoring holds two settings
that are required, not optional), and [`../../docs/spike-tab-export.md`](../../docs/spike-tab-export.md)
§ Decision.

*Written 2026-12-15, before the phase opened (the owner's call), so the Dec 23 review can size Ship 1 on
work orders rather than roadmap boxes. Read each against the tree as it is when it runs.*

**Two ordering rules for this phase:**

1. **The core's printing comes before the screen's.** WO-3.1 to WO-3.5 build the payload, stamping, the
   code reader and the class PDF in the core, with no Google at all. That is everything Phase 4's **field
   test on real paper** (WO-4.1) needs, so it can run as soon as WO-3.5 passes, with a sample prompt and a
   fictional class, while WO-3.6 onwards builds the Print screen. The field test is the one result that can
   still move the symbol (qr-spec.md § 8), so it should happen before the Dec 23 review if the copier allows.
2. **Nothing is recorded as printed until a preflight has passed and the teacher has confirmed printing**
   (qr-spec.md § 7, data-model.md § Prints). A PDF made and thrown away printed nothing.

**What is already decided, and must not be re-decided here:**

- **The export route is D**, not the per-tab URL the roadmap box still names: copy the Doc, delete every
  other tab from the copy, export the copy with Drive, delete the copy. The per-tab URL redirects to a
  `googleusercontent.com` host the Content Security Policy refuses, and the owner chose not to widen it
  (spike-tab-export.md § Decision, 2026-12-13). WO-3.9 corrects the roadmap box and core-contract.md § 2e.
- **The symbol**: version 3 exactly, error correction M, byte mode, 0.80 in, vector squares, at qr-spec.md
  § 4's rectangle. **US Letter only.** The student id in the name block, not under the code.
- **Byte-identical output** needs `updateMetadata: false` and `embedFont(…, { subset: false, customName:
  'PFName' })`, and the QR drawn as vector squares, not an image (libraries.md).
  *(Corrected 2026-12-15, WO-3.3, the owner's call: this said `subset: true`. fontkit 1.1.1's subsetter
  writes a corrupt Noto Sans, and names rendered with letters missing ("Nguyễn Thị Hương" as "Ng h g").
  The fonts are embedded whole, about 480 KB a copy, and stay byte-identical; libraries.md § Proven before
  vendoring has the detail.)*
- **A student with no folder is asked about at print time, never blocked** (Phase 2's decisions, WO-2.7).

**Testing PDFs without a build or a package manager.** pdf-lib, fontkit and jsQR are plain UMD files and
load in Node from `app/vendor/` (read the file, run it in a `vm` context or with `createRequire`), so
stamping, byte-identity and decoding a generated symbol are Node-testable. **Rendering a page is not**:
pdf.js needs a canvas, and a canvas in Node needs a native package, which `ARCH-10` forbids. So anything
that renders (preflight, the stamp-area check, Phase 4's reader) is checked in a browser, on a localhost-only
page WO-3.2 makes, which the verifier drives with Playwright.
*libraries.md § How the core gets them says "the core's tests hand in the npm copies"; that predates the
no-`node_modules` check, and WO-3.2 corrects it.*

## 2. What to read first

- `c:\dev\portfolios\CLAUDE.md`
- `docs/qr-spec.md` — all of it, but § 2 (reading a code), § 4 (the page and **the crop window**) and § 7
  (preflight's four blocking checks and their names) above all. The reader and preflight take their numbers
  from it and nowhere else.
- `docs/core-contract.md` § 1–3 and § 5 (what belongs in `app/core/logic/` vs `app/core/pdf/`), and
  `app/core/pdf/README.md` (the `libs` object shape: `{ PDFLib, fontkit, pdfjs, jsQR, fonts }`).
- `docs/data-model.md` § Prints (nothing is recorded as printed here; preflight only answers pass/fail).
- `docs/libraries.md` — § What is vendored (pdf.js 6.5.438 and its worker, jsQR) and § How the core gets them.
- rubricPrint, the field-tested source:
  - `c:\dev\hwg-rubricPrint\tools\lib\pdf.mjs` and `c:\dev\hwg-rubricPrint\tools\verify-sheet.mjs` (its
    preflight: render, crop, decode, check position);
  - `c:\dev\hwg-rubricPrint\docs\decisions.md` § 12 "Binarize before decoding" (Otsu before jsQR: 2/5 → 5/5
    on real paper), and § 2 (the code is the anchor). Lift ideas and code, not dependencies.

## 3. The state it starts from

- Last commit: `3208c90 Add docs/jumpstart.md: setting up a new machine` (2026-12-15). Tree clean.
- WO-3.1 left `app/core/logic/payload.js` (`buildPayload`, `readPayload(text)` → `ours` / `not_ours` /
  `unknown_format` / `unreadable_payload`) and `app/core/logic/qr-encode.js` (`encodeQr`, `QR_SIZE = 29`).
  Classifying decoded text is `readPayload()`'s job; do not write a second classifier.
- WO-3.2 left `app/shell/libs.js` (`loadPdfLibs()`), `tools/tests/lib/vendored.mjs` (the Node loader for
  pdf-lib, fontkit, jsQR and the fonts; **pdf.js is not Node-loadable for rendering**, so anything that
  renders is checked in the browser) and `app/spike/pdf-check/` (`index.html`, `pdf-check.js`): append
  `{ id, label, run(libs) }` to `CHECKS`; `#result` carries `data-state` `running|pass|fail` and JSON
  `{ state, checks: [{ id, ok, detail }] }`.
- WO-3.3 left `app/core/pdf/stamp.js`: `stampCopy(libs, promptBytes, { student, label, assignmentId })`,
  and exports `LETTER`, `SYMBOL` (x 7.30 in, y 0.30 in from the top, 0.80 in square, in points) and
  `NAME_BLOCK`. Its check on `/spike/pdf-check/` already makes a fictional two-page Letter prompt with
  pdf-lib, stamps it and renders page 1 at 300 dpi; reuse that sample-making for this work order's
  correct and broken samples rather than writing a second one. Note from its verdict: the student id is
  drawn in pdf-lib's built-in Courier; fonts are embedded whole (`subset: false`).
- `readCode(libs, page, canvas)` and `preflight()` render with pdf.js, so the Acceptance lines about them
  are checked on `/spike/pdf-check/` (the verifier drives it with Playwright). `otsu.js` is pure and gets a
  Node test under `tools/tests/`.
- The service worker is at `const CACHE = 'portfolios-shell-v19'` in `app/sw.js`. Bump it if you add or
  change any file on `SHELL` (read the sw.js header rules 1–2). `tools/tests/libs.test.mjs` has
  `IMPORTERS`, the allow-list of files that may import `libs.js`.
- The seam check (`tools/check-core.mjs`) refuses any import outside `app/core/` from `app/core/`, any DOM,
  storage or network in `core/logic/`, and any library read as a global. `read-code.js` gets pdf.js and
  jsQR only from `libs`, and the canvas only as an argument (it must not create one from `document`).
- Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`. At the
  last run: `0 violations · 1 warning` (`mockups/interface.html:96 [SHAPE-01]`, predating this work).
- `TESTING.md` has `## Phase 3 — Print cover sheets` with `### WO-3.1`, `### WO-3.2` and `### WO-3.3`.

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

- Your report: `c:\dev\portfolios\.claude\dispatch\WO-3.4-result.md` — what you built, every Acceptance
  line with the command or file that shows it, what you decided and why, and anything left open (including
  exactly how the verifier reads the new checks' results on `/spike/pdf-check/`).
- `TESTING.md`: a section `### WO-3.4 — Read a code, and preflight` under `## Phase 3 — Print cover
  sheets`, after WO-3.3's.
- Do not edit the work order's Status, the roadmap, the dashboard or `CHANGELOG.md`; the orchestrator
  handles those on the owner's say-so. You may tick Acceptance lines you genuinely checked by command.

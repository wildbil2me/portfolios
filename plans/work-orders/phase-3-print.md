# Phase 3 work orders — Print cover sheets

**Phase goal:** one print-ready PDF per class, each student's copy stamped, verified before a sheet of paper
is spent ([`../ROADMAP.md`](../ROADMAP.md) Phase 3).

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

## Running order

*This table gives the phase's dependencies. The order work orders are run in, across Phases 2–5, is
[`run-order.md`](run-order.md) (2026-12-15).*

| # | Work order | Size | 🚩 | Depends on |
|---|---|---|---|---|
| 1 | [WO-3.1](#wo-31--the-payload-and-the-qr-writer-in-the-core) The payload and the QR writer, in the core | S | 🚩 | WO-1.18 |
| 2 | [WO-3.2](#wo-32--the-libraries-handed-in-and-a-browser-check-page) The libraries handed in, and a browser check page | S | | WO-3.1 |
| 3 | [WO-3.3](#wo-33--stamp-page-1) Stamp page 1 | M | 🚩 | WO-3.2 |
| 4 | [WO-3.4](#wo-34--read-a-code-and-preflight) Read a code, and preflight | M | 🚩 | WO-3.3 |
| 5 | [WO-3.5](#wo-35--one-pdf-per-class-padded-for-duplex) One PDF per class, padded for duplex | S | | WO-3.4 |
| 6 | [WO-3.6](#wo-36--choose-the-prompt-doc) Choose the prompt Doc | S | 🚩 | WO-2.3 |
| 7 | [WO-3.7](#wo-37--the-docs-tabs) The Doc's tabs | S | | WO-3.6 |
| 8 | [WO-3.8](#wo-38--the-assignment) The assignment | S | | WO-3.6 |
| 9 | [WO-3.9](#wo-39--export-the-chosen-tab-kept-as-the-snapshot) Export the chosen tab, kept as the snapshot | M | | WO-3.7 |
| 10 | [WO-3.10](#wo-310--warn-when-the-stamp-areas-hold-something) Warn when the stamp areas hold something | S | | WO-3.4, WO-3.9 |
| 11 | [WO-3.11](#wo-311--choose-the-students) Choose the students | S | | WO-3.5, WO-2.7 |
| 12 | [WO-3.12](#wo-312--print-confirm-record) Print, confirm, record | M | 🚩 | WO-3.8, WO-3.10, WO-3.11, WO-4.1 |

*WO-4.1 (the field test) depends on WO-3.5 and can run in parallel with WO-3.6 onwards. **WO-3.12 waits for it**: no real class is printed until the field test has passed, because only the field test may still move the symbol (qr-spec.md § 8).*

**At the Dec 23 review**, WO-3.7's tab choice for a one-tab Doc is already the simple path; nothing else in
this phase is a deferral candidate, because every box is on the way to a printed, readable sheet.

---

## WO-3.1 — The payload and the QR writer, in the core

**Ship** 1 · **Status** ✅ DONE — 2026-12-15 · **Size** S · 🚩 · **Depends on** WO-1.18
**Closes roadmap** (no box — the foundation of Phase 3's "🚩 Stamp page 1 only" box, closed by WO-3.3)

**Why it exists.** The payload is on every sheet ever printed, and every later build must still read it
(qr-spec.md § 1–2). Building and reading it belong in one file, so the writer and the reader can never
disagree, and the QR encoder must refuse rather than quietly grow a bigger symbol (rubricPrint §4).
rubricPrint's writer is field-tested and already chosen (DESIGN.md § Architecture, libraries.md).

**Reference.** rubricPrint `app/qr.js` (its encoder and its Node self-test); qr-spec.md § 1–3;
`app/core/logic/ids.js` (the id rules, WO-1.8).

**Deliverables**
- `app/core/logic/payload.js`: `buildPayload(studentId, assignmentId)` → the string, or `id_not_encodable`
  naming which id and why (through `ids.js`, never a second copy of the rules); `readPayload(text)` →
  `{ kind: 'ours', studentId, assignmentId }`, `{ kind: 'not_ours' }`, `{ kind: 'unknown_format' }` or
  `{ kind: 'unreadable_payload', why }`, exactly qr-spec.md § 2's rules 2–4.
- `app/core/logic/qr-encode.js`: rubricPrint's encoder, moved in with its licence note, **fixed at version 3,
  error correction M, byte mode**. It returns the module matrix (29 × 29 booleans), not an image. A payload
  that does not fit is `id_not_encodable`; there is no version option.
- `tools/tests/payload.test.mjs` and `tools/tests/qr-encode.test.mjs`: every rule in qr-spec.md § 1–2 (the
  41-byte longest payload fits; 42 cannot occur; `PF2|…` is `unknown_format`; a third `|` is unreadable;
  a QR not starting `PF` is not ours), rubricPrint's self-test vectors, and **each matrix decoded by the
  vendored jsQR in Node** back to its payload.

**Out of scope**
- Drawing the symbol on a page (WO-3.3) and reading one off a page (WO-3.4).

**Acceptance**
- [x] Every rule in qr-spec.md § 1 and § 2 has a test, and the tests pass.
- [x] The encoder has no version parameter, and a matrix is always 29 × 29.
- [x] Matrices for the longest payload, a random-code id and a Planbook `s_…` id decode, through the
      vendored jsQR in Node, to exactly their payloads.
- [x] Both files import only inside `app/core/logic/`, and the seam check passes.
- [x] `node tools/test.mjs` passes.

---

## WO-3.2 — The libraries handed in, and a browser check page

**Ship** 1 · **Status** ✅ DONE — 2026-12-15 · **Size** S · **Depends on** WO-3.1
**Closes roadmap** (no box)

**Why it exists.** `core/pdf/` never names a library path or reads a global; the shell loads the libraries
and hands them in as one object (libraries.md § How the core gets them). That loader has to exist before the
first stamp, and it has to load the libraries only on the screens that need them, so the rest of the app
pays nothing (the same rule the module will live under in Planbook). And rendering can only be checked in a
browser, so later work orders need one page to check it on.

**Reference.** libraries.md § What is vendored and § How the core gets them; `tools/tests/vendor.test.mjs`
(the checksums); `app/_redirects` (how `/spike/*` stays off the live site, WO-1.17).

**Deliverables**
- `app/shell/libs.js`: `loadPdfLibs()` → `{ PDFLib, fontkit, pdfjs, jsQR, fonts }`, loading the three
  classic scripts and pdf.js's module once, on first call, and the Noto Sans bytes. A missing library is a
  named error at the hand-over. Called by the Print and File screens only.
- `tools/tests/lib/vendored.mjs`: the Node loader for pdf-lib, fontkit, jsQR and the fonts, from
  `app/vendor/`, with no package manager. Used by every later PDF test.
- `app/spike/pdf-check/`: a localhost-only page (covered by `/spike/*` in `_redirects`) that loads the
  libraries through `libs.js` and exposes each check later work orders add, with a result a script can read.
- libraries.md § How the core gets them corrected: tests load the vendored files, never npm copies.
- `tools/tests/addresses.test.mjs` and `sw.test.mjs` updated for whatever they ask about the new loads.
- Shell cache version bumped, and the vendored files added to the shell's cache list if the Print and File
  screens must work offline once loaded (say which, and why, in the result).

**Out of scope**
- Any stamping, rendering or decoding beyond proving each library loaded.

**Acceptance**
- [x] `loadPdfLibs()` returns all five, and a second call does not load anything again.
- [x] Opening Roster or Assignments loads no PDF library (the network panel).
- [x] The Node loader hands a test pdf-lib, fontkit, jsQR and the fonts with no `package.json` or
      `node_modules` anywhere, and `node tools/test.mjs` (which refuses both) passes.
- [x] `/spike/pdf-check/` loads on localhost and redirects to `/` on the live site (`redirects.test.mjs`).
- [x] The conformance check shows no new violation.

---

## WO-3.3 — Stamp page 1

**Ship** 1 · **Status** ✅ DONE — 2026-12-15 · **Size** M · 🚩 · **Depends on** WO-3.2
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
  - `updateMetadata: false`; the font embedded with `subset: false, customName: 'PFName'`.
    *(Was `subset: true`; corrected 2026-12-15, see "What is already decided".)*
- `tools/tests/stamp.test.mjs`, in Node through the vendored loader: two runs over the same input give the
  same bytes (for `Joy Adeyemi`, `Nguyễn Thị Hương`, `Łukasz Żółć`); `中` is refused as
  `name_not_drawable`; an A4 prompt is `not_letter`; pages 2 onwards are byte-for-byte the prompt's; the
  symbol's squares sit inside the rectangle (read back from the page's drawing operators).

**Out of scope**
- Reading the code back off a rendered page (WO-3.4). Padding and assembling a class (WO-3.5).

**Acceptance**
- [x] The byte-identical test passes for all three names.
- [x] A name with a character Noto Sans lacks is refused by name, and nothing is drawn.
- [x] A 40-character name stays inside the name block (the test reads its drawn width).
- [x] Pages after page 1 are unchanged.
- [x] On `/spike/pdf-check/`, a stamped sample prompt opens with the name block and the code where
      qr-spec.md § 4 puts them (the verifier measures them in the rendered page).
- [x] `node tools/test.mjs` passes, and the seam check passes.

*(Verified 2026-12-15, PASS WITH MANUAL CHECKS; the owner kept the whole-font embedding. Added beyond the
deliverables, tested: a rotated page is refused as `not_letter`, control characters are refused, names are
NFC-normalized, the class label is checked and cut to fit too, and the student id is drawn in pdf-lib's
built-in Courier because no monospace font is vendored. The rendered check on `/spike/pdf-check/`
measures position only, so a broken font still passes it; whether letters are whole rests on
`stamp.test.mjs`'s glyph test.)*

**Traps**
- **An image QR** breaks byte-identity: pdf-lib names embedded images randomly. Vector squares only.
- **Helvetica for a "simple" name.** One font for every name, or the byte-identity and glyph checks cover
  half the class.

---

## WO-3.4 — Read a code, and preflight

**Ship** 1 · **Status** ✅ DONE — 2026-12-15 · **Size** M · 🚩 · **Depends on** WO-3.3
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
- [x] `otsu.js` is tested in Node on a known histogram and on an all-white one.
- [x] Preflight passes a correctly stamped class on `/spike/pdf-check/`, and names the student and page for
      each of the three broken samples, with the right failure for each.
- [x] `readCode()` renders the crop, not the page (the canvas it uses is the crop's size at 300 dpi).
- [x] The code is reported at x 7.30–8.10 in, y 0.30–1.10 in, ± 0.02 in, for the correct sample.
- [x] `node tools/test.mjs` passes, and the seam check passes.

---

## WO-3.5 — One PDF per class, padded for duplex

**Ship** 1 · **Status** ✅ DONE — 2026-12-15 · **Size** S · **Depends on** WO-3.4
**Closes roadmap** Phase 3 → "Odd page count: a blank page after each student so duplex keeps every cover on
its own sheet."

**Why it exists.** A two-sided print of a three-page prompt puts the next student's cover on the back of
this student's last page, and the boundary rule then gives that cover to the wrong section. One blank page
after each odd-length copy keeps every cover on the front of its own sheet (qr-spec.md § 6).

**Reference.** qr-spec.md § 6; data-model.md § Prints (`pages`, `padded`).

**Deliverables**
- `app/core/pdf/class-pdf.js`: `buildClassPdf(libs, promptBytes, copies, label, assignmentId)` → one PDF of
  every copy in the order given, with a blank Letter page after each copy when the prompt's page count is
  odd, and `{ pages, padded }` for the print record. Byte-identical for the same input.
- The blank page carries nothing at all; preflight (WO-3.4) is run over the whole result and passes.
- On `/spike/pdf-check/`: build a fictional class of 30 from a 1-page, a 2-page and a 3-page sample, and
  preflight each. **This is what WO-4.1's field test prints.**
- `tools/tests/class-pdf.test.mjs`: page counts for odd and even prompts, the blank's emptiness, byte-identity.
- **The file's size.** Since WO-3.3 each copy carries both Noto Sans faces whole (about 480 KB), so 30
  copies that each bring their own fonts make a class PDF of about 15 MB. Share one embedded copy of the
  fonts across the class if pdf-lib allows it without breaking byte-identity; either way, measure the
  30-student build and report its size. *(Added 2026-12-15, after WO-3.3. If size ever matters more, the
  fallback is a smaller Noto Sans cut once to Latin, Greek, Cyrillic and Vietnamese, vendored and
  checksummed in libraries.md, embedded whole. It would narrow which names can be drawn, so it is the
  owner's call, not this work order's.)*

**Acceptance**
- [x] A 3-page prompt for 30 students gives 120 pages, every fourth one blank; a 2-page prompt gives 60.
- [x] `padded` is true only for an odd page count.
- [x] Preflight passes the 30-student builds for all three samples on `/spike/pdf-check/`.
- [x] Two builds of the same class are the same bytes.
- [x] `node tools/test.mjs` passes.

---

## WO-3.6 — Choose the prompt Doc

**Ship** 1 · **Status** ✅ DONE — 2026-12-17 · **Size** S · 🚩 · **Depends on** WO-2.3
**Closes roadmap** Phase 3 → "🚩 **Choose the prompt Doc in the Picker.** Under `drive.file` the app cannot
read a teacher-made Doc by id (the spike's refused reads), so picking is what grants it."

**Why it exists.** Under `drive.file`, a Doc the teacher made is invisible to the app until it is picked;
pasting its link grants nothing (spike-folder-access.md, test C's refused read). So the Print screen starts
with the Picker, not a link box.

**Reference.** `app/shell/picker.js` (WO-2.3); spike-tab-export.md (the Doc was picked before every route).

**Deliverables**
- `pickDoc()` in `app/shell/picker.js`: a Docs-only view, single select, → `{ id, name }` or a named reason.
- **The Print screen's first step** for the selected class: **Choose the prompt**, showing the chosen Doc's
  name once picked, and Change. The rest of the screen says what comes next and is not built yet.
- The Print panel keeps WO-2.7's "no folder yet" callout above this.

**Out of scope**
- Reading the Doc (WO-3.7). A pasted link: it would be refused, so it is not offered.

**Acceptance**
- [x] Choose the prompt opens the Picker on Google Docs only; a folder or PDF cannot be chosen.
- [x] After picking, the Print screen shows the Doc's name; Change picks another.
- [x] Cancelling leaves the screen as it was.
- [x] 🙋 On the live site, the owner picks a real prompt Doc and its name shows.
- [x] `node tools/test.mjs` passes.

---

## WO-3.7 — The Doc's tabs

**Ship** 1 · **Status** ✅ DONE — 2026-12-17 · **Size** S · **Depends on** WO-3.6
**Closes roadmap** Phase 3 → "List the Doc's tabs, nested included; a one-tab Doc skips the choice."

**Why it exists.** One Doc often holds several versions of a prompt as tabs, and exporting the whole Doc
gives every tab concatenated (DESIGN.md § Tabs and versions). The teacher chooses which version this class
gets.

**Reference.** DESIGN.md § Tabs and versions; spike-tab-export.md (the Docs API's tab list and page size, both
logged by the spike page).

**Deliverables**
- `listTabs(docId)` in `app/google/`: the Docs API's `documents.get` with `includeTabsContent`, → a flat list
  of `{ id, title, depth, pageSize }` in document order, nested tabs included, or a named refusal.
- **The tab step** on the Print screen: a list (indented by depth) to choose one; a one-tab Doc shows its
  tab as chosen, with no choice to make.
- **A tab whose page size is not Letter** is shown as refused, with why, before any export (`not_letter`).
- `tools/tests/` for the tree-flattening, from a saved Docs API response with nested tabs (a fixture made by
  hand, holding no student data).

**Acceptance**
- [x] A multi-tab Doc lists every tab, nested ones indented under their parents, in the Doc's order.
- [x] A one-tab Doc skips the choice.
- [x] An A4 tab is refused with the reason, and cannot be chosen.
- [x] `node tools/test.mjs` passes, including the flattening test.

---

## WO-3.8 — The assignment

**Ship** 1 · **Status** ✅ DONE — 2026-12-17 · **Size** S · **Depends on** WO-3.6
**Closes roadmap** Phase 3 → "**The assignment**, through the contract: in the standalone, created at print
time (named from the Doc, editable) and reused when the same Doc is printed for another class; the module
will supply Planbook's instead."

**Why it exists.** The assignment id is half of every code. In the standalone it is created by printing, not
in a separate screen, and printing the same Doc for Block C must reuse Block B's assignment, or the make-up
list and `(2)` would treat one essay as two. The core is handed `{ id, title }` and never creates one
(core-contract.md § 2b).

**Reference.** core-contract.md § 2b; data-model.md § The standalone's year document (`assignments`, with
`docId` kept for a later move to Planbook, decision 3); `app/shell/ids.js` (`newId('a')`, 12 bytes).

**Deliverables**
- **The assignment step** on the Print screen: if an assignment with this `docId` exists, it is shown and
  reused (its title editable, which renames it everywhere); otherwise a new one is proposed, titled from the
  Doc's name, editable before printing.
- The new assignment is **written when printing is confirmed** (WO-3.12), in the same save as the print
  record, never on picking a Doc. A Doc picked and abandoned leaves nothing.
- `app/shell/assignments.js`: find by `docId`, create `{ id: newId('a'), title, docId, created }`, rename.
  Node-tested.

**Acceptance**
- [x] Printing the same Doc for a second class reuses the first class's assignment id.
- [x] A new assignment's title defaults to the Doc's name and can be edited before printing.
- [x] Picking a Doc and leaving the screen writes nothing (`rev` unchanged).
- [x] Assignment ids are 12 bytes and pass `ids.js`'s assignment rule.
- [x] `node tools/test.mjs` passes.

---

## WO-3.9 — Export the chosen tab, kept as the snapshot

**Ship** 1 · **Status** ✅ DONE — 2026-12-17 · **Size** M · **Depends on** WO-3.7
**Closes roadmap** Phase 3 → "Export the chosen tab once — `fetch`
`docs.google.com/document/d/<id>/export?format=pdf&tab=<tabId>` with the token in the `Authorization`
header, never in the URL (Phase 0 spike) — and check the body is a PDF, not a 200 sign-in page; **keep that
PDF as the snapshot** so a reprint is byte-identical (rubricPrint §7, §13)." *(This work order rewrites the
box's route to D, below; the rest of the box stands.)*

**Why it exists.** The prompt is exported once per print job, and those exact bytes are kept, so a lost
sheet reprinted in March is the sheet printed in December even if the Doc was edited since (rubricPrint §7).
The route changed after the box was written: under the Content Security Policy only route D works without
widening it (spike-tab-export.md § Decision).

**Reference.** spike-tab-export.md (route D's calls, and its trap: "HTTP 200 is not success"); core-contract.md
§ 2d (the snapshot store) and § 2e (the adapter), decision 1 (snapshots in an app-created Drive folder).

**Deliverables**
- `exportTabPdf(docId, tabId)` in `app/google/`, by route D: `files.copy` → `documents.get` on the copy →
  `batchUpdate` `deleteTab` for every tab but the chosen one and its parents → `files.export` as PDF →
  delete the copy. → the bytes, or `export_not_pdf` (the body does not start `%PDF-`), `not_letter`, or a
  named Google refusal.
- **No copy is ever left behind.** Each copy is tagged with `appProperties` (`pfTemp: 1`) when made; the copy
  is deleted in a `finally`; and on the next export, any app-made file still carrying the tag is deleted
  first. A tag on the file, not a list in browser storage, so a crash on one device is swept from another.
- `snapshots.put(bytes)` and `snapshots.get(ref)` in `app/google/`: upload into one app-created folder,
  "Portfolios — print snapshots", found by an `appProperties` tag and created on first use; → the Drive file
  id as `ref`. The SHA-256 is computed in the page (`crypto.subtle`).
- core-contract.md § 2e rewritten for route D, and the roadmap box's route corrected (the owner approves
  both by approving this work order).
- On the Print screen: the export runs when the tab is chosen, says it takes a few seconds, and shows the
  page count.
- **Check whether a real export's pages share one `/Resources` dictionary**, and say so in the result.
  *(Added 2026-12-15, from WO-3.3's verdict.)* If they do, pdf-lib adds the stamp's fonts to page 2's font
  list as well: page 2 still prints the same, but WO-3.3's "a later page copied out alone gives the same
  bytes" no longer holds. If they share, WO-3.12's first real print confirms page 2 prints unchanged.

**Out of scope**
- Removing `docs.google.com` from `connect-src` now that nothing fetches it: a separate, recorded change.

**Acceptance**
- [x] 🙋 On the live site, exporting a non-first tab of a multi-tab Doc gives a PDF of exactly that tab,
      opened and checked by the owner.
- [x] 🙋 Afterwards, a Drive search finds no copy of the Doc; with the page closed mid-export (the network
      cut after the copy is made), the next export deletes the leftover copy.
- [x] A body that is not a PDF is refused as `export_not_pdf` (a test with a fake fetch answering 200 with HTML).
- [x] The snapshot is in the "Portfolios — print snapshots" folder, and `snapshots.get` returns the same
      bytes (SHA-256 compared).
- [x] Every Google call carries the token only in the `Authorization` header, and no address carries a name
      or student id (`addresses.test.mjs` lists each new call).
- [x] `node tools/test.mjs` passes.

**Traps**
- **A nested chosen tab keeps its parents' own content**: a parent cannot be deleted without its children.
  Say so on screen when the chosen tab is nested; do not try to cut the parent's text.
- **`files.delete` is permanent** (no trash). It is called only on files this export made and tagged.
- **The snapshots folder is found by its tag, never by its name.** A teacher may rename it.

---

## WO-3.10 — Warn when the stamp areas hold something

**Ship** 1 · **Status** ✅ DONE — 2026-12-18 · **Size** S · **Depends on** WO-3.4, WO-3.9
**Closes roadmap** Phase 3 → "Warn if the stamp corners of page 1 already hold text."

**Why it exists.** An older prompt with a "Name: ____ Date: ____" line in its header would get the student's
name printed on top of it, and a picture in the top-right corner can break the code (qr-spec.md § 4).

**Reference.** qr-spec.md § 4 (the name block and the code footprint) and § 7 (`stamp_area_not_empty` warns;
a non-white footprint blocks).

**Deliverables**
- `app/core/pdf/stamp-areas.js`: render page 1 of the snapshot (before stamping) at a modest resolution and
  report any non-white pixels inside the name block or the code footprint. → `{ nameBlock, footprint }`,
  each clear or not.
- **On the Print screen**, after export: a caution callout if the name block is not clear (printing still
  allowed after it is read); a danger callout that **blocks** if the code footprint is not clear, saying
  the Doc needs its top-right corner emptied.
- On `/spike/pdf-check/`: a clean sample, one with a "Name:" line, one with an image in the top-right corner.

**Acceptance**
- [x] The clean sample shows no warning; the "Name:" sample warns and allows printing; the top-right image
      blocks, naming the corner.
- [x] The check renders page 1 only.
- [x] `node tools/test.mjs` passes.

**Decisions at close** *(owner, 2026-12-18)*
- **Anything in the code footprint blocks, a hairline included.** The desk run's first "Name: ____ Date:
  ____" line ran to the right margin; its underline's last 0.3 in lay at y 0.65 in, inside the symbol itself
  (x 7.30–8.10), not only its quiet zone. Preflight decodes a clean render, not a photocopied scan, so it
  is no substitute. Revisit only with Phase 4 scan evidence, if real prompts block often.
- **A check that fails is `unchecked`: a caution, printing allowed.** Preflight still blocks any code that
  does not read after stamping, and a block here would stop all printing with nothing the teacher can fix.
- **WO-3.12 enforces the block**: its Acceptance gained the line that says so.

---

## WO-3.11 — Choose the students

**Ship** 1 · **Status** ✅ DONE — 2026-12-21 · **Size** S · **Depends on** WO-3.5, WO-2.7
**Closes roadmap** Phase 3 → "Choose students (leave someone out; one extra copy)."

**Why it exists.** Every student gets a sheet by default, the absent included (their sheet goes in the make-up
folder; DESIGN.md § How it works). Sometimes one is left out on purpose, and sometimes one sheet is needed
twice. And a student with no folder yet is asked about here, not discovered at filing (Phase 2's decisions).

**Reference.** DESIGN.md § How it works; Phase 2's decisions (ask, never block); `folderGaps()` (WO-2.7).

**Deliverables**
- **The students step**: the class's current roster in roster order, all ticked; untick to leave out;
  **+1** on a student adds an extra copy of their sheet. The count of sheets and pages is shown.
- **If any ticked student has no folder**, the step asks before going on: print anyway, leave them out, or
  set up their folders first. It never blocks.
- Dropped students are not listed.

**Acceptance**
- [x] All current students are ticked by default, in roster order; unticking one removes their copy.
- [x] +1 adds a second identical copy for that student, next to the first.
- [x] With a student missing a folder, the question appears with its three choices, and each does what it
      says.
- [x] `node tools/test.mjs` passes.

---

## WO-3.12 — Print, confirm, record

**Ship** 1 · **Status** 🔍 AWAITING VERDICT — 2026-12-21 · **Size** M · 🚩 · **Depends on** WO-3.8, WO-3.10, WO-3.11, WO-4.1
**Closes roadmap** Phase 3 → "Record each print per student: assignment, tab, page count, date."

**Why it exists.** The print record is what the make-up list, the expected page count, the id lock (WO-1.10)
and Phase 4's `suspicious_length` all read. It must record what went to the printer, not what was generated,
so it is written only when the teacher confirms (data-model.md § Prints). The core writes it, so the two
shells cannot record a print differently (core-contract.md § 3).

**Reference.** data-model.md § Prints; core-contract.md § 3 (Print row) and § 2d (the snapshot store);
WO-1.10 (the id lock reads `prints`); DESIGN.md § Print ("kept as a snapshot at first print").

**Deliverables**
- **The Print screen, end to end**: prompt → tab → assignment → students → **Make the PDF**, which builds the
  class PDF (WO-3.5) and runs preflight (WO-3.4). A failed preflight names the student and page and offers
  nothing to print. A passed one offers **Open to print** (the PDF in a new tab, from a `blob:` address) and
  then **I printed it**.
- **`recordPrint()` in `app/core/logic/`**, called on I printed it: writes one print record (data-model.md,
  every field) and, in the same `store.update()`, the shell writes a new assignment if WO-3.8 proposed one.
  A reprint of chosen students (Phase 6) will add `reprintOf`; nothing here writes it.
- After recording, the ids of every student printed are locked (WO-1.10's lock now has real prints to read).
- **The snapshot is kept at I printed it, not at export.** *(Owner's decision, 2026-12-17, WO-3.9's
  finding 1.)* WO-3.9 uploads it when the export finishes, so every tab chosen and never printed leaves a
  file no record points to. Here `shell/print-export.js` stops calling `snapshots.put` and holds the
  exported bytes in the page only; I printed it calls `put` first, then saves the record in the one
  `store.update()`. **If the upload fails, nothing is recorded**: the screen says so and offers Try again,
  so a record never names a snapshot that is not there.
- **The same bytes are kept once, across loads and devices.** Before uploading, `snapshots.js` searches the
  folder for a snapshot tagged with the same `pfSha256` and reuses it. One prompt printed for five classes,
  or on five days, keeps one file. This replaces WO-3.9's page-only `keptBySha` map.
- `tools/tests/print-record.test.mjs`: the record's shape, one copy entry per sheet, the `padded` and `pages`
  fields, and nothing written before confirmation.

**Out of scope**
- Reprints and "print their sheet" (Phase 6).

**Acceptance**
- [ ] Making the PDF writes nothing (`rev` unchanged); I printed it writes one print record and, for a new
      Doc, one assignment, in one save.
- [ ] The record holds the assignment, class, Doc, tab, pages, padded, snapshot, SHA-256 and one copy per
      sheet, as data-model.md § Prints says.
- [ ] Choosing a tab, making the PDF and leaving the screen uploads nothing to Drive; I printed it uploads
      the snapshot, or reuses one already in the folder with the same SHA-256 (a test with the stand-in
      Drive: one file after two confirmed prints of the same bytes, in two separate loads).
- [ ] A snapshot upload that fails at I printed it records nothing (`rev` unchanged) and offers Try again.
- [ ] A failed preflight offers no way to print.
- [ ] With a `block` stamp-area verdict on the chosen tab (`chosenPromptSnapshot().stampAreas.verdict`,
      WO-3.10), Make the PDF offers nothing to print and the red callout stays; `warn` and `unchecked`
      allow printing. *(Added 2026-12-18, from WO-3.10's close: until here the block is only words.)*
- [ ] After printing, a printed student's id cannot be edited (WO-1.10's lock, on the Roster screen).
- [ ] The `blob:` address carries no name or id (`addresses.test.mjs`).
- [ ] 🙋 On the laptop, on the live site: a real prompt for one real class prints on the school copier,
      duplex; every cover is on the front of its own sheet; one sheet is checked by eye against its student.
      If WO-3.9 found that a real export's pages share one `/Resources` dictionary, use a prompt of two or
      more pages and check that student's page 2 against the Doc: it prints the same. *(Added 2026-12-15,
      from WO-3.3's verdict: with shared resources the stamp's fonts land in page 2's font list too, so only
      paper shows page 2 is unchanged. Moved here from WO-4.1, which runs before WO-3.9 and has no real
      export to stamp.)*
- [ ] `node tools/test.mjs` passes, and the conformance check shows no new violation.

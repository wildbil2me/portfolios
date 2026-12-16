# Brief — WO-3.5 One PDF per class, padded for duplex

Dispatched 2026-12-15 by the wo-orchestrator (row 5 of `plans/work-orders/run-order.md`; its one
dependency, WO-3.4, is ✅ DONE and committed as `198eb03`; rows 1–4 are ✅ DONE; no row was skipped).

**The owner's timing, which shapes one thing in this brief.** WO-4.1's copier sitting must happen by
**Friday Dec 18** (the last day of school access before the break; today is Tue Dec 15). WO-4.1 step 1 prints
"WO-3.5's 30-student build of the 2-page sample, duplex, on the school copier". So the 30-student builds on
`/spike/pdf-check/` must be **easy to download and print**: see § 3, "Printable from the check page".

## 1. The work order, quoted in full from `plans/work-orders/phase-3-print.md`

## WO-3.5 — One PDF per class, padded for duplex

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** WO-3.4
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
- [ ] A 3-page prompt for 30 students gives 120 pages, every fourth one blank; a 2-page prompt gives 60.
- [ ] `padded` is true only for an odd page count.
- [ ] Preflight passes the 30-student builds for all three samples on `/spike/pdf-check/`.
- [ ] Two builds of the same class are the same bytes.
- [ ] `node tools/test.mjs` passes.

---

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

### What WO-4.1 will do with this build (quoted from `phase-4-split-review.md`, for context only; not in scope)

- **The owner's sitting** (👤), with fictional names only:
  1. Print WO-3.5's 30-student build of the 2-page sample, duplex, on the school copier.
  2. Mark the sheets as students would: pen across the page, one sheet folded, one with a sticky note near
     the code, one crumpled and flattened, one with extra lined paper behind it.
  3. Scan the stack face-up at 300 dpi into one PDF, as a teacher would.
  4. Run the check, and repeat the scan once at the copier's default settings.

## 2. What to read first

- `c:\dev\portfolios\CLAUDE.md`
- `docs/qr-spec.md` — all of it, and **§ 6 (duplex padding)** and **§ 7 (preflight)** above all.
- `docs/data-model.md` § Prints (`pages`, `padded`: what the print record holds; nothing is recorded as
  printed in this work order).
- `docs/core-contract.md` § 1–3 and § 5, and `app/core/pdf/README.md` (the `libs` object shape:
  `{ PDFLib, fontkit, pdfjs, jsQR, fonts }`).
- `docs/libraries.md` — § Proven before vendoring (`updateMetadata: false`; `subset: false, customName:
  'PFName'`; why the fonts are whole) and § How the core gets them.
- rubricPrint, the field-tested source for joining copies into one class PDF and padding:
  `c:\dev\hwg-rubricPrint\docs\decisions.md` (search it for duplex / blank / padding) and its build tool
  under `c:\dev\hwg-rubricPrint\tools\` (find the one that writes a class PDF). Lift ideas and code, not
  dependencies.

## 3. The state it starts from

- Last commit: `198eb03 WO-3.4: read a code, and preflight` (2026-12-15). Tree clean.
- WO-3.3 left `app/core/pdf/stamp.js`: `stampCopy(libs, promptBytes, { student, label, assignmentId })`
  returns one stamped copy; it exports `LETTER`, `SYMBOL`, `NAME_BLOCK`. Each copy embeds both Noto Sans
  faces **whole** (about 480 KB a copy), plus pdf-lib's built-in Courier for the id.
- WO-3.4 left `app/core/pdf/read-code.js` (`readCode`, `CROP`, `DPI`, `cropRect`) and
  `app/core/pdf/preflight.js`: `preflight(libs, pdfBytes, expected, canvas?)`, where `expected` lists the
  copies in order with their page counts. **Its verdict noted the spike's class has copies of equal length
  only.** A padded class has a blank page after each odd copy, so decide (and say in your result) how
  `expected` describes a copy with its blank: the blank must belong to the copy before it, must pass
  `preflight_extra_code` (it has no code), and must not be mistaken for the next copy's page 1.
- `/spike/pdf-check/` (`app/spike/pdf-check/index.html`, `pdf-check.js`): checks are `{ id, label,
  run(libs) }` pushed to `CHECKS`; `#result` carries `data-state` `running|pass|fail` and JSON
  `{ state, checks: [{ id, ok, detail }] }`. WO-3.3's `samplePrompt(PDFLib)` makes the fictional 2-page
  Letter prompt; WO-3.4's `joinCopies()` and `classSamples()` build a fictional class of three. **Reuse
  `samplePrompt` for the 1- and 3-page samples** (parameterise it) rather than writing a second one, and
  replace the spike's own `joinCopies()` with the core's `buildClassPdf()` where that is the same job.
  The fictional class of 30 needs 30 fictional names: make them plainly fictional, and include at least a
  few with diacritics (e.g. Vietnamese) as the class of three does, since the field test should see them.
- **Printable from the check page.** For each of the three 30-student builds, give the page a plain
  **Download** button (style-book button) that saves the PDF via a `blob:` URL and an `<a download>`, the
  same pattern as `spike/tab-export/tab-export.js` and the backup download (WO-1.7). The file name carries
  no student data, e.g. `field-test-2-page-30-students.pdf`. Show each build's page count, `padded`,
  preflight's result and **its size in MB** beside its button. The 2-page build is the one WO-4.1 prints,
  so put it first or mark it as the field-test build. **Do not** auto-open a print dialog or a new window.
  Every new place that navigates to or downloads an address must be listed in
  `tools/tests/addresses.test.mjs` with why it carries none (that test fails until it is). The CSP in
  `app/_headers` already allows what this needs (`blob:` for the in-page object URL); do not widen it.
- **Print settings matter for the field test.** In your `TESTING.md` section, write the hand steps for
  getting the 2-page build onto paper: open `/spike/pdf-check/` on localhost, press Download, print it at
  **actual size / 100 %** (never "Fit to page", which moves the code off qr-spec.md § 4's rectangle),
  **two-sided, long-edge**, US Letter. These are 👤 notes for the owner, not lines you tick.
- **The file's size.** The Deliverables ask you to try sharing one embedded copy of the fonts across the
  class "if pdf-lib allows it without breaking byte-identity". Try it, keep it only if byte-identity and
  preflight both still hold, and measure and report the 30-student size either way. The smaller Latin-only
  font cut is **the owner's call, not this work order's**: do not do it. If sharing the fonts proves
  difficult, do not let it delay the build: ship the working, preflighted, ~15 MB build and report what you
  tried. The copier sitting is the deadline that matters.
- The service worker is at `const CACHE = 'portfolios-shell-v20'` in `app/sw.js`. Bump it only if you add
  or change a file on `SHELL` (read the sw.js header rules 1–2); the spike page is not on it.
  `tools/tests/libs.test.mjs` has `IMPORTERS`, the allow-list of files that may import `libs.js`.
- The seam check (`tools/check-core.mjs`) refuses any import outside `app/core/` from `app/core/`, any DOM,
  storage or network in `core/logic/`, and any library read as a global. `class-pdf.js` gets pdf-lib only
  from `libs`.
- `tools/tests/lib/vendored.mjs` loads pdf-lib, fontkit, jsQR and the fonts in Node, so page counts, the
  blank's emptiness (no content stream operators, no resources, no annotations) and byte-identity are
  Node-testable in `tools/tests/class-pdf.test.mjs`. Preflight renders, so it is checked on the page.
- Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`. At the
  last run: `0 violations · 1 warning` (`mockups/interface.html:96 [SHAPE-01]`, predating this work).
- `TESTING.md` has `## Phase 3 — Print cover sheets` with `### WO-3.1` to `### WO-3.4`.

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

- Your report: `c:\dev\portfolios\.claude\dispatch\WO-3.5-result.md` — what you built, every Acceptance
  line with the command or file that shows it, what you decided and why (how `expected` describes a padded
  copy; whether the fonts are shared), **the measured size of each 30-student build**, and exactly how the
  verifier reads the new checks on `/spike/pdf-check/` and finds the Download buttons.
- `TESTING.md`: a section `### WO-3.5 — One PDF per class, padded for duplex` under `## Phase 3 — Print
  cover sheets`, after WO-3.4's, including the print steps above.
- Do not edit the work order's Status, the roadmap, the dashboard or `CHANGELOG.md`; the orchestrator
  handles those on the owner's say-so. You may tick Acceptance lines you genuinely checked by command.

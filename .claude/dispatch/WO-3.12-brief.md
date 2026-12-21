# Brief: WO-3.12 — Print, confirm, record

Dispatched 2026-12-21 by the wo-orchestrator, `/wo next` (row 23 of `plans/work-orders/run-order.md`;
rows 1–22 are done, except WO-2.2, which is `🔨 IN PROGRESS` only for an owed live-site revoke step and is
not a dependency of this row). Dependencies: WO-3.8 ✅ DONE 2026-12-17, WO-3.10 ✅ DONE 2026-12-18,
WO-3.11 ✅ DONE 2026-12-21, WO-4.1 ✅ DONE 2026-12-16 (the field test: "the symbol stands", qr-spec.md § 8).
Phase 3's ordering rules are met: the core's printing (WO-3.1–3.5) is done, and rule 2 (nothing recorded as
printed until preflight passes and the teacher confirms) is this work order's to enforce.

## 1. The work order, quoted in full from `plans/work-orders/phase-3-print.md`

## WO-3.12 — Print, confirm, record

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-3.8, WO-3.10, WO-3.11, WO-4.1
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

*(End of the quote. The status line above is as it stood when quoted; the orchestrator owns that field.)*

## 2. Read first

- `CLAUDE.md` (all of it: the seam rules, no student data in any address, the CSP, `ARCH-10`, the style book).
- `plans/work-orders/phase-3-print.md`, the header: the two ordering rules (rule 2 is this work order's),
  "What is already decided" (route D, the symbol, byte-identical output settings, ask-never-block for
  folders), and "Testing PDFs without a build or a package manager" (Node for stamping and records; the
  localhost-only `/spike/pdf-check/` page and Playwright for anything that renders).
- `docs/data-model.md` § Prints (every field of the print record, `copies`, `padded`, `pages`, the
  snapshot and its SHA-256; written only on confirmation) and § Assignments.
- `docs/core-contract.md` § 1–3, especially § 3's Print row (the core writes the record) and § 2d (the
  snapshot store: what `put` and a lookup look like from the core's side).
- `docs/qr-spec.md` § 6 (padding) and § 7 (preflight: a blocked preflight names the student and page).
- `docs/DESIGN.md` § Print ("kept as a snapshot at first print").
- `plans/ROADMAP.md` Phase 3: the box `- [ ] Record each print per student: assignment, tab, page count, date.`
  (line 329), and the notes on lines ~308, ~315 and ~320 that point to WO-3.12.
- The code this builds on:
  - `app/shell/print.js` (the Print screen and its steps; its header's rule that choices live in module
    memory, per year document and class), `print-export.js` (today calls `snapshots.put` at export and keeps
    the page-only `keptBySha` map; `chosenSnapshot(key)`), `print-assignment.js` (WO-3.8's proposed
    assignment), `print-stamp-areas.js` (WO-3.10; `chosenPromptSnapshot().stampAreas.verdict`),
    `print-students.js` (WO-3.11; `studentsForPrint()` and the copies list that goes straight to
    `buildClassPdf()`), `app/shell/assignments.js` (`addAssignment()`, which WO-3.8's TESTING section says
    the confirm is to call inside its one save), `app/shell/store.js` (`store.update()`, `rev`).
  - `app/google/snapshots.js` (the snapshot store; gains the `pfSha256` folder search),
    `app/google/request.js`, `app/google/export-tab.js`.
  - `app/core/pdf/class-pdf.js` (`buildClassPdf`), `app/core/pdf/preflight.js`, `app/core/pdf/stamp.js`,
    `app/shell/libs.js` (how the libraries are handed in).
  - `app/shell/roster-id-edit.js` (WO-1.10's lock: `idsOnPaper(doc)` reads `block.prints[].copies[].studentId`;
    the record you write must have exactly that shape so the lock engages).
  - `app/core/logic/quarantine.js` (`classify(..., prints)`: Phase 4 reads the record too).
  - `tools/tests/addresses.test.mjs` (every place in `app/` that sends or navigates to an address; the
    `blob:` open is a new one and must be listed with why it carries no name or id).
  - `tools/tests/print-export.test.mjs`, `print-students.test.mjs`, `assignments.test.mjs` and their stand-in
    Drive / stand-in DOM helpers in `tools/tests/lib/`, for how the Print steps are tested.
  - `app/index.html` (the Print screen markup and its "Next, not built yet" line), `app/shell/shell.css`,
    `app/shell/live-region.js`, `app/shell/edit-strip.js` (read-only windows), `app/sw.js`.
- `.claude/dispatch/WO-3.9-result.md`, `WO-3.10-result.md` and `WO-3.11-result.md` for how Print-screen
  steps were built and tested (Node for pure parts; Playwright on localhost with Google calls intercepted).
- The style book: `design/RULES.md` (buttons, callouts, confirmation, `A11Y-*`), `design/tokens.json`.
- Not needed: no Planbook or rubricPrint file is named by this work order.

## 3. The state it starts from

- Last commit: `2ac5ea4 WO-3.11: the owner's Picker save was on the live site` (2026-12-21). The tree is
  clean.
- The Print screen has four built steps: the prompt Doc (WO-3.6), its tab with the export and the
  stamp-area callouts (WO-3.7, 3.9, 3.10), the assignment (WO-3.8, proposed and held in the page, not yet
  saved), and the students (WO-3.11, ticks, +1s and the no-folder question, held in module memory; its copies
  list is meant to go to `buildClassPdf()` as it is). `app/index.html` still says printing is not built yet:
  update that line so it stays true.
- Nothing yet writes `prints` to the year document; WO-1.10's lock and Phase 4's quarantine read it, so
  after this work order they see real prints for the first time.
- WO-3.9 uploads the snapshot at export (`print-export.js` → `snapshots.put`) and dedupes only within the
  page (`keptBySha`). This work order moves the upload to I printed it and replaces `keptBySha` with a
  `pfSha256` search of the folder, as the Deliverables say.
- **The page-2 🙋 sub-check.** The owner ran WO-3.9's "At the desk" step 3 on 2026-12-17 and recorded
  (TESTING.md § WO-3.9): "Step 3 answered `separate`, so a real export's pages do not share one /Resources
  and WO-3.12 needs no page-2 check for it." So the conditional part of the 🙋 Acceptance line does not
  apply; say so in your TESTING.md section rather than writing a page-2 step. The rest of that line (a real
  class on the school copier, duplex, every cover on the front of its own sheet, one checked by eye) is the
  owner's, and your TESTING.md section should give it as numbered steps.
- The field test (WO-4.1) found the copier prints at "Fit to printable area" by default; the reader copes
  (qr-spec.md § 8). Nothing to change here, but the owner's print step may mention it.
- `app/sw.js` cache is `portfolios-shell-v40`. Any new or changed shell file means bumping it and listing
  new files in `SHELL`.
- WO-2.2 is `🔨 IN PROGRESS` only for an owed live-site revoke step; it does not touch this work.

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

- Your report: `.claude/dispatch/WO-3.12-result.md`. Mark each Acceptance line with what you ran and what it
  printed: the test file and assertion names for the pure parts (`rev` unchanged by Make the PDF; one save
  with the record and, for a new Doc, the assignment; every data-model.md field; one copy per sheet;
  `padded` and `pages`; no upload before I printed it; reuse by `pfSha256` across two loads with the
  stand-in Drive; a failed upload records nothing and offers Try again; failed preflight and `block` verdict
  offer nothing to print; the id lock after a print), and how you saw the screen itself (Playwright on
  localhost with Google intercepted, or not at all). Include the conformance check's output.
- `TESTING.md`: add `### WO-3.12 — Print, confirm, record` under `## Phase 3 — Print cover sheets`, after
  `### WO-3.11 — Choose the students` (before `## Phase 4`), with the "At the desk" / "At the copier" steps a
  person must run, device and browser named.

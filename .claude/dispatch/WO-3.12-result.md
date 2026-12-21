# WO-3.12 result: Print, confirm, record

Implementer, 2026-12-21. Nothing is committed or pushed. I did not touch Status, ROADMAP, the dashboard or CHANGELOG. `plans/work-orders/phase-3-print.md` shows as modified, but that is the orchestrator's status edit, made before dispatch, not mine.

## 1. Acceptance

All the evidence below comes from output I read after each command exited.

**Commands run:**
- `node tools/test.mjs`: exit 0, "all passed", 52 `ok` lines (the seam check over 13 core files, the manifest check, and 50 test files).
- `node tools/tests/print-record.test.mjs`: 30 `ok`, "all passed".
- Playwright: headless Chrome (`channel: 'chrome'`, 159) against http://localhost:5178, started by the script.
  - Google's Picker, Drive and Docs were stood in by route interception.
  - The fictional `data/samples/portfolios-2026-2027-sample-backup.json` was restored through Settings.
  - The class PDF and the preflight are the real ones, running in the page (pdf-lib, pdf.js, jsQR).
  - It ran at 1280 px and at 390 px with touch, and printed "all 43 passed".
  - It was run twice, the second time after the last code edit.
  - Script: `C:\Users\wtoomey\AppData\Local\Temp\claude\s\801275079479\scratchpad\pw\print.cjs`.

**Line 1: "Making the PDF writes nothing (`rev` unchanged); I printed it writes one print record and, for a new Doc, one assignment, in one save."** Ticked.
- **Node** (`print-record.test.mjs`, over a real `createStore()` on an in-memory backend):
  - "Make the PDF builds the class PDF with the real core and writes nothing: rev unchanged, no save, no Drive call". After a flush, the open document, the stored record and the backend's write count are all unchanged.
  - "I printed it (Try again): uploads the snapshot, then writes one print record and the new assignment in ONE save". Backend writes go up by exactly 1 and `rev` by 1. The stored record gains one print and one assignment; `filings` and `runs` are unchanged.
- **Chrome:** after Make the PDF, IndexedDB `rev` stayed at 8. After Try again it went to 9, with one more print and one more assignment.

**Line 2: "The record holds the assignment, class, Doc, tab, pages, padded, snapshot, SHA-256 and one copy per sheet, as data-model.md § Prints says."** Ticked.
- **Node, core checks:**
  - "the record: every data-model.md § Prints field, in its order…"
  - "one copy entry per sheet… only the id: the record holds no name"
  - "`padded` is written only when true…"
  - "every refusal is a value naming the field; `reprintOf` is never written"
- **Node, the screen's own record:** "the record holds the assignment, class, Doc, tab, pages, padded, snapshot, SHA-256 and one copy per sheet".
  - Keys, in order: `id, at, assignmentId, classId, docId, tabs, pages, padded, snapshot, sha256, copies`.
  - `pages: 3` and `padded: true` come from the real `buildClassPdf()`.
  - The snapshot is a stand-in Drive file holding the exported tab's bytes (not the stamped class PDF). Its `pfSha256` equals the record's `sha256`.
  - Copies are `H2N5ZC, H2N5ZC, D9F6GJ`: a +1 is a second entry.
- **Chrome:** the same keys. Pages 3, padded, two copies, and the snapshot is in the stand-in Drive with a matching SHA-256.

**Line 3: "Choosing a tab, making the PDF and leaving the screen uploads nothing to Drive; I printed it uploads the snapshot, or reuses one already in the folder with the same SHA-256 (a test with the stand-in Drive: one file after two confirmed prints of the same bytes, in two separate loads)."** Ticked.
- `print-export.test.mjs`: "WO-3.12: choosing a tab and letting the export finish uploads nothing: print-export.js has no snapshot store at all". The source has no `createSnapshots`, no `.put(` and no `keptBySha`.
- `print-record.test.mjs`:
  - "leaving the screen with the PDF made … uploads nothing and writes nothing".
  - "two confirmed prints of the same bytes, in two separate loads (a fresh print-confirm.js and a fresh snapshot store), keep ONE file in Drive".
    - The second load is a separate module instance: `import('…/print-confirm.js?second-load')`.
    - It has its own `createSnapshots()` over the same stand-in Drive.
    - Its record names the first record's snapshot, and its Drive log has a search and no upload.
- `export-tab.test.mjs`:
  - "WO-3.12: the same bytes put in two separate loads … leave one file". The query names only the two tags and `trashed=false`: no name, and not the folder id.
  - "a match is used only when it is in the folder, not in the trash, and of the same size; a refused search uploads nothing".
- **Chrome:** 0 uploads and 0 searches after the export and after Make the PDF.

**Line 4: "A snapshot upload that fails at I printed it records nothing (`rev` unchanged) and offers Try again."** Ticked.
- **Node:** "a snapshot upload that fails at I printed it records nothing (rev unchanged) and offers Try again".
  - With the upload answered 500, nothing is written.
  - The danger callout reads "Keeping the PDF’s copy in your Google Drive failed, so nothing was recorded yet…".
  - It carries `Try again` (`data-print-record-retry`, a `.class-action-btn`).
  - Two more failures also record nothing: a sign-in that did not finish, and a search Drive refuses (`step: 'find'`, no upload).
- **Chrome:** `rev` stayed at 8 with Try again shown; Try again then recorded the print.

**Line 5: "A failed preflight offers no way to print."** Ticked.
- **Node:** "a failed preflight names the student and page, offers no way to print, and I printed it records nothing".
  - The ✕ callout lists "Example, Omar, page 5: the code did not read back." and "Sample, Ivy, page 3: a page after the cover holds a code…".
  - Open to print and I printed it are hidden.
  - `openPdf()` returns null, and `confirmClassPrinted()` returns null and writes nothing.
- **Node:** "a stamping refusal names the student, and offers nothing to print".
- **Gap:** the preflight is stood in for in Node, because it renders. In Chrome the real preflight ran and passed every time. I did not make a real failing PDF in the browser.

**Line 6: "With a `block` stamp-area verdict … Make the PDF offers nothing to print and the red callout stays; `warn` and `unchecked` allow printing."** Ticked.
- **Node:** "a `block` stamp-area verdict: Make the PDF offers nothing to print and the red callout stays; `warn` and `unchecked` allow printing".
  - Make the PDF is disabled, and the line names the corner.
  - `makeClassPdf()` refuses even when called directly (the second lock), and the ✕ footprint callout stays.
  - With `warn` and with `unchecked`, the PDF is made and offered.
- **Chrome:** I used a prompt whose page 1 has a filled square in the top-right corner, checked by the real `checkStampAreas()`. The red callout showed, Make the PDF was disabled, and Open to print was hidden.

**Line 7: "After printing, a printed student's id cannot be edited (WO-1.10's lock, on the Roster screen)."** Ticked.
- **Node:** Theo (`D9F6GJ`) had never been printed. After the print he is in `idsOnPaper()`, `describeIdEdit()` reports him locked, and `editStudentId()` refuses with `on_paper` and writes nothing.
- **Chrome, on the Roster screen after the print:** Theo's row shows "On paper", and his Edit id dialog opens with the id field disabled.

**Line 8: "The `blob:` address carries no name or id (`addresses.test.mjs`)."** Ticked.
- `addresses.test.mjs` lists `shell/print-confirm.js` `window.open(url, '_blank')`, with the reason it carries nothing. The test passes.
- `print-record.test.mjs` checks the address contains no student id, name, assignment id or class id.
- **Chrome:** the new tab opened at `blob:http://localhost:5178/<uuid>`, and the page's own address never changed.

**Line 9 (🙋, the copier).** Not ticked: it needs the owner, a real class and the copier. TESTING.md has it as "At the copier", steps 1–5. Its page-2 half does not apply: WO-3.9's step 3 answered `separate`. I said this in the TESTING.md section rather than writing a page-2 step.

**Line 10: "`node tools/test.mjs` passes, and the conformance check shows no new violation."** Ticked.
- `node tools/test.mjs`: exit 0, 52 `ok`, "all passed". `sw.test.mjs` passes at `portfolios-shell-v41`.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`: "0 violations · 1 warning" (the existing `mockups/interface.html:96 [SHAPE-01]`). "PASS — 0 violations across 1 app."

**Other things the Chrome run showed:**
- At 390 px with touch, Make the PDF, Open to print and I printed it each measured 44 px (25 px at desktop).
- Every stood-in Google request carried the Bearer header and no name, id or token in its address.
- No console errors other than the stand-in's one deliberate 500.

**Not verified (for the owner's run):**
- Whether Chrome's PDF viewer renders a `blob:` PDF under our CSP (`object-src 'none'`), and whether it prints from there.
- A separate headless probe opened a `blob:` PDF from localhost in a new tab. It got Chrome's PDF-viewer shell page with no CSP console message, but headless cannot show that the pages rendered.
- "At the desk" step 3 checks this.

## 2. Files changed

- **New:**
  - `app/core/logic/print-record.js`: `buildPrintRecord()` and `recordPrint(store, job, { now, newId })`.
  - `app/shell/print-confirm.js`: the Print step.
  - `tools/tests/print-record.test.mjs`.
  - `tools/tests/lib/fake-google.mjs`: the stand-in Drive, moved out of `export-tab.test.mjs`. It now honours every `appProperties` clause and answers `parents` and `size`.
- `app/google/snapshots.js`: `put()` first searches for a snapshot with the same `pfSha256` in the folder and of the same size, and returns it with `reused: true`. Also new: `sameBytesQuery()`, `SAME_BYTES_FIELDS` and the `find` refusal step.
- `app/shell/print-export.js`: no longer uploads, and `keptBySha` is gone. It computes the SHA-256 in the page and keeps the snapshot's `name`. `chosenSnapshot()` now returns `{ docId, tabId, title, bytes, pages, sha256, name, stampAreas }`, with no `ref`. The words now say a copy is kept on confirmation.
- `app/shell/print.js`:
  - `printInput()`, `makeClassPdf()`, `openClassPdf()`, `confirmClassPrinted()`;
  - it paints the step;
  - header and comments updated.
- `app/shell/shell.js`: routes `data-print-make`, `data-print-open`, and `data-print-done` / `data-print-record-retry`; the header's hook list is updated.
- `app/shell/edit-strip.js`: `[data-print-done]` and `[data-print-record-retry]` added to WRITE_CONTROLS.
- `app/index.html`: the Print step's markup; the "Next, not built yet" line is now about reprints; the comments are updated.
- `app/shell/shell.css`:
  - `.print-confirm-step` and `.pf-confirm-actions`;
  - `.pf-callout-positive` and `.pf-callout-list`;
  - a coarse-block entry.
- `app/sw.js`: v41; `print-confirm.js` and `print-record.js` are on SHELL.
- `app/shell/print-stamp-areas.js`: comment wording only.
- `app/google/README.md` and `docs/core-contract.md` § 2d: an "as built" note on reuse by SHA-256 and on the put-then-record order.
- **Tests updated:** `addresses.test.mjs` (the new sink, and `find` in the listed calls), `export-tab.test.mjs`, `print-export.test.mjs`, `libs.test.mjs` (IMPORTERS), `print-prompt.test.mjs`, `print-students.test.mjs`, `print-tabs.test.mjs`.
- `TESTING.md`: `### WO-3.12 — Print, confirm, record`, after WO-3.11 and before Phase 4.

## 3. Decisions the work order did not settle

- **How the assignment gets into the core's one save.**
  - The contract's `store.update(fn)` hands only the block, but assignments live outside it.
  - The shell hands the core a contract store whose `update` wraps `store.core.update` and runs `addAssignment(store.getDoc(), …)` inside the same call: one save, one `rev`.
  - The assignment is added **before** the record, so if `addAssignment` throws there is no record naming an assignment the year lacks.
  - This leaves both `store.js` and the contract unchanged.
- **Where `recordPrint` lives, and what it takes.**
  - It is in `core/logic/print-record.js`.
  - It takes the same `copies` list `buildClassPdf()` took (`[{ id, … }]`) and keeps only `{ studentId }`.
  - It creates `v: 1` and `prints` only when they are absent. It refuses a block whose `prints` is not a list (`prints_unreadable`) without writing.
  - It requires `padded === (pages is odd)`.
- **One copy per sheet.** A +1 becomes a second `{ studentId }` entry. The Acceptance says "one copy per sheet", and data-model.md's "one per student printed, in print order" fits it.
- **The search for the same bytes.**
  - It is by tags only. The folder id is not put in the query (it would have been an id in a query string); matches are filtered by `parents` in the page.
  - It also requires the same size, and excludes the trash.
  - A refused search counts as a failure, so nothing is uploaded on a guess.
  - The query now carries the prompt's SHA-256, which is not student data. That is listed and explained in `addresses.test.mjs` and `snapshots.js`.
- **A change after the PDF is made.**
  - Any change to the class, its name, the Doc, the tab, the snapshot SHA, the assignment id, or the copies (ids and names) puts the PDF away and revokes its address. Make the PDF is then offered again.
  - What is recorded is what was made. The assignment's current title is used, but only if its id is unchanged; otherwise the step refuses with `changed`.
- **Buttons.**
  - Make the PDF is always shown, and disabled with a reason line.
  - Open to print and I printed it appear only once the preflight passes.
  - After a failed save, I printed it is replaced by Try again in the callout.
  - One primary at a time: Make the PDF, then Open to print, then I printed it once the PDF has been opened.
- **Read-only window.** I printed it checks `store.editState()` first and refuses with `read_only`, uploading nothing. This is in addition to the WRITE_CONTROLS disable.
- **The `save` promise is not awaited.** The contract says a print record need not be. "Recorded" is shown once the record is in memory and the save is scheduled; a failed write shows on the save chip.
- **After recording, Make the PDF stays available.** Making and confirming again writes a second job without `reprintOf`. I did not gate it, since reprints are Phase 6. You may want a guard.

## 4. Out of scope declined; conventions set

- **Declined:**
  - Reprints, "print their sheet" and `reprintOf`.
  - A "Download the PDF" fallback beside Open to print. It is tempting, in case the `blob:` viewer is refused on some device, but the work order names only Open to print.
  - Gating a second whole-class print.
- **Pre-existing gap, partly addressed here.** shell.js now calls `applyReadOnly()` after Make the PDF and I printed it settle, because I printed it appears in an async repaint and is a WRITE_CONTROL. The export's async repaint (WO-3.11's note) is unchanged.
- **Conventions set:**
  - A third in-app callout tone, `.pf-callout-positive`, using tokens.json `accent.positive` (wash, deep, strong) with a ✓ glyph, for "just recorded".
  - `.pf-callout-list` for a callout's named problems.
  - The shared test stand-in Drive is now `tools/tests/lib/fake-google.mjs`.
  - In a Node test whose timers are unref'd, pdf-lib needs a ref'd keep-alive interval, or Node exits mid-stamp (`print-record.test.mjs` explains this).

## 5. Draft CHANGELOG entry

```
### Added
- Print screen: Print, confirm, record (WO-3.12). Make the PDF builds the class PDF and reads every code
  back (preflight); a failure names each student and page and offers nothing to print, as does a blocked
  stamp-area verdict. Once it passes, Open to print opens the PDF in a new tab (a blob: address), and
  I printed it keeps the tab's PDF in Drive as the snapshot and then records the print, with a new
  assignment in the same save. Printed students' ids are locked. Shell cache v41.

### Changed
- The snapshot is kept when printing is confirmed, not at export, and a snapshot of the same bytes already
  in the folder is reused (found by its SHA-256), so a prompt printed for several classes keeps one file. A
  failed upload records nothing and offers Try again.
```

## 6. For the owner

You have 2 things to run. Both are in TESTING.md § WO-3.12, on the laptop in Chrome:
- "At the desk", steps 1–6. Step 3 confirms the `blob:` PDF renders under the CSP.
- "At the copier", steps 1–5. This is the 🙋 line.

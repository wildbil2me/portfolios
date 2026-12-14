# WO-1.9 result — CSV import and the Roster screen

Implementer, 2026-12-14. Nothing committed or pushed.

## Commands run, after the last change, with what they printed

- `node tools/test.mjs` → every line `ok` (seam check, ARCH-10 manifests, addresses, backup, check-core,
  **csv** (new), headers, ids, install-banner, manifests, nav, prefs, **roster-csv** (new), store, sw), then
  `all passed`.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` →
  `0 violations · 1 warning` (the existing `mockups/interface.html:96` SHAPE-01 9px warning, not mine), `PASS`.
- `node tools/tests/csv.test.mjs` → 14 `ok`; `node tools/tests/roster-csv.test.mjs` → 28 `ok`;
  `node tools/tests/ids.test.mjs` → 23 `ok` (21 before, plus 2 for `newId`).
- Browser: headless Chrome 158.0.8127.108 over the DevTools protocol at http://localhost:5178
  (`node tools/serve.mjs`, CSP in force), a fresh profile each run, the real file inputs filled with
  `DOM.setFileInputFiles`. The driver is a throwaway in my scratchpad, not in the repo. The last full run
  happened after the last code change. Its output is quoted below.

## 1. Acceptance, line by line

**Node tests: quotes, commas in names, CRLF, a byte-order mark, an empty trailing line, a missing column.**
Done. `tools/tests/csv.test.mjs` covers a quoted `"Adeyemi, Joy"`, several commas in one cell, a doubled
quote, a line break inside quotes, CRLF with no leftover `\r`, a lone CR, a BOM dropped (first header is
exactly `Student Name`), no row added for a final line break, a short row kept short, and the Excel-style
fixture (BOM, CRLF, empty last line). `tools/tests/roster-csv.test.mjs` covers the import's side of a missing
column: a short row's missing cells read as empty and the row still imports (`roster-given-surname.csv` row
3), and a file with no name column gets `no_name_column` and no rows are read. I ticked this line in
TESTING.md.

**Each header variant in the fixtures is matched, and the match is on screen before anything is saved.**
Done. In Node, the test *"every header variant in the fixtures is matched…"* checks the mapping for every
column of six fixtures. More variants are tested too (`Student`, `lastname`, `Folder ID` read as a folder,
`Class ID` not read as an id). In Chrome, each file's check view showed every column with its menu and its
first value. For example, block-c showed `Student Name | Full name (Last, First) | Adeyemi, Joy`, `Section |
Class | Block C`, `Portfolio | Folder (link or id) | https://drive.google.com/…`, `Email | Not imported |
…`. While that view was up, the open document and the raw IndexedDB record both still held 0 students at
`rev` 1. Changing a menu re-reads the file. Setting *Section* to *Not imported* showed the class name field.
Pressing import with that field empty marked it invalid, focused it and wrote nothing. Cancelling the
`roster-last-first-header.csv` and `roster-given-surname.csv` check views left the IndexedDB record
byte-identical. I ticked this line in TESTING.md.

**A file without an id column shows the count of codes to be generated, and mints them only on confirm.**
Done. The dialog said *"No id column: 5 codes will be made"*, explained why, and labelled the button *"Make 5
codes and import 5 students"*. In Chrome I wrapped `crypto.getRandomValues` in a counter. Choosing the file,
changing two menus and the refused press made **0** calls. The import made **6** (5 codes and 1 class id).
The 5 students were saved with `idFrom: "random"` and 6-character codes from the alphabet, and the IndexedDB
record equalled memory. In Node, the test *"…COUNTS its codes when read and draws none; the import draws
them"* counts the draws (0 while planning, at least 6 on import) and shows the import is one save
(`rev + 1`). Another test shows each drawn code is checked against the year, the file and the codes drawn
before it. A source check finds no `Math.random` and no counter-built id in `roster-csv.js`. I ticked this
line in TESTING.md.

**Each refusal above leaves the year document unchanged, and the message names the row and the id.**
Done. In Chrome, with the sample backup restored through Settings (`rev` 8):
- `roster-refused-bad-id.csv` was refused with *"Row 2: the id “2026|0042” has “|” (U+007C)…"*, *"Row 3: the
  id “Mason Brennan” has a space (U+0020)…"* and *"Row 4: the id “ABCDEFGHIJKLMNOPQRSTUVWXY” is 25
  characters long…"*.
- `roster-refused-id-clash.csv` was refused with *"Rows 3 and 4 both have the id “MB2026”…"* and *"Row 5: the
  id “K7M3QX” already belongs to Sample, Ivy in 2026-2027…"*.
- `roster-refused-no-name.csv` was refused with *"Row 3 has no name (it has the id “NN2026”)…"*.
- A class typed as *Sample Block A* was refused with *"“Sample Block A” is already a class in 2026-2027…"*.

For each refusal the button was disabled. Clicking it, and forcing `commitImport(store)` from the console,
both returned `null`. The IndexedDB record and the open document were identical before and after, at `rev`
8 → 8. In Node, every refusal (`id_not_encodable`, `roster_id_collision` within the file and against the
year, `row_no_name`, `row_no_class`, `class_exists`) runs against the real `createStore` on an in-memory
backend. In each case the document, the stored record, `rev`, the write count and `hasUnsaved()` are
unchanged. Further tests cover a padded id (refused for its space, never trimmed), a refusal blocking the
good rows as well, and a re-plan at import time catching an id that became taken after the file was read.
I ticked this line in TESTING.md.

**With nothing imported, the app says so on every screen and offers the import.**
Done. A fresh profile opened on *All classes*, with *No classes yet.* in the strip. All four panels (Print,
File a scan, Assignments, Roster) had their `[data-no-roster]` state showing. Each has its own sentence,
which ends *"Portfolios has no sample class."*, and an *Import a class list…* button. Assignments and File a
scan are the two screens you can reach with no class, and both showed it on screen (screenshots checked).
The button opened the import. There is no sample class anywhere in `app/`. I ticked this line in
TESTING.md. One caveat: Print and Roster cannot be reached without a class (nav.js's design), so for those
two I checked their state in the DOM, not on screen.

**A folder link in the CSV is stored as its folder id; a malformed one is named, not stored.**
Done. Importing `roster-block-c-no-ids.csv` in Chrome stored `fakeFolderIdForSampleRosterJA01` from a link
ending `?usp=sharing`, `…MB02` from a `/drive/u/0/folders/` link and `…JR05` from a bare id. Row 4's link to a
*file* was named in a gold note before the import (*"Row 4: “https://drive.google.com/file/d/…/view” is not
a Drive folder link or folder id, so no folder is stored for Chen, Alex…"*). Chen was saved with no
`folderId` and shows *No folder yet*. `drive.google.com` appears nowhere in the saved document. Node holds
the same, plus `folderFrom()`'s accepted shapes and its refusals (a file, a Doc, `/open?id=`, another host,
ftp, words). I ticked this line in TESTING.md.

**Also checked.** With touch emulated (`(pointer: coarse)` true), every one of these measured 44 px tall:
class tabs (*Sample Block A*, *Block C*…), switcher segments, *Import a CSV…*, *Import a class list…*, the
dialog's ✕ (44×44), *Cancel*, *Choose another file*, the import button, the file input, each column menu
and the class name field. The menus and the field were 16 px. This is emulation, not the iPad.
`location.href` stayed `http://localhost:5178/` the whole time. Apart from Chrome's existing
`apple-mobile-web-app-capable` deprecation warning, the console held no errors and no CSP refusals. After a
restore, the Roster screen lists the sample backup's 4 students: `folderName` is shown, with the id in its
title.

**Not done: ticking the phase file.** My edit to tick the six boxes in
`plans/work-orders/phase-1-shell-store-roster.md` was refused by the permission check, so the phase file is
unticked. The boxes are ticked in TESTING.md § WO-1.9 only. Whether to tick the phase file is yours.

**Open, and needing a person (👤):** TESTING.md § WO-1.9 steps 5–8. Step 5 is a real spreadsheet export on
the laptop. Steps 6–8 are the iPad sitting: the Files picker, the 44 px taps (this includes WO-1.3 step 2's
deferred class tab check), and a force-quit survival run (this includes WO-1.6 step 7's deferred check). The
iPad steps use the empty 2027-2028 year WO-1.6 left, so the fictional class never lands in the real
2026-2027.

## 2. Files changed

New:
- `app/shell/csv.js` — the quote-aware parser, lifted from Planbook's `parseCsv`.
- `app/shell/roster-csv.js` — pure: `readCsvFile`, `matchHeaders`, `checkMapping`, `splitFullName`,
  `folderFrom`, `planImport`, `buildImport`, `importRoster`.
- `app/shell/roster.js` — DOM: the Roster screen, the import dialog, and `paintNoRoster`.
- `tools/tests/csv.test.mjs`, `tools/tests/roster-csv.test.mjs`.
- `data/samples/roster-*.csv` — 8 fictional fixtures.

Changed:
- `app/shell/ids.js` — `newId(prefix, taken)`, Planbook's `c_` + 10 base-36, drawn with `crypto.getRandomValues`.
- `tools/tests/ids.test.mjs` — 2 checks for `newId`.
- `app/index.html`:
  - every panel has a `[data-no-roster]` empty state, and its placeholder is marked `[data-with-roster]`;
  - the Roster panel now has a title span, an import button, stats, a status line and `#rosterBody`;
  - the new `#rosterImportModal`.
- `app/shell/shell.js`:
  - imports roster.js and routes the new hooks (`data-roster-import`, `-again`, `-commit`, `-file`, `-map`,
    `-class-name`, and Enter in the class field);
  - `paint()` now draws the no-roster state and the Roster screen;
  - adds `afterImport()`, which opens the first new class's Roster screen and re-asks the backup nag;
  - adds a `yearOpened` flag;
  - the header comment is updated.
- `app/shell/shell.css`:
  - `.field*`, `.pf-table*`, `.card`, `.stat*`, `.badge-ok/-warn/-bad/-neutral`, `.roster-status`,
    `.modal-wide`, `.file-pick*` and `.import-*`;
  - `.roster-file` shares `.backup-file`'s rules;
  - coarse block: `.field-input`/`.field-select` at 44 px and 16 px, `.roster-file` at 44 px;
  - `.roster-file` and `.field-select` are in the touch-action group;
  - the 640 block sets `.modal-wide` to 95vw.
- `app/sw.js` — three files added to SHELL, and CACHE bumped v5 → v6 with its reason.
- `app/shell/nav.js` — a stale comment about WO-1.9 updated.
- `data/samples/README.md` — the CSV fixtures table.
- `.gitattributes` — `data/samples/*.csv -text`. Without it, `eol=lf` would rewrite the BOM+CRLF fixture to LF
  in the repo, and the CRLF test would then run on LF.
- `TESTING.md` — `### WO-1.9` after WO-1.8.

Not touched: ROADMAP, the dashboard, Status, CHANGELOG.md, `addresses.test.mjs` and `headers.test.mjs`. No
new address sink was added: `new URL()` is only used to parse a folder cell. Both tests pass unchanged.

## 3. Decisions the work order did not settle

1. **"Classes as tabs" means the header's class tabs.** The Roster screen is a screen *of* a class (nav.js;
   Planbook's model), so it shows the open tab's class. There is no second tab row.
2. **A file can only make new classes.** A class name already in the year (compared trimmed and
   case-insensitive) is refused as `class_exists`, with nothing saved. Adding to an existing class is
   WO-1.11's reconcile. A sixth refusal seemed better than half-doing that work. `row_no_class` (an empty
   class cell when the class comes from a column) is a fifth, for the same reason.
3. **Empty id cells:**
   - With an id column present, an empty cell, or one holding only spaces, gets a code. It is counted and
     shown (*"Ids from the “ID” column, and 1 new code"*).
   - An id with spaces around it (`" K7M3QX"`) is refused for the space, never trimmed (WO-1.8's Trap).
4. **A malformed folder is a note, not a refusal.** The row imports with no folder. I read "named, not
   stored" as not blocking. What counts as a Drive folder:
   - accepted: a `drive.google.com` link whose path ends `/folders/<id>`, or a bare id of 19+ characters from
     `[A-Za-z0-9_-]`;
   - refused: `/open?id=`, because it can point to a file as easily as a folder.
5. **Header matching:**
   - It follows rubricPrint's rule order: folder, id, full name, last, first, class.
   - Each column gets at most one field, and each field at most one column.
   - If a file has both a full-name column and first+last columns, first+last is proposed and the full name
     set to *Not imported*.
   - A full name with no comma is split *First Last* at the last space. The preview shows every row as
     *Last, First*, so the split is visible.
6. **Mapping problems block the button. A missing class name doesn't block it but fails on press** (FORM-08/09:
   marked invalid, focused, announced). Refusals disable the button.
7. **Refusal codes are in the data and the tests, not on screen.** The teacher sees sentences. Each one says
   what happened and what to do (VOICE-03).
8. **After an import, the first new class opens on its Roster screen.** A status line (*"✓ Imported 5
   students from … into Block C, with 5 new codes."*) shows only on classes that import made.
9. **The no-roster state waits for the store's first open year,** so a teacher with classes never sees "no
   class list yet" flash at launch.
10. **Class ids** come from a new `newId('c')` in `app/shell/ids.js`. That is the `newId(prefix)`
    core-contract.md § 2 says the shell provides.
11. **Large files:** `MAX_FILE_BYTES` is 2 MB, Planbook's number. A JSON file chosen here is refused with a
    pointer to Settings.

## 4. Declined temptations, and conventions set

Declined:
- A drag-and-drop target for the CSV (the file input works on both devices).
- Flagging two rows with the same name.
- Per-row include toggles (Planbook's).
- Editing an id (WO-1.10).
- A *Set up folders…* button, or folder cells as clickable Drive links (Phase 2; a link would also put a
  folder id in a navigated address).
- Reconciling into an existing class (WO-1.11).
- Showing an *on paper* badge (no prints exist yet).

Conventions set (the first of their kind in `app/`):
- The style book's form field (`.field`, `.field-label .req`, `.field-input`, `.field-select`, `.field-hint`,
  `.field.invalid`).
- The table, under the mockup's `pf-` names (`.pf-table-wrap`, `.pf-table`, `.pf-num`, `.pf-dim`, `.pf-mono`,
  `.pf-name`), so the mockup and the app read side by side.
- `[data-no-roster]` / `[data-with-roster]` for "this screen without a class list".
- A pure `*-csv.js` / `*-file.js` module beside its DOM module, as backup.js and backup-file.js already do.
- The `pf-` prefix inside `app/` is kept only where the mockup names the component.

## 5. Draft CHANGELOG.md entry (under `## [Unreleased]`)

```
### Added
- **CSV import and the Roster screen (WO-1.9).** A class list is imported from a CSV file: every column is
  shown beside what it was read as (name, first, last, class, id, folder, or not imported) and can be
  changed before anything is saved; a class column makes one class per value, or the file is one class
  the teacher names. Ids come from the file's id column, checked against qr-spec.md § 1, or are random
  6-character codes, counted on screen and made only when the teacher presses import; `idFrom` is recorded
  on every student. An id that cannot go in a code, ids that clash in the file or with the year
  (`roster_id_collision`), a row with no name or no class, and a class already in the year are each refused
  by row and id, and nothing is saved. A Drive folder link is stored as its folder id; anything else in the
  folder column is named and not stored. The Roster screen lists the open class's students in a table:
  name, id, how the id was set, and the folder or "no folder yet". With no class in the year, every screen
  says so and offers the import; there is no sample class. `app/shell/csv.js`, `roster-csv.js`,
  `roster.js`; `newId()` in `app/shell/ids.js`; tests in `tools/tests/csv.test.mjs` and
  `roster-csv.test.mjs`; fictional fixtures in `data/samples/`. Service worker cache v6.
```

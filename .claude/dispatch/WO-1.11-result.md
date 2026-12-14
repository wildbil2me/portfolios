# WO-1.11 result — Re-import reconciles on ids

Built 2026-12-14 by the implementer. Nothing committed or pushed. The Acceptance boxes in the phase file and in
TESTING.md are left `[ ]`: I tried to tick the five in the phase file and the permission check refused the
edit, so I did not tick them anywhere else either. The evidence for each is below and in TESTING.md § WO-1.11.

Final runs, read after they exited:
- `node tools/test.mjs` printed `all passed` (the seam check, ARCH-10, and every test file, including the two
  new ones).
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed
  `PASS — 0 violations across 1 app`. The one warning is the existing `mockups/interface.html:96 [SHAPE-01]`.

## 1. Each Acceptance line

**1. Fixture pair (before and after): an added student, a removed student and a renamed student are each
shown before saving, and handled as above after.**
- Fixtures: `data/samples/roster-reimport-before.csv` makes *Sample Block R* with `RB2026A`–`RB2026D`.
  `roster-reimport-after.csv` writes the class as `sample block r`, adds `RB2026E` (Wren Castellano),
  renames `RB2026C` from Lindqvist to Lindqvist-Hale, and leaves out `RB2026B` (Felix Marchetti, who has a
  folder).
- Node: `tools/tests/roster-reconcile.test.mjs`, the two "fixture pair" checks.
  - **Before saving:** the plan finds the year's class by id, with the year's spelling. It marks the rows
    `same` / `same`+rename / `same` / `new`, lists `RB2026B` as removed, and counts
    `{added:1, joined:0, renamed:1, folders:0, removed:1, unchanged:2}`. Planning writes nothing.
  - **After saving:** one save (`rev` + 1). There is no second class. The roster is
    `[RB2026A, RB2026C, RB2026D, RB2026E]`. `RB2026E` is added with `idFrom: "csv"` and its folder.
    `RB2026C` is renamed in place. The stored record equals memory.
- Headless Chrome 158 over the DevTools protocol, at http://localhost:5178, with the real file input:
  - **Before saving**, the screenshot showed the class line *This file updates Sample Block R (4 rows)…*
    and the card *Sample Block R, already in 2026-2027 · Matched on each student’s id: 2 unchanged, 1 new,
    1 name change, 1 taken off the roster. No id changes.*
  - The card's lists read *＋ New to the year (1): Castellano, Wren · RB2026E* and *✎ Name changes (1):
    Lindqvist, Rosa → Lindqvist-Hale, Rosa · RB2026C*.
  - The gold box read *⚠ Not in this file, so taken off the Sample Block R roster (1): Marchetti, Felix ·
    RB2026B*.
  - Every preview row had a *Change* badge, and the button read *Update Sample Block R*.
  - **After saving**, the status read *✓ Updated Sample Block R from “roster-reimport-after.csv”: …*, and
    the Roster screen listed Okonkwo, Lindqvist-Hale, Achebe and Castellano.

**2. A removed student stays in `students` with their id and folder, off the class roster.**
- Node: after the after-file import, `student(doc,'RB2026B')` is deep-equal to its record before the
  import: `{id:'RB2026B', idFrom:'csv', first:'Felix', last:'Marchetti',
  folderId:'fakeFolderIdForReimportFM02'}`.
- No class roster includes `RB2026B`, and the student count rose by exactly 1 (the student added).
- In the code, `applyReconcile()` only filters the roster and never touches `doc.students` for a removed id
  (`app/shell/roster-reconcile.js`).

**3. No existing student's id changes on any re-import.**
- Node, the check "no existing student's id changes…":
  - A year has five random codes in Block C. One of them is first edited by hand to `HAND01` through
    WO-1.10's `editStudentId()`.
  - It is then re-imported from a file with the ids in another order, one first name corrected, the class
    written `block c` / `BLOCK C`, and a newcomer `SCH-0099`.
  - Every student from before has the same `id` and `idFrom` after. `HAND01` is still `manual`, the codes
    are still `random`, and the newcomer is `csv`.
  - The same file a second time returns `unchanged: true` and draws no random number.
- The fixture-pair check also asserts that every pre-existing id and `idFrom` survives.
- In the code, `applyReconcile()` never assigns `s.id` or `s.idFrom` on a matched student.

**4. A no-id-column re-import over a class with generated ids does not mint a second set.**
- Node, the check "a no-id-column re-import…": `roster-block-c-no-ids.csv` is imported, then imported again.
  - Planning reports `codesToMake: 0` and `ready: false`.
  - The import calls `crypto.getRandomValues` **0** times (counted by wrapping it).
  - It is refused as `reimport_no_id_column` for rows `[2,3,4,5,6]`.
  - The document, `rev`, the stored record and the write count are unchanged, and the Block C roster is the
    same five codes.
- The same holds for `roster-name-only.csv` with the class typed as ` BLOCK c `.
- A row with an empty id cell over a class with students is refused as `reimport_row_no_id`, even when its
  name is exactly a student's ("Sample, Ivy").
- Chrome: the second Block C import showed *No id column, so Block C cannot be matched*, then the refusal
  *“Block C” is already a class in 2026-2027, with 5 students, and this file has no id column…*. The button
  was disabled. The reconcile card was hidden, checked as `#rosterReconcileWrap` having the class `hidden`.

**5. A file with `Period 1` and `period 1` makes one class, and a re-import naming either finds it.**
- Fixture: `data/samples/roster-class-name-case.csv`.
- Node: the plan's classes are `[['Period 1', 3, false]]`, and after the import there is exactly one class
  whose name folds to `period 1`, with roster `[CN2026A, CN2026B, CN2026C]`.
  - A file naming `period 1` in its class column plans as `existing: true` with the same `classId`.
  - A file with no class column and the class typed as `Period 1` imports into it, with no new class.
- Chrome: importing the fixture said *This file makes 1 class: Period 1 (3 students)*. Re-importing with
  `PERIOD 1` typed, and with a file naming `period 1`, each updated *Period 1*. After those, the class strip
  read *All classes / Block C / Period 1 / Block N*.
- `tools/tests/class-name.test.mjs` fails if any file in `app/` compares a class name outside
  `app/shell/class-name.js`. It looks for a `.name` that is folded, a `c.name ===` comparison, or a
  `classKey` helper.

**Not checked:** the 👤 iPad step (TESTING.md § WO-1.11 step 6). It needs the owner on the device after a
deploy.

## 2. Files changed

- `app/shell/class-name.js` *(new)*: the one class-name rule, `classNameKey()`, `sameClassName()` and
  `classesNamed()`.
- `app/shell/roster-reconcile.js` *(new)*: `planReconcile(doc, classId, rows)` and
  `applyReconcile(doc, plan, { idFrom, codes })`, lifted from rubricPrint's `year.js`. It knows nothing of
  CSV, so WO-1.12 can call it with `idFrom: 'planbook'`.
- `app/shell/roster-csv.js`:
  - `classKey` is removed. Rows are grouped by `classNameKey`, and the year's classes are found with
    `classesNamed`.
  - The `class_exists` refusal is replaced by the reconcile.
  - New refusals: `reimport_no_id_column`, `reimport_row_no_id`, `class_name_twice` and `class_archived`.
  - The year-id clash check applies only to rows for new classes.
  - `plan.classes` entries gain `existing`, `classId` and `reconcile`. Rows gain `status`, `rename`,
    `folderChange` and `joinsFrom`.
  - New `plan.changes` field.
  - `buildImport` returns `updates` and draws codes only for new classes, or for an existing class with an
    empty roster.
  - `importRoster` applies every reconcile and every new class in one `store.update()`. A file with nothing
    to change writes nothing (`unchanged: true`).
- `app/shell/roster.js`:
  - The class summary says what is made and what is updated, and the ids card covers re-imports.
  - New `renderReconcile()` draws a card per existing class, with the students taken off in the caution box.
  - A *Change* badge column on the preview (`rowChange()`).
  - The button names what it will do, or reads *Nothing to change*, disabled.
  - `importMessage()` for the status line.
  - `commitImport` refuses to save if the plan it makes again differs from the one shown (`changeKey()`).
  - The header comment is updated.
- `app/index.html`:
  - A sentence in the choose view about updating a class.
  - The `#rosterReconcileWrap` / `#rosterReconcile` section.
  - The *Change* column header.
  - The comment is updated.
- `app/shell/shell.css`:
  - `.reconcile-card + .reconcile-card`, `.reconcile-group` and `.modal-body .reconcile-note`.
  - The note's 13px in the coarse block.
  - The header comment is updated.
- `app/sw.js`: the two new files are added to `SHELL`, and `CACHE` goes to `portfolios-shell-v8`, with its
  comment.
- `tools/tests/class-name.test.mjs` *(new)* and `tools/tests/roster-reconcile.test.mjs` *(new, 12 checks)*.
- `tools/tests/roster-csv.test.mjs`:
  - Two `plan.classes` expectations gain `existing: false`.
  - The `class_exists` assertion becomes `reimport_no_id_column`, with a comment, and the header comment is
    updated.
- `data/samples/roster-reimport-before.csv`, `roster-reimport-after.csv` and `roster-class-name-case.csv`
  *(new, fictional, LF)*. They are listed in `data/samples/README.md` under a new § WO-1.11.
- `plans/work-orders/phase-1-shell-store-roster.md`: one dated paragraph inside WO-1.11 recording the
  name-matching decision. No other line was changed, and no ticks.
- `TESTING.md`: `### WO-1.11 — Re-import reconciles on ids`, after WO-1.10. It holds the five lines
  verbatim (unticked), the evidence, five desk steps and one 👤 iPad step.

## 3. Decisions the work order did not settle

- **Name matching: refused, not offered row by row.**
  - This is recorded in the phase file as the dated paragraph.
  - Lifted from rubricPrint's `reconcile()`, which refuses a blank-id file outright.
  - The reasoning: two students can share a name, and a long row-by-row confirmation gets clicked through.
    That makes it a silent match by another route.
  - A row with a blank id cell is refused too, even when the file has an id column.
  - The exception is an existing class with **no** students, where a blank id gets a code. WO-1.13's import
    into an empty class needs exactly that.
- **Where the class-name rule lives: `app/shell/class-name.js`, not core.**
  - The module never compares class names, because Planbook owns its classes and the core is handed a
    class by id (core-contract.md § 5).
  - It is its own small file so WO-1.13 can import it without pulling in the CSV code.
  - Callers today: `roster-csv.js` (grouping a file's rows; finding the year's class) and `buildImport`
    (keying classes).
  - A grep of `app/` found no other place that compares class names. `nav.js`, `shell.js` and `prefs.js`
    work by class id. The new test fails if one appears.
  - The rule is trim plus `toLowerCase()`, and nothing else: inner spaces and punctuation still count. That
    is the WO-1.9 `classKey` rule, moved, not widened.
- **A file naming some existing and some new classes** is handled per class in one save: each existing class
  is reconciled and each new class is made. A row for a new class whose id is already a student's in the
  year is still WO-1.9's `roster_id_collision`. A row for an existing class with such an id is that student
  joining the class (status `joins`), per "same id is the same student".
- **Removed students cannot be kept one by one.** rubricPrint ticks each drop; I did not lift that. The style
  book has no checkbox specimen, and the work order says missing ids are taken off. The gold box names every
  one, and tells the teacher to put a student back in the spreadsheet to keep them. The teacher saves all of
  it or cancels.
- **Name changes and folders.**
  - A name change is shown, then applied.
  - A folder in the file that differs from the student's, or is new, is shown and applied, and the stale
    `folderName` is dropped.
  - A blank folder cell never clears a folder.
- **Existing classes keep their names.** An existing class is never renamed by a file: it keeps the year's
  spelling.
- **Roster order:** kept students stay in their order, then joining and new students follow in file order.
- **Two more refusals I added:**
  - `class_name_twice`: a name matching two year classes. Only a year made under WO-1.9's bug can hold such
    a pair.
  - `class_archived`: no screen shows an archived class's students, so a reconcile into one could not be
    checked.
- **Stale plan guard.** `commitImport` re-plans, and does not save if the changes differ from what the dialog
  showed. Without it, a student could be taken off without being listed.

## 4. Temptations declined, conventions set, things found

- **Declined:**
  - A note flagging a new id whose name equals a removed student's, to catch a teacher switching from codes
    to school ids. It would be useful, but it is a name comparison, and it is not in the Deliverables.
  - Per-student keep/drop toggles (above).
  - Fixing the WO-1.10 bug below.
  - Anything of WO-1.12 or WO-1.13.
- **Conventions set:**
  - A pure, CSV-agnostic reconcile module with plan and apply, where apply validates everything before it
    mutates. That matters because `store.update()` saves a half-done mutation if it throws.
  - The *Change* badge vocabulary: *＋ New*, *＋ Joins*, *✎ Name change*, *✎ Folder*, *✓ Already here*,
    *✕ No id*.
  - A "no second copy" source test for a rule that must exist once.
- **Found, not fixed (outside this work order):**
  1. **The id `rosterIdTitle` is used twice in `app/index.html`.** One is the import dialog's ids-card title
     div (line 385 now); the other is the WO-1.10 id dialog's `<h2>` (line 425).
     - `getElementById` returns the import card's div, which comes first.
     - So `openIdEdit()` sets *Edit id* / *This id is on paper* on the hidden import card, not on the id
       dialog's heading, and the id dialog's `aria-labelledby` points at the wrong element.
     - Worth its own fix: rename one of them.
  2. **A save may be lost on an immediate reload.** In one headless run, navigating away straight after an
     import, within the store's 800 ms debounce, lost that import on reload. With a 2 s wait it persisted.
     This is the `pagehide` flush in WO-1.6's store, under scripted navigation. I did not chase it.
  3. **An `id_not_encodable` message can mislead on a re-import.** It says "or leave the cell empty for a new
     code", but on a re-import into a class with students an empty cell is refused. The wording is WO-1.9's.
- **WO-1.10's prints note:** the reconcile never deletes a student, so it cannot create a print id with no
  student. It does not make that gap matter more.

## 5. Draft CHANGELOG.md entry (under `## [Unreleased]`)

```
### Added
- Re-importing a class list into a class that already exists now updates it, matched on student ids
  (WO-1.11). Before anything is saved, the import dialog lists every student added, joining, renamed or
  given a folder, and every student the file leaves out. Those students are taken off the class roster and
  kept in the year with their id and folder, so a sheet already printed for them still files. No existing
  student's id or how it was set ever changes. A file that changes nothing says "Nothing to change".
- One rule for class names: `Period 1` and `period 1` are the same class everywhere
  (`app/shell/class-name.js`). A file with both makes one class, and a later import naming either finds it.

### Changed
- A file with no id column, or a row with no id, is refused for a class that already has students, naming
  the class and rows, and no code is made. Portfolios never matches on names and never makes a second set
  of codes for the same children (rubricPrint §21). This replaces WO-1.9's `class_exists` refusal.
- Service worker cache `portfolios-shell-v8`.
```

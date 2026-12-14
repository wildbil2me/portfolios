# Result — WO-1.12, Import from a Planbook year backup

Implementer, 2026-12-14. Nothing committed or pushed. `ROADMAP.md`, the dashboard, the work order's Status
and `CHANGELOG.md` are untouched. `plans/work-orders/phase-1-shell-store-roster.md` was already modified
when I started (the orchestrator's). I did not touch it.

## 1. Acceptance, line by line

All four are ticked in `TESTING.md` § WO-1.12, with the evidence below. None is a 👤 line. The iPad step
(5) is a 👤 step and is left for the owner.

**1. The fictional sample imports, and its classes and students appear with their `s_…` ids.** Met.
- `node tools/tests/roster-planbook.test.mjs` runs the check *ACCEPTANCE: the fictional sample imports…*
  against the real store on an in-memory backend, over `data/samples/planbook-sample-backup.json`. The 3
  classes that are not archived are made, each deep-equal to `{ id: <Planbook c_ id>, name, archived:
  false, roster: <Planbook roster, in order> }`. The 54 students are each deep-equal to `{ id, idFrom:
  'planbook', first, last }`, with ids matching `/^s_[a-z0-9]{10}$/`. The archived class is not made, and
  the 6 students who are only on it are not brought in. The classes and students already in the year are
  unchanged. Result: `ok`.
- Headless Chrome 158 over CDP, at localhost:5178 with a fresh profile, choosing the file through the real
  `#rosterFile` input. The dialog offered 3 classes, all toggled on, and said "1 archived class is in the
  backup and not offered". The preview had 54 rows and the button read "Import 3 classes (54 students)".
  After pressing it the tabs read "All classes, Period 1 — English 10, Period 3 — English 10, Period 6 —
  English 9". The Roster screen showed 24 rows, the first being `Achebe, Chinua | s_zp93op6hib | From
  Planbook`, and the save chip showed "✓ Saved".

**2. The year document contains none of the sensitive fields, checked by a test that searches the saved
JSON.** Met.
- The rubricPrint sample has `guardians`, `email` and `phone` with empty values, and has no `supports`,
  `medical` or `notes` at all. So the repo copy gives five students fictional values in Planbook's shapes
  (from its `docs/data-model.md`): `supports` (IEP or 504, accommodations, `medical`), `guardians`,
  `counselor`, `notes`, `@example.invalid` emails and `555-01xx` phones.
- The test *ACCEPTANCE: after import, the saved year holds none…* first asserts that the fixture does hold
  each key and the marker values. It then searches two texts: `JSON.stringify` of the record the store
  wrote (`backend.records`), and `backupText(doc)`. It looks for `"supports":`, `"guardians":`,
  `"medical":`, `"email":`, `"phone":` and `"notes":`, plus `phone2`, `counselor`, `caseManager`,
  `accommodations`, `nickname`, `gradYear`, `scores`, `attendance`, `letterScale`, `terms`, `categories`
  and `teacher`, and for the marker values (`SAMPLE MEDICAL`, `SAMPLE GUARDIAN`, `example.invalid`,
  `555-01`, `IEP`, `504`, `Sample Teacher`…). Then every class and student record is checked for keys
  outside this app's own. Result: `ok`.
- Mutation check: I made `readPlanbookBackup` and `applyReconcile` spread the record. Four checks then
  failed, including this one with "the stored record holds "supports"". I restored both files from copies,
  and `git diff app/shell/roster-reconcile.js` is empty.
- Chrome: the IndexedDB record read back from the page held 54 students, all `idFrom: "planbook"`, with
  student keys only `id, idFrom, first, last`. None of the six keys and none of the marker values were in
  its JSON.

**3. A roster id with no student is refused with the id named, and nothing is saved.** Met.
- `data/samples/planbook-dangling-roster-backup.json` has two classes, and D2 lists `s_samplegone`. Test
  *ACCEPTANCE: a roster id with no student…*:
  - It gives exactly one refusal: `roster_id_missing`, `classId: c_samplepbd2`, `id: s_samplegone`, with
    the message "“Sample Period D2” lists 1 student id with no student in this backup: “s_samplegone”. …".
  - With both classes chosen, `assertUnchanged` holds: the open document, the stored record and the put
    count are all unchanged. The good class D1 is not made either: the import is all or nothing
    (rubricPrint §27).
  - With D2 left out, D1 imports.
- Chrome:
  - D2's row read "✕ Cannot import", the red box named `s_samplegone`, and the button was disabled.
  - Clicking the button left the stored `rev` at 2 (read before and after).
  - Toggling D2 off cleared the refusal, and the button read "Import Sample Period D1 (2 students)".

**4. Re-importing the same backup reconciles (WO-1.11) and changes nothing.** Met.
- Test *ACCEPTANCE: re-importing the same backup…*: every offered class is `existing`, every reconcile
  entry is `same` with no rename, and `plan.changes === 0`. `importPlanbook` returns `{ ok: true,
  unchanged: true }`, and `assertUnchanged` holds (document, stored record, write count).
- Chrome: every class read "✓ Already here … nothing to change", the reconcile cards read "This backup
  matches it exactly…", and the button read "Nothing to change" and was disabled.
- An extra test: a changed backup reconciles on ids. A rename is shown and applied, a dropped student is
  taken off the roster and kept in `students`, a new student gets `idFrom: planbook`, and no existing
  `idFrom` changes.

**Suite and conformance.** Both were read after they exited:
- `node tools/test.mjs` printed `all passed` (18 test files, including the new
  `roster-planbook.test.mjs`).
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed `PASS — 0
  violations across 1 app`, with the existing warning `mockups/interface.html:96 [SHAPE-01]`.
- With touch emulated (`matchMedia('(pointer: coarse)')` true), the Import toggle, the import button and
  "Choose another file" each measured 44px tall.
- The Chrome console held only the existing `apple-mobile-web-app-capable` deprecation warning.

I stopped the server and the Chrome that I started, by their PIDs.

## 2. Files changed

- `app/shell/roster-planbook.js` (new) holds the rules and the one write:
  - `looksLikeJson`.
  - `readPlanbookBackup`, the only function that touches a Planbook record. It copies field by field: a
    class's id, name, `archived` and `roster`; a student's id, first and last.
  - `readPlanbookText`, which recognises ours first via `isPortfoliosDocument`, then Planbook's via
    `looksLikePlanbookBackup`. Both come from `backup-file.js`, so there is one rule.
  - `offeredClasses`, `planPlanbookImport` and `importPlanbook`.
- `app/shell/roster.js`:
  - A third view in the import dialog. JSON is routed to it before the CSV reader, and the JSON size limit
    is the backup's 64 MB rather than 2 MB.
  - Class rows with toggles, the refusals box, the reconcile cards reused, the preview table, and the
    button that says what it does.
  - `togglePlanbookClass` and `commitPlanbook`, which plans again and compares to what was shown, as the
    CSV commit does.
  - `renderReconcile` takes a `cards` option so it can serve the backup. Its CSV wording is unchanged.
  - `changeMapping` and `changeClassName` now ignore a pending Planbook file.
- `app/shell/shell.js`: routes `data-roster-pb-class`, and documents the hook.
- `app/index.html`:
  - Adds the `#rosterImportPlanbook` view. Its ids are unique, and `html-ids.test.mjs` passes.
  - The file input accepts `.json,application/json`, and the choose view mentions a Planbook backup.
  - The Roster screen's button now reads "Import a class list…" (it was "Import a CSV…"), and the
    empty-state sentences mention a Planbook backup.
- `app/shell/shell.css`:
  - The style book's `.toggle-btn` (TOGGLE-01), lifted value for value, with a disabled state like
    `.class-action-btn`'s.
  - `.pick-list` and `.pick-note`.
  - The toggle added to the TOUCH-03 grouped selector and to the coarse block at 44px.
  - In the 640px block, a class row wraps so the name gets the full width.
- `app/shell/backup-file.js`: the restore's Planbook refusal no longer says "not built yet". It now says
  "…use Import a class list on the Roster screen and choose this file there: it reads only their names and
  ids." The header notes that the import shares the detection.
- `app/sw.js`: `roster-planbook.js` is on SHELL, and the cache is bumped from v9 to v10 with its note.
- `tools/tests/roster-planbook.test.mjs` (new): 14 checks.
- `data/samples/planbook-sample-backup.json` (new): rubricPrint's fictional sample. Its `teacher` block,
  which held the owner's name and school, now reads "Sample Teacher" and "Sample School", and five
  students carry fictional sensitive data.
- `data/samples/planbook-dangling-roster-backup.json` (new).
- `data/samples/README.md`: a WO-1.12 section.
- `TESTING.md`: `### WO-1.12 — Import from a Planbook year backup`, after WO-1.14.

## 3. Decisions the work order did not settle

- **Where the route lives.** I used the same "Import a class list…" dialog and the same file input, with
  the file's type decided by its shape, rather than adding a second button. That makes it "the second route
  into the same screen" with one file picker, and the choose view says so.
- **Class identity.** Planbook's class id is kept as ours, which is what rubricPrint §27 does. Choosing the
  same backup again finds the class by its id and reconciles it.
  - A class of the same name (by `class-name.js`'s rule) that was not made from this backup is refused as
    `class_name_taken`. It is not merged, and no second class with that name is made, so it cannot become
    a twin of `class_name_twice`.
  - Two chosen backup classes with one name are refused as `class_name_twice`.
  - A class from the backup that is archived here is refused as `class_archived`, as the CSV path does.
  - A class matched by id keeps its name here. The row's sub-line names the difference, and nothing is
    renamed, because renaming is out of scope.
- **One reconcile path for new and existing classes.** A new class is pushed as an empty class, and then
  `planReconcile` and `applyReconcile` fill it with `idFrom: 'planbook'`. The plan is made against a copy
  of the year's classes and students, applying the chosen classes in turn. Inside `store.update()` it does
  the same against the live document. This means a student in two chosen classes is added once and joins
  the second; a test covers that. A student id already in the year from another source is "the same id,
  the same student" (it shows as joins, with any rename shown), as WO-1.11 decided.
- **Refusals block the whole import (all or nothing).** The teacher leaves out a refused class with its
  toggle. Every class offered starts chosen, because the whole timetable is the September case in
  rubricPrint §27.
- **The other refusals.** These are by name, with nothing saved: an id that fails qr-spec § 1
  (`id_not_encodable`, using the CSV import's `whyNotAnId` wording); a roster entry that is not a string;
  an id listed twice in one roster; a student with no name; a class with no name; a backup with no class
  that is not archived. A class with no id is shown with "✕ No id" and its toggle is disabled.
- **An empty class in the backup** is allowed. It becomes an empty class, and DESIGN.md allows empty
  classes.
- **Year mismatch.** If the backup's year differs from the open year, the lead says so with ⚠. This is not
  a refusal.

## 4. Declined temptations, and conventions set

**Declined:**
- Class renaming, add-a-class and add-a-student (WO-1.13).
- Any change to store timing.
- Reading `nickname`, so a preferred name could print. It is not named in the Deliverables.
- Offering archived classes behind a switch.
- A "print without saving" path like rubricPrint's drop-in.
- Fixing the overflow found below.

**Found outside this work order:** at 375px the page is wider than the viewport before any dialog is open
(`scrollWidth` 675). The class tab strip `#classTabs` and the Roster `pf-table` extend past the right edge.
As a result, a modal's panel sits off-centre in a mobile-emulated screenshot. This was already there; the
long Planbook class names make it more visible.

**Conventions set:**
- **Multi-select is a list of `.row`s, each with a `.toggle-btn`** (aria-pressed) in `.row-actions`, and a
  chosen row is `.selected` (LIST-01..03, TOGGLE-01/02). The style book has no checkbox, so I used its
  toggle rather than inventing one. This is the first `.toggle-btn` in the app.
- **One function reads a foreign record** (`readPlanbookBackup`), field by field, and the parsed file is
  dropped after it. Later Planbook-facing code should keep to that single choke point.

## 5. Draft `CHANGELOG.md` entry (under `## [Unreleased]`)

```
### Added
- WO-1.12: Import from a Planbook year backup, the second way in to the Roster screen. Choose the backup in
  *Import a class list…*; its classes that are not archived are listed, each with an Import toggle, and the
  chosen ones are made (or, chosen again, reconciled on ids through WO-1.11's path). Students keep
  Planbook's `s_…` ids, marked *From Planbook*; classes keep Planbook's class ids. Only class and student
  ids and names are read: accommodations, medical notes, guardians, contact details and grades never enter
  the store, and a test searches the saved year for them. A roster id with no student, an id that breaks
  qr-spec § 1, or a class whose name the year already has is refused by name, and nothing is saved.
  (`app/shell/roster-planbook.js`, `tools/tests/roster-planbook.test.mjs`, two fictional fixtures in
  `data/samples/`; shell cache v10.)

### Changed
- The restore's refusal of a Planbook backup now points at the import instead of saying it is not built.
- The Roster screen's *Import a CSV…* reads *Import a class list…*; the file input takes `.json` too.
```

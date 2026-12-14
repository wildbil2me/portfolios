# Result: WO-1.13 — A + for a new class, filled by import or by hand

Implementer's report, 2026-12-14. Nothing committed or pushed. `ROADMAP.md`, `CHANGELOG.md` and the work
order's Status and boxes are untouched (`plans/work-orders/phase-1-shell-store-roster.md` shows as modified
in `git status`, but that change was there before I started, as the brief's starting state says).

Evidence comes from three places:
- `node tools/tests/roster-hand.test.mjs`, new, with 31 checks, all `ok`.
- `node tools/test.mjs`, which printed `all passed` across 19 test files.
- Headless Chrome 158.0.8127.108, driven over the DevTools protocol at http://localhost:5178. A
  `tools/serve.mjs` was already running on that port, serving this working tree with the CSP. The profile
  was fresh, the service worker was bypassed, and files were chosen through the real file input
  (`DOM.setFileInputFiles`). The driver scripts are in my scratchpad, not the repo.

## 1. Acceptance, line by line

**1. The + makes an empty class with the typed name; a name already in the year, in any letter case, is
refused by name and nothing is saved.**

Met.
- **How it works:** `app/shell/roster-hand.js` has `planNewClass()` and `createClass()`. They call
  class-name.js `classesNamed()` and nothing else. The new class is written as
  `{ id: newId('c'), name: trimmed, archived: false, roster: [] }` in one `store.update()`.
- **Tests:**
  - *the + makes an empty class…*: one save, and the students are unchanged.
  - *a name already in the year, in any letter case, is refused by name*: `Sample Block A`,
    `sample block a`, `SAMPLE BLOCK B` and ` sample block b ` each give `class_name_taken`. The message
    contains `already has a class called “Sample Block A”` (or B) and ends `Nothing has been saved.` The
    document, rev, stored record and write count are unchanged.
  - Archived names are refused too.
- **Mutation check:** with `classesNamed()` replaced by an exact-case filter, 3 checks FAILED. They passed
  again with the file restored.
- **Chrome:**
  - The strip read `All classes* | No classes yet. | Add a class`.
  - The dialog focused `classNewName`.
  - `Block C` gave the tabs `All classes | Block C* | +[Add a class]`, opened on Roster in the
    `data-class-empty` state.
  - `  block C ` gave `✕ 2026-2027 already has a class called “Block C”. …`, with the field `invalid` and
    `aria-invalid=true`. The doc stayed at rev 1, `["Block C:0"]`.

**2. A CSV imported into an empty class lands every row in that class, a class column in the file
notwithstanding, with the column check shown before anything is saved.**

Met.
- **How it works:** `roster-csv.js` `planImport()` now accepts `{ classId }` as its class argument.
  - The class column is treated as `skip`, and its header is reported in `classColumnIgnored`.
  - The rows' class is the fixed class, found by id. `matches = fixed ? [fixed] : classesNamed(...)`.
  - From there it is the existing path: the reconcile's `canMint`.
- **Tests:**
  - `roster-demo-three-periods.csv`, which has a Period column naming 3 classes, goes into an empty class.
    `plan.classColumnIgnored === 'Period'`, 26 rows are in the class, and `codesToMake` is 26.
  - Planning wrote nothing (`assertUnchanged`). The 26 codes were drawn only on import (`codes.calls === 26`).
  - No Period class was made.
- **Mutation check:** a year with `Period 1` and `period 1` side by side imports into the one it was opened
  from. With the class found by name instead, that check FAILED.
- **Chrome:**
  - The title was `Import “roster-demo-three-periods.csv” into Block C`.
  - The Period menu was `Not imported`, and the options were `skip,name,last,first,id,folder` (no `class`).
  - The summary read `Every row goes into Block C. Block C has no students yet, …`.
  - The Ids card read `No id column: 26 codes will be made`, and the button read `Make 26 codes and import
    26 students`.
  - Before commit the doc was `Block C:0`. After commit it was `Block C:26`, and the tabs were unchanged.

**3. A student added by hand with no id gets one random code on save; with an id, it is checked by WO-1.8's
rules and against the year, and a bad or clashing id is refused by name with nothing saved.**

Met.
- **How it works:** `roster-hand.js` `planAddStudent()` and `addStudent()`, using `checkStudentId`,
  `whyNotAnId`, `findCollisions` and `randomStudentCode`.
- **Tests:**
  - A blank id draws one code (`codes.calls === 1`), with `idFrom 'random'`, at the end of the roster, in
    one save.
  - `k7m3qx` is kept exactly, with `idFrom 'manual'` and no draw.
  - ` K7M3QX`, `2026|0042` and a 25-character id are refused `id_not_encodable`, naming the id.
  - `K7M3QX` is refused with `…already belongs to Sample, Ivy in 2026-2027`. A roster-only id is refused
    with `…already on the “Sample Block B” roster`.
  - All of these refusals were unchanged and made no draw.
- **Chrome:**
  - Saving with no names marked both name fields and focused `rosterAddFirst`.
  - ` K7M3QX` gave `✕ The id “ K7M3QX” has a space (U+0020) in it…`.
  - A classmate's id gave `✕ The id “4DYZYG” already belongs to Abara, Chidi…`.
  - The doc was unchanged at each refusal.
  - With a blank id, the student was added as `Lee, Ana | SA754Y | Random code`.

**4. Import and add mix in one class before its first print: a student added by hand to an imported class is
kept, and a later import into that class names the hand-added student in WO-1.11's proposal before saving.**

Met.
- **Test** (*a student added by hand to an imported class is kept…*):
  - `roster-reimport-before.csv` goes into an empty class, then `HAND01` is added and kept.
  - The same file, planned again, has `reconcile.removed` = `[['HAND01','Hana','Byhand']]`, and nothing is
    saved.
  - After confirming, she is off the roster and in `students` as written.
- **Chrome:**
  - `English 9 Honors` was made by the + and filled from `roster-demo-honors-with-ids.csv` (8 students).
  - Hana was added with `HAND01`.
  - Roster then *Import a class list…* with the same file showed `This file updates English 9 Honors…`. The
    card read `8 unchanged, 1 taken off the roster` and `⚠ Not in this file… Byhand, Hana · HAND01`.
  - The doc was unchanged before and after Escape.

**5. With a print record for a student of the class, *Add a student…* is not offered and the screen says
why.**

Met.
- **Test:** a print copy for `ANA001` is written through the store, on a job naming another class. After it,
  `printed: true` and `canAdd: false`, and an add is refused `class_printed`, writing nothing.
- **Chrome:** after a `store.update` push of a print copy for `HAND01`:
  - The Roster buttons went from `["Add a student…","Import a class list…"]` to `["Import a class list…"]`.
  - There were 0 visible `[data-roster-add]` on the page.
  - The note read `📋 Cover sheets have been printed for English 9 Honors, so students can no longer be
    added to it one at a time here…`.
  - Block C still offered Add.

**6. An empty class can be deleted after a confirmation; a class with a student cannot.**

Met.
- **Tests:** `deleteClass()` takes the empty class out in one save. It refuses `Sample Block B` with
  `“Sample Block B” has 2 students`, and an empty class a print names with `class_printed`. Both refusals
  were unchanged.
- **Chrome:**
  - `Spare`'s Roster screen showed only `Delete class…`.
  - The confirmation named Spare, Cancel had focus, and the button read `Delete Spare`. Cancel kept it.
  - Delete removed the tab, and focus went to the +.
  - `Delete class…` was visible 0 times on classes with students.
  - No visible delete control was offered.

**7. Node tests for the + name check, the add-student checks and the import into a fixed class;
`node tools/test.mjs` passes.**

Met.
- `tools/tests/roster-hand.test.mjs` printed 31 `ok` and `all passed`.
- `node tools/test.mjs` printed `all passed`. That was the last run, after every edit.

**Also checked:**
- Conformance: `PASS — 0 violations across 1 app`, with the one existing warning
  (`mockups/interface.html:96 [SHAPE-01]`).
- 44px with touch emulated (`matchMedia('(pointer: coarse)')` true):
  - The + measured `44x44`.
  - The Roster buttons and the empty-state buttons were 44 tall.
  - In the new-class, add-student and delete dialogs, every button and input was 44 tall.
- Console: only Chrome's existing `apple-mobile-web-app-capable` warning. No CSP report and no exception.

**The 375px note carried from WO-1.12:**
- At 375 the class strip scrolls inside itself (`strip 528/375` with four tabs and the +).
- The page is 375 wide on All classes and on an empty class.
- On a Roster screen with students the page is 642–799 wide, from the roster table (`TABLE.pf-table` 802px).
  This is the same as before this work order, and not the strip.
- I made it no worse. I did not fix it, as it is out of scope. A quick in-page trial of
  `.pf-table-wrap { position: relative }` did not change it, so I don't know the cause.

## 2. Files changed

**New:**
- `app/shell/roster-hand.js`: pure. Has `planNewClass`, `createClass`, `classPrinted`, `printedWords`,
  `describeClass`, `planAddStudent`, `addStudent` and `deleteClass`.
- `app/shell/class-fill.js`: the screens.
  - The + dialog.
  - `paintClassFill()`, which paints three states per panel: `data-no-roster`, `data-class-empty` and
    `data-with-roster`.
  - The Roster header actions and the printed note.
  - The add-student dialog and the delete confirmation.
- `tools/tests/roster-hand.test.mjs`.

**Changed:**
- `app/shell/roster-csv.js`: `planImport()` takes `{ classId }`, with `fixed`, `classColumnIgnored` and the
  `class_gone` problem. `importRoster()` passes it through.
- `app/shell/roster.js`:
  - `openImport(store, opener, classId)`. The fixed mode covers the mapping, the menus without Class, the
    summary, the title, and "Import the file’s classes instead" (`importAllClasses`).
  - A class with no students is shown as a first import (`firstFill`) in the summary, the Ids card and the
    button.
  - The import message for an emptied fill.
  - The Planbook lead line when fixed.
  - Added `setRosterStatus`. Removed `paintNoRoster`, which moved to class-fill.js.
- `app/shell/shell.js`:
  - The + tab (`addClassTab`, lifted from Planbook `src/classes.js`).
  - New hooks, routing, Enter handling, `afterClassChange` and `afterClassDelete`, and `forgetClassFill` on
    a year change.
  - `paint()` calls `paintClassFill`.
- `app/index.html`:
  - A `data-class-empty` block in each of the 4 panels.
  - The Roster header buttons, `#rosterPrintedNote`, `#rosterChooseFixed` and `#rosterUnfixBtn`.
  - Three new modals: `classNewModal`, `rosterAddModal` and `classDeleteModal`. All ids are unique; the
    html-ids test passes.
- `app/shell/shell.css`:
  - `.cls-tab-add` (style book, value for value; added to the touch-action group and the coarse block).
  - `.class-action-btn.delete` hover (style book).
  - `.empty-actions`, `.field-row` (FORM-01), `.roster-note` and `.unfix-row`.
- `app/sw.js`: `portfolios-shell-v11`; both new files are on SHELL.
- `app/shell/class-name.js`: the header now names its callers, including roster-hand.js.
- `TESTING.md`: `### WO-1.13 …`, with the seven lines copied verbatim and ticked with evidence, desk steps
  1–5, and 👤 iPad step 6, left open.

## 3. Decisions the work order did not settle

**Where the fixed import lives.**
- It is fixed only where the class has no students: the empty state on every screen.
- The Roster screen of a class with students keeps WO-1.9's import button unchanged. A file naming that
  class, or the typed name, is WO-1.11's re-import, which is what "an import into it is WO-1.11's
  re-import" asks for.
- I first made that header button fixed too. I reverted it because it would have changed the outcomes of
  the WO-1.11 and WO-1.14 desk steps in TESTING.md, which import multi-class files from a class's Roster
  screen, and would have left no way to import a multi-class CSV once a class exists.
- `planImport({ classId })` still works on a class with students; Node tests cover it.

**"Import the file’s classes instead".**
- In a fixed import whose file has a column guessed as the class, one button turns it back into WO-1.9's
  import. It puts the class column back, re-plans and writes nothing.
- It exists so that a multi-class file picked from an empty class has a way through. Verified in Chrome:
  the summary became `This file makes 3 classes…`.

**A no-id file that renames the class** (carried from WO-1.11).
- On the fixed path the file's class column is not read, so the file cannot rename or redirect the class.
- Into an empty class, a no-id file is a first import, and codes are made.
- Into a class with students, it is refused `reimport_no_id_column` and no code is drawn. Test: *a no-id
  file into a class that has students is WO-1.11's refusal, whatever class the file names*.
- On the generic path, the WO-1.11 behaviour is unchanged.

**"A class printed for"** is either of these:
- a print job whose `classId` is the class, or
- any roster student who is in `idsOnPaper()`. That is WO-1.10's one reading, prints and filings, not a
  second copy.

The second is the work order's literal wording. A consequence: a student printed in another class makes
this class "printed for" too.

**A malformed folder in the add dialog is a refusal** on that field, naming the value, where in a CSV it is
a note. The teacher is at the field, and saving without the folder she typed would be quieter. Clearing the
field saves with no folder. Both readings are "named and not stored".

**Other choices:**
- An id of only spaces is "no id", so a random code is made, as an empty CSV cell is. Any other typed id is
  checked exactly as typed.
- A typed id that is already in the year is refused, not treated as the student joining the class. Joining
  is the import's work, shown in its proposal.
- Names are trimmed at their ends. A class name is trimmed and stored as typed otherwise.
- After making a class or adding a student, the app opens that class's Roster screen and moves focus to the
  switcher, as after an import.
- After deleting a class, the tab resolves to All classes and focus goes to the +.
- The + shows the words "Add a class" while the year has no class, and "+" with `aria-label` and `title`
  after that. This is Planbook's rule, and BTN-07. It is not drawn until a year is open.
- Delete is offered only on the Roster screen of an empty class, never printed for. It uses `.delete`,
  hover-tinted, and the confirmation's button is `.danger` "Delete <name>" (VOICE-07).

## 4. Out-of-scope temptations declined, and conventions set

**Declined:**
- Renaming a class.
- Adding after the first print. The note says it comes later.
- Keeping the add dialog open for the next student.
- Fixing the 375px roster-table overflow.
- A "Delete" for classes with students or printed.
- A Planbook backup imported "into" a fixed class. It still brings its own classes, and the lead says
  nothing goes into the fixed class.

**Conventions set:**
- `data-class-empty="<screen>"` blocks, painted by `class-fill.js`, which now owns all three panel states.
- A pure `roster-hand.js` beside a screen file, as roster-csv.js and roster-id-edit.js sit beside roster.js.
- Planning functions return `problems: [{ field, code, message }]` so a dialog can mark each field
  (FORM-04, FORM-09).
- `planImport`'s class argument may be `{ classId }`.

## 5. Draft CHANGELOG entry

```
### A class made by hand, filled by import or by hand — 2026-12-14

WO-1.13.

- A **+** at the end of the class tabs (the words *Add a class* while there is none) names a new, empty
  class. A name already in the year, in any letter case, is refused by name (class-name.js's one rule).
- Every screen of a class with no students says so and offers *Import a class list…*, fixed to that class
  (a class column in the file is not imported; every row goes into it), and *Add a student…*.
- *Add a student…*: first and last name, an optional id (empty makes a random code on save; typed is
  checked by the id rules and against every id in the year) and an optional Drive folder. Not offered once
  the class has been printed for; the Roster screen says why.
- A student added by hand is kept beside imported ones, and a later import into the class names them in
  WO-1.11's proposal before anything is saved.
- An empty class that was never printed for can be deleted, after a confirmation naming it.
- Shell cache `portfolios-shell-v11`.
```

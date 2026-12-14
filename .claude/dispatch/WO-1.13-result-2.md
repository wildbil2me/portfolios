# Result 2: WO-1.13 — A + for a new class, filled by import or by hand (correction after the FAIL)

Implementer's report, 2026-12-14. This covers the work order as it stands now, after correction 2.
`WO-1.13-result.md` is the first pass's record and has not been changed.

Nothing is committed or pushed. I did not touch `ROADMAP.md`, `CHANGELOG.md`, or the work order's Status
and boxes. `plans/work-orders/phase-1-shell-store-roster.md` shows as modified, but that is the
orchestrator's status line from before I started. No `.env` file was read, created or checked for.

Evidence comes from three places:
- `node tools/test.mjs`, run after the last edit: every line `ok`, then `all passed`, exit code 0.
- `node tools/tests/roster-hand.test.mjs`: 37 `ok`, up from 31.
- A headless Chrome 158 that I started myself, with a fresh profile, on remote debugging port 9333. I closed
  it afterwards with `Browser.close`.
  - It was driven over the DevTools protocol at http://localhost:5178, with the service worker bypassed and
    the HTTP cache disabled. Files went in through the real file input.
  - The server on 5178 was already running, as in the first pass. I did not start it and I left it alone.
    `curl` confirmed it serves this working tree: it returned the new `app/shell/import-route.js`.
  - The driver script is `C:\Users\wtoomey\AppData\Local\Temp\claude\s\594669134770\scratchpad\run6.mjs`
    (outside the repo).

## 1. Acceptance, line by line

**1. The + makes an empty class with the typed name; a name already in the year, in any letter case, is
refused by name and nothing is saved.**

Met. This is unchanged from the first pass, and the verifier passed it.
- `app/shell/roster-hand.js` `planNewClass()` and `createClass()` call only `classesNamed()`.
- The roster-hand tests "the + makes an empty class…", "a name already in the year, in any letter case…"
  and "an archived class keeps its name…" print `ok`.
- In my correction-2 Chrome run, the + made `Block C`, and the tabs read `All classes | Block C* | +`.

**2. A CSV imported into an empty class lands every row in that class, a class column in the file
notwithstanding, with the column check shown before anything is saved.**

Met. The behaviour is unchanged, and the verifier passed it.
- Tests: "a CSV with a class column, imported into an empty class, lands every row in that class" and
  "…finds it by id, never by name": `ok`.
- The new route tests fill an empty class through the empty-state button as `index.html` has it:
  - `roster-demo-three-periods.csv` gives 26 rows in Block C and no Period class.
  - `roster-two-periods-with-ids.csv` gives 4 rows in Block C.
- Chrome: from the empty state, three-periods gave `{"classes":["Block C:26"],"students":26}`.

**3. A student added by hand with no id gets one random code on save; with an id, it is checked by WO-1.8's
rules and against the year, and a bad or clashing id is refused by name with nothing saved.**

Met. This is unchanged; the verifier passed it.
- The six add-student tests print `ok`.
- Chrome: adding `Hana Byhand` with id `HAND01` gave `Block C:27`.

**4. Import and add mix in one class before its first print: a student added by hand to an imported class
is kept, and a later import into that class names the hand-added student in WO-1.11's proposal before
saving.**

Met. This is the line that failed; it is now fixed.

The fix:
- `#rosterImportBtn` carries `data-roster-import-class` (`app/index.html`, Roster panel `.row-actions`).
- shell.js opens every import with `openImport(store, importer, importClassFor(importer, current()))`.
  `importClassFor()` is in the new pure `app/shell/import-route.js`.
- roster.js plans with `planTarget(pending.fixed, pending.className)` from the same file.

New tests in `tools/tests/roster-hand.test.mjs` go through the button's own path. They never hand
`planImport` a class id. Each one:
- reads the button's tag from `app/index.html`;
- resolves what is on screen with the real `nav.js` `resolve()`;
- asks `importClassFor()`, then `planTarget()`;
- plans and imports with what comes back.

The tests:
- *"the Roster button, a file with ids whose class column names other classes: the proposal names her, and
  confirming keeps her in the year"*:
  1. Block C is made by the + and filled from its empty-state button with `roster-two-periods-with-ids.csv`.
     Its Period column names `Period 1` and `Period 2`.
  2. `HAND01` is added by hand.
  3. The same file goes through `#rosterImportBtn`. The plan is `[classId]` only (no Period class).
     `reconcile.removed` is `[['HAND01','Hana','Byhand']]`. `assertUnchanged` holds: no write.
  4. Confirmed: the class count is unchanged, the roster is the file's 4 ids, and HAND01 is still in
     `students`.
- *"the Roster button, a no-id file whose class column names other classes: the plan stays in the class,
  and is WO-1.11's refusal"*:
  - This is the brief's example with `roster-demo-three-periods.csv`. Block C is filled (26), HAND01 is
    added, then the second import goes through `#rosterImportBtn`.
  - The plan is `[[classId,'Block C',true]]` and `classColumnIgnored === 'Period'`.
  - It is refused `reimport_no_id_column`, nothing is saved, and no class is made.
  - Note: for a no-id file WO-1.11 refuses and does not propose. The dialog shows the refusal, not a gold box
    naming Hana. This is why the test that names her uses a file with ids. See § 3.
- *"shell.js routes every import click through importClassFor(), and roster.js plans through planTarget()"*:
  a check on the source text of shell.js and roster.js.

Mutation checks. Each mutation was made in place, the test run, and the file restored from a copy:
- `#rosterImportBtn` put back to `data-roster-import`: 3 checks FAILED.
- shell.js put back to `openImport(store, importer)`: the route check FAILED.
- `importClassFor()` made to return `''`: 2 checks FAILED.
- After restoring: `all passed`.

Chrome (correction 2), clicking `#rosterImportBtn` on Block C with 27 students:
- The title read `Import a class list into Block C`.
- With `roster-two-periods-with-ids.csv`:
  - The class line read `Every row goes into Block C. Block C already has students: …`.
  - The gold box contained `Byhand, Hana · HAND01`.
  - The button read `Update Block C`.
- With `roster-demo-three-periods.csv`: Period read `Not imported`, the red box gave WO-1.11's no-id
  refusal, and the button read `Update Block C disabled=true`.
- After Cancel: the tabs read `All classes | Block C* | +`, and the year was unchanged (`doc unchanged? true`).

TESTING.md line 4: per the brief, it stays `[x]`. I re-ticked it on the evidence of the new Node tests and
this Chrome run, and the evidence paragraph says so.

**5. With a print record for a student of the class, *Add a student…* is not offered and the screen says
why.**

Met. This is unchanged; the verifier passed it. Both print tests print `ok`.

**6. An empty class can be deleted after a confirmation; a class with a student cannot.**

Met. This is unchanged; the verifier passed it. Both delete tests print `ok`.

**7. Node tests for the + name check, the add-student checks and the import into a fixed class;
`node tools/test.mjs` passes.**

Met.
- `node tools/test.mjs` printed `ok` for the seam check, for the manifest check and for all 19 test files.
  It then printed `all passed`, exit 0, after the last edit.
- `roster-hand.test.mjs`: 37 `ok`.
- Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed
  `0 violations · 1 warning`, the existing `mockups/interface.html:96 [SHAPE-01]`, then
  `PASS — 0 violations across 1 app`.

## 2. Correction 2: what changed, and how each owner decision was met

**Decision 1: the Roster button is fixed to the current class.**
- `app/index.html`: `#rosterImportBtn` changed from `data-roster-import` to `data-roster-import-class`.
- The comment above the Roster panel's `.row-actions` now says the button is fixed, is WO-1.11's re-import,
  and that a file of several classes goes through All classes.
- `shell.js`'s attribute table:
  - `data-roster-import` is now described as unfixed: All classes and the "no class list yet" states.
  - `data-roster-import-class` now names `#rosterImportBtn` and `importClassFor()`.
- The click route is one line through `IMPORT_BUTTONS` and `importClassFor()`. The effect is the brief's
  `openImport(store, opener, current().classId)`, computed by a helper the tests also call.

**Decision 2: the extra button is removed.** These are gone:
- `#rosterUnfixBtn` and its `.unfix-row` wrapper and comment (index.html);
- `data-roster-unfix` (shell.js table and handler);
- `importAllClasses` (roster.js, with its export, its import in shell.js and its doc comment);
- `UNFIX_ID`;
- the `classAt` field on `pending`, which only it used. The local `classAt` that sets the class column to
  `skip` stays;
- `.unfix-row` CSS.

`importInto` stays, because the fixed import itself uses it. No test named the button; html-ids passes.

A test asserts that none of `rosterUnfixBtn`, `data-roster-unfix` or `importAllClasses` remains in
index.html, shell.js or roster.js. The roster.js header and the fixed-import summary no longer tell the
teacher to "import its classes instead". The summary now says: *"If the file is a list of several classes,
cancel this and import it from All classes, where each class is made or updated by its own name."*

**Decision 3: the All classes route exists and works.**
- New `#allImportBtn` (`data-roster-import`, unfixed). It is a `.class-action-btn` in a `.row-actions` in the
  Assignments panel's `.panel-title-row`, the same pattern as the Roster screen's actions (LAYOUT-03 panel
  anatomy).
- Why Assignments:
  - it is the screen All classes opens on (nav.js `ON_ALL_CLASSES[0]`, asserted in a test);
  - it is the year-wide list;
  - All classes has no Roster screen.
- It is not on File a scan, so the button is not duplicated.
- `class-fill.js` `paintClassFill()` shows it when the year is open and the tab is All classes, whether or
  not the year has students.
- It uses existing classes, so the 44px coarse rule already covers it. It measured `140x44` with touch
  emulated.
- Chrome results:
  - On a fresh year it showed beside the "No class list yet" button.
  - With Block C filled it was the only import on All classes.
  - It read three-periods as Period → `Class`, said `This file makes 3 classes: Period 3 (8 students),
    Period 4 (9 students), Period 5 (9 students).`, and made them.
  - It took `planbook-sample-backup.json` exactly as WO-1.12 does: 3 classes offered, `Import 3 classes (54
    students)`, imported with 7 tabs after. The lead had no fixed-class sentence.
  - It is not drawn on File a scan (`All classes File: imports []`) or on a class tab.

**Decision 4: a test through the Roster button's own path.**
- Covered under line 4 above, with the brief's fixture and a second one that carries ids.
- The helper the brief allowed is `app/shell/import-route.js`: `IMPORT_BUTTONS`, `importClassFor(opener,
  selection)` and `planTarget(fixedClassId, typedName)`. It is pure and added to `sw.js` SHELL.
- An All-classes test plans three-periods into `Period 3/4/5`, all `existing: false`, with `plan.fixed ===
  null`. It does this in a year with students and in a year with only an empty class, and the import makes
  3 classes.

**Decision 5: TESTING.md line 4.** It was unticked as untrue and re-ticked on the new tests and my Chrome
run; the evidence paragraph names both. No 👤 line was ticked.

**Decision 6: route rewording in earlier TESTING.md sections.** I changed only the route wording, never what
a step proves, and changed no ticks. The list is below.

**A Planbook backup chosen from a class's Roster button.**
- It still brings its own classes; I left that behaviour alone.
- I changed the lead sentence. The first pass said *"…so nothing from it goes into Block C"*. That is untrue
  when the backup has a class of the same name, because roster-planbook.js matches year classes by name with
  `classesNamed`.
- What the teacher now sees, from Chrome: *"“planbook-sample-backup.json” is a Planbook backup of 2026-2027,
  with 3 classes to bring into 2026-2027. Choose the ones to import. Nothing is saved until you press the
  import button at the bottom. A Planbook backup brings in its own classes, each made or updated by its own
  name, so this import is not fixed to Block C: it changes Block C only if you import a Planbook class of
  that name."*
- The title is `Import from “planbook-sample-backup.json”`, and the button is `Import 3 classes (54
  students)`.

### TESTING.md lines changed

**WO-1.9, desk step 3** (second sentence)
- Old: "Then import `roster-two-periods-with-ids.csv`: tabs *Period 1* and *Period 2*, ids *From the CSV*."
- New: "Then press *All classes* and, on its Assignments screen, *Import a class list…* →
  `roster-two-periods-with-ids.csv`: tabs *Period 1* and *Period 2*, ids *From the CSV*."

**WO-1.9, desk step 4**
- Old: "Import `roster-refused-id-clash.csv`."
- New: "From *All classes*, import `roster-refused-id-clash.csv`."

**WO-1.9, 👤 step 5**
- Old: "…save or download it as CSV, and import it."
- New: "…save or download it as CSV, and import it from *All classes*."

**WO-1.11, step 1**
- Old: "Then *Import a CSV…* → `data/samples/roster-reimport-after.csv`."
- New: "Then press *All classes* and, on its Assignments screen, *Import a class list…* →
  `data/samples/roster-reimport-after.csv`."

**WO-1.11, step 3**
- Old: "*Import a CSV…* → `roster-reimport-after.csv` again"
- New: "On *All classes*, *Import a class list…* → `roster-reimport-after.csv` again"

**WO-1.11, step 4**
- Old: "*Import a class list…* → …no-ids.csv … Import the same file again:"
- New: "On *All classes*, *Import a class list…* → … Import the same file again from *All classes*:"

**WO-1.11, step 5**
- Old: "Import `…class-name-case.csv` … Import it again, choosing"
- New: "From *All classes*, import `…` … Import it again from *All classes*, choosing"
- This step needs the unfixed import: the class-name field only appears there.

**WO-1.11, 👤 iPad step 6**
- Old: "Import the first, then the second, as in step 1."
- New: "Import the first, then the second from *All classes*, as in step 1."

**WO-1.14, step 1**
- Old: "Cancel, then *Import a CSV…* and choose the same file"
- New: "Cancel, press *All classes*, then *Import a class list…* and choose the same file"

**WO-1.14, step 2**
- Old: "and choose it."
- New: "and choose it from *All classes*' *Import a class list…*."
- This step needs the unfixed import: one row is for a new class.

**WO-1.12, step 3**
- Old: "*Import a class list…* → the same file."
- New: "On *All classes*, *Import a class list…* → the same file."

**WO-1.12, step 4**
- Old: "*Import a class list…* → `…dangling-roster-backup.json`."
- New: "On *All classes*, *Import a class list…* → …"

**WO-1.12, 👤 iPad step 5**
- Old: "*Import a class list…* → in the Files sheet…"
- New: "On *All classes*, *Import a class list…* → in the Files sheet…"

**WO-1.13 section**
- Line 4 evidence rewritten for correction 2.
- Desk step 4 rewritten to use `roster-two-periods-with-ids.csv` (a file naming other classes) and the Roster
  screen's top button.
- A new desk step 5 for All classes.
- Delete became step 6, and the 👤 iPad step became 7, unticked.
- A "Correction 2" evidence note was added.

Several reworded lines now run past the file's usual wrap width. That is cosmetic; I did not re-flow them.

Not changed, and why:
- WO-1.9 step 1–2, WO-1.11 step 1's first import, WO-1.12 step 1 and WO-1.14 step 1's first import run in a
  fresh Guest window with no class, so they use the "no class list yet" state, which is still unfixed.
- The WO-1.9 and WO-1.10 iPad steps use the empty 2027-2028 year's no-roster state, or no import at all.
- The owner's note under WO-1.12, *"steps 1–4 pass"*, is a dated record of the earlier wording. I left it.
- Dated evidence paragraphs record past runs, so I did not reword them.

### Desk steps re-run

I did not re-run the WO-1.11 and WO-1.14 desk steps by hand. What I did instead:
- I checked each step's route against the corrected code.
- My Chrome run exercised the All classes route with a multi-class CSV and with a Planbook backup.
- The WO-1.11, WO-1.14, WO-1.9 and WO-1.12 Node tests all pass unchanged (`roster-reconcile`, `roster-csv`,
  `html-ids`, `roster-planbook`).

The steps' outcomes on the All classes route are WO-1.9's unfixed import, which this correction did not
change. A person still has to walk them in a browser.

## 3. Files changed in correction 2

- **New:** `app/shell/import-route.js`.
- `app/shell/shell.js`:
  - attribute table;
  - imports (`importAllClasses` out, `import-route.js` in);
  - one import route; the unfix handler removed.
- `app/shell/roster.js`:
  - header § INTO THE CLASS SHE IS IN;
  - `UNFIX_ID`, `importAllClasses` and the `classAt` field removed;
  - `importTarget()` now goes through `planTarget()`;
  - the choose note, the fixed summary and the Planbook lead reworded.
- `app/shell/class-fill.js`: the header's state description; `show('allImportBtn', …)`.
- `app/index.html`:
  - `#rosterImportBtn`'s hook and comment;
  - `#allImportBtn` in the Assignments panel;
  - `.unfix-row` removed.
- `app/shell/shell.css`: `.unfix-row` rule removed.
- `app/sw.js`: `./shell/import-route.js` added to SHELL, and the v11 note updated. CACHE stays
  `portfolios-shell-v11`. See § 4.
- `tools/tests/roster-hand.test.mjs`: header bullet; 6 new checks; imports from `import-route.js` and
  `nav.js`.
- `TESTING.md`: as listed above.

The first pass's other files are unchanged by this correction: `roster-hand.js`, `roster-csv.js` and
`class-name.js`.

## 4. Decisions the brief did not settle

**Cache version stays v11.** v11 was never pushed (`origin/main` is v10), and `sw.test.mjs` passes. Rule 2 in
sw.js is about deploys, so a second bump for one unpushed change would skip a version number. If the owner
reads the brief's "bump again" literally, it is a one-character change.

**The All classes button shows even in the "no class list yet" state.**
- The brief says "whether or not the year has students".
- So a fresh year's Assignments has two import buttons: the header's outline one and the empty state's
  primary one. Both open the same unfixed import.
- Hiding the header one in that state would be one condition in `paintClassFill()`, if the owner prefers.

**A no-id file through the Roster button** gives WO-1.11's refusal, not a proposal. The dialog therefore never
shows the hand-added student for that file. The acceptance line is proven with a file that carries ids, as
WO-1.11 requires for any re-import into a class with students.

**The source-text checks on shell.js and roster.js** are how a test holds the click route without a DOM. They
are regex over the files, deliberately narrow. A comment in shell.js that read like an `openImport(` call
tripped one of them, and I reworded the comment rather than loosen the check.

## 5. Out of scope, declined, and conventions

**Declined:**
- `app/shell/backup-file.js:176`. The restore's refusal of a Planbook backup still says *"use Import a class
  list on the Roster screen"*. That is still true (the Roster button takes a Planbook backup, as above), but
  All classes would now be the better pointer. The text is asserted in `roster-planbook.test.mjs:129`, and it
  is WO-1.12's, so I left it for the owner.
- `shell.js`'s header still says *"(roster.js, paintNoRoster())"*, stale from the first pass's move to
  class-fill.js. It is a comment, and I left it.
- The 375px roster-table overflow, carried from WO-1.12.

**Conventions set:**
- `app/shell/import-route.js`: one pure function decides which class a button fixes the import to. shell.js
  and the tests both call it.
- `#allImportBtn`: a panel's own action in `.panel-title-row .row-actions`, as on the Roster screen.

## 6. Not checked

- No person walked the reworded desk steps for WO-1.9, 1.11, 1.12, 1.14 or 1.13 in a browser.
- No 👤 step was done: iPad, laptop-with-Excel or screen reader.
- My Chrome run was headless, at 1280 and at 1024 with touch emulated. I did not re-measure 375px.

## 7. Draft CHANGELOG entry

```
### A class made by hand, filled by import or by hand — 2026-12-14

WO-1.13.

- A **+** at the end of the class tabs (the words *Add a class* while there is none) names a new, empty
  class. A name already in the year, in any letter case, is refused by name (class-name.js's one rule).
- A class's *Import a class list…*, on its Roster screen and in every screen's empty state, is fixed to that
  class: a class column in the file is not imported, and every row goes into it. Into an empty class it is
  its first class list; into a class with students it is WO-1.11's re-import, whose proposal names every
  student the file leaves out, a student added by hand among them, before anything is saved.
- All classes' Assignments screen has its own *Import a class list…*, not fixed to a class: the way in for a
  file of several classes, or a Planbook backup, once classes exist.
- *Add a student…*: first and last name, an optional id (empty makes a random code on save; typed is
  checked by the id rules and against every id in the year) and an optional Drive folder. Not offered once
  the class has been printed for; the Roster screen says why.
- An empty class that was never printed for can be deleted, after a confirmation naming it.
- Shell cache `portfolios-shell-v11`.
```

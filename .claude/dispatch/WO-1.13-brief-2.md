# Brief 2: WO-1.13 — correction after the FAIL

Dispatched 2026-12-14 by the wo-orchestrator. This is a **correction** to the same work order, not a fresh
build. The first pass's uncommitted work is still in the tree: **build on it, do not start over.**

Read, in this order:
1. `.claude/dispatch/WO-1.13-verdict.md`: the FAIL, and why (Acceptance line 4).
2. `.claude/dispatch/WO-1.13-brief.md`: the first brief. Its § 1 (the work order, quoted in full), § 2
   (what to read first) and § 4 (the standing constraints) still hold, and are repeated below where they matter.
3. `.claude/dispatch/WO-1.13-result.md`: your first report, especially § 3, "Where the fixed import lives".

## 1. The work order, quoted in full from `plans/work-orders/phase-1-shell-store-roster.md`

## WO-1.13 — A + for a new class, filled by import or by hand

**Ship** 1 · **Status** 🔨 IN PROGRESS — correction dispatched 2026-12-14 · **Size** M · **Depends on** WO-1.11
**Closes roadmap** Phase 1 → "**A class made by hand**…"
*(Added 2026-12-14, the owner's call. Runs after WO-1.12, and is a Dec 23 deferral candidate: see
§ Running order.)*

**Why it exists.** In WO-1.9 a class exists only because a CSV named it. A teacher starting the year thinks
the other way round, as Planbook has her do: make the class, then fill it. Filling it by hand also covers a
small class, or one with no spreadsheet to export. **Until the class's first print** it can be filled by
import, by hand, or both. After that, adding a student is Phase 6's work ("Add a student to a class already
printed for"), because a late student has to fit around sheets already out.

**Reference:** Planbook's add-class control in its class tabs (`src/`, on GitHub), the mockup's class tabs,
WO-1.9's import (`app/shell/roster-csv.js`, `roster.js`), and data-model.md § The standalone's year document.

**Deliverables**
- **A + at the end of the class tabs** opens a small dialog: the class name, required. A name already in
  the year is refused, **ignoring case**, by WO-1.11's class-name rule. Saving makes an **empty class**,
  `roster: []`, and opens its Roster screen.
- **An empty class's Roster screen** says it has no students yet and offers both **Import a class list…**
  and **Add a student…**. The other screens of that class say the same and offer the same two.
- **Import into this class.** The class is fixed to the one she is in: a class column in the file is shown
  as not imported, and every row goes into this class. Everything else is WO-1.9 as it stands: the column
  check on screen, the refusals by row and id, the count of codes, made only on confirm, and nothing saved
  before it. WO-1.9's `class_exists` refusal does not apply to the class she is importing into.
- **Add a student.** A dialog with first name and last name (both required), an id (optional: blank means
  a random code, made on save, `idFrom: "random"`; typed means `idFrom: "manual"`, checked by WO-1.8's
  rules and against every id in the year) and a folder link or id (optional, read by WO-1.9's
  `folderFrom`, a malformed one named and not stored). One save per student.
- **Import and add, mixed.** A class that has students and no print may take either again. Adding by hand
  works as above. An import into it is **WO-1.11's re-import**, whose proposal names every student missing
  from the file before anything is saved, so a student added by hand is never taken off the roster without
  the teacher seeing it first.
- **The line is the class's first print.** Once any student of the class is in the `portfolios` block's
  `prints`, *Add a student…* is not offered and the screen says adding to a class already printed for comes
  later. *(No prints exist until Phase 3; the test writes one through the store.)*
- **Delete an empty class**: a class with no students and no prints can be deleted, after a confirmation
  naming it. A class with any student cannot, and is not offered the button. Renaming is not in scope.
- Nothing here invents a student: the + makes no one, so "never a default roster" still holds, and a year
  with only empty classes still shows each screen's empty state.

**Acceptance**
- [ ] The + makes an empty class with the typed name; a name already in the year, in any letter case, is
      refused by name and nothing is saved.
- [ ] A CSV imported into an empty class lands every row in that class, a class column in the file
      notwithstanding, with the column check shown before anything is saved.
- [ ] A student added by hand with no id gets one random code on save; with an id, it is checked by
      WO-1.8's rules and against the year, and a bad or clashing id is refused by name with nothing saved.
- [ ] Import and add mix in one class before its first print: a student added by hand to an imported class
      is kept, and a later import into that class names the hand-added student in WO-1.11's proposal
      before saving.
- [ ] With a print record for a student of the class, *Add a student…* is not offered and the screen says
      why.
- [ ] An empty class can be deleted after a confirmation; a class with a student cannot.
- [ ] Node tests for the + name check, the add-student checks and the import into a fixed class;
      `node tools/test.mjs` passes.

**Traps** — The + compares class names with WO-1.11's rule, never a second copy of it: two rules for "the
same class" is the bug WO-1.9's verifier found. And adding by hand never matches by name: two students
called the same thing are two students.

*(Fence, as in brief 1: renaming a class is not in scope; adding a student after the class's first print is
Phase 6; prints do not exist until Phase 3, and a test writes one through the store.)*

## 2. What failed, in one line

Acceptance line 4. For a class with students, the Roster screen's **Import a class list…** (`#rosterImportBtn`,
`data-roster-import`) called `openImport(store, importer)` with no class id, so the plan read the classes
from the file. A file whose class column names another class made new classes and duplicate students,
and never named the hand-added student. Your tests missed it because they called `planImport` with the
fixed class directly, and the browser run used a file that names the class.

## 3. The owner's decisions (made 2026-12-14; they settle what the verdict left open)

The owner chose **option (b)**:

1. **The Roster screen's *Import a class list…* (`#rosterImportBtn`) opens the import fixed to the current
   class**: `openImport(store, opener, current().classId)`. That makes it WO-1.11's re-import of that class.
   It applies to a class with students as well as an empty one. Update the comment at `app/index.html`
   (above `.row-actions` in the Roster panel) and `shell.js`'s attribute table to say so.
2. **Remove the extra *Import the file's classes instead* button**: `#rosterUnfixBtn`, `data-roster-unfix`,
   `importAllClasses` in `roster.js`, its export and import in `shell.js`, its click handler, and anything
   that serves only it (CSS such as `.unfix-row`, an `UNFIX_ID` constant, any `importInto` bookkeeping used
   only by it, and any test of it). Check `tools/tests/html-ids.test.mjs` and any other test that names it.
3. **Once classes exist, a CSV with several classes is imported from the All classes screen only.** Make
   sure that route **exists and works**. Note what the verifier and I found in the tree: All classes carries
   only Assignments and File a scan (`app/shell/nav.js`, `ON_ALL_CLASSES`), and the only unfixed
   *Import a class list…* buttons there are the `data-no-roster` empty states. Those are hidden once any
   class has a student. So today a teacher with classes may have **no** way to import a multi-class file.
   Give All classes a visible, unfixed *Import a class list…* (WO-1.9's import, reading the classes from the
   file) that is there whether or not the year has students. Choose where it sits from the style book and
   the existing panels (say which screen and why). Keep every visible element from `design/`. Any new `id`
   must be unique (html-ids test).
4. **Add a Node test that goes through the Roster button's own path** with a file whose class column names a
   **different** class. For example, make a class by hand, fill it from `roster-demo-three-periods.csv`
   (fixed), add a student by hand, then import `roster-demo-three-periods.csv` again **the way the Roster
   button does it**. The plan must stay in that class (no new class, no `Period 3/4/5`) and name the
   hand-added student among those missing from the file. "The Roster button's own path" means the test
   cannot just pass a class id to `planImport` the way the first test did. It must reach the plan through
   whatever `shell.js` / `roster.js` derives from the button, so that a regression to the unfixed call would
   fail it. If that needs a small pure helper (for example, one function that maps the clicked element plus
   the selection to the class id the import is fixed to, used by `shell.js` and by the test), add it in
   `app/shell/` and say so. Also keep a test that the All classes route plans a multi-class file into
   several classes.
5. **Untick TESTING.md line 4** of the `### WO-1.13` section until it is proven (you may re-tick it only
   if your new test or your own run proves it, and you say which).
6. **Re-run the WO-1.11 and WO-1.14 desk steps in TESTING.md** against the corrected app, and **reword any
   that assumed the unfixed import from the Roster screen** (a multi-class file now goes through All
   classes). Do the same check on the WO-1.9 and WO-1.12 sections: any step that imports a multi-class CSV or
   a Planbook backup from a class's Roster screen must now say All classes. Change only the wording of the
   route, never what a step proves. Do not tick or untick earlier sections' lines except where the route
   change makes a tick untrue; list every TESTING.md line you changed in your report.

**A Planbook backup chosen in a fixed import.** Your first pass left it bringing its own classes, with a lead
saying nothing goes into the fixed class. That behaviour is now reachable from every Roster screen. Leave it
unless it breaks one of the decisions above, and say in your report what a teacher sees when she picks a
Planbook backup from a class's Roster button. Make sure the All classes import takes a Planbook backup
exactly as WO-1.12 does.

## 4. What to read first

- `CLAUDE.md` (repo root), `plans/work-orders/README.md` § The pipeline.
- The three dispatch files named at the top.
- `app/shell/shell.js` (the click wiring around `data-roster-import` / `data-roster-import-class` /
  `data-roster-unfix`), `app/shell/roster.js` (`openImport`, `importAllClasses`, `chooseAnotherFile`),
  `app/shell/roster-csv.js` (`planImport` and `{ classId }`), `app/shell/class-fill.js` (which buttons show
  when), `app/shell/nav.js` (what All classes carries), `app/index.html` (the panels), `app/shell/shell.css`,
  `app/sw.js` (bump the shell cache version if any shell file changes again).
- `tools/tests/roster-hand.test.mjs` (your first tests; the fixed-import test at about lines 415-443 is the
  one the verifier said took a path the UI never offered), `roster-csv.test.mjs`, `roster-reconcile.test.mjs`,
  `html-ids.test.mjs`, `addresses.test.mjs`, `headers.test.mjs`.
- Fixtures: `data/samples/roster-demo-three-periods.csv` and the other `roster-*.csv` there. All fictional.
- `design/RULES.md`, `design/tokens.json`, `design/style-guide.html` for the All classes button.
- `TESTING.md` §§ `WO-1.9`, `WO-1.11`, `WO-1.14`, `WO-1.12`, `WO-1.13`.

## 5. The state you start from

- Last commit: `9283683 WO-1.12: import from a Planbook year backup` on `main`. Nothing from WO-1.13 is
  committed.
- Uncommitted from WO-1.13's first pass: `M TESTING.md`, `app/index.html`, `app/shell/class-name.js`,
  `app/shell/roster-csv.js`, `app/shell/roster.js`, `app/shell/shell.css`, `app/shell/shell.js`, `app/sw.js`,
  `plans/work-orders/phase-1-shell-store-roster.md` (the orchestrator's status line only; do not touch it);
  new `app/shell/class-fill.js`, `app/shell/roster-hand.js`, `tools/tests/roster-hand.test.mjs`, and the
  dispatch files.
- The verifier marked lines 1, 2, 3, 5, 6 and 7 ✅ (on code and Node tests; it could not use a browser) and
  line 4 ❌. Do not regress the passing lines.
- The verifier noted port 5178 was held by a server it did not start. If yours fails with EADDRINUSE, say
  so; do not kill a process you did not start.

## 6. Standing constraints (verbatim)

- Buildless: no `package.json`, no dependency, no bundler, no framework. Libraries only as `ARCH-10`
  allows, recorded in `docs/libraries.md` in the same change.
- The core never imports a shell, a roster source, a store or a library path (`docs/core-contract.md`).
  `node tools/test.mjs` passes before you report.
- Every visible element from the style book in `design/`, and the conformance check passes with 0 violations.
- No student data in the repo, `localStorage` or any web address. Fictional fixtures in `data/samples/` only.
- Never read, create or check for a `.env` file.
- Honor **Out of scope** literally.
- No `git commit` or `git push`.

## 7. Where to report

- Write **`.claude/dispatch/WO-1.13-result-2.md`** (leave `WO-1.13-result.md` as the first pass's record,
  as WO-1.5's correction did). Make it a full report for the work order as it now stands (the verifier
  reads it cold): each Acceptance line with the command or file that proves it, a section
  **"Correction 2"** listing what changed from the first pass and how each of the six owner decisions in § 3
  was met, every TESTING.md line you changed (old and new wording), anything you could not check, and the
  draft CHANGELOG entry corrected (no mention of the removed button).
- `TESTING.md`: keep `### WO-1.13 — A + for a new class, filled by import or by hand` under § Phase 1. Tick
  only lines you genuinely checked; never a 👤 line.
- Do not edit the work order's Status or Acceptance boxes in the phase file, `ROADMAP.md` or `CHANGELOG.md`.

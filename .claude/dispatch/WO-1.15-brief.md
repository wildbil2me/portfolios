# WO-1.15 brief — Corrections from the Phase 1 review: the roster

Dispatched 2026-12-14 by the wo-orchestrator.

## 1. The work order, quoted in full from `plans/work-orders/phase-1-shell-store-roster.md`

## WO-1.15 — Corrections from the Phase 1 review: the roster

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-1.14
**Closes roadmap** (no box)
*(Added 2026-12-14, the owner's call, from the Phase 1 code review held before closing the phase. Runs
first of the three review work orders: its first item puts one student on another's record.)*

**Why it exists.** The review found two ways for a class list to put the wrong student on a record, and
one way for a file to lose students without saying so. Each was reproduced against the real modules.

1. **A CSV id that belongs to another student joins and renames that student.**
   `roster-reconcile.js:86-97` treats any id already in the year as the same student (`joins`), and a
   different name as a rename. `roster-csv.js:526` skips the year-wide `roster_id_collision` check for any
   class already in the year (`if (g && g.existing) continue;`), and since WO-1.13 that includes an empty
   class made with +.
   - Example: Period 1 has Joy Adeyemi, id `1`, folder F_JOY. The teacher makes an empty Period 2 with +
     and imports `No.,Last Name,First Name` / `1,Smith,Bob` into it. The `No.` header is proposed as the
     id (`roster-csv.js:104` accepts `number|no.`).
   - The plan is `ready: true`. Joy's record becomes "Smith, Bob", keeps F_JOY and sits on both rosters.
     Bob's work would file into Joy's folder. The screen shows only a "Joins" badge and a "Name change"
     badge.
   - The same file into a *new* class is refused with `roster_id_collision`. This is rubricPrint §15/§21's
     `1001+i` trap, getting in by the + route.
2. **An unclosed quote swallows the rest of the file.** `csv.js:37-59` never checks for still being inside
   quotes at the end of the file. For example, `ID,Name` / `A1,"Smith, Bob` / `A2,"Jones, Ann"` is read as
   one row whose name holds a line break. A2 and every row after it vanish: on a first import silently, and
   on a re-import they show up as "removed". The broken name would be stamped on a cover sheet.
3. **A cancelled file read lands in the next import dialog.** `roster.js:331-355` (`handleImportFile`)
   awaits `file.text()` and never checks that the same dialog is still open. If the teacher cancels while a
   large Planbook backup is read, then opens another import, the late read fills the new dialog with a file
   she never chose there.
4. **A hand-edited id breaks the next re-import with no warning.** Say CSV student `1001` is edited by hand
   to `K7M3QX` (WO-1.10, `idFrom: "manual"`), and the original CSV is imported again. `1001` comes in as a
   new student with no folder, and `K7M3QX` is taken off the roster. That is one child with two records,
   shown only as one add and one removal.
5. **A Planbook backup with one class id twice** fills one class with the other's students
   (`roster-planbook.js:256-309`, `:339-342`). Planbook doesn't write such a file. A hand-edited or damaged
   one does.

**Deliverables**
- **In a CSV import, a join whose name differs is refused.** The refusal code is `joins_other_name`. It
  names both people: the row's name, and the name and classes of the student who already has the id. It
  tells the teacher to give this row its own id or leave the cell empty for a new code.
  - This holds for an empty class made with + as well as for one with students.
  - A join with the same name is still allowed: one student, two classes.
  - A rename of a student already on *this* class's roster (`same` plus `rename`, WO-1.11) is still
    allowed.
- **The id column rule no longer accepts `No.` or `Number`** (`roster-csv.js:104`). A list's row-number
  column is not an id, and that header is what made item 1 easy to hit. `ID`, `Student ID`, `Student
  Number` and `Code` still match. Check the rule against the fixtures in
  `tools/tests/roster-csv.test.mjs` before narrowing it.
- **`parseCsv` reports an unclosed quote.** It gives the row the quote opened on, and `readCsvFile` refuses
  the file with a message naming that row.
- **A name cell holding a line break is refused**, with the row named, for any file that gets past the
  parser.
- **`handleImportFile` does nothing if its dialog has closed or been reopened since the read began.**
  `openImport` bumps a counter; the handler remembers it before the await and compares it after.
- **A re-import warns on a probable hand-edited id.** When a re-import would add a new id and take off the
  roster a student with `idFrom: "manual"` and the same name, the check view says so for that pair, before
  anything is saved. It names the edited id and the file's id. A warning, not a refusal: the teacher may
  mean it.
- **A Planbook backup with a class id more than once is refused** (`class_id_twice`), naming the classes.
- A test for each item above. The join tests use **different** names: the existing ones
  (`roster-reconcile.test.mjs:350`, `roster-planbook.test.mjs:336`) use the same name, which is why the
  hole went unseen.
- Shell cache version bumped.

**Out of scope**
- **Planbook joins.** A Planbook backup's ids are Planbook's own, and a different name on one of them is a
  real rename made in Planbook. Planbook keeps today's behaviour.
- **Recording an old id on the student** (an `idWas` field). That is a data-model change; the warning
  above is enough for now.
- **The review's other roster nits.** These are: splitting a name with no comma at the last space, spaces
  inside a class name not being folded, the new-class clash check looking only at `students` and not at
  roster entries without a record, and semicolon- or tab-separated files being refused without naming the
  separator.

**Acceptance**
- [ ] The review's example (an empty Period 2 made with +, a file whose row gives Joy's id with Bob's name)
      is refused with `joins_other_name`, and Joy's record, rosters and folder are unchanged. The same with
      Period 2 holding students.
- [ ] A CSV row with an existing student's id **and** name still joins that student to the class.
- [ ] A file whose id header is `No.` gets no id column proposed. A file whose header is `Student ID`
      still does.
- [ ] A file with an unclosed quote is refused, naming the row it opened on, and nothing is imported.
- [ ] A name holding a line break is refused, naming the row.
- [ ] 🙋 Picking a large Planbook backup, cancelling during the read, then opening a class's import: the
      second dialog shows its own choose view, and nothing is announced about the first file.
- [ ] Re-importing the original CSV after a hand id edit shows the warning that names both ids.
- [ ] A Planbook backup with a repeated class id is refused with `class_id_twice`.
- [ ] `node tools/test.mjs` passes, and the conformance check shows no new violation.

**Traps**
- Don't put the name check in `planReconcile` alone. Both importers call it (`roster-planbook.js:305`,
  `:341`), and Planbook joins must keep working. Pass the choice in, or refuse in `roster-csv.js` where
  `g.existing` is known.
- Compare names the way a rename is detected today (`roster-reconcile.js:89-91`), not with a looser test:
  a refusal and a "Name change" badge must not disagree about the same row.
- Don't drop the year-wide collision skip for existing classes wholesale. The same id with the same name in
  another class is a legitimate join.

## 2. Read first

- `CLAUDE.md` (project root), all of it, especially § Student data stays out of the repo and § The Content
  Security Policy (no inline script or handler).
- `plans/work-orders/phase-1-shell-store-roster.md`: the phase preamble (lines 1–56), then WO-1.9, WO-1.10,
  WO-1.11, WO-1.12 and WO-1.13 (what this corrects), and WO-1.15 itself. WO-1.16 and WO-1.17 only to know
  what you must **not** build; they are separate work orders.
- `docs/data-model.md` § The standalone's year document (`students`, `classes[].roster`, `idFrom`), and
  `docs/qr-spec.md` § 1 for what an id may contain.
- `app/shell/roster-reconcile.js`: `planReconcile`, especially `:80-97` (the `byId` lookup, `canMint`,
  `same`/`joins`, and the `rename` comparison at `:89-91`: **reuse that comparison**, per Traps).
- `app/shell/roster-csv.js`: the header `RULES` at `:102-109` (the id rule is `:104`), `readCsvFile` at
  `:173`, `planImport` and its groups (`g.existing` set at `:438`, `g.reconcile` at `:460`, `canMint` use at
  `:497`), and the year-wide `roster_id_collision` loop whose existing-class skip is now at **`:528`** (the
  work order says `:526`; the code moved two lines).
- `app/shell/csv.js`: `parseCsv` at `:30-61`. It never checks `quoted` at the end of input.
- `app/shell/roster.js`: `openImport` at `:298`, `handleImportFile` at `:331` (it awaits `file.text()`),
  and how the check view renders reconcile entries and badges.
- `app/shell/roster-planbook.js`: `readPlanbookBackup` (`:104`), `offeredClasses` (`:154`),
  `planPlanbookImport` (`:232`, calls `planReconcile` at `:305`) and `importPlanbook` (`:328`, `:341`).
  Planbook joins keep today's behaviour (Out of scope).
- `app/shell/roster-id-edit.js`: how a hand edit sets `idFrom: "manual"` (WO-1.10).
- `app/sw.js`: the hand-bumped `CACHE`, currently `portfolios-shell-v12`; `tools/tests/sw.test.mjs` checks
  it against origin/main.
- Tests: `tools/test.mjs` runs every `tools/tests/*.test.mjs`. Relevant: `csv.test.mjs`,
  `roster-csv.test.mjs` (check the id-header fixtures before narrowing the rule),
  `roster-reconcile.test.mjs` (the same-name join near `:347-352`), `roster-planbook.test.mjs` (the
  same-name join near `:336`). `node:assert`, plain functions.
- The style book, only if you touch markup or styles: `design/RULES.md`, `design/tokens.json`.
- Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`. At
  recent work orders it printed `PASS — 0 violations`, with one pre-existing warning
  (`mockups/interface.html:96 [SHAPE-01]`).

No Planbook or rubricPrint code lift applies. rubricPrint §15/§21 (`c:\dev\hwg-rubricPrint\docs\decisions.md`)
is the background for item 1's `1001+i` trap; read it if the wording of the refusal needs it.

## 3. The state it starts from

- Last commit: `ead08bc Plan WO-1.15–1.17: corrections from the Phase 1 review` (planning only). The code
  before it is `4335f5b` (WO-1.13). Tree clean. WO-1.1 through WO-1.14 are ✅ DONE.
- WO-1.11 built `planReconcile` (`same` / `joins` / `new` / `no_id`, `rename`, `folder`) and refused an
  empty id cell into a class with students (`reimport_row_no_id`).
- WO-1.12 made the Planbook importer call `planReconcile` too, so the join-name check must not live in
  `planReconcile` unconditionally (Traps).
- WO-1.13 added the + for a new, empty class. Such a class counts as `g.existing` in `planImport`, which is
  how it gets past the year-wide collision check.
- WO-1.14 gave the import dialog's Ids card its own id and asks the planner's question on
  `id_not_encodable`.
- Fictional fixtures only, in `data/samples/` (see its `README.md`) or `tools/tests/fixtures/`. The work
  order's "Joy Adeyemi" and "Bob Smith" are fictional examples; any new fixture stays fictional and is
  listed where fixtures are listed.
- `TESTING.md` has `## Phase 1 — Shell, store, roster import` with sections through
  `### WO-1.13 — A + for a new class, filled by import or by hand` (line 914, to the end of the file,
  line 1050). Leave earlier sections' open steps alone. Add your section after WO-1.13's.

## 4. Standing constraints (verbatim)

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

- Your report: `.claude/dispatch/WO-1.15-result.md`. Say what you changed, file by file; where the
  `joins_other_name` refusal lives and how Planbook joins are kept out of it; the name comparison you
  reused; the id-header fixtures you checked before narrowing the rule; how the unclosed-quote row number
  is computed; the counter in `openImport`/`handleImportFile`; how the hand-edited-id warning pairs an add
  with a removal; the new tests, and for each defect, that you saw the test fail on the old code; the new
  `CACHE` value; each Acceptance line with what you ran or opened to check it; what you could not check and
  why; anything you left or doubted. Tick a line in the phase file only if you genuinely checked it; never
  tick a 🙋/👤 line.
- `TESTING.md`: `### WO-1.15 — Corrections from the Phase 1 review: the roster` under
  `## Phase 1 — Shell, store, roster import`, with the hand-run steps (the cancelled-read line at least),
  each naming its device and browser.

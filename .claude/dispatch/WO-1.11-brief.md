# WO-1.11 brief — Re-import reconciles on ids

Dispatched 2026-12-14 by the wo-orchestrator. Build this one work order and nothing else.

## 1. The work order, quoted in full from `plans/work-orders/phase-1-shell-store-roster.md`

## WO-1.11 — Re-import reconciles on ids

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-1.9
**Closes roadmap** Phase 1 → "🚩 **Re-import reconciles on ids**: same id is the same student…"

**Why it exists.** Rosters change during the year. A printed sheet may still come back for a student who
has left the class, so a student is never deleted. Missing ids are named and kept, or their returned work
becomes `unknown_student` (rubricPrint §20, §21).

**Deliverables**
- Importing a CSV into a class that exists **proposes** the reconciliation before saving: same id, same
  student (a name change is shown); new ids added; ids missing from the file are **named and kept**, taken
  off the class roster but never out of `students`.
- **A file with no id column cannot reconcile on ids.** Say so, and never match by name silently. Matching
  by name may be offered as a proposal the teacher confirms row by row, or refused. Decide which while
  building it, and record the decision here.
- Generated ids are never regenerated for a student who already has one.
- **One rule decides whether two class names are the same**, ignoring case, and every place that compares
  class names uses it *(added 2026-12-14: WO-1.9's verifier found names grouped by exact case at
  `roster-csv.js:396-402` and compared ignoring case in `classKey`, so `Period 1` and `period 1` in one file
  made two classes that a later import could not name)*.

**Acceptance**
- [ ] Fixture pair (before and after): an added student, a removed student and a renamed student are each
      shown before saving, and handled as above after.
- [ ] A removed student stays in `students` with their id and folder, off the class roster.
- [ ] No existing student's id changes on any re-import.
- [ ] A no-id-column re-import over a class with generated ids does not mint a second set.
- [ ] A file with `Period 1` and `period 1` makes one class, and a re-import naming either finds it.

**Traps** — rubricPrint §21: a blank-id CSV re-imported unchanged would mint a second set of ids for the
same children, with sheets already printed under the first. That is the failure this work order exists for.

---

**Notes from the orchestrator (not part of the work order):**

- WO-1.11 has **no Out of scope paragraph**. Read it as bounded by its Deliverables and its neighbours:
  Planbook-backup import is WO-1.12 (it will call *your* reconcile path, so keep that path a reusable
  function, not code buried in the CSV dialog), a + for a new class is WO-1.13 (it will call *your*
  class-name rule), printing is Phase 3. Do not build any of them.
- **The "one rule for class names" deliverable** means one exported function, used by every place that
  compares or groups class names: the grouping at `roster-csv.js` (~line 405, currently exact-case
  `byName`), the `classKey` at line 145, and anywhere else a class name is compared (grep for it). WO-1.13
  will import it, so put it where a later shell module can reach it. Decide whether it belongs in
  `app/core/logic/` (pure, no DOM) or `app/shell/`, per `docs/core-contract.md` § 5, and say why.
- **The name-matching decision** (offer a row-by-row confirmed proposal, or refuse) must be **recorded in
  the work order's text** in the phase file, as the work order itself asks ("record the decision here").
  That is the one edit to the phase file's wording you are asked to make; add it as a short dated
  paragraph inside WO-1.11, and do not change any other line of it (ticks aside, as § 5 says).
- WO-1.9 currently **refuses** an import into an existing class (`class_exists`, `roster-csv.js` ~line
  413). This work order replaces that refusal with the proposal. A file that names *some* existing and
  *some* new classes must be handled deliberately; say what you did.
- WO-1.10's verifier noted that the id clash check compares against student and roster ids, not ids in
  `prints` that belong to no student. That is not a deliverable here. Do not build it; if your reconcile
  makes it matter, say so in your report.
- Student names are on the page, so the Content Security Policy and the no-student-data-in-addresses rule
  bind in full (CLAUDE.md): no inline script or handler, no name or id in any path, query string or
  fragment.

## 2. Read first

- `CLAUDE.md` (project root), all of it, especially § Student data stays out of the repo and § The Content
  Security Policy.
- `plans/work-orders/phase-1-shell-store-roster.md`: the phase preamble (lines 1–47), WO-1.9 (line 380,
  what you build on), WO-1.10 (line 429), WO-1.11, and WO-1.12 and WO-1.13 only to know what will reuse
  your work and what you must **not** build.
- `plans/ROADMAP.md` Phase 1: the box at line 260 ("🚩 **Re-import reconciles on ids**…").
- `docs/data-model.md` § The standalone's year document (around lines 175–215): `classes[].roster`,
  `students[]`, `idFrom` (line ~10 and ~43: "It is what lets a re-import know a CSV id from a generated
  one"), and line ~197: "A student is never deleted while a sheet may be out".
- `docs/core-contract.md` § 2a, § 4, § 5 (where code lives) and decision 3.
- `docs/DESIGN.md` § Direction and § The standalone's roster.
- `docs/qr-spec.md` § 1: what an id may contain.
- rubricPrint (`c:\dev\hwg-rubricPrint`): `docs/decisions.md` § 20 "The app holds the class list" (line
  401) and § 21 "A student ID is permanent the moment it is printed" (line 432), and § 15 for collisions.
  Read § 20's re-import reconcile before deciding anything it already decided.
- `app/shell/roster-csv.js` (WO-1.9): `planImport` (~line 310), `buildImport` (~448), `importRoster`
  (~493), `classKey` (145), the refusal list and its messages. `app/shell/roster.js` (the Roster screen and
  the import dialog), `app/shell/csv.js`, `app/shell/roster-id-edit.js` (WO-1.10: how the id clash check
  and the print lock read the document).
- `app/core/logic/ids.js` and `app/shell/ids.js` (WO-1.8): the id check and random codes. **Reuse; no
  second id rule.**
- `app/shell/year-document.js`, `app/shell/store.js` (WO-1.6): reading and writing the year document. A
  proposal the teacher cancels must leave the document unchanged.
- `app/shell/modal.js`, `app/shell/live-region.js`, `app/shell/shell.css`, `app/index.html`, `app/sw.js`
  (precache list and the hand-bumped `CACHE`, currently `portfolios-shell-v7`; a changed shell file needs
  the bump, and `tools/tests/sw.test.mjs` checks it against origin/main).
- The style book: `design/RULES.md` (start here), `design/tokens.json`, `design/style-guide.html` for the
  table, the confirm dialog, notes and badges you will need to show added / renamed / removed students.
- `mockups/interface.html` § ROSTER (around line 820), if it shows an import or reconcile view.
- Test style: `tools/test.mjs`, `tools/check-core.mjs`, `tools/tests/roster-csv.test.mjs`,
  `tools/tests/roster-id-edit.test.mjs`, `tools/tests/store.test.mjs` (`node:assert`, plain functions), and
  `tools/tests/addresses.test.mjs` + `tools/tests/headers.test.mjs`.

## 3. The state it starts from

- Last commit: `9eaf222 WO-1.10: an id typed by hand, locked at first print`. Tree clean apart from
  `.claude/dispatch/`. WO-1.1 through WO-1.10 are ✅ DONE.
- WO-1.9 left CSV import and the Roster screen: a new class only; an import naming a class already in the
  year is refused (`class_exists`). Ids come from the CSV's id column (`idFrom: "csv"`) or are minted
  (`idFrom: "random"`); clashes are refused (`roster_id_collision`). Class names are compared ignoring case
  against the year but grouped by exact case within a file (the bug this work order fixes).
- WO-1.10 left editing an id by hand (`idFrom: "manual"`), locked once a print record holds the student
  (`app/shell/roster-id-edit.js`). A hand-edited id must survive a re-import unchanged.
- Fictional fixtures in `data/samples/` (see its `README.md`): the WO-1.9 roster CSVs (e.g.
  `roster-two-periods-with-ids.csv`, `roster-block-c-no-ids.csv`, `roster-name-only.csv`) and the backups
  `portfolios-2026-2027-sample-backup.json` and `portfolios-2025-2026-id-edit-backup.json`. The Acceptance
  wants a **before and after fixture pair**; add fictional ones to `data/samples/` and list them in its
  `README.md` (`.gitattributes` keeps those byte-exact). No real names, ever.
- `TESTING.md` has `## Phase 1 — Shell, store, roster import` with sections through `### WO-1.10` (line
  619). Leave earlier sections' open steps alone. Add `### WO-1.11 — Re-import reconciles on ids` after
  WO-1.10's section.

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

- Your report: `.claude/dispatch/WO-1.11-result.md`. Say what you built, file by file; the name-matching
  decision and where you recorded it; where the class-name rule lives and every caller; each Acceptance
  line with what you ran or opened to check it; what you could not check and why; and anything you left
  or doubted. Tick a line in the phase file only if you genuinely checked it; never tick a 👤 line.
- `TESTING.md`: `### WO-1.11 — Re-import reconciles on ids` under `## Phase 1 — Shell, store, roster
  import`, with the hand-run steps, each naming its device and browser.

# Brief: WO-1.13 — A + for a new class, filled by import or by hand

Dispatched 2026-12-14 by the wo-orchestrator. Build exactly this work order, nothing else.

## 1. The work order, quoted in full from `plans/work-orders/phase-1-shell-store-roster.md`

## WO-1.13 — A + for a new class, filled by import or by hand

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · **Depends on** WO-1.11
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


Note: this work order has no **Out of scope** section of its own. Treat the boundaries it states as
the fence: **renaming a class is not in scope**; **adding a student after the class's first print is
Phase 6**; prints themselves do not exist until Phase 3 (a test writes one through the store).

## 2. Read first

- `CLAUDE.md` (the repo root) — the rules for core vs shell, student data, addresses and the CSP.
- `plans/work-orders/README.md` § The pipeline.
- `plans/work-orders/phase-1-shell-store-roster.md` — the header and ordering rules, and WO-1.9, WO-1.10,
  WO-1.11, WO-1.12 and WO-1.14 (the work you are building on).
- `plans/ROADMAP.md` Phase 1, the box "**A class made by hand**".
- `docs/data-model.md` § The standalone's year document.
- `docs/core-contract.md` (§ 5: which folder code belongs in).
- `docs/qr-spec.md` § 1 (what an id may contain).
- `design/RULES.md`, `design/tokens.json`, and `design/style-guide.html` for the dialog, button, tab and
  empty-state specimens.
- The code you extend:
  - `app/shell/class-name.js` — **WO-1.11's one class-name rule.** Its header already names WO-1.13's +
    as a caller. Call it; never copy it.
  - `app/shell/roster.js`, `app/shell/roster-csv.js` — WO-1.9's import and the Roster screen.
  - `app/shell/roster-reconcile.js` — WO-1.11's `planReconcile` / `applyReconcile` and `canMint`.
  - `app/shell/roster-id-edit.js`, `app/shell/ids.js` — WO-1.10's and WO-1.8's id rules and the
    first-print lock (how "a student is in `prints`" is already read).
  - `app/shell/roster-planbook.js` — WO-1.12's import, for how it plugs into the same reconcile.
  - `app/shell/modal.js`, `app/shell/nav.js`, `app/index.html`, `app/sw.js` (shell cache version).
  - Tests: `tools/tests/roster-csv.test.mjs`, `roster-reconcile.test.mjs`, `class-name.test.mjs`,
    `roster-id-edit.test.mjs`, `html-ids.test.mjs`, `addresses.test.mjs`, `headers.test.mjs`.
- The mockup's class tabs in `mockups/`.
- **Planbook's add-class control** in its class tabs: `github.com/wildbil2me/planbook`, `src/` (there is no
  local clone; read it on GitHub if you need it). Lift the shape, not a redesign.
- rubricPrint field-tested decisions: `c:\dev\hwg-rubricPrint\docs\decisions.md` (§16, never a default
  roster).

## 3. The state you start from

- Last commit: `9283683 WO-1.12: import from a Planbook year backup` on `main`. Tree clean.
- WO-1.1 through WO-1.12 and WO-1.14 are all ✅ DONE.
- Carried over to this work order from earlier verdicts (read `.claude/dispatch/WO-1.11-verdict.md`
  and `WO-1.14-verdict.md`):
  - **`canMint` and empty classes.** `planReconcile`'s `canMint` is `roster.length === 0`. WO-1.11's
    verifier noted WO-1.13's empty classes are the first place it comes into play. WO-1.14 made
    `roster-csv.js`'s `emptyCellMints` and `codesToMake` both ask `canMint`. An import into an empty
    class made by the + must behave as a first import (codes made for empty id cells); an import into a
    class that has students (some added by hand) is WO-1.11's re-import.
  - **A no-id file that renames the class** ("settle with WO-1.13"): under "match on ids only, never
    names" a no-id file naming a different class is a new class. When importing into a fixed class
    (this work order), the file's class column is not imported, so that case cannot arise on this path.
    Say in your report how your import-into-this-class path handles it.
  - WO-1.14 added `tools/tests/html-ids.test.mjs`: every new `id` in `app/index.html` must be unique.
  - Any new place that sends or navigates to an address must be listed in
    `tools/tests/addresses.test.mjs`.
  - WO-1.12's verifier noted (outside its scope) the page is wider than the screen at 375px
    (`#classTabs` and the Roster table). Adding a + to the tabs touches `#classTabs`; do not make it
    worse, and say in your report what you saw.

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

- Your report: `.claude/dispatch/WO-1.13-result.md` — what you built, file by file; each Acceptance line
  with the command or file that proves it; anything you could not check; anything you noticed outside
  scope and left alone.
- `TESTING.md`: add `### WO-1.13 — A + for a new class, filled by import or by hand` under § Phase 1,
  after the WO-1.12 section, in the shape the other sections use. Tick only lines you genuinely checked;
  never a 👤 line.
- Do not edit the work order's Status or Acceptance boxes in the phase file, `ROADMAP.md` or
  `CHANGELOG.md`; the orchestrator handles those on the owner's say-so.

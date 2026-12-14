# WO-1.10 brief — An id typed by hand, locked at first print

Dispatched 2026-12-14 by the wo-orchestrator. Build this one work order and nothing else.

## 1. The work order, quoted in full from `plans/work-orders/phase-1-shell-store-roster.md`

## WO-1.10 — An id typed by hand, locked at first print

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · 🚩 · **Depends on** WO-1.9
**Closes roadmap** Phase 1 → "🚩 **Student ids**: the app's own codes, never school-issued…"

**Why it exists.** The owner's rule (2026-12-13): Planbook or the CSV first, then a random code, and the
teacher may override any of them by hand. **Until the first print.** After that the id is on paper, and a
changed id would make that sheet unreadable (rubricPrint §21).

**Deliverables**
- On the Roster screen, edit a student's id: checked by WO-1.8's rules and against every id in the year,
  saved with `idFrom: "manual"`.
- **Locked once printed**: a student with any copy in the `portfolios` block's `prints` cannot be edited,
  and the field says why. *(No prints exist until Phase 3, so the test writes one through the store.)*
- Overriding a Planbook `s_…` id warns that the student will no longer reconcile with Planbook
  (core-contract.md decision 3).

**Acceptance**
- [ ] An edited id that passes the rules is saved, with `idFrom: "manual"`.
- [ ] An invalid or clashing id is refused by name and nothing is saved.
- [ ] With a print record holding that student, the id cannot be edited, and the screen says it is
      already on paper.
- [ ] Editing a Planbook id shows the warning before saving.

---

**Notes from the orchestrator (not part of the work order):**

- WO-1.10 has **no Out of scope paragraph**. Read it as bounded by its Deliverables, and by its neighbours:
  re-import reconciling on ids is WO-1.11, Planbook-backup import is WO-1.12, a + for a new class is
  WO-1.13, and printing (which creates real `prints`) is Phase 3. Do not build any of them. Do not add
  editing of names, classes or folders: only the id.
- The roadmap box this closes lists more than this work order builds (random codes, the qr-spec check,
  collisions refused on import). Those landed in WO-1.8 and WO-1.9. Do not re-implement them; reuse them.
- Both phase ordering rules (WO-1.7 and WO-1.5 before WO-1.9 and after) are met. Student names are on the
  page, so the Content Security Policy and the no-student-data-in-addresses rule bind in full: no inline
  script or handler, and no name or id in any path, query string or fragment (an edit dialog opened by
  `#edit=<id>` is exactly what is forbidden).

## 2. Read first

- `CLAUDE.md` (project root), all of it, especially § Student data stays out of the repo and § The Content
  Security Policy.
- `plans/work-orders/phase-1-shell-store-roster.md`: the phase preamble (lines 1–47), WO-1.9 (line 380,
  what you build on) and WO-1.10. Read WO-1.11 only to know what you must **not** build.
- `plans/ROADMAP.md` Phase 1: the box at line 251 ("🚩 **Student ids**…").
- `docs/data-model.md`: § The block (`prints[].copies[].studentId`, around line 39; prints are
  append-only history) and § The standalone's year document (around lines 175–215: the student record,
  `idFrom` values `"planbook" | "csv" | "random" | "manual"`, the override rule, "permanent from the
  student's first print", "Overriding a Planbook `s_…` warns").
- `docs/core-contract.md` decision 3 (around line 201) and § 2a, § 4, § 5 (where code lives).
- `docs/qr-spec.md` § 1: what an id may contain.
- rubricPrint (`c:\dev\hwg-rubricPrint`): `docs/decisions.md` § 21 (line 432), "A student ID is permanent
  the moment it is printed", and § 15 for collisions.
- `app/core/logic/ids.js` and `app/shell/ids.js` (WO-1.8): the id check. **Use it; do not write a second id
  rule.**
- `app/shell/roster.js`, `app/shell/roster-csv.js` (WO-1.9): the Roster screen, its table, the `ID_FROM`
  labels (~line 73), and how the import checks for `roster_id_collision` against the year. Reuse the
  collision check rather than copying it.
- `app/shell/year-document.js`, `app/shell/store.js` (WO-1.6): how the year document is read and written,
  and where the `portfolios` block and its `prints` live. A refusal must leave the document unchanged.
- `app/shell/modal.js`, `app/shell/live-region.js`, `app/shell/shell.css`, `app/index.html` (the Roster
  panel), `app/sw.js` (the precache list and the hand-bumped `CACHE`, currently `portfolios-shell-v6`; read
  its header comment: a changed shell file needs the bump).
- The style book: `design/RULES.md` (start here), `design/tokens.json`, `design/style-guide.html` for the
  form field, its error and help text, the confirm/warning dialog and a disabled or read-only field.
- `mockups/interface.html` § ROSTER (around line 820), if it shows an edit affordance.
- Test style: `tools/test.mjs`, `tools/check-core.mjs`, `tools/tests/roster-csv.test.mjs`,
  `tools/tests/store.test.mjs`, `tools/tests/ids.test.mjs` (`node:assert`, plain functions), and
  `tools/tests/addresses.test.mjs` + `tools/tests/headers.test.mjs` (a new place that sends or navigates to
  an address must be listed there).
- Planbook (`github.com/wildbil2me/planbook`, Apache 2.0, same owner; not cloned locally): lift if it already
  has an inline-edit-with-validation pattern for a student field; fetch with `gh api` or WebFetch on the raw
  file. Optional.

## 3. The state it starts from

- Last commit: `69c7a06 Move WO-1.13 behind WO-1.10-1.12, a Dec 23 deferral candidate`. Tree clean apart
  from `.claude/dispatch/`. WO-1.1 through WO-1.9 are ✅ DONE.
- WO-1.9 left the Roster screen (`app/shell/roster.js`): classes as tabs, a students table with name, id,
  folder and "how the id was set" (from `idFrom`), and the CSV import dialog (`app/shell/roster-csv.js`,
  `app/shell/csv.js`). There is no way to edit an id yet.
- WO-1.8 left `app/core/logic/ids.js` (the qr-spec § 1 check, reasons `empty`, `bad_character`,
  `too_long`) and `app/shell/ids.js` (6-character random codes, avoiding taken codes).
- No prints exist anywhere in the app until Phase 3. The lock is tested by writing a print record (a job
  with `copies: [{ studentId }]`) into the `portfolios` block through the store, as the work order says.
  Do not build any print feature to produce one.
- Fictional fixtures: `data/samples/portfolios-2026-2027-sample-backup.json` (Sample Block A and B, 4
  students) and `data/samples/planbook-shaped-backup.json`, plus the WO-1.9 roster CSVs. If you need a
  fixture with a Planbook `s_…` student or a print record for the hand-run checks, add a fictional one to
  `data/samples/` (and its `README.md`); `.gitattributes` keeps those byte-exact.
- `TESTING.md` has `## Phase 1 — Shell, store, roster import` with sections through `### WO-1.9` (line
  520), whose steps 5–8 (laptop export, iPad) are still open; leave them alone. Add
  `### WO-1.10 — An id typed by hand, locked at first print` after it.
- A new shell file goes in `app/sw.js`'s precache list, and any changed shell file needs `CACHE` bumped
  (`tools/tests/sw.test.mjs` checks this against origin/main).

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

- Your report: `.claude/dispatch/WO-1.10-result.md`. Say what you built, file by file; each Acceptance line
  with what you ran or opened to check it; what you could not check and why; and anything you left or
  doubted. Tick a line in the phase file only if you genuinely checked it; never tick a 👤 line.
- `TESTING.md`: `### WO-1.10 — An id typed by hand, locked at first print` under `## Phase 1 — Shell,
  store, roster import`, with the hand-run steps, each naming its device and browser.

## 6. Resume note (added 2026-12-14 by the wo-orchestrator)

The first implementer run was cut off by an API rate limit before it wrote a report. It left part-built
work on disk, uncommitted: changes to `app/index.html`, `app/shell/roster-csv.js`, `app/shell/roster.js`,
`app/shell/shell.css`, `app/shell/shell.js`, `app/sw.js`, and new files `app/shell/roster-id-edit.js`,
`tools/tests/roster-id-edit.test.mjs`, `data/samples/portfolios-2025-2026-id-edit-backup.json`.
**Continue from that work; do not discard or restart it.** Read it first (`git status --short`,
`git diff`), judge what is finished and what is not, finish the work order, run `node tools/test.mjs` and
the conformance check, add the `TESTING.md` section (and the `data/samples/README.md` entry for the new
fixture, if missing), and write the report. Nothing in `TESTING.md` or the result file exists yet.

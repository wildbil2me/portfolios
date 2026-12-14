# WO-1.9 brief — CSV import and the Roster screen

Dispatched 2026-12-14 by the wo-orchestrator. Build this one work order and nothing else.

## 1. The work order, quoted in full from `plans/work-orders/phase-1-shell-store-roster.md`

## WO-1.9 — CSV import and the Roster screen

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** L · 🚩 · **Depends on** WO-1.5, WO-1.7, WO-1.8
**Closes roadmap** Phase 1 → "**CSV import**: columns matched on their headers and the match shown on
screen…" and "Never a default roster: with nothing imported, the app says so and offers the import…"

**Why it exists.** The CSV is the standalone's roster source (DESIGN.md § The standalone's roster). A wrong
column guess puts a name on the wrong sheet, so the match is shown before anything is saved (rubricPrint §8,
§6: the app proposes, a person confirms). And a missing roster must say so: rubricPrint §16 found that a
real class split against a sample roster fails silently and looks like a scanner fault.

**Reference:** rubricPrint §8, §15, §16, §21 and its CSV reader; Planbook's `src/roster-import.js` for a
quote-aware parser and the confirm-before-save flow; the mockup's Roster screen.

**Deliverables**
- `app/shell/csv.js`: a quote-aware parser (`"Adeyemi, Joy"` is one field; doubled quotes; CRLF and LF;
  a UTF-8 byte-order mark). Pure, with Node tests.
- Header matching for first name, last name, a single full-name column (`Last, First`), class, student id
  and folder (a link or an id; the folder id is extracted from a link). **The match is shown on screen**,
  each column against what it was read as, and the teacher can change any match before saving.
- A class column, or **one class per file** (the teacher names the class).
- Ids by data-model.md's preference: the CSV's id column when present, checked by WO-1.8's rules.
  Otherwise **random codes, generated as a confirmed act**: the screen says how many will be made and why,
  and nothing is minted until the teacher confirms. `idFrom` recorded on every student.
- Refusals by name, and **nothing saved** on any of them: an id that fails qr-spec § 1, ids that clash
  within the file or with the year (`roster_id_collision`), a row with no name.
- The **Roster screen**: classes as tabs, students in a table with name, id, folder (or "no folder yet")
  and how the id was set.
- **Never a default roster**: with nothing imported, every screen says so and offers the import. There is
  no sample class in the app. *(Phase 8's practice class is a file the teacher imports deliberately.)*
- Fictional fixtures in `data/samples/`, never a real roster (CLAUDE.md § Student data).

**Out of scope** — re-importing over an existing class (WO-1.11), editing an id (WO-1.10), Drive folders
(Phase 2: the folder column only stores what the file holds).

**Acceptance**
- [ ] Node tests: quotes, commas in names, CRLF, a byte-order mark, an empty trailing line, a missing column.
- [ ] Each header variant in the fixtures is matched, and the match is on screen before anything is saved.
- [ ] A file without an id column shows the count of codes to be generated, and mints them only on confirm.
- [ ] Each refusal above leaves the year document unchanged, and the message names the row and the id.
- [ ] With nothing imported, the app says so on every screen and offers the import.
- [ ] A folder link in the CSV is stored as its folder id; a malformed one is named, not stored.

**Traps** — Don't guess a column silently, even a "certain" one: show every match. And don't let the
importer invent sequential ids, as rubricPrint's once did with `1001 + i`: two sections then number
themselves from 1001 (rubricPrint §15, §21).

The phase's ordering rules (phase file lines 11–17) apply and are met: WO-1.7 (backup and restore) and
WO-1.5 (security headers) are both ✅ DONE. This is **the first work order that puts student names in a
page**, so the Content Security Policy and the no-student-data-in-addresses rule (CLAUDE.md) bind it in
full: no inline script or handler, and no name or id in any path, query string or fragment (a tab or a
row selected by name in the URL hash is exactly the thing forbidden).

## 2. Read first

- `CLAUDE.md` (project root), all of it, especially § Student data stays out of the repo and § The Content
  Security Policy.
- `plans/work-orders/phase-1-shell-store-roster.md`: the phase preamble (lines 1–43) and WO-1.9 above. Read
  WO-1.10 and WO-1.11 only to know what you must **not** build.
- `plans/ROADMAP.md` Phase 1: the two boxes this closes ("**CSV import**…" and "Never a default roster…").
- `docs/DESIGN.md` § Direction, § The standalone's roster: CSV (around line 56) and § Data: the roster
  spreadsheet (around line 153).
- `docs/data-model.md` § The standalone's year document (around line 157): the student record, `idFrom`,
  the id preference order, the code alphabet.
- `docs/qr-spec.md` § 1 (what an id may contain) and `docs/core-contract.md` § 2a, § 4, § 5 (where code lives;
  the core never imports a roster source).
- `app/core/logic/ids.js` and `app/shell/ids.js` (WO-1.8): the id check and the code generator. Use them;
  do not write a second id rule.
- `app/shell/year-document.js`, `app/shell/store.js`, `app/shell/backup.js` (WO-1.6/1.7): how the year
  document is read and written. A refusal must leave it unchanged.
- `app/shell/nav.js`, `app/shell/shell.js`, `app/index.html` (the Roster panel at around line 162, the
  class-tab comment at around line 68), `app/shell/shell.css`, `app/shell/modal.js`.
- `app/shell/README.md` and `app/core/logic/README.md`: what belongs in each folder.
- `mockups/interface.html` § ROSTER (around line 820): the Roster screen to build.
- The style book: `design/RULES.md` (start here), `design/tokens.json`, `design/style-guide.html` for the
  table, tabs, form and confirm components.
- rubricPrint (`c:\dev\hwg-rubricPrint`): `docs/decisions.md` § 6 (line 89), § 8 (118), § 15 (208), § 16
  (259), § 21 (432); its CSV reader `app/app.js` `parseCsv` (line 1688) and `parseRosterCsv` (line 1720);
  its column-check mockup `mockups/parts/ColumnCheck.body.html`.
- Planbook (`github.com/wildbil2me/planbook`, Apache 2.0, same owner; not cloned locally):
  `src/roster-import.js` for the quote-aware parser and the confirm-before-save flow, and the work order that
  built it under `plans/work-orders/`. Lifting is the default; fetch with `gh api` or WebFetch on the raw
  file.
- Test style: `tools/test.mjs`, `tools/check-core.mjs`, `tools/tests/ids.test.mjs` (`node:assert`, plain
  functions), and `tools/tests/addresses.test.mjs` + `tools/tests/headers.test.mjs` (a new place that sends
  or navigates to an address must be listed there, with why it carries no student data).

## 3. The state it starts from

- Last commit: `d9a34e2 WO-1.8: the id rules, in code`. Tree clean apart from `.claude/dispatch/`.
- WO-1.8 left `app/core/logic/ids.js` (the qr-spec § 1 check, with reasons `empty`, `bad_character`,
  `too_long`) and `app/shell/ids.js` (6-character student codes from `crypto.getRandomValues`, avoiding
  taken codes). No CSV, header-matching or Roster code exists yet.
- WO-1.3 left the frame: the class strip shows *All classes* and "No classes yet."; there are no class tabs
  until a roster exists (`app/index.html` ~68, `app/shell/shell.js` ~47). `app/shell/nav.js` (~15–43) notes
  that with no roster only Assignments and File a scan can be reached, and that **WO-1.9 owns what an empty
  app says and offers**. The Roster panel exists in `index.html` (~162) as a placeholder.
- WO-1.6/1.7 left the year document store, school years, and backup/restore. The fictional sample backup
  `data/samples/portfolios-2026-2027-sample-backup.json` restores *Sample Block A* and *Sample Block B* with
  4 students, which no screen lists yet. The Roster screen should list them after a restore.
- `TESTING.md` carries two checks deferred to this work order: § WO-1.3 step 2 (a class tab's 44px target,
  "checked again at that sitting") and § WO-1.6 (around line 389, a check that "waits for the roster").
  Fold them into your 👤 steps where they apply.
- `TESTING.md` has `## Phase 1 — Shell, store, roster import` with sections through `### WO-1.8`; add
  `### WO-1.9 — CSV import and the Roster screen` after it.
- `app/sw.js` holds the precache list; a new shell file must be added there (WO-1.8 did the same).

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

- Your report: `.claude/dispatch/WO-1.9-result.md`. Say what you built, file by file; each Acceptance line
  with what you ran or opened to check it; what you could not check and why; and anything you left or
  doubted. Tick a line in the phase file only if you genuinely checked it; never tick a 👤 line.
- `TESTING.md`: `### WO-1.9 — CSV import and the Roster screen` under `## Phase 1 — Shell, store, roster
  import`, with the hand-run steps, each naming its device and browser.

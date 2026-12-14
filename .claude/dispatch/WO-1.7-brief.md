# Brief — WO-1.7, Backup and restore

Orchestrator, 2026-12-14. You are the implementer for exactly this one work order. Build it, write its
`TESTING.md` section and an honest report. Do not commit, push, or edit the work order's Status, its
Acceptance boxes, `plans/ROADMAP.md` or `CHANGELOG.md`.

## 1. The work order, quoted in full

From `plans/work-orders/phase-1-shell-store-roster.md`:

> ## WO-1.7 — Backup and restore
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-1.6
> **Blocks** WO-1.9 and every work order after it
> **Closes roadmap** Phase 1 → "**Backup: one-click JSON download of the record**…" and "**Restore: drop a
> backup file**…"
>
> **Why it exists.** **This is the gate for the phase.** A file the teacher holds is the only recovery path
> that survives eviction, a wiped browser and a dead laptop. The record cannot be rebuilt from a roster. Its
> filings can be partly recovered from Drive's tags (ROADMAP Phase 5), but its prints and its folder mapping
> cannot. The ROADMAP's Ship 1 criterion "The record recoverable" asks for both directions proven before the
> first real filing.
>
> **Reference:** Planbook WO-1.5 and `src/backup.js`. data-model.md § The standalone's year document,
> **Backup nag**: any student, any `folderId`, any print, any filing.
>
> **Deliverables**
> - One-click download of the year document as JSON; the file name carries the year and the date.
> - The last-backup time in `portfolios_` (a UI fact, not student data), and a nag when it is more than
>   7 days old **and** the document holds something to lose.
> - Restore from a file input and a drop target, with a confirmation that **names what is replaced**: the
>   year, class and student counts, prints and filings, and the date of each side, before anything changes.
> - Build, validate, then swap. A refused file ends with "Nothing on this computer has been changed"
>   (rubricPrint §26).
> - The backup screen says plainly what the file holds: student names, ids and Drive folder ids, and the
>   print and filing history.
> - **Recognition by `docId` and shape**, and refusal by name of a **Planbook** backup dropped here. That is
>   WO-1.12's import, a different act. rubricPrint §26's detection-order lesson: check for our own format first.
>
> **Out of scope** — automatic scheduled backups (no background execution exists), Drive.
>
> **Acceptance**
> - [ ] Download → clear site data → restore: the document comes back identical in content (`rev` and
>       `updatedAt` move by design).
> - [ ] The confirmation names both sides with counts before anything is replaced; Cancel leaves the
>       document untouched.
> - [ ] A malformed file, a non-Portfolios JSON file and a Planbook backup are each refused with their own
>       message, and nothing half-applies.
> - [ ] A backup from a newer `schemaVersion` is refused, not half-loaded.
> - [ ] The nag appears past 7 days on a document with something to lose, stays down on an empty one, and
>       clears on a download.
> - [ ] 👤 A real download lands in the laptop's Downloads and restores from there.
>
> **Traps** — Restore is the most destructive act in the app. Never restore into the open document in place.

The roadmap boxes it closes (`plans/ROADMAP.md` Phase 1), quoted:

> - [ ] 🚩 **Backup: one-click JSON download of the record**, and a nag when it is more than 7 days old and
>       holds something to lose.
> - [ ] 🚩 **Restore: drop a backup file**, with a confirmation naming what is replaced.
>       *Nothing that writes the record lands before this works.*

Phase-file ordering rule 1 names this work order: **"WO-1.7 (backup and restore) lands before WO-1.9 and
everything after it. No feature that writes student data ships before the path that gets it back out."**
So nothing in the UI may add a class or student here either. Documents with students, folders, prints and
filings for testing come from fictional fixtures (or are written through the store from the console/tests),
never from a new UI path.

## 2. Read first

- `c:\dev\portfolios\CLAUDE.md` (§ Student data stays out of the repo; § No student data in any web
  address: a backup download's file name and any `blob:` URL must carry no student data, and
  `tools/tests/addresses.test.mjs` will fail on any new address-sending site until you read and list it;
  § The Content Security Policy: no inline scripts or handlers; § A served app; § Design).
- `c:\dev\portfolios\docs\data-model.md` § The standalone's year document (the shape, the **Backup nag**
  rule, the `localStorage` rule) and § The block (`prints`, `filings`: what "prints and filings" count).
- `c:\dev\portfolios\docs\core-contract.md` § 2c and § 5 (backup/restore is shell code, `app/shell/`).
- `c:\dev\portfolios\plans\ROADMAP.md` Phase 1 and § What "Ship 1" means ("The record recoverable").
- `c:\dev\hwg-rubricPrint\docs\decisions.md` **§26** (import replaces a whole year: both sides counted,
  offer to export what is about to be replaced, build-validate-swap, "Nothing on this computer has been
  changed", detection order) and §18 (what a Planbook backup is).
- The fictional Planbook sample to refuse by name: `c:\dev\hwg-rubricPrint\data\planbook-sample-backup.json`
  (fictional; still, do not copy it whole into the repo if a small hand-made Planbook-shaped fixture will do).
- Planbook, the source to lift from (no local checkout; read on GitHub, Apache 2.0, same owner, lifting is
  the default): `https://github.com/wildbil2me/planbook` — `src/backup.js`, and the parts of `src/store.js`
  WO-1.6 deliberately did not lift (`restoreDocument`, `hasSomethingToLose`, `untouchedYear`), and Planbook's
  WO-1.5 under `plans/work-orders/` for its traps. Say in your report what you lifted from which file.
- `design/RULES.md` and `design/style-guide.html` for every visible element (a file input, a drop target,
  a confirmation modal, a banner/nag).

## 3. Starting state

- Last commit: `8c5704a WO-1.6: done after the owner's iPad run`. Tree clean. WO-1.1 to WO-1.6 are done.
- What WO-1.6 left that this touches (from `.claude/dispatch/WO-1.6-result.md`):
  - `app/shell/store.js`: `createStore(deps)` (save loop, years, `store.core` read/update),
    `flushWhenHidden`, `indexedDbBackend()`. **It is the only file in `app/` that names `indexedDB`**,
    enforced by a test in `tools/tests/store.test.mjs`. Restore's swap therefore belongs in the store
    (or goes through it), not in a new file that opens IndexedDB.
  - `app/shell/year-document.js`: pure `newYearDocument`, `localStamp`, the school-year functions, the
    empty `MIGRATIONS` and `migrateDocument` (with three refusals lifted from Planbook). Validation of a
    restored file should reuse this ladder, so a newer `schemaVersion` is refused in one place.
  - `app/shell/shell.js` creates and exports the single `store`; console access is
    `const { store } = await import('/shell/shell.js')`. Nothing goes on `window` for testing.
  - `app/shell/prefs.js`: a whitelist of declared `portfolios_` keys, with checks; `tools/tests/prefs.test.mjs`
    asserts the whitelist (now four keys). The last-backup time is a new declared key there, and that test
    must be updated to match.
  - `app/sw.js`: `SHELL` list and `CACHE` name (`portfolios-shell-v3`). A new shell file must be added to
    `SHELL` and the cache name bumped (`tools/tests/sw.test.mjs` checks this).
  - Conventions set by WO-1.6: stateful shell services are factories with dependencies handed in and are
    tested in Node with fakes; lists use the style book's `.row` grammar built with `createElement` and
    `textContent`.
  - WO-1.6 declined a "something to lose" count: it is this work order's.
- The four screens are Print, File a scan, Assignments, Roster (WO-1.3). The work order does not say where
  the backup screen lives; decide, and record the decision in your report.

## 4. Standing constraints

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

- Your report: `c:\dev\portfolios\.claude\dispatch\WO-1.7-result.md`. Cover: every Acceptance line with
  the command you ran (or the browser steps) and its output; files changed; what you lifted from which
  Planbook file; decisions the work order did not settle; what you declined; and a draft `CHANGELOG.md`
  entry.
- `TESTING.md`: add `### WO-1.7 — Backup and restore` under `## Phase 1 — Shell, store, roster import`,
  after WO-1.6, with the Acceptance lines, your evidence, and the 👤 line written as hand-run steps for the
  owner on the laptop (Chrome, live site or localhost; name which). Tick only what you actually ran; never
  tick the 👤 line.
- Run the conformance check from the style book repo (`node tools/conformance.mjs c:\dev\portfolios`, from
  `c:\dev\edu-style-guide` or wherever `design/` says it came from) and `node tools/test.mjs`, and quote
  both results.

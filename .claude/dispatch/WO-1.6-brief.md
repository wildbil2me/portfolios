# Brief — WO-1.6

Dispatched 2026-12-14 by the wo-orchestrator. Build this one work order, write its `TESTING.md` section and
an honest report. Never commit.

## 1. The work order, quoted in full

From `plans/work-orders/phase-1-shell-store-roster.md`:

> ## WO-1.6 — The year document store
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-1.4
> **Closes roadmap** Phase 1 → "Store: IndexedDB, one record per school year; `rev` on save…"
>
> **Why it exists.** The standalone's year document is its roster source and its record store
> (data-model.md). It is shaped like Planbook's so that moving a class across is a translation of ids, not of
> structure, and it implements the contract's two-function store (core-contract.md § 2c), so the core writes
> its block the same way in both forms.
>
> **Reference:** Planbook WO-1.4 and `src/store.js`, **without** the Drive sync parts; data-model.md
> § The standalone's year document.
>
> **Deliverables**
> - `app/shell/store.js`: one IndexedDB object store, one record per school year, the whole document as one
>   value. `newYearDocument()` produces exactly data-model.md's shape: `schemaVersion: 1`, `docId`, `year`,
>   `rev`, `updatedAt`, empty `classes`, `students` and `assignments`, and **no `portfolios` key** (absent
>   until the core's first write).
> - `update(mutate)` with a debounced save, a flush on `visibilitychange`, `rev` bumped exactly once per save.
> - The contract's store for the core: `read()` returns the `portfolios` block or `null`; `update(fn)`
>   creates the block if absent, then hands it to `fn`.
> - A migration ladder keyed on `schemaVersion`: empty, present so the first migration is not a refactor.
> - The save chip wired to real save state, the error state included.
> - Year handling: open the current school year, create the next one. Nothing assumes a fixed class list.
>
> **Out of scope** — Drive, sync, backup (WO-1.7).
>
> **Acceptance**
> - [ ] A change persists across a reload and, 👤 on the iPad, across a force-quit and relaunch of the
>       installed app.
> - [ ] `rev` rises by exactly one per save; two edits inside the debounce window are one save and one `rev`.
> - [ ] A save failure shows the error state and is never silently swallowed.
> - [ ] `store.read()` returns `null` on a fresh year; after one `store.update()`, the document has a
>       `portfolios` block and nothing else changed shape.
> - [ ] Two school years coexist, and switching shows the right one.
>
> **Traps** — Don't split the document across object stores "for efficiency": one document is what keeps
> backup, restore and a future sync simple (Planbook `src/store.js`, its opening comment). Never keep a copy of
> the block across an `await` in a caller: the contract requires every read-modify-write inside one `update`.

Phase-file ordering rules: neither names WO-1.6 directly, but rule 1 bears on it: **"WO-1.7 (backup and
restore) lands before WO-1.9 and everything after it. No feature that writes student data ships before the
path that gets it back out."** This work order builds the store, not a feature that writes student data:
nothing it ships may put a student into the document from the UI.

The roadmap box it closes (`plans/ROADMAP.md` Phase 1), quoted:

> - [ ] 🚩 Store: IndexedDB, one record per school year; `rev` on save. Implements the contract's store
>       interface.

## 2. Read first

- `c:\dev\portfolios\CLAUDE.md` (§ Layout: the store belongs in `app/shell/`; § Student data stays out of
  the repo; § A served app).
- `c:\dev\portfolios\docs\data-model.md` § The standalone's year document (the exact shape, and the
  `localStorage` rule: UI preferences only) and § Conventions.
- `c:\dev\portfolios\docs\core-contract.md` § 2c (the two-function store), § 4 (rules either side can break)
  and § 5 (where code lives).
- `c:\dev\portfolios\plans\ROADMAP.md` Phase 1.
- `c:\dev\portfolios\app\shell\README.md` (IndexedDB belongs here) and `app/core/logic/README.md` (the core
  touches no storage).
- Planbook, the source to lift from (no local checkout; read on GitHub, Apache 2.0, same owner, lifting is
  the default): `https://github.com/wildbil2me/planbook` — `src/store.js` (its opening comment on one
  document, its `update(mutate)`, debounce, `rev`, `visibilitychange` flush, migration ladder, error
  handling) **without the Drive sync parts**, and the Planbook work order that built it (WO-1.4 under
  `plans/work-orders/`) for its traps. Say in your report what you lifted from which file.

## 3. Starting state

- Last commit: `da7a98d WO-1.5: done after the owner's live-site sitting`. Tree clean. WO-1.1 to WO-1.5 are
  done.
- `app/shell/save-indicator.js` (WO-1.3) is the chip, with the style book's five states (CHIP-03) and
  `announce()` on error/retry (CHIP-04). It is driven today only by a console stub:
  `app/shell/shell.js` ~line 189, `window.portfoliosStub = { saveCycle: demoSaveCycle }`, commented "until
  WO-1.6 wires the store and deletes this line". Wire the chip to real save state and remove the stub (and
  `demoSaveCycle` if nothing else uses it).
- `app/shell/shell.js` exports `setClasses(list)` (~line 138), "the door the store will call (WO-1.6), with
  the year document's classes". Call it from the store's loaded document. Classes stay empty: this work
  order adds no class or student from the UI.
- `app/shell/prefs.js` is the only code allowed to touch `localStorage` (UI preferences only, and it refuses
  data-shaped keys). If the selected school year is remembered across launches, that is a UI preference and
  goes through `prefs.js`; the document itself never goes to `localStorage`.
- **Year handling** ("open the current school year, create the next one") has no UI yet. Decide where the
  year shows and how the teacher creates and switches to the next one, using style-book components only
  (`design/RULES.md`, `design/style-guide.html`); keep it minimal and say what you chose. Decide and document
  how "the current school year" is computed (e.g. the year rolls over on a fixed month) and test it as a pure
  function.
- `app/sw.js`: "THE CACHE OWNS THE SHELL; INDEXEDDB OWNS THE DATA" — never cache the year document. `SHELL`
  is a hand-maintained list and `CACHE` a hand-bumped string; `tools/tests/sw.test.mjs` fails when a shipped
  file under `app/` is not on `SHELL`, or a shell file changed against `origin/main` without `CACHE` going
  up. Add `store.js` (and any new file) to `SHELL` and bump `CACHE`.
- The CSP in `app/_headers` (WO-1.5) refuses inline scripts and styles; `tools/tests/headers.test.mjs` and
  `tools/tests/addresses.test.mjs` guard it. IndexedDB needs no CSP change. Any new place that sends or
  navigates to an address must be read and listed in `addresses.test.mjs` (there should be none).
- **Testing IndexedDB without a dependency.** Node has no IndexedDB. Keep the debounce/`rev`/shape/migration
  logic testable with `node:assert` (e.g. a pure document module, or a store that takes its backing
  persistence and timer as parameters, with a tiny in-memory fake in the test) so `node tools/test.mjs`
  proves the `rev`, debounce, shape, `read()`/`update()` and two-year lines. Prove persistence across a
  reload and the error state in a real browser at http://localhost:5178 (`node tools/serve.mjs`), and give
  the verifier a way to do it too (console steps in `TESTING.md`, or a fault-injection hook that is
  harmless in production; say which). Whatever you expose on `window` for testing, say why and keep it out
  of the core.
- The force-quit-and-relaunch half of Acceptance line 1 is 👤 on the iPad: write it into `TESTING.md` as a
  hand-run step and do not tick it.
- Conformance is run from the style-book repo:
  `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`. 0 violations at
  WO-1.5. Do not leave new warnings in files you write.
- `TESTING.md` has `## Phase 1 — Shell, store, roster import` with `### WO-1.1` to `### WO-1.5`; add yours
  after them. Do not add a `CHANGELOG.md` entry (the orchestrator drafts it on the owner's say-so).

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

- Your report: `c:\dev\portfolios\.claude\dispatch\WO-1.6-result.md` — what you built, what you lifted from
  which Planbook file, every Acceptance line with the command you ran (or the browser steps) and its output
  as evidence, anything you could not do, and anything you changed outside the Deliverables (e.g. `sw.js`,
  `shell.js`, `index.html`).
- `TESTING.md`: add `### WO-1.6 — The year document store` under `## Phase 1 — Shell, store, roster import`,
  with every 👤 line as a hand-run step naming the device and browser.
- You may tick an Acceptance line in the phase file only if you genuinely checked it. Never tick a 👤 line.
  Do not change the work order's Status field.

# Brief — WO-5.1 A save the core can wait for, and the run's open uploads

Dispatched 2026-12-16 by the wo-orchestrator (`/wo next`, row 13 of `plans/work-orders/run-order.md`).
Rows 1-12 are done except row 8 (WO-2.2), which is `🔨 IN PROGRESS` with only a hand-run line owed (the real
revoke), so it is not a `⬜ NOT STARTED` row and `next` passed over it. No row was skipped as blocked.

## 1. The work order, quoted in full from `plans/work-orders/phase-5-file-to-drive.md`

## WO-5.1 — A save the core can wait for, and the run's open uploads

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · 🚩 · **Depends on** WO-1.18
**Closes roadmap** (no box — the prerequisite the roadmap's note on "🚩 **Record each filing**" names: "an
awaitable write and a core-contract amendment")

**Why it exists.** `store.update(fn)` changes the year in memory and starts an 800 ms timer; it returns before
anything is on disk, and the core cannot wait for it (WO-1.16's Out of scope). For a print record that is
fine. For a filing it is not: a filing must be durable as its upload lands (data-model.md § Filings), and
before an upload starts, its intent must be durable too, so a crash in between leaves a trace to check
against Drive rather than nothing.

**Reference.** `app/shell/store.js` (`update()`, `flush()`, which already resolves when nothing is left
unsaved, and `core`); core-contract.md § 2c; data-model.md § Runs (the one record edited in place).

**Deliverables**
- **The contract's `store.update(fn)` returns a promise** that resolves `true` once a write containing this
  change has landed, and `false` if that write failed (the save chip already shows why). Callers that do not
  need it ignore it, as every caller does today. core-contract.md § 2c says so, and says the module's store
  must give the same promise through Planbook's `update()` (recorded in data-model.md § In Planbook, for
  Phase 7).
- In the standalone, `store.core.update()` schedules as now and resolves through `flush()`; it does not make
  every core write immediate, and the debounce stays for the shell's own edits.
- **The run's open uploads**, in data-model.md § Runs: `run.open`, a list of `{ studentId, assignmentId,
  pages, name, folderId }`, one entry added (and awaited) **before** each upload starts and removed in the
  same save that writes that upload's filing. The run is already the block's one record completed in place,
  so this adds no new kind of edit. A run left `"filing"` with entries in `open` is an interrupted run whose
  open uploads are unknown, and WO-5.7 settles them against Drive.
- `tools/tests/store.test.mjs` grows, with a backend whose `put()` can be held open: the promise does not
  resolve while the write is held, resolves `true` when it lands, `false` when it fails; an edit made during
  a held write is in the next write, and its promise waits for that one.

**Out of scope**
- Any filing code (WO-5.4). Changing how the shell's own edits save.

**Acceptance**
- [ ] `store.core.update()` returns a promise that resolves only after the write holding its change has
      landed, and `false` on a failed write (tests with a held backend).
- [ ] An edit made while a write is in flight resolves only when the following write lands.
- [ ] core-contract.md § 2c and data-model.md § Runs and § In Planbook say what this changed, and why.
- [ ] Every existing caller of `update()` behaves as before (the whole test suite passes unchanged).
- [ ] `node tools/test.mjs` passes.

---

## 2. What to read first

- `CLAUDE.md` (the repo root).
- `plans/work-orders/phase-5-file-to-drive.md`, from the top down to "## Running order": the phase's three
  rules, the "no student data in any web address" paragraph, and **"The open problem this phase opens
  with"** (intent, upload with tags, record the filing, settle open intents on the next load). This work
  order builds the first and the awaitable save under it; WO-5.3, WO-5.4 and WO-5.7 build the rest.
- `app/shell/store.js`, the whole header comment, then `update()`, `schedule()`, `save()`,
  `writeCurrent()`, `flush()`, `hasUnsaved()` and `core` (near the end of `createStore`).
- `tools/tests/store.test.mjs`: the house test style, the fake backend and fake timers it already uses,
  and the `store.core` tests near line 505-540.
- `docs/core-contract.md` § 2c (the two-function store) and § 4 (rules either side can break).
- `docs/data-model.md` § The block, § Filings, § Runs (the one record edited in place) and § In Planbook
  (Phase 7).
- `plans/work-orders/phase-1-shell-store-roster.md` WO-1.16 (its Out of scope is where "the core cannot
  wait for a save" was left open).
- `app/sw.js` header rules 1-2 (the hand-maintained `SHELL` list and the hand-bumped `CACHE`).
- Planbook's store, for the pattern only, if useful: `github.com/wildbil2me/planbook` (its `update(mutate)`
  and flush). Nothing to lift from rubricPrint for this one.

## 3. The state it starts from

- Last commit: `ab5fd45` "WO-4.5: done — quarantine, don't refuse, verified PASS (revised, re-verified)".
  The tree is clean.
- `app/shell/store.js`: `update(mutate)` runs `mutate` synchronously, calls `schedule()` (800 ms debounce
  plus a max-wait timer) and **returns whatever `mutate` returned**; it throws if `mutate` returned a
  promise. `save()` returns `inFlight` while a write is running; `writeCurrent()` resolves `landed`
  (true/false), retries once after a non-conflict failure, and on a conflict drops the window to reader.
  `flush()` awaits any in-flight write, saves, and resolves `!dirty`.
- `store.core.update(fn)` today wraps `update()` and **returns what `fn` returned**.
  `tools/tests/store.test.mjs` line 538 asserts exactly that: `assert.equal(store.core.update((b) =>
  b.runs.length), 1, 'returns what fn returned')`. **This conflicts with the work order**: its deliverable
  makes `store.core.update()` return a promise, while its fourth Acceptance line says "the whole test suite
  passes unchanged". Do not quietly rewrite that assertion. Build what the Deliverables say; if line 538
  has to change, change only that, and name it in your report as a deliberate change to an existing test,
  with why. The verifier will judge it against the Acceptance line; the owner decides.
- Other callers of `store.core.update()`: `tools/tests/roster-id-edit.test.mjs` lines 217 and 253 (they
  ignore the return). No file under `app/` calls `store.core.update()` yet. The shell's own screens call
  `store.update()` (roster-csv.js, roster-folders.js, roster-hand.js, roster-id-edit.js, roster-planbook.js);
  the work order leaves those as they are.
- Be precise about what "resolves `true` once a write containing this change has landed" means against
  `flush()`'s `!dirty`, which answers "is anything left unsaved" rather than "did this change land". For
  example: an earlier change that landed should not resolve `false` because a later edit's write failed.
  Decide what a change whose write failed (and was later carried by a retry or the next write, since the
  document is written whole) resolves to, and whether its promise settles at the failure or waits. Say in
  the report which rules you implemented, and test the edges you chose.
- `docs/data-model.md` § Runs does not yet have `run.open`.
- `TESTING.md` has no `## Phase 5` heading yet; Phase 4 is the last (`### WO-4.5` is its last entry).
- `app/sw.js`: the shell cache is `portfolios-shell-v30`. `store.js` is a shell file; if you change it,
  bump `CACHE` as the header's rule 2 says (`tools/tests/sw.test.mjs` checks it against origin/main).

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

(Out of scope here, literally: any filing code (WO-5.4), and changing how the shell's own edits save. So no
upload, no code that adds to or removes from `run.open` beyond documenting its shape, no change to the
debounce or to what `store.update()` does for the screens, and no screen.)

## 5. Where to report

- Your report: `.claude/dispatch/WO-5.1-result.md`.
- `TESTING.md`: add `## Phase 5 — File to Drive` after the Phase 4 section, and under it
  `### WO-5.1 — A save the core can wait for, and the run's open uploads`.
- Do not edit `CHANGELOG.md`, `plans/ROADMAP.md` or the phase file: the orchestrator drafts those for the owner.

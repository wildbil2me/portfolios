# Brief — WO-5.4 Record each filing, and the run

Dispatched 2026-12-23 by the wo-orchestrator (`/wo next`). Row 37 of `plans/work-orders/run-order.md`.
Rows 32 (WO-4.10) and 34 (WO-4.13) are `⏳ DEFERRED` to Ship 2 and were skipped; WO-2.2 is `🔨 IN PROGRESS`
(owed only its real revoke) and is not a dependency. WO-5.1 (2026-12-17) and WO-5.3 (2026-12-23) are `✅ DONE`.

## 1. The work order, quoted in full from `plans/work-orders/phase-5-file-to-drive.md`

> ## WO-5.4 — Record each filing, and the run
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-5.1, WO-5.3
> **Closes roadmap** Phase 5 → "🚩 **Record each filing**: Drive file id, student, assignment, folder, file
> name, pages, run, date. The file id is the permanent handle: it survives the teacher renaming or moving the
> file."
>
> **Why it exists.** The record is what the make-up list, `(2)` and the run report read, and the app cannot
> learn any of it from the folders. So it is written as each upload lands, never in a batch at the end, and the
> run is recorded even when it files nothing (data-model.md § Filings, § Runs; rubricPrint §17).
>
> **Reference.** data-model.md § Filings and § Runs; core-contract.md § 3 (File row); WO-5.1 (the awaited save
> and `run.open`).
>
> **Deliverables**
> - `fileSections()` (WO-5.2) now, in order, for a run:
>   1. writes the run record as `"filing"` with the scan's name, size and SHA-256 and `pagesScanned`, **and
>      awaits it**;
>   2. for each section: adds its entry to `run.open` and **awaits it**; uploads; on success writes the filing
>      and removes the `open` entry **in one save, and awaits it**; on refusal removes the entry and adds to
>      `run.refused`;
>   3. completes the run: `"done"`, `pagesFiled`, `pagesUnresolved`, `unresolved` (every unresolved section's
>      range and reason), awaited.
> - If an awaited save fails, the run stops before the next upload and says so: an upload whose record cannot
>   be kept must not be followed by another.
> - **An interrupted run** (left `"filing"`) is shown on the File screen on the next load, with its filings
>   intact and its open uploads waiting for WO-5.7's check.
> - `tools/tests/file-job.test.mjs`, with a fake adapter and a held store: the order of writes; a crash between
>   upload and record leaves the entry in `open`; a run that files nothing is recorded as `"done"` with its
>   unresolved pages; `pagesFiled + pagesUnresolved === pagesScanned`.
> - `tools/tests/store.test.mjs` gains the case WO-5.1 left untested: **a lock stolen while a write is in
>   flight.** The held write's promise and those of edits made during it settle `false` within the debounce,
>   never hang; and in `file-job.test.mjs` a stolen lock mid-run stops the run before the next upload. (WO-5.1's
>   verifier judged this from reading `store.js` only; filing is the first code that relies on it.)
>
> **Acceptance**
> - [ ] Each filing record holds every field data-model.md § Filings names, and is written as its upload lands.
> - [ ] A run that files nothing is still recorded, with its unresolved ranges.
> - [ ] The run's page totals balance on every run (a test, and on the File screen).
> - [ ] A save that fails stops the run before the next upload (a test).
> - [ ] A lock stolen while a write is in flight settles that save's promises `false`, never a hang, and stops
>       the run before the next upload (tests in `store.test.mjs` and `file-job.test.mjs`).
> - [ ] An interrupted run shows on the next load with its filings.
> - [ ] `node tools/test.mjs` passes, and the seam check passes.
>
>

## 2. Read first

- `CLAUDE.md`, all of it, especially § Student data stays out of the repo and § Design.
- `plans/work-orders/phase-5-file-to-drive.md`: the phase header, and WO-5.5 to WO-5.9, which build on what you
  record. Leave them room; do not build them.
- `docs/data-model.md` § Conventions, § The block, § Filings, § Runs, § Derived; `docs/core-contract.md` § 2c,
  § 2f, § 3 (File row), § 4, § 5.
- `app/shell/store.js`'s header (THE CORE'S STORE, ONE WINDOW EDITS, NOTHING IS DROPPED DURING A SWITCH) and
  `flush()`, `settleWaiting()`, `lostLock()`, `putChecked()`.
- `app/core/logic/print-record.js`: the model for a record the core writes (field checks, refusals as values,
  a block whose list is not a list is never overwritten, `v` set when absent).
- `c:\dev\hwg-rubricPrint\docs\decisions.md` §15 and §17.
- `design/RULES.md` for the interrupted-run and page-total elements.

## 3. The state it starts from

- Last commit: `66b3bf5 WO-5.3: done — every filed PDF is tagged, read back from real Drive`. The tree was clean.
- `app/core/logic/file-job.js` `fileSections(sections, ctx)` uploads one at a time, makes the run id once with
  `ctx.newId('rn')`, tags with it and returns it. It only calls `ctx.store.read()`. It has no clock and no scan
  facts: `now` (core-contract.md § 2f) and the scan's `{ name, bytes, sha256 }` must be handed in.
- `app/shell/file-send.js` `runFiling()` builds that `ctx`; its `readerOf()` wraps the store read-only. It reads
  the scan's bytes again at the tap, so the SHA-256 can be taken there (`google/snapshots.js` `sha256Hex()`
  exists). It lets the bytes go before uploading; keep that.
- `app/shell/file.js` `fileConfirmed()` and its paint functions; `app/core/logic/tally.js` holds the arithmetic.
- `tools/tests/store.test.mjs` has a backend whose `put()` can be held and let go with a failure, and fake locks.
- `app/sw.js` holds `const CACHE = 'portfolios-shell-v53'`: bump it if any shell file changes, and add any new
  file to the shell list.
- Text that becomes untrue and must be corrected: the headers of `file-job.js`, `file-send.js`, `file.js`,
  the `data-file-send` note in `shell.js`, `TEST_WORDS` and the "nothing is recorded yet" line in
  `file-send.js`, and any WO-5.2 text in `app/index.html`. `TESTING.md` § WO-5.2 and § WO-5.3 are records of
  their day: leave them.
- Filing becomes a write, so `data-file-send` goes on `edit-strip.js` `WRITE_CONTROLS` (`file-send.js`'s and
  `shell.js`'s headers both say WO-5.4 does this), and a read-only window must not start a run.

### What the orchestrator found in the tree, for you to check and settle

1. **`(2)` will be counted twice if you only add the writes.** `file-job.js` numbers each upload with
   `suffixesFor(filingsNow(ctx), sections)[i]`: the record's filings plus earlier sections of the pair in this
   scan. Once filings land in the record during the run, an earlier section of the same student is in both
   counts, and the second file is named `(3)`. The name filed must stay the name the review showed. For the same
   reason, look at what the review's rows show when repainted after or during a run, when the record holds this
   scan's own filings. Hold both with a test. WO-5.5 owns the numbering rules beyond that.
2. **An upload with an unknown outcome is not a refusal.** The deliverable says "on refusal removes the entry".
   `network` and `upload_error` mean the file may be in the folder. data-model.md § Runs says an upload that may
   have landed is always in `open` or in `filings`, and WO-5.6 says of `network` "the section is left open". So
   removing the entry is right only when Drive certainly made no file. Decide what status a run that stopped
   this way is left in, given data-model.md's "A run left `"filing"` with entries in `open` is an interrupted
   run", and say why. data-model.md § Runs says the removal of a refused upload's entry is yours to settle:
   write it there.
3. **The totals must balance on every run**: `pagesFiled + pagesUnresolved === pagesScanned`. Pages that were
   refused, not confirmed, excluded or not attempted are neither filed nor obviously "unresolved". Settle where
   each is counted, and which reason names appear in `unresolved` and `refused.why`; data-model.md § Runs lists
   the reasons, and any new one (`not_confirmed`, `not_attempted`…) is added there.
4. **The debounce.** Each awaited save waits up to 800 ms, and there are at least two a section: about a minute
   added to a class of thirty. `store.js`'s header leaves "whether filing wants it sooner" to this work order.
   `store.flush()` exists in the shell; the core has only `read()` and `update()`. Whatever you choose, § 2c's
   two-function contract and the promise's rules stay true.
5. **The open year can change while a run is going.** `store.core.update()` writes to whatever year is open, so
   a teacher who opens another year, starts one or restores a backup mid-run could have the rest of the run
   recorded in the wrong document. `update()` also THROWS (read-only, switching) rather than resolving false.
   Both must stop the run before the next upload, and never write into another year. Test it.
6. **Filing on the live site stays off.** The phase says nothing uploads into a real folder "until WO-5.4 lands",
   and WO-5.2 kept filing on localhost until WO-5.3 and WO-5.4 both land; but no deliverable here switches it
   on, and that is the owner's call. Leave `filingAllowed()` as it is, make the words true, and say in your
   report exactly what switching it on would change.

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

This work order has no Out of scope list. By the phase file these belong to others: numbering beyond point 1
(WO-5.5); pausing, retry and Pick this folder (WO-5.6); comparing with Drive and settling `open` (WO-5.7);
per-file progress and resume (WO-5.8); the run report and any list of past runs (WO-5.9). An interrupted run is
shown here, not resolved.

Conformance, as earlier work orders ran it:
`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`.

## 5. Where to report

- `.claude/dispatch/WO-5.4-result.md`: what you changed and why, each Acceptance line with its evidence (a
  command and its output, or a file and line), how you settled each point in § 3, what you could not check, and
  anything unforeseen.
- `TESTING.md`: `### WO-5.4 — Record each filing, and the run` under `## Phase 5 — File to Drive`, after
  WO-5.3's section.
- Test everything Playwright can reach yourself, on localhost, with Google stood in by a script in the page as
  WO-5.3 did: a full run and the record it leaves in IndexedDB, the page totals on the File screen, and a reload
  mid-run showing the interrupted run with its filings. Any step left for the owner is only what that cannot
  reach. If nothing is, say so.
- Tick only Acceptance lines you genuinely checked; never a 🙋/👤 line. Draft the `CHANGELOG.md` entry in
  your report rather than editing that file. Leave `ROADMAP.md` and the work order's Status alone.

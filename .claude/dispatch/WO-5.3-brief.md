# Brief — WO-5.3 Tag every upload

Dispatched 2026-12-23 by the wo-orchestrator (`/wo next`). Row 36 of `plans/work-orders/run-order.md`.
Rows 32 (WO-4.10) and 34 (WO-4.13) are `⏳ DEFERRED` to Ship 2 and were skipped; WO-2.2 is `🔨 IN PROGRESS`
(owed only its real revoke) and is not a dependency. The one dependency, WO-5.2, is `✅ DONE — 2026-12-23`.

## 1. The work order, quoted in full from `plans/work-orders/phase-5-file-to-drive.md`

> ## WO-5.3 — Tag every upload
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** WO-5.2
> **Closes roadmap** Phase 5 → "**Tag every upload** with Drive `appProperties` (`studentId`, `assignmentId`,
> `runId`), as Planbook tags its synced document with `appProperties.docId`. The files then describe
> themselves, in Drive."
>
> **Why it exists.** Under `drive.file` the app can always see the files it created. Tagged, each filed PDF
> says whose it is, for which assignment and from which run, so a lost record can be rebuilt and a crash can
> be settled (WO-5.7), from Drive alone.
>
> **Reference.** Planbook `src/drive-sync.js` (`appProperties.docId`); the CLAUDE.md rule on addresses.
>
> **Deliverables**
> - Every upload carries `appProperties`: `pf: "1"` (the app-wide tag every search uses), `studentId`,
>   `assignmentId`, `runId`, and `pages` (the scan's range).
> - `findFiledFiles()` in `app/google/`: lists this app's files with `appProperties has { key='pf' and
>   value='1' }`, paged, with their properties, `trashed` state and parents, and **filters by student or run in
>   the page**, never in the query.
> - A test that every query string `app/google/` builds contains no student id, name or run id.
>
> **Acceptance**
> - [ ] A filed PDF shows the five properties (read back with `findFiledFiles()`).
> - [ ] Every Drive search's address holds only the `pf` tag; the test proves no student id, name or run id
>       can reach a query string.
> - [ ] `node tools/test.mjs` passes, including `addresses.test.mjs`.
>
> **Traps**
> - **`files.list?q=…studentId…`** is the natural query and it puts a student id in an address. Search by
>   `pf`, filter locally. A teacher's whole year is a few thousand files: one paged list.
>
>

## 2. Read first

- `CLAUDE.md`, all of it, especially § Student data stays out of the repo (what an address may carry).
- `plans/work-orders/phase-5-file-to-drive.md`: the phase header (the address rule for this phase), and
  WO-5.4 and WO-5.7, which will use the run id and `findFiledFiles()`. Leave them room; do not build them.
- `docs/core-contract.md` § 2e, § 2f, § 3, § 4, § 5; `docs/data-model.md` § Conventions (`rn_` is the run
  prefix), § Filings and § Runs (`pages` is `[from, to]`, inclusive).
- `docs/qr-spec.md` § 1 (the id length limits) and Google's documentation of custom file properties
  (https://developers.google.com/workspace/drive/api/guides/properties): string values, with a size limit on
  each property's key plus value. Check the longest legal ids against that limit.
- Planbook `src/drive-sync.js` (`appProperties.docId`), at `github.com/wildbil2me/planbook`, or a local
  clone beside this repo if there is one.

## 3. The state it starts from

- Last commit: `826e40d WO-5.2: done — the owner's real Drive run filed three sections`. The tree was clean.
- `app/google/upload-pdf.js` already accepts `appProperties` and writes the string values into the multipart
  body (`uploadMeta()`). **`app/core/logic/file-job.js` sends none** (its one `ctx.google.uploadPdf(...)`
  call). `app/shell/file-send.js` `runFiling()` builds the job's `ctx`.
- **No run id exists yet.** The run record is WO-5.4's. `newId(prefix)` is in `app/shell/ids.js` and reaches
  the core handed in (core-contract.md § 2f; `core/logic/print-record.js` is the model). Every section of one
  run must carry the same `runId`, and WO-5.4 must be able to record that same id. Write no run record here.
- `app/google/request.js` is the one request path. `export-tab.js` (`SWEEP_QUERY`, tag `pfTemp`) and
  `snapshots.js` (`FOLDER_QUERY`, `sameBytesQuery()`, tags `pfRole`, `pfSha256`) hold the Drive searches that
  exist today.
- `tools/tests/lib/fake-google.mjs` answers `files.list` in one page with only `id`, `parents` and `size`; it
  will need `appProperties`, `trashed` and paging. Other tests use it, so keep them true.
- `tools/tests/addresses.test.mjs` lists every place in `app/` that sends to an address; the new list call
  must be listed there with its reason.
- `app/shell/file-send.js`'s header and on-screen words, `app/shell/file.js`'s header and the WO-5.2 text in
  `app/index.html` speak of filing as neither recorded nor tagged. Correct whatever becomes untrue. **Filing
  stays on localhost only**: WO-5.4 has not landed.
- `app/sw.js` holds `const CACHE = 'portfolios-shell-v52'`: bump it if any shell file changes, and add any
  new file to the shell list (its header explains both rules).

### Two readings the orchestrator flags, not settled by the work order

1. **Acceptance line 2 says every Drive search holds "only the `pf` tag".** The searches already in the tree
   use other app-wide constants (`pfTemp`, `pfRole`) and, in `sameBytesQuery()`, the prompt's SHA-256, which
   CLAUDE.md expressly allows. Do not rework those. Your new search holds only `pf`; the test covers **every**
   query string `app/google/` builds and proves no student id, name or run id can reach one. Report plainly
   that the line's literal wording does not match those earlier searches.
2. **Paging needs Google's `pageToken` in the address** (`files.list` is a GET). CLAUDE.md's list of what an
   address may carry does not name it. It is an opaque cursor Google issues, sent back only to Google. The
   work order asks for a paged list, so build it, only ever sending back the token Google just gave; keep it
   out of any message or log; say so in the `addresses.test.mjs` entry; and put it in your report as a point
   for the owner. Do not edit CLAUDE.md.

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

This work order has no Out of scope list. By the phase file, these belong to others: the run and filing
records and `run.open` (WO-5.4), comparing the record with Drive and any "Check against Drive" screen
(WO-5.7), retries and resume (WO-5.6, WO-5.8).

Conformance, as earlier work orders ran it:
`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`.

## 5. Where to report

- `.claude/dispatch/WO-5.3-result.md`: what you changed and why, each Acceptance line with its evidence (a
  command and its output, or a file and line), what you could not check, and anything unforeseen.
- `TESTING.md`: `### WO-5.3 — Tag every upload` under `## Phase 5 — File to Drive`, after WO-5.2's section.
- Test everything Playwright can reach yourself, on localhost. The owner's steps are only what it cannot:
  here, the real Google account and Drive. If line 1 needs a read-back from real Drive, write the shortest
  "At the desk" run that shows it, with exact steps you have tried as far as they go without Google,
  including how `findFiledFiles()` is called when no screen uses it yet. Do not add a screen for it.
- Tick only Acceptance lines you genuinely checked; never a 🙋/👤 line. Draft the `CHANGELOG.md` entry in
  your report rather than editing that file. Leave `ROADMAP.md` and the work order's Status alone.

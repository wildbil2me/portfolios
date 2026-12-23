# Brief — WO-5.2 Upload one PDF per confirmed section

Dispatched 2026-12-23 by the wo-orchestrator (`/wo next`). Row 35 of `plans/work-orders/run-order.md`.
Rows 32 (WO-4.10) and 34 (WO-4.13) are `⏳ DEFERRED` to Ship 2 and were skipped; every other row above 35
is `✅ DONE` except WO-2.2 (`🔨 IN PROGRESS`, owed only its real-revoke line), which WO-5.2 no longer
depends on (the owner's change, 2026-12-23). Both dependencies, WO-4.7 (`✅ DONE — 2026-12-22`) and WO-2.1
(`✅ DONE — 2026-12-16`), are done.

## 1. The work order, quoted in full from `plans/work-orders/phase-5-file-to-drive.md`

> ## WO-5.2 — Upload one PDF per confirmed section
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-4.7, WO-2.1 · *dependency on WO-2.2 changed to WO-2.1 on 2026-12-23 by the owner: WO-5.2 needs sign-in and WO-2.2's `ensureToken()` and `refused()`, which are built and tested; only WO-2.2's real-revoke line is owed, and it runs with WO-5.6 or on the Print screen*
> **Closes roadmap** Phase 5 → "🚩 Upload one PDF per confirmed section into the student's current folder; name
> from the pattern."
>
> **Why it exists.** This is the act the whole app exists for. Each confirmed section becomes its own PDF and
> goes into the folder the student has **now**, under the name the review showed.
>
> **Reference.** core-contract.md § 2e (`uploadPdf`, a refusal returned as a value) and § 4 (only confirmed
> sections); spike-folder-access.md (upload into a folder by id works under `drive.file`, picked or not); the
> spike's upload call in `app/spike/folder-access.js`.
>
> **Deliverables**
> - `uploadPdf({ folderId, name, bytes, appProperties })` in `app/google/`: a multipart upload to Drive with
>   the metadata (name, parent, properties) in the body and `supportsAllDrives=true`; → `{ fileId }` or a
>   named refusal (`upload_refused` with Google's status, `not_signed_in` on a 401 after calling WO-2.2's
>   `refused()`, `network`). Never throws for a Google answer.
> - `app/core/pdf/section-pdf.js`: the section's pages copied out of the scan into a new PDF with pdf-lib.
> - `app/core/logic/file-job.js`: `fileSections(sections, ctx)`, where `ctx` holds the roster snapshot, the
>   libraries, the adapter and the store. It takes **only confirmed sections** and refuses any other by page
>   range; reads each student's `folderId` from the snapshot at that moment; uploads one at a time; returns
>   per section filed `{ fileId, name }` or refused `{ why }`.
> - **On the review screen**: **File N confirmed sections**, asking for a token on that tap (WO-2.2's
>   `ensureToken()`), then filing.
>
> **Out of scope**
> - The record (WO-5.4) and tags (WO-5.3); until both land, filing is enabled on localhost only and the screen
>   says it is a test. Retries and resume (WO-5.6, WO-5.8).
>
> **Acceptance**
> - [ ] On localhost, with test folders mapped to fictional students, each confirmed section lands as one PDF in
>       its student's folder, named as the review showed, holding exactly its pages.
> - [ ] An unresolved or unconfirmed section handed to `fileSections()` is refused by page range, and nothing
>       is uploaded for it (a test with a fake adapter).
> - [ ] A student whose folder was changed after the review gets the new folder (a test).
> - [ ] The file name travels only in the request body; no address holds a name or student id
>       (`addresses.test.mjs` lists the upload call).
> - [ ] `node tools/test.mjs` passes, and the seam check passes.
>
> **Traps**
> - **Uploading in parallel** to save time makes a refused upload and a dropped connection much harder to say
>   plainly. One at a time; thirty uploads of a few hundred KB each is not slow.
> - **The folder from the review.** Read it from the snapshot when the upload starts.
>

The phase header's rules bind this work order too (read them in the phase file): only confirmed sections
are filed; the folder is the student's **current** one, read at filing time from the roster snapshot,
joined on the student id; every failure is loud and per student; and **no student data in any web
address**: a file name goes in the upload's request body, never in a URL. "Until WO-5.4 lands, nothing
uploads into a real student's folder": uploads go to test folders only.

## 2. Read first

- `CLAUDE.md` (the repo's), all of it, especially "Student data stays out of the repo" (no student data in
  any web address), the Content Security Policy, Layout, the `ARCH-10` fence and Design.
- `plans/work-orders/phase-5-file-to-drive.md`: the phase header, WO-5.1 (the awaitable save and
  `run.open`, which this work order does not yet use) and WO-5.3 / WO-5.4 (what comes next, so you leave
  them room without doing them).
- `plans/ROADMAP.md` § The risk and § What "Ship 1" means.
- `docs/core-contract.md` § 2e (`google.uploadPdf`, a refusal returned as a value), § 3 and § 4 (only
  confirmed sections are filed), § 5 (what belongs in each code folder).
- `docs/data-model.md` § Filings and § Runs (so nothing here contradicts what WO-5.4 will record).
- `docs/spike-folder-access.md`, and the spike's upload call in `app/spike/folder-access.js` (~line 179:
  multipart upload with `supportsAllDrives=true`).
- `docs/libraries.md` (pdf-lib is already vendored and handed in; nothing new should be needed).
- `design/RULES.md` for every control and line you add; `design/tokens.json` for every value.
- rubricPrint, `c:\dev\hwg-rubricPrint\docs\decisions.md` §15 (the folder joined on the student id at
  filing time), and its splitting/filing code if it helps with copying pages out with pdf-lib.

## 3. The state it starts from

- Last commit: `e7a5548 Plan: leave WO-2.2 open; WO-5.2 depends on WO-2.1`. The tree was clean apart from
  `.claude/dispatch/`.
- **The Google adapter** (`app/google/`): `request.js` (`request(send, token, method, url, opts)`, answers
  as a value; `refusalFor(status)`; `REQUEST_REASONS`), `export-tab.js` (`DRIVE_API`), and
  `snapshots.js`, which **already does a Drive multipart upload** (`UPLOAD_API`, ~line 117, metadata and
  bytes in the body). Reuse those rather than writing a second request path.
- **Sign-in** (`app/shell/auth.js`): `ensureToken(clientId)` (~line 561) and `refused()` (~line 233),
  built and tested in WO-2.1/WO-2.2. The Print screen's `print-tabs.js` and `print-export.js` show how a
  screen asks for a token on a tap and calls `refused()` on a 401.
- **The review screen** (`app/shell/file.js`, `app/shell/file-review.js`): confirmations are held in the
  page (`scan.confirmed`, a Set keyed by each section's first page; `toggleConfirm`, Confirm all ready).
  The row's file name comes from `app/core/logic/naming.js` (`fileName`, `suffixFor`, `suffixesFor`).
  **Note:** `file.js`'s header says the file screen "imports nothing from app/google/, auth.js or
  picker.js" and sends nothing, and `tools/tests/file-review.test.mjs` holds that; filing changes that,
  so update the header and the test honestly rather than working around them. **Note also:** the scan's
  bytes are let go when the read ends (`bytes = null`, ~line 357; MEMORY IS THE REAL LIMIT in the header).
  Copying a section's pages out needs them at filing time; how you get them back (keep the bytes, or ask
  for the file again) is your call. Say which you chose and why in the report, and keep the header's
  memory account true.
- **Core**: `app/core/logic/review.js` (sections, `assign`, `exclude`, `assignmentsIn`, ...);
  `app/core/pdf/` takes its libraries handed in (`class-pdf.js`, `stamp.js` are models).
  `node tools/check-core.mjs` (run by `tools/test.mjs`) is the seam check.
- **Addresses**: `tools/tests/addresses.test.mjs` lists every place in `app/` that sends or navigates to an
  address; the snapshots upload is listed (~line 118–140). The new upload call must be listed there.
- **Fixtures**: `data/samples/portfolios-2024-2025-review-30-backup.json` and friends, and
  `tools/make-review-scan.mjs`. Fictional only. Test folders for the localhost check are the owner's to
  map (a 🙋 step).
- `app/sw.js` holds `const CACHE = 'portfolios-shell-v51'`: bump it if any shell file changes, and add any
  new file to the shell list (its header explains both rules).
- `TESTING.md` `## Phase 5 — File to Drive` (line ~4141) holds WO-5.1's section; add WO-5.2's after it.
  `CHANGELOG.md` entries go under `## [Unreleased]` (the orchestrator drafts this one).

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

The conformance check runs from the style book repo: `node tools/conformance.mjs c:\dev\portfolios`
(find the style book repo's path from `design/` or the docs, as earlier work orders did; say in your report
how you ran it).

## 5. Where to report

- Write your report to `.claude/dispatch/WO-5.2-result.md`: what you changed and why, each Acceptance line
  with the evidence you have for it (a command and its output, or a file and line), what you could not
  check, and anything you found that the work order did not foresee.
- Add the `TESTING.md` section `### WO-5.2 — Upload one PDF per confirmed section` under
  `## Phase 5 — File to Drive`, after WO-5.1's section, with an "At the desk" hand-run step for Acceptance
  line 1: on localhost, signed in, with test folders mapped to fictional students, load a review scan,
  confirm sections, tap **File N confirmed sections**, and check in Drive that each lands as one PDF in its
  student's folder, named as the review showed, holding exactly its pages. Include changing one student's
  folder after the review and before filing.
- Tick only Acceptance lines you genuinely checked. Never tick a 🙋/👤 line. Line 1 needs a real Google
  account and Drive, so it is the owner's.

# Phase 5 work orders — File to Drive

**Phase goal:** confirmed sections land in the right folders, and the app can say exactly what it did
([`../ROADMAP.md`](../ROADMAP.md) Phase 5).

Read before starting anything here: [`../ROADMAP.md`](../ROADMAP.md) § The risk and § What "Ship 1" means,
[`../../docs/core-contract.md`](../../docs/core-contract.md) § 2c, § 2e, § 3 and § 4,
[`../../docs/data-model.md`](../../docs/data-model.md) § Filings and § Runs,
[`../../docs/spike-folder-access.md`](../../docs/spike-folder-access.md), and
[`../work-orders/gates.md`](gates.md) WO-G1.

*Written 2026-12-15, before the phase opened (the owner's call), so the Dec 23 review can size Ship 1 on
work orders. Read each against the tree as it is when it runs.*

**This is the phase where a mistake is seen by a student.** The folders are shared with the students as
viewers, so a file that lands in the wrong folder shows one student another's graded work the moment it
lands (ROADMAP § The risk). Three things make that acceptable, and every work order here keeps them:

1. **Only confirmed sections are filed** (core-contract.md § 4). An unresolved or unconfirmed section handed
   to the file job is refused by page range, never skipped silently.
2. **The folder is the student's current one**, read at filing time from the roster snapshot, joined on the
   student id in the code (rubricPrint §15). Never a folder remembered from printing or from the review.
3. **Every failure is loud and per student.** A refused upload names the student and offers the fix; the
   rest of the run goes on (DESIGN.md § Direction, the caution).

**And one rule from the project's own instructions that this phase is the most likely to break: no student
data in any web address** (CLAUDE.md, WO-1.5). A file name holds the student's name, so it goes in the
upload's request body, never in a URL. **A Drive search (`files.list`) puts its query in the address**, so
no search may name a student id, a name or anything else about a student: search by an app-wide tag and
filter what comes back, in the page (WO-5.3, WO-5.7).

**The open problem this phase opens with** (the roadmap's note on "Record each filing", from the Phase 1
review): the core cannot wait for a save to land, so a filing recorded just before the app dies can be lost,
and its file uploaded again. A save that can be awaited narrows that window but cannot close it: there is
always a moment after Drive says "uploaded" and before the record is on disk. **What closes it is the order
of operations plus the tags**: write the intent, upload with tags, record the filing, and on the next load
ask Drive about any intent left open (WO-5.1, WO-5.3, WO-5.7).

## Running order

*This table gives the phase's dependencies. The order work orders are run in, across Phases 2–5, is
[`run-order.md`](run-order.md) (2026-12-15).*

| # | Work order | Size | 🚩 | Depends on |
|---|---|---|---|---|
| 1 | [WO-5.1](#wo-51--a-save-the-core-can-wait-for-and-the-runs-open-uploads) A save the core can wait for, and the run's open uploads | S | 🚩 | WO-1.18 |
| 2 | [WO-5.2](#wo-52--upload-one-pdf-per-confirmed-section) Upload one PDF per confirmed section | M | 🚩 | WO-4.7, WO-2.1 |
| 3 | [WO-5.3](#wo-53--tag-every-upload) Tag every upload | S | | WO-5.2 |
| 4 | [WO-5.4](#wo-54--record-each-filing-and-the-run) Record each filing, and the run | M | 🚩 | WO-5.1, WO-5.3 |
| 5 | [WO-5.5](#wo-55--2-and-3-never-an-overwrite) `(2)` and `(3)`, never an overwrite | S | 🚩 | WO-5.4, WO-4.11 |
| 6 | [WO-5.6](#wo-56--a-refused-upload-fails-loudly-for-that-student) A refused upload fails loudly for that student | M | 🚩 | WO-5.4, WO-2.5 |
| 7 | [WO-5.7](#wo-57--rebuild-and-check-the-record-from-drive) Rebuild and check the record from Drive | M | | WO-5.4 |
| 7a | [WO-5.11](#wo-511--filing-switched-on-for-the-live-site) Filing switched on for the live site | S | 🚩 | WO-5.6, WO-5.7 |
| 8 | [WO-5.8](#wo-58--progress-and-a-dropped-run-resumed) Progress, and a dropped run resumed | M | | WO-5.7 |
| 9 | [WO-5.9](#wo-59--the-run-report) The run report | S | | WO-5.4 |
| 9a | [WO-5.12](#wo-512--file-all-refused-sections-again-leaves-the--long-ones-to-you) File all refused sections again leaves the ⚠ Long ones to you | S | 🚩 | WO-5.6, WO-4.16 |
| 10 | [WO-5.10](#wo-510--the-ship-1-run) The Ship 1 run | M | 🚩 | every Phase 2–5 work order except WO-2.2 |

*WO-5.1 touches only the store and the contract, so it can run any time, in parallel with Phases 2–4.*
**Until WO-5.4 lands, nothing uploads into a real student's folder**: uploads go to test folders only, because
a file with no record is a file the app will not know it filed.

**What can be cut** *(corrected 2026-12-23, the owner)*. This note said WO-5.8's resume could be deferred, because
WO-5.7's check keeps a second run of the same scan from filing anything twice. It does not: the check corrects
the record, but a scan chosen again is a new reading, and every section confirmed in it is uploaded, one filed
already included (`file-job.js` `earlierRuns` covers one reading only). So **WO-5.8's lock on filed sections stays in
Ship 1**, and only its progress half can be cut. WO-5.8 runs before WO-5.9. WO-5.9's downloadable report can
follow Ship 1; the run record itself cannot.

---

## WO-5.1 — A save the core can wait for, and the run's open uploads

**Ship** 1 · **Status** ✅ DONE — 2026-12-17 · **Size** S · 🚩 · **Depends on** WO-1.18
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
- [x] `store.core.update()` returns a promise that resolves only after the write holding its change has
      landed, and `false` on a failed write (tests with a held backend).
- [x] An edit made while a write is in flight resolves only when the following write lands.
- [x] core-contract.md § 2c and data-model.md § Runs and § In Planbook say what this changed, and why.
- [x] Every existing caller of `update()` behaves as before: the shell's `store.update()` returns what it did,
      and the whole test suite passes with one assertion changed, the one on `core.update`'s return value,
      which is now the promise.
- [x] `node tools/test.mjs` passes.

---

## WO-5.2 — Upload one PDF per confirmed section

**Ship** 1 · **Status** ✅ DONE — 2026-12-23 · **Size** M · 🚩 · **Depends on** WO-4.7, WO-2.1 · *dependency on WO-2.2 changed to WO-2.1 on 2026-12-23 by the owner: WO-5.2 needs sign-in and WO-2.2's `ensureToken()` and `refused()`, which are built and tested; only WO-2.2's real-revoke line is owed, and it runs with WO-5.6 or on the Print screen*
**Closes roadmap** Phase 5 → "🚩 Upload one PDF per confirmed section into the student's current folder; name
from the pattern."

**Why it exists.** This is the act the whole app exists for. Each confirmed section becomes its own PDF and
goes into the folder the student has **now**, under the name the review showed.

**Reference.** core-contract.md § 2e (`uploadPdf`, a refusal returned as a value) and § 4 (only confirmed
sections); spike-folder-access.md (upload into a folder by id works under `drive.file`, picked or not); the
spike's upload call in `app/spike/folder-access.js`.

**Deliverables**
- `uploadPdf({ folderId, name, bytes, appProperties })` in `app/google/`: a multipart upload to Drive with
  the metadata (name, parent, properties) in the body and `supportsAllDrives=true`; → `{ fileId }` or a
  named refusal (`upload_refused` with Google's status, `not_signed_in` on a 401 after calling WO-2.2's
  `refused()`, `network`). Never throws for a Google answer.
- `app/core/pdf/section-pdf.js`: the section's pages copied out of the scan into a new PDF with pdf-lib.
- `app/core/logic/file-job.js`: `fileSections(sections, ctx)`, where `ctx` holds the roster snapshot, the
  libraries, the adapter and the store. It takes **only confirmed sections** and refuses any other by page
  range; reads each student's `folderId` from the snapshot at that moment; uploads one at a time; returns
  per section filed `{ fileId, name }` or refused `{ why }`.
- **On the review screen**: **File N confirmed sections**, asking for a token on that tap (WO-2.2's
  `ensureToken()`), then filing.

**Out of scope**
- The record (WO-5.4) and tags (WO-5.3); until both land, filing is enabled on localhost only and the screen
  says it is a test. Retries and resume (WO-5.6, WO-5.8).

**Acceptance**
- [x] On localhost, with test folders mapped to fictional students, each confirmed section lands as one PDF in
      its student's folder, named as the review showed, holding exactly its pages.
      *Evidence: 2026-12-23, the owner, on the laptop in Chrome at http://localhost:5178/ (service worker
      v52), signed in to Google, the fictional review-30 backup restored, four unshared test folders.
      Alder, Bram → *Test portfolio 1*, Rowan, Cleo → *Test portfolio 2*, Hazel, Gwen → *Test portfolio 4*,
      then, after her row was confirmed, → *Test portfolio 3*. The scan read "57 pages ready + 3 unresolved
      = 60 scanned" (and "30 blank, kept"), with the "Test only." callout; three rows confirmed; **File 3
      confirmed sections** → "Filed 3 of 3 confirmed sections." In Drive: `Unit 3-4 - Sample essay - Alder,
      Bram.pdf` in *Test portfolio 1*, `Unit 3-4 - Sample essay - Rowan, Cleo.pdf` in *Test portfolio 2*,
      `Unit 3-4 - Sample essay - Hazel, Gwen.pdf` in *Test portfolio 3* (none in *Test portfolio 4*); each
      PDF's page count its row's, page 1 the student's cover, then the pages after it in the scan. The
      optional refusal's result is not relied on: this first said it gave the amber "Google refused the file
      (…)" and "Filed 0 of 1", which the code as committed could not show (it hid the refused file and said
      "Filed 0 of 0" in green; found and fixed by WO-5.4, corrected 2026-12-23).
      (The checklist first had two students share *Test portfolio 2*; the app rightly refuses a folder
      another student holds, so a fourth folder was used.)*
- [x] An unresolved or unconfirmed section handed to `fileSections()` is refused by page range, and nothing
      is uploaded for it (a test with a fake adapter).
- [x] A student whose folder was changed after the review gets the new folder (a test).
- [x] The file name travels only in the request body; no address holds a name or student id
      (`addresses.test.mjs` lists the upload call).
- [x] `node tools/test.mjs` passes, and the seam check passes.

**Traps**
- **Uploading in parallel** to save time makes a refused upload and a dropped connection much harder to say
  plainly. One at a time; thirty uploads of a few hundred KB each is not slow.
- **The folder from the review.** Read it from the snapshot when the upload starts.

---

## WO-5.3 — Tag every upload

**Ship** 1 · **Status** ✅ DONE — 2026-12-23 · **Size** S · **Depends on** WO-5.2
**Closes roadmap** Phase 5 → "**Tag every upload** with Drive `appProperties` (`studentId`, `assignmentId`,
`runId`), as Planbook tags its synced document with `appProperties.docId`. The files then describe
themselves, in Drive."

**Why it exists.** Under `drive.file` the app can always see the files it created. Tagged, each filed PDF
says whose it is, for which assignment and from which run, so a lost record can be rebuilt and a crash can
be settled (WO-5.7), from Drive alone.

**Reference.** Planbook `src/drive-sync.js` (`appProperties.docId`); the CLAUDE.md rule on addresses.

**Deliverables**
- Every upload carries `appProperties`: `pf: "1"` (the app-wide tag every search uses), `studentId`,
  `assignmentId`, `runId`, and `pages` (the scan's range).
- `findFiledFiles()` in `app/google/`: lists this app's files with `appProperties has { key='pf' and
  value='1' }`, paged, with their properties, `trashed` state and parents, and **filters by student or run in
  the page**, never in the query.
- A test that every query string `app/google/` builds contains no student id, name or run id.

**Acceptance**
- [x] A filed PDF shows the five properties (read back with `findFiledFiles()`).
      *Evidence: 2026-12-23, the owner, in Chrome at http://localhost:5178/ (service worker v53), signed in to
      Google, by the steps in TESTING.md § WO-5.3. `findFiledFiles()` in the console, on real Drive, gave one
      row: `Unit 3-4 - Sample essay - Alder, Bram.pdf`, `trashed` false, `pf` 1, `studentId` RV02RA,
      `assignmentId` a_review30, `runId` rn_9zfqpalgdz, `pages` 2-3. The PDF moved to the trash and the list
      read again: the same row, `trashed` true.*
- [x] Every Drive search names only app-wide tags (and, for snapshots, the prompt's SHA-256), and the
      filed-PDF search names only `pf`; the test proves no student id, name or run id can reach a query
      string.
      *(Reworded by the owner, 2026-12-23: it said every search holds only `pf`, which the earlier searches,
      `pfTemp`, `pfRole` and `pfSha256`, already did not.)*
- [x] `node tools/test.mjs` passes, including `addresses.test.mjs`.

**Traps**
- **`files.list?q=…studentId…`** is the natural query and it puts a student id in an address. Search by
  `pf`, filter locally. A teacher's whole year is a few thousand files: one paged list.

---

## WO-5.4 — Record each filing, and the run

**Ship** 1 · **Status** ✅ DONE — 2026-12-23 · **Size** M · 🚩 · **Depends on** WO-5.1, WO-5.3
**Closes roadmap** Phase 5 → "🚩 **Record each filing**: Drive file id, student, assignment, folder, file
name, pages, run, date. The file id is the permanent handle: it survives the teacher renaming or moving the
file."

**Why it exists.** The record is what the make-up list, `(2)` and the run report read, and the app cannot
learn any of it from the folders. So it is written as each upload lands, never in a batch at the end, and the
run is recorded even when it files nothing (data-model.md § Filings, § Runs; rubricPrint §17).

**Reference.** data-model.md § Filings and § Runs; core-contract.md § 3 (File row); WO-5.1 (the awaited save
and `run.open`).

**Deliverables**
- `fileSections()` (WO-5.2) now, in order, for a run:
  1. writes the run record as `"filing"` with the scan's name, size and SHA-256 and `pagesScanned`, **and
     awaits it**;
  2. for each section: adds its entry to `run.open` and **awaits it**; uploads; on success writes the filing
     and removes the `open` entry **in one save, and awaits it**; on refusal removes the entry and adds to
     `run.refused`;
  3. completes the run: `"done"`, `pagesFiled`, `pagesUnresolved`, `unresolved` (every unresolved section's
     range and reason), awaited.
- If an awaited save fails, the run stops before the next upload and says so: an upload whose record cannot
  be kept must not be followed by another.
- **An interrupted run** (left `"filing"`) is shown on the File screen on the next load, with its filings
  intact and its open uploads waiting for WO-5.7's check.
- `tools/tests/file-job.test.mjs`, with a fake adapter and a held store: the order of writes; a crash between
  upload and record leaves the entry in `open`; a run that files nothing is recorded as `"done"` with its
  unresolved pages; `pagesFiled + pagesUnresolved === pagesScanned`.
- `tools/tests/store.test.mjs` gains the case WO-5.1 left untested: **a lock stolen while a write is in
  flight.** The held write's promise and those of edits made during it settle `false` within the debounce,
  never hang; and in `file-job.test.mjs` a stolen lock mid-run stops the run before the next upload. (WO-5.1's
  verifier judged this from reading `store.js` only; filing is the first code that relies on it.)

**Acceptance**
- [x] Each filing record holds every field data-model.md § Filings names, and is written as its upload lands.
- [x] A run that files nothing is still recorded, with its unresolved ranges.
- [x] The run's page totals balance on every run (a test, and on the File screen).
- [x] A save that fails stops the run before the next upload (a test).
- [x] A lock stolen while a write is in flight settles that save's promises `false`, never a hang, and stops
      the run before the next upload (tests in `store.test.mjs` and `file-job.test.mjs`).
- [x] An interrupted run shows on the next load with its filings.
- [x] `node tools/test.mjs` passes, and the seam check passes.

---

## WO-5.5 — `(2)` and `(3)`, never an overwrite

**Ship** 1 · **Status** ✅ DONE — 2026-12-23 · **Size** S · 🚩 · **Depends on** WO-5.4, WO-4.11
**Closes roadmap** Phase 5 → "🚩 `(2)`, `(3)` for resubmissions, from the filing record. Never overwrite."

**Why it exists.** A resubmission is evidence of its own, and the first attempt may already be graded. Drive
allows two files with one name, so "never overwrite" means always creating a new file, and the number comes
from the record, because the folder cannot be listed (DESIGN.md § Upload).

**Reference.** WO-4.11's `suffixFor()`; data-model.md § Derived, never stored.

**Deliverables**
- Each upload's name is computed **at upload time** from the record as it stands then, so two sections for
  one student in the same run are `…` and `… (2)`, and a run after an earlier one continues the count.
- The upload never names an existing file id and never calls an update: every upload is `files.create`.
- Tests: a third submission is `(3)`; two in one run are numbered in order; a filing deleted in Drive still
  counts (the record is not edited by deletion; WO-5.7 names it).

**Acceptance**
- [x] The second filing for a student and assignment is named `(2)`, the third `(3)`, from the record.
- [x] No code path in `app/google/` updates or replaces an existing file (a grep for update and PATCH calls).
- [x] Two sections for one student in one run file as two files, numbered.
- [x] `node tools/test.mjs` passes.

---

## WO-5.6 — A refused upload fails loudly for that student

**Ship** 1 · **Status** ✅ DONE — 2026-12-23 *(line 4, removing the app's access mid-run, deferred by the owner 2026-12-23: the test files upload too fast to interrupt by hand; still owed, with WO-2.2's line 4)* · **Size** M · 🚩 · **Depends on** WO-5.4, WO-2.5
**Closes roadmap** Phase 5 → "🚩 **A refused upload fails loudly for that student**, names them, and offers
"pick this folder"; the rest of the run continues (DESIGN.md § Direction, the caution)."

**Why it exists.** Writing into a folder the app never picked works today, but no Google documentation says
it will keep working (DESIGN.md § Direction, the caution). If it is tightened, uploads start failing, and the
documented fix is to pick the folder. A folder can also be deleted, or the app's access removed. Each of
these must name the student and offer the fix, and must not stop the other twenty-nine.

**Reference.** DESIGN.md § Direction (the caution, and "still untested: removing the app's access");
WO-2.5's single pick; WO-2.2 (`ensureToken()`, `refused()`).

**Deliverables**
- **Refusals by kind**, each a named value and a sentence:
  - `upload_refused` (403 or 404 on the folder): "Joy Adeyemi's folder refused the file." with **Pick this
    folder**, which opens WO-2.5's single pick for that student, updates their folder, and retries that
    section alone.
  - `not_signed_in` (401, the token lapsed or the access was removed): the run **pauses** after the current
    section and asks to sign in; on that tap it continues where it stopped. Never a timer.
  - `network`: the section is left open and the run pauses with **Try again**.
  - `no_folder` at upload time (the folder was removed after the review): held as unresolved, not attempted.
- The run goes on after `upload_refused` and `no_folder`; it pauses on `not_signed_in` and `network`, because
  those will fail for everyone.
- A refused section stays in the review as unresolved with its reason, ready to file again.
- 👤 the untested case: remove the app's access in the Google account's security settings mid-run, on test
  folders, and record what happens.

**Acceptance**
- [x] A section whose folder refuses (a test folder the account cannot write to) is named with its student,
      and the other sections file.
- [x] Pick this folder, then the retry, files that section into the newly picked folder.
- [x] A 401 mid-run pauses after the current section; signing in continues from the next one, with nothing
      filed twice (a test with a fake adapter).
- [ ] 🙋 On test folders: removing the app's access in Google account settings mid-run pauses the run with a
      sign-in request, and signing in again continues it. What Google returned is recorded in `TESTING.md`
      and DESIGN.md's "still untested" line is replaced with the result. The same run closes WO-2.2's
      owed line 4 (a Drive call answered 401 ends the session): tick it in `TESTING.md` and set WO-2.2 to
      `✅ DONE`.
      *⏳ Deferred by the owner, 2026-12-23. Not run: what Google returns is still unknown. An untimed way to
      find out is in TESTING.md § WO-5.6.*
- [x] `node tools/test.mjs` passes.

---

## WO-5.7 — Rebuild and check the record from Drive

**Ship** 1 · **Status** ✅ DONE — 2026-12-23 *(the desk run against real Drive passed the same day: TESTING.md § WO-5.7)* · **Size** M · **Depends on** WO-5.4
**Closes roadmap** Phase 5 → "**Rebuild and check the record from Drive**: list this app's own files by their
tags — `drive.file` can always see files the app created — to restore a lost filing record, and to name any
filed file since deleted or trashed rather than counting it as turned in."

**Why it exists.** Three ways the record and Drive can disagree, each settled from the tags: a crash left an
upload open (did it land or not?); a record was lost (restored from an old backup, or a new device); a
teacher deleted a filed file (it is not turned in any more, whatever the record says).

**Reference.** WO-5.3's `findFiledFiles()`; WO-5.1's `run.open`; data-model.md § Filings ("whether that check
also writes a marker is decided in Phase 5").

**Deliverables**
- `app/core/logic/reconcile-drive.js`, pure: `compare(block, files)` → `{ settled, missing, gone }`:
  - **settled**: each `run.open` entry matched to a tagged file (same run, student, assignment, pages), which
    becomes its filing; an entry with no file is closed as not uploaded.
  - **missing**: tagged files with no filing in the record, proposed as filings to restore.
  - **gone**: filings whose file is trashed or no longer listed.
- **Check against Drive**, on the File screen (and offered automatically when an interrupted run is found):
  shows the three lists and **applies settled and missing only on the teacher's confirmation**, in one save.
- **Gone is shown, not written**: the make-up list and turned-in counts (Phase 6) treat a gone filing as not
  turned in when a check has run, and the record keeps the filing. *(The decision data-model.md left to
  Phase 5: no marker is written, because a file restored from Drive's trash would then need the marker
  removed. data-model.md § Filings is updated to say so.)*
- **A number already used stays used.** WO-5.5 counts an open upload toward the next `(2)`, `(3)`. Closing one
  as not uploaded drops that count by one, so a later filing could repeat a name already filed: settle this so
  it cannot (data-model.md § Filings), with a test. *(Added 2026-12-23, from WO-5.5's verdict.)*
- Tests for each list, including an interrupted run with one landed and one unlanded upload.

**Acceptance**
- [x] An interrupted run's open upload that landed becomes a filing after the check; one that did not is
      closed and its section can be filed again.
- [x] With the record's filings removed (a restored older backup), the check proposes every tagged file as a
      filing, and confirming restores them.
- [x] A filed file trashed in Drive is named as gone, and nothing in the record is deleted.
- [x] The check's only Drive search is by the `pf` tag (WO-5.3's test covers it).
- [x] `node tools/test.mjs` passes.

---

## WO-5.11 — Filing switched on for the live site

**Ship** 1 · **Status** ✅ DONE — 2026-12-23 *(the test filing on the live site passed the same day: TESTING.md § WO-5.11)* · **Size** S · 🚩 · **Depends on** WO-5.6, WO-5.7 · *opened 2026-12-23 at the
Dec 23 review, by the owner; runs right after WO-5.7, and before WO-5.10*
**Closes roadmap** (no box — a prerequisite of "🚩 **Ship 1 run**", which is on the live site)

**Why it exists.** Filing has been a test on localhost since WO-5.2, and no work order switched it on, while
WO-5.10 files a real class on the live site. By this point every filing is tagged and recorded, a refusal names
its student (WO-5.6), and a run cut short can be checked against Drive (WO-5.7), which is what the switch was
waiting for.

**Reference.** `app/shell/file-send.js` (`filingAllowed()`, the one place that decides, `TEST_WORDS`,
`OFF_WORDS`, and the header's "A TEST, ON LOCALHOST ONLY"); `setFilingAllowedForTests()` in
`app/shell/file.js`; WO-5.4's result, § 4 point 6 (what changes with the switch); ROADMAP § The risk.

**Deliverables**
- `filingAllowed()` answers yes for `portfolios.hwgteach.com` and `localhost`, by exact match, and no for every
  other host (a Pages preview address, a LAN address).
- **The words made true.** On the live site the test callout is gone. On localhost it stays, asking for test
  folders, but no longer says a run cut short cannot be checked. `OFF_WORDS` stays for any other host and says
  where filing works. Every other line in `app/` that calls filing a test or not switched on is corrected,
  code comments included.
- The "ON THE LIVE SITE" test in `file-send.test.mjs` becomes two: the live host files, any other host does not.
- The service worker cache version goes up, and `CHANGELOG.md` says filing is live.

**Out of scope**
- Any change to how a section is filed, named, tagged or recorded.
- Filing real students' work: that is WO-5.10.

**Acceptance**
- [x] `filingAllowed()` is true for `portfolios.hwgteach.com` and `localhost` only: a preview host, a lookalike
      (`portfolios.hwgteach.com.example.com`), an empty name and none at all are refused (a test).
- [x] Only confirmed sections can be sent, as before: the existing tests for it pass unchanged.
- [x] No text on the live site calls filing a test or not switched on (a search of `app/`), and localhost still
      asks for test folders.
- [x] 🙋 On the live site after the push, with the test roster and test folders: a confirmed section files, opens
      from its test folder, and shows as filed.
- [x] `node tools/test.mjs` passes.

---

## WO-5.8 — Progress, and a dropped run resumed

**Ship** 1 · **Status** ✅ DONE — 2026-12-24 · **Size** M · **Depends on** WO-5.7
**Closes roadmap** Phase 5 → "Progress shown per file; a dropped connection mid-run resumes without
re-uploading what landed."

**Why it exists.** Thirty uploads on school wifi take a minute or two, and wifi drops. The teacher should see
where the run is, and a drop should cost nothing but a tap. Today a page that closes mid-run costs more: the scan
is chosen again as a new reading, and **Confirm all ready** would file every section already filed a second time, as
`(2)`, into folders the students can see. Only a line of text warns of it.

**Deliverables**, the first being the part that cannot be cut *(amended 2026-12-23, the owner)*
- **Filed sections are locked when the same scan is chosen again.** The scan is matched by its SHA-256 to every
  run on record. A section one of them filed shows as filed, and one that may have landed as "May be filed" until
  WO-5.7's check settles it. **Confirm all ready** passes over both, and neither is uploaded. This holds whether
  the earlier run was cut short or ended.
- **File again, on each filed row**: the deliberate way to file a section a second time, now that choosing the scan
  again no longer does it. One row at a time, never offered for all of them; the row shows the `(2)` or `(3)`
  it will be filed under before it is sent. It is a new run, as data-model.md § Runs has it.
- **Resume**: an interrupted or paused run continues with the sections that have no filing, after WO-5.7's
  check has settled any open upload. A section with a filing is never uploaded again in the same run.
- The scan must be dropped in again to resume after a reload (it is not kept, by design). A different file does not
  resume that run, and the screen says so by name; **it can still be reviewed and filed as a scan of its own**, so an
  old interrupted run never blocks a new class.
- **The words made true**: `file-send.js` `interruptedWords()` ("every section you confirm is uploaded, even one filed
  already") and `filingLineWords()` ("To file it again, choose it again") say what now happens.
- ✂ **Progress per file** on the File screen: each section's state (waiting, uploading, filed, refused), and
  "12 of 30 filed". The first to go if the code runs late: today's one line ("Filing 12 of 30: …") stays.

**Acceptance**
- [x] The same scan chosen again after a reload: every section on record as filed is locked, **Confirm all ready**
      leaves it out, and nothing is uploaded twice, after a run cut short and after one that ended.
- [x] **File again** on one filed row files that section alone, under the `(2)` its row showed, and no other.
- [x] ✂ Progress shows each section's state and the running count.
- [x] With the network cut after 10 of 30 uploads, resuming files the remaining 20 and nothing twice (on
      test folders, checked in Drive).
- [x] After a reload, dropping the same scan resumes the run. A different scan does not resume it, and says so, but
      can be reviewed and filed as its own.
- [x] `node tools/test.mjs` passes.

---

## WO-5.9 — The run report

**Ship** 1 · **Status** ✅ DONE — 2026-12-24 · **Size** S · **Depends on** WO-5.4
**Closes roadmap** Phase 5 → "Run report kept: what was filed where, what stayed unresolved, the scan's hash —
not the scan (rubricPrint §17)."

**Why it exists.** The refused run is the one somebody needs to reconstruct later (rubricPrint §17). The run
record already holds what happened; the teacher needs to read it, and to keep it outside the app if they
choose.

**Deliverables**
- **The run's summary** at the end of every run, and for any past run from the File screen: filed (student,
  file name, folder), refused (student, why), unresolved (page range, reason), the arithmetic, the scan's name
  and SHA-256.
- **Download the report** as a plain text file, named by the run's date only (no student data in the file
  name, so it can sit in Downloads safely).
- The scan is not kept anywhere; the summary says "Keep the paper and the scan until the filed copies are
  checked." (ROADMAP § The risk).

**Acceptance**
- [x] Every run, including one that filed nothing, has a summary, reachable later.
- [x] The downloaded report lists every filed, refused and unresolved section and the scan's SHA-256, and its
      file name holds only a date.
- [x] `node tools/test.mjs` passes.

---

## WO-5.12 — File all refused sections again leaves the ⚠ Long ones to you

**Ship** 1 · **Status** ✅ DONE — 2026-12-24 · **Size** S · 🚩 · **Depends on** WO-5.6, WO-4.16 · *opened 2026-12-24 by the
owner, from WO-4.16's verdict; runs before WO-5.10's real filing (sitting C)*
**Closes roadmap** (no box): it closes the second way past Phase 4's "suspicious length" check, before the first
real filing.

**Why it exists.** WO-4.16 stopped **Confirm all ready** from ticking a ⚠ Long section, because a cover the reader
missed can hide another student's pages inside it. **File all N refused sections again** does not look at that mark. A
section can be swept while it is not long, be refused by Google, and only then turn long, because a change elsewhere in
the review moved its assignment's norm. That button then sends it with no fresh look at its pages. WO-4.16's implementer
and verifier both found this by reading the code; **neither ran it**, so reproduce it first.

**The rule kept.** Long stays **soft** (the owner, 2026-12-16): the section is not held for its length, and one tap on
its own row still sends it. As in WO-4.16, that tap is its own, not part of a sweep.

**Reference.** `app/shell/file.js` `againKeys()` and `fileAgain()` (what `'all'` sends), `paintSend()` (`again`, the
number on the button), `confirmAllReady()`; `app/shell/file-send.js` `paintFiling()` (draws the button when more than one
would go); `app/shell/file-review.js` `reviewRows()` (`long`, `fileAgain`), `softWords()`, `longLeftWords()`;
`design/RULES.md` BTN-03, BTN-04, A11Y-07; `.claude/dispatch/WO-4.16-verdict.md`, finding 3.

**Deliverables**
- **The all-at-once button skips every refused section that is ⚠ Long now**, however it was confirmed the first time: a
  refusal clears the tick, so the app no longer knows whether it was made by hand. The cost is one tap on its row.
- **The number on the button is the number it sends.** It is drawn, as now, only when it would send more than one.
- **The screen says what was left and why**, beside the button, or in the same callout when there is no button: how many
  refused ⚠ Long sections wait for their own **File again**, after a look at their pages.
- **The row's own File again is unchanged**, long or not, and so is **Pick this folder…**.
- **Tests** (`tools/tests/file-send.test.mjs`): the sequence above, from sweep to refusal to a change that turns the
  section long; 'all' sends none of its pages, and its own File again sends it.
- **`TESTING.md`**: § WO-5.12 written, and § WO-5.10 corrected where its words or its cache version change.

**Out of scope**
- Holding a long section, or changing `quarantine.js`, the norm or the sum.
- Remembering across a refusal whether a tick was made by hand or by the sweep.
- **File again…** on a section already filed (WO-5.8): it takes one section at a time already.

**Acceptance**
- [x] A section swept, refused, and then turned ⚠ Long by a change elsewhere is not sent by File all N refused sections
      again: none of its pages are in the uploads. The same test fails on the code as it was.
- [x] The number on the button equals the number of sections it sends, and the button is not drawn when it would send
      fewer than two.
- [x] The screen gives the number of refused ⚠ Long sections left and what to do about them, including when no button is
      drawn.
- [x] A refused ⚠ Long section is sent by its own File again in one tap.
- [x] With no refused section ⚠ Long, the button, its number and every word are as before.
- [x] Checked in Chrome by Playwright with uploads refused by a stand-in for Google, at desktop width and at 640 px.
- [x] `TESTING.md` § WO-5.10's steps match the screen.
- [x] `node tools/test.mjs` passes.

---

## WO-5.10 — The Ship 1 run

**Ship** 1 · **Status** 🔨 IN PROGRESS — owed: the owner's run, sittings A to D (TESTING.md § WO-5.10), by Jan 8 · **Size** M · 🚩 · **Depends on** every Phase 2–5 work order except WO-2.2 · *WO-2.2 excepted by the owner, 2026-12-24: it stays open for its real revoke only (line 4)*
**Closes roadmap** Phase 5 → "🚩 **Ship 1 run**: one real class, one homework assignment, end to end, every
page reconciled, the filed PDFs opened and checked in three students' folders."

**Why it exists.** Ship 1 is judged on criteria, on the real run, not on how finished it feels (ROADMAP § What
"Ship 1" means). This work order is that run, done once, recorded, and handed to WO-G1 as its evidence.

**Reference.** ROADMAP § What "Ship 1" means; gates.md WO-G1; rubricPrint §13 (grade the paper, then scan).

**Deliverables**
- **The owner's sitting** (👤), on the laptop, on the live site, with one real class and a homework
  assignment (a low-stakes first run, rubricPrint's laddered rollout):
  1. A backup downloaded first.
  2. Folders confirmed for the class (no student with "no folder yet").
  3. Printed, duplex, preflight passed; sheets handed out and collected.
  4. Graded on paper, then scanned at 300 dpi.
  5. Reviewed: every unresolved section resolved or left unresolved on purpose; the arithmetic checked by
     hand against the scan's page count.
  6. Filed.
  7. **Three students' folders opened in Drive** (from the teacher's account), each filed PDF opened and
     checked page by page against the paper.
  8. A backup downloaded after.
- **`TESTING.md` § WO-5.10**: the date, the class size and page counts, the arithmetic, every unresolved
  section and what was done with it, any refusal, and the three checks, **with no student names**.
- The paper and the scan kept until all filed copies have been checked (a desk rule, written in the record).

**Acceptance**
- [ ] 🙋 One real class and one homework assignment are filed end to end, recorded in `TESTING.md` without
      names.
- [ ] 🙋 Pages ready + unresolved = scanned, checked by hand against the scan.
- [ ] 🙋 Three students' filed PDFs are opened in their folders and match the paper, page for page.
- [ ] 🙋 No file landed in a folder other than its student's (each filed file's folder, from the run report,
      matches the student's folder on the Roster screen).
- [ ] 🙋 At the same copier visit, WO-4.8's deferred check: a fictional cover with its code taped over,
      printed at the copier's default (Fit to printable area), shows its whole name block on the review
      screen (TESTING.md § WO-4.8, step 8). Noted in TESTING.md § WO-4.8.
- [ ] `node tools/test.mjs` passes on the commit the run used.

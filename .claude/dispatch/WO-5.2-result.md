# WO-5.2 result: Upload one PDF per confirmed section

Implementer, 2026-12-23. Nothing committed or pushed. ROADMAP, the dashboard and the work order's Status are untouched.

## 1. Acceptance, line by line

**1. [ ] On localhost, with test folders mapped to fictional students, each confirmed section lands as one PDF in its student's folder, named as the review showed, holding exactly its pages.**
Not ticked. It needs a real Google account and Drive, so it is the owner's 🙋 step. `TESTING.md` § WO-5.2 has an 11-step "At the desk" run. It restores the review-30 backup, maps three fictional students to test folders, changes one student's folder after the review and before filing, files, and checks the names, folders and page counts in Drive.
What I could check without Google:
- `tools/tests/file-send.test.mjs`, check 1, runs the real tap path: `file.js fileConfirmed()` → `file-send.js runFiling()` → `core/logic/file-job.js` → real `core/pdf/section-pdf.js` (vendored pdf-lib) → real `google/upload-pdf.js` → the stand-in Drive (`tools/tests/lib/fake-google.mjs`).
  - It uses a real 60-page PDF in which page p is 600+p pt wide.
  - With 27 sections confirmed (one ready section left unconfirmed), it made 27 files. Each is in its student's `folderId`, has `f.name === row.file`, and reads back with exactly its pages, checked page by page by width.
  - Nothing was made for the held sections or the unconfirmed one.
- In real headless Chrome (installed Chrome, throwaway profile, localhost:5178, sw v52, fictional backup and scan), with no Google:
  - The block drew correctly: the "Test only." caution callout, and a disabled "File confirmed sections" button.
  - One Confirm gave "File 1 confirmed section".
  - Confirm all ready gave "File 28 confirmed sections", and the File button became the `.primary`.
  - No console errors. A screenshot looked right.

**2. [x] An unresolved or unconfirmed section handed to `fileSections()` is refused by page range, and nothing is uploaded for it (a test with a fake adapter).**
`tools/tests/file-job.test.mjs`, "ONLY CONFIRMED…":
- Setup: every section of the fixture review is handed in, with two ready sections left unconfirmed.
- The held sections come back as `{status:'refused', why:'unresolved', reason, pages:[from,to]}`. The unconfirmed ones come back with `why:'not_confirmed'` and their `pages`.
- The adapter is called 26 times. The section-PDF stand-in is never called for a refused section.
- The check "a section handed in unjudged, or ready with no code, or excluded…" makes 0 adapter calls.

**3. [x] A student whose folder was changed after the review gets the new folder (a test).**
- `file-job.test.mjs` "THE FOLDER NOW": the upload's folderId and the answer's are the new folder, and nothing goes to the old one. A folder removed after the review gives `no_folder`, and no upload is attempted.
- "THE FOLDER AT THAT MOMENT": a folder changed between uploads within one run is used for the later upload.
- `file-send.test.mjs` "A FOLDER CHANGED AFTER THE REVIEW, before the tap": end to end, the file lands in the new folder in the stand-in Drive, and nothing goes to the old one.

**4. [x] The file name travels only in the request body; no address holds a name or student id (`addresses.test.mjs` lists the upload call).**
`tools/tests/addresses.test.mjs`:
- The SINKS comment gains a `file  POST UPLOAD_URL…` entry, and request.js's listed reason mentions the filing upload.
- A new check, "the filing upload (google/upload-pdf.js)…", asserts:
  - `UPLOAD_URL === 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id'`;
  - the file makes exactly one `request()` call, to `UPLOAD_URL`;
  - the metadata goes through `multipart(uploadMeta(...))`.

`upload-pdf.test.mjs` shows the URL sent equals `UPLOAD_URL`. It holds none of the file name, the student's names, the student id, the folder id or the token. The name and parents are read back from the multipart body. `file-send.test.mjs` asserts that every address in a 27-file run is that constant.

**5. [x] `node tools/test.mjs` passes, and the seam check passes.**
- `node tools/test.mjs` (run last, after all edits) printed `exit 0`, 64 lines `ok`, no `FAIL`, and `all passed`. Its first line was `ok    check-core.mjs: 22 file(s) under app/core/`.
- `node tools/check-core.mjs` printed `check-core: ok, 22 file(s) under app/core/, nothing reaches outside the core`, exit 0.
- Conformance (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`) printed `0 violations · 1 warning` (the existing `mockups/interface.html` SHAPE-01 warning) and `PASS`.

## 2. Files changed

New:
- `app/google/upload-pdf.js`: `createUploadPdf({token, fetch, onTokenRefused})` → `uploadPdf({folderId, name, bytes, appProperties})`.
- `app/core/pdf/section-pdf.js`: `openScan(libs, bytes)` and `sectionPdf(libs, scan, from, to)`.
- `app/core/logic/file-job.js`: `fileSections(sections, ctx)` and `FILE_REFUSALS`.
- `app/shell/file-send.js`: the tap (`runFiling`), the words, and `paintFiling`.
- Tests: `tools/tests/file-job.test.mjs`, `file-send.test.mjs`, `section-pdf.test.mjs`, `upload-pdf.test.mjs`.

Changed:
- `app/google/request.js`: new `multipart(meta, bytes, prefix)`.
- `app/google/snapshots.js`: now uses `multipart()`. The body is identical; only the inline builder was removed.
- `app/google/README.md`: describes `upload-pdf.js`.
- `app/shell/file.js`:
  - keeps the File handle (`scan.file`, `size`, `modified`) and a `filing` state on the scan;
  - adds `fileConfirmed()`, `paintSend()` (the primary swap) and `setFilingAllowedForTests()`;
  - blocks reading a new scan while one is being filed;
  - header rewritten (MEMORY; WRITES NOTHING; SENDS NOTHING BUT THE FILING; hooks).
- `app/shell/shell.js`: the `data-file-send` hook, documented and wired.
- `app/index.html`: the `.file-send` block under the review, and the `pf-note` reworded so it stays true.
- `app/shell/shell.css`: `.file-send` spacing. No new tappable class: the button is `.class-action-btn`, which already has 44px in the coarse block.
- `app/sw.js`: bumped to v52, with the 4 new files added to SHELL.
- `docs/core-contract.md` § 2e: an "As built (WO-5.2)" note.
- `tools/tests/addresses.test.mjs`: the upload listed, plus a check.
- `tools/tests/file-review.test.mjs`: the "sends nothing" check rewritten honestly. `file.js` may now import `./file-send.js` and nothing from google/auth directly. `file-send.js`'s imports are pinned to an exact list. New ids and the `data-file-send` hook are checked.
- `tools/tests/folder-change.test.mjs`:
  - `core/logic/file-job.js` is listed as the first core file that names `folderId`, as evidence. It is checked never to write it on a record.
  - `google/upload-pdf.js` is listed in SHELL_WRITERS.
- `tools/tests/libs.test.mjs`: `shell/file-send.js` added as a `libs.js` importer.
- `TESTING.md`: `### WO-5.2` added after WO-5.1.

Also generated, not committed: `data/review-30-scan.pdf`, from `node tools/make-review-scan.mjs`, used for the Chrome check. `data/` is gitignored.

## 3. Decisions the work order did not settle

- **Scan bytes at filing time: keep the File handle, not the bytes.** A File from an input or drop is the browser's handle on the file on disk, so keeping it costs no memory. On the tap, `file-send.js` reads it once, checks that its size and the PDF's page count still match what was reviewed (otherwise `scan_changed` or `scan_gone`, and nothing is sent), parses it once, and lets it go after the run. The header's MEMORY account says this. I rejected two alternatives:
  - keeping the bytes would hold about 50 MB for as long as the review is open;
  - re-picking the file adds a step that could pick the wrong scan.
- **How the libraries reach `file-job.js`.** `core/logic/` may touch no library (check-core). So `ctx.sectionPdf(from, to)` is `section-pdf.js` bound by the shell to the libraries and the parsed scan. "ctx holds the libraries" is met in that form. ctx is `{roster, titleOf, store, google, sectionPdf, onProgress}`.
- **`ctx.roster` may be a function, and the shell passes one.** It returns `rosterSnapshot(store.getDoc())` and is read before each upload, so "at that moment" holds even within a run.
- **Every section is handed in, not only the confirmed ones.** Each is answered (held ones refused by range), and the `(2)` suffix counts earlier sections the same way the review does. That is why the names equal the review's, tested for both plain and filed years and for a kept duplicate. The section must carry `confirmed: true` and `status: 'ready'`.
- **Refusal names beyond the three adapter names.** These are the file job's: `unresolved`, `not_confirmed`, `unknown_student`, `unknown_assignment`, `no_folder`, `pdf_failed`, `upload_error` (the adapter threw), and `not_attempted`.
  - The run **stops** on `not_signed_in`, `network` or `upload_error`. Every confirmed section after the stop is `not_attempted`, never skipped silently.
  - Pausing and continuing is left to WO-5.6.
- **Adapter mapping.**
  - `no_token` → `not_signed_in`, with nothing sent and `onTokenRefused` not called.
  - A 401 → `onTokenRefused()` (auth.js `refused()`, handed in, because `app/google/` cannot import the shell), then `not_signed_in`.
  - A 2xx with no id, or with the body cut off → `network`, because the file may be there.
  - Every other non-2xx → `upload_refused` with `status`.
  - The return shape is `{ok:true, fileId}` / `{ok:false, reason, status?}`, matching request.js and snapshots. core-contract.md's sketch says `{ fileId }`, and the As-built note records the difference.
- **No size check on the upload answer** (snapshots has `upload_short`). I kept to the three named refusals and requested `fields=id` only.
- **One run per scan once something has filed.** Nothing records the filing yet, so the button is disabled after a run that filed anything, and the line says to choose the scan again. A run that filed nothing (sign-in refused, file changed) can be tapped again.
- **Live site:** the button is shown disabled with a line saying why (BTN-03), not hidden. It is gated on `location.hostname === 'localhost'` (`filingAllowed()`).
- **BTN-04:** Confirm all ready keeps `.primary` while it can be tapped. File becomes the `.primary` once every ready section is confirmed and File can be tapped. Neither is primary when neither can be tapped.
- **A11Y-07:** on the tap, focus moves to the filing line (`tabindex=-1`) because the button disables. The result and the progress are announced through `live-region.js`.

## 4. Out-of-scope temptations declined, and conventions set

Declined:
- Writing a run or filing record, `run.open` (WO-5.4), and tags or `appProperties` content (WO-5.3). `uploadPdf` accepts `appProperties` but the job sends none.
- Pause and continue on 401 or network, and Pick this folder (WO-5.6).
- Progress per section and resume (WO-5.8). The status line does say "Filing 3 of 12: pages …", a single busy line during the tap; tell me if the verifier counts that as WO-5.8's.
- A SHA-256 of the scan (WO-5.4/5.8 need it). Size plus page count is the only guard used now.
- **Not put on WRITE_CONTROLS:** filing writes nothing yet. The comments in shell.js and file-send.js say WO-5.4 must add `[data-file-send]` when filing becomes a write. Flagging it so it is not missed.

Conventions set:
- `request.js multipart(meta, bytes, prefix)` is the one place a Drive multipart body is built.
- Adapter factories take `onTokenRefused`, so `app/google/` never imports `auth.js`.
- Core jobs that need libraries get a bound function in ctx.
- `file-send.js` is the File screen's only path to the network.
- `setFilingAllowedForTests()` is the test switch for the localhost gate.

## 5. Draft CHANGELOG entry (under `## [Unreleased]`)

```
### Added
- File N confirmed sections on the review (WO-5.2): each confirmed section becomes its own PDF (its pages
  copied out of the scan with pdf-lib, core/pdf/section-pdf.js) and is uploaded, one at a time, into the
  folder its student has at that moment, under the name the review showed (core/logic/file-job.js
  fileSections(); google/upload-pdf.js uploadPdf(), a multipart files.create with supportsAllDrives=true,
  the name and folder in the request body, never the address). Held and unconfirmed sections are refused by
  page range; a refused upload is named; a refused sign-in or a lost connection stops the run and says
  which sections were not tried. A TEST on localhost only until filing is recorded (WO-5.4) and tagged
  (WO-5.3): the screen says so, and on the live site the button is disabled with the reason. The scan's
  bytes are read again from the chosen file at filing time, not kept in memory.
### Changed
- google/request.js multipart() builds the one Drive upload body; snapshots.js uses it.
- Service worker cache v52.
```

**PASS WITH MANUAL CHECKS**

WO-5.2 has no failures. Four of the five Acceptance lines are verified here, and the mechanical pass is clean. Line 1 needs a real Google account and real Drive folders, so it is yours.

**You have 1 thing to run** (laptop, Chrome, localhost:5178, signed in, about 15 minutes; `TESTING.md` § WO-5.2 has the 11 steps):
- [ ] Map three fictional students from the review-30 backup to test Drive folders. Read `data/review-30-scan.pdf` and confirm its sections. Change one student's folder after the review and before filing. Tap **File N confirmed sections**. In Drive, check that each confirmed section is one PDF in its student's folder (the changed student's file in the new folder), named as its row showed, with exactly its pages. Check that nothing was made for the held or unconfirmed sections.

## Acceptance

1. **Needs you.** Each confirmed section lands as one PDF in its student's folder, named as the review showed, with exactly its pages.
   - **What I established here:** the static preconditions are all present.
     - CSP `connect-src` already allows `https://www.googleapis.com` (`app/_headers:151`).
     - The address is the constant `UPLOAD_URL` with `supportsAllDrives=true` (`app/google/upload-pdf.js:46`).
     - The button is wired in `app/shell/shell.js:574`, and `ensureToken` is called before any await (`app/shell/file-send.js:144`).
     - `tools/tests/file-send.test.mjs` passes. It runs the real tap path, real pdf-lib, a 60-page PDF where each page has its own width, and a stand-in Drive. It checks 27 files for their folder, name and exact pages.
   - **What remains:** real Drive accepting the upload into a real folder, and the file name and contents as Drive shows them.
2. **Verified.** An unresolved or unconfirmed section is refused by page range, and nothing is uploaded for it.
   - `app/core/logic/file-job.js:115-127`: `willFile` requires ready, `confirmed === true`, a code and not excluded. Everything else gets `not_confirmed` or `unresolved` with its `pages: [from, to]`, before any PDF is made or upload called.
   - `tools/tests/file-job.test.mjs:101-130`: the stand-in adapter is called 26 times, no PDF is made for a refused section, and the counts are `[26, 4, '']`. Line 132 adds that a section handed in unjudged, excluded, or ready with no code causes 0 adapter calls.
3. **Verified.** A student whose folder changed after the review gets the new folder.
   - `file-job.js:133` reads the roster snapshot again before each upload (`snapshotNow(ctx)`), and the shell hands it as a function (`file-send.js:177`).
   - Tests: `file-job.test.mjs:144` (changed after the review; a removed folder gives `no_folder`), `:164` (changed mid-run) and `file-send.test.mjs:194` (end to end, nothing lands in the old folder).
4. **Verified.** The file name travels only in the request body, and `addresses.test.mjs` lists the upload.
   - `upload-pdf.js:79-80`: the metadata goes through `multipart(uploadMeta(...))`, and the address is the constant.
   - `tools/tests/addresses.test.mjs:139-147` lists the upload in SINKS. The new check at `:210-219` pins `UPLOAD_URL` and its single `request()` call.
   - `upload-pdf.test.mjs:49` asserts the URL holds no name, student id, folder id or token.
5. **Verified.** `node tools/test.mjs` and the seam check pass (I ran it; output below).

## Mechanical pass (run by me)

- **`node tools/test.mjs`:** first line `ok    check-core.mjs: 22 file(s) under app/core/`, then `ok    no dependency manifest outside .git/ (ARCH-10)`, then every test `ok`, including `file-job`, `file-send`, `section-pdf` and `upload-pdf`. It ended `all passed`, exit 0.
- **`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`:** `0 violations · 1 warning` (the existing `mockups/interface.html:96` SHAPE-01 warning), `PASS`, exit 0.
- **`git status --short`:** only the files the result names, plus the phase file's Status line set to AWAITING VERDICT (the orchestrator's). `git log -1` is `e7a5548`, the brief's starting commit, so nothing was committed or pushed.
- **Standing sweep:** clean.
  - No dependency manifest or `.env` was touched.
  - No `prefers-color-scheme`, `data-theme` or CSS custom property in the changed files.
  - No new `localStorage` or `sessionStorage` use.
  - `file-job.js` imports only `./naming.js`; `section-pdf.js` imports nothing and reads `libs.PDFLib` as handed in.
  - No new files under `data/samples/`; `data/` remains ignored.
  - No name, id or token in any address.
- **Browser:** I cleared the old v51 service worker and reloaded localhost:5178. The console shows 0 errors and 1 existing warning (the apple-mobile-web-app-capable deprecation). The filing block is in the DOM with a disabled **File confirmed sections**, inside the review, which stays hidden until a scan is read.
  - I could not click through with a scan loaded: there is no file-upload tool here, and the 1.4 MB fixture is not served from `app/`. The confirm and count states are covered by `file-send.test.mjs:214` and `:232`.
  - I stopped the server I started.

## Fixture assumptions named

- **Wrong folder:** a wrong-folder bug would be invisible if fixture students shared a folder id. They do not: `review-30-backup.json` has 30 students and 30 distinct, non-empty `folderId`s.
- **Wrong pages:** a wrong-page-range bug would be invisible if pages looked alike. Each test page is 600+p pt wide, so an off-by-one shows.
- **Wrong name:** a naming bug would be invisible if no file needed `(2)`. The `-filed-` backup and the kept-duplicate case cover that (`file-job.test.mjs:181`, `:197`).

## Boundaries

- **Out of scope honoured.** No record, `run.open`, run or filing write, and no tags: `uploadPdf` accepts `appProperties`, but the job sends none (`file-job.js:160`). Filing is on for localhost only, and the screen says it is a test (`file-send.js:54-73`).
- **Two judgement calls, neither a failure:**
  - The run stops on `not_signed_in` or `network`, and the rest are marked `not_attempted`. This is the minimal form; WO-5.6's pause-and-continue is not built.
  - A single busy line, "Filing 3 of 12: pages …" (`file-send.js:207`), appears during the tap. It is not WO-5.8's per-section progress, but you may decide whether it counts as WO-5.8 work.
- **Ticks are true.** The phase file's Acceptance boxes are unticked. In `TESTING.md` § WO-5.2, lines 2 to 5 are ticked with evidence I confirmed, and line 1 is unticked.
- **The reasoning held.** The folder is read at upload time from the snapshot, not from the review. Uploads run one at a time (`file-job.js:121-173`, each awaited, and the test checks at most one in flight). Only confirmed sections are filed.
- **Choice worth knowing:** the scan's bytes are not kept between reading and filing. `scan.file` (the File handle) is kept, and the bytes are read again on the tap, with size and page-count guards (`app/shell/file.js` header MEMORY, `file-send.js:150-169`). That keeps the header's memory account true.
- **Flag for WO-5.4:** `[data-file-send]` is not on `WRITE_CONTROLS`. That is correct now, but WO-5.4 must add it.

## Files inspected

- c:\dev\portfolios\plans\work-orders\phase-5-file-to-drive.md
- c:\dev\portfolios\.claude\dispatch\WO-5.2-brief.md
- c:\dev\portfolios\.claude\dispatch\WO-5.2-result.md
- c:\dev\portfolios\app\core\logic\file-job.js
- c:\dev\portfolios\app\core\pdf\section-pdf.js
- c:\dev\portfolios\app\google\upload-pdf.js
- c:\dev\portfolios\app\google\request.js
- c:\dev\portfolios\app\google\snapshots.js
- c:\dev\portfolios\app\shell\file-send.js
- c:\dev\portfolios\app\shell\file.js
- c:\dev\portfolios\app\shell\shell.js
- c:\dev\portfolios\app\shell\shell.css
- c:\dev\portfolios\app\index.html
- c:\dev\portfolios\app\sw.js
- c:\dev\portfolios\app\_headers
- c:\dev\portfolios\docs\core-contract.md
- c:\dev\portfolios\tools\tests\file-job.test.mjs
- c:\dev\portfolios\tools\tests\file-send.test.mjs
- c:\dev\portfolios\tools\tests\addresses.test.mjs
- c:\dev\portfolios\tools\tests\file-review.test.mjs
- c:\dev\portfolios\tools\tests\folder-change.test.mjs
- c:\dev\portfolios\tools\tests\libs.test.mjs
- c:\dev\portfolios\TESTING.md
- c:\dev\portfolios\plans\work-orders\run-order.md

## What comes next

Row 36 of `plans/work-orders/run-order.md` is **WO-5.3, Tag every upload** (S). It depends only on WO-5.2, so it can start once you accept this verdict. It does not need line 1 run first, though that check would also show the tagless upload working before tags are added. Row 37, WO-5.4, then needs WO-5.1 (done) and WO-5.3.

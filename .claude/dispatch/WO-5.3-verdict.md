**FAIL**

There is one ❌, on Acceptance line 2. It comes from the line's wording, not from a code defect. I found nothing in the build to repair, and the student-data protection the line exists for holds. The line as written is false of this repo, so I can't mark it verified, and rewording it is the owner's call. If the owner rewords it, this becomes **PASS WITH MANUAL CHECKS**, with one real-Drive run left.

## Acceptance

**1. 🙋 "A filed PDF shows the five properties (read back with `findFiledFiles()`)."**
- **Established here, in Playwright** at http://localhost:5178/, service worker v53, with my own stand-ins for Google sign-in and Drive:
  - I dropped in `data/review-30-scan.pdf`, confirmed three rows and tapped "File 3 confirmed sections". It said "Filed 3 of 3 confirmed sections."
  - The TESTING.md console calls then listed all three, over two list pages. Each had `pf` 1, its own `studentId`, `a_review30`, one shared `runId` (`rn_kz8wmmk0qa`) and `pages` 2-3, 25-26 and 53-54.
  - Filtering by student and by run worked, and a trashed file came back with `trashed: true`.
  - There were no console errors and nothing was blocked by the Content Security Policy.
- **What remains:** the owner's real Google account, to show that real Drive stores the tags and accepts this exact search.

**2. ❌ "Every Drive search's address holds only the `pf` tag; the test proves no student id, name or run id can reach a query string."**
- **First half, false as written.** These searches were there before this work order, and the brief said not to rework them:
  - `app/google/export-tab.js:79` searches by `pfTemp`.
  - `app/google/snapshots.js:69` searches by `pfRole`.
  - `app/google/snapshots.js:63-64` searches by `pfRole` plus `pfSha256`, the prompt fingerprint that CLAUDE.md allows.
- **The new search** names `pf` alone (`app/google/find-filed.js:46`), but later pages add Google's `pageToken` to the address.
- **Second half, true.** `tools/tests/google-queries.test.mjs` proves it. In a scratch copy I put the student id into the list address, and that test, `addresses.test.mjs` and `find-filed.test.mjs` all failed, as they should.
- **Fix: owner's wording, no code change.** For example: "Every Drive search names only app-wide tags (and, for snapshots, the prompt's SHA-256), and the filed-PDF search names only `pf`; the test proves no student id, name or run id can reach a query string."
- **Related owner decision:** CLAUDE.md says an address "may carry only two things", and `pageToken` is neither. The work order requires paging, and `files.list` takes the cursor in the address. The cursor is opaque, comes from Google and goes only to Google. CLAUDE.md needs a line allowing it.

**3. ✅ "`node tools/test.mjs` passes, including `addresses.test.mjs`."** I ran it: exit 0, 66 `ok` lines, `all passed`, with `ok    tools/tests/addresses.test.mjs` among them. The implementer's tick on this line is true.

## Manual check for the owner (laptop, Chrome, real Google account; TESTING.md estimates about 5 minutes)

Full steps are in `c:\dev\portfolios\TESTING.md` § WO-5.3. Use a test folder and the made-up student only.
- [ ] Download a backup of your own year, and make an empty test folder shared with nobody.
- [ ] Run `node tools/make-review-scan.mjs`, then `node tools/serve.mjs`. Restore the review-30 sample, sign in, and set Alder, Bram's folder to the test folder.
- [ ] File Alder, Bram only. Then, without reloading, paste the step 5 code in the console. Pass: one row with `pf` 1, RV02RA, a_review30, an `rn_…` run id and pages 2-3.
- [ ] Trash that PDF in Drive and run the code again. Pass: the same row with `trashed` true.
- [ ] Restore your own year and delete the test folder.

## Mechanical pass

- `node tools/test.mjs`: exit 0, `all passed`, `check-core.mjs: 23 file(s) under app/core/`, and no `SKIP` or `FAIL`.
- Conformance: exit 0, `0 violations · 1 warning`, `PASS`. The warning is `mockups/interface.html:96`, a file this work order did not touch.
- `git status --short`: 15 modified and 6 untracked files, the same before and after my checks.
- Standing sweep:
  - No dependency manifest, dark-mode hook or CSS custom property was added.
  - No new `localStorage` use, and no core import from outside `app/core/`.
  - `data/samples/` is unchanged, and the new test names and ids are made up.
  - No `.env` file appears in the change list.
- Two more mutations in the scratch copy were caught: wrong `pages`, and the `runId` tag dropped.

## Fixture assumption

- **`findFiledFiles()`:** a bug would be invisible if the data held one student, one run, one page of results and no trashed files. The fixtures break all four: three students, two runs, pages of 3 with awkward cursor characters, one trashed file, and other app files that must not be listed.
- **Upload tags:** a wrong id would hide if there were one section. The test files 28 sections in each of two runs and checks each one.
- **Not broken by any fixture:** the fake Drive ignores `corpora`, `supportsAllDrives` and `includeItemsFromAllDrives`. Files in a real shared-drive folder are therefore untested, and the desk run doesn't cover them unless the test folder is on a shared drive. The implementer says so too. It matters by WO-5.7, which may read "not listed" as "deleted".

## Boundaries

- **Scope honoured.** There are no run or filing records, no comparison with Drive, no new screen and no retries. The run id is made once and returned as `runId`, ready for WO-5.4. Filing is still localhost only.
- **Reasoning kept.** Student and run are matched in the page, never in the query. If any page of the list fails, the whole list is refused.
- **Ticks.** Only line 3 is ticked, in TESTING.md. No owner line was ticked.
- **Nothing committed.** HEAD is still `826e40d`, the brief's starting commit. CHANGELOG.md and CLAUDE.md are unchanged. The work order's Status now reads `🔍 AWAITING VERDICT — 2026-12-23`; I did not establish who set it.

## Files inspected

- **App, read in full:** `c:\dev\portfolios\app\core\logic\filed-tags.js` and `c:\dev\portfolios\app\google\find-filed.js`.
- **App, read as diffs:** `file-job.js`, `file-send.js`, `file.js`, `request.js`, `upload-pdf.js`, `sw.js` and `app\google\README.md`. I also read parts of `file-send.js` and `auth.js`, and the search lines in `export-tab.js` and `snapshots.js`.
- **Tests:** `google-queries.test.mjs` and `find-filed.test.mjs` in full, and the diffs of `addresses`, `file-job`, `file-review`, `file-send` and `lib\fake-google.mjs`.
- **Docs:** the phase 5 file (its header and WO-5.3), `run-order.md`, the diffs of `TESTING.md` and `docs\core-contract.md`, the brief and the result.

## What comes next

Row 37, **WO-5.4: Record each filing, and the run** (M, 🚩), depends on WO-5.1 and WO-5.3. WO-5.1 is done (2026-12-17). WO-5.3 is not, so **WO-5.4 is blocked** until the owner settles line 2's wording and does the real-Drive run.

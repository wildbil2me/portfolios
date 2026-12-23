**PASS WITH MANUAL CHECKS**

All five Acceptance lines are ✅ and nothing failed. One real-Drive run is left for the owner. No Acceptance line depends on it, but a stand-in for Google cannot prove what it checks.

## For the owner (one sitting, laptop, Chrome, real Google account)
- [ ] `c:\dev\portfolios\TESTING.md` § WO-5.7, "At the desk", steps 1-10. The implementer estimated 15 minutes. Use test folders and the fictional roster only.
  - **Established here:** the app's behaviour for each answer Google might give. WO-5.3 already recorded, on real Drive, that the tags read back and `trashed` turns true.
  - **Still to see on real Drive:**
    - how soon a new upload is listed (the five-minute wait is our figure, not Google's)
    - that a permanently deleted file leaves the list
    - that the newly requested `createdTime` arrives and dates a restored run

## Acceptance
I ran the browser checks myself on http://localhost:5178/. Google was stood in by a page script, and I read IndexedDB before and after the steps that matter.

1. ✅ **An open upload that landed becomes a filing; one that did not is closed and can be filed again.**
   - I seeded a run cut short with two filings and two open uploads. Google was not called before the tap.
   - Record 2 changes made pages 6-7 a filing and moved 10-11 to `unresolved` as `not_uploaded`. The run stayed `"filing"`, showing 6 + 54 = 60.
   - I then read the real `data/review-30-scan.pdf` and filed 10-11 alone. It went up under the same name, with the five tags.
   - With the scan still on screen, I gave two uploads a 503, one of which had landed. Both rows said "May be filed". The unlanded one was refused as too recent, then offered once the page clock moved on six minutes. After recording, one row was Filed and the other Ready, and the run was `"done"`.
2. ✅ **With filings removed, every tagged file is proposed and confirming restores them.**
   - With filings and runs emptied, all 4 of this year's files were offered, and 0 were on disk until I confirmed. Then 4 of 4 matched on file id, name, pages, student, assignment, folder and run.
   - A second check offered nothing. A file from another year and one with bad tags were shown and left alone.
   - In Node I also ran the case where filings are lost but the ended run is kept. Both were restored and the run's totals were unchanged.
3. ✅ **A trashed file is named as gone and nothing is deleted.** One file trashed and one unlisted showed as "in Drive's trash" and "no longer listed". There was no Record button, and filings and runs were identical afterwards.
4. ✅ **The only Drive search is by `pf`.** Every list request I logged was the same constant address, `q=appProperties has { key='pf' and value='1' }`. `google-queries.test.mjs` holds the whole address and passes.
5. ✅ **`node tools/test.mjs` passes:** "all passed", exit 0.

**Deliverable "a number already used stays used":** ✅ `naming.js` `usedSoFar()` feeds both the forecast and the upload. The plain file plus `(3)` on record gives `(4)` in my own run.

**Refusals:** no network, a 500 and an empty list (as from another account) each said so and left the record unchanged. A 401, a stale confirmation, a read-only window and a paused run are covered in Node only. I did not repeat those in the browser.

## Mechanical pass
- **`node tools/test.mjs`:** "all passed", exit 0. I read the last 60 lines of output, and no SKIP appears in them.
- **Conformance:** "PASS — 0 violations across 1 app", 1 warning (`mockups/interface.html:96`, a file not touched here), exit 0.
- **`git status --short`:** 31 entries, matching the result's file list plus the brief and the result. HEAD is still `bf584a5`, so nothing was committed.
- **Sweep, clean:**
  - no dependency manifest, theme code or CSS custom property
  - no new `localStorage` use; the existing keys go through the prefix
  - no student data added under `data/`, and no id or name in an address
  - no console call in the new files
  - the seam check passes inside the test run
  - no `.env` file in git status; I did not look for one
- **Browser console:** 0 errors. The only warning is the existing `apple-mobile-web-app-capable` deprecation.
- **390 px:** no sideways scroll. I did not measure the 44px touch height.

## Fixture assumption
A bug would be invisible if the data held one year, one account, a list that matches the record exactly, and a correct clock.
- **Broken by the data:** another year's file, bad tags, an empty list, an upload seconds old, and a gap in the numbers.
- **Not broken:**
  - One year filed from two Google accounts. The implementer declares this as a limit, and the screen's words allow for it.
  - A clock that was wrong when the upload began (first note below).

## Boundaries
- **Scope:** nothing from WO-5.8, 5.9, 5.11 or Phase 6 was built. `filingAllowed()` is unchanged. `goneFilings()` is exposed for Phase 6, as the brief asked.
- **Why it exists:** intact. Gone is never written, and nothing is recorded without a tap.
- **`folder-change.test.mjs` edit:** the implementer asked for this to be checked. It is sound: `reconcile-drive.js` only passes `folderId` on to `recordFiling()` as evidence, and no student is written.
- **Ticks:** the phase file's Acceptance boxes are still unticked. The five ticks in `TESTING.md` are supported, and the desk run is not ticked.

## Notes, not failures
1. **`c:\dev\portfolios\app\core\logic\reconcile-drive.js:121`** uses `Math.abs(age) >= LAG_MS`, but its header (line 40) says "started LAG_MS or more before". An upload stamped more than five minutes in the *future* is therefore treated as settled.
   - I confirmed it: an entry stamped 12:10, checked at 12:01, was offered as not uploaded.
   - It needs the computer's clock to be set back between the upload and the check, and the teacher must still confirm. The cost would be a possible duplicate filing.
   - It may be deliberate, so that such an entry does not wait too long, but neither the header nor a test says so. The owner should decide, or have it documented.
2. **`c:\dev\portfolios\docs\data-model.md` § Runs:** the sentence "`open` is part of the run, the one record already completed in place…" now sits at the end of the new `"restored"` bullet. It belongs to the bullet about entries in `open`, two above.

## Files inspected
- **Read in full:** `reconcile-drive.js`, `file-check.js`, and the diffs of every other changed file under `app/`, `docs/`, `plans/` and `TESTING.md`.
- **Read in part:** the test diffs. I read `file-job`, `file-review`, `folder-change` and `google-queries`. For `file-send` I read only the check titles, and only the opening of `reconcile-drive.test.mjs`.

I stopped the server I started and put the Playwright browser's fictional 2024-2025 record back as I found it.

## What comes next
Row 40a, **WO-5.11, Filing switched on for the live site** (S, 🚩). It depends on WO-5.6 (done) and WO-5.7, so it is unblocked once the owner accepts this and WO-5.7 is marked done. It has its own 🙋: one test filing on the live site.

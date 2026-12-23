**PASS WITH MANUAL CHECKS**

This is the second verdict on WO-5.7, after Correction 2. Both corrections are right. All five Acceptance lines are ✅ and nothing failed. One real-Drive run is left for the owner. No Acceptance line depends on it.

## For the owner (one sitting: laptop, Chrome, real Google account)
- [ ] `c:\dev\portfolios\TESTING.md` § WO-5.7, "At the desk", steps 1-10. The implementer puts it at about 15 minutes. Use test folders and made-up students only.
  - **Established here:** what the app does with each kind of list, using a stand-in for Google.
  - **Still to see on real Drive:** how soon a new upload is listed, that a permanently deleted file leaves the list, and that `createdTime` arrives and dates a restored run.
  - **Old copy of the app:** if that Chrome already opened localhost on the first v57 build, it may keep serving those files, and step 3's "reload once" won't replace them. The only app code that differs is the future-stamp case, which steps 1-10 do not use, so the run is still valid. To be sure of the current files: F12 → Application → unregister the service worker, delete its `portfolios-shell-v57` cache, then reload.

## The two corrections
1. ✅ **An upload stamped in the future waits.** `app/core/logic/reconcile-drive.js:123` now tests `age >= LAG_MS`, with no `Math.abs`. The header says the same.
   - **The new tests catch the old bug.** I put `Math.abs` back in a scratch copy. The core test failed at "300000 ms ahead", with the upload offered as not uploaded. The `file-send` test failed too. Both pass on the real files.
   - **In the browser**, with an upload stamped nine minutes ahead:

     | Case | What the screen did |
     |---|---|
     | Checked now | Said the start time "is ahead of this computer's clock"; the upload stayed in `open` after the other two changes were recorded |
     | Clock 11 minutes on | "Started only a few minutes ago", no Record button |
     | Clock 16 minutes on | Offered as not uploaded |
     | Its file listed, clock normal | Offered as landed |

   - The new words in `file-check.js` are true, and the wording for the other cases is unchanged.
2. ✅ **The misplaced sentence** is back at the end of its own bullet (`docs/data-model.md:177`). The `"restored"` bullet reads correctly without it.

**Scope held.** Since the first verdict, only the two app files, `docs/data-model.md`, two test files, `TESTING.md`, the result and the new brief have changed.

## Acceptance
Browser runs were at http://localhost:5178/, 390 px wide, with sign-in and Drive's list faked in the page and IndexedDB read before and after. I confirmed the browser was serving the corrected file.

1. ✅ **A landed upload becomes a filing; one that did not is closed and can be filed again.**
   - Browser: Google was not called before the tap, and nothing was written before I confirmed. "Record 2 changes" then made pages 6-7 a filing and moved 10-11 to `unresolved` as `not_uploaded`.
   - Filing the closed section again I checked in Node only, on the real store ("CUT SHORT, AND IT DID NOT LAND" passes). The first verdict did it in the browser, and this correction did not touch that code.
2. ✅ **With filings removed, every tagged file is proposed and confirming restores them.** I emptied filings and runs. All 3 of this year's files were offered, with 0 on disk until I confirmed. Then 3 were restored, in one run marked `"restored"` and dated from Drive. A second check offered nothing, and another year's file was left alone.
3. ✅ **A trashed file is named as gone and nothing is deleted.** One showed "in Drive's trash", one "no longer listed". Both filings stayed on the record.
4. ✅ **The only Drive search is by `pf`.** The one address sent was `q=appProperties has { key='pf' and value='1' }`. `google-queries.test.mjs` and `find-filed.test.mjs` pass.
5. ✅ **`node tools/test.mjs` passes:** "all passed", exit 0.

**"A number already used stays used":** ✅ both of its Node tests pass.

## Mechanical pass
- **`node tools/test.mjs`:** run twice, "all passed", exit 0. A search of the second run's whole output found no SKIP and no FAIL.
- **Conformance:** "PASS — 0 violations across 1 app", exit 0. One warning, `mockups/interface.html:96`, a file not touched here.
- **`git status --short`:** 33 entries, all belonging to this work order. HEAD is still `bf584a5`, so nothing was committed.
- **Sweep, clean:**
  - no dependency manifest, theme code, CSS custom property, new `localStorage` use or console call
  - the new core file imports only from the core
  - no change under `data/`
  - no `.env` file in git status; I did not look for one
- **Browser console:** 0 errors. The only warning is the existing `apple-mobile-web-app-capable` deprecation. No sideways scroll at 390 px.

## Fixture assumption
The bug fixed here was invisible because every fixture assumed the clock only moves forward. The new tests break that, from 1 second to 24 hours ahead, including an entry with no time of its own.

Still not broken by the data: one year filed from two Google accounts. The code declares that limit, and the screen's words allow for it.

## Boundaries
- **Out of scope:** nothing from another work order was built.
- **Why it exists:** intact. Gone is never written, and nothing is recorded without a tap.
- **Ticks:** the phase file's boxes are still unticked. The five ticks in `TESTING.md` are supported, and the desk run is not ticked.

## Files inspected
- **Read in full:** `reconcile-drive.js`, `file-check.js`, the `docs/data-model.md` diff, `TESTING.md` § WO-5.7, brief 2, Correction 2 and the first verdict.
- **Read in part:** `reconcile-drive.test.mjs`, `file-send.test.mjs`, `find-filed.js` and `auth.js`.
- **Not re-read:** the diffs of the files this correction did not touch. For those I rely on the first verdict and today's passing tests.

I stopped the server I started and put the Playwright browser's stored record back as it was.

## What comes next
Row 40a, **WO-5.11, Filing switched on for the live site** (S, 🚩). It depends on WO-5.6 (done) and WO-5.7, so it is unblocked once the owner accepts this and WO-5.7 is marked done. It has its own 🙋: one test filing on the live site after the push.

**On the owner's question, whether there is something to do before the next work order:** the only thing outstanding is the desk run above. No Acceptance line requires it. I suggest doing it before WO-5.11 goes live, because it is the first time this check meets Google's real list.

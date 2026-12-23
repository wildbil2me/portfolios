# WO-5.7 result: Rebuild and check the record from Drive

Built. All five Acceptance lines are met on the evidence below. Google was stood in throughout (a page script in
Playwright, a fake in Node); no real account or Drive was used. The real-Drive check is written for the owner in
`TESTING.md` § WO-5.7 and is not ticked.

## 1. Acceptance

"In Playwright" = 2026-12-23, http://localhost:5178/, the fictional review-30 year, `data/review-30-scan.pdf` really read,
IndexedDB read before and after each step, the page clock moved on six minutes where the five-minute wait applies.

1. **Open upload that landed becomes a filing; one that did not is closed and can be filed again: met.**
   In Playwright, a run was closed mid-upload with two uploads open. No list or sign-in happened before the tap. After
   **Record 2 changes**, pages 6-7 were a filing and 10-11 were `not_uploaded` ("8 pages filed + 52 not filed = 60 scanned").
   With the scan chosen again, 10-11 alone was filed, under the same name. Also run with the scan still on screen (two
   503s): 55 + 5 = 60, and the second was then filed. Node: `reconcile-drive.test.mjs` and the "WO-5.7:" checks in
   `file-send.test.mjs`.
2. **Filings removed, every tagged file proposed, confirming restores: met.** In Playwright, filings and runs were emptied:
   27 offered, 0 on disk until **Record 27 changes**, then 27 with the earlier file ids, names, pages, students and folders.
   A second check had nothing to add. Another year's file was shown and left alone.
3. **A trashed file is named as gone, nothing deleted: met.** In Playwright, one file trashed and one deleted for good:
   "in Drive's trash" and "no longer listed"; the record was byte-identical.
4. **The only Drive search is by the `pf` tag: met.** `google-queries.test.mjs` holds the whole address,
   `addresses.test.mjs` the call; Playwright saw that one address.
5. **`node tools/test.mjs` passes: met.** Final run: "all passed", exit 0. The first full run **failed**: `folder-change.test.mjs` keeps
   a reviewed list of core files that may name `folderId`, and `reconcile-drive.js` was not on it. I read its three
   hits (all a filing's evidence, handed to `recordFiling()`; no student is written) and added it to that list with the
   reason. **This is an edit to a guard test, so please check it.** Only `TESTING.md` and this file changed after the
   passing run.

Conformance: PASS, 0 violations, 1 warning (`mockups/interface.html:96`, a file not touched here), exit 0.

## 2. Files changed

- **New:** `app/core/logic/reconcile-drive.js` (`compare()`, `signatureOf()`, `applyCheck()`), `app/shell/file-check.js` (the check
  on the File screen), `tools/tests/reconcile-drive.test.mjs`.
- **Core:** `run-record.js`, `file-job.js`, `naming.js`, `after-filing.js`, `README.md` in `app/core/logic/`.
- **Google:** `app/google/find-filed.js` (also asks for `createdTime`), `app/google/README.md`.
- **Shell:** `app/shell/file.js`, `file-send.js`, `file-review.js`, `edit-strip.js`, `shell.js`, `shell.css`; `app/index.html`; `app/sw.js` (v57).
- **Tests:** `file-job`, `file-review`, `file-send`, `find-filed`, `folder-change`, `google-queries` (`tools/tests/*.test.mjs`), `lib/fake-google.mjs`.
- **Docs:** `docs/data-model.md`, `docs/core-contract.md`, `TESTING.md` § WO-5.7.
- Not mine: the Status change in `plans/work-orders/phase-5-file-to-drive.md` and the brief were there at the start.

## 3. Decisions: the brief's § 3 points

1. **An empty or partial list.** An open upload with no file is closed only if the list is shown to be this record's (it
   holds a file of that run; or, if the run filed nothing else, any file or run on record) **and** the upload began at
   least five minutes ago. Otherwise it waits, and the screen says why. Google's documentation gives no figure for
   listing lag, so **five minutes is our choice, not Google's**. If nothing on record is listed, nothing is called gone.
   The wording is "no longer listed", not "deleted".
2. **Other years.** A file is this year's if its run is on record or its assignment is in the year. It also needs its
   student and assignment here. Any other is shown as not placed, and is not offered.
3. **A lost run** becomes a run with status `"restored"`, dated from Drive's `createdTime`, with no scan name or totals
   invented. Restored filings carry `restored`.
4. **Bad tags** (ids, page range, pages beyond the scan) are shown as unplaced and never become filings.
5. **Several files, and the trash.** A file not in the trash is preferred; extras are shown as second copies. A landed file
   now in the trash becomes the filing, then reads as gone. A trashed file with no filing is shown, not offered.
6. **Numbers.** The next is one more than the larger of the count and the highest number in the names on record; the
   forecast and the upload share that code. A number is not recovered if the file was renamed in Drive before it was
   restored, or was left unrestored in the trash.
7. **Ending the run.** A run that had ended becomes `"done"` with its totals moved. One cut short stays `"filing"` unless every page
   is filed, so its unfiled pages stay visible and WO-5.8 can resume it. Closed uploads go to `unresolved` as `not_uploaded`.
8. **Going or paused.** The check is off, with the reason shown, while this page is filing or paused, or is read-only. A run
   settled from another window while paused here is handled.
9. **Stale answers.** The comparison is made again just before one synchronous save; if anything differs it is refused. A
   second confirmation adds nothing, and one `fileId` cannot be filed twice.
10. "May be filed" rows, the interrupted callout and the result under File all follow the settled record.
11. `ensureToken()` runs from the tap before any await. Each refusal says so and changes nothing.
12. `goneFilings()` exposes the gone list for Phase 6; nothing of Phase 6 is built.
13. The words this made false are corrected. `filingAllowed()` is untouched, so the check works on `localhost` only, as filing does.
14. The address carries only the constant tag search and Google's page cursor; nothing is logged.

Also decided: the result is shown in the page with **Record N changes** and **Leave the record as it is**, not in a dialog. The
`open` entry gained `at`, needed for the five-minute rule.

## 4. Declined, conventions, limits

- **Declined:** resume (WO-5.8), the run report (WO-5.9), switching filing on (WO-5.11), make-up lists (Phase 6).
- **Convention:** a check never writes; its findings are recorded only by a button that says how many changes.
- **Known limits:**
  - One year filed from two Google accounts cannot be told apart by the record.
  - If every file of a run was deleted for good, its open upload keeps waiting.
  - A finished run's `not_uploaded` pages are not shown again after a reload (WO-5.9's report).
  - An interrupted run whose pages another run filed is still shown, as before.
  - Google discourages `orderBy=createdTime` for large collections; left as WO-5.3 made it.
- **Not checked:** the real Drive (listing lag, trash and permanent deletion as Google reports them); touch on a real device (at
  390 px there was no sideways scroll, and the check's buttons were 44px with the touch rules applied by script). A 401, a change between list
  and confirmation, a read-only window and a paused run were tried in Node only.
- **Unforeseen:** my baseline test run overlapped my first edits, so I have no clean "before" of my own.

## 5. Draft CHANGELOG entry

### File a scan: the record can be checked against Drive — 2026-12-23

- WO-5.7: when a run was cut short, **Check against Drive** on the File screen asks Google for the files this app filed and
  compares them with the record. An upload that landed becomes a filing; one that did not is closed, and its section
  can be filed again. Nothing is recorded until you tap **Record**.
- After an older backup is restored, the check offers this year's filed PDFs that the record lacks. Files it cannot place
  in this year are shown, not offered.
- A filed PDF now in Drive's trash, or no longer listed, is named; its filing stays on the record.
- An upload is called "not uploaded" only when the list is plainly this record's and at least five minutes have passed.
- Changed: `(2)` and `(3)` go on from the highest number on record, not only the count, so a number already used is not
  given again.
- Data model: `open` entries carry `at`; a run can be `"restored"`; restored filings carry `restored`.
- Filing and the check are still on at `localhost` only. Service worker cache v57.

## Correction 2 — 2026-12-23

**1. An upload stamped in the future waits.** `app/core/logic/reconcile-drive.js`: the test is `age >= LAG_MS`, with no
`Math.abs`. An unlisted entry stamped later than the check waits with a new reason, `'ahead'`; once the clock passes the
stamp it is `'recent'`, and five minutes after that it is offered as not uploaded. A listed one lands whatever its stamp. An
unreadable stamp still waits as `'recent'`. The header says all this.

*Why a new reason:* "It started only a few minutes ago… Check again in five minutes" would be untrue here.
`app/shell/file-check.js` now says, for `'ahead'` only: "Its start time, Dec 23, 2026, 12:10 pm, is ahead of this computer's
clock, so how long ago it started is not known. Make sure the clock is right, and check again once it is more than five
minutes past that time". An upload even one second ahead gets these words; before, it got the "few minutes ago" ones.

**2. The misplaced sentence** in `docs/data-model.md` § Runs is back at the end of "A run left `"filing"` with entries in
`open`…". That bullet also gained one sentence on the future stamp. Both bullets were read afterwards.

**Tests.** New: "AN UPLOAD STAMPED IN THE FUTURE…" in `reconcile-drive.test.mjs`, and a step in "CUT SHORT, AND IT DID NOT LAND"
in `file-send.test.mjs` (the words, and no Record button).
- Against the untouched first build both failed, but the first only on the new reason word. So the old condition was put back
  on its own, with `'ahead'` kept: the core test failed at 300000 ms ahead, `settled` `[false]` where `[]` was expected, which
  is the bug itself. The screen test failed too. With the new condition both files print "all passed".
- `node tools/test.mjs`: "all passed", exit 0. Conformance: "PASS — 0 violations across 1 app", 1 warning
  (`mockups/interface.html:96`, not touched), exit 0.
- Playwright, 390 px, http://localhost:5178/: the real `file-check.js` drawing into the File screen from a made-up record and
  list in the page. Stamped 12:10, checked 12:01: the new words, no Record button. At 12:15: offered as not uploaded. Listed:
  offered as filed. No sideways scroll, no console errors, nothing written.

**Files changed:** `reconcile-drive.js`, `file-check.js`, `docs/data-model.md`, the two test files, `TESTING.md` § WO-5.7 (one
paragraph; no tick or desk step), and this file.

**Stale v57 copies: anyone testing must know.** `app/sw.js` stays at v57, as the brief says, so a browser that already
loaded the first v57 build keeps serving its old files. The Playwright browser did; its service worker was unregistered and its
`portfolios-shell-v57` cache deleted (IndexedDB untouched). If the owner's Chrome has opened localhost since the first build, clear
it the same way before the desk run (F12 → Application → Service workers → Unregister; Cache storage → delete; reload),
or bump to v58. The live site never had a v57, so it is not affected.

**Above, no longer complete:** where it says an upload waits unless it started at least five minutes ago, that now holds for a
future stamp too, which it did not when written. The draft CHANGELOG entry stands.

**Not checked:** a computer whose clock was really set back (the tests hand in the time); the whole path through sign-in and
IndexedDB in the browser for this case (it is in Node on the real store); real Drive.

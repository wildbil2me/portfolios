**PASS WITH MANUAL CHECKS**

WO-5.8 has no ❌. One line (4) keeps a real-Drive half that only the owner can run. Google was a stand-in in the page for all my browser runs, and nothing went to real Drive.

## Acceptance

1. ✅ **Same scan after a reload: filed sections locked, left out of Confirm all ready, nothing sent twice.** Playwright on localhost, with my own 30-section, 60-page scan.
   - *Ended run, reloaded:* 30 rows Filed, 0 Confirm toggles, and both buttons disabled. Tapping them, even with File forced enabled, sent 0 uploads.
   - *Cut-short run, reloaded:* 10 Filed, 1 "May be filed", 19 Ready. Confirm all ready gave "File 19 confirmed sections", and exactly 19 were sent.
   - *Same bytes under a new name:* I dropped the file as `renamed copy.pdf`, and all 30 were locked.
   - *Sections split before filing:* a Node probe of the core filed pages 1-3 for one student and 4-6 for another. I then offered 1-6 whole for the first student. Nothing was sent (`already_filed`), and the review was cut back to 1-3 and 4-6.
2. ✅ **File again files that section alone, under the `(2)` shown.**
   - Opening the panel sent nothing. It named "…Willow, Ada (2).pdf".
   - With 19 other sections confirmed, the tap sent one upload under that name. The 19 stayed confirmed and unsent.
3. ✅ **✂ Progress.** During the 10th upload: 9 Filed, 1 Uploading, 20 Waiting, and "Filing 10 of 30: pages 19–20, Maple, Jory… 9 of 30 filed." I did not see the refused state in a browser; `file-send.test.mjs` "EACH SECTION'S STATE…" covers it.
4. 🙋 **Network cut after 10 of 30, on test folders, checked in Drive.** The page half is established, two ways:
   - *In the page, the 11th landed but its answer was lost:* Try again while offline sent nothing. Online, 19 more went. Check against Drive then recorded the 11th. Result: 30 uploads, 30 files, 30 filings, no duplicate pages, run "done" at 60 + 0.
   - *After a reload, the 11th did not land:* the same run id went on with 19. The check (page clock moved 10 minutes ahead) offered the 11th as not uploaded, and it was then filed once.
   - "The remaining 20" is therefore 19 at once, plus 1 after the check. The work order's Resume deliverable asks for that.
   - **What remains:** real Drive folders, a real network cut, and Google's real list.
5. ✅ **The same scan resumes; a different one does not, says so, and can be filed.**
   - One run was resumed, with one `resumed` entry.
   - For the other scan, the callout reads "v-other.pdf is a different scan" and "To go on with it, choose v-class.pdf again".
   - One of its sections was filed as its own run, and the cut-short run could still be resumed afterwards.
   - A real drop event reads the scan too, which the implementer had not driven.
6. ✅ **`node tools/test.mjs`:** "all passed", exit 0.

## Manual checklist (one sitting, laptop in Chrome, about 20 minutes)

- [ ] `TESTING.md` § WO-5.8 "At the desk", steps 1–13. Use six test folders and made-up students, cut the network at "Filing 3 of 6", close the tab, choose the scan again, finish, then check.
  - Pass before step 12: each of the six folders holds exactly one PDF, none with `(2)`.
  - Pass after step 12: only *Test portfolio 1* holds a second PDF, ending `(2)`.

## Mechanical pass

- **Tests:** "all passed", EXIT 0. No SKIP in the output I read.
- **Conformance:** "0 violations · 1 warning", PASS, EXIT 0. The warning is `mockups/interface.html:96`, a file this work order did not touch.
- **`git status --short`:** 24 entries, all within the work order's scope. Nothing was committed: HEAD is still `e268ad6`, the brief's starting commit.
- **Sweep:**
  - No dependency manifest, and no dark-mode hooks in `app/` outside `vendor/`.
  - The added lines have no custom properties, `rem`, `localStorage` use, new addresses or `.env` mentions.
  - The core files I checked import only from `app/core/logic/`, and nothing under `data/samples/` changed.
- **Console:** 0 errors. The only warning is a deprecated meta tag.

## Fixture assumption

The browser scans, mine and the implementer's, have only uniform 2-page sections with clean codes. A lock matched by section instead of by page would look perfect on them. The Node tests break that assumption with split, reassigned and overlapping sections, and so did my probe.

One weak spot, not a failure: in `tools/tests/file-send.test.mjs`, "SPLIT AND ASSIGNED BY HAND" asserts only `sent.length >= 1`. It could pass with just one half filed. `scan-record.test.mjs` "SPLIT, AND FILED TO TWO" covers both halves.

## Boundaries

- **Scope:** honoured. There is no run report, no moving of pages, and no "all" for File again.
- **Ticks:** `TESTING.md` ticks five lines, all true, and line 4 is correctly left open. The boxes in the phase file are still unticked.
- **Why it exists:** intact. The core asks the record again before every upload, so the screen is not the only guard.
- **Words:** both named texts now say what happens.
- **Two windows on one run:** I read the guard (`resumeMark()`) and its Node test, but did not drive two browser windows.
- **Touch:** at 390 px there is no sideways scroll. I had no touch emulation, so the 44 px button height is the implementer's claim, not mine.

Minor, disclosed by the implementer: the File again panel says "The file already there stays". That is not exact if the file was since trashed in Drive.

## Files inspected

- **Read in full:** `c:\dev\portfolios\app\core\logic\scan-record.js`, `run-record.js`, `after-filing.js` and `file-job.js`.
- **Read as diffs:**
  - `app\shell\file.js`, `edit-strip.js`, `shell.js` and `shell.css`; `app\index.html`; `app\sw.js` (v60, lists `scan-record.js`)
  - `docs\data-model.md`, `docs\core-contract.md`, `TESTING.md`, the phase file
  - `never-overwrite.test.mjs` and `file-review.test.mjs`
- **Read in part:** the diffs of `app\shell\file-send.js` and `file-review.js`, and the `file-send`, `file-job` and `scan-record` tests.

I stopped my server and removed the fixtures and screenshots I had put in the git-ignored `.playwright-mcp\`. The Playwright browser still holds the fictional 2024-2025 sample year.

## What comes next

**WO-5.9, The run report**, is next in the running order. It depends only on WO-5.4, which is done, so it is not blocked. WO-5.10 follows and needs every Phase 2–5 work order.

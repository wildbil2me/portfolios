# WO-5.8 result — Progress, and a dropped run resumed

Built, the ✂ part too. Uncommitted. Five of the six Acceptance lines are ticked in `TESTING.md`. Line 4 is not: its half in the page is
done, and "on test folders, checked in Drive" is the owner's (steps in `TESTING.md`). Google was stood in for throughout; nothing
went to real Drive.

## What changed, in short

- **The lock.** The scan's SHA-256 is taken as it is read. Every run on record with that SHA-256 is a run of this scan, and what
  those runs filed, or may have, is laid over the review **by page**. The file job asks the same question again, from the record,
  before every upload, so the screen is not the only guard.
- **Resume.** File on a scan whose run was cut short goes on with that same run.
- **File again…** on a filed row opens a panel that names the file, then **File again as (2)** sends that one section.
- **Progress.** Each row says Waiting, Uploading, Filed or Held; the line ends "12 of 30 filed".
- The two texts named in the work order, and the others found, now say what happens.

## 1. Acceptance

Playwright: 2026-12-23, localhost:5178, v60 files, the fictional review-30 year, a made-up scan of 30 ready sections (60 pages) and
another of 4. A script in the page stood in for Google and logged every upload; IndexedDB was read each time.

1. **Same scan after a reload: met.** Cut short: 10 Filed, 1 "May be filed", 19 ready; **Confirm all ready** confirmed 19, and only 19
   were sent. Ended: 30 Filed, no Confirm toggles, both buttons disabled, uploads 33 before and after. Node (`file-send.test.mjs`):
   the same under another file name, and for sections split and assigned by hand before filing.
2. **File again: met.** Opening the panel sent nothing. The tap sent 1 upload, named as the panel said; the row then offered
   `(3)`. Node: with 3 other sections confirmed, only the one was sent and the 3 stayed confirmed.
3. **✂ Progress: met.** During upload 10 of 30: 9 Filed, 1 Uploading, 20 Waiting, "9 of 30 filed."
4. **Cut after 10 of 30: half met, NOT ticked.** Cut at the 11th upload:
   - in the page (the 11th landed, its answer lost): Try again, still offline, sent nothing; online, 19 more; the check recorded the
     11th. 30 uploads, 30 files, 30 filings, none twice; run done, 60 + 0 = 60.
   - after a reload (the 11th did not land): resumed, 19 more; the check offered it as not uploaded; filed last. 30 sections, none twice.

   "The remaining 20" is therefore 19 at once, and the 11th after the check has said whether it landed.
5. **Resume by the same scan, not by another: met.** One run on disk, `resumed` once. The other scan: the callout names both files;
   one section filed as its own run, and the cut-short run was unchanged. The files were chosen with the file input;
   a drop ends in the same call (`file.js` `dropScanFiles()` → `readScanFile()`), and was not itself driven.
6. **`node tools/test.mjs`: met.** "all passed", exit 0, on the final code (output read after it exited).

Conformance: 0 violations, 1 warning (`mockups/interface.html:96`, not touched here), exit 0.

One line was added after the browser loaded its files, and so was checked in Node only: in a result, "not sent, since an upload cut
short earlier may have put it in the folder", for a section still in doubt.

## 2. The brief's § 3, point by point

1. **SHA-256 at read time.** `scanSha256()` in `file-send.js`, before the bytes are let go. At the tap the file is hashed again and must
   match, or nothing is sent. The name plays no part.
2. **Changed sections.** Matched by page (`scan-record.js` `placesOf()`, `fitToRecord()`). The review is cut to the pages and the
   student on record. In your example, 1-3 comes back as Ada's and 4-6 as Ben's, both locked. What is left of a section without
   its cover is held as `split_off`. Splits and assigns made after the lock are fitted again, and an overlap of one page is refused
   by the file job.
3. **Same run or a new one: the same.** It never ended, so no ended run is edited. It gains `resumed: [times]`, and filings made
   after that their own `at`. At its end each page goes in one list, by the last thing that happened to it. Several cut short:
   the newest is resumed, and the others end with it (`taken_over`), but one with an upload in doubt stays until a check.
   A run that reached its end with an upload in doubt is not resumed; its other sections make a new run. In data-model.md § Runs.
4. **Two windows.** A job writes only while the run's `resumed` list is as it was when the job began. A second window's resume
   changes it, so the first stops with `record_closed` before it can upload, also when editing is handed back to it. Node:
   "two windows" in `file-job.test.mjs`.
5. **Open uploads.** Held and never sent. The others do not wait for them, because the check can need five minutes; the callout
   still says to check first. The lock is redrawn from the record on every paint, so a check or a restore changes it at once
   (seen in the browser for both).
6. **Two File agains.** On a refused row it is unchanged. On a filed row it is the two steps above, never "all". Two steps because the
   folder is one a student sees and the app cannot take a file back. In the core, `again: true` is allowed on one section only. Not
   offered while an upload of those pages is in doubt.
7. **Restored runs.** No lock is claimed. A ready section with the same student, assignment and pages says "Filed before?", and
   that confirming it files its pages a second time if it was this scan.
8. **Trashed files.** Still locked. File again… replaces them. The panel's words say "The file already there stays", which is
   not exact for a trashed file; the page cannot know without a check.
9. **Words.** Also changed: the review's sum ("ready or filed"), the result's sum ("filed before"), the read announcement, the refusal
   line for no answer, `index.html`'s note, the headers, core-contract.md, data-model.md and the core's README.
10. **Totals.** They add up to the pages scanned in every state above, with a section filed twice counted once.

## 3. Files changed

- New: `app/core/logic/scan-record.js`, `tools/tests/scan-record.test.mjs`.
- Core: `file-job.js`, `run-record.js`, `after-filing.js`, `README.md` in `app/core/logic/`.
- Shell: `file.js`, `file-send.js`, `file-review.js`, `edit-strip.js`, `shell.js`, `shell.css` (comments only) in `app/shell/`;
  `app/index.html`; `app/sw.js` (v60).
- Tests: `file-job`, `file-send`, `file-review`, `never-overwrite`. Existing checks changed only where the behaviour did: three
  texts, and scans that must now have their own SHA-256 to count as different.
- Docs: `docs/data-model.md`, `docs/core-contract.md`, `TESTING.md`.

The Status line in `plans/work-orders/phase-5-file-to-drive.md` was already changed when I began and is not mine.

## 4. Decisions, temptations declined, conventions

- `ctx.earlierRuns` and `earlierOutcome()` are gone: the core finds earlier runs itself, so a shell cannot forget one.
- After a reload nothing is confirmed (confirmations were never kept), so resuming is: choose the scan, confirm, File.
- **Declined: a button to end a cut-short run.** If all that is left of one is held pages, its callout stays until something is
  filed or a check closes it. That was so before. It may suit WO-5.9.
- Declined: remembering confirmations or the scan, an "all" for File again, moving pages (WO-4.13), a run report (WO-5.9).
- No new kind of control and no new CSS rule.

## 5. Not checked

- Real Drive: the desk run. A real iPad, and a screen reader (the live region's text was read).
- A coarse pointer was not emulated; its CSS block was switched on by script at 390 px. 1024 px was not looked at.
- The mid-run screens were seen on an unthrottled stand-in.

## 6. Draft CHANGELOG entry

```
### Added
- **A scan chosen again picks up where it left off (WO-5.8).** What was filed from it is locked, whether its filing was cut short
  or finished, so nothing is filed twice by accident. If the filing was cut short, File goes on with it. An upload Google never
  answered stays held until Check against Drive settles it.
- **File again…** on a filed section makes a second file on purpose, one section at a time, and names it, with its (2) or (3),
  before anything is sent.
- While filing, each section says Waiting, Uploading, Filed or Held, and the line counts "12 of 30 filed".

### Changed
- Choosing a scan again used to offer every section for filing, even those already filed. It no longer does.
- A different scan chosen while a filing is cut short is named as different, and can be filed as its own.
```

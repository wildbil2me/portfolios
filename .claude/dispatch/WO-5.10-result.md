# WO-5.10 result — The Ship 1 run (preparation only)

2026-12-24. **The run has not happened, and no Acceptance line is ticked.** What is ready is the owner's steps and a blank record, in
`TESTING.md` § WO-5.10, rehearsed on localhost with a fictional year. No app code changed.

## 1. Acceptance

| Line | State | Waits for |
|---|---|---|
| One class, one assignment filed end to end | open | the owner's sittings A to D |
| Ready + unresolved = scanned, by hand | open | steps 20 to 24 |
| Three students' PDFs match the paper | open | step 30 |
| No file in another student's folder | open | step 29, with step 30 for what Drive itself shows |
| WO-4.8's taped cover | open | steps 7, 13, 14, 16. The result goes in § WO-4.8, step 8, which I did not touch |
| `node tools/test.mjs` on the run's commit | open | that commit does not exist yet |

Today's result only: `node tools/test.mjs` on `cf23e57` plus this TESTING.md text: exit 0, "all passed", 72 `ok` lines. Conformance: 0 violations, 1
warning (`mockups/interface.html:96`, not touched). `git diff --check` is clean.

## 2. Files changed

- `TESTING.md`: § WO-5.10 added at the end (steps, "When to stop", the blank record, the rehearsal).
- `.claude/dispatch/WO-5.10-result.md`: this file.

## 3. The rehearsal

The installed Chrome, headless, driven by a Playwright script outside the repo, at http://localhost:5178/, v61 files, 1280 px. Google sign-in, the
Picker, Docs and Drive were answered by the script (the repo's own `fake-google.mjs` for Docs and Drive). The year: 8 students of the review-30
sample, relabelled 2026-2027 so the dialogs read as the owner's will.

- Backup, clear, restore: the record identical but for `rev` and `updatedAt`.
- A folder set by a pasted link; a one-page prompt printed (8 covers, 16 pages); I printed it.
- An 18-page made-up stack read, split, assigned, excluded, confirmed, filed (7 of 7, 16 + 2 = 18), the report, the Drive check, a backup after.
- Recoveries: two students filed as one; a wrong folder; no network at the 3rd upload, then a reload; a refused folder; sheets not on the record.
- The taped cover, from the real `/spike/pdf-check/` download, shrunk to 92 %, with strips of 0.15, 0.25 and 0.75 inch.

**Not reached:** the copier, paper, tape, real Google and Drive, the live site's data. From the live site I read only the public `sw.js`: it serves v61. "Nothing
can be printed" and "This scan cannot be reviewed" are quoted from the code; neither came up. One script step failed (it looked for a second report
to open); I checked those words, "This is NOT the folder they have now", in a separate run, and they showed.

## 4. The points to settle

1. **Order.** A before Jan 4, B on Jan 4 before class, C and D by Jan 8. The restore proof is steps 1 to 5, credited to WO-G1. Clearing removes
   every year, the sign-in, the last-backup dates and the offline copy. One file restores one year, so each year needs its own. Before
   clearing, the owner chooses the file in Settings, compares the two sides, and cancels: that proves the file with nothing at risk.
2. **Taped cover.** Full steps, in a Guest window at localhost, scanned apart. The strip is given a width (see finding 2).
3. **Arithmetic.** Sheets × 2 = the PDF viewer's count = "scanned". Blanks, duplex backs and padding all count (seen). "Blank, kept" is
   already inside the sum. I added a second count, papers against named sections, because the page sum cannot show finding 1.
4. **Folders.** Search the report for "This is NOT", then compare with the Roster by name, or by id for a pasted link. Report and Roster are the same
   record, so step 30 compares the id with the folder's address in Drive.
5. **Three students.** One split or assigned by hand; the most pages; a folder set by link or changed; else the last in the scan.
6. **When to stop.** A table. A misfiled PDF is trashed and then deleted for good first; then File again as (2), or a rescan of those papers.
7. **The record.** Counts and positions only, each blank marked "awaiting the run".
8. **WO-4.8's note.** Left alone, and pointed to.

## 5. Findings (nothing fixed)

1. **A missed cover files one student's work with another's if ⚠ Long is not looked at.** This is as designed (`quarantine.js`: long is a
   flag, never a hold; the owner's call, 2026-12-16), but it bears on ROADMAP § The risk. With one missed cover among 2-page sections the
   section before is 4 pages, **Ready**, ⚠ Long, "Usually lined paper", and does not say a student may be missing (that needs more than norm + 2
   pages). **Confirm all ready** took it, and it filed. The page sum balances. *To reproduce:* white out one whole code in a stack of
   2-page sections. *Stop the run?* No, provided step 23 is done: the field test missed no cover in 60. The owner may want a stronger
   warning before Confirm all ready; that would be its own work order.
2. **Tape over a corner square hides the cover.** At 0.75 inch the cover was missed. § WO-4.8 step 8 says only "a strip of tape", so § WO-5.10 step 13 asks
   for about ¼ inch, opaque. The tape was drawn, so real tape is still to be seen.
3. **Check against Drive does not notice a file moved to another folder in Drive.** It said "The record and Drive agree". *To reproduce:* file, move the
   PDF in Drive, check. Does not stop the run: step 28 says what the check does not show.
4. **A misleading line, small.** When the codes around a cover not read name an assignment that is not in the year, its panel says
   "Everyone printed this assignment has a section in this scan or is filed already", though nothing is on record as printed for it
   (`file-review.js` line 869). Seen with the taped scan. The search under it is still there. Does not stop the run.
5. **An untapped I printed it loses the stack.** For a new assignment, if the page is closed first, the sheets come back as Unknown assignment. As designed;
   step 12 warns of it. The same goes for sheets printed at localhost.

## 6. Decisions, and what I left alone

- The taped sheets are scanned at the printing visit, so both copier jobs with fictional names are over before the class's papers exist.
- If the class is only at localhost, step 1 says how to bring it over. I could not tell which it is.
- Not done: WO-G1's other lines, WO-2.2's line 4, WO-5.6's line 4, and any fix to the findings.
- My rehearsal PDFs are deleted and my server is stopped. The PDFs already in `data/` were there before, and are untouched. Scripts and fictional JSON remain in the
  session's scratchpad.

## 7. CHANGELOG draft

None owed now: nothing in the app changed. After the run:

> ### The first real class is filed — <date>
>
> - WO-5.10: one class and one homework assignment, printed, graded on paper, scanned, reviewed and filed from the live site. Every page was
>   accounted for, and the filed PDFs were checked in three students' folders. The counts are in `TESTING.md` § WO-5.10.

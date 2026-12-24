**PASS WITH MANUAL CHECKS**

This verdict covers the preparation: the owner's steps, the blank record and the rehearsal. **The Ship 1 run has not happened.** WO-5.10 must not be marked DONE, and the ROADMAP box must not be ticked, until the owner's sittings are done and recorded. No line failed, and none is ticked.

## Acceptance

1. 🙋 **One class and one assignment filed end to end, recorded without names.**
   - Established: the whole path works on localhost with fictional students and Google stood in (below). `C:\dev\portfolios\TESTING.md` § WO-5.10 has the steps and a blank record with a no-names rule.
   - Remains: the real class, the copier, and real Drive.
2. 🙋 **Ready + unresolved = scanned, by hand.**
   - Established: an 18-page made-up stack read "16 pages ready + 2 unresolved = 18 scanned", and the sum held after a split and an assign. Blanks count.
   - Remains: counting the real paper and the real scan.
3. 🙋 **Three students' PDFs match the paper.**
   - Established: 7 of 7 uploads had the expected page count and the right folder.
   - Remains: comparing them with paper in real Drive folders.
4. 🙋 **No file in another student's folder.**
   - Established: the downloaded report names each folder and says "the folder they have now" for 7 of 7. That includes one folder with no name, as a pasted link leaves it, shown by its id. The Roster shows the id on hover (`app/shell/roster.js:273`).
   - Remains: the real report against the real Roster and Drive.
5. 🙋 **WO-4.8's taped cover.**
   - Established: the real `/spike/pdf-check/` download, pages 1–6 at 92 %, with a ¼ inch strip drawn over the second code. It gave "0 pages ready + 6 unresolved = 6 scanned" and "Cover found, code unreadable", with Joy Adeyemi, Block B and J4R8TW whole in the crop. A ¾ inch strip hid the cover and merged pages 1–4, as step 16 warns.
   - Remains: real tape, printer and scanner. § WO-4.8 is correctly left unfilled.
6. 🙋 **`node tools/test.mjs` on the run's commit.**
   - Passes today on `cf23e57`. The run's commit does not exist yet, so an agent closes this line once the owner gives the version and date.

## Checklist for the owner (TESTING.md § WO-5.10)

- **A, before Jan 4, laptop, about 40 min:** steps 1–7. Backup, clear, restore; folders; the sheet to tape.
- **B, Jan 4 before class, school copier, about 30 min:** steps 8–15. Print the class's sheets, tap **I printed it** before closing the page, then print, tape and scan the 3 fictional sheets. Step 16 (reading that scan) can be done any time after, on the laptop.
- **C, by Jan 8, copier and laptop, about 45 min after grading:** steps 17–26. Scan, count, review, file.
- **D, the same day, laptop and real Drive, about 30 min:** steps 27–32. Folders, three students' PDFs, last backup, the record.

## Mechanical pass

- `node tools/test.mjs`: "all passed", exit 0. No SKIP in the last 60 lines, which is all I printed.
- Conformance: "0 violations · 1 warning" (`mockups/interface.html:96`, not touched by this work), "PASS", exit 0.
- `git status --short`: `TESTING.md`, `plans/work-orders/phase-5-file-to-drive.md`, and the untracked brief and result.
- Standing sweep: nothing under `app/`, `tools/` or `data/` changed, so I did not grep the unchanged code again. The new text holds only fictional names and no real ids.
- Nothing committed or pushed: HEAD is still `cf23e57`, the brief's starting commit. The phase file's only change is the Status line; the Acceptance text is untouched and there are no ticks.
- The live site serves v61. `index.html`, `file-review.js`, `file-send.js` and `file-report.js` there match the repo.

## What I ran

The shared Playwright browser was in use by another process, so I ran my own Chrome through a script outside the repo.
- **Backup, clear, restore:** "No classes yet." after clearing. The restored year differed only in `rev` and `updatedAt`, and the button said "Replace 2026-2027", as step 5 says.
- **Print to file:** prompt, PDF, I printed it, scan, review, split, assign, file, report, Drive check.
- **The implementer's main finding is true.** A cover whose whole code was whited out put Cedar's pages inside Birch's section, marked Ready and ⚠ Long. **Confirm all ready** took it ("File 6 confirmed sections"), and the page sum still balanced. Step 23 is the only guard, so the owner must not skip it.
- **Check against Drive** still said "agree" after a file was moved to another folder. It did name a trashed one. Step 28 says so.
- **Quoted words:** nearly all the app words I searched for are in the code or came up on screen.
- **Not re-run by me:** the recovery cases (network lost mid-filing, refused folder, File again as (2), rescan of wrong pages). For those I checked only that the words exist in the code.

## Fixture assumption

A bug would be invisible if every cover were read, every folder had a name, and nobody added paper or was absent. The rehearsal breaks each of these: a lost code, a folder with no name, lined paper, an absent student and a stray sheet.

Not broken by my rehearsal: one class, one print, a one-page prompt, and clean upright pages with no handwriting. Real paper is what tests the last of those.

## Small notes, none blocking

- One of the "Four rules" says "Nothing goes to Drive until you tap **File …**". That is true of student work only. Step 8 makes a temporary copy of the prompt in Drive, and step 12 keeps a blank prompt snapshot there. A few words would fix it.
- The implementer's finding 4 is real: the taped row says "Everyone printed this assignment has a section in this scan or is filed already" when nothing is on record as printed for it (`C:\dev\portfolios\app\shell\file-review.js:869`). It does not affect the run.
- A stronger warning before **Confirm all ready** when a section is Long would need its own work order. That is the owner's call.

## Boundaries

No app code changed, there is no extra scope, and "Why it exists" is intact: the record is for the real run and claims no results. I stopped my server and deleted my own scratch files.

## Files inspected

`C:\dev\portfolios\TESTING.md` (§ WO-4.8, § WO-5.10), the phase 5 file, `gates.md`, `run-order.md`, the brief and result, and in `app/`: `quarantine.js`, `tally.js`, `reconcile-drive.js`, `file-review.js`, `file-send.js`, `file-report.js`, `file-check.js`, `backup.js`, `picker.js`, `auth.js`, `roster.js`, and the pdf-check page.

## What comes next

WO-5.10 is the last row of Phase 5's running order. After it comes **WO-G1, the Ship 1 gate** (target Jan 8, 2027). WO-G1 is **blocked**: it depends on WO-5.10, whose run is still to be done. It also lists every Phase 2–5 work order as a dependency, and WO-2.2's real revoke (line 4) is still open. The owner excepted that for WO-5.10 only, so it needs closing or its own exception before the gate. Step 5's restore proof is evidence for WO-G1's third line.

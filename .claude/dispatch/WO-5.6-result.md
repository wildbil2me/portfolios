# WO-5.6 result — A refused upload fails loudly for that student

Built, uncommitted. Three of five Acceptance lines ticked; line 1 is half done (a stand-in, not a real folder) and
line 4 is the owner's. All Playwright checks used a stand-in for Google (uploads, sign-in, Picker) in the page. **No real
Google account or Drive was used.**

## 1. Acceptance

1. **A refusing folder is named with its student, and the others file: NOT TICKED.** The behaviour is checked; the line
   names a real test folder, which is step 6 of the desk run. Playwright (review-30 scan really read, 28 confirmed): 403
   for Birch, Dov, 404 for Linden, Finn, 503 for a third, Hawthorn, Dot's folder removed after the review: 24 filed, each
   of the four named. Node: `file-send.test.mjs`, "WO-5.6: A FOLDER THAT REFUSES", "EVERY FOLDER REFUSES".
2. **Pick this folder, then the retry: TICKED.** Playwright: new folder → the Roster's now/after confirmation, nothing
   saved or sent before it, then only pages 6–7 sent, to the new folder. Same folder: no dialog, filed. Cancelled, not a
   folder, or another student's folder: nothing sent or saved. The Picker was the stand-in.
3. **A 401 pauses, signing in continues, nothing twice: TICKED.** `file-job.test.mjs`, "WO-5.6: A 401 MID-RUN" and the
   five after it. Playwright: paused at 6 of 28; a closed sign-in window left it paused; signed in, pages 21–22 went
   first; 24 files, 24 names, one run.
4. **🙋 Real revocation mid-run: NOT RUN, the owner's.** 14 numbered steps in `TESTING.md` § WO-5.6, "At the desk", with
   a place for what Google returned. DESIGN.md's line and WO-2.2 are untouched.
5. **`node tools/test.mjs`: TICKED.** On the final code: `exit 0`, `all passed`, 25 core files. Conformance: exit 0, `0
   violations · 1 warning` (the mockup's, as before).

Already met before this work order: a refusal named and the run going on after `upload_refused` or `no_folder`, and a
401 ending the session. New: the pause, going on, picking a folder and filing again, and the outcome on the row.

## 2. Files changed

- New: `app/core/logic/after-filing.js`, `app/google/reach.js`, `tools/tests/after-filing.test.mjs`.
- Core: `file-job.js`, `run-record.js`. Google: `request.js`, `upload-pdf.js`, `README.md`.
- Shell: `file.js`, `file-send.js`, `file-review.js`, `roster.js`, `shell.js`, `edit-strip.js`, `shell.css`; `index.html`
  (a comment); `sw.js` (v56, both new files listed).
- Docs: `docs/data-model.md` § Runs, `docs/core-contract.md` § 2e and § 3, `TESTING.md`.
- Tests: `file-job`, `file-send`, `file-review`, `upload-pdf`, `addresses`, `google-queries`, `folder-change`.
- Not mine: the Status change in `plans/work-orders/phase-5-file-to-drive.md`.

## 3. The brief's points, and how each was settled

1. **Changing the folder** reuses the Roster's plan, save and confirmation (WO-2.6). No second way to write a folder.
2. **The same folder picked**: nothing to confirm, so the section is filed at once.
3. **Google's word is read.** A 403 may mean a full Drive, so Pick this folder is offered only for a 404, or a 403 not
   known to be about something else. A 5xx is unsure, not a refusal, and has no retry button.
4. **No answer**: that section is never sent again here. Try again first asks Google one small question, so the test is
   not a student's file.
5. **401**: that section leaves `open` and is sent first on going on. It is in `refused` only if filing is stopped.
6. **One run or two**: a pause that goes on is the same run; filing a section again after the run ended is a new run of the
   whole scan. An ended run is never edited. Written in data-model.md § Runs.
7. **While paused** the review is locked. The folder, the name and the right to write are read afresh on going on. No timer.
8. **Sign-in and the Picker** open inside the tap, before any await.
9. **The outcome is laid over the review's own judgement** in one place, so the rows and the page sum cannot disagree.
10. **Stale wording** in file headers and docs corrected.

## 4. Found by looking, and fixed

- After a reload, a run cut short told the teacher to file the rest without listing sections filed separately from the
  same scan. Following it would have filed them twice. They are listed now.
- The same gap for an upload **another** run of that scan left unknown. Listed now, with a test.
- At 390 px a refused row's five buttons ran past its edge, with Exclude out of reach. They wrap now.
- The final result said "so filing stopped here" of a section with no answer even when filing had gone on.

## 5. Not checked, and limits

- Real Drive, the real Picker and a real revocation. If Google keeps accepting the token to the end of the run, the pause
  will not be seen: the steps say to record that and leave line 4 open.
- 44px was measured at 390 px with the touch rules applied by a script, not on a touch device.
- A read-only window was checked in Node only (the new buttons are in `WRITE_CONTROLS`).
- Closing the page while paused gives no warning; the run is shown as cut short on the next load.

## 6. Declined, and one thing for the owner

- Declined: settling `open` against Drive (WO-5.7); progress per file and resuming after a reload (WO-5.8); listing a run's
  refusals in the cut-short callout (WO-5.9); `filingAllowed()` (WO-5.11).
- **An older fault, not fixed:** the label of every solid (`.primary`) button disappears while the pointer is over it.
  `.class-action-btn:hover` sets the text to `#4a5fbb`, the same colour as the solid button's hover background. The style
  book's specimen has the same two rules (`design/style-guide.html` lines 241–244), so the fix belongs there first.

## 7. Conventions set

- `ctx.onPause` answers a promise: `true` goes on, anything else ends the run.
- `detail: true` on `request()` returns Google's one-word reason, and nothing else of its answer.

## 8. Draft CHANGELOG entry

### File a scan: a refused upload is named, held and filed again — 2026-12-23

- WO-5.6: when a student's folder refuses a file, the rest still file. The refused section stays in the review with
  Google's answer, **Pick this folder…** (the same folder or a new one, with the Roster's confirmation) and **File
  again**; one button files every refused section again.
- A sign-in that ends mid-run, or no answer from Google, pauses filing instead of ending it. **Sign in and go on** carries
  on with the section that was turned away; **Try again** checks that Google answers, then goes on. A file that may have
  landed is held as "May be filed" and not sent again.
- A pause that goes on is one run; a section filed again later is a new run of the same scan (docs/data-model.md § Runs).
- Fixed: a run cut short told you to file "the rest" without naming sections filed separately from the same scan, or an
  upload another run of it left unknown.
- Filing is still on at `localhost` only. Service worker cache v56.

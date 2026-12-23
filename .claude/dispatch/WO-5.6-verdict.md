**PASS WITH MANUAL CHECKS**

WO-5.6: no ❌. Lines 2, 3 and 5 are verified. Lines 1 and 4 need the owner's real Google account, and one desk sitting covers both.

## Acceptance

1. **A refusing folder is named with its student, and the other sections file: 🙋 real Drive only.**
   - Established here, in Playwright on localhost with Google stood in by a page script and the real `data/review-30-scan.pdf` read. I answered 403 for Birch, Dov, 404 for Linden, Finn, one 401 and one lost connection.
   - The run went on and filed 25 of 28. The result names "Dov Birch's folder refused the file (Google's answer: 403 insufficientFilePermissions)", and Finn's 404 the same way.
   - Both refused rows were held. The sum read 51 ready + 9 unresolved = 60.
   - Remaining: what real Drive answers for a folder the account cannot write to.
   - The implementer left this line unticked, which is correct.

2. **Pick this folder, then the retry, files into the new folder: ✅**
   - New folder for Dov: the now/after confirmation showed and nothing had been sent. After **Change folder and file**, one upload went out, pages 6-7 only, to the new folder id. IndexedDB holds the new folder.
   - Same folder for Finn: filed at once, with no dialog.
   - Picker cancelled, or a non-folder picked: nothing sent. The non-folder is explained on the row.
   - The Picker was a stand-in. Step 7 of the desk run uses the real one.

3. **A 401 pauses, sign-in continues, nothing filed twice: ✅**
   - `tools/tests/file-job.test.mjs`, "WO-5.6: A 401 MID-RUN…" and the checks after it, pass. I read their assertions.
   - In the browser it paused at 5 of 28, and Settings said "Not signed in".
   - Closing the sign-in window left it paused with nothing sent.
   - After sign-in, the section that was turned away (Larch, Iris) went first. By the end there were 25 filed uploads with 25 different names, in one run.

4. **🙋 Real access removal mid-run: the owner's, not run.**
   - The code path from a 401 to a paused run and an ended session is verified above.
   - Remaining: whether and when Google really answers 401 after removal.
   - `docs/DESIGN.md` line 151 ("Still untested") and WO-2.2 are untouched, as they should be until then.

5. **`node tools/test.mjs` passes: ✅** `all passed`, exit 0.

**Deliverables with no acceptance line of their own**
- **`network`:** it paused with **Try again**. Two taps while still offline sent no upload, only the small reachability question. Once back up, the rest filed. The unknown section (Pine, Lark) was sent once only, stays in the run's `open`, and shows "May be filed".
- **`no_folder` at upload time:** checked by reading `app/core/logic/file-job.js` and by the passing tests. I did not repeat it in the browser.

## For the owner: one sitting, on the laptop in Chrome (TESTING.md estimates about 25 minutes)

Follow the 14 steps in `c:\dev\portfolios\TESTING.md` § WO-5.6, "At the desk". Test folders and made-up students only.
- [ ] Steps 1-5: back up your own year, then set up the fictional year and the test folders.
- [ ] Step 6: a real refusal names Birch, Dov, and Alder still files. Write down the number. **Closes line 1.**
- [ ] Step 7: the real Picker, then his PDF is in *Test portfolio 4*.
- [ ] Steps 8-11: remove the app's access mid-run. Write down what Google returned and how many uploads it still answered.
- [ ] Step 12: Settings says not signed in. **Closes WO-2.2's line 4.**
- [ ] Step 13: sign in and go on. Each test folder holds exactly one PDF. **Closes line 4.**
- [ ] Step 14: restore your own year.

If Google never answers 401 during the run, record that and leave line 4 and WO-2.2 open.

## Mechanical pass

- **`node tools/test.mjs`:** `all passed`, exit 0. I saw no `SKIP` in the last 40 lines, which is all I displayed.
- **Conformance:** `0 violations · 1 warning`, `PASS`, exit 0. The warning is `mockups/interface.html:96`, a file this work order does not touch.
- **`git status --short`:** 30 entries. All are this work order's files plus its brief and result.
- **HEAD:** still `f09ec97`, the brief's starting commit. Nothing was committed.
- **Sweep, clean:**
  - No dependency manifest, dark mode or CSS custom property.
  - No new `localStorage` use, and no core import from outside the core.
  - No data files added, and no `.env` in the change list.
  - Upload address: the constant URL, with the name, folder and tags in the request body.
  - New `reach.js` address: a constant, listed in `addresses.test.mjs`.
- **Browser console:** no errors, and one existing deprecation warning about a meta tag. At 390 px there is no sideways scroll, and the refused row's five buttons wrap inside it.

## Fixture assumption

The review-30 class has **one section per student**, so a numbering fault when a pause or refusal hits a student with two copies would be invisible in it. I ran a throwaway script outside the repo, now deleted, with two copies for one student:
- 401 on the first or second copy: plain name, then `(2)`, no duplicates.
- No answer on the first: the second is `(2)`.
- 403 on the first: the second takes the plain name, and the retry becomes `(2)`.

All correct. The repo has no test for a pause or retry with two copies.

## Boundaries

- **Out of scope:** honoured. `filingAllowed()` is still localhost only, and nothing settles `open` against Drive.
- **Additions the work order does not name:**
  - **Stop filing**, needed as a way out of a pause.
  - **File again** and **File all N refused sections again**, which serve "ready to file again".
  - Listing other runs' filings in the cut-short callout, needed because a retry is a separate run.

  I judge these as following from the deliverables, not as findings.
- **Ticks:** all three in TESTING.md are true, and no 🙋 line is ticked.
- **Why it exists:** intact. One refusal never stops the others, and the documented fix, picking that same folder, works.

## Not blocking

- **Older fault, confirmed by reading:** a solid button's label vanishes on hover. `c:\dev\portfolios\app\shell\shell.css:260` sets the text to `#4a5fbb`, the background set at line 265. This work order did not cause it. It now also affects **Sign in and go on** and **Try again**. The implementer says the style book has the same rules; I did not check that.
- **Not re-run by me:**
  - A page reloaded while paused, and a read-only window: tests and reading only.
  - Picking a folder that belongs to another student: my browser attempt used an id too short for the app's format check, so it was refused for that instead.
- **Left behind:** I restored the fictional review-30 year in the Playwright browser, so it now holds my test runs. The server I started is stopped.

## Files inspected

- **Core:** `app/core/logic/file-job.js`, `after-filing.js`, and the diff of `run-record.js`.
- **Google:** `app/google/reach.js`, the diffs of `request.js`, `upload-pdf.js` and `README.md`.
- **Shell:** `app/shell/file-send.js`, parts of `auth.js` and `picker.js`, and the diffs of `file.js`, `file-review.js`, `roster.js`, `shell.js`, `edit-strip.js` and `shell.css`. Also the diff of `app/sw.js` (cache v56, both new files listed).
- **Docs:** the diffs of `docs/core-contract.md`, `docs/data-model.md` and `TESTING.md`, plus the phase file, `run-order.md`, the brief and the result.
- **Tests:** the diffs of `file-job.test.mjs` and `file-send.test.mjs`.

## What comes next

Row 40, **WO-5.7, Rebuild and check the record from Drive** (size M). Its only dependency, WO-5.4, is done, so it is not blocked by the desk run. After it, row 40a, **WO-5.11**, needs both WO-5.6 and WO-5.7 done, so the desk run has to be finished before that one.

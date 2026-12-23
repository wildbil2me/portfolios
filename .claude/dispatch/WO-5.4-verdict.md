**PASS**

WO-5.4, verified 2026-12-23 against `c:\dev\portfolios\plans\work-orders\phase-5-file-to-drive.md`. All seven Acceptance lines are ✅ and nothing is left for the owner to run. Google was stood in for throughout. The upload request itself is WO-5.2's; only a comment in `app\google\upload-pdf.js` changed.

## Acceptance

1. ✅ **Every field, written as each upload lands.**
   - **Code:** `app\core\logic\run-record.js` `recordFiling()` writes `id, run, studentId, assignmentId, folderId, fileId, name, pages`, and removes the `open` entry in the same update. That matches data-model.md § Filings, where the run's `at` is the filing's date.
   - **My Playwright run** (localhost, service worker v54, `data\review-30-scan.pdf`): I read IndexedDB at each of the 28 uploads. Each had exactly one `open` entry, and the filings on disk went 0, 1, 2 … 27. At the end there were 28 filings, all with those eight keys, and every filed name was on its review row.
2. ✅ **A run that files nothing is recorded.**
   - **My run, 403 on every upload:** the run was `done`, 0 filed, 60 unresolved, with 28 `refused` entries (each checked one carries status 403) and the unresolved ranges 1 (`leading_pages`) and 29–30 (`unreadable_payload`).
   - **Test:** "A RUN THAT FILES NOTHING" covers a run with nothing confirmed (30 ranges with reasons).
3. ✅ **Totals balance.**
   - **Test:** "THE TOTALS BALANCE" covers eight ways a run can end, with every page in exactly one list.
   - **On screen, my runs:** "57 pages filed + 3 not filed = 60 scanned" (also in the live region), "0 pages filed + 60 not filed = 60 scanned", and "4 pages filed + 56 not known to be filed = 60 scanned" on the interrupted run.
4. ✅ **A failed save stops the run.**
   - **Tests:** "A SAVE THAT FAILS…" in `file-job.test.mjs`, and "STORAGE FULL MID-RUN" on the real store in `file-send.test.mjs`.
   - **Do they catch it?** In a scratch copy I made the file job ignore a failed save, and both tests failed.
5. ✅ **A stolen lock.**
   - **Tests:** `store.test.mjs` "WO-5.4: A LOCK STOLEN WHILE A WRITE IS IN THE AIR", and `file-job.test.mjs` "A LOCK STOLEN MID-RUN".
   - **Do they catch it?** I put the old `store.js` behaviour back in the scratch copy. The store test failed, and the file-job test exited 13, which is a hang.
   - **My Playwright run:** I stole the real `portfolios-editor` lock during upload 2. There were two uploads and no third, the callout said why, and upload 2 stayed in `open`.
6. ✅ **An interrupted run shows on the next load.** I left upload 3 unanswered and reloaded. With no scan read, the File screen named the run, its two files, the open upload (pages 6–7, Birch, Dov) and the page sum. At 390 px there was no sideways scroll, and I checked the screenshot.
7. ✅ **Tests and seam check.** See the next section.

## Mechanical pass

- `node tools/test.mjs`: exit 0, 66 `ok` lines, no `SKIP`, `all passed`; `ok check-core.mjs: 24 file(s) under app/core/`; `ok no dependency manifest outside .git/ (ARCH-10)`.
- Conformance: `0 violations · 1 warning`, `PASS`. The warning is `mockups/interface.html:96` SHAPE-01, a file this work order did not touch.
- `git status --short`: 22 modified and 4 untracked files, all belonging to this work order. HEAD is still `66b3bf5`, so nothing was committed. `CHANGELOG.md` and `ROADMAP.md` are untouched.
- Standing sweep:
  - No manifest, dark mode or CSS custom property.
  - No new `localStorage` use.
  - No core import from outside the core.
  - No real student data in the changes.
  - The upload address carries no name, id or token.
  - I did not look for `.env` files, by the owner's rule; none shows in `git status`.
- Console: no errors or CSP refusals from the app, only the existing `apple-mobile-web-app-capable` warning. The full-session log also holds one `TypeError`, whose stack is a script injected through Playwright, not app code.

## Fixture assumption

- **Each student appears once in the review-30 scan.** That would hide `(2)` being counted twice as filings land. The tests break it with the duplicate plan ("THE NAME DOES NOT MOVE"). When I made the job count its own filings in the scratch copy, two tests failed.
- **Only one year open would hide a write into the wrong year.** Tests open another year, with and without a block, and restore an older backup mid-run.
- **Not covered:** the fixture year is small and its saves are near instant (28 sections filed in about 0.4 s), so nothing here shows save time on a full-size year or an iPad. No Acceptance line asks for it.

## Boundaries

- **Scope:** there is no Out of scope list. Nothing from WO-5.5 to WO-5.9 was built (no retry, resume, Drive check or list of past runs). `filingAllowed()` is unchanged, so filing stays on localhost.
- **`store.js` was changed, not only tested.** The Acceptance line requires it, because the old code let a write in the air settle its own promise.
- **Ticks:** the seven in `TESTING.md` are true, and none is a 👤 line. The boxes in the phase file are still unticked.
- **Why it exists survives:** each filing is recorded as it lands, never in a batch, and an unknown outcome stays in `open`.

## For the owner to know (not a WO-5.4 failure)

The implementer says WO-5.2's code hid a refused file, and I confirmed it by reading the committed version. At HEAD, `app\core\logic\file-job.js:102` and `:190` let Google's 403 overwrite the answer's own `status: 'refused'`. `resultWords()` picks out refusals by that status, so the refusal would have dropped off the screen.

The recorded evidence for WO-5.2 says a refusal showed an amber "Filed 0 of 1" (`phase-5-file-to-drive.md:156`, `TESTING.md:4221`). That does not fit the committed code, so the note deserves a second look. The bug is fixed here and a test now holds it.

## Left behind

- I stopped the server I had started.
- In the Playwright browser I reset the fictional 2024-2025 year to no runs and no filings.
- The scratch copy used for the broken-code checks is at `C:\Users\wtoomey\AppData\Local\Temp\claude\s\585621873762\scratchpad\mut`.

## Files inspected

- **Read in full or from the first import on:** `app\core\logic\file-job.js`, `app\core\logic\run-record.js`, `app\shell\file-send.js`, `app\google\upload-pdf.js`.
- **Diffs:** `app\shell\` `file.js`, `file-review.js`, `store.js`, `edit-strip.js`, `shell.js`, `shell.css`; `app\index.html`; `app\sw.js`; `docs\data-model.md`; `docs\core-contract.md`; `TESTING.md`; the changed tests. I read most of the `file-job.test.mjs` diff, not its last part.

## What comes next

Row 38 of `run-order.md`: **WO-5.5, `(2)` and `(3)`, never an overwrite** (S, 🚩). It depends on WO-5.4 (this one, once the owner closes it) and WO-4.11 (✅ DONE 2026-12-22), so its dependencies are then met.

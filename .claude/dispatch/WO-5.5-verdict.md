**PASS**

WO-5.5: all four Acceptance lines are ✅. The mechanical pass is clean, and nothing is left for the owner to run.

## Acceptance

1. **✅ Second is `(2)`, third is `(3)`, from the record.**
   - The count is `suffixNow()` in `app/core/logic/file-job.js`, called just before each upload. It calls `suffixFor()` in `app/core/logic/naming.js`.
   - My browser run filed the duplicate scan twice. Rowan, Cleo's requests were no suffix, `(2)`, `(3)`, `(4)`, and IndexedDB held the same four.
   - Over the already-filed sample year, where she has two filings, the next two were `(3)` and `(4)`.
2. **✅ Nothing in `app/google/` updates or replaces an existing file, with the qualification the implementer states.**
   - My grep found no PATCH or PUT. The real hits are `export-tab.js:213` and `:241` (`DELETE`) and `:283` (Docs `:batchUpdate`).
   - Those three act only on the app's own temporary copies of the prompt. `never-overwrite.test.mjs` checks that `copyId` only comes from `files.copy`, and that the sweep's ids only come from the `pfTemp` search.
   - In a scratch copy I changed the upload to PATCH, and three checks in that test failed, so it does guard this.
3. **✅ Two sections for one student in one run file as two numbered files.**
   - In the browser: 29 uploads, all POSTs to one constant address with no file id in them. There were 29 filings with 29 distinct names.
   - Hers were no suffix and `(2)`. The page total read "59 pages filed + 3 not filed = 62 scanned".
4. **✅ `node tools/test.mjs` passes.** Exit 0, output below.

**Deliverable tests:**
- **Third submission is `(3)`, and two in one run are in order:** both present.
- **A filing deleted in Drive still counts:** held by `never-overwrite.test.mjs`, which really removes the files from the stand-in Drive.

## Mechanical pass

- **`node tools/test.mjs`:** exit 0, `all passed`, 67 `ok` lines, no SKIP or FAIL. It includes `ok check-core.mjs: 24 file(s) under app/core/`.
- **Conformance:** exit 0, `0 violations · 1 warning`, `PASS`. The warning is `mockups/interface.html:96`, a file this work order did not touch.
- **`git status --short`:** 15 modified and 3 untracked files, all belonging to this work order. HEAD is still `4531a42`, so nothing was committed.
- **Standing sweep:**
  - No dependency manifest at the repo root.
  - The added `app/` lines contain no theme query, custom property, `localStorage` use or new address.
  - The seam check passes, and no `.env` file appears in git status.
  - The names and ids in the new tests are made up.

## Browser run

The shared Playwright browser was held by another process. I ran a separate headless Chrome with a throwaway profile on localhost, with Google's answers stood in and the service worker blocked.

| Case | Names sent for Rowan, Cleo | Afterwards |
|---|---|---|
| First refused (403), at 390 px | none, none | One filing. The result says what the row had said. The first, filed later, is `(2)`. No sideways scroll. |
| First answered 503 | none, `(2)` | One upload left open. The first, filed later, is `(3)`, and its row says why. |
| First not confirmed | none | The row reads "Filed under this name", and the other row now shows `(2)`. |

The only console errors were the 403 and 503 themselves. I stopped the server I started.

## Fixture assumption

A bug here would be invisible if every section of a pair always filed. The old and new counting rules agree in that case, which is how the earlier behaviour passed its tests. The new tests break that assumption with a refusal, an unconfirmed section, a PDF that cannot be made, a 503 and a lost connection.

In the scratch copy I also undid each half of the new rule:
- **Leaving out the run's own filings:** five checks failed across the two test files.
- **Not counting open uploads:** one check failed.

## Boundaries

- **Scope:** the work order has no Out of scope list. Retry, settling `open`, and resume were not built, and `filingAllowed()` is not in the diff. The changed row and result wording follows from the brief's § 3 point 1.
- **Ticks:** the four in `TESTING.md` are true, and none is a 👤 line. The work order's own boxes are still unticked.
- **Why it exists:** intact. Every resubmission is a new file, numbered from the record only.

## Notes, none blocking

- **For WO-5.7:** if it finds an open upload never landed and removes the entry, the count drops by one, so a later filing could repeat a number. This cannot happen yet. It is written in `docs/data-model.md` § Filings, but not in WO-5.7's own text, where its implementer would look first.
- **Misleading test label:** in `file-job.test.mjs`, "THREE RUNS OF ONE STUDENT'S PAIR" says a file deleted in Drive still counts, but it deletes nothing. The real check is in `never-overwrite.test.mjs`.
- **Not exercised in a browser:** installing service worker cache v55, because I blocked the worker. `sw.test.mjs` passes.

## Files inspected

- **Read in full or as diffs:**
  - `C:\dev\portfolios\app\core\logic\`: `file-job.js`, `naming.js`, `run-record.js`
  - `C:\dev\portfolios\app\shell\`: `file-review.js`, `file-send.js`, `file.js`, and parts of `auth.js`
  - `C:\dev\portfolios\app\sw.js`
  - `C:\dev\portfolios\app\google\README.md`
  - `C:\dev\portfolios\docs\data-model.md`
  - `C:\dev\portfolios\TESTING.md`
  - `C:\dev\portfolios\tools\tests\`: the five changed or new test files
  - `C:\dev\portfolios\plans\work-orders\`: the phase 5 file and `run-order.md`
  - The brief and the result
- **Searched by grep only:** the `.js` files in `C:\dev\portfolios\app\google\`

## What comes next

Row 39, **WO-5.6, a refused upload fails loudly for that student** (M, 🚩). Its dependencies are met: WO-5.4 is done (2026-12-23) and WO-2.5 is done (2026-12-17). It has a 🙋 line that needs the owner's real Google account: removing the app's access mid-run on test folders, which also closes WO-2.2's owed line.

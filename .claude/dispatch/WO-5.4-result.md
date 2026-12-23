# WO-5.4 result: Record each filing, and the run

Implementer, 2026-12-23. Nothing committed or pushed. ROADMAP, the dashboard, the work order's Status and CHANGELOG are untouched.

## 1. Acceptance, line by line

All seven are ticked in `TESTING.md` § WO-5.4. **Nothing is left for the owner.** Google was stood in throughout; no run was made on real Drive, because the upload call itself is WO-5.2's and only a comment in it changed.

1. **[x] Every field, written as its upload lands.** `file-job.test.mjs` "EACH FILING HOLDS EVERY FIELD" compares 28 filings whole; "THE ORDER" holds the sequence of saves and uploads. Playwright: IndexedDB read at each upload showed that upload's pages in `open` and one more filing each time; 28 filings at the end; the run's SHA-256 equals `sha256sum` of the file.
2. **[x] A run that files nothing is recorded.** "A RUN THAT FILES NOTHING": `done`, 0 + 60 = 60, 30 ranges with reasons. Playwright: one section refused with a 403; run `done`, 0 filed, 60 unresolved.
3. **[x] Totals balance, in a test and on the screen.** "THE TOTALS BALANCE": eight ways a run can end, every page in exactly one list. On the screen: "57 pages filed + 3 not filed = 60 scanned", also read from the live region.
4. **[x] A failed save stops the run.** "A SAVE THAT FAILS…": each of the first five saves, failed once and for good, and a refusal's save. "STORAGE FULL MID-RUN" does it on the real store, through the screen.
5. **[x] A stolen lock.** `store.test.mjs` "WO-5.4: A LOCK STOLEN WHILE A WRITE IS IN THE AIR"; `file-job.test.mjs` "A LOCK STOLEN MID-RUN" on the real store. Playwright: the browser's real lock stolen during upload 2; no third upload.
6. **[x] An interrupted run shows on the next load.** Playwright: third upload never answered, page reloaded, no scan read. The callout names the run, its two files, the open upload and the page sum. Looked at in screenshots at desktop width and 390 px, no sideways scroll. `file-send.test.mjs` "A RELOAD MID-RUN" holds it.
7. **[x] Tests and seam check.** Final run: exit 0, 66 `ok` lines, `all passed`, `check-core.mjs: 24 file(s) under app/core/`. Conformance: `0 violations · 1 warning` (the old mockup one), `PASS`.

## 2. Files changed

- New: `app/core/logic/run-record.js` (what each write is, and reading an interrupted run back); `tools/tests/lib/fake-store.mjs` (the store's stand-ins, moved out of `store.test.mjs`).
- Core: `file-job.js`.
- Shell: `file-send.js`, `file.js`, `file-review.js`, `store.js`, `edit-strip.js`, `shell.js` (comment), `shell.css` (one rule), `index.html`, `sw.js` (v54). `app/google/upload-pdf.js` (comment).
- Docs: `data-model.md` § Filings and § Runs, `core-contract.md` § 2c and § 2e, `TESTING.md`.
- Tests: `file-job`, `file-send`, `store`, `file-review`, `edit-strip`, `folder-change` (the new file added to its list of core files that name `folderId`), `google-queries` (the new `ctx`).

## 3. A bug found in WO-5.2, fixed here

When Google refused a file, its status (403) was written over the answer's own `status: 'refused'`. In Playwright the screen said, in green, "Filed 0 of 0 confirmed sections" and did not name the section. Google's number is now `googleStatus`, and a test holds the screen's words for a 403 and a 503. **WO-5.2's evidence says the owner saw the amber "Filed 0 of 1" on real Drive. The code committed then has the same overwrite, so that note is worth a second look.**

## 4. How § 3 of the brief was settled

1. **`(2)` counted twice.** The job leaves this run's own filings out of the count; the review's rows leave out the runs that filed their scan. "THE NAME DOES NOT MOVE" holds both, during and after a run. The same scan chosen again counts on.
2. **Unknown outcomes.** An entry leaves `open` only when Drive certainly made no file: a 4xx or 401. No answer, an app error, **and a 5xx** stay in `open`. Such a run stays `"filing"`, because `data-model.md` defines an interrupted run that way and WO-5.7 then has one shape to settle. Its totals are written anyway. A 5xx does not stop the run, as before.
3. **Totals.** Each section ends in exactly one of `filings`, `unresolved` (never reached an upload), `refused`, `open`; `pagesUnresolved` is the last three. New reasons: `not_confirmed`, `pdf_failed`, `not_attempted`; `refused.why` is `upload_refused` or `not_signed_in`. The page figures in the `data-model.md` example did not add up and are corrected.
4. **Debounce.** `file-send.js` `recordStore()` calls the store's own `flush()` after each update. The contract's two functions and the promise are unchanged. 28 sections took 0.33 s with Google answering at once.
5. **Another year.** A new `ctx.canRecord()` is asked before each write and upload, and the core also checks its run is in the block before writing. Tested for another year with and without a block, an older backup restored, a handover, and a year created mid-run on the real store. The other year's `rev` does not move.
6. **Live site stays off.** `filingAllowed()` is unchanged. Switching it on means: that function, `TEST_WORDS` and `OFF_WORDS`, the "only as a test" sentence in `index.html`, the "ON THE LIVE SITE" test, and a cache bump. I would wait for WO-5.7, since a cut-short run cannot yet be checked against Drive.

## 5. Other decisions

- **`store.js` changed, not only tested.** Before, a stolen lock left the write in the air to settle its own promise, which was `true` if it landed. The acceptance line says `false`, and filing must stop at once, so the steal now settles every waiting promise `false` immediately. The write may still land; `false` is the safe side, and `core-contract.md` § 2c says so.
- **After a failed save** the run's end is still tried once, so a store that recovers holds the whole run. If it does not, the screen names the file that is in its folder unrecorded.
- **The folder is read again after the intent is saved**; if it changed, the entry is corrected before the upload.
- **A read-only window does not show interrupted runs**, since the run may be going on in the other window. It cannot start a filing.
- **Dropping two files at once** during a run used to replace the scan being filed. It is now ignored, as while reading.

## 6. Limits, and what was declined

- An interrupted run's callout stays until WO-5.7 settles it; there is no way to dismiss it.
- If the interrupted upload did land, filing those pages again gives a second file with the same number, because the record does not count it. The callout says to look in the folder first.
- Closing the page mid-upload gives no warning when nothing is unsaved. Declined, for WO-5.8.
- Declined: retry and pause, settling `open`, resume, a list of past runs.
- The first load after an update still runs the old build from the service worker, so reload once.
- The Playwright browser's fixture year was put back to no runs and no filings.

## 7. Draft CHANGELOG entry

```
### File a scan: every filing is recorded, and a run cut short is shown — 2026-12-23

- WO-5.4: filing writes the record as it goes. The run is saved before anything is uploaded, with the scan's
  name, size and SHA-256; each upload's intent is saved before it starts; its filing is saved as it lands, in
  the same save that removes the intent; and the run ends with its page totals and every unresolved range, also
  when it filed nothing (`core/logic/file-job.js`, new `core/logic/run-record.js`). A save that fails, another
  window taking over or another year opened stops the run before the next upload. The File screen shows the
  totals ("57 pages filed + 3 not filed = 60 scanned"), and on the next load any run that was cut short, with
  its files and the upload that may or may not have landed. File N confirmed sections is disabled in a
  read-only window.
- An upload Google answered with a 5xx is treated as one that may have landed, not as refused.
- Fixed: a file Google refused was missing from the result, which said "Filed 0 of 0" in green.
- `store.core.update()`'s promise answers `false` at once when the editing lock is stolen, even with a write in
  the air. Service worker cache v54. Filing stays a test on localhost.
```

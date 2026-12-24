**PASS**

WO-5.9, the run report. All three Acceptance lines are verified, the mechanical pass is clean, and nothing needs a human.

## Acceptance

1. ✅ **Every run, including one that filed nothing, has a summary, reachable later.**
   - I ran it in Playwright on localhost, with my own page script standing in for Google sign-in and uploads. The browser profile already held the implementer's three fictional runs.
   - I chose `review-30-scan-short.pdf` again and went on with the run that had been cut short. 24 sections were sent, and my script refused two of them.
   - The report opened by itself as the run ended, with these counts: 24 filed, 1 in doubt, 2 refused, 3 unresolved, 48 + 11 = 59 pages.
   - After a reload, with no scan chosen, all three runs were listed and each report opened.
   - The run that filed nothing says "None. No file was filed." and lists its 27 refusals. It names the later filing of the same scan that did file those pages.
   - Restored, taken-over, read-only-window and 200-run cases passed in Node only (`tools/tests/run-report.test.mjs`, `file-report.test.mjs`, `file-send.test.mjs`).
   - A start that fails writes no run, so it has no report. The callout says why.
2. ✅ **The download lists every filed, refused and unresolved section and the SHA-256, and its file name holds only a date.**
   - The browser saved it as `2026-12-24.txt`.
   - I compared its bytes with the record in IndexedDB. None of the 24 filings was missing (name, pages, file name, folder id), and none of the 6 other entries' page ranges was missing.
   - The SHA-256 (`faa36fa8…7e78`) matches `sha256sum` of the scan on disk.
   - The file has a byte order mark, CRLF line ends and the "Keep the paper and the scan…" sentence.
   - The name comes from `reportFileName()` in `app/shell/file-report.js`, which uses only the run's own local date.
3. ✅ **`node tools/test.mjs` passes.** It printed "all passed", exit 0.

## Mechanical pass

- **`node tools/test.mjs`:** every script `ok`, "all passed", exit 0. I read the last 70 lines of output, and there was no SKIP in them.
- **Conformance:** "0 violations · 1 warning", "PASS". The warning is `mockups/interface.html:96`, which this work order did not touch.
- **`git status --short`:** 21 entries, all this work order's files. HEAD is still `7dcdbce`, level with `origin/main`, so nothing was committed or pushed.
- **Sweep:**
  - No dependency manifest, dark mode, CSS custom property or new `localStorage` key.
  - The new core file imports only `./run-record.js`.
  - The only new address code is the `blob:` download, moved out of `backup.js` and listed again in `addresses.test.mjs`.
  - No `.env` file appears in the change list.
  - The fixtures are fictional.
- **Browser:** no console errors, only the existing `apple-mobile-web-app-capable` deprecation warning. No sideways scroll at 390 px. I also looked at 1024 px, which the implementer had not, and it is fine.

## Fixture assumption

- **Folders:** in the browser fixture, every filing's folder is still the student's current folder. A report that printed the current folder name for an old filing would therefore look right. `file-report.test.mjs` breaks that assumption with a changed folder, a linked folder, no folder and a student who has left the year. The report says "This is NOT the folder they have now" when they differ. WO-5.10's fourth line relies on this.
- **Date:** a daytime run would hide a UTC date in the file name. The Node test uses 11:30 pm, which is the next day in UTC.

## Boundaries

- **Scope:** I found no extra features. Moving `handToBrowser()` into its own file is needed because it now has two callers, and the backup tests still pass. What filing sends and records is unchanged.
- **Reasoning:** the reason for the work order holds. Refused and cut-short runs can be reconstructed from the record alone, and the scan is not kept.
- **Ticks:** the three in `TESTING.md` are true. The three boxes in `plans/work-orders/phase-5-file-to-drive.md` are still unticked, and the Status there still reads AWAITING VERDICT. Both are for you to close with the owner's say-so.

**Not defects, but worth knowing**
- A resumed run keeps its original start time, so its report and file name carry the first day's date. "Gone on with" gives the later time.
- Two filings started in the same minute look the same in the list ("Dec 24, 2026, 5:54 am"). The scan name, the counts and the report's Filing id tell them apart.
- The report gives only Google's number for a refusal, such as 403, because the record keeps nothing more. This is documented.

## Files inspected

- **In `C:\dev\portfolios\app\`:** `core\logic\run-report.js`, `shell\file-report.js`, `shell\hand-to-browser.js`, and the changes to `shell\file.js`, `shell\shell.js`, `shell\backup.js`, `shell\shell.css`, `index.html`, `sw.js` and `core\logic\README.md`.
- **Elsewhere in `C:\dev\portfolios\`:** the changes to `docs\core-contract.md`, `docs\data-model.md`, `TESTING.md` and three existing tests; the two new test files; and the brief and result.

**State I left:** my server is stopped. The Playwright profile's fictional 2024-2025 year now has 22 more filings from my run. Snapshots and downloads are in the git-ignored `.playwright-mcp\`.

## What comes next

The next row is **WO-5.10, the Ship 1 run**. It is the owner's sitting with a real class, which next meets Jan 4, and it depends on every Phase 2–5 work order.

That dependency is not fully met. **WO-2.2** is still IN PROGRESS, because its line 4 (a real sign-in revoke) is owed; the owner deferred it on 2026-12-23, and it can be run from the Print screen now. WO-4.10 and WO-4.13 were deferred to Ship 2 by the owner. WO-5.9 stops blocking WO-5.10 once it is closed.

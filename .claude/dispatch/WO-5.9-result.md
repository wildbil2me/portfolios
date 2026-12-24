# WO-5.9 result — The run report

Built, uncommitted. All three Acceptance lines are ticked in `TESTING.md`; nothing is left for the owner. Google was stood in for
throughout; nothing went to real Drive.

## What changed, in short

The File screen has **Filing reports**, between File and Check against Drive: every run on the year's record, newest first. The report
of a run opens there as the run ends; any past one is a tap away. **Download this report** saves the same words as `2026-12-24.txt`.

## 1. Acceptance

1. **Every run has a summary, reachable later: met.** Playwright: a run with 26 filed, 1 refused, 3 unresolved; one that filed nothing (27
   refused); one cut short by a reload during its 3rd upload. All three were listed after reloads, with no scan chosen, and opened.
   Node, not the browser: ended in doubt, gone on with, taken over, restored, a read-only window, 200 runs.
   A start that fails writes no run, so it has no report; nor does one stopped because the record itself cannot be read (nothing is
   written then). The existing callouts say why in both.
2. **The download: met.** Playwright saved `2026-12-24.txt`. A script compared it with the block in IndexedDB: 0 of 26 filings missing
   (pages, name, folder id), 0 of the 4 other entries missing, SHA-256 equal to the scan's on disk.
3. **`node tools/test.mjs`: met.** "all passed", exit 0, on the final code. Its first run failed the seam check: a variable named
   `open` in the new core file. Renamed; the whole suite was run again, and one report reopened in the browser.

Conformance: 0 violations, 1 warning (`mockups/interface.html:96`, not touched), exit 0.

## 2. The brief's § 3

1. **Record as source.** The report reads the block only. The File callout still shows what the record lacks (Google's word, a row's
   earlier name). So the two can differ in detail, never in counts, and a report later reads as it did at the end.
2. **Shapes.** Each has its own sentence. Every page is in one of filed, in doubt, refused, unresolved, or "With nothing on record", and
   they add up to the scan (asserted in Node for every shape with a page count). Restored: "Not known", not "None", and no sum. A run
   going on or paused says it is not finished.
3. **One scan, several runs.** A page this run left and another run filed (or may have) names that run and its file, and the sum
   says "4 filed separately".
4. **The folder.** Its name only when the filing's id is the student's folder now; otherwise "This is NOT the folder they have now,
   which is …". The Roster screen shows a picked folder's name (its id in the tooltip) and a linked folder's id, so both
   can be compared for WO-5.10. For a student gone from the year, the id alone.
5. **Filed nothing.** As line 1.
6. **File name.** The first ten characters of the run's `at`, checked to be a date. Inside: the start to the second, and the run's id.
7. **Names inside.** Said by the button and in the file's first lines. Never logged, sent or put in an address.
   `handToBrowser()` moved to `hand-to-browser.js`, used by the backup and this; its line in `addresses.test.mjs` is reviewed anew.
8. **Free text.** Every value has line breaks, control characters and direction marks turned to spaces. Byte order mark, CRLF.
   I did not open the file in Notepad itself.
9. **Reading.** Not on `WRITE_CONTROLS`. Redrawn from the record on every paint. Ten listed, then **Show all N filings**.
10. **Words.** The File screen's note now mentions reports. No other text was found untrue.

## 3. Files changed

- New: `app/core/logic/run-report.js`, `app/shell/file-report.js`, `app/shell/hand-to-browser.js`, `tools/tests/run-report.test.mjs`,
  `tools/tests/file-report.test.mjs`.
- App: `app/shell/file.js`, `shell.js`, `backup.js`, `shell.css`; `app/index.html`; `app/sw.js` (v61); `app/core/logic/README.md`.
- Tests: `file-send` (three new checks; the announcement now ends "This filing's report is below."), `file-review` (an import list),
  `addresses`.
- Docs: `docs/data-model.md`, `docs/core-contract.md`, `TESTING.md`.

The Status line in the phase file was already changed when I began.

## 4. Decisions, temptations declined, conventions

- The facts are core, the words shell, so the Planbook module can reuse the first. Screen and file are drawn from one `reportOf()`.
- "Run" is "filing" on screen, as the rest of the File screen has it.
- Names, titles and folders are the year's as they are now, and the report says so: the record keeps ids only.
- Declined: storing Google's word for a refusal (it would change what filing records, so a report has only the number); a button to
  end a cut-short run; marking files a check found gone (not on record, so it would vanish on reload).
- No new kind of control.

## 5. Not checked

- A real iPad's download, a real coarse pointer (its CSS block was switched on by script at 390 px), a screen reader (the
  live region's text was read). 1024 px was not looked at.
- In the browser: a read-only window, and a check against Drive changing a report. Both are in Node, on the real store.

## 6. Draft CHANGELOG entry

```
### Every filing has a report — 2026-12-24

- WO-5.9: the File screen lists every filing of a scan under **Filing reports**. Each says what was filed, for whom and in which
  folder; what Google refused; what stayed unresolved and why; the page totals; and the scan's name and SHA-256. The report opens as a
  filing ends, and past ones stay a tap away, those that filed nothing or were cut short included.
- **Download this report** saves it as a plain text file named by the filing's date alone. Students' names are inside it.
- A file that went to a folder other than the one the student has now is marked NOT.
- The scan is not kept: the report says to keep the paper and the scan until the filed copies are checked.
- Service worker cache v61.
```

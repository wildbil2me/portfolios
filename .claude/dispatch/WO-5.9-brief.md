# WO-5.9 brief — The run report

Written 2026-12-24 by the wo-orchestrator. You build this one work order and nothing else.

## 1. The work order, in full

Quoted from `plans/work-orders/phase-5-file-to-drive.md`:

> ## WO-5.9 — The run report
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** WO-5.4
> **Closes roadmap** Phase 5 → "Run report kept: what was filed where, what stayed unresolved, the scan's hash —
> not the scan (rubricPrint §17)."
>
> **Why it exists.** The refused run is the one somebody needs to reconstruct later (rubricPrint §17). The run
> record already holds what happened; the teacher needs to read it, and to keep it outside the app if they
> choose.
>
> **Deliverables**
> - **The run's summary** at the end of every run, and for any past run from the File screen: filed (student,
>   file name, folder), refused (student, why), unresolved (page range, reason), the arithmetic, the scan's name
>   and SHA-256.
> - **Download the report** as a plain text file, named by the run's date only (no student data in the file
>   name, so it can sit in Downloads safely).
> - The scan is not kept anywhere; the summary says "Keep the paper and the scan until the filed copies are
>   checked." (ROADMAP § The risk).
>
> **Acceptance**
> - [ ] Every run, including one that filed nothing, has a summary, reachable later.
> - [ ] The downloaded report lists every filed, refused and unresolved section and the scan's SHA-256, and its
>       file name holds only a date.
> - [ ] `node tools/test.mjs` passes.

## 2. Read first

- `CLAUDE.md`; `plans/ROADMAP.md` § The risk; the head of `plans/work-orders/phase-5-file-to-drive.md`, and WO-5.10 in it, whose
  line 4 has the owner compare each filed file's folder "from the run report" with the Roster screen.
- `docs/data-model.md` § Filings and § Runs (all of it: this work order reads that record back); `docs/core-contract.md` § 2c, § 3, § 4.
- `c:/dev/hwg-rubricPrint/docs/decisions.md` § 17, the decision the work order cites. Nothing is named to be lifted from it or from Planbook.
- Core: `app/core/logic/run-record.js` (`filingsOfRun()`, `hasTotals()`, `interruptedRuns()`), `file-job.js`, `scan-record.js`, and its `README.md`.
- Shell: `app/shell/file-send.js` (`resultWords()`, `filedSumWords()`, `interruptedWords()`, `paintInterrupted()`), `file.js` (`paintFile()`,
  `startFiling()`), `file-review.js` (`reasonWords()`, `refusedWords()`, `rangeWords()`), `file-check.js`, `edit-strip.js`, `backup.js`
  (`handToBrowser()`), the hooks in `shell.js`, and the File screen in `app/index.html`.
- Tests: `file-job`, `file-send`, `backup`, `addresses` and `sw` in `tools/tests/`.
- `.claude/dispatch/WO-5.8-result.md`, for how Google was stood in for in a browser.
- `design/RULES.md` and `design/tokens.json` for anything visible.

## 3. The state it starts from

- Last commit `7dcdbce` (WO-5.8), also `origin/main`. Tree clean but for this brief and the phase file's Status line.
  `node tools/test.mjs` passed on it: "all passed", exit 0.
- `app/sw.js` holds `portfolios-shell-v60`, which is pushed: bump it once, with its line in the version history, and list any new file.
- Filing is live at portfolios.hwgteach.com, so do not change what filing sends or records unless the work order needs it.
- What exists already: when a run ends, `fileSendResult` shows `resultWords()`, held only in the page; and a callout for each run left
  `"filing"`. Nothing lists past runs, and nothing shows the SHA-256.

### What the orchestrator found by reading, not by running: check each, settle it, and report how

1. **The record is the source.** A past run has only what `runs` and `filings` hold. `googleReason`, the stop reason and the row titles
   are in `fileSections()`'s answer and not on disk. A summary at the end of a run and the same run's later should not disagree.
2. **Runs of different shapes.** `"done"`; ended but `"filing"` with an upload in `open`; cut short, with no totals and no `unresolved`, so
   its other pages are in no list; resumed; `taken_over`; `"restored"`, with no scan, SHA-256 or totals; and one going on or paused now.
   Each needs a summary that claims no more than the record knows. An upload in `open` is neither filed nor refused: the work order
   does not name it, but a report that left it out would not add up.
3. **One scan may be several runs.** A later run's `pagesUnresolved` counts pages an earlier run filed (`already_filed`), and File again
   makes a run with one section sent. "Unresolved" must not read as "never filed" where the record says otherwise.
4. **The folder.** A filing keeps `folderId` only (absent on some restored ones). `folderName` is on the student, only when picked, and
   is the folder they have NOW, which may have been changed since. Do not print the current name for a different id. The owner must be able to do
   WO-5.10's line 4 from the report, so check what the Roster screen shows for a folder set by a pasted link.
5. **"Filed nothing".** The button is disabled with nothing confirmed, and a start that fails (`startProblemWords()`) writes no run. Those are
   not runs. Runs that began and filed nothing (all refused, sign-in ended, no folder) are, and need their summary.
6. **The file name holds only a date.** Read that literally: `2026-12-24.txt`, from the run's local `at`, not a UTC conversion, and not
   the scan's name. Two runs of one day get the same name and the browser numbers them; the report's inside must tell them apart.
7. **The report's inside holds students' names.** That is what it is for, but the screen should not suggest otherwise. Never log it, send it or
   put it in an address. `handToBrowser()` is private to `backup.js` and writes JSON; `addresses.test.mjs` lists each such line, so a new
   one must be read and listed there.
8. **Names.** A student or assignment may since have left the year. The scan's name is free text: a line break in it must not forge a
   line of the report. Check accents survive in the plain text file, as opened on Windows.
9. **Reading, not writing.** A window that cannot edit can still read past runs; check what `edit-strip.js` would do to new controls. A
   restore, a check against Drive or another year opened must change what is shown. A year may hold some 200 runs.
10. **Words.** Look for texts in `app/` and `docs/` this makes untrue. Do not rewrite dated history.

If something here contradicts the work order, the work order wins: say so in the result.

## 4. Standing constraints (verbatim)

- Buildless: no `package.json`, no dependency, no bundler, no framework. Libraries only as `ARCH-10`
  allows, recorded in `docs/libraries.md` in the same change.
- The core never imports a shell, a roster source, a store or a library path (`docs/core-contract.md`).
  `node tools/test.mjs` passes before you report.
- Every visible element from the style book in `design/`, and the conformance check passes with 0 violations.
- No student data in the repo, `localStorage` or any web address. Fictional fixtures in `data/samples/` only.
- Never read, create or check for a `.env` file.
- Honor **Out of scope** literally.
- No `git commit` or `git push`.

This work order has no Out of scope list. Its neighbours' work is out: the real class run is WO-5.10; moving pages, merging and undo are
WO-4.13; make-up lists are Phase 6. So is a button to end a cut-short run, which WO-5.8's result suggested for here: no deliverable asks for it.

Conformance, as earlier work orders ran it:
`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`.
Give `node tools/test.mjs` a long timeout. Python is not installed: use Node. Stop only servers and browsers you started.

## 5. Testing, and where to report

- **If Playwright can reach it, you run it** (the owner's rule): on http://localhost:5178/, Google stood in for in the page as earlier
  work orders did, nothing sent to real Drive. At least: a run with filed, refused and unresolved sections; one that filed nothing; one cut
  short; each found again after a reload; the downloaded file itself, its name and its contents read back against the record on disk; desktop
  and 390 px widths.
- `.claude/dispatch/WO-5.9-result.md`: what you changed and why; each Acceptance line with its evidence (a command and its output, a file
  and line, or the Playwright run); how you settled each point in § 3; what you could not check; and a draft `CHANGELOG.md` entry.
  Do not edit `CHANGELOG.md`.
- `TESTING.md`: `### WO-5.9 — The run report` under `## Phase 5 — File to Drive`, after WO-5.8's section.
- Put under "At the desk (🙋)" only what Playwright truly cannot reach (real hardware, the owner's real Google account). If there is nothing, say so.
- Tick only Acceptance lines you genuinely checked; never a 🙋 step. Leave `ROADMAP.md` and the work order's Status alone.

PASS

WO-1.14 (corrections from the WO-1.10 and WO-1.11 verdicts) passes. All four Acceptance lines are verified here, and nothing needs a device. The checkboxes in the phase file are still unticked, and ticking them is your call. I wrote and edited nothing.

## Acceptance

1. **No `id` appears twice in `app/index.html`, and a Node test fails if one does.** ✅ verified.
   - Running `grep -o ' id="[^"]*"' app/index.html | sort | uniq -d` finds no repeats.
   - The import card now uses `rosterImportIdTitle` and `rosterImportIdSub` (`app/index.html:385-386`). `rosterIdTitle` is now used only by the Edit-id `<h2>` (`:425`).
   - The new test is `tools/tests/html-ids.test.mjs`. I ran it myself against `git show HEAD:app/index.html` and it printed `FAIL no id appears twice in app/index.html — ids used more than once: "rosterIdTitle" on lines 385, 425`, with 4 failures and exit 1. On the current file it passes inside `node tools/test.mjs`.
   - In the live page, after the service worker moved from cache v8 to v9, a count of every `[id]` found no repeats.

2. **Opening Edit id sets the Edit-id dialog's own heading, `aria-labelledby` names it, and the import card is untouched.** ✅ verified in Playwright at http://localhost:5178, using the fictional id-edit sample data already in that browser profile.
   - **Normal student:** Edit id on Testcase, Nora gave the dialog the accessible name "Edit id".
   - **Locked student:** Edit id on Dummy, Felix (on paper) gave the dialog "This id is on paper". `aria-labelledby="rosterIdTitle"` resolves to an `H2` inside `#rosterIdModal`, and the card's title and subtitle stayed empty.
   - **Reset:** reopening Edit id on Nora afterwards put the heading back to "Edit id".
   - **Reading the ids:** `roster.js:62-63` adds `IMPORT_ID_TITLE_ID` and `IMPORT_ID_SUB_ID`, and the import preview reads them at `:403-404`. `ID_TITLE_ID` (`:66`) now names only the `<h2>`. Both readers moved together, as the Trap requires. Grep finds no other references in `app/`, `tools/` or `docs/`.

3. **A bad id in a row for a class with students gets no "leave it empty" advice, but a new class still gets it.** ✅ verified.
   - **Code:** in `app/shell/roster-csv.js:472-489`, the advice and `codesToMake` (`:533`) now call one shared function, `emptyCellMints`. It uses `g.reconcile.canMint`, which comes from `roster-reconcile.js:81`. The rule is not copied anywhere else.
   - **Unit test:** the new check in `tools/tests/roster-csv.test.mjs:331-368` covers a class with students, an empty cell then being refused (`reimport_row_no_id`), a new class, an existing class with no students, and a file mixing both kinds of row.
   - **In the browser:** I chose a CSV with `TS 01` for Sample Block P and `OS|01` for Block New.
     - Row 2 said: "Fix the id in the spreadsheet. “Sample Block P” is already in 2025-2026 and is matched on each student’s id, so an empty id cell there would be refused".
     - Row 3 said: "Fix the id in the spreadsheet, or leave the cell empty for a new code".
     - The import button was disabled, and the card read "Ids from the “ID” column".

4. **`node tools/test.mjs` passes, and the conformance check shows no new violation.** ✅ verified (output below).

## Mechanical pass

- **`node tools/test.mjs`:** printed `ok` for the seam check, the manifest check and 19 test files (including `html-ids.test.mjs` and `sw.test.mjs`), then `all passed`. It exited 0.
- **`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`:** printed `0 violations · 1 warning` and `PASS — 0 violations across 1 app`, exit 0. The warning is the old one, `mockups/interface.html:96 [SHAPE-01]`.
- **`git status --short`:** shows the files modified in `TESTING.md`, `app/index.html`, `app/shell/roster-csv.js`, `app/shell/roster.js`, `app/sw.js`, the phase file and `tools/tests/roster-csv.test.mjs`. The new files are the WO-1.14 brief and result in `.claude/dispatch/`, and `tools/tests/html-ids.test.mjs`.
- **Phase file:** the only change is the Status line, set to AWAITING VERDICT, which is the orchestrator's edit. No checkbox is ticked.
- **Commits:** `git log -1` is still `4d4d3ce`, the brief's starting commit, so nothing was committed or pushed.
- **Standing sweep (grep of the diff and the new test):** found no dependency manifest, no `prefers-color-scheme` or `data-theme`, no CSS custom property, no `localStorage`, no URL construction, no import from outside the core, no real data and no `.env`.
- **Cache:** `CACHE` is now `portfolios-shell-v9`. The live page moved to v9 on reload.
- **Console:** one existing warning (`apple-mobile-web-app-capable` deprecated) and no errors.
- **Server:** port 5178 was already being served by PID 13208, which I did not start. It was serving the edited files, so I used it and left it running.

## Fixture assumption

For the message bug to stay hidden, every bad-id row in the test data would have to sit in a new class, which was the only case WO-1.9's wording was right for. The new test breaks that: it uses Sample Block A (has students), Block Z (new), and an added empty class (`canMint` true), plus a file mixing both kinds. My browser run used a different class with students, Sample Block P in 2025-2026.

Two paths remain untested, and the code shows them safe:
- **Class name typed in the dialog** (no Class column): rows go through the same `groupOf` code.
- **Class name in different capitals:** the message quotes the year's own spelling (`r.className = g.name`, `:465`).

For the heading, the unlocked case cannot tell the bug apart, because "Edit id" is already the markup's default text. The locked student is the case that proves it, and it showed correctly.

## Boundaries and notes (none of them failures)

- **Subtitle id renamed too:** `rosterIdSub` became `rosterImportIdSub`. It was not a duplicate, but it is part of "the import card gets its own id" and is read through a constant. I treat it as in scope.
- **Extra test checks:** `html-ids.test.mjs` goes beyond the duplicate check. It also checks that each dialog's `aria-labelledby` names something inside it, and how `roster.js` reads these ids. This is test code backing line 2, not product code.
- **Refusal order:** within one row, `id_not_encodable` now comes after a class or `reimport_*` refusal. The order across rows is unchanged.
- **Classes refused by name:** a row in a class refused as `class_name_twice` or `class_archived` gets the wording for a class with students, which says it "is matched on each student's id". That is loosely worded for those cases, but the advice is still true, since those rows are refused whatever the id cell holds.
- **Out of scope honoured:** `roster-id-edit.js` and WO-1.11's other verdict notes were not touched.
- **Ticks:** nothing ticked in the phase file or `TESTING.md`. The screen-reader step is marked 👤 and left unticked.
- **Optional owner step:** `TESTING.md` step 3 (Narrator/Edge or VoiceOver on the iPad announcing "Edit id") is a hand-run step, not an Acceptance line. Chrome's accessibility tree already names the dialog correctly.

## Files inspected

- c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md (running order, WO-1.14)
- c:\dev\portfolios\.claude\dispatch\WO-1.14-brief.md, c:\dev\portfolios\.claude\dispatch\WO-1.14-result.md
- c:\dev\portfolios\app\index.html, c:\dev\portfolios\app\shell\roster.js, c:\dev\portfolios\app\shell\roster-csv.js, c:\dev\portfolios\app\shell\roster-reconcile.js, c:\dev\portfolios\app\sw.js
- c:\dev\portfolios\tools\tests\html-ids.test.mjs, c:\dev\portfolios\tools\tests\roster-csv.test.mjs, c:\dev\portfolios\TESTING.md

## What comes next

Row 13 of the running order is WO-1.12, Import from a Planbook year backup (M), which depends on WO-1.11. WO-1.11 is DONE, so the dependency is met. WO-1.12 is not blocked, but WO-1.14 should be ticked and committed first, on your say-so. WO-1.12 and WO-1.13 are the first candidates to defer at the Dec 23 review.

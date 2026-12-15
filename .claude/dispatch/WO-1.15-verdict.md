**PASS WITH MANUAL CHECKS**

No line failed. Eight of the nine Acceptance lines are verified. One line is 🙋 by design: the cancelled read needs a real large file and a real Cancel. I couldn't open the app in a browser: Playwright refused every call with "Browser is already in use … use --isolated", probably because another session is holding it. So "shows" in line 7 is verified in code and in Node, not by eye. TESTING.md step 3 covers that look.

## Acceptance

1. ✅ **Review example refused with `joins_other_name`, Joy unchanged; same with Period 2 holding students.**
   - The refusal is in `app/shell/roster-csv.js` `planImport`, in the new loop over `g.reconcile.entries` that picks out `status === 'joins' && e.rename`.
   - It uses the reconcile's own `rename` field (`roster-reconcile.js:89-91`), so a refusal and a "Name change" badge cannot disagree.
   - `planReconcile` itself is untouched, which keeps Planbook joins working.
   - My own script (scratchpad `v115.mjs`), with Joy in Period 1 and Period 3:
     - Into an empty Period 2: `ready:false`, `joins_other_name` on row 2. The message names "Adeyemi, Joy, in “Period 1” and “Period 3”" and "Smith, Bob", and offers "give this row its own id, or leave the cell empty for a new code".
     - Into Period 4, which has students: the same refusal. The empty-cell advice is swapped for "an empty id cell there would be refused".
   - The tests in `tools/tests/roster-csv.test.mjs` assert that the document, rev, stored record and write count are unchanged. They also cover the All classes route.
2. ✅ **Same id and same name still joins.** `ID,Name` / `1,"Adeyemi, Joy"` and `1,Joy Adeyemi` (no comma) both give `ready:true` in my script. The test checks Joy ends up on both rosters with her record unchanged.
3. ✅ **`No.` gets no id column; `Student ID` still does.**
   - The new rule is `roster-csv.js:110`: `/^\s*(student\s*)?(id|code)\s*$|^\s*student\s*(number|no\.?)\s*$/i`.
   - My script: `matchHeaders` on `No.,Last Name,First Name` gives `['skip','last','first']`. The review's file into the empty Period 2, as proposed, mints a new code for Bob: `ready:true`, no join.
   - The fixture headers are covered by the test: `Student ID`, `ID` and `Student number` still match.
4. ✅ **Unclosed quote refused, naming the row.**
   - `csv.js:55` records `openedOn = rows.length + 1`, and `:70` sets `unclosedQuote` at the end of the file.
   - `readCsvFile` returns `ok:false, row` with a message ending "Nothing has been imported."
   - My script: the review's text gives row 2. A file with CRLF line ends, a blank row and a stray quote on row 4 gives row 4.
5. ✅ **A name with a line break is refused, naming the row.** The new `name_line_break` loop is in `planImport` and uses `LINE_BREAK = /[\r\n\u2028\u2029]/`. The test covers a quoted full name (row 3) and a CR inside a last name (row 2).
6. 🙋 **Cancelled read.** What I established from here:
   - `roster.js:303` bumps `importTicket` in `openImport`.
   - `:352-364` remembers the ticket before `await file.text()`. Afterwards it returns doing nothing if the ticket has moved or the overlay is `.hidden` (`importDialogOpen`, `:370`). `modal.js:114` does hide a closed dialog that way.
   - There is no other await, and nothing is announced before the read finishes.
   - `roster-import-read.test.mjs` drives this on a stand-in page and passes.

   What remains physical is a multi-megabyte backup really being read, a real Cancel during it, then the second dialog.
7. ✅ **Re-import after a hand id edit warns, naming both ids.**
   - `probableIdEdits` (`roster-reconcile.js`) pairs a removed `idFrom:"manual"` student with a `new` row that has exactly the same first and last name.
   - `planImport` attaches `idEdits` per class. `renderReconcile` (`roster.js:693-703`) draws the caution box first in the card.
   - My script, with Mason's id hand-edited to HAND7Q and the old file re-imported (fixed to the class, and from All classes): `ready:true`, and the warning names both “HAND7Q” and “MB2026”.
   - Seen rendered only on the Node stand-in, not in a browser.
8. ✅ **Planbook repeated class id refused with `class_id_twice`.** My script on the sample backup with class 2 given class 1's id: `ok:false, kind:'class_id_twice'`, naming both class names. `planPlanbookImport` repeats the check as a guard. The test at `roster-planbook.test.mjs:419` confirms a Planbook join under another name still renames, so the out-of-scope line holds.
9. ✅ **Tests and conformance.** Both outputs are quoted under Mechanical pass below.

## Mechanical pass

- `node tools/test.mjs` printed 22 `ok` lines (check-core, no dependency manifest, and 20 test files including the new `roster-import-read.test.mjs`), then `all passed`. Exit 0.
- Conformance printed `0 violations · 1 warning` (the existing `mockups/interface.html:96 [SHAPE-01]`) and `PASS — 0 violations across 1 app`. Exit 0.
- `git status --short` shows the 12 modified files plus three untracked: the brief, the result and `tools/tests/roster-import-read.test.mjs`. No `.env` file.
- `git log -1` is still `ead08bc`, the brief's starting commit. Nothing was committed or pushed.
- Standing sweep of the `app/` diff found nothing:
  - no new import, `localStorage` use, theme or colour-scheme query, CSS custom property, `fetch` or address;
  - no `package.json` or `node_modules`;
  - no real student data (the names are the work order's fictional pair and the existing samples).
- `sw.js` `CACHE` is now `portfolios-shell-v13`, past origin/main's v12. Nit: the version-history comment above it gained no v13 note.

## Fixture assumptions

- **`joins_other_name`:** this bug cannot show when the joining row has the stored student's own name, which is why the old tests passed. The new tests use Bob against Joy.
  - My extra cases: a student in two classes (both named), a full name with no comma (joins correctly), and a difference only in case ("adeyemi, joy" is refused). The case-only refusal is consistent with the rename badge, as the Traps require.
- **Hand-edit warning:** it stays silent unless the file's name matches the record exactly. A file that also corrected a spelling gets no warning. That matches the work order's "same name".
- **Unclosed quote:** only a quote still open at the end of the file is caught. One stray quote that a later stray quote closes is caught only when the swallowed text lands in a name. My probe `ID,Name,Class` / `A1,Bob,"P1` / `A2,Ann,P1"` / `A3,Cy,P1` imports `ready:true` with a class named `"P1\nA2,Ann,P1"`, and Ann is lost silently. The work order only asks about names, so this is not a ❌. **The owner may want a follow-up** that refuses a line break in any cell.

## Boundaries

- **Out of scope was honoured:**
  - no `idWas` field;
  - no Planbook `joins_other_name`;
  - no hand-edit warning in the Planbook view;
  - none of the review's other nits.
- **Two small extensions, both within the deliverable's purpose:** each file read also bumps the ticket, so a second file chosen in the same dialog wins; and the handler checks that the overlay is still open, which covers a plain Cancel with no reopen.
- **The refusal wording departs from the deliverable on purpose.** In a class that already has students it does not say "leave the cell empty", because that cell would then be refused under WO-1.14. That is reasonable, but it is the owner's call to accept.
- **One existing test assertion changed:** `'Number'` became `'Student Number'`, because a bare `Number` is no longer an id by this work order.
- **Ticks:**
  - The phase file has no ticks; only its Status line reads "AWAITING VERDICT", the orchestrator's edit.
  - TESTING.md ticks lines 1–5 and 7–9 from Node evidence. The 🙋 line and the 👤 iPad step are not ticked.
  - The result says the implementer tried a `sed` to tick the phase file, was denied, and did not retry.
- **Why it exists survives:** the year-wide collision skip for existing classes is kept, and a same-name join still works.

## Manual checks (one sitting)

- [ ] Laptop Chrome, localhost:5178, Guest window: TESTING.md § WO-1.15 steps 1–4.
  - Step 2 is the 🙋 line: a padded Planbook backup in `data/`, CPU slowed 6×, Cancel during the read, then Block J's import shows its own choose view and `#srLive` stays silent.
  - Step 3 is the look I couldn't take: the warning box naming HAND7Q and MB2026.
- [ ] 👤 iPad, installed app, after a push: step 5, the cancelled read with VoiceOver.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md`
- `c:\dev\portfolios\.claude\dispatch\WO-1.15-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-1.15-result.md`
- `c:\dev\portfolios\app\shell\csv.js`
- `c:\dev\portfolios\app\shell\roster-csv.js`
- `c:\dev\portfolios\app\shell\roster-reconcile.js`
- `c:\dev\portfolios\app\shell\roster-planbook.js`
- `c:\dev\portfolios\app\shell\roster.js`
- `c:\dev\portfolios\app\sw.js`
- `c:\dev\portfolios\TESTING.md`
- `c:\dev\portfolios\tools\tests\roster-csv.test.mjs`
- `c:\dev\portfolios\tools\tests\roster-import-read.test.mjs`

My probe scripts are in `C:\Users\wtoomey\AppData\Local\Temp\claude\s\336080040858\scratchpad\` (`v115.mjs`, `v115b.mjs`, `v115c.mjs`). The local server I started was stopped (PID 14956).

## What comes next

Row 16, WO-1.16 (Corrections from the Phase 1 review: the store, 🚩). It depends on WO-1.14, which is ✅ DONE, so its dependency is met. It shares no file with WO-1.15. Phase 1 stays open until both WO-1.15 and WO-1.16 pass. WO-1.15 still needs the owner to run the manual checks above and tick it.

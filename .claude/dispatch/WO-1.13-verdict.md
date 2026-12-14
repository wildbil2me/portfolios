**FAIL**

WO-1.13 fails on Acceptance line 4. Once a class has a student, its own "Import a class list…" button no longer imports into that class. It falls back to the old import that reads the classes from the file. So a class the teacher made and filled does not get WO-1.11's proposal from its own Roster screen. Instead the import makes new classes and duplicate students. The Node tests and the implementer's browser run both missed it, because they took a path the app never offers or used a file that happens to name the class.

## ❌ The failure

**Line 4: "a later import into that class names the hand-added student in WO-1.11's proposal before saving."**
- The import fixed to the class is only offered in the empty state (`data-roster-import-class`, at app/index.html:145, 169, 195, 238).
- For a class with students, the Roster screen's import is `#rosterImportBtn`, which has `data-roster-import` (app/index.html:223). That calls `openImport(store, importer)` with no class id (app/shell/shell.js:320-321), so `planImport(doc, file, mapping, '')` reads the classes from the file.
- The work order says the opposite: "Import into this class. The class is fixed to the one she is in…" and "A class that has students and no print may take either again… An import into it is WO-1.11's re-import." The result file (§ 3, "Where the fixed import lives") says this was a deliberate choice, made so that earlier TESTING.md desk steps still behave the same. It still overrides the work order.
- **I reproduced it** with a script in my scratchpad (`C:/Users/wtoomey/AppData/Local/Temp/claude/s/594669134770/scratchpad/ui-path.mjs`), on the real store and the sample year:
  - The + made `Block C`.
  - The fixed import of `roster-demo-three-periods.csv` gave it 26 students.
  - Adding `HAND01` by hand worked.
  - The same file, planned the way the Roster button plans it, proposed `Period 3 / Period 4 / Period 5`, all `existing: false`. Block C was not in the plan, and `mentions HAND01 anywhere: false`.
  - The file has no ids, so confirming would make 26 new codes: duplicate students in three new classes, and no proposal naming Hana.
- **Fixture assumption (named):** the bug cannot show if the file's class column already names the class the teacher made.
  - The implementer's Chrome run used `English 9 Honors` with `roster-demo-honors-with-ids.csv`, whose Class column says `English 9 Honors`.
  - The Node test (tools/tests/roster-hand.test.mjs:415-443) creates `Sample Block R` to match `roster-reimport-before.csv`. It also calls `planImport(..., fixedTo(classId))`, the fixed path, which the UI never offers for a class with students.
- **Fix:** for a class with students, the Roster screen's "Import a class list…" should open the import fixed to that class (`data-roster-import-class`, or `openImport(store, opener, current().classId)`). Then add a test that takes the button's path with a file whose class column names something else.
- **Also on this line:** TESTING.md's new `### WO-1.13` section ticks line 4 `[x]`. That tick is untrue, so it is ❌ too.

## Acceptance list

1. **The + and the name check: ✅ verified.**
   - `planNewClass` and `createClass` (app/shell/roster-hand.js:73-110) call only `classesNamed()` (app/shell/class-name.js:42). The rule is not copied.
   - The class is written as `roster: []` in one `store.update`.
   - Tests passed: "a name already in the year, in any letter case, is refused by name, and nothing is saved" and "an archived class keeps its name".
2. **A CSV into an empty class: ✅ verified.**
   - In app/shell/roster-csv.js:347-351, the class column is mapped to `skip`, its header is reported in `classColumnIgnored`, and the class is found by id (`fixed ? [fixed] : classesNamed(...)`, line 436).
   - In app/shell/roster.js the menus leave out Class when the import is fixed.
   - Tests passed: "a CSV with a class column, imported into an empty class, lands every row in that class" and "…finds it by id, never by name".
   - My script showed it too: 26 rows into Block C, with the Period column ignored.
3. **Add a student: ✅ verified.**
   - roster-hand.js:173-274. A blank id draws one code on save, with `idFrom: 'random'`. A typed id is checked by `checkStudentId`, then `findCollisions` against every student and roster id in the year, and is refused by name, with no save and no draw.
   - Tests passed for blank, spaces-only, exact-as-typed, bad id, clashing id, and same name.
4. **Import and add, mixed: ❌ failed.** See above.
5. **The first print: ✅ verified** (statically and by Node).
   - `classPrinted` (roster-hand.js:116-124) uses WO-1.10's `idsOnPaper`.
   - `paintClassFill` hides every `[data-roster-add]` and `#rosterAddBtn` and fills in `#rosterPrintedNote` (app/shell/class-fill.js:179, 187, 192-197).
   - The test's print job names another class, so the "student is in prints" half is the one actually tested. The fixture does not hide that.
   - I did not see it in a browser (see below).
6. **Deleting an empty class: ✅ verified.**
   - `deleteClass` (roster-hand.js:285-303) refuses a class with students or prints, and is offered only when `canDelete` is true (class-fill.js:188).
   - The confirmation names the class (class-fill.js:301-319).
   - Test passed: "an empty class can be deleted, in one save; a class with a student cannot".
   - Assignments carry no `classId` (docs/data-model.md:186-191), so deleting leaves nothing pointing at the class.
7. **Node tests, and the full suite: ✅ verified.** `node tools/test.mjs` printed `ok` for all 19 test files, including `tools/tests/roster-hand.test.mjs` (31 ok), and ended `all passed`. The fixed-import test passes, but it does not cover the failure in line 4.

## Boundaries

- **Out of scope:** "Import the file's classes instead" (`#rosterUnfixBtn`, `importAllClasses` in roster.js) is extra. No acceptance line covers it. It is small and reasonable, but it is new code nobody specified, so it needs the owner's yes or no.
- **Renaming:** not added. Adding after the first print: not added.
- **Why it exists:** "make the class, then fill it… by import, by hand, or both". The failure above breaks the "both" half for any file that does not name the class.
- **Ticks:** TESTING.md ticks all seven lines. Line 4's tick is untrue. The 👤 iPad step 6 is correctly left open. The phase file's only change is the orchestrator's 🔍 AWAITING VERDICT status line.
- **Nothing committed:** `git log -1` is `9283683 WO-1.12…`, the brief's starting commit.

## Mechanical pass

- `node tools/test.mjs`: every check `ok`, then `all passed`, exit 0.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`: `0 violations · 1 warning` (the existing `mockups/interface.html:96 [SHAPE-01]`), `PASS — 0 violations across 1 app`, exit 0.
- `git status --short`: M on TESTING.md, app/index.html, app/shell/{class-name,roster-csv,roster,shell}.js, app/shell/shell.css, app/sw.js, and the phase file. New files: the brief and result, app/shell/class-fill.js, app/shell/roster-hand.js, tools/tests/roster-hand.test.mjs.
- **Sweep, by grep over the diff and the new files:**
  - No new manifest, `prefers-color-scheme`, `data-theme`, `var(--`, `localStorage`, `fetch(`, `location`, `href` or `window.open`.
  - The new files import only from `app/shell/` and `app/core/logic/ids.js`, which is allowed.
  - Fixtures are the existing fictional ones in `data/samples/`.
  - `app/sw.js` is bumped to v11, with both new files on SHELL.
  - The automated check refused my first combined sweep command, which included a `git status --ignored | grep -i env` check. I re-ran the sweep without it. The `.env` question rests on the normal `git status`: no `.env` is modified or untracked there.

## Browser: not done

The Playwright browser was locked by another session ("Browser is already in use"), and port 5178 was already taken by a server I did not start, so my `serve.mjs` exited with EADDRINUSE. I left that server running. I could not click through the screens or read the console, so the implementer's Chrome claims for lines 1, 2, 3, 5 and 6, the 44px sizes and the 375px note are unchecked by me. The ✅ marks above rest on the code and the Node tests only.

## Files inspected

- c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md
- c:\dev\portfolios\.claude\dispatch\WO-1.13-brief.md and c:\dev\portfolios\.claude\dispatch\WO-1.13-result.md
- c:\dev\portfolios\app\shell\roster-hand.js and c:\dev\portfolios\app\shell\class-fill.js
- c:\dev\portfolios\app\shell\class-name.js, c:\dev\portfolios\app\shell\roster-csv.js (diff) and c:\dev\portfolios\app\shell\roster.js (diff)
- c:\dev\portfolios\app\shell\shell.js (import wiring), c:\dev\portfolios\app\index.html:139-239 and c:\dev\portfolios\app\sw.js (diff)
- c:\dev\portfolios\tools\tests\roster-hand.test.mjs, c:\dev\portfolios\docs\data-model.md and the TESTING.md diff

## What comes next

WO-1.13 is row 14, the last row of Phase 1's running order, so there is no next row in Phase 1. Closing Phase 1, and opening Phase 2 (Google sign-in and portfolio folders, plans/ROADMAP.md:273), is **blocked** until this failure is fixed and verified again, or until the owner defers WO-1.13 at the Dec 23 review, as the running order allows.

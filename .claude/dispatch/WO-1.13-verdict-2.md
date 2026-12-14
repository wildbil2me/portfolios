**PASS WITH MANUAL CHECKS**

WO-1.13 (correction 2) passes every Acceptance line, and the mechanical pass is clean. The previous FAIL on line 4 is fixed, and I confirmed the fix with a real click in a browser. One 🙋 item remains: the 👤 iPad step. It is TESTING.md WO-1.13 step 7, which is left unticked as it should be.

## Owner's checklist (one sitting)
- [ ] **iPad, installed from the home screen at portfolios.hwgteach.com, after the push** (TESTING.md WO-1.13 step 7):
  - "Add a class" and then the + are easy to hit.
  - The new-class and add-student dialogs open with the keyboard up, and the page does not zoom.
  - Make a class, add two students by hand, and relaunch from the icon: both are still there.
- [ ] **Laptop, optional:** the reworded WO-1.9, 1.11, 1.12 and 1.14 desk steps (they now say "All classes"). Nobody has walked them by hand yet (result-2 § 6). I ran the All classes route myself (below), but not each step.

## Acceptance list
1. **✅ The + and the name check.**
   - `planNewClass` and `createClass` (app/shell/roster-hand.js:73-110) call only `classesNamed()`; there is no second copy of the rule.
   - Browser: `sample BLOCK p` was refused, naming "Sample Block P", with "Nothing has been saved." and no new tab. `Verifier Block V` made the tab and opened its Roster screen with the empty state and both buttons.
2. **✅ A CSV into an empty class.**
   - Browser: from the empty-state button I imported `roster-two-periods-with-ids.csv` (its Period column names Period 1 and Period 2).
   - The title read "…into Verifier Block V", Period read "Not imported", and Class was not offered in any column's menu.
   - After "Import 4 students", the 4 rows were in Block V and no Period tab appeared.
   - Code: app/shell/roster-csv.js:347-351 and :436.
3. **✅ Add a student.**
   - Browser: id `MB2026` was refused ("already belongs to Brennan, Mason"). `bad id!` was refused, naming the space. Neither saved a row (still 4).
   - `HAND01` was saved as "Typed by hand". A second *Hana Byhand* with the id left blank got the random code `PDKNSK`. That makes two students with the same name, so the Trap holds.
   - The Node tests for these print `ok`.
4. **✅ Import and add, mixed (the line that failed before).**
   - `#rosterImportBtn` now carries `data-roster-import-class` (app/index.html:83 of the diff hunk, Roster `.row-actions`).
   - shell.js sends every import through `openImport(store, importer, importClassFor(importer, current()))` (app/shell/import-route.js:29).
   - Browser, with a real click on `#rosterImportBtn` and the same Period-naming ids file: the title read "…into Verifier Block V". The proposal named both `Byhand, Hana · HAND01` and `Byhand, Hana · PDKNSK` before any save. The button read "Update Verifier Block V". No Period class appeared.
   - A no-id file through the same button stayed in the class and was refused under WO-1.11, with the button disabled.
   - New Node tests reach the plan through index.html's markup, `resolve()`, `importClassFor()` and `planTarget()` (tools/tests/roster-hand.test.mjs:512-611). The implementer reports that the mutations fail them.
5. **✅ The first print.**
   - Browser: the existing Sample Block P has a student "On paper". Its Roster screen showed no *Add a student…* and showed the 📋 note saying why. Block V, never printed for, offered it.
   - Code: class-fill.js:192-202 and roster-hand.js:116-124.
6. **✅ Deleting an empty class.**
   - Browser: a new empty class offered *Delete class…*. The confirmation named it, with Cancel focused and the button "Delete Verifier Empty E". Deleting it removed the tab and announced it.
   - Block V, which has students, had no Delete button.
7. **✅ Node tests.**
   - `node tools/test.mjs` printed `ok` for the seam check, for the manifest check and for all 19 test files, then `all passed`, exit 0.
   - `roster-hand.test.mjs` printed 37 `ok`.

The console showed only the existing `apple-mobile-web-app-capable` deprecation warning (twice), and no errors.

## Mechanical pass
- `node tools/test.mjs`: everything `ok`, then `all passed`, EXIT 0.
- `conformance.mjs … --skip design/`: `0 violations · 1 warning` (the existing `mockups/interface.html:96 [SHAPE-01]`), then `PASS — 0 violations across 1 app`, EXIT 0.
- `git status --short`:
  - M: TESTING.md, app/index.html, app/shell/{class-name,roster-csv,roster,shell}.js, shell.css, app/sw.js, and the phase file.
  - ??: the five dispatch files, app/shell/{class-fill,import-route,roster-hand}.js and tools/tests/roster-hand.test.mjs.
- `git log -1`: `9283683 WO-1.12…`, the brief's starting commit, so nothing was committed.
- Sweep over the diff and the new files, by grep:
  - No `prefers-color-scheme`, `data-theme`, `var(--`, `localStorage`, `fetch(`, `location.`, `window.open`, `href=`, hash or query.
  - No package.json, lockfile, deno.json or node_modules.
  - No import in app/core reaches outside it.
  - No `.env` appears in git status.
- The phase file's diff is the orchestrator's status line only. TESTING.md has no tick changes outside the WO-1.13 section, and no 👤 line is ticked.

## Fixture assumption
- **Line 4:** the bug cannot show if the file's class column already names the class the teacher made. The new test and my run both used a file naming *Period 1/2* inside a class called something else, so this fixture rules that out.
- **Line 5:** a check that only looked at `prints[].classId` would pass a fixture where the job names the class. The test, and Sample Block P in the browser, use a student on paper instead.

## Observations (not failures, for the owner)
- **Extra code:** `classPrinted` also counts a print job whose `classId` names the class (roster-hand.js:121). The work order only says "a student of the class in prints". It is stricter, documented and harmless, and the first verifier let it through.
- **Shell cache:** it stays `portfolios-shell-v11` for correction 2. The implementer's reasoning is that v11 was never pushed. But my Playwright profile's v11 cache was serving stale code until I unregistered the worker and cleared it. That only affects dev browsers; the deploy goes from v10 to v11 once.
- **Unreachable sentence:** the fixed summary's "the file's 'Period' column is not imported…" sentence cannot show from the UI. roster.js sets the class column to skip before planning, so `classColumnIgnored` is empty there. The column check still shows Not imported, so the acceptance line holds.
- **Fictional data left behind:** I used the dev server already running on 5178. It was not mine, so I left it running. I checked first that it serves this working tree (import-route.js and index.html are byte-identical). My run left a fictional class, "Verifier Block V" (6 fictional students), in that Playwright profile's 2025-2026 year.

## Files inspected
- c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md
- c:\dev\portfolios\.claude\dispatch\WO-1.13-brief-2.md, WO-1.13-result-2.md, WO-1.13-verdict.md
- c:\dev\portfolios\app\shell\import-route.js, roster-hand.js, class-fill.js, and the diffs of shell.js, roster.js, roster-csv.js, class-name.js, shell.css, app\index.html and app\sw.js
- c:\dev\portfolios\tools\tests\roster-hand.test.mjs
- c:\dev\portfolios\TESTING.md (§ WO-1.13 and the tick diff)

## What comes next
WO-1.13 is row 14, the last row of Phase 1's running order. Once the owner accepts it, every Phase 1 row is done. The next work is **Phase 2, Google sign-in and portfolio folders** (c:\dev\portfolios\plans\ROADMAP.md:273). Its work orders are not written yet: there is no phase-2 file in plans/work-orders/. Its dependency, Phase 1, will be met when this is ticked and committed on the owner's say-so.

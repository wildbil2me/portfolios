**PASS WITH MANUAL CHECKS**

There is nothing marked ❌. The mechanical pass is clean. The correction from brief 2 holds when checked in tests, in code and in the browser. One line remains, and it is the owner's 🙋 👤 check on the live site.

**Manual check for the owner, in one sitting.** Use the laptop and Chrome on https://portfolios.hwgteach.com, signed in, with one class's real folders:
- [ ] Note the class's `rev`. Tap **Set up folders…**, Shift-click the class's range of folders, then press Select.
- [ ] Read every proposal against its folder name by eye. Any row with an "Another's folder" badge should start unticked.
- [ ] Settle every entry marked unsure or unmatched by hand, then Save.
- [ ] Check that the Roster shows no "No folder yet" and that `rev` went up by exactly one.
- [ ] Write only the counts (never names) in TESTING.md § WO-2.4, then tick line 7.
- Reload any tab that was already open before you check. In my session, a tab that was open before the v28 worker took over kept running the v27 modules until I reloaded it.

## Acceptance

1. **✅ `matchFolders()` proposes only one-to-one matches.** `node tools/tests/folder-match.test.mjs` printed 30 ok lines and "all passed". They cover the ambiguous cases (same name, several folders, several students, a knot), the same name in two classes, O'Brien and Smith-Jones, no partial or nearest match, and 30 against 30. `folder-match.js` was last changed at 16:12, before the first verdict, so this correction did not touch the core.
2. **✅ `folder-match.js` imports nothing, and the seam check passes.** No import line in the file. `node tools/test.mjs` printed `ok check-core.mjs: 9 file(s) under app/core/`. The header cites core-contract.md § 4 at lines 8–11. `docs/core-contract.md` § 1 has the new row.
3. **✅ After a pick, the dialog shows every folder, and the counts add up.** At localhost:5178 I seeded a fictional year and called `showFolderSetup()` with 5 folders. The tiles read Matched 3, Unsure 0, No student 2, which makes 5, and all 5 folders were listed. Google's own Picker handing folders over is proven by WO-2.3, and line 7 covers it again.
4. **✅ A student with a different folder is shown as old → new and unticked; saving leaves the old folder.** The row read "Old Liam → O'Brien, Liam – Portfolio" with the Changes badge and no `pressed` state. After a real Save click, Liam still had `fOld` / "Old Liam".
   - The correction also works. Joy's proposed folder belonged to Theo, who is in another class. Her row read "· already the folder of Lind, Theo" with the "Another's folder" badge, started unticked, and was named in a caution callout.
   - Clicking her toggle disabled Save and showed the `folder_held` danger callout naming both students. Clicking it again cleared the refusal.
5. **✅ An unmatched student can be given an unmatched folder by hand, and it saves.**
   - Sam's menu showed "Spare – Portfolio — already the folder of Haddad, Omar". Omar is a dropped student, outside the matching pool.
   - Choosing that folder disabled Save and named both students.
   - Choosing "Nobody – Portfolio" instead enabled "Save 2 folders", and the save wrote `fX` / "Nobody – Portfolio" on Sam.
6. **✅ Save writes exactly the ticked rows in one save; Cancel writes nothing.**
   - Save took `rev` from 6 to 7. It wrote exactly Kai (the repeat) and Sam (the hand choice). Joy, Liam, Theo and Omar were unchanged, and `first`/`last` were untouched.
   - Cancel on a second dialog left `rev` at 7.
   - `folder-setup.test.mjs` printed 25 ok lines. They include the six new `held:` cases (no `put`, `rev` unchanged on a refusal; one `put`, `rev` + 1 when the holder is moved off in the same save).
   - The save path is `roster-folders.js:280-314`: it plans again, re-runs `checkChoices()`, and returns before `store.update()` on any refusal.
7. **🙋 The owner's live-site check with real folders.** From here I established that the dialog, the ticks, the held-folder refusal, choosing by hand and the single save all work on fictional data at localhost. What remains needs the owner: the real Picker on the live site, real names checked by eye, and the Roster ending with no "No folder yet". It is a 👤 line, and it is correctly unticked in both the phase file and TESTING.md.
8. **✅ `node tools/test.mjs` passes, and conformance shows no new violation.** The output is below.

## Mechanical pass

- `node tools/test.mjs` printed 39 ok lines, including `folder-match.test.mjs`, `folder-setup.test.mjs` and `picker.test.mjs`, then "all passed", with exit 0.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed "0 violations · 1 warning", then PASS, with exit 0. The warning is the old `mockups/interface.html:96 [SHAPE-01]`.
- `git status --short`:
  - Modified: the same 11 files as the first pass.
  - New: `folder-match.js`, `roster-folders.js`, the two tests, and five dispatch files.
  - `git log -1` is still `b12388d`, the brief's starting commit, so nothing was committed or pushed.
- **Phase file:** the only change is the Status line ("🔍 AWAITING VERDICT"), and no box is ticked.
- **TESTING.md:** lines 1, 2, 4, 5, 6 and 8 are ticked. Line 3 and the 🙋 line 7 are open. I checked the ticked lines myself and they are true.
- **Standing sweep, all clean:**
  - no manifest, lockfile, `node_modules` or `.env`;
  - no `prefers-color-scheme`, `data-theme` or `var(--`;
  - no new `localStorage`;
  - no `fetch`, `location`, `href` or `new URL` in the new code;
  - no core import from outside;
  - fixtures use fictional names only.
- **The cache:** `CACHE = 'portfolios-shell-v28'` at `app/sw.js:78`, which the server also serves. Both new files are on the `SHELL` list.
- **Browser console:** 0 errors. Its one warning is the old `apple-mobile-web-app-capable` deprecation.

## Fixture assumption

A bug in the held-folder check would stay hidden in two cases:
- **Every holder is in the matching pool.** The core's `heldBy` would then catch them anyway. My fixture broke this with a dropped holder (Omar), and the tests add one in an archived class (Nia) and one in a class the pick never touched. Each was refused by name.
- **The holder is never written in the same save.** Then the "moved off it in this save" exemption is never exercised. The tests cover it (Theo moved off and Kai moved off, each saving with one `put`).

## Notes (not failures)

- **The refusal can suggest a step the dialog cannot take.** When the holder is in a class the dialog does not list (Theo, Period 7), the message says "give them another folder in this same save". That is impossible from this dialog, because only listed students get a menu. Nothing wrong gets saved, but the advice cannot be followed there.
- **Earlier notes left alone, as the brief asked:** the primary-button hover colour, the sideways scroll at 420 px, other classes counted rather than listed, and toggles used in place of checkboxes.
- **Test data:** my browser run wrote fictional data to the localhost profile, then emptied it again (classes 0, students 0, `rev` now 8). I used the owner's server, which was already running, as the brief asked, and did not stop it.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-2-signin-folders.md`
- `c:\dev\portfolios\plans\work-orders\run-order.md`
- `c:\dev\portfolios\.claude\dispatch\WO-2.4-brief-2.md`
- `c:\dev\portfolios\.claude\dispatch\WO-2.4-result-2.md`
- `c:\dev\portfolios\.claude\dispatch\WO-2.4-verdict.md`
- `c:\dev\portfolios\app\shell\roster-folders.js`
- `c:\dev\portfolios\app\shell\roster.js` (lines 1342–1758)
- `c:\dev\portfolios\app\core\logic\folder-match.js`
- `c:\dev\portfolios\app\sw.js`
- `c:\dev\portfolios\docs\core-contract.md` (diff)
- `c:\dev\portfolios\TESTING.md` (diff)
- `c:\dev\portfolios\tools\tests\folder-setup.test.mjs`
- `c:\dev\portfolios\tools\tests\folder-match.test.mjs`

## What comes next

The next row in the run order is row 11, **WO-4.3 The boundary rule** (S, 🚩). Its only dependency, WO-3.1, has been ✅ DONE since 2026-12-15, so it is not blocked. WO-2.6 also depends on WO-2.4, but it is row 16 and needs WO-2.5 (row 15) as well. I have not dispatched anything.

# WO-2.4 — result 2 (correction): a folder another student already holds

Built on the uncommitted first pass. Nothing committed or pushed. The phase file is not touched, and its Status is unchanged. Line 7 (🙋 👤) is not ticked or filled.

## The correction, points 1–7 of the brief

1. **A proposal whose folder another student holds starts unticked, under a caution naming that student.**
   - `planFolderSetup()` (`app/shell/roster-folders.js`) now builds `plan.holders`, a Map from each picked folder id to **every** student in the year document's `students` whose `folderId` it is. That includes the dropped and students in archived or untouched classes, not only the matching pool.
   - Each proposal row gains `holders`: the other students holding its folder, never the row's own student.
   - `defaultTicks()` skips any row with `holders.length`, whatever its `kind`.
   - In `roster.js`:
     - the row reads "· already the folder of <name>" from `holders`, where before it read the core's `heldBy`;
     - the row carries the ⚠ "Another’s folder" warn badge;
     - a `pf-callout pf-callout-caution` callout names each one: "“<folder>”, matched to <student>, is the folder of <holder>". It uses the same form as the `changes` callout.
   - Test: "held: a proposal whose folder a DROPPED student holds starts unticked…" asserts:
     - the core's `heldBy` is empty and `holders` is `['OMAR11']`;
     - `defaultTicks()` does not have it;
     - the toggle is `aria-pressed="false"`;
     - the row text and the caution name "Haddad, Omar".
2. **Saving is refused, by name, if any folder would end up held by two students.**
   - `checkChoices()` has a new refusal, `folder_held`, which runs after `folder_twice`. For each write, it takes the folder's holders in the store, minus the writer, minus anyone else written in this save, since being written means they are moved to another folder. If any holder remains, it refuses.
   - The message reads: "“F” is already the folder of A, so it cannot be given to B as well. A folder belongs to one student: leave it with A, or give them another folder in this same save. Nothing has been saved."
   - The refusal returns `studentIds` [holders…, writer].
   - `saveFolderSetup()` already re-plans against the current document and calls `checkChoices()` on that new plan. It therefore re-checks at the press, and every refusal returns before `store.update()`.
   - On screen, `refreshFolderSave()` disables Save and shows the message in the error callout, the same path `folder_twice` uses. `toggleFolderTick()` now also announces the refusal to the live region, as `chooseFolderByHand()` already did.
   - `planKey()` now includes each picked folder's holder ids. If a holder changes under the dialog, the save reports `changed` instead of saving against a caution that is no longer true.
3. **The hand menus mark a held folder.**
   - The option reads "<folder> — already the folder of <name>". The student's own folder on their own menu is not marked.
   - Choosing a marked folder triggers `folder_held`, unless the same save moves the holder off it.
4. **The core matcher is not changed.** `app/core/logic/folder-match.js` is untouched. The check reads the document in the shell.
5. **Tests.** `tools/tests/folder-setup.test.mjs` has 6 new cases, so 25 `ok` where there were 19:
   - **dropped holder:** starts unticked, plus the toggle and caution checks above;
   - **ticking it alone:**
     - Save is disabled and the callout names both students;
     - `commitFolderSetup()` and a direct `saveFolderSetup()` each run inside `assertUnchanged`: no `put`, record identical, `rev` unchanged;
     - the code is `folder_held` and `studentIds` is `['OMAR11','KAI007']`;
   - **holder in another class:** Theo (Period 7) holds Kai's folder and the pick has Theo's own folder. Ticking Kai alone is refused. Ticking both saves with one `put`, `rev` + 1, and one student per folder;
   - **hand choice:**
     - Sam's menu shows "Okafor S – Portfolio — already the folder of Tanaka, Kai", and Kai's own menu does not mark it;
     - choosing it disables Save, names both, and writes nothing;
     - giving Kai another folder by hand in the same save clears the refusal and saves (one `put`, `rev` + 1);
   - **holder in an archived class (Nia, not in the pool):** the core's `heldBy` is 0; the hand choice is refused (`folder_held`) and nothing is written;
   - **repeating one's own folder** is not a clash.
6. **Cache.** `app/sw.js` `CACHE` = `portfolios-shell-v28`. The dev server at :5178 serves it, and its `roster.js` has the new code (checked with curl).
7. **TESTING.md § WO-2.4.**
   - "Correction 2" evidence is appended to line 4 (old→new / unticked), line 5 (by hand) and line 6 (one save / refusals).
   - Line 8's counts now read `folder-setup.test.mjs` 25 `ok` and the cache `v28`.
   - At-the-desk step 4 mentions the marking and the refusal.
   - Line 7 is untouched. Line 3 stays unticked as before.

## Acceptance lines whose evidence moved

- **Line 4 (change shown old → new, unticked)** stays ticked. It now also covers held proposals starting unticked. Evidence: the `folder-setup.test.mjs` "held: …" cases.
- **Line 5 (hand choice saves)** stays ticked. It now also covers a held folder being marked and refused, and saving when the holder is moved.
- **Line 6 (exactly the ticked rows, one save; Cancel writes nothing)** stays ticked. The new refusals write nothing, shown by `assertUnchanged`: record, `put` count and `rev`.
- **Line 8 is met.**
  - `node tools/test.mjs` exited 0 with 39 `ok` lines and "all passed".
  - `node tools/tests/folder-setup.test.mjs` printed 25 `ok` and "all passed".
  - `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed "0 violations · 1 warning" (the old `mockups/interface.html:96 [SHAPE-01]`), PASS, exit 0.
- **Not done:** no browser check in this pass. I have no browser tool here. The drawn dialog is checked only through the test's stand-in DOM, and TESTING.md says so.

## Files changed in this pass

- `c:\dev\portfolios\app\shell\roster-folders.js`: `holders` in the plan and on rows, `defaultTicks()`, `planKey()`, the `folder_held` refusal in `checkChoices()`, `andList()`, and the header and doc comments.
- `c:\dev\portfolios\app\shell\roster.js`: `holderWords()`, the held badge and row text, the held caution callout, the unmatched-folder row from `plan.holders`, the marked menu options, and the live-region announce on a refused toggle.
- `c:\dev\portfolios\app\sw.js`: v27 → v28.
- `c:\dev\portfolios\tools\tests\folder-setup.test.mjs`: `aYear(change)`, 6 cases, and the header bullet.
- `c:\dev\portfolios\TESTING.md`: § WO-2.4 evidence.

## Decisions the brief did not settle

- **Badge.** A held row shows ⚠ "Another’s folder" (`badge-warn`) instead of New / Same folder / Changes, because it is the stronger caution. If a held row is also a change, the text still reads old → new, and the changes callout still counts it.
- **One callout for all held rows**, listing each "folder, matched to X, is the folder of Y". It follows the single changes callout rather than adding a callout per row.
- **`planKey()` includes the holders.** This makes the existing "changed" refusal fire if a holder's folder moves while the dialog is open, so the caution on screen is never stale.
- **Unmatched-folder rows** ("Folders with no student") now name holders from the store, not the core's `heldBy`. This is a one-line change so the dialog uses one definition of "held".
- **The refusal reports the first clash only**, as `folder_twice` does.

## Out of scope, declined

- The verifier's other notes: students counted but not listed, re-run students in the hand list, toggles.
- The primary-button hover bug and the sideways scroll at 420 px.
- I did not change `folder-match.js`: the shell check is enough, so the core `heldBy` stays as documented.
- No new conventions.

## Draft CHANGELOG.md addition (for the WO-2.4 entry)

> - A folder another student already holds is never ticked for you: the proposal starts unticked under a caution naming that student, the menus mark it, and Save is refused by name if a folder would end up held by two students — unless the same save gives the holder a different folder. Shell cache `portfolios-shell-v28`.

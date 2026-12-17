# Result: WO-2.7, Who has no folder yet

Implementer, 2026-12-17. Nothing committed or pushed. I did not touch ROADMAP.md, the phase file's Status, the dashboard or CHANGELOG.md. The phase file shows as modified in `git status`, but that change was already there before I started (the orchestrator's IN PROGRESS line).

## 1. Acceptance, line by line

1. **A class with three students missing a folder shows a callout naming the three, on the Roster screen and on the Print panel.** Ticked.
   - *What I built:* `#rosterGaps` sits between the tiles and the table. `#printGaps` sits above the "Not built yet" placeholder. Both are caution `.pf-callout`s, drawn by `roster.js paintFolderGaps()` from `folderGaps()`.
   - *Node test:* `tools/tests/folder-gaps.test.mjs`, case "a class with three students missing a folder". In both callouts it checks:
     - the heading reads "3 students in Block A have no folder yet";
     - the three names appear in roster order;
     - there are three "Set folder…" buttons and one "Set up folders…", each with `data-folders-setup`.
   - *Headless Chrome:* `http://localhost:5178`, SW `portfolios-shell-v32`, fictional year. Both screens of "Test Block A" listed Adeyemi, Park and Okafor. I took screenshots.

2. **A class where everyone has a folder shows no callout in either place.** Ticked.
   - *Node test:* case "a class where everyone has a folder". Both callouts are hidden and emptied.
   - *Headless Chrome:* neither callout appeared on Test Block B's Print or Roster screen.

3. **Setting a folder (by any route) removes that student from both lists without a reload.** Ticked.
   - *Node test, real store.* Each of three routes removes the student from both callouts and lowers the All classes count at the next `paintFolderGaps()`:
     - `saveFolderSetup()`, the Save in Set up folders…;
     - `importRoster()`, a re-import with a folder column;
     - a plain `store.update()`, which is how a restore and another window's save arrive.
   - *Source check:*
     - `paint()` calls `paintFolderGaps()` before `applyReadOnly()`.
     - `afterFolderSetup`, `afterImport`, `afterIdEdit` and `setClasses` all call `paint()`.
     - `onReload` and a restore go through `afterYearChange()` → `setClasses()`.
   - *Headless Chrome:*
     - **Setup:** a one-folder Picker answer handed to `showFolderSetup()`, then a real click on Save, routed through `shell.js`.
     - **Result, with no reload:** Print, Roster, the tile and All classes all went from 3 to 2.
     - **Focus:** it landed on "Set folder for Okafor, Sam", not `<body>`.
     - **Not tested:** Google's real Picker. That is the owner's desk run.

4. **All classes shows each class's count, and it matches the class's own list.** Ticked.
   - *Node test:*
     - `classGapCounts()` returns `gaps === folderGaps(doc, id).length` for each class on the tabs.
     - The panel rows match each class's own list.
     - A class tab hides the panel.
   - *Headless Chrome:* "Test Block A … ⚠ 3 with no folder" and "Test Block B … ✓ All have folders".

5. **`folderGaps()` is tested in bare Node: roster order, dropped students left out, a class with none.** Ticked. The first five cases of `folder-gaps.test.mjs` cover:
   - roster order, and a reordered roster gives a reordered list;
   - a dropped student is left out, and a student moved off one roster still counts in the other class;
   - an empty list for a class with none, an unknown class, `''` and a null doc;
   - an orphan roster id is skipped, and a duplicated id appears once;
   - the doc is left unchanged.

6. **`node tools/test.mjs` passes, and the conformance check shows no new violation.** Ticked.
   - *Tests:* the last run exited 0 and printed "all passed". Its 42 `ok` lines are the seam check, the manifest check and 40 test files. `folder-gaps.test.mjs` has 16 `ok`.
   - *Conformance:* "0 violations · 1 warning". The warning is the existing `mockups/interface.html:96 [SHAPE-01]`.

**Added, left `[ ]`:** a 👤 line for the iPad (44px taps, and whether a long list reads well). It needs a person on a real device. Nothing is ticked that needs a person.

## 2. Files changed

- `app/shell/folder-gaps.js` (new). Pure functions with no DOM:
  - `folderGaps(doc, classId)`
  - `classGapCounts(doc)`
  - the word helpers `gapHeading`, `gapName` and `gapRowWords`
- `app/shell/roster.js`:
  - New section "who has no folder yet (WO-2.7)" placed after `paintRoster`. It exports `paintFolderGaps(store, classId, known)`.
  - The "No folder yet" tile now uses `folderGaps().length`.
  - Header comment updated.
- `app/shell/shell.js`:
  - `paint()` calls `paintFolderGaps`.
  - `afterFolderSetup()` moves focus when the redraw removed the opener (A11Y-07).
  - The hook list documents the new `data-folders-setup` uses.
- `app/index.html`:
  - `#printGaps` in the Print panel.
  - `#rosterGaps` in the Roster panel.
  - A second panel, `#allGapsPanel` / `#allGapsList`, in the Assignments section.
- `app/shell/shell.css`:
  - `.panel-callout`, `.pf-callout-head` and `.pf-callout p + p`.
  - `.gap-list`, `.gap-item`, `.gap-name`, `.gap-note` and `.gap-actions`.
  - `.panel + .panel` at 20/16/12, with 1024 and 640 overrides.
  - The 640 margin for `.panel-callout`.
  - A note in the coarse block.
  - Comments updated.
- `app/sw.js`: `portfolios-shell-v32`, with `./shell/folder-gaps.js` added to SHELL and the change written up in the version history comment.
- `tools/tests/folder-gaps.test.mjs` (new).
- `TESTING.md`: `### WO-2.7 — Who has no folder yet` placed after WO-2.4, plus the at-the-desk steps.

## 3. Decisions the work order did not settle

- **What "Set folder…" does until WO-2.5.** Each name's button carries the same `data-folders-setup` hook, so it opens Set up folders…, Google's picker.
  - *Why it works:* WO-2.4's confirmation pairs a single picked folder by name. If the name doesn't match, it offers the folder by hand under "Students with no folder from this pick". So the button does fix one student today.
  - *How it stays honest:* the callout says so in plain words ("Set folder… opens the same picker for now: choose that student's folder, then confirm it. Pasting one student's folder link is coming in a later update.").
  - *Why not a "coming soon" button:* it would give the teacher no way to act from the list.
  - *Read-only:* the hook is already on WRITE_CONTROLS, so the buttons are refused in a read-only window.
  - *Later:* WO-2.5 should point these buttons at its own dialog.
- **Where All classes shows the count.** A second panel, "Who has no folder yet", on All classes' Assignments screen, which is the screen that tab opens on. It has one row per class (LIST-01/02): name, sub-line, and a count badge beside the name.
  - *Shown:* only on All classes, once a class has a student.
  - *Not the class tabs:* they are on navy, have no style-book component for a count, and would put the count on every screen.
  - *Not on File a scan:* the All classes File screen doesn't show it.
- **Orphan roster ids.** An id with no student record is left out of `folderGaps()`, because there is nobody to give a folder to. The "No folder yet" tile now counts `folderGaps()`, so it always equals the callout's count. Before, the tile counted orphans as well; in a well-formed year the two numbers are the same.
- **`folderGaps()` returns the student records** as the doc holds them, in roster order, with duplicate ids removed. `folderId: ''` counts as no folder.
- **One file, not two.** The pure list lives in `folder-gaps.js`. The drawing lives in `roster.js`, since it is the roster on screen and already owns the tiles and badges. I didn't add a third view file.
- **Focus after Save.** Redrawing the callout destroys the button that opened the dialog. `afterFolderSetup()` then moves focus to the first folder button still visible on the current screen, or else to the switcher.

## 4. Out-of-scope temptations declined; conventions set

**Declined:**
- WO-2.5's paste-a-link / pick-one dialog.
- The print-time question (Phase 3).
- A per-row "Set folder" in the Roster table.
- An "Open roster" action on All classes' rows.
- Adding the panel-level `.pf-callout` to `docs/style-book-proposals.md`. It is worth doing, but that doc wasn't in scope.
- Showing the count on the File screen or in the class tabs.

**Conventions set:**
- **`.panel-callout`:** a `.pf-callout` on a panel uses `.roster-note`'s edges (0 20px 12px, 14px below 640px).
- **`.pf-callout-head`:** the bold first line of a callout outside a dialog.
- **`.panel + .panel`:** two panels on one screen are spaced like `.main`'s gap.

## 5. Draft CHANGELOG entry

```
### Added
- Who has no folder yet (WO-2.7): a class's Roster and Print screens show a caution callout naming every
  student on its roster with no portfolio folder, each with Set folder… (for now, Google's folder picker,
  as Set up folders…) and Set up folders…; All classes shows each class's count beside its name. One list
  (shell/folder-gaps.js folderGaps()) feeds all three and the "No folder yet" tile, and a folder set by
  any route takes the student off them without a reload. Shell cache v32.
```

# WO-3.11 result: Choose the students

Implementer, 2026-12-18. Nothing committed or pushed. I did not touch Status, ROADMAP or CHANGELOG.

## 1. Acceptance

**Line 1: "All current students are ticked by default, in roster order; unticking one removes their copy."** Ticked in TESTING.md.

- **Node:** `node tools/tests/print-students.test.mjs` printed 23 `ok` and "all passed".
  - "every current student is listed, ticked, in roster order…": the roster is `ZED111, ANA222, KOF333, GHOST9 (no record), ANA222 (repeat), MIA444`. The step lists `ZED111, ANA222, KOF333, MIA444`, all ticked. Neither a dropped student (`DRP666`, on no roster) nor Block C's student is listed.
  - "unticking a student removes their copy…": unticking Ana leaves copies `[ZED111, KOF333, MIA444]`. Ticking her again restores roster order. Ticking a dropped student by id returns null.
  - The screen checks (stand-in DOM, through `print.js paintPrint()`):
    - each row shows "✓ Print" with `aria-pressed=true` and the `.selected` wash and bar;
    - after Leave them out, those rows show "Print" with `aria-pressed=false`, and their +1 is disabled.
- **Chromium (Playwright, localhost, Google stood in, the fictional `roster-two-periods-with-ids.csv` imported through the UI):**
  - Period 2 lists "Nguyen, Priya" then "Fitzgerald, Eamon", the CSV's order. Both show "✓ Print" with `pressed=true`.
  - Unticking (by Leave them out) turned each to "Print" with `pressed=false` and "Left out of this print.". The tile went from 2 to "0 Cover sheets".

**Line 2: "+1 adds a second identical copy for that student, next to the first."** Ticked.

- **Node:**
  - "+1 adds a second, identical copy straight after the first…": copies are `[ZED111, ANA222, ANA222, KOF333, MIA444]`. The two Ana entries are deep-equal and are separate objects.
  - Untick drops the +1. A +1 on an unticked student returns null.
  - "the copies go to buildClassPdf() as they are…": with the real vendored pdf-lib, the class PDF's `expected` is `[ANA222, KOF333, KOF333, MIA444]`. Its page count equals the step's `pages` (16). Stamping the two Kofi entries with `stampCopy()` gives byte-identical bytes.
- **Chromium:** I moved focus to Priya's +1 and pressed Space.
  - It showed "✓ +1" with `pressed=true`, and the row said "2 cover sheets, one after the other.".
  - The tiles read 3 Cover sheets and 12 Pages (3-page prompt plus a blank, times 3).
  - Focus stayed on that +1.
  - Live region: "Nguyen, Priya: 2 copies. 3 cover sheets in all. They have no folder yet: the question is under the list."

**Line 3: "With a student missing a folder, the question appears with its three choices, and each does what it says."** Ticked.

- **Node:**
  - "a ticked student with no folder opens the question…": `studentsForPrint()` returns `{ ok:false, reason:'folder_question', ask:[KOF333, MIA444] }`. Unticking both clears it.
  - "Print anyway…": `ok:true`, `printedAnyway [KOF333, MIA444]`, and they are not asked about again.
  - "Leave them out…": both are unticked and only Zed and Ana print. Ticking Mia again asks about her alone.
  - "Set up their folders first…": once a `folderId` is set, the question closes and the students stay ticked.
  - The screen checks:
    - two students give "Set up their folders…" as `data-folders-setup`;
    - one student gives "Set up their folder…" as `data-folder-one="KOF333"`;
    - Print anyway hides the callout, focus goes to `#printStudentsStatus`, and it says "Printing anyway for 2 students with no folder. 4 cover sheets in all."
- **Chromium:**
  - Period 2's callout reads "2 students you are printing for have no folder yet", with Print anyway, Leave them out and Set up their folders….
  - Set up their folders… built Google's folder Picker (a stand-in, which I cancelled). The question stayed and focus returned to the button.
  - Leave them out unticked both.
  - Ticking Eamon again reopened the question for him alone.
  - Print anyway closed it, kept him ticked ("No folder yet: printing anyway, filed once they have one."), and moved focus to the step's line.
  - On Period 1, "Set up their folder…" opened Mason's own folder dialog. A pasted id plus Save folder closed the question, and Mason stayed ticked.
- **Not checked:** the whole-class Picker with a real sign-in and a save. That is TESTING.md "At the desk", step 4.

**Line 4: "`node tools/test.mjs` passes."** Ticked.

- `node tools/test.mjs` exited 0 with "all passed": 51 `ok` lines (the seam check, the manifest check and 49 test files). `sw.test.mjs` passes at `portfolios-shell-v40`.
- Conformance (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`): "0 violations · 1 warning" (the old `mockups/interface.html:96 [SHAPE-01]`), PASS.
- Chromium was run at 1280 px, and at 390 px with touch.
  - At 390 px, every Print, +1 and callout button measured 44 px tall (28 px and 25 px at desktop).
  - 0 console errors.
  - The page's address stayed `http://localhost:5178/`. No new requests went anywhere except the stood-in Google.

## 2. Files changed

- `app/shell/print-students.js` (new): the step. It holds the pure rule (`rosterStudents`, `studentsStep`, `pageCount`, the words), the per-class choices in memory, `studentsForPrint()` for WO-3.12, and the paint.
- `app/shell/print.js`:
  - paints the step from `paintPrint()`;
  - new `chosenStudents()`, `togglePrintStudent()`, `togglePrintExtra()` and `answerPrintQuestion()`;
  - header updated.
- `app/shell/shell.js`: routes `data-print-student`, `data-print-extra`, `data-print-gaps-anyway` and `data-print-gaps-leave`, then `applyReadOnly`. The header's attribute list is updated.
- `app/index.html`:
  - the Students step markup after the assignment;
  - the "Next, not built yet" line is now "printing" only;
  - the prompt comment is updated.
- `app/shell/shell.css`: `.print-students-*` rules, and a coarse-block line (row lines at 13px). Toggles and buttons were already 44px there.
- `app/sw.js`: v40, `./shell/print-students.js` on SHELL.
- `tools/tests/print-students.test.mjs` (new).
- `tools/tests/print-prompt.test.mjs` and `tools/tests/print-tabs.test.mjs`: their pinned import list and "Next, not built yet" line were updated for the new step.
- `TESTING.md`: `### WO-3.11 — Choose the students`.

## 3. Decisions the work order did not settle

- **+1 is a toggle, so a student gets at most two copies.** The roadmap says "one extra copy". A counter would allow 3+, which nothing asks for.
- **"Sheets" means cover sheets (copies), not sheets of paper.** The tiles are "Cover sheets" and "Pages". The Pages tile appears once the tab is exported, and it counts the blank after each copy of an odd-page prompt. Before the export, a line says the page count comes with the PDF.
- **The step is shown for any class with a roster, with or without a Doc.** Who gets a sheet does not depend on the Doc. Only the page count waits for it.
- **"Before going on" is the hand-off value:** `chosenStudents()` returns `{ ok:false, reason:'folder_question' }` until the question is answered. The callout sits after the list, where WO-3.12's Make the PDF will go, and its opening is announced.
- **Set up their folder(s)… reuses the Roster's dialogs:**
  - one student uses `data-folder-one` (their own dialog);
  - more than one uses `data-folders-setup` (the whole-class pick).

  Both are already WRITE_CONTROLS. A saved folder closes the question at the next paint; no answer is stored.
- **Choices kept between toggles:**
  - Print anyway is remembered per student for the session.
  - Leave them out unticks the students it names; ticking one again asks about them again.
  - Unticking a student clears their +1.

## 4. Out of scope declined, conventions set

- **Declined:** I wrote no print button, no PDF build and no record (WO-3.12). I did not add stat tiles for "Students"; the status line says "n of m".
- **Pre-existing gap, not fixed:** an export that finishes calls `paintPrint()` without `applyReadOnly()`. In a read-only window, the question's Set up… button can therefore look enabled after an export, although shell.js still refuses the click. Other steps share this pattern.
- **Conventions set:**
  - a ticked student's row is `.selected` (as the Planbook and folder-plan pick lists);
  - toggle words "✓ Print"/"Print" and "✓ +1"/"+1", following roster.js's `setTick()`;
  - after a toggle, focus returns to the same toggle, found by attribute, never by a selector built from the id.

## 5. Draft CHANGELOG entry

```
### Added
- Print screen: choose the students (WO-3.11). Every student on the class's current roster is ticked, in
  roster order; untick to leave one out, +1 for a second copy next to the first. The cover sheets and,
  once the tab is a PDF, the pages are counted (with the blank after each copy of an odd-page prompt). A
  ticked student with no folder is asked about (Print anyway, Leave them out, Set up their folder(s)…),
  never blocked. Held in the page, never saved; shell cache v40.
```

## 6. For the owner

You have 2 things to run: TESTING.md § WO-3.11 "At the desk" (laptop, Chrome, steps 1–6) and "On the iPad" (Safari, steps 1, 2 and 4).

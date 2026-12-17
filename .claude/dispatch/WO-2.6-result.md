# Result — WO-2.6 Change a student's folder later

Implementer, 2026-12-17. Nothing committed or pushed. I did not touch ROADMAP, CHANGELOG, the phase file or the Status. The phase file's diff was already in the tree when I started.

## 1. Acceptance, line by line

**[x] Change folder shows old → new before saving, and saves the new id (and name, if picked).**
- **What I built**
  - The Roster row of a student who has a folder gets **Change folder…** (`data-folder-change="<id>"`, aria-label "Change folder for <name>"), next to Edit id.
  - It opens the WO-2.5 dialog `#folderOneModal` in a new `change` mode. The field and Pick one folder… are the same. **Remove folder…** is added, and the primary button reads **Review change**.
  - Review change writes nothing. It replaces the dialog's contents (MODAL-06) with `#folderOneConfirmView`, which shows:
    - two cards, "Now" and "After you confirm" (the restore confirmation's `.restore-compare` / `.restore-side`);
    - a note on work already filed;
    - Back, Cancel, and **Change folder**, which makes the one write.
  - The rules are in `app/shell/folder-one.js`:
    - `planFolderChange()` and `saveFolderChange()` make one `store.update()`.
    - They share `fieldPlan()` with `planFolderOne()`, so there is one parser (`folderFrom()`) and one "a folder belongs to one student" check.
- **Evidence from `node tools/tests/folder-change.test.mjs`** (16 ok):
  - "Change folder: Review change writes nothing and shows old → new; Change folder saves the new id in ONE update":
    - Review: 0 updates, and the year deep-equals what it was.
    - The cards read `['Now','Byrne, Liam','<old id>']` and `['After you confirm','<new id>','A folder id: …']`. Cancel is focused, and `aria-describedby` moves to the confirmation's lead.
    - Confirm: 1 update, rev +1 after the flush. The student is exactly `{…, folderId: <new> }`, so the old `folderName` is dropped. No other student changes.
    - Focus returns to the opener, and the Roster line reads "Changed … from “Byrne, Liam” to the folder id “…”".
  - "Change folder by a pick saves the new id AND its name".
- **Headless Chrome** against `localhost:5178` (a scratch profile, a fictional class "Block T"):
  - Change folder… on Liam opened "Change Testcase, Liam’s folder", with focus in the field.
  - A link plus Enter showed "Change Testcase, Liam’s folder?" with old → new, rev unchanged. The button was `class-action-btn primary` and focus was on `folderOneConfirmCancelBtn`.
  - Change folder saved it (`revUp: 1`) and the row showed the new id. Focus went back to Liam's Change folder….
  - I took a screenshot of the confirmation. It renders as intended: both cards side by side, and long ids wrap inside them.
- **Not checked:** Google's real Picker in this dialog. It needs a sign-in and the owner's key, which I never read. That is step 2 at the desk in TESTING.md.

**[x] Remove folder shows the student as "No folder yet" afterwards, and the backup nag still counts the other students' folders.**
- **What I built:** Remove folder… (in the change dialog) calls `planFolderRemove()`. Its confirmation shows old → "No folder yet" and a red `.danger` **Remove folder**. `removeFolderOne()` then **deletes** `folderId` and `folderName` in one update.
- **Evidence from `folder-change.test.mjs`:**
  - The student is exactly `{ id, idFrom, first, last }`, with `'folderId' in liam === false`.
  - After the remove:
    - the row shows the "No folder yet" badge and no Change folder…;
    - the tiles read `['3Students','1With a folder','2No folder yet']`;
    - `folderGaps()` lists the student again.
  - `describe().folders` goes 3 → 2, and `hasSomethingToLose()` and `nagDue()` are still true.
- **Chrome:**
  - Removing Maya made her row "⚠ NO FOLDER YET".
  - The callout now lists "Set folder for Testcase, Maya", and her Set folder… took focus.
  - Stats read "3 / 1 / 2", `describe().folders` was 1, and the nag was still shown.

**[x] Cancelling either writes nothing.**
- **Evidence from `folder-change.test.mjs`**, "Cancel, ✕ or Escape (closeModal) and Back …": five paths, each with 0 `store.update()` calls and the year deep-equal to before:
  - field then Cancel;
  - change confirmation then Cancel;
  - remove confirmation then Cancel;
  - Back then Cancel, from each confirmation.
- Back keeps the field's value.
- A dialog opened again has no confirmation pending, so `confirmFolderOne()` returns null.
- A folder changed elsewhere between the confirmation and the press is refused as `folder_moved`, and nothing is written.
- **Chrome:** Escape from each confirmation, and Back then Cancel, left rev unchanged. After the remove's Escape, a copy of Maya taken then still had her `folderId`.
- **A caveat on my Chrome evidence:** in the change-Escape step, my log held a live reference to Liam, so the record shown there reflects the later save. Only the rev comparison, taken at the moment, is evidence for that step. The unit test is the firm proof.

**[x] The test proves no print record and no payload carries a folder id, and nothing in `app/core/` writes `folderId`.**
- All of this is in `folder-change.test.mjs` § 6.
- **Print records:**
  - The `prints` shape in data-model.md (read between `"prints": [{` and `"filings": [{`) has no folder key, and none on a copy.
  - Any code in `app/` that pushes to or assigns `prints` / `copies` may not name a folder within its statement. None exists yet; Phase 3's will be caught.
  - The quarantine reads the folder as `student.folderId`, never off a print.
- **The payload:**
  - `buildPayload.length === 2`. For a student who has a folder it builds `PF1|LIAM02|a_k3j9x0q2mz`, with no folder in it.
  - `readPayload()` answers only `kind`, `studentId` and `assignmentId`. Handed a whole student record, it throws.
  - payload.js, qr-encode.js, ids.js and every file in `app/core/pdf/` never say "folder" in code.
- **Writes to `folderId`:**
  - A grep (`FOLDER_WRITE`) over every file in `app/core/` finds none. It covers `=`, `??=` / `||=` / `&&=`, `delete`, a bracket key, `Object.assign` / `defineProperty` / `Reflect.set`, and an object-literal key or shorthand.
  - The grep is itself tested on 11 writes and 5 reads.
  - Outside the core, the files that write `folderId` are an allowlist with a reason each. A property write or delete must be on `s` or `student`.

**[x] `node tools/test.mjs` passes.**
- I ran it after the last edit and read the output after it exited: exit 0, "all passed", with `ok tools/tests/folder-change.test.mjs` among the files.
- Conformance (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`): "0 violations · 1 warning" (the existing `mockups/interface.html:96 [SHAPE-01]`), PASS.

## 2. Files changed

- `app/shell/folder-one.js`:
  - New: `fieldPlan()` (shared), `planFolderChange()`, `saveFolderChange()`, `planFolderRemove()`, `removeFolderOne()`, `folderWords()`, and the one write `writeFolder()`.
  - The `has_folder` message now points to Change folder….
  - The saved-words cover a change and a remove.
  - The header section "ONLY A STUDENT WITH NO FOLDER (WO-2.6 IS NOT HERE)" is replaced by "SET, CHANGE, REMOVE: THREE PLANS, ONE FIELD".
- `app/shell/roster.js`:
  - The row's Change folder… button, and the actions heading's screen-reader text, now "Change the id or the folder".
  - The Set folder section gains the change mode, the two views, and the new functions `openFolderChange()`, `reviewFolderChange()`, `reviewFolderRemove()`, `backToFolderField()` and `confirmFolderOne()`.
- `app/index.html`: `#folderOneModal` split into `#folderOneEditView` and `#folderOneConfirmView`; the panel got `id="folderOnePanel"`; new Remove folder…, Back and confirm buttons.
- `app/shell/shell.js`: four routes (`data-folder-change`, `-one-remove`, `-one-back`, `-one-confirm`), a new `afterFolderChange()` focus return, and the hook list in the header comment.
- `app/shell/edit-strip.js`: `[data-folder-change]`, `[data-folder-one-remove]` and `[data-folder-one-confirm]` added to WRITE_CONTROLS.
- `app/shell/shell.css`: `.folder-compare` lets long ids break inside the cards; a comment line in the coarse block.
- `app/sw.js`: CACHE `portfolios-shell-v33` → `v34`. No new shell file.
- `tools/tests/folder-change.test.mjs`: new.
- `tools/tests/folder-one.test.mjs`: one check label and one header line, which said WO-2.6 was not here.
- `TESTING.md`: `### WO-2.6 — Change a student's folder later`, with the "At the desk" steps.

## 3. Decisions the work order did not settle

- **Remove deletes the fields, it does not empty them.** data-model.md says "absent = no folder yet", and every reader (folder-gaps, backup-file's count, the Roster) already treats an absent `folderId` as no folder.
- **Where Remove lives.** It is one button per row, **Change folder…**, and Remove folder… sits inside that dialog, beside Pick one folder…, as a hover-tinted `.delete`.
  - The alternative was two buttons per row next to Edit id. That makes a crowded row of three on every student.
  - The verifier may read "'Change folder' and 'Remove folder' on a student who has one" as needing both on the row. They are both on the student's own dialog.
- **The confirmation is a second view of the same modal** (MODAL-06), as the import dialog and Settings' restore confirmation are, not a second modal. Cancel is focused on arrival, as in the app's other confirmations.
- **Re-picking the same folder to get its name is allowed as a change.** If a student has only a pasted id, picking that same folder writes its name. The confirmation shows id → name.
  - This is how WO-2.5's "the Roster shows the id until the teacher picks it" can be done.
  - The same folder with no new name is refused (`same_folder`).
- **The confirmation carries the folder it showed** (`from`). The save is refused by name (`folder_moved`) if the student's folder changed in between, for example from another window.
- **A new folder never keeps the old folder's name.** A pasted id replacing a named folder deletes `folderName`.
- **Reuse of the restore cards.** The old → new cards use `.restore-compare` / `.restore-side*` rather than a new near-duplicate component, plus one CSS rule for long ids.
- **Focus after a save.** It goes to the same student's folder button, found by attribute: their Change folder… after a change, their Set folder… in the callout after a remove. This follows afterIdEdit's pattern.

## 4. Out-of-scope temptations declined, and conventions set

- I did not move, re-file or delete anything in Drive, and did not fetch a pasted folder's name.
- I did not add a Set folder… to the Roster row of a student with no folder. WO-2.5/2.7 put it in the callout, and I left it there.
- **Convention:** the folder-write grep in `folder-change.test.mjs` has an empty allowlist for `app/core/`. When Phase 5's filing record (`folderId` as evidence) arrives, it must be listed there by name, with that reason. The test says so.

## 5. Draft CHANGELOG.md entry

```
### Added
- A student's folder can be changed or removed later (WO-2.6). The Roster row of a student with a folder has
  Change folder…: paste a link or pick one folder, then a confirmation shows the folder now beside the folder
  after (old → new) before anything is saved; Remove folder… shows old → No folder yet, with a red Remove
  folder. Each is one save; Cancel, Back, ✕ and Escape save nothing. Filing reads the student's folder at
  filing time, so the change applies to every sheet already printed; nothing in Drive is moved.
- tools/tests/folder-change.test.mjs: proves no print record and no QR payload carries a folder, and nothing
  in app/core/ writes `folderId`.
```

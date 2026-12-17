**Verdict: PASS WITH MANUAL CHECKS.**

I found no failures. One part of line 1 is left for the owner: saving a folder's name through Google's real Picker in the Change dialog.

## Acceptance (`plans/work-orders/phase-2-signin-folders.md`, lines 414-420, read fresh; none ticked)

**1. 🙋 Change folder shows old → new before saving, and saves the new id (and name, if picked).**
- **Code:** `app/shell/roster.js`. `openFolderChange()` opens the dialog. `reviewFolderChange()` and `showConfirm()` plan only and swap in `#folderOneConfirmView`. Only `confirmFolderOne()` writes, through `saveFolderChange()` → `writeFolder()` in `app/shell/folder-one.js`, which makes one `store.update()`.
- **Browser, localhost:5178, existing fictional profile "Repro Block":**
  - Change folder… opened "Change Newcomer, Test's folder" with focus in the field.
  - A pasted link + Enter showed "Change Newcomer, Test's folder?" with Now and After-you-confirm cards (old id, new id), and Cancel focused.
  - Escape left IndexedDB at rev 14, unchanged.
  - Doing it again and pressing Change folder went to rev 15 with `folderId` = the new id. The status line read "Changed … from the folder id … to the folder id …" and focus returned to the row's Change folder….
- **Picked name:** `folder-change.test.mjs` "Change folder by a pick saves the new id AND its name" uses `showFolderOnePick` with reopen. `pickOneFolder()` itself is unchanged in the diff.
- **What remains for you:** seeing Google's real Picker give a folder's name in change mode needs your sign-in and Picker key (TESTING.md WO-2.6 "At the desk", steps 2-3).

**2. ✅ Remove folder shows the student as "No folder yet" afterwards, and the backup nag still counts the other students' folders.**
- **Browser:**
  - Remove folder… showed old → "No folder yet". The confirm button is `class-action-btn danger`, computed background rgb(192,57,43).
  - Confirming went to rev 16 and deleted both `folderId` and `folderName` from the student. The row read "⚠No folder yet", the student appeared in the callout, focus went to their Set folder…, and the backup nag still showed.
- **Test:** `folder-change.test.mjs:334-358` checks `describe().folders` goes 3 → 2 and that `hasSomethingToLose()` and `nagDue()` are still true.

**3. ✅ Cancelling either writes nothing.**
- **Browser:** Escape from the change confirmation and Cancel from the remove confirmation each left the rev unchanged (14, then 15).
- **Test:** `folder-change.test.mjs:362-396` tries five paths, each with 0 updates and the year deep-equal to before.
- **Re-opening:** a dialog opened again has no confirmation pending, so `confirmFolderOne` returns null.

**4. ✅ The test proves no print record and no payload carries a folder id, and nothing in `app/core/` writes `folderId`.**
- **Test:** `folder-change.test.mjs:423-548`.
  - The data-model `prints` shape has no folder key.
  - No print-building statement names a folder.
  - `buildPayload.length === 2`, and the payload is `PF1|LIAM02|…`.
  - The write grep over `app/core/` has an empty allowlist, and the grep is itself tested on 11 writes and 5 reads.
- **My own check:** I grepped `app/core/` for "folder". The only `folderId` uses are reads: `folder-match.js:209,220` and `quarantine.js:253`. `payload.js:60` is `buildPayload(studentId, assignmentId)`.

**5. ✅ `node tools/test.mjs` passes.** I ran it myself (below).

## Mechanical pass
- **`node tools/test.mjs`:** every file `ok`, including `ok tools/tests/folder-change.test.mjs`, then "all passed", EXIT=0. Run alone, `folder-change.test.mjs` printed 16 `ok`.
- **Conformance:** "0 violations · 1 warning" (the existing `mockups/interface.html:96 [SHAPE-01]`), then "PASS — 0 violations across 1 app".
- **`git status --short`:** shows the 10 modified files and 3 untracked ones listed in the result, and nothing else.
- **Commits:** `git log -1` is `66e2134` and `git log 66e2134..HEAD` is empty. The brief's starting commit, so nothing was committed or pushed.
- **Phase file:** its only change is Status → "🔍 AWAITING VERDICT", which is the orchestrator's. No acceptance box was ticked.
- **Standing sweep:** the added lines in `app/` contain no `prefers-color-scheme`, `data-theme`, custom property, `localStorage`, `fetch`, `location`, `href`, `window.open` or dynamic import. There is no `package.json`, `deno.json` or `node_modules`, and no `.env` was touched. `data/samples/` is unchanged. The new button's id goes only into a `data-` attribute, never an address.
- **Console:** 0 errors and 1 warning, the existing `apple-mobile-web-app-capable` deprecation.
- **Read-only window:** `[data-folder-change]`, `[data-folder-one-remove]` and `[data-folder-one-confirm]` were added to `WRITE_CONTROLS` (`app/shell/edit-strip.js:43`).

## Boundaries
- **Out of scope honoured:** nothing moves or re-files anything in Drive, and a pasted folder's name is not fetched.
- **Extras inside the deliverable:** the `folder_moved` guard, the `same_folder` refusal and picking the same folder to get its name. Each serves the old → new confirmation; none is a new feature.
- **Why it exists survives:** `folderId` stays only on the student record, and nothing on paper or in a print record holds it.
- **TESTING.md ticks:** the implementer ticked the WO-2.6 lines with evidence, which the README allows for lines it checked. None is a 👤 line.
- **Design choice the work order left open:** Remove folder… sits inside the Change dialog, not as its own button on the row. The deliverable says both are "on a student who has one", and both are. I accept that, but it is your call.

## Fixture assumption
- **The nag count:** a bug that zeroes every folder count, or counts only the removed student, would be invisible if the fixture held a single student with a folder. The fixture holds three, one of them dropped, and the test asserts 3 → 2.
- **Leftover name:** a bug that leaves the old `folderName` beside a pasted new id would be invisible if the fixture's student had no name. Liam has one, and the test asserts the exact object with no name.
- **Browser profile:** it has only one student, so the browser run cannot show the "others still counted" part of line 2. The unit test is the proof there.

## Your check (laptop, Chrome, signed in, Picker key present; reload once for the v34 shell)
- [ ] TESTING.md WO-2.6 "At the desk", step 2: on a student whose folder was pasted, Change folder… → Pick one folder… → the same test folder → Review change shows the id → the name → Change folder. The row then shows the name.
- [ ] Step 3: pick a different test folder. Review change shows old → new, both named. Cancel changes nothing; doing it again and confirming saves.

## Files I read
- `.claude/dispatch/WO-2.6-brief.md` and `.claude/dispatch/WO-2.6-result.md`
- `plans/work-orders/phase-2-signin-folders.md`, `plans/work-orders/run-order.md`, `plans/work-orders/README.md`
- The diffs of `app/shell/folder-one.js`, `app/shell/roster.js`, `app/shell/shell.js`, `app/shell/edit-strip.js`, `app/shell/shell.css`, `app/index.html`, `app/sw.js`, `tools/tests/folder-one.test.mjs` and `TESTING.md`, under `c:\dev\portfolios`
- `tools/tests/folder-change.test.mjs` in full

## Browser side effects
- My `serve.mjs` failed with EADDRINUSE because a server was already on 5178. I used that one and stopped nothing.
- I changed and then removed the fictional student "Newcomer, Test"'s folder in the browser profile, then put back the original fictional id `1VerifierFolderIdAbcdefghijkLMN` with Set folder…. The year's rev is now 17.

## What comes next
- Row 17 of `run-order.md`: **WO-3.6 Choose the prompt Doc** (S, 🚩). It depends on WO-2.3, which is ✅ DONE (2026-12-16), so its dependency is met and it is ⬜ NOT STARTED.
- Row 8, WO-2.2, is still 🔨 IN PROGRESS with only its hand-run owed, so `next` does not pick it.
- Nothing has been dispatched.

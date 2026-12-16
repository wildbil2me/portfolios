# Result — WO-2.3: The Picker: a range of folders in one selection

Implementer, 2026-12-16. Nothing committed or pushed. The Picker key in `app/shell/google-config.js` was not
changed, copied or quoted: `git diff app/shell/google-config.js` touches only the comment above it (0 lines
starting `+export`/`-export`). The key's value appears in no file but that one (`grep -rl AIza` over
`TESTING.md`, `app/`, `tools/`, `.claude/dispatch/` lists only `app/shell/google-config.js`).

## 1. Acceptance, line by line

1. **[x] With the key empty, Set up folders says the Picker is not set up, and no Google script loads.**
   The key check comes first in `pickFolders()`, before ensureToken(), so an empty slot loads neither the
   Picker's script nor Google sign-in's. The file was not edited: the empty slot goes in through
   `pickFolders({ apiKey: '' })`, the same call the button makes, with only that value replaced.
   - Node, `tools/tests/picker.test.mjs`: `''`, whitespace, `undefined` and `null` each give
     `{ ok:false, reason:'no_key' }`; ensureToken is never called; nothing is appended to `<head>`. This
     also holds through the real ensureToken() (so Google sign-in's script is not loaded either). The
     dialog's title is "The folder picker is not set up yet".
   - Headless Chrome at http://localhost:5178 (SW `portfolios-shell-v26`, a fictional class imported from
     `data/samples/roster-demo-step5-three-students.csv`): `showFolderSetup(await pickFolders({apiKey:''}), …)`
     opened the dialog with that title. The page had no script from another origin, `window.gapi` and
     `window.google` were `undefined`, and the CDP Network log recorded no requests (`[]`).
   - I did not press the actual button with the file's slot empty, because the slot is filled. The desk
     check's step 2 is how the owner repeats this.
2. **[ ] With the key filled in and signed in, the Picker opens on folders, in list view.** Not ticked:
   seeing the folders needs a real sign-in.
   - Node: the builder calls are recorded against a stand-in of Google's API: `DocsView(ViewId.FOLDERS)`,
     `setIncludeFolders(true)`, `setSelectFolderEnabled(true)`, `setMimeTypes(folder)`,
     `setMode(DocsViewMode.LIST)`, `MULTISELECT_ENABLED`, `setSelectableMimeTypes(folder)`, then the token,
     key and project number, then `setVisible(true)`.
   - Headless Chrome: I gave the page a synthetic token (`acceptTokenResponse`) and kept the real filled key.
     A real CDP mouse press on **Set up folders…** loaded `apis.google.com/js/api.js` and the two Picker
     modules. It then opened Google's frame at `docs.google.com/picker`, 1052×650, and the `.picker-dialog`
     was positioned absolutely at 1054×652. There was no CSP refusal (no `securitypolicyviolation` events,
     and no console lines about the policy). Google answered the fake token with "403. That's an error."
     inside the frame (screenshot at
     `C:\Users\wtoomey\AppData\Local\Temp\claude\s\111840500843\scratchpad\cdp\picker.png`).
3. **[ ] Shift-click range → count equals number selected, each name listed.** Not ticked: this needs real
   folders.
   - Node: a `picked` answer of 30 folders, with a Doc, a shortcut and a repeat mixed in, returns exactly
     the 30, in order, as `{id,name}`.
   - The dialog test checks that the heading counts the folders and that each name is a `.row` with a
     `title`. A name containing `<b>` is shown as text.
4. **[ ] A document in the same parent cannot be selected, or does not come back.** Not ticked: Google's
   half needs the real Picker.
   - Only the folder type is shown and selectable.
   - `foldersFrom()` keeps only `mimeType === application/vnd.google-apps.folder`. Tests show it dropping a
     Doc, a Sheet, a PDF and a shortcut. A Select made up only of documents comes back as `{ok:true, folders:[]}`,
     and the dialog then says "Nothing you chose was a folder".
5. **[x] Cancelling the Picker leaves the screen as it was, with no error.**
   - Headless Chrome, with Google's real Picker open on its 403 page: Escape closed it and Google's callback
     answered `cancel`. `#folderSetupModal` stayed hidden, `document.activeElement` was `#rosterFoldersBtn`,
     and `rev` was 2 before and after.
   - A second press reopened the Picker with still only one `api.js` script element on the page.
   - Node: `cancel` → `cancelled`, and a later answer from Google is ignored.
   - I did not press the Cancel button of a signed-in Picker. That is desk step 6.
6. **[ ] Nothing is written to the year document (rev unchanged after a pick).** Not ticked: I had no real
   pick to check `rev` after.
   - Nothing on this path can write. `picker.js` imports only `auth.js` and `google-config.js`. The roster.js
     "Set up folders" section has no `store` and no `update(`. shell.js passes only `tabName(classId)`. The
     tests read all three.
   - In Chrome, `rev` stayed 2 through two Picker openings and two cancels.
7. **[ ] 🙋 Cloud console: own key, two origins, Picker API only, daily quota cap.** This is the owner's.
   TESTING.md quotes spike setup steps 2 and 3 and adds the two extra checks.
8. **[ ] 🙋 Live site, real folders, count recorded.** This is the owner's. TESTING.md has a blank for the
   two counts and says never to write the names.
9. **[x] `node tools/test.mjs` passes, and conformance shows no new violation.**
   - `node tools/test.mjs` exited 0 with 37 `ok` lines and `all passed`. `picker.test.mjs` alone gives 27
     `ok`.
   - `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed
     "0 violations · 1 warning". The warning is `mockups/interface.html:96 [SHAPE-01]`, a file this work
     order did not touch.

**Shared drive?** I can't tell. I did not look at the owner's Drive. Desk step 8 asks the owner.

## 2. Files changed

- `app/shell/picker.js` (new): `pickFolders()`, `foldersFrom()`, `PICKER_REASONS`, `FOLDER_MIME`.
- `app/shell/roster.js`: imports `pickFolders`. New section at the end: `setUpFolders()`,
  `folderSetupWords()`, `showFolderSetup()`.
- `app/shell/shell.js`: the `data-folders-setup` hook (in the header list and the click route).
- `app/shell/class-fill.js`: shows `#rosterFoldersBtn` when `#rosterImportBtn` shows.
- `app/index.html`: the **Set up folders…** button in the Roster `.row-actions`, and `#folderSetupModal`.
- `app/shell/google-config.js`: only the comment above the key was reworded ("filled in by the owner"; its
  reader is picker.js).
- `app/sw.js`: `./shell/picker.js` added to SHELL, and CACHE bumped v25 → v26 with a note.
- `tools/tests/addresses.test.mjs`: a SINKS entry for `el.src = LOADER_SRC;`.
- `tools/tests/picker.test.mjs` (new).
- `TESTING.md`: `### WO-2.3` after WO-2.2.

## 3. Decisions the work order did not settle

- **Return shape.** `{ ok:true, folders:[{id,name}] }` or `{ ok:false, reason }`. A `not_signed_in` also
  carries `signIn: <ensureToken reason>`, so the dialog can tell a blocked window ("tap again") from other
  failures.
- **Mapping ensureToken's reasons.** `network` → `network`. `signed_out`, `popup_closed` and `popup_blocked`
  → `not_signed_in`. A teacher closing Google's sign-in window is treated as not signed in, not
  `cancelled`.
- **A Select whose items were all filtered out** returns ok with no folders, not `cancelled`, so the
  teacher is told nothing chosen was a folder instead of hearing nothing.
- **Order.** Key first, then token, then the script, then the Picker. That way an empty key loads nothing,
  and a teacher who can't sign in never fetches the Picker. Offline (`navigator.onLine === false`) returns
  `network` before the loader is fetched, following auth.js's reasoning about the HTTP cache.
- **Where the UI went.** The glue is in `roster.js`, as the brief said, rather than a new file. It takes the
  class name, not the store.
- **Failure messages.** The same dialog explains `no_key`, `not_signed_in` and `network`. No separate
  announcement is made, because the dialog's `aria-labelledby` and `aria-describedby` are read when it
  opens, and auth.js already announces a failed sign-in.
- **Cancel** opens nothing and returns focus to the button (A11Y-07), because Google's frame can't hand
  focus back itself.
- **Read-only window.** Set up folders is not on `WRITE_CONTROLS` and its dialog is not in
  `WRITING_DIALOGS`, because it writes nothing yet. WO-2.4 should add both when it starts saving.
- **Concurrency.** A second tap while the Picker is out does nothing (`folderPicking` flag). The button is
  not disabled, so focus isn't dropped.
- **Extra safety on Google's side.** `setSelectableMimeTypes(folder)` on the builder. This is a documented
  method the spike didn't use, added so documents can't be selected.
- **Button visibility.** **Set up folders…** shows for a class with students, the same condition as Import.
- **Not covered: being stuck on Google's error page.** Google's 403 page inside the Picker has no button of
  its own. Escape closed it in my run; I did not find out whether a click on the backdrop does. Worth
  checking with the owner.

**A finding for the owner (it touches a CLAUDE.md rule).** The frame Google's library opens is
`https://docs.google.com/picker?…`, and its query string includes `oauth_token` and `developerKey`. I saw
this in the Network log and the frame's `src`; I did not record the values.
- It is Google's own documented component and Google's code, and that address goes only to Google, never
  to our host's logs.
- It carries no student data: the title is a constant and no name or id of ours is handed in.
- But CLAUDE.md says the Google token travels "only in the `Authorization` header". The spike's Picker
  already did the same.
- I recorded this in `addresses.test.mjs`, in `picker.js`'s header and in TESTING.md. Whether CLAUDE.md
  needs a sentence about the Picker is the owner's call; I did not edit CLAUDE.md.

## 4. Out-of-scope temptations declined; conventions set

- **Declined:**
  - `setEnableDrives(true)` (shared drives).
  - Matching or saving anything (WO-2.4).
  - Adding the button to `WRITE_CONTROLS`.
  - Editing `_headers`: no new origin was needed, and the console showed no refusal.
  - Editing CLAUDE.md over the token-in-frame finding.
  - Ticking or editing WO-2.2's lines.
- **Conventions set:**
  - A shell module that talks to a Google library takes its config and token source as injectable
    `options`, so tests (and the desk check) can supply an empty key without editing the served file.
  - The Google loader is a constant appended once, removed on failure and retried on the next tap. This
    mirrors auth.js.
  - The tests use a recording stand-in of Google's Picker API.
- **CSS:** no new CSS. The button is `.class-action-btn` (already 44px under `(pointer: coarse)`), and the
  dialog uses `.row-list`/`.row` (already 56px under coarse) with the existing modal grammar.
  - Measured in Chrome: 44px tall with touch emulation on (`matchMedia('(pointer: coarse)')` true), 25px
    without.

## 5. Draft CHANGELOG.md entry (under `## [Unreleased]`)

```
### Added
- **Set up folders…** on a class's Roster screen (WO-2.3): opens Google's Picker on your Drive folders,
  in list view, so one click and one Shift-click select a whole class's student folders. The folders
  chosen are listed with their count; nothing is saved yet (matching folders to students is next). If the
  Picker is not set up, you are not signed in, or Google cannot be reached, it says which, and with no
  Picker key nothing is loaded from Google at all. Documents chosen by mistake never come back. The shell
  cache is now `portfolios-shell-v26`.
```

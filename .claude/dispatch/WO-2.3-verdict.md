**PASS WITH MANUAL CHECKS**

Nothing failed. Four acceptance lines are proven here. Five still need the owner signed in to Google on the laptop: lines 2, 3 and 4 because they need real folders, and lines 7 and 8, which the work order already marks 🙋.

## Checklist for the owner (one sitting, laptop, Chrome)

Do this on the live site, signed in, with DevTools open on Network and Console. The steps are in TESTING.md, `### WO-2.3`, under "At the desk".

- [ ] **Cloud console (line 7):**
  - The Picker key is Portfolios' own, not Planbook's.
  - It is limited to the websites `https://portfolios.hwgteach.com/*` and `http://localhost:5178/*`, and to the Google Picker API only.
  - The Google Picker API has a daily quota cap lowered from the default.
- [ ] **Line 2:** tap **Set up folders…** on a class's Roster. The Picker shows folders only, as a list of names, not thumbnails, and the Console shows no policy refusal.
- [ ] **Lines 3 and 8:** go to one class's parent folder, click the first student folder, Shift-click the last, then Select. The dialog's count must equal the number you selected, and every name must be listed. Write both counts in TESTING.md, never the names.
- [ ] **Line 4:** if a Doc sits in that same parent folder, try to include it in the selection. It must either refuse to be selected or be missing from the dialog.
- [ ] **Line 8:** note whether the student folders are in My Drive or a shared drive, and whether any of them are shortcuts (see "The test-data blind spot" below).

## The acceptance list

1. ✅ **With the key empty, it says the Picker is not set up and loads no Google script.**
   - I left the served file alone and passed an empty key in instead: `pickFolders({ apiKey: '' })`. The only difference from the button's call is where the key comes from (`app/shell/picker.js:226`). The empty-key check is at `:232`, before any token request or loading.
   - In the browser, on a fictional class ("Sample Block P"):
     - The answer was `{ ok:false, reason:'no_key' }`, and the dialog opened titled "The folder picker is not set up yet".
     - `window.gapi` and `window.google` were both undefined.
     - There was no script from another site, and the browser's list of loaded resources had nothing from outside localhost.
   - `picker.test.mjs` checks the same thing in Node.
2. 🙋 **The Picker opens on folders, in list view.**
   - Code: `picker.js:190-205` asks for the folders view, folders included, folder selection on, the folder type only, list mode, multi-select, and only folders selectable.
   - Browser: I gave the page a made-up token and pressed the real **Set up folders…** button. Google's loader came in once, and Google's frame address showed every one of those settings had reached Google.
   - Google answered the fake token with a 403 inside its frame, and the page's security policy refused nothing.
   - **Still physical:** seeing the list of folders with a real sign-in.
3. 🙋 **A Shift-click range comes back complete, with the right count and every name.**
   - `foldersFrom()` (`picker.js:151-162`) keeps folders only and drops repeats, and `picker.test.mjs` tests 30 folders mixed with other items.
   - In the browser I fed the dialog 5 items (3 folders, a Doc and a shortcut). It read "3 folders chosen" with three rows. A name containing `<b>` showed as plain text (0 `<b>` elements on the page).
   - **Still physical:** a real range of the owner's folders.
4. 🙋 **A document can't be selected, or doesn't come back.**
   - Our side is shown: the code drops anything that isn't a folder (`picker.js:155`), and the browser check in line 3 confirmed it.
   - Google's side is only shown as far as the settings reaching Google (in the frame address).
   - **Still physical:** trying to select a real Doc in a signed-in Picker.
5. ✅ **Cancelling leaves the screen as it was, with no error.**
   - With Google's real frame open, I pressed Escape. Afterwards:
     - no Google frame and no `.picker-dialog` remained;
     - `#folderSetupModal` stayed hidden, and focus was on `#rosterFoldersBtn`;
     - `rev` was 11 before and after, and Google's loader was still on the page only once.
   - **Not checked here:** the Picker's own Cancel button (desk step 6).
6. ✅ **Nothing is written to the year document.**
   - `picker.js` imports only `auth.js` and `google-config.js` (`:69-70`).
   - The new section of `roster.js` (`:1278` on) never touches the store or calls `update(`. `shell.js:396` passes it only the class name, and `picker.test.mjs:396-430` checks all of this.
   - In the browser, `rev` stayed 11 through the empty-key dialog, a real Picker opened and cancelled, and a rendered result.
7. 🙋 **Cloud console: own key, two origins, Picker API only, quota cap.** This is the owner's by design. The work order's setup steps 2 and 3 are quoted word for word in TESTING.md.
8. 🙋 **Live site, real folders, count recorded.** This is the owner's. TESTING.md has a blank for the two counts.
9. ✅ **Tests pass and conformance shows no new violation.** See below.

## The automatic checks

- `node tools/test.mjs`: 37 `ok` lines, including `tools/tests/picker.test.mjs`, then `all passed`, exit 0.
- `conformance.mjs c:/dev/portfolios --skip design/`: `0 violations · 1 warning`. The warning is `mockups/interface.html:96 [SHAPE-01]`, a file this work order didn't touch. It ended `PASS — 0 violations across 1 app`.
- `git status --short`: the 9 modified files and 4 new files the result lists, nothing else. No `data/` or `data/samples/` changes.
- `git log -1`: still the brief's starting commit, `b460050`. Nothing was committed or pushed.
- Standing sweep:
  - No dependency manifest.
  - No `prefers-color-scheme`, `data-theme`, CSS custom property, storage key, `innerHTML` or inline `style=` in the added lines.
  - `check-core.mjs` ok, with `app/core/` untouched.
  - `app/_headers` unchanged.
  - No `.env` change in git status. (My grep that also checked ignored files for `.env` names was blocked by auto mode, so I went by git status alone.)
- The key: its prefix appears in no file the work order touched except `google-config.js`. The one other hit, in `WO-2.3-result.md`, is the grep command written out, not the key. The `google-config.js` diff changes only the comment.

## Scope and limits

- **Out of scope respected:** no matching or saving, no `setEnableDrives`, no folder changes, WO-2.2 left alone, CLAUDE.md not edited.
- **Ticks:** the phase file has none (its status is set to AWAITING VERDICT). In TESTING.md the implementer ticked only lines 1, 5 and 9, none of them 👤 lines, and the evidence for all three held up.
- **Why the work order exists still holds:** one selection returns many folders with their ids, and drive.file is kept.

## For the owner: the token is in the Picker frame's address

Google's own library opens `https://docs.google.com/picker?...` with `oauth_token` and `developerKey` in the address. I saw it myself in the console's 403 line; I won't repeat the values.

- This doesn't fail this work order. It is Google's documented Picker, which `setOAuthToken` requires, and the work order's Reference calls for that.
- The address goes only to Google, with no student data, and never to our host. Our code doesn't build it, and it is recorded in `addresses.test.mjs`.
- But CLAUDE.md says the token travels "only in the Authorization header". Whether that rule needs a sentence about the Picker is your call.

## The test-data blind spot

The tests give every folder the plain folder type and Google's `id`/`name` field names. A bug in the count would be invisible if the owner's real student folders are **shortcuts**, for example folders students shared that were added to My Drive, or sit in a **shared drive**:
- A shortcut is silently dropped, so the dialog would show fewer folders than were selected.
- A shared drive's folders won't show at all without `setEnableDrives`.

Nothing here can test that. The desk check's count comparison (lines 3 and 8) will show it, so it matters that the owner writes down both numbers.

## Other notes

- Port 5178 was already being served by another process (PID 22076, not mine). My `node tools/serve.mjs` stopped at once with EADDRINUSE, so I used that server and left it running. I confirmed it serves this tree: `sw.js` reads `portfolios-shell-v26` and `/shell/picker.js` answers 200.
- The browser's data is the fictional "Sample Block P" and "Verifier Block V". The made-up token lived only in memory and was cleared by a reload.

## Files I inspected

- c:\dev\portfolios\plans\work-orders\phase-2-signin-folders.md
- c:\dev\portfolios\.claude\dispatch\WO-2.3-brief.md
- c:\dev\portfolios\.claude\dispatch\WO-2.3-result.md
- c:\dev\portfolios\app\shell\picker.js
- c:\dev\portfolios\app\shell\roster.js
- c:\dev\portfolios\app\shell\shell.js
- c:\dev\portfolios\app\shell\class-fill.js
- c:\dev\portfolios\app\shell\google-config.js (diff only)
- c:\dev\portfolios\app\shell\auth.js (acceptTokenResponse)
- c:\dev\portfolios\app\index.html
- c:\dev\portfolios\app\sw.js
- c:\dev\portfolios\tools\tests\addresses.test.mjs
- c:\dev\portfolios\tools\tests\picker.test.mjs
- c:\dev\portfolios\TESTING.md
- c:\dev\portfolios\docs\spike-folder-access.md (setup steps 2 and 3)
- c:\dev\portfolios\plans\work-orders\run-order.md

## What comes next

Row 10, **WO-2.4 The app proposes, the teacher confirms** (L, 🚩), depends on WO-2.3. It is **blocked until the owner runs the checklist above**: WO-2.4 matches real Picker results, so a short count or a shared-drive answer from lines 3 and 8 changes what it has to handle.

Rows that don't depend on WO-2.3 can go ahead meanwhile:
- Row 11, WO-4.3 (depends on WO-3.1)
- Row 13, WO-5.1 (depends on WO-1.18)
- Row 14, WO-2.7 (depends on WO-1.18)

Row 15, WO-2.5, also waits on WO-2.3. I have not dispatched anything.

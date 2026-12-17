**Verdict: PASS WITH MANUAL CHECKS**

Five of the six Acceptance lines are verified, and I found no failures. One line needs a person at the desk: picking a folder in Google's real Picker. There is also one piece of work beyond the scope (finding 1 under Boundaries) that the owner should decide on before ticking.

## Hand check for the owner (one sitting, at the laptop, signed in, localhost:5178 or the live site)
- [ ] On the Roster screen, for a student with no folder, click **Set folder…** and then **Pick one folder…**. Google's Picker should open titled "Choose the student’s folder" and let you choose only one folder. Choose one. The dialog should come back with the folder's id in the field and "Picked from your Drive: <name>" below it.
- [ ] Press **Save folder**. The Roster row should show the folder's name, not its id.
- [ ] Open **Pick one folder…** again on another student and press Cancel in the Picker. The dialog should come back with the field unchanged and nothing saved.

What I could confirm from here: the Picker key, client id and project number in `app/shell/google-config.js` are all filled in (I checked they were not empty; I did not print them). The CSP already allows `apis.google.com` and frames from `docs.google.com`. The one-folder setup in `app/shell/picker.js` (multi-select off, a fixed title, at most one folder returned, `beforeShow` called just before the Picker appears) is covered by `picker.test.mjs`. Saving the picked id and name is covered by `folder-one.test.mjs`. What is left is Google's own Picker, which needs a real sign-in.

## Acceptance
1. **Pasted folder link saves its id and the Roster shows it: verified.**
   - In Playwright at localhost:5178 (after clearing a stale service worker), I clicked Set folder… for the fictional "Newcomer, Test" on the Roster screen.
   - I pasted `https://drive.google.com/drive/folders/1VerifierFolderIdAbcdefghijkLMN?usp=sharing` and pressed Enter. The dialog closed and the status line said "Saved a folder for Newcomer, Test: the folder id “1VerifierFolderIdAbcdefghijkLMN”…".
   - The row then read `…Random code1VerifierFolderIdAbcdefghijkLMN…`, the no-folder callout was gone, and the row was the same after a reload.
   - Code: `app/shell/folder-one.js:146-160` makes one `store.update()`. It writes `folderId` and deletes `folderName` when nothing was picked.
2. **A non-folder link is refused by name and nothing is saved: verified.**
   - In the browser, each of these was refused on the field (marked invalid, "✕ …", ending "Nothing has been saved."): a Docs link ("is a link to a Google document…"), `drive.google.com/open?id=…` ("is an /open?id= link…") and `https://example.com/somewhere` ("is not a Drive address"). The row still said "No folder yet".
   - The checks are in `folder-one.js:120-125`, and `whyNotAFolder()` only picks the wording.
3. **Pick one folder saves the id and name: needs a human** (see the hand check above).
4. **A CSV row and a pasted link give the same `folderId` (a test): verified.**
   - `tools/tests/folder-one.test.mjs:367-390` crosses 5 link forms as CSV cells (`importRoster`) against the same 5 forms pasted (`saveFolderOne`), 25 pairs, all equal.
   - Both paths go through `folderFrom()` (`roster-csv.js:313`).
5. **No address is opened or fetched from the pasted text: verified.**
   - My grep `fetch\(|\bopen\(|location|history\.|\.href|\.src\b|innerHTML|import\(` found nothing in `app/shell/folder-one.js` (exit 1) or in roster.js's Set folder section (exit 1).
   - `node tools/tests/addresses.test.mjs` printed 5 ok and "all passed".
   - In the browser, no new requests were made between the refusals and the save, and the page address stayed `http://localhost:5178/`.
6. **`node tools/test.mjs` passes: verified.** It printed "all passed", exit 0, every line `ok`, and 0 lines containing "skip".

## Mechanical pass
- `node tools/test.mjs`: every file `ok` (including the new `folder-one.test.mjs`, 19 checks), "all passed", exit 0.
- Conformance (`--skip design/`): "0 violations · 1 warning", "PASS". The warning is the existing `mockups/interface.html:96 [SHAPE-01]`.
- `git status --short`:
  - Modified: TESTING.md, app/index.html, app/shell/{edit-strip,picker,roster,shell}.js, shell.css, app/sw.js, the phase file (Status line only), tools/tests/{folder-gaps,picker}.test.mjs.
  - New files: the brief, the result, app/shell/folder-one.js, tools/tests/folder-one.test.mjs.
- `git log -1`: `afc1efa`, the brief's starting commit. Nothing was committed or pushed.
- Standing sweep: clean. No package.json, lockfile, deno.json or node_modules. No `prefers-color-scheme`, `data-theme`, CSS custom property, `localStorage` or `.env` in the added lines. No new address sink. Test data is fictional. Cache bumped to `portfolios-shell-v33` with `./shell/folder-one.js` on SHELL.
- Console: 0 errors. The one warning is the existing `apple-mobile-web-app-capable` deprecation.

## Boundaries
- **Finding 1, work beyond the scope: a "held folder" refusal** (`folder-one.js:128-136`, code `folder_held`). It refuses a folder another student already has. No Acceptance line asked for it. It does guard against the phase's 🚩 (one folder on two students) and is tested, and the implementer declared it in result §3. It is the owner's call whether to keep it. The implementer also noted that the add-student dialog (`roster-hand.js planAddStudent()`) still has no such check.
- Out of scope was otherwise honoured:
  - A student who already has a folder is never offered the dialog, and a save for one is refused (`has_folder`), so changing a folder stays with WO-2.6.
  - No folder name is ever fetched from Drive.
- Ticks:
  - None of the phase file's Acceptance boxes are ticked; only its Status line changed to 🔍 AWAITING VERDICT.
  - TESTING.md ticks 5 lines with evidence and leaves Pick unticked, the same way WO-2.7's section did. There are no 👤 lines in this work order.
- The reasoning survived:
  - A pasted link is read as text by `folderFrom()` and never opened.
  - A paste stores the id alone; only a pick stores a name.
  - A pick fills the field and does not save until Save folder is pressed.
- Side effect of my run: I saved a fictional folder id `1VerifierFolderIdAbcdefghijkLMN` on the fictional student "Newcomer, Test" (Repro Block) in the Playwright browser profile at localhost:5178. I also unregistered that profile's service worker and cleared its caches. The server on 5178 was already running and is not mine, so I left it up.

## Fixture assumption
- **The CSV/paste match would be invisible if the fixture used only one link shape.** It uses five (plain, `?usp=sharing`, `/u/1/`, no scheme with a trailing slash, bare id), so it would catch a second parser.
- **Saving a wrong name would be invisible if the fixture never typed over a pick.** The test "a pick pasted over with another folder keeps no name" covers it, and `paintPicked()`/`planFolderOne()` compare through `folderFrom()`.
- **What remains unshown:** a real Picker response, which is the hand check above.

## Files inspected
- c:\dev\portfolios\plans\work-orders\phase-2-signin-folders.md (WO-2.5, lines 347-382)
- c:\dev\portfolios\.claude\dispatch\WO-2.5-brief.md
- c:\dev\portfolios\.claude\dispatch\WO-2.5-result.md
- c:\dev\portfolios\app\shell\folder-one.js
- c:\dev\portfolios\app\shell\roster.js (diff)
- c:\dev\portfolios\app\shell\picker.js (diff)
- c:\dev\portfolios\app\shell\shell.js (diff)
- c:\dev\portfolios\app\shell\edit-strip.js (diff)
- c:\dev\portfolios\app\shell\shell.css (diff)
- c:\dev\portfolios\app\index.html (diff)
- c:\dev\portfolios\app\sw.js (diff)
- c:\dev\portfolios\app\shell\roster-csv.js (`folderFrom`)
- c:\dev\portfolios\app\shell\google-config.js (non-empty check only)
- c:\dev\portfolios\app\_headers
- c:\dev\portfolios\tools\tests\folder-one.test.mjs
- c:\dev\portfolios\TESTING.md (diff)
- c:\dev\portfolios\plans\work-orders\run-order.md

## What comes next
Row 16 of `plans/work-orders/run-order.md` is **WO-2.6, Change a student's folder later** (S, ✂, depends on WO-2.4 and WO-2.5).
- WO-2.4 is ✅ DONE (2026-12-16).
- WO-2.5 is met once the owner accepts this verdict and its Status is set to done.

If the owner keeps WO-2.5 as is, WO-2.6 is unblocked. Both rows are marked ✂ as candidates to trim at the Dec 23 review.

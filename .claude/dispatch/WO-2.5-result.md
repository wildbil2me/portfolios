# Result — WO-2.5 One student's folder: a pasted link or one pick

Implementer, 2026-12-17. Nothing committed or pushed. ROADMAP, CHANGELOG, the phase file and Status are untouched by me (the phase file's one-line diff, the Status set to IN PROGRESS, was already there when I started).

## 1. Acceptance, line by line

**[x] A Drive folder link pasted for a student with no folder saves its id, and the Roster screen shows it.**
- What I built: each name's **Set folder…** in the no-folder callout (Roster and Print screens) now carries `data-folder-one="<student id>"` and opens a new dialog, `#folderOneModal`. It has a field (link or id), **Pick one folder…** and **Save folder**. The rules and the one write are in the new `app/shell/folder-one.js` (`planFolderOne()`, `saveFolderOne()`, one `store.update()`). The dialog's code is a new section in `app/shell/roster.js`.
- Evidence:
  - `node tools/tests/folder-one.test.mjs` (19 ok). On the real store, `https://drive.google.com/drive/folders/<id>?usp=sharing` saves `folderId` with no `folderName`, in one update, with rev +1 after the flush. No other student changes.
  - `paintRoster()` shows the id in the row (`.pf-folder pf-mono`). The tiles read 3 / 2 / 1.
  - Headless Chrome against the localhost:5178 server that was already running (fresh profile, fictional year set through `store.update()` then `setClasses()`):
    - Set folder… opened "Set a folder for Testcase, Joy", with focus in the field.
    - A folder link plus Enter saved `folderId: fakeFolderIdBrowserJoy1` and `hasName: false`.
    - The row showed the id, and the callout went from 2 names to 1.
    - The status line read "✓ Saved a folder for Testcase, Joy: the folder id …".
    - Focus went to "Set up folders…".

**[x] A link that is not a folder (a Doc, an `/open?id=` link, a random address) is refused by name, and nothing is saved.**
- Evidence:
  - In `folder-one.test.mjs`, each of these is `folder_not_a_folder`: a Docs link, `drive.google.com/open?id=…`, a Drive `/file/d/` link, `https://example.com/folders/…`, the look-alike host `drive.google.com.evil.example`, `javascript:alert(1)` and `Portfolio`.
  - Each message opens with the value quoted, then why, and ends "Nothing has been saved." `store.update()` is called 0 times and the year deep-equals what it was before.
  - The dialog shows the refusal as FORM-04 (`.invalid`, `aria-invalid`, "✕ …") and focuses the field. The error clears on input once the field would pass (FORM-08).
  - In Chrome, the Docs link, the `/open?id=` link and `https://example.com/whatever` each showed its refusal. `folderId` stayed null and rev was unchanged.

**[ ] Pick one folder saves the folder's id and name.** NOT TICKED.
- What the code does:
  - `pickFolders()` gained `{ single: true }`: no MULTISELECT_ENABLED, a constant title "Choose the student’s folder", and at most one folder back.
  - It also gained `beforeShow`, called just before `setVisible(true)` and never when no Picker opens. The dialog uses it to step aside: it closes, then reopens with the answer.
  - The answer fills the field with the id and shows "Picked from your Drive: <name>". Save folder writes both `folderId` and `folderName`.
- What is proven:
  - `folder-one.test.mjs`: the save of id plus name; the fill; no write before Save; a pick pasted over keeps no name; every non-folder answer is worded in the dialog; a held folder is refused at pick time.
  - `picker.test.mjs`, 2 new checks: single-mode builder, title, `beforeShow` order, and that it is never called for no key, no token or offline.
  - Chrome: the dialog was closed, then `showFolderOnePick()` was handed a fictional answer. The dialog reopened with the field filled and the name shown, focus on Save folder. Save stored both fields, and the row showed the name.
- Why it is not ticked: Google's real Picker in one-folder mode was not opened. It needs a sign-in, and the Picker key is filled. I checked only `PICKER_API_KEY === ''` → false and never read or printed the key, so I did not click it. TESTING.md step 3 at the desk covers it.

**[x] The same folder given by a CSV row and by a pasted link stores the same `folderId` (a test).**
- `folder-one.test.mjs` uses five forms: `/drive/folders/<id>`, the same with `?usp=sharing`, `/drive/u/1/folders/<id>`, no scheme with a trailing `/`, and the bare id.
- Each form is imported as a CSV folder cell (`importRoster()`) and pasted (`saveFolderOne()`). All 25 pairs store an equal `folderId`.
- A source check: folder-one.js calls `folderFrom()` and has no `/folders/` pattern or Drive-id rule of its own.

**[x] No address is opened or fetched from the pasted text (a grep, and `addresses.test.mjs` passes).**
- `grep -nE "fetch\(|\bopen\(|location|history\.|\.href|\.src\b|innerHTML|import\(" app/shell/folder-one.js` found nothing (exit 1). The same grep over roster.js's Set folder section also found nothing (exit 1).
- The field's value reaches only `folderFrom()`, through `planFolderOne()` and `paintPicked()`.
- `folder-one.test.mjs` runs a sink grep over both pieces. It also checks that the one call out of the section is `pickFolders({ single: true, beforeShow })`, which is handed no field text.
- `node tools/tests/addresses.test.mjs`: all 5 ok, no new sink, no SINKS entry added.
- Chrome: no resource requests between opening the dialog and the save (Resource Timing list empty).

**[x] `node tools/test.mjs` passes.**
- Run after the last edit: exit 0, "all passed", 41 test files (new: `folder-one.test.mjs`).
- Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed "0 violations · 1 warning". The warning is the untouched `mockups/interface.html:96 [SHAPE-01]`.

TESTING.md: `### WO-2.5 — One student's folder: a pasted link or one pick` added after WO-2.7. It has the six lines verbatim with evidence, a note that WO-2.7's step 3 recorded the old routing, and an "At the desk" run (paste, Doc refusal, real Pick one folder…, Picker Cancel).

## 2. Files changed

- `app/shell/folder-one.js` (new): plan, save, refusal wording, saved words.
- `app/shell/roster.js`:
  - Set folder… buttons now `data-folder-one`; new callout note wording, with nothing left saying "coming".
  - Header comments updated.
  - New "Set folder" section: `openFolderOne`, `changeFolderOneInput`, `folderOnePickWords`, `pickOneFolder`, `showFolderOnePick`, `commitFolderOne`.
  - `forgetImport()` now forgets the dialog's student too.
- `app/shell/picker.js`: the `single` and `beforeShow` options and the `TITLE_ONE` constant; comments.
- `app/shell/shell.js`:
  - Routing for `data-folder-one`, `-pick`, `-save` and `-input`, plus Enter to save.
  - `afterFolderSetup()` reused for the save, its focus fallback now `[data-folder-one], [data-folders-setup]`.
  - Hook docs.
- `app/shell/edit-strip.js`: `[data-folder-one]` and `[data-folder-one-save]` added to WRITE_CONTROLS; `folderOneModal` added to WRITING_DIALOGS.
- `app/index.html`: `#folderOneModal`.
- `app/shell/shell.css`: `.folder-one-actions` and `.folder-one-picked`, plus a note in the coarse block. No new control class; every control is `.class-action-btn` or `.field-input`, which are already 44px.
- `app/sw.js`: CACHE `portfolios-shell-v33`, `./shell/folder-one.js` on SHELL, a history line.
- `tools/tests/folder-one.test.mjs` (new).
- `tools/tests/picker.test.mjs`: 2 checks added.
- `tools/tests/folder-gaps.test.mjs`: only the interim-routing expectations were amended. Set folder… is now `data-folder-one` with the student id, not `data-folders-setup`. The note no longer says "coming" and does say what Set folder… does.
- `TESTING.md`.

## 3. Decisions the work order did not settle

- **The dialog steps aside for the Picker rather than staying open under it.** Google's frame under our modal would fight modal.js's focus trap and Escape, and it would be a stacked overlay (MODAL-06). The dialog stays up during sign-in and script loading, so no key, not signed in and network are said inside it. It closes only through `beforeShow`, just before the Picker shows, and reopens with the answer.
- **A pick fills the field; it does not save.** The deliverable says "fills the field", and the phase's first rule is that the teacher confirms. Save folder is the one write.
- **The name is kept only while the field holds the picked folder's id**, compared through `folderFrom()`, so a link to the same folder still counts. A pick pasted over with another folder stores no name, because the name would belong to another folder.
- **A folder another student holds is refused, naming them** (`folder_held`, counted over every student in `students`, as WO-2.4's `holders`). The work order did not ask for this, but a folder on two students is the phase's 🚩. The add-student dialog does not make this check; I did not change it (see 4).
- **Refusal wording says what kind of not-a-folder it is** (Doc, `/open?id=`, Drive file, not Drive, not a link). `whyNotAFolder()` only picks the words after `folderFrom()` has refused. It decides nothing and is not a second parser.
- **Only the callout's per-name Set folder… opens it; I added no per-row button in the Roster table.** The callout is on the Roster screen above the table and lists exactly the no-folder students. A second button for the same act in each row seemed one too many, given the owner's 2026-12-14 call on duplicate import buttons. If the owner wants it in the row too, it is one button with the same hook.
- **A student who has a folder by the time Save is pressed is refused** (`has_folder`), naming the folder they have. Changing a folder is WO-2.6's.
- **Conventions set:**
  - `pickFolders()` options `single` and `beforeShow` are the app's own options, no longer "for tests only"; the comment says so.
  - Picker titles must be constants, because Google puts the title in its frame's address; picker.js's comment says so.
  - The dialog's non-field messages go to a `.pf-callout` whose tone is switched in code: caution ⚠ for a Picker that could not open, danger ✕ for a refused save.

## 4. Out of scope, declined

- Changing or removing a folder a student has (WO-2.6). Set folder… appears only for students with none, and the save refuses one who has one.
- Fetching a pasted folder's name from Drive. The id is shown, and the saved message says why.
- Adding the held-folder check to the add-student dialog (`roster-hand.js planAddStudent()`). It can still give a new student a folder another student holds. That is the same 🚩, but it belongs to WO-1.13's dialog, so it is noted here, not changed.
- Re-wording WO-2.7's TESTING.md hand-run step 3, which records the old routing. It is a record of a past run, so I added a note in WO-2.5's section instead.

## 5. Draft CHANGELOG entry (for `## [Unreleased]`)

```
### Added
- **One student's folder** (WO-2.5). Each name's Set folder… in the "no folder yet" callout (Roster and
  Print screens) opens that student's own dialog: paste a Drive folder link or id, or Pick one folder… in
  Google's picker. A pasted link stores the folder id only (the Roster shows the id); a picked folder stores
  its id and name. A Doc link, an /open?id= link, any other address or a folder another student already
  has is refused by name, and nothing is saved. The link is read as text and never opened. Shell cache
  v33.
```

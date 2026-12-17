# Result — WO-3.6 Choose the prompt Doc

Implementer, 2026-12-17. Nothing committed or pushed. ROADMAP, the phase file, its Status and CHANGELOG are
untouched by me (`plans/work-orders/phase-3-print.md` was already modified in the tree when I started; I did
not edit it).

## 1. Acceptance, line by line

- [ ] **Choose the prompt opens the Picker on Google Docs only; a folder or PDF cannot be chosen.** — left
  unticked.
  - **Built:** `pickDoc()` in `app/shell/picker.js` sets up `DocsView(ViewId.DOCUMENTS)` with
    `setMimeTypes(DOC_MIME)`, LIST mode, `setIncludeFolders(true)` and `setSelectFolderEnabled(false)`. On
    the builder: no MULTISELECT_ENABLED, `setSelectableMimeTypes(DOC_MIME)`, and the constant title "Choose
    the prompt". `docFrom()` then filters Google's answer to the Docs MIME type.
  - **Evidence:** `node tools/tests/print-prompt.test.mjs` runs these checks against a stand-in Picker that
    records every builder call:
    - "the view: Google Docs only…"
    - "the builder: one Doc (multi-select off), only Docs selectable…"
    - "`picked`: a folder, a PDF and a shortcut that come back anyway are dropped; the first Doc is the
      answer"
    - "a Select of only a folder or a PDF answers not_a_doc"
  - **Why unticked:** whether Google's real Picker *shows* Docs only is Google's rendering of these
    settings. Only the real Picker can show that (TESTING.md § WO-3.6, At the desk, step 2). The "cannot be
    chosen" half is ours and is proven: `docFrom()` drops anything that is not a Doc.
- [x] **After picking, the Print screen shows the Doc's name; Change picks another.**
  - **Node evidence:** `print-prompt.test.mjs`, rows "after picking, the step shows the Doc's name…",
    "Change… picks another" and "the Doc is the selected class's…".
  - **Headless Chrome** (CDP script outside the repo, fresh temp profile, fictional class, the already
    running localhost:5178 server):
    - Before picking it showed `{"name":"No prompt chosen yet","btn":"Choose the prompt…","cls":"class-action-btn primary","gapsBefore":true,"gapsShown":true}`.
    - After `showPromptPick()` was handed a Doc it showed `{"revSame":true,…,"btn":"Change…","focus":"printDocBtn"}`.
    - Block B showed "No prompt chosen yet", and Block A showed its Doc again.
  - **Screenshots** (scratchpad, not in the repo): at 1100px and 400px. At 400px the long name is cut with
    an ellipsis and Change… wraps under it.
  - **Limit:** the real Picker was not opened.
- [x] **Cancelling leaves the screen as it was.**
  - `print-prompt.test.mjs`: "Cancel answers cancelled, and a later answer from Google changes nothing"
    (`pickDoc()`).
  - "Cancelling with no Doc chosen leaves the screen exactly as it was…" and "Cancelling a Change… leaves
    the chosen Doc and the screen as they were". Both compare a whole snapshot before and after: the text,
    title, class and attributes of the name, its line, the button and the callout. Focus returns to the
    button.
- [ ] **🙋 On the live site, the owner picks a real prompt Doc and its name shows.** — the owner's line.
  TESTING.md has the At the desk steps.
- [x] **`node tools/test.mjs` passes.** Exit 0, "all passed". It ran the seam check ("11 file(s) under
  app/core/"), the manifest check and 43 test files, `print-prompt.test.mjs` (29 `ok`) among them.
  - **Conformance:** `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`
    printed "0 violations · 1 warning" (the old `mockups/interface.html:96 [SHAPE-01]`), then "PASS".

## 2. Files changed

- `app/shell/picker.js`:
  - Steps 1–3 (key, token, loader) are pulled out into `ready()`. Both entries share it, and
    `ensureToken()` is still called before any await.
  - `show()` now takes a spec (view, multi, selectable, title, answer).
  - Added `pickDoc()`, `docFrom()`, `DOC_MIME`, `DOC_REASONS` and the constant title `TITLE_DOC`. The header
    has a new pickDoc() section.
  - `pickFolders()`'s behaviour is unchanged, and `picker.test.mjs` passes as it was.
- `app/shell/print.js` (new): the Print screen's first step. It has `paintPrint()`, `choosePrompt()`,
  `showPromptPick()`, `promptStepWords()`, `promptPickWords()` and `chosenPrompt()`.
- `app/index.html`: the Print panel's "Not built yet" placeholder is replaced by the step. It sits below
  `#printGaps`, and a "Next, not built yet: …" line sits under it.
- `app/shell/shell.css`:
  - New: `.print-body`, `.pf-doc-row`, `.pf-doc-main`, `.pf-doc-name` and `.pf-note`.
  - `.pf-section-label` shares `.modal-section-label`'s rule.
  - Additions to the coarse block and to the 640px block.
- `app/shell/shell.js`:
  - Imports print.js and calls `paintPrint()` in `paint()`.
  - Adds the `data-print-doc` route, which calls `choosePrompt()` first in the click listener.
  - Adds the hook to the header list.
- `app/sw.js`: `portfolios-shell-v35` with its note, and `./shell/print.js` added to SHELL.
- `tools/tests/print-prompt.test.mjs` (new).
- `tools/tests/folder-gaps.test.mjs`: the markup check looked for `#printGaps` above "Not built yet", the
  placeholder this work order replaces. It now looks for it above `#printDocBtn`.
- `TESTING.md`: `### WO-3.6 — Choose the prompt Doc` after WO-3.5, with At the desk steps.

## 3. Decisions the work order did not settle

- **Where the choice lives.** In print.js's memory, one choice per class. The key is the year document's
  `docId` plus the class id.
  - Nothing goes to the year document, IndexedDB, localStorage or an address, and a reload forgets it.
  - Keying by `docId` means another year's classes never see the choice. It also means it survives
    `onReload` (another window's save), which a forget-on-`afterYearChange()` would not.
  - I found no reason it must be stored. WO-3.8's assignment keeps the `docId`.
- **One choice per class, not one for the whole screen.** The work order says "for the selected class".
  Switching tabs shows that class's own choice, so a Doc picked for Block B is never silently Block C's
  prompt.
- **Not a writing control.** Choosing a Doc writes nothing, so `data-print-doc` is not on `WRITE_CONTROLS`,
  and a read-only window can choose one. A test holds this. WO-3.12's print button will be a writing
  control.
- **Folders in the Docs view.** Folders are shown so the teacher can open them and find a prompt. Selecting
  a folder is off, only Docs are selectable, and `docFrom()` filters as well. If the owner prefers a flat
  list of Docs, drop `setIncludeFolders(true)`; that is one line.
- **LIST mode** rather than thumbnails, to match the folders' Picker; teachers find a prompt by name.
- **A fifth named reason, `not_a_doc`**, for pickDoc() only. It covers a Select whose every item was
  filtered out, which is the counterpart of `pickFolders()`'s "ok with no folders". `PICKER_REASONS` is
  unchanged, and `DOC_REASONS` is the four plus it.
- **`pickDoc()` answers `{ ok: true, doc: { id, name } }`**, matching `pickFolders()`'s `{ ok, folders }`.
- **Wording.** The Picker's failure words follow the folder screens' pattern. Not signed in and a blocked
  window name the button as it currently reads ("Tap Change… again"). A cancel says nothing and changes
  nothing.
- **The callout.**
  - It clears when a Doc is picked or when the class changes.
  - A cancel leaves it as it was, which is the literal "as it was".
  - An error leaves the chosen Doc in place.
- **Layout and buttons.** The mockup's prompt card (`mockups/interface.html` § PRINT): a "PROMPT" micro
  label, then a `.card` with the name and its line, and the button on the right.
  - The button is solid (`.primary`) until a Doc is chosen, then outline "Change…" (aria-label "Change the
    prompt").
  - It is the panel's one visible primary. The no-roster and empty-class states' primaries are never shown
    at the same time as it.

## 4. Declined, and conventions set

- **Declined:**
  - Reading the Doc, its tabs or its page size (WO-3.7).
  - Any link field: none exists, and a test checks the Print panel has no `<input>` or `<textarea>`.
  - Recording or creating an assignment (WO-3.8).
  - Wiring `loadPdfLibs()` to the screen.
  - Remembering the Doc across reloads.
- **Convention set:** `app/shell/print.js` is the Print screen's module, and WO-3.7 to WO-3.12 should add
  their steps there rather than to the 2300-line roster.js. `chosenPrompt(store, classId)` is how the later
  steps read the chosen Doc.
- **Convention set:** the step layout. `.print-body` holds a `.pf-section-label`, then a `.card` with
  `.pf-doc-row`, then a `.pf-note` for what comes next.

## 5. Draft CHANGELOG entry

```
### Added
- **Choose the prompt (WO-3.6).** The Print screen of a class now starts with its first step: Choose the
  prompt… opens Google's file picker on Google Docs only (folders can be opened, never chosen), and the
  chosen Doc's name is shown with Change… to pick another. Cancelling changes nothing. There is no box to
  paste a link: under `drive.file` only a picked Doc can be read. The choice is held for the session, per
  class, and nothing is saved; the rest of the screen says what comes next. The no-folder callout stays
  above it. (`app/shell/print.js`, `pickDoc()` in `app/shell/picker.js`; shell cache v35.)
```

## For the owner

You have 1 thing to run: TESTING.md § WO-3.6, At the desk, steps 1–7, on localhost and then on the live
site after a push. It is the 🙋 line, and it is also where step 2 settles the unticked first line ("Docs
only" in the real Picker).

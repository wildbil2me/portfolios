# WO-1.10 result: an id typed by hand, locked at first print

Implementer (resumed run), 2026-12-14. Nothing committed or pushed.

## How this run started

A first run was cut off before it reported (brief § 6). I read its uncommitted work (`git status`,
`git diff`, the three new files). It was nearly finished: the pure module, the dialog, the wiring, the CSS,
the `sw.js` bump, the Node test and the fixture were all there, and `node tools/test.mjs` passed. Four things
were missing or loose, and I fixed them:

1. **A stale Save.** After a year switch or restore, `forgetImport()` clears `editing`, and Save then
   returned `null` without a word. The dialog's own comment said something different ("answered at the
   save … refuses a student who is not in it"). `commitIdEdit()` now shows a field error and announces it
   (*"The school year this was opened in is no longer open… Nothing has been saved."*). I rewrote the
   comment to match. Before this fix, Save in that state also wrote nothing; it just said nothing.
2. **No `data/samples/README.md` entry** for the new fixture. Added § *An id typed by hand (WO-1.10)*.
3. **No `TESTING.md` section.** Added.
4. **No browser evidence.** Gathered it as described below.

## Commands run after the last change, and what they printed

- `node tools/test.mjs`: exit 0. Every line `ok` (the seam check, ARCH-10, addresses, backup, check-core,
  csv, headers, ids, install-banner, manifests, nav, prefs, roster-csv, **roster-id-edit** (new), store,
  sw), then `all passed`.
- `node tools/tests/roster-id-edit.test.mjs`: 15 `ok`, `all passed`.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`:
  `0 violations · 1 warning`. The warning is the existing `mockups/interface.html:96` SHAPE-01 9px, not
  from this work order. Result: `PASS`.
- **Browser.** Headless Chrome 158 was driven over the DevTools protocol at http://localhost:5178. A
  `tools/serve.mjs` was already listening there; I used it and did not stop it, so the CSP was in force.
  - Each run used a fresh profile.
  - The backups were restored through Settings, using the real file input (`DOM.setFileInputFiles`).
  - The driver is a throwaway at
    `C:\Users\wtoomey\AppData\Local\Temp\claude\s\546381518778\scratchpad\drive-id-edit.mjs`, not in the
    repo.
  - The run quoted below happened after my last code change.

## 1. Acceptance

**An edited id that passes the rules is saved, with `idFrom: "manual"`.** Met.
- **Node:** `H2N5ZC` → `Lena-2026.b_1`:
  - The student record is saved with `idFrom: "manual"` and keeps its place on the roster.
  - It is one save: `rev` + 1, one write, and the stored record equals memory.
  - The rest of the year is unchanged.
  - Lower case and a 24-character id are kept exactly. A student on two rosters is changed on both.
- **Chrome:** in the 2026-2027 sample (`rev` 8), I opened *Edit id* on Fixture, Lena, typed `Lena-01` and
  pressed Enter.
  - The row read `Fixture, Lena | Lena-01 | Typed by hand`.
  - The status line read *"✓ Changed Fixture, Lena’s id from “H2N5ZC” to “Lena-01”. It is now shown as
    typed by hand."*
  - Focus was back on her *Edit id*.
  - IndexedDB held `{"id":"Lena-01","idFrom":"manual",…}` and roster `["Lena-01","D9F6GJ"]` at `rev` 9.
- Ticked in TESTING.md.

**An invalid or clashing id is refused by name and nothing is saved.** Met.
- **Node:** each refusal leaves the document, `rev`, the stored record, the write count and `hasUnsaved()`
  unchanged (`assertUnchanged`).
  - `''`, `Lena Fixture`, ` H2N5ZC`, `2026|0042`, `Zoë1` and a 25-character id are refused as
    `id_not_encodable`, and the message names the id and the character or length.
  - `K7M3QX` and `D9F6GJ` (other students) and `ORPHAN1` (on a roster, with no student record) are refused
    as `roster_id_collision`. The message names who has the id, or which roster it is on.
- **Chrome:** each of these appeared as the field's error line (FORM-04: red, ✕), with focus kept in the
  field:
  - *"✕ The id “Lena Fixture” has a space (U+0020) in it…"*
  - *"✕ The id “K7M3QX” already belongs to Sample, Ivy in 2026-2027…"*
  - *"✕ The new id is empty…"*
  - *"✕ The id “ABCDEFGHIJKLMNOPQRSTUVWXY” is 25 characters long…"*

  Each ends *"Nothing has been saved."* The IndexedDB dump was identical before and after all four (`IDB
  unchanged after refusals: true`). Typing a valid id cleared the error.
- Ticked in TESTING.md.

**With a print record holding that student, the id cannot be edited, and the screen says it is already
on paper.** Met.
- **Node:** a print job with `copies: [{ studentId: 'D9F6GJ' }]` was appended through `store.core.update()`,
  as the work order asks. After that:
  - `describeIdEdit()` returns `locked: true` with *"Already on paper: Placeholder, Theo’s id “D9F6GJ” was
    printed in the code on a cover sheet on Dec 14, 2026…"*.
  - `editStudentId()` with a valid, free id is refused `on_paper` and writes nothing.
  - `H2N5ZC`, in the same class but not in the print, stays editable.
- **Chrome:** for `K7M3QX` (in the 2026-2027 sample's print) and `W3XK8N` (in the 2025-2026 fixture's print):
  - The row shows the mockup's *📋 On paper* badge.
  - *Edit id* opens a dialog titled *"This id is on paper"*.
  - The field is disabled, with the id in it.
  - The hint reads *"📋 Already on paper: Sample, Ivy’s id “K7M3QX” was printed in the code on a cover sheet
    on Dec 2, 2026, 7:52 am. A changed id would make that sheet unreadable when it is scanned, so this id can
    no longer be changed."*
  - *Save id* is disabled, Cancel reads *Close*, and focus is on Close.
- Ticked in TESTING.md.

**Editing a Planbook id shows the warning before saving.** Met.
- **Chrome:** after `data/samples/portfolios-2025-2026-id-edit-backup.json` was restored, *Edit id* on
  Specimen, Rowan (`s_samplepb01`, *From Planbook*) opened with the caution box already visible: *"⚠ This id
  came from Planbook. If you change it, this student will no longer be matched with their Planbook record if
  the class is moved to Planbook later…"*.
  - The button reads *"Replace the Planbook id"*.
  - Saving `ROWAN1` stored `idFrom: "manual"`.
- **Node:** `describeIdEdit()` returns the warning and writes nothing (`hasUnsaved()` false). There is no
  warning for a non-Planbook id, for a locked one, or a second time once the id has been overridden.
- Ticked in TESTING.md.

**Also checked in Chrome:**
- With touch emulated (`(pointer: coarse)` true), these each measured 44 px: every *Edit id*, the dialog's
  ✕, the id field (at 16 px), *Cancel* and *Save id*. The warning is 13 px.
- `location.href` stayed `http://localhost:5178/` throughout. No id or name is ever in an address: the
  student is held in the module, and focus finds the row by attribute.
- The console held only Chrome's existing `apple-mobile-web-app-capable` deprecation warning: no error and
  no CSP refusal.

**Not checked:** the iPad steps (TESTING.md § WO-1.10 steps 5–6, 👤). They need a person on the iPad, so they
are open. I did not open the live site.

## 2. Files changed

- `app/shell/roster-id-edit.js` (new; from the first run): pure rules over plain objects, plus the one
  write.
  - `idsOnPaper`, `describeIdEdit`, `planIdEdit`, `editStudentId`, `PLANBOOK_WARNING`.
  - It reuses `checkStudentId` (core), `findCollisions` (shell/ids.js) and `whyNotAnId` / `ID_RULE_WORDS`
    (roster-csv.js). It has no second id rule.
- `app/shell/roster-csv.js`: the bad-id wording was pulled out into the exported `whyNotAnId()` and
  `ID_RULE_WORDS`, so the import and the dialog word it the same way. The import's output is unchanged; the
  roster-csv tests pass.
- `app/shell/roster.js`:
  - In the table, a screen-reader-only actions column, with *Edit id* and *📋 On paper* per row.
  - The dialog: `openIdEdit`, `changeIdInput`, `commitIdEdit`.
  - `lastImport` was generalised to `lastStatus`.
  - This run added the stale-Save message and corrected its comment.
- `app/shell/shell.js`: the hooks `data-roster-edit-id`, `data-roster-id-save` and `data-roster-id-input`
  (with Enter to save), and `afterIdEdit()`, which repaints and refocuses the row. They are documented in
  the hook list at the top of the file.
- `app/index.html`: the `#rosterIdModal` dialog. No inline script or handler.
- `app/shell/shell.css`:
  - `.field-input:disabled`, value for value from `design/style-guide.html:295`.
  - `.pf-actions`, `.pf-row-actions`.
  - `.id-warning`, which reuses the `.import-notes` caution tone, plus its coarse font size.
- `app/sw.js`: `CACHE` is `portfolios-shell-v7`, and `./shell/roster-id-edit.js` is on the precache list.
- `tools/tests/roster-id-edit.test.mjs` (new): 15 checks.
- `data/samples/portfolios-2025-2026-id-edit-backup.json` (new, fictional): a Planbook `s_…` student, an
  unprinted random code, and a printed one.
- `data/samples/README.md`: an entry for that fixture (this run).
- `TESTING.md`: `### WO-1.10 — An id typed by hand, locked at first print` (this run). It has the four
  Acceptance lines, ticked with evidence, four desk steps, and two 👤 iPad steps left open.
- `plans/work-orders/phase-1-shell-store-roster.md`: the only diff is the orchestrator's Status line. I did
  not touch it.

## 3. Decisions the work order did not settle

- **A filing locks the id too, not only a print copy.** A filing is a scanned sheet that carried the id,
  so the id is on paper even if its print record is gone (for example, after a restore from an older
  backup). This is a strict superset of the work order's rule.
- **I did not add `runs[].refused[].studentId` or `unread`.** Any such sheet implies a print or filing, and
  `unread` ids are not this year's students.
- **A locked student keeps the *Edit id* button.** The mockup hides it on printed rows. Here the button
  opens the dialog in its locked state (field disabled, the hint saying why). This is how "the field says
  why" is met (BTN-03), and the row also carries the mockup's *📋 On paper* badge.
- **The Planbook warning is on screen from the moment the dialog opens**, rather than as a second confirm
  step. The button is renamed *Replace the Planbook id* (VOICE-07). That is "before saving" with one dialog,
  not a stacked one (MODAL-06).
- **Saving the id the student already has is refused as `unchanged`.** Otherwise a no-op save would flip
  `idFrom` to `"manual"`.
- **Checking happens on Save, not on each keystroke** (FORM-08). Once the field is in error, the error
  clears as soon as the typed id would pass.
- **The clash check is against every student id and every roster id in the year, archived classes
  included,** and is case-sensitive, as qr-spec § 1 says. It is done with `findCollisions()`, not a copy.
- **The new id replaces the old one in every roster in place**, in one `store.update()`. Prints and filings
  are never rewritten; they are what lock the id.

## 4. Declined, and conventions set

- **Declined:**
  - Editing a name, class or folder from the same dialog. The mockup's row also shows *Paste folder link*;
    that is Phase 2.
  - Any print feature to produce real `prints`.
  - Re-import reconciliation (WO-1.11).
  - The mockup's row-list layout. The WO-1.9 table stays.
- **Convention:** a row's own actions sit in a last `<th class="pf-actions">` column, with a
  screen-reader-only heading and `.pf-row-actions` to lay them out. The button's `aria-label` starts with
  its visible words (*"Edit id for …"*, WCAG 2.5.3).
- **Convention:** a disabled field uses the style book's disabled style (`.field-input:disabled`). This is
  its first use.

## 5. Draft CHANGELOG.md entry (under `## [Unreleased]`)

```
### Added
- WO-1.10: edit a student's id by hand on the Roster screen ("Edit id"). The id is checked by the
  qr-spec rules and against every id in the year, refused by name with nothing saved, and saved with
  `idFrom: "manual"` on the student and every roster that holds them. Once a student is on paper (any
  print copy or filing), the id is locked and the dialog says why. Overriding a Planbook `s_…` id warns
  that the student will no longer match their Planbook record. Fixture:
  `data/samples/portfolios-2025-2026-id-edit-backup.json`. Shell cache `portfolios-shell-v7`.
```

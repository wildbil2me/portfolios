# Result — WO-4.7 The review screen

Implementer, 2026-12-22. Nothing committed or pushed. No 👤 line exists in this work order. Every
Acceptance line is ticked in `TESTING.md` § WO-4.7, each with its evidence. The browser evidence comes from
headless Chrome 159, driven over the DevTools protocol by a script in my scratchpad (not in the repo),
reading a fictional fixture PDF with the real pdf.js and jsQR.

## 1. Acceptance

1. **[x] 30-student scan, one leading page, one unreadable code → 28 ready, 2 unresolved first, each with its range and reason.**
   - **The fixture:** `data/samples/portfolios-2024-2025-review-30-backup.json` holds 30 fictional students with folders, the assignment *Unit 3/4: Sample essay* and one 2-page print. `tools/make-review-scan.mjs` builds the scan PDF from it into `data/` (git-ignored).
   - **How I read the line:** "30-student" with 28 + 2 = 30 sections. The first student's cover is missing, so their page 2 is the one leading page. The 15th student's cover decodes to `PF1|<id>` (`unreadable_payload`).
   - **Node:** `node tools/tests/file-review.test.mjs` passes all 14 checks. The first two rows are:
     - "Pages before the first cover / Page 1 · 1 page / ✕ No cover Held: …"
     - "Cover sheet not read / Pages 29–30 / ✕ Unreadable code Held: the code on page 29 …"
     Then 28 ready rows follow, in name order.
   - **Chrome, real PDF (60 pages, 44 s, deep pass ran):**
     - The stats read `60 Pages scanned, 28 Ready, 2 Unresolved, 30 Blank, kept`.
     - The same two held rows come first, then Acacia … Walnut.
   - **Mutation:** putting the ready rows first fails 4 checks.
2. **[x] Thumbnails, file name and flags; short reads firm, long reads soft.**
   - **Node:**
     - Each row has one thumbnail per page, and each blank page carries a Blank badge.
     - Ready rows show "File name: Unit 3-4 - Sample essay - Alder, Bram.pdf".
     - The 7th student is ready with "⚠ Long Not held: 3 pages, more than the 2 …" (`badge-warn`).
     - In the `--short` plan, the 21st student is held with "✕ Short Held: 1 page, fewer than the 2 printed" (`badge-bad`) and has no Confirm.
   - **Mutation:** making the soft flags firm fails the check.
   - **Chrome:** the canvases are 80×104 and carry ink on the covers. Hazel, Gwen shows the Long line.
   - **Not covered:** I did not run the short PDF in Chrome.
3. **[x] Reviewing writes nothing (`rev` unchanged) and makes no request to Google.**
   - **Node:** the document is deep-frozen and stays unchanged. The store has no `update()`, a counting `fetch` saw 0 calls, and a static check finds no google, auth, picker or store imports.
   - **Chrome, `rev`:** `store.getDoc().rev` was 4 before reading and 4 after Confirm and Confirm all ready, with a 1.5 s wait for any save. `hasUnsaved()` stayed false, and the 2024-2025 record in IndexedDB also has rev 4.
   - **Chrome, requests:** the CDP Network domain recorded 7 GETs from choosing the file onwards, all `localhost:5178/vendor/…`. None went to Google.
   - **Not done:** this is the network panel's data source, not the panel itself. "At the desk" step 7 asks the owner to look at the panel.
4. **[x] `naming.js` is Node-tested, with `/` and `:`.**
   - `node tools/tests/naming.test.mjs` passes 10 checks. Example: `{Ana/Maria, Ex:ample}` with "Unit 3/4: Sample essay" gives "Unit 3-4 - Sample essay - Ex -ample, Ana-Maria.pdf".
   - **Mutation:** changing how `:` is replaced fails 2 checks.
5. **[x] `node tools/test.mjs` passes, and conformance shows no new violation.**
   - `node tools/test.mjs` printed `all passed`.
   - The conformance check printed `0 violations · 1 warning` (the existing mockup warning) and `PASS`.
   - **Touch, Chrome at 390 px with touch:** `(pointer: coarse)` matches. Confirm is 76×44, Confirm all ready 127×44 and the file input 312×44. `scrollWidth` is 390.

## 2. Files changed

**New**
- `app/core/logic/naming.js`
- `app/shell/file.js`
- `app/shell/file-review.js`
- `tools/make-review-scan.mjs`
- `tools/tests/naming.test.mjs`
- `tools/tests/file-review.test.mjs`
- `data/samples/portfolios-2024-2025-review-30-backup.json`

**Modified**
- `app/core/pdf/read-scan.js`: an optional `onThumbnail` hook.
- `app/index.html`: the File panel's markup.
- `app/shell/shell.js`: paintFile, the Confirm hooks, the scan input and drop target, and the header docs.
- `app/shell/shell.css`: the screen's styles, plus coarse and 640 rules.
- `app/sw.js`: v45 and three files on SHELL.
- `tools/tests/read-scan.test.mjs`: 2 checks.
- `tools/tests/libs.test.mjs`: `shell/file.js` added to IMPORTERS.
- `tools/tests/folder-change.test.mjs`: `shell/file-review.js` listed among the files that write `folderId`. Its `rosterSnapshot()` copies `folderId` into a new object.
- `data/samples/README.md`
- `TESTING.md`

## 3. Decisions the work order did not settle

- **Thumbnails reuse readScan's 50 dpi drawing.** I added an optional `onThumbnail({ page, canvas })` to `read-scan.js` (WO-4.2's file) rather than rendering a second time. There is no extra render and no extra pdf.js canvas: one 80 px canvas per page is kept, about 40 KB each. Existing behaviour is unchanged, and two new tests count the renders and canvases.
- **`expected` for readScan.** It counts the covers printed and not yet filed for the newest print's assignment. On a class tab that means the class's newest print; on All classes, the year's newest. The rule is in `file-review.js expectedCovers()` and is shown in the status line. No earlier work order set it.
- **One scan per year, in page memory.** The scan is judged afresh on every paint, so a folder set on the Roster screen clears a `no_folder` hold without re-reading. A confirmation is keyed by the section's first page and is dropped if that section becomes held.
- **Firm vs soft wording.**
  - Firm: a red ✕ badge, and the sentence starts "Held:".
  - Soft: a gold ⚠ badge, and the sentence starts "Not held:".
- **The class shown on a row.** It is the class of the newest print of this assignment that printed the student; otherwise the first class whose roster has them.
- **Naming.** Pattern `{title} - {last}, {first}[ {suffix}].pdf`, with suffix as a string like `'(2)'` (WO-4.11 should return that form). Characters are replaced like this:

  | Character | Becomes |
  |---|---|
  | `/ \ \|` | `-` |
  | `:` | ` -` |
  | `"` | `'` |
  | `* ? < >` | removed |
  | control characters | a space |

  Trailing dots are trimmed. If there is nothing to name the file by, it throws a TypeError. There is no length cap.
- **Fixture.** It is a vector PDF from the app's own `buildClassPdf()`, not a raster scan. The `unreadable_payload` code is deterministic; `cover_unread` is not used.
- **The page sum is left out.** Stats show pages scanned, sections ready and unresolved, and blank pages. The sentence "ready + unresolved = scanned" is left to WO-4.6.

## 4. Declined temptations, conventions set

- **Declined:**
  - Any assign, move, merge or exclude control (WO-4.8).
  - The `(2)` suffix (WO-4.11).
  - Grouping by assignment and class (WO-4.9).
  - Any memory sentence. WO-4.10 says that if it is trimmed at the Dec 23 review, "the File screen's own work order" adds "Scans of up to about 60 pages have been read on this laptop." I did not add it because the trim is undecided. **The orchestrator should carry this.**
  - A `confirmedSections()` accessor for Phase 5 (I wrote one and then removed it).
  - A spinner.
  - A "covers expected" field the teacher could edit.
- **Conventions set:**
  - Thumbnails are canvases, not `<img>` with blob or data URLs, so there is no address sink.
  - Hooks: `data-review-confirm="<first page>"`, `data-review-confirm-all`, `data-scan-file`, `data-scan-drop`. None are on WRITE_CONTROLS, and a scan drop is allowed in a read-only window.
  - `.scan-drop` and `.scan-file` share the backup and roster rules.
  - The fixture tool pattern: `tools/make-*.mjs` writes into `data/`, and a test imports its plan.

## 5. Draft CHANGELOG entry

```
### Added
- File a scan (WO-4.7): drop or choose a scanned PDF; each page is read on this computer with the page
  being read shown; then the review: held sections first with why (✕ Held), then ready ones by class and
  name, each with its pages as thumbnails (blanks labelled), its file name and its flags (a long section
  ⚠ Not held). Confirm each ready section, or Confirm all ready. Nothing is saved or sent from this screen.
- File naming in the core (`core/logic/naming.js`): "{assignment} - {last}, {first}.pdf", with characters
  a disk cannot hold (/ \ : * ? " < > |) replaced.
- A fictional 30-student fixture for the review: `data/samples/portfolios-2024-2025-review-30-backup.json`
  and `node tools/make-review-scan.mjs`.
```

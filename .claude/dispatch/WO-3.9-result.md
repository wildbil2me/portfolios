# Result: WO-3.9 — Export the chosen tab, kept as the snapshot

The implementer built this on 2026-12-17.
- Nothing is committed or pushed.
- CHANGELOG.md, the dashboard and the work order's Status are untouched.
- **One conflict for the orchestrator:** the work order asks for the roadmap box's route to be corrected, so I edited that one box in `plans/ROADMAP.md`: the route wording only, not ticked. My standing instructions say not to touch ROADMAP.md. If that rule wins, revert that one hunk. The text to apply later is in § 2.
- `plans/work-orders/phase-3-print.md` was already modified (the orchestrator's Status line). I did not touch it.

## 1. Acceptance

1. **🙋 Exporting a non-first tab of a multi-tab Doc on the live site gives a PDF of exactly that tab, opened by the owner.** Not ticked: this line is the owner's.
   - **Built:** `exportTabPdf()` in `app/google/export-tab.js`, by route D, in this order:
     1. sweep leftover copies
     2. `files.copy`, tagged `pfTemp: 1`
     3. `documents.get` on the copy, through WO-3.7's own `listTabs()`
     4. one `batchUpdate` with `deleteTab` for the topmost tab of every unwanted branch
     5. `files.export` as PDF
     6. `files.delete` of the copy, in a `finally`
   - **Node:** `node tools/tests/export-tab.test.mjs` printed 26 `ok` and "all passed".
     - For the fixture's nested `t.a1x`, the calls run in the order `sweep, copy, tabs, trim, export, delete`.
     - The `deleteTab` requests are `t.a2`, `t.b` and `t.c`. The copy at export holds `t.0`, `t.a1` and `t.a1x`.
     - For `t.0`, only `t.0` is left.
   - **Chromium:** headless Playwright against http://localhost:5178, with route interception for `www.googleapis.com` and `docs.googleapis.com`, a fictional roster imported through the UI, a stand-in Picker, and a fake token through `acceptTokenResponse`.
     - The same calls went out in that order.
     - The stand-in recorded the exported tabs as `["t.0","t.a1","t.a1x"]`.
     - The stored snapshot's SHA-256 equals the exported PDF's.
   - **Not shown:** Google's real calls and the PDF opened by a person. That is "At the desk", steps 1–2.

2. **🙋 Afterwards no copy is found in Drive, and after a mid-export close the next export deletes the leftover.** Not ticked: this line is the owner's.
   - **Node:**
     - "the page closed mid-export (the network cut after the copy is made) …": the export answers `network` with `copyDeleted: false`, and one tagged copy is left.
     - The next export's first request is the sweep, and its first DELETE is that leftover, by id, before a new copy is made.
     - An untagged file and a file tagged `pfRole: snapshot` survive.
     - "a refusal after the copy …": trim 500, export 403 and a dropped network each still delete the copy.
     - "a copy another export in this page is still working on is not swept" passes.
   - **Chromium:** a tagged leftover seeded in the stand-in was deleted by the first export, and 0 tagged files were left after three exports.
   - **Not shown:** real Drive. That is steps 4–5, which use Slow 3G and close the page after `copy?fields=id` returns 200.

3. **A body that is not a PDF is refused as `export_not_pdf`.** Ticked.
   - **Node:** "a body that is not a PDF (200 with a sign-in page) …". The export call answered `200 text/html` with a Google sign-in page and returned `{ ok:false, reason:'export_not_pdf', step:'export', copyDeleted:true }` with no bytes.
   - A body that starts `%PDF-` but that pdf-lib cannot read also gives `export_not_pdf` (`detail: 'unreadable'`).
   - **On screen** (`print-export.test.mjs`, and Chromium with the export route answering HTML):
     - The callout reads "Google sent back something that is not a PDF, so nothing was kept. Tap Try again."
     - Nothing is uploaded.
     - Try again then succeeds ("PDF ready: 1 page.", with focus on `#printExportStatus`).

4. **The snapshot is in the "Portfolios — print snapshots" folder, and `snapshots.get` returns the same bytes (SHA-256 compared).** Left `[ ]`: proven only against a stand-in Drive.
   - **Node:** "put: …":
     - The folder is made on first use, named "Portfolios — print snapshots" and tagged `pfRole: snapshots`.
     - The snapshot's `parents` is that folder, and it is tagged `pfRole: snapshot` and `pfSha256`.
     - `get(ref)` returns equal bytes. Its `sha256` equals put's and node:crypto's.
     - "the folder is found by its tag, never its name …": a renamed folder is still used, and an untagged folder with that name is ignored. The query never contains "name".
   - **Chromium** (real `crypto.subtle`, a multipart `Blob` body): the snapshot was in the folder, `pfSha256` matched its bytes and the export, and `createSnapshots(...).get(ref)` in the page returned the same SHA-256.
   - Real Drive is step 2 of "At the desk".

5. **The token goes only in the `Authorization` header, and no address carries a name or student id.** Ticked.
   - `addresses.test.mjs` lists `google/request.js`'s one `fetch`, with all eleven calls written out in the comment. It printed "all passed".
   - `export-tab.test.mjs`, "every call, export and snapshot alike …", runs all eleven steps against the stand-in. Every request has `Authorization: Bearer <token>`, no token or key in the address, and no name, and every address matches the listed shapes.
   - In Chromium, all 25 requests had a Bearer header. The page address stayed `http://localhost:5178/`, and `localStorage` held only the three existing `portfolios_open…` keys.

6. **`node tools/test.mjs` passes.** Ticked.
   - The final run exited 0 and printed "all passed": 49 `ok` lines (the seam check, the manifest check and 47 test files).
   - Conformance printed "0 violations · 1 warning" (the old `mockups/interface.html:96 [SHAPE-01]`) and "PASS".

**Touch:** Chromium at 1024px with `hasTouch` and `isMobile`, where `(pointer: coarse)` matched. Try again was 44px tall, and the export line was 13px. At 1280px and 600px nothing overflowed, and the console was empty in every run (no CSP refusals).

**Do a real export's pages share one `/Resources` dictionary?** I could not see a real export: no Google access was used. The check is built:
- `resourcesShared()` reads the PDF as loaded, before pdf-lib normalizes anything.
- It answers `shared` when two pages resolve to one `/Resources` object (indirect, or inherited from `/Pages`) or one `/Font` object. Otherwise it answers `separate`, or `one_page` for a one-page PDF.
- The Node test confirms all four cases on synthetic PDFs.
- The answer lands on `#printExport`'s `data-resources`, which "At the desk" step 3 reads from the console using a two-page tab.
- If it says `shared`, WO-3.12's first real print must confirm page 2 prints unchanged, as the work order says.

## 2. Files changed

**New**
- `app/google/request.js`: the one `fetch`. The token goes in the header, and each status becomes a named refusal.
- `app/google/export-tab.js`: `exportTabPdf`, `sweepCopies`, `trimPlan`, `findInCopy`, `startsPdf`, `resourcesShared`.
- `app/google/snapshots.js`: `createSnapshots` → `{ put, get }`, and `sha256Hex`.
- `app/shell/print-export.js`: the screen's export, its words, and `chosenSnapshot`.
- `tools/tests/export-tab.test.mjs`: 26 checks, with a stand-in Drive and Docs.
- `tools/tests/print-export.test.mjs`: 20 checks.

**Changed**
- `app/shell/print.js`:
  - New functions: `exportPromptTab`, `retryPromptExport` and `chosenPromptSnapshot` (for WO-3.10 and WO-3.12).
  - The export starts on Choose, and after a tab read lands with a tab already chosen.
  - A fresh pick of a Doc forgets the class's export.
- `app/shell/shell.js`: routes `data-print-export-retry` and adds it to the header table.
- `app/index.html`: `#printExport` inside `#printTabStep` (the status line and two callouts).
- `app/shell/shell.css`: `.print-export`, `.pf-callout-actions`, and a note in the coarse block (nothing new to size).
- `app/sw.js`: `v37` → `v38`, with the four new files in SHELL.
- `app/google/README.md`.
- `docs/core-contract.md`: § 2e rewritten for route D, plus an "As built" note under § 2d.
- `docs/DESIGN.md`: the two per-tab-URL paragraphs now name route D. WO-3.7's brief said this was WO-3.9's to correct.
- `plans/ROADMAP.md`: the box's route only (see the note at the top).
- Tests: `addresses.test.mjs` (the SINKS entry), `libs.test.mjs` (IMPORTERS gains `shell/print-export.js`), `print-prompt.test.mjs` (print.js's import list).
- `TESTING.md`: `### WO-3.9` after WO-3.8.

## 3. Decisions the work order did not settle

- **`exportTabPdf(docId, tabId, { token, PDFLib, tabs, fetch })`.**
  - pdf-lib is passed in, as it is for `core/pdf/`. Without it the call throws, because that is a bug.
  - It is needed to count pages and to give `not_letter`, which uses the stamper's own `LETTER` imported from `core/pdf/stamp.js`. This is the adapter's first import from the core, so there is still one copy of the rule. It never imports the shell.
  - It returns the bytes exactly as Google sent them, never re-saved.
- **Finding the chosen tab in the copy.** By id first. If the copy's ids differ (the spike never said whether they do), it is found by position from the list the shell passes in, checked for the same tree shape. If no list is passed, the original's tabs are read once more. A tab that cannot be found gives `tab_not_found`, and the copy is still deleted.
- **The sweep:**
  - Before every export it lists every file tagged `pfTemp: 1` and deletes each one.
  - It skips copies that another export in the same page is still working on.
  - An export running at the same moment on another device could have its copy swept. That export then fails as `not_found` and can be run again. I did not use an age filter, because one would stop "the next export deletes the leftover" working in the owner's test.
  - A 401 on the sweep stops the export. Any other sweep failure does not.
- **No `supportsAllDrives`.** I kept the spike's exact calls. A Doc in a shared drive therefore fails at the copy with 404, and the screen says it may be in a shared drive. I did not opt in because permanently deleting a copy in a shared drive needs organizer rights, so a teacher without them would leave a copy behind on every export.
- **Snapshot API shape.** It follows § 4's errors-as-values rule rather than § 2d's sketch:
  - `put(bytes, { name })` → `{ ok, ref, sha256, folder }` or `{ ok:false, reason, step }`.
  - `get(ref)` → `{ ok, bytes, sha256 }` or a refusal.
  - I added an "As built" note to § 2d. The owner approved the § 2e rewrite; this § 2d note goes beyond that, so it is flagged here for the owner.
- **The folder.** It is found with `appProperties has {pfRole=snapshots}`, `mimeType` folder and `trashed=false`, ordered by `createdTime`, oldest first. If two devices race, the oldest folder wins. A trashed folder is replaced, and a folder deleted for good is found or made again once.
- **The snapshot is uploaded on every successful export**, because the brief says this work order "makes and keeps a snapshot".
  - The cost: a tab exported and never printed leaves one PDF in the folder. The same bytes within a session are uploaded once.
  - WO-3.12 may want to upload only at confirm. That would be a change to this decision.
- **Snapshot name.** The file is named `<Doc name> — <tab title>.pdf`. These are the teacher's names, sent in the upload body, never in an address.
- **Upload failure counts as an export failure.** The screen says "a tab is printed only from a kept copy".
- **Tokens.**
  - The automatic export uses `accessToken()`, and with no token it fails at once without loading the libraries.
  - **Try again** (a new control) calls `ensureToken(CLIENT_ID)` first, before any await, so an expired hour costs one sign-in.
  - A 401 calls `refused()`.
  - Try again is not on `WRITE_CONTROLS`: it writes to Drive, never to the year document.
- **Picking a Doc again forgets the class's export,** so it re-exports. The Doc may have been edited.
- **The `/Resources` answer is exposed as `data-resources`** on `#printExport`, so the owner's run can read it. It is never shown to a teacher.

## 4. Out-of-scope temptations declined, and conventions set

**Declined**
- Removing `docs.google.com` from `connect-src` (named Out of scope).
- Dedupe by searching Drive for a matching `pfSha256`: it would put a hash in a query string.
- A "Delete leftover copies" button: the sweep on the next export already does this job.
- `supportsAllDrives`.
- Recording anything in the year document.
- `app/spike/tab-export/`: left as is.
- The Print screen's "Next, not built yet" line: left as is. It never named the export, so there was nothing to remove.

**Conventions set**
- Every Google call in `app/google/` goes through `request.js` `request(send, token, method, url, opts)`, so the token's place and the status-to-refusal mapping are written once. `addresses.test.mjs` lists that one sink with every address shape it is given. `export-tab.test.mjs` holds each real request to those shapes.
- App-made Drive files are tagged with `appProperties`: `pfTemp: 1` (temporary copies), `pfRole: snapshots` (the folder), and `pfRole: snapshot` plus `pfSha256` (each snapshot).
- A refusal from the adapter carries `step`, naming the call that refused.
- A failure callout with an action holds its button in `.pf-callout-actions`, inside the callout's text column.

## 5. Draft CHANGELOG entry

```
### Added
- Print: the chosen tab is exported as a PDF and kept as the print's snapshot (WO-3.9). As soon as a tab
  is chosen (or by itself for a one-tab Doc), the Doc is copied, every other tab deleted from the copy,
  the copy exported with Drive and then deleted (route D, `app/google/export-tab.js`); the screen says it
  takes a few seconds, then shows the page count. A body that is not a PDF is refused (`export_not_pdf`),
  and so is a page off US Letter. Every temporary copy is tagged and the next export deletes any left
  behind, on any device. The PDF is kept in an app-made "Portfolios — print snapshots" Drive folder, found
  by its tag, with its SHA-256 (`app/google/snapshots.js`), so a reprint is byte-identical. A nested tab
  says its PDF holds its parents' own text. Failures say why, with Try again. Service worker cache
  `portfolios-shell-v38`.

### Changed
- core-contract.md § 2e, DESIGN.md and the roadmap box name route D for the tab export, not the per-tab
  docs.google.com URL the Content Security Policy refuses.
```

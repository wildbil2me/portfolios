**PASS WITH MANUAL CHECKS**

You have 2 things to run: the copier line, and one risk to watch for at the desk. Everything else is verified, there is no ❌, the tests are green, and nothing was committed. Work order read fresh from `c:\dev\portfolios\plans\work-orders\phase-3-print.md` (lines 506–565).

## Owner's checklist (laptop, Chrome)
1. **At the copier (the 🙋 line):** follow `TESTING.md` § WO-3.12 "At the copier" on the live site. Print one real class duplex on the school copier. Every cover sheet should be on the front of its own sheet. Check one sheet by eye against its student. The page-2 half of this line does not apply: TESTING.md § WO-3.9 recorded `separate` from the owner on 2026-12-17.
2. **At the desk, step 3: does the PDF actually show?** Tap Open to print and look for a PDF viewer with every page, not a blank or "blocked" tab. Here is the risk:
   - `app/_headers` sets `object-src 'none'`.
   - A `blob:` page opened by `window.open` takes on the opener's Content Security Policy.
   - Some Chrome versions have refused the built-in PDF viewer under that rule.
   - Headless Chromium has no PDF viewer, so neither the implementer's Playwright run nor mine could see it. I confirmed only that a `blob:` PDF tab opens with no console error.
   - If the tab is blank, look in its console for an `object-src` refusal.

## Acceptance list
1. ✅ **Making the PDF writes nothing; I printed it saves once.** I ran `node tools/test.mjs` (exit 0) and `node tools/tests/print-record.test.mjs` (exit 0, 30 ok, "all passed").
   - "Make the PDF … writes nothing": `assertNoWrite` compares the open document, `rev`, the stored record and the backend's write count.
   - "I printed it … in ONE save": writes +1, `rev` +1, one print and one assignment in the same stored write.
   - Code: `print-confirm.js:372-380`. The assignment is added inside the core's own `store.core.update`.
2. ✅ **The record has every field.** `print-record.js:80-92` matches the data-model.md block (lines 39–52): id, at, assignmentId, classId, docId, tabs, pages, padded (only when true), snapshot, sha256, and copies as `{studentId}`. The tests check this both in the core and on the screen's own record: copies `H2N5ZC, H2N5ZC, D9F6GJ` (a +1 counts as a sheet), pages 3, padded true from the real `buildClassPdf`, no `reprintOf`.
3. ✅ **No upload until I printed it; same bytes kept once.**
   - `print-export.js` no longer imports `createSnapshots` (diff checked).
   - `snapshots.js` `findSame()` searches Drive by tag and SHA-256, keeps only matches in the folder, of the same size and not trashed, and reuses one with `reused: true`.
   - Tests: "leaving the screen … uploads nothing", and "two confirmed prints … in two separate loads … keep ONE file". The second load uses a fresh module instance (`?second-load`) and a fresh snapshot store; the second save searched and did not upload.
4. ✅ **A failed upload records nothing and offers Try again.** Test "a snapshot upload that fails …": a 500 leaves `rev` and the stored record unchanged, the danger callout shows Try again (`data-print-record-retry`, which is on `WRITE_CONTROLS`, `edit-strip.js:45`). A failed sign-in and a refused search also record nothing.
5. ✅ **A failed preflight offers no way to print.** `print-confirm.js:327` and `paintConfirm` hide Open and Done. The test checks that the student and page are named, that `openPdf` returns null and that confirming returns null with nothing written.
6. ✅ **A `block` verdict stops printing.** `printGate` (`print-confirm.js:95`) refuses it, and so does `makePdf`. The test checks the button is disabled and the red ✕ footprint callout stays; `warn` and `unchecked` produce `ready`.
7. ✅ **A printed student's id is locked.** Test "after printing …": Theo, never printed before, is in `idsOnPaper`, `describeIdEdit` says locked, and `editStudentId` refuses with `on_paper`.
8. ✅ **The `blob:` address carries no name or id.** `addresses.test.mjs` lists `shell/print-confirm.js` `window.open(url, '_blank')` with its reason, and the suite passes. The test also asserts no id, name, assignment id or class id appears in the address.
9. 🙋 **Real copier print.** I established the code path and the TESTING.md steps; the paper itself needs the owner (checklist item 1).
10. ✅ **Tests and conformance.** Both pass (see the mechanical pass).

## Mechanical pass
- `node tools/test.mjs`: printed "ok check-core.mjs: 13 file(s) under app/core/", "ok no dependency manifest outside .git/ (ARCH-10)", 50 `ok tools/tests/*.test.mjs` lines including `print-record.test.mjs`, then "all passed". Exit 0.
- Conformance: printed "0 violations · 1 warning" (the existing `mockups/interface.html:96 [SHAPE-01]`) and "PASS — 0 violations across 1 app".
- `git status --short`: 20 modified and 6 untracked files, all from this work order. `git log -1` is still `2ac5ea4`, the brief's starting commit, so nothing was committed or pushed.
- Standing sweep, all clean:
  - no `package.json` or `deno.json`
  - no `prefers-color-scheme`, `data-theme` or `var(--` added; the new `.pf-callout-positive` colours match `tokens.json accent.positive`
  - no new `localStorage` use
  - `print-record.js` imports nothing
  - no `.env` touched; no new data under `data/samples/`
  - the phase file was changed only on its status line, with no Acceptance boxes ticked
  - ROADMAP was not touched
  - in TESTING.md the 🙋 line is unticked; the other lines are ticked with evidence, as in WO-3.11's section
- Browser: I served on localhost. The first load came from the old service-worker cache; after a reload it ran the v41 shell, CSP header present. The Print step is in the page, hidden with no Doc chosen, and the note now reads "Next, not built yet: reprinting the sheets of chosen students. …". The only console line was the old `apple-mobile-web-app-capable` warning. I did not drive Make the PDF in the browser: that needs Google stand-ins. That path is covered by the Node tests, which run the real shell modules, the real store and the real `buildClassPdf`. I stopped the server afterwards.

## Fixture assumption
- **Id lock:** a bug would be invisible if every printed student was already locked. The test uses Theo, never printed before, so it would show.
- **Snapshot reuse:** a bug would be invisible if the stand-in Drive answered every search with every file. It filters by `pfSha256` and trashed (`fake-google.mjs:115-121`). `export-tab.test.mjs` adds the cases where reuse must not happen: other bytes, trashed, outside the folder, another size.
- **Assignment:** the new-Doc case and the existing-assignment case (no duplicate) are both tested.
- **`padded` gap (minor):** the screen-level test uses only a 3-page prompt, so padded is always true there. The even-page case is tested only in the core unit test. A pass-through bug for even pages on the screen would be invisible, but the code passes `built.padded` straight through, so the risk is low.

## Observations (not failures)
- **The SHA-256 goes in a web address.** The search sends the prompt's SHA-256 in a query string to `www.googleapis.com` (`snapshots.js:126`). CLAUDE.md says "the one thing an address may carry is a Google resource id". This value is a digest of the teacher's own unstamped prompt, not a student's name or id or a token. The work order requires the search, the value goes only to Google, and `addresses.test.mjs` lists it with that reason. Owner's call whether the CLAUDE.md wording should mention it.
- **Out of scope respected.** Nothing writes `reprintOf`. The extras support the deliverables: a read-only refusal, pop-up-blocked wording, the positive callout tone, and the stand-in Drive moved to `tools/tests/lib/fake-google.mjs`.

## Files inspected (all under `c:\dev\portfolios\`)
- `app\core\logic\print-record.js`, `app\shell\print-confirm.js`, `app\shell\print.js`, `app\shell\print-export.js`, `app\shell\shell.js`, `app\shell\edit-strip.js`, `app\shell\shell.css`, `app\index.html`, `app\sw.js`, `app\_headers`
- `app\google\snapshots.js`, `app\google\README.md`, `docs\core-contract.md`, `docs\data-model.md`
- `tools\tests\print-record.test.mjs`, `tools\tests\lib\fake-google.mjs`, `tools\tests\export-tab.test.mjs` (grep), `tools\tests\addresses.test.mjs`
- `TESTING.md`, `.claude\dispatch\WO-3.12-brief.md`, `plans\work-orders\run-order.md`

## What comes next
Row 24 of `plans/work-orders/run-order.md` is WO-4.2, "Read every page: crop, then deep pass". It depends only on WO-4.1, which is ✅ DONE 2026-12-16, so it is unblocked and does not wait on WO-3.12's copier check. WO-3.12 itself stays open until the owner runs the checks above.

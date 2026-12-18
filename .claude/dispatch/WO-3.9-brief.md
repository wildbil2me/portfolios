# Brief: WO-3.9 — Export the chosen tab, kept as the snapshot

Written by the wo-orchestrator on 2026-12-17, run as `/wo next`: row 20 of `plans/work-orders/run-order.md`,
the first `⬜ NOT STARTED` row whose dependencies are all `✅ DONE` (WO-3.7, done 2026-12-17). No earlier
row was skipped as blocked. (Row 8, WO-2.2, is `🔨 IN PROGRESS` with a hand-run line owed, not a dispatch
candidate.)

## 1. The work order, quoted in full from `plans/work-orders/phase-3-print.md`

## WO-3.9 — Export the chosen tab, kept as the snapshot

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · **Depends on** WO-3.7
**Closes roadmap** Phase 3 → "Export the chosen tab once — `fetch`
`docs.google.com/document/d/<id>/export?format=pdf&tab=<tabId>` with the token in the `Authorization`
header, never in the URL (Phase 0 spike) — and check the body is a PDF, not a 200 sign-in page; **keep that
PDF as the snapshot** so a reprint is byte-identical (rubricPrint §7, §13)." *(This work order rewrites the
box's route to D, below; the rest of the box stands.)*

**Why it exists.** The prompt is exported once per print job, and those exact bytes are kept, so a lost
sheet reprinted in March is the sheet printed in December even if the Doc was edited since (rubricPrint §7).
The route changed after the box was written: under the Content Security Policy only route D works without
widening it (spike-tab-export.md § Decision).

**Reference.** spike-tab-export.md (route D's calls, and its trap: "HTTP 200 is not success"); core-contract.md
§ 2d (the snapshot store) and § 2e (the adapter), decision 1 (snapshots in an app-created Drive folder).

**Deliverables**
- `exportTabPdf(docId, tabId)` in `app/google/`, by route D: `files.copy` → `documents.get` on the copy →
  `batchUpdate` `deleteTab` for every tab but the chosen one and its parents → `files.export` as PDF →
  delete the copy. → the bytes, or `export_not_pdf` (the body does not start `%PDF-`), `not_letter`, or a
  named Google refusal.
- **No copy is ever left behind.** Each copy is tagged with `appProperties` (`pfTemp: 1`) when made; the copy
  is deleted in a `finally`; and on the next export, any app-made file still carrying the tag is deleted
  first. A tag on the file, not a list in browser storage, so a crash on one device is swept from another.
- `snapshots.put(bytes)` and `snapshots.get(ref)` in `app/google/`: upload into one app-created folder,
  "Portfolios — print snapshots", found by an `appProperties` tag and created on first use; → the Drive file
  id as `ref`. The SHA-256 is computed in the page (`crypto.subtle`).
- core-contract.md § 2e rewritten for route D, and the roadmap box's route corrected (the owner approves
  both by approving this work order).
- On the Print screen: the export runs when the tab is chosen, says it takes a few seconds, and shows the
  page count.
- **Check whether a real export's pages share one `/Resources` dictionary**, and say so in the result.
  *(Added 2026-12-15, from WO-3.3's verdict.)* If they do, pdf-lib adds the stamp's fonts to page 2's font
  list as well: page 2 still prints the same, but WO-3.3's "a later page copied out alone gives the same
  bytes" no longer holds. If they share, WO-3.12's first real print confirms page 2 prints unchanged.

**Out of scope**
- Removing `docs.google.com` from `connect-src` now that nothing fetches it: a separate, recorded change.

**Acceptance**
- [ ] 🙋 On the live site, exporting a non-first tab of a multi-tab Doc gives a PDF of exactly that tab,
      opened and checked by the owner.
- [ ] 🙋 Afterwards, a Drive search finds no copy of the Doc; with the page closed mid-export (the network
      cut after the copy is made), the next export deletes the leftover copy.
- [ ] A body that is not a PDF is refused as `export_not_pdf` (a test with a fake fetch answering 200 with HTML).
- [ ] The snapshot is in the "Portfolios — print snapshots" folder, and `snapshots.get` returns the same
      bytes (SHA-256 compared).
- [ ] Every Google call carries the token only in the `Authorization` header, and no address carries a name
      or student id (`addresses.test.mjs` lists each new call).
- [ ] `node tools/test.mjs` passes.

**Traps**
- **A nested chosen tab keeps its parents' own content**: a parent cannot be deleted without its children.
  Say so on screen when the chosen tab is nested; do not try to cut the parent's text.
- **`files.delete` is permanent** (no trash). It is called only on files this export made and tagged.
- **The snapshots folder is found by its tag, never by its name.** A teacher may rename it.

---


The phase file's own rules apply too (`plans/work-orders/phase-3-print.md`, top of file): in particular
**"The export route is D"** (copy, delete other tabs from the copy, export with Drive, delete the copy;
the per-tab URL is refused by the CSP and the owner chose not to widen it), **US Letter only**, and
**"Nothing is recorded as printed until a preflight has passed and the teacher has confirmed printing"**:
this work order makes and keeps a snapshot; it records no print.

## 2. Read first

- `CLAUDE.md` (all of it: the seam rules, no student data in any address, the CSP, `ARCH-10`).
- `docs/spike-tab-export.md`: route D's calls, the "HTTP 200 is not success" trap, and § Decision.
- `docs/core-contract.md` § 1–3, especially § 2d (the snapshot store) and § 2e (the adapter), and
  decision 1 (snapshots in an app-created Drive folder). § 2e is rewritten by this work order.
- `docs/data-model.md` § Prints (what a snapshot ref is to the record).
- `docs/qr-spec.md` (Letter, and the stamp area this snapshot will later be stamped in).
- `docs/libraries.md` (if pdf-lib is used to count pages or read `/Resources`: how libraries are handed in).
- `docs/spike-folder-access.md` (`drive.file` is the only Drive scope).
- `plans/ROADMAP.md` Phase 3: the box quoted under **Closes roadmap**, whose route this work order corrects.
- rubricPrint's `c:\dev\hwg-rubricPrint\docs\decisions.md` §7 and §13 (the snapshot, and byte-identical
  reprints).
- The code this builds on: `app/google/list-tabs.js` and `app/google/README.md` (the adapter's first
  file, WO-3.7), `app/shell/print.js`, `app/shell/print-tabs.js` (the tab step, `chosenPromptTab()`),
  `app/shell/auth.js` (the token), `app/shell/picker.js`, `app/core/pdf/stamp.js` (`LETTER`),
  `tools/tests/addresses.test.mjs`, `tools/tests/headers.test.mjs`, `app/_headers`, `app/sw.js`.
- `.claude/dispatch/WO-3.7-result.md` and `WO-3.8-result.md` for how the last two Print-screen work
  orders tested Google calls (fake fetch in Node; Playwright with route interception in a browser).

## 3. The state it starts from

- Last commit: `e4ebcbf WO-3.8: done — the assignment, live site passes` (2026-12-17). The tree is clean.
- WO-3.6 (choose the prompt Doc via the Picker), WO-3.7 (the Doc's tabs: `listTabs()`/`flattenTabs()` in
  `app/google/list-tabs.js`, the tab step in `app/shell/print-tabs.js`, A4 and other non-Letter tabs
  refused with `not_letter` through `tabRefusal()`) and WO-3.8 (the assignment, `app/shell/print-assignment.js`)
  are done. The Print screen's "Next, not built yet" line in `app/index.html` names what remains; this work
  order removes its part from it.
- `app/google/` holds only `list-tabs.js` and its README: `exportTabPdf` and `snapshots` are new there.
- `app/sw.js` cache is `portfolios-shell-v37`. Any new or changed shell file means bumping it and listing
  new files in `SHELL`.
- `tools/tests/addresses.test.mjs` lists every place in `app/` that sends or navigates to an address; each
  new Drive/Docs call must be listed there with why it carries no name or student id (Drive file ids in
  Google's own API paths are the one allowed exception, per CLAUDE.md).
- `docs.google.com` in `connect-src` stays as it is (Out of scope).

## 4. Standing constraints

- Buildless: no `package.json`, no dependency, no bundler, no framework. Libraries only as `ARCH-10`
  allows, recorded in `docs/libraries.md` in the same change.
- The core never imports a shell, a roster source, a store or a library path (`docs/core-contract.md`).
  `node tools/test.mjs` passes before you report.
- Every visible element from the style book in `design/`, and the conformance check passes with 0 violations.
- No student data in the repo, `localStorage` or any web address. Fictional fixtures in `data/samples/` only.
- Never read, create or check for a `.env` file.
- Honor **Out of scope** literally.
- No `git commit` or `git push`.

## 5. Where to report

- Your report: `.claude/dispatch/WO-3.9-result.md`. Mark each Acceptance line with what you ran and what
  it printed; the two 🙋 lines are the owner's, on the live site: build for them and write their steps,
  never tick them. Say in the result whether a real export's pages share one `/Resources` dictionary
  (a Deliverable); if you cannot see a real export, say so plainly and say how the owner's run will tell.
- `TESTING.md`: add `### WO-3.9 — Export the chosen tab, kept as the snapshot` under
  `## Phase 3 — Print cover sheets`, after `### WO-3.8 — The assignment`, with its "At the desk" steps
  for the two 🙋 lines (device and browser named).

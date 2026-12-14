# Brief — WO-1.12, Import from a Planbook year backup

Dispatched 2026-12-14 by the wo-orchestrator. Build exactly this work order, then report.

## 1. The work order, quoted in full from `plans/work-orders/phase-1-shell-store-roster.md`

> ## WO-1.12 — Import from a Planbook year backup
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · **Depends on** WO-1.11
> **Closes roadmap** Phase 1 → "**Planbook year backup, the second import route**…"
>
> **Why it exists.** It keeps Planbook's `s_…` ids, so a teacher who later moves a class to the module
> reconciles instead of starting over (DESIGN.md § The standalone's roster). A Planbook backup also carries
> IEP/504, medical and guardian data, which **must never enter the standalone's store** (rubricPrint §18).
>
> **Reference:** rubricPrint §18 and §27 and its Planbook reader; the fictional sample at
> `c:\dev\hwg-rubricPrint\data\planbook-sample-backup.json`; Planbook's `docs/data-model.md`.
>
> **Deliverables**
> - Recognise a Planbook backup by its shape (rubricPrint's detection order: our own format first).
> - Offer its non-archived classes; import the chosen ones through WO-1.11's reconcile path.
> - **Copy field by field, only**: class id and name; student id, first and last name, with `idFrom:
>   "planbook"`. Never a spread or a deep copy of a Planbook student.
> - A roster id with no matching student is refused by name.
>
> **Acceptance**
> - [ ] The fictional sample imports, and its classes and students appear with their `s_…` ids.
> - [ ] **After import, the year document contains none of the sample's sensitive fields**: no `supports`,
>       `guardians`, `medical`, `email`, `phone` or `notes` anywhere. Checked by a test that searches the
>       saved JSON, not by reading the code.
> - [ ] A roster id with no student is refused with the id named, and nothing is saved.
> - [ ] Re-importing the same backup reconciles (WO-1.11) and changes nothing.
>
> **Traps** — A Planbook backup is also a year document with `schemaVersion`, `year`, `classes` and
> `students`, so it can pass a loose check for our own format. Detect our own format first, by `docId` and the
> absence of Planbook-only keys (rubricPrint §26's detection-order lesson).

The work order has no **Out of scope** section. Treat the Deliverables as the boundary: no class renaming,
no add-a-class or add-a-student by hand (that is WO-1.13), no change to WO-1.6's store timing, and no
reading of any Planbook field beyond the ones the Deliverables name.

## 2. Read first

1. `CLAUDE.md` (root), in full; especially § Student data stays out of the repo, § Content Security Policy,
   and § Design.
2. `docs/DESIGN.md` § Direction and § The standalone's roster.
3. `docs/core-contract.md`, `docs/data-model.md` (§ The standalone's year document), `docs/qr-spec.md` § 1.
4. `plans/ROADMAP.md` Phase 1, the box this closes (line ~256): "**Planbook year backup, the second import
   route** … non-archived classes offered, a roster id with no student refused, and **only** class and
   student ids and names copied — accommodations, medical, guardian and grade data never read into the
   store (rubricPrint §18)."
5. rubricPrint, `c:\dev\hwg-rubricPrint\docs\decisions.md`: § 18 "A Planbook year backup is a third roster
   source", § 26 "Import replaces a whole year…" (the detection-order lesson), § 27 "A Planbook backup
   creates classes…". Its Planbook reader is in `c:\dev\hwg-rubricPrint\app\year.js` (and its use in
   `app\app.js`). Lift its detection and field-by-field copy where it fits.
6. The fictional sample: `c:\dev\hwg-rubricPrint\data\planbook-sample-backup.json`. If a fixture is needed
   in this repo, copy or cut it down into `data/samples/` (fictional only) and list it in
   `data/samples/README.md`.
7. Planbook's `docs/data-model.md`: `https://raw.githubusercontent.com/wildbil2me/planbook/main/docs/data-model.md`
   (public; read it for the shape of a class, its roster and an archived class).
8. `design/RULES.md` for any new visible element (dialog, list of classes to choose, buttons).

## 3. The state it starts from

- Last commit: `74b3e57 WO-1.14: corrections from the WO-1.10 and WO-1.11 verdicts`. Tree clean.
- **WO-1.11's reconcile path** is `app/shell/roster-reconcile.js`: `planReconcile(doc, classId, rows)` and
  `applyReconcile(doc, plan, opts)`. `opts.idFrom` already documents `'planbook'` for this work order
  (`roster-reconcile.js:129-139`). Use it; do not write a second reconcile.
- **The class-name rule** is `app/shell/class-name.js` (`classNameKey`, `sameClassName`, `classesNamed`),
  from WO-1.11. Any class-name comparison goes through it, never a second copy.
- **The CSV import** (WO-1.9, WO-1.11, WO-1.14) is `app/shell/roster-csv.js` (`planImport`, `buildImport`,
  `importRoster`) and the Roster screen `app/shell/roster.js` with its import dialog in `app/index.html`.
  The Planbook import is the second route into the same screen; match its proposal-then-confirm pattern
  (nothing saved before confirm).
- **The id rules** (WO-1.8): `app/core/logic/ids.js` and `app/shell/ids.js`. A Planbook `s_…` id must still
  pass qr-spec.md § 1; one that doesn't is refused by name, not mangled.
- **Restore already recognises a Planbook backup** (WO-1.7): `app/shell/backup-file.js`
  `looksLikePlanbookBackup()` and `isPortfoliosDocument()`, ~line 170. Its refusal message says the
  Planbook import on the Roster screen "is not built yet". Reuse that detection (one rule, not two), and
  update that sentence to point at the import now that it exists. `data/samples/planbook-shaped-backup.json`
  is the restore-refusal fixture; keep its test passing.
- `idFrom: "planbook"` is already understood by WO-1.10's id editor (`roster-id-edit.js`, the Planbook
  warning) and labelled "From Planbook" in `roster.js:104`.
- `tools/tests/html-ids.test.mjs` (WO-1.14) fails on any duplicate `id` in `app/index.html`.
- `tools/tests/addresses.test.mjs` fails on any new place that sends or navigates to an address; reading a
  local file the teacher picks needs no address.
- Known and out of scope (from WO-1.11's verdict): the lost import on reload within the store's 800 ms
  save delay; a no-id file that also renames a class (WO-1.13).
- Bump the shell cache version (service worker) if you change any cached file, as previous work orders did.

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

- Your report: `.claude/dispatch/WO-1.12-result.md` — what you built, file by file; each Acceptance line
  with the command or file that shows it; what you decided and why; what you were tempted to add and left
  out; anything you found broken outside this work order.
- `TESTING.md`: add `### WO-1.12 — Import from a Planbook year backup` under `## Phase 1 — Shell, store,
  roster import`, after the WO-1.14 section, with the hand-run steps (device and browser named).
- `CHANGELOG.md`: leave it to the orchestrator unless the house pattern has the implementer add the entry.

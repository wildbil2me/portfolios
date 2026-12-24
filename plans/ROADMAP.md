# Portfolios — Roadmap

Goal: take a class stack from paper to each student's Drive portfolio with no hand-sorting, and never put
one student's work where another student can see it — **as a standalone app any teacher can use, and as a
Planbook module.**

The arc: **load the class → print a coded cover sheet per student → scan the stack → split it by the codes
→ review → file each student's pages into their portfolio folder → know who still owes work → the same core
inside Planbook, tied to its gradebook.**

Both forms are permanent: **one core, two shells** ([`../docs/DESIGN.md`](../docs/DESIGN.md) § Direction).
The standalone reads a CSV; the module reads Planbook. The core is built and proven in the standalone first.

Decisions borrowed from hwg-rubricPrint are cited as "rubricPrint §n" (its `docs/decisions.md`). Format and
discipline follow Planbook's `plans/ROADMAP.md`, because half of this ships inside Planbook.

---

## Work orders

Each phase is cut into work orders in [`work-orders/`](work-orders/) **when the phase opens**, not before —
a work order written two phases early describes a codebase that does not exist yet. A work order says how
the work is cut, its dependencies, and testable acceptance lines; this roadmap says what and why.

Phase 7's work orders live in **Planbook's** `plans/work-orders/`, under Planbook's process.

**They are run by a three-agent pipeline** (`/wo <id>`): an orchestrator, an implementer, and a read-only
verifier that reads the work cold. It is Planbook's, streamlined: [`work-orders/README.md`](work-orders/README.md)
§ The pipeline. *(Phase 1's work orders, 2026-12-13: [`work-orders/phase-1-shell-store-roster.md`](work-orders/phase-1-shell-store-roster.md);
Phases 2–5's, 2026-12-15, written together for the Dec 23 review (the owner's call):
[`phase-2-signin-folders.md`](work-orders/phase-2-signin-folders.md),
[`phase-3-print.md`](work-orders/phase-3-print.md),
[`phase-4-split-review.md`](work-orders/phase-4-split-review.md),
[`phase-5-file-to-drive.md`](work-orders/phase-5-file-to-drive.md), run in the one order set in
[`run-order.md`](work-orders/run-order.md);
the Ship 1 gate: [`work-orders/gates.md`](work-orders/gates.md).)*

A work order that contradicts this roadmap is wrong. Keep both ticked together.

---

## Maintenance protocol — read before working a phase

1. Tick the box (`- [ ]` → `- [x]`) when the work lands **and** its `TESTING.md` items pass.
2. Append an *(italic paren note)* whenever the outcome differed from what the plan predicted.
3. Update the phase's row in the dashboard.
4. Add a `CHANGELOG.md` entry under `## [Unreleased]`.
5. **If the work changed what a cold reader needs to know, update `CLAUDE.md` in the same sitting.**
   (Planbook added this step after nine days of a briefing that still said "no app code exists yet".)

**Do not tick a box for work that is written but unverified.** Written-but-unproven is still `- [ ]`.

**Status vocabulary** (Planbook's): `⬜ NOT STARTED` · `🔨 IN PROGRESS` · `✅ DONE — <date>` ·
`🚧 BLOCKED` · `🔒 GATED — <what it waits for>` · `🚫 STRUCK — <date>` · `⏳ DEFERRED — <date>`

🚩 marks a **first-filing blocker** — it must work before a real class's work is filed into real folders.

---

## Progress dashboard

| Phase | What | Status | Progress |
|---|---|---|---|
| 0 | Architecture, decisions, spikes | ✅ DONE — 2026-12-13 | 15/15 `[██████████] 100%` |
| 1 | Shell, store, roster import | ✅ DONE — 2026-12-15 | 16/16 `[██████████] 100%` |
| 2 | Google sign-in & portfolio folders | 🔨 IN PROGRESS | 6/7 `[█████████░] 86%` |
| 3 | Print cover sheets | ✅ DONE — 2026-12-21 | 10/10 `[██████████] 100%` |
| 4 | Split & review a scan | ✅ DONE — 2026-12-23 | 10/10 `[██████████] 100%` |
| 5 | File to Drive | 🔨 IN PROGRESS | 6/9 `[███████░░░] 67%` |
| 6 | Assignments & make-up | ⬜ NOT STARTED | 0/9 `[░░░░░░░░░░] 0%` |
| 7 | The Planbook module | 🔒 GATED — Ship 2 delivered and in use | 0/9 `[░░░░░░░░░░] 0%` |
| 8 | Ready for other teachers | ⬜ NOT STARTED | 0/9 `[░░░░░░░░░░] 0%` |
| | | **Overall** | **63/94 `[███████░░░] 67%`** |

*This table is maintained by hand (protocol step 3). Recount rather than trust it.*

---

## Delivery plan

| Ship | By | What must work | Form | Phases |
|---|---|---|---|---|
| **Ship 1 — First class filed** 🚩 | **Jan 8, 2027** (code ready Jan 3) | One real class, one homework assignment: print the covers, scan the stack, review, file into the real folders, every page accounted for | Standalone | 0–5 |
| **Ship 2 — The year** | **Feb 3, 2027** | Every class, every assignment: the Assignments screen, make-up list, single-sheet reprints, all-classes view | Standalone | 6 |
| **Ship 3 — Planbook module** | **Mar 3, 2027** | The same core inside Planbook, reading its classes and tied to its gradebook | Module | 7 |
| **Ship 4 — Other teachers** | *set at the Dec 23 review* | A stranger sets up the standalone unaided and files a class: verified sign-in, privacy policy, FERPA document, first-run guidance | Standalone | 8 |

Dates set by the owner on 2026-12-13: a month apart from Jan 3. **Revisit on Dec 23, 2026** — about
halfway to Ship 1 — against this dashboard, and move a date or cut scope then rather than discovering it on
Jan 2. *(Gate checklists, as Planbook's `work-orders/gates.md` keeps, are written when Phase 1 opens.)*

*(**The Dec 23 review, 2026-12-23, the owner:** Ship 1 moves from Jan 3 to **Jan 8, 2027**. The code is still due
Jan 3, but the Ship 1 run (WO-5.10) needs a real class to be handed the coded sheets, and the class next meets
on Jan 4. Nothing more is cut: WO-5.8 (progress and resume) stays in and is the first to go if the code runs
late. WO-5.11 was added: it switches filing on for the live site, which no work order did. Ships 2 and 3 keep
their dates. Ship 4's date was not set.)*

*(**Later on 2026-12-23, the owner:** WO-5.8 is no longer the first to go. Without it, a scan chosen again after a
dropped run files its filed sections twice, into folders the students can see. Its lock on filed sections stays in
Ship 1, and it runs before WO-5.9; only its progress display can be cut.)*

**Ship 1 is the tight one.** Phases 0–5 are 68 of the 94 boxes, in three weeks that include the winter
break — and Phase 0 grew by six on 2026-12-13, two of them 🚩. If the Dec 23 review shows it slipping, the candidates to defer past Ship 1 are the ones without a 🚩:
the Planbook-backup import (CSV alone is enough for one class), the class made by hand (WO-1.13, added
2026-12-14), tab listing for one-tab Docs, mixed classes
in one scan, and the per-file progress display (WO-5.8; its resume stays, 2026-12-23).

*(Phase 7 was gated on "Ship 2 surviving a term" until the dates were set; a month between Ship 2 and
Ship 3 cannot hold a term, so the gate became "Ship 2 delivered and in use". The argument for proving the
core in the standalone first stands; the length of the proof is what the dates shortened.)*

**Rollout is laddered** (rubricPrint, Known limits): homework first, where a mis-file costs little and is
caught the same day; major assessments only after a few clean runs.

### The risk, stated plainly

**The folders are shared with the students.** A filed PDF is visible to its student the moment it lands, so
a mis-filed section is not an inconvenience — **it shows one student another student's graded work.** Three
things make that acceptable rather than reckless, and all three are load-bearing:

1. **Nothing is filed without the review screen**, and anything the app is unsure of is quarantined as
   unresolved rather than filed (rubricPrint §6, §28). Filing is a human act, every time.
2. **The join is the student id in the code, never a guess** (rubricPrint §3, §15), and the folder is
   looked up from a mapping the teacher confirmed once (Phase 2).
3. **The paper is the fallback.** Keep the stack and the scan until the filed copies have been checked
   (rubricPrint §17). If a run looks wrong, nothing has been lost but time.

The second risk is quieter: **writing into a folder the app cannot see is not documented by Google**
([`../docs/spike-folder-access.md`](../docs/spike-folder-access.md)). If it is ever tightened, uploads fail.
That failure must be loud and per student, with "pick this folder" as the fix — never a silent skip.

The third is structural: **two forms means two places the core can drift.** It stays one core only if it
never reaches into a shell and only one copy is ever edited (Cross-cutting rules, below).

---

## Order of work

**0 → 1 → 2 → 3 → 4 → 5 → 6**, then **7** when its gate opens, then **8**.

**Contract before code.** The core/shell contract is written in Phase 0, so the first line of core code is
already on the right side of the seam. A seam drawn after the fact is drawn around whatever got written.

**Store before features.** The app's own record (folder mapping, prints, filings) is the only thing that
cannot be rebuilt from a roster or from Drive, so backup and restore come before anything writes it — the
rule Planbook made from Roll Call!: *no feature that writes data lands before the path that gets it back out.*

**Folders before printing.** A cover sheet printed for a student with no folder is a stack that cannot be
filed. Phase 2's "who has no folder yet" is checked before Phase 3 prints.

**Print before split, and split before upload.** The splitter needs real printed sheets to be tested
against, and the review screen must exist before anything can reach Drive.

**Standalone first, module second.** The standalone is where the core is proven, under this repo's lighter
process and with nobody else's data at stake. The module then adds a shell around a core that has already
filed a term of real work, instead of putting an unproven pipeline under Planbook's process and its users.

---

## Phase 0 — Architecture, decisions, spikes

**Goal:** decide what is expensive to change later, and write down why.

- [x] **Design** — [`../docs/DESIGN.md`](../docs/DESIGN.md): print, file, review, assignments, and the
      rules carried over from hwg-rubricPrint.
- [x] **Direction** — one core, two permanent shells: the standalone on CSV, the module on Planbook.
      DESIGN.md § Direction, 2026-12-13. *(First recorded as "sibling now, module later"; changed the same
      day on the owner's call.)*
- [x] **Drive access settled by spike** — `drive.file` writes into any folder by id; setup is one Shift-click
      range selection in the Picker. [`../docs/spike-folder-access.md`](../docs/spike-folder-access.md).
- [x] **Interface mockup** — [`../mockups/interface.html`](../mockups/interface.html): Planbook's class tabs
      and screen switcher; Print, File a scan, Assignments, Roster. *(Updated 2026-12-13 to the Phase 0
      decisions: Doc chosen in the Picker, assignment named at print, preflight and "I printed it", the
      app's own ids, the backup banner, CSV import with the column match shown, folder setup by range
      selection, "folder set" not "found", ids locked once on paper, unresolved pages kept unfiled, and a
      refused upload named per student.)*
- [x] **Cover-sheet mockup** — [`../mockups/cover-sheets-mockup.pdf`](../mockups/cover-sheets-mockup.pdf):
      name and class top left, QR top right, blank page padding for duplex.
- [x] **Repo, hosting, sign-in origins** — `wildbil2me/portfolios` (private), Cloudflare Pages publishing
      `app/` at portfolios.hwgteach.com, both origins on Planbook's OAuth client.
- [x] **The core/shell contract** — `docs/core-contract.md`: what the core is handed (classes, students,
      assignments, a folder lookup), what it hands back (prints, sections, filings), and the store
      interface both shells implement. Ids are opaque. Written before the first line of core code.
      [`../docs/core-contract.md`](../docs/core-contract.md), settled 2026-12-13 with the owner's five
      decisions. *(Differed from the plan: folder ids sit on the student in both forms, not in the record
      store; prompt snapshots are kept in an app-created Drive folder; and a Google adapter, shared but not
      core, is handed in.)*
- [x] **The style-book exception recorded** — the standalone is served, not `file://`, and vendors libraries
      (pdf.js, pdf-lib, a QR reader and writer). `ARCH-09` requires the exception in the style book itself,
      in the same change that adds the first library. *(Recorded 2026-12-13 as a new rule, **`ARCH-10`**, the
      served-app fence, in edu-style-guide, synced into `design/` with the libraries. It covers Planbook and
      rubricPrint too, which were already served without one.)*
- [x] **Own data model written** — `docs/data-model.md`: the record (folder ids, prints, filings, run
      reports), keyed by opaque ids, shaped so the module can hold it as a Planbook year-document block.
      [`../docs/data-model.md`](../docs/data-model.md), settled 2026-12-13. *(Folder ids moved onto the
      student; the block is ~1.3 MB a year, accepted, to be measured after Ship 1. Phase 7 must teach
      Planbook's restore check and backup nag the new `portfolios` key.)*
- [x] 🚩 **The QR and page spec, frozen** — `docs/qr-spec.md`: the payload grammar
      (`PF1|studentId|assignmentId`, allowed characters, a byte budget that fits Planbook's `s_…`/`a_…` ids
      and the app's own student ids), the QR version cap, error correction, module size, and the code's
      rectangle on the page. **Once a sheet is printed this is on paper**, so every later build must read it;
      the stamper and the splitter both take their numbers from this one file (rubricPrint §2, §4).
      *(Paper settled 2026-12-13, the owner's call: **US Letter only**; another size is refused before
      printing.)* [`../docs/qr-spec.md`](../docs/qr-spec.md), frozen 2026-12-13. *(Differed from the plan:
      version fixed at 3, not rubricPrint's 4, since the payload has no folder id; the student id prints
      in the name block, not under the code; student ids are the app's own, never school-issued. The
      Phase 4 field test may still move the symbol's size or position before the first real print.)*
- [x] 🚩 **Per-tab export spike** *(moved up from Phase 3, 2026-12-13)*: with the teacher's token and a
      Picker-granted Doc, download one tab as PDF from the page. If the browser blocks it (CORS) or the API
      cannot do it, the fallback is decided here — the teacher downloads the tab's PDF themselves, or the
      whole Doc is exported and the tab's pages are cut out. Printing is designed around the answer.
      Plan: [`spike-tab-export.md`](spike-tab-export.md).
      *(Outcome differed from the plan, 2026-12-13: it predicted a CORS block; instead the page's own `fetch`
      of the per-tab export URL with a Bearer token returned exactly the chosen tab. Printing exports directly.
      [`../docs/spike-tab-export.md`](../docs/spike-tab-export.md).)*
- [x] **Libraries chosen, versioned and licence-checked** — pdf.js, pdf-lib, a QR writer and a QR reader:
      exact versions that run with no build step in both shells, and licences compatible with Apache 2.0,
      because the core and its libraries end up in public Planbook. Recorded with the style-book exception.
      [`../docs/libraries.md`](../docs/libraries.md), 2026-12-13: pdf-lib 1.17.1 + fontkit 1.1.1, pdf.js
      6.5.438, jsQR 1.4.0, Noto Sans 2.015, vendored with checksums. *(Differed from the plan: the QR writer
      is rubricPrint's own, not a library; a font was added for names outside Western European letters;
      byte-identical stamping and a stamp-to-decode run at the spec's position were proven in a browser
      before vendoring.)*
- [x] **A licence for the core** — **Apache 2.0**, `../LICENSE.md`, copied from Planbook with its copyright
      line. The core is copied into public Planbook, so it carries Planbook's licence; this repo stays
      private. *(The owner's call, 2026-12-13.)*
- [x] **Decision: how the core is tested** — dependency-free Node test scripts for the core, run before every
      push (rubricPrint's `packets-test.mjs` pattern); screens get a hand-run `TESTING.md` (Planbook's). No
      test framework. DESIGN.md § Decisions. *(The owner's call, 2026-12-13.)*
- [x] **Decision: the Google project and consent screen for other teachers** — keep **Planbook's** project
      for both forms: one client, one verification. Before Phase 8, rename the consent screen's app name to
      one that covers both, so a non-Planbook teacher is not signing in to a screen named for Planbook.
      DESIGN.md § Decisions. *(The owner's call, 2026-12-13.)*

---

## Phase 1 — Shell, store, roster import

**Goal:** the standalone installs, loads a class list, keeps its own record safely, and can hand that record
back.

- [x] 🚩 **Core and shell in separate folders**, and a check that fails if anything in the core imports
      from outside it. The seam is enforced from the first commit, not remembered.
- [x] 🚩 PWA shell: manifest, service worker, offline shell, installable (rubricPrint §25). Add a file to
      `app/`, add it to the shell cache in the same change.
- [x] 🚩 **A Content Security Policy** in `app/_headers` *(added 2026-12-13, the owner's call)*: scripts,
      workers and fonts from our own site and Google's sign-in and Picker origins only; connections only
      to our site and Google's APIs (`www.googleapis.com`, `docs.googleapis.com`, `docs.google.com`,
      `accounts.google.com`); no `unsafe-eval`. Pinning stops a bad library version arriving; this stops
      any script on the page sending student data anywhere else. The audit found no library needs `eval`
      ([`../docs/libraries.md`](../docs/libraries.md) § Audit). **Proven on the wire, not in the file**:
      read the live response headers after deploy, and run sign-in, the Picker, a tab export, a stamp and
      a decode under the policy (Planbook's `_headers` lesson: a zone setting can silently override the file).
- [x] **No student data in any web address** *(added 2026-12-13)*: no name, id or token in a path, query
      string or fragment, because the host logs addresses and the site already sends Cloudflare its
      failed-request reports, which include them. Ids travel in request bodies, headers or the store.
- [x] 🚩 Store: IndexedDB, one record per school year; `rev` on save. Implements the contract's store
      interface.
- [x] 🚩 **Backup: one-click JSON download of the record**, and a nag when it is more than 7 days old and
      holds something to lose.
- [x] 🚩 **Restore: drop a backup file**, with a confirmation naming what is replaced.
      *Nothing that writes the record lands before this works.*
- [x] 🚩 Install detection and a plain warning when not installed (iOS evicts a non-installed site's storage
      after ~7 days).
- [x] 🚩 **CSV import**: columns matched on their headers and the match shown on screen; quote-aware
      (`Last, First`); a class column or one class per file; optional folder column (rubricPrint §8).
- [x] 🚩 **Student ids**: the app's own codes, never school-issued. A Planbook `s_…` or the CSV's id column
      first; otherwise a random 6-character code (`K7M3QX`) generated as a confirmed act; manual override
      until the student's first print, locked after; every id checked against qr-spec.md § 1; colliding
      ids refused (rubricPrint §15, §21; data-model.md). *(Changed 2026-12-13, the owner's call: was "a
      school id column, else `2026-0042`".)*
- [x] **Planbook year backup, the second import route** *(the owner's call, 2026-12-13 — DESIGN.md
      § The standalone's roster)*: non-archived classes offered, a roster id with no student refused, and **only** class and
      student ids and names copied — accommodations, medical, guardian and grade data never read into the
      store (rubricPrint §18).
- [x] 🚩 **Re-import reconciles on ids**: same id is the same student; new ids added; missing ids named and
      kept, never deleted, because a printed sheet may still come back (rubricPrint §20, §21).
- [x] The frame: header, class tabs (All classes + each class), `.screen-nav` switcher, lifted from Planbook
      and the mockup. `localStorage` for whitelisted UI prefs only.
- [x] Never a default roster: with nothing imported, the app says so and offers the import (rubricPrint §16).
- [x] **A class made by hand** *(added 2026-12-14, the owner's call)*: a **+** on the class tabs names a new,
      empty class, as Planbook does. Until the class's first print it is filled by importing a CSV into it,
      by adding students one at a time, or both, through the same checks as the import; an empty class can
      be deleted. Adding a student after the first print is Phase 6.
- [x] **Start `TESTING.md` and `CHANGELOG.md`**; both accrete from here.

---

## Phase 2 — Google sign-in & portfolio folders

**Goal:** every student has a confirmed portfolio folder before a sheet is printed for them.

- [x] Google sign-in, browser-only token flow, **`drive.file` and nothing else**. The token lives in memory
      only (Planbook `docs/sync.md`).
- [x] 🚩 **Folder setup by range selection**: the Picker opens on folders in list view; one Shift-click
      selection returns every folder's id and name. *(WO-2.3. A shortcut to a folder and a folder shared
      with the owner both come back too; shortcuts were expected to be dropped.)*
- [x] 🚩 **The app proposes, the teacher confirms**: folders matched to students by name, each match shown
      for confirmation; unmatched folders and unmatched students listed, nothing assigned silently.
- [x] Paste a folder link for one student (the mid-year arrival); a CSV's folder column fills the same field.
- [x] 🚩 "Who has no folder yet", per class — shown before printing, and on the Roster screen.
- [x] Change a student's folder later; filing always uses the current mapping, never the one at print time
      (rubricPrint §15).
- [ ] Sign-out and expired token handled as a foreground act: no background work assumed.

---

## Phase 3 — Print cover sheets

**Goal:** one print-ready PDF per class, each student's copy stamped, verified before a sheet of paper is
spent.

- [x] 🚩 **Choose the prompt Doc in the Picker.** Under `drive.file` the app cannot read a teacher-made Doc by
      id (the spike's refused reads), so picking is what grants it.
- [x] List the Doc's tabs, nested included; a one-tab Doc skips the choice.
- [x] **The assignment**, through the contract: in the standalone, created at print time (named from the
      Doc, editable) and reused when the same Doc is printed for another class; the module will supply
      Planbook's instead. *(WO-3.8 proposes it and holds it in the page; WO-3.12's confirmed print is what
      saves it.)*
- [x] Export the chosen tab once — by **route D**: copy the Doc, delete every other tab from the copy, export
      the copy with Drive, delete the copy, every call with the token in the `Authorization` header, never in
      the URL (spike-tab-export.md § Decision: the per-tab `docs.google.com` URL needs a host the Content
      Security Policy refuses) — and check the body is a PDF, not a 200 sign-in page; **keep that PDF as the
      snapshot** so a reprint is byte-identical (rubricPrint §7, §13). *(Route corrected by WO-3.9. The snapshot
      is uploaded at export for now; WO-3.12 moves it to I printed it, as DESIGN.md says (owner, 2026-12-17).)*
- [x] Warn if the stamp corners of page 1 already hold text.
      *(WO-3.10, 2026-12-18. The name corner warns, the code corner blocks (qr-spec.md § 4). At the desk a
      default Doc warned, its text starting 1 in down inside the name block, and a "Name: ____ Date: ____"
      line run to the right margin blocked, its underline reaching into the symbol. So more prompts warn,
      and some block, than planned. The block takes effect with WO-3.12's print button.)*
- [x] 🚩 Stamp page 1 only: name and class label top left, QR top right in its fixed rectangle,
      `PF1|studentId|assignmentId`, byte mode, capped version (rubricPrint §2, §4).
      *(WO-3.3, 2026-12-15. The name fonts are embedded whole, not subset as planned: fontkit 1.1.1's
      subsetter corrupts Noto Sans, so names printed with letters missing. About 480 KB a copy.)*
- [x] Odd page count: a blank page after each student so duplex keeps every cover on its own sheet.
- [x] Choose students (leave someone out; one extra copy).
- [x] 🚩 **Preflight**: decode the generated PDF through the splitter's own crop; block printing if any code
      fails or sits outside its rectangle (rubricPrint's `verify-sheet`).
- [x] Record each print per student: assignment, tab, page count, date.

---

## Phase 4 — Split & review a scan

**Goal:** a scan becomes per-student sections the teacher has checked, with every page accounted for.

- [x] 🚩 **Field test on real paper before building the full pipeline**: print, mark, scan at 300 dpi on the
      school copier, decode in the browser. Measure hit rate, time and memory per page.
      *(WO-4.1, 2026-12-16: 30 of 30 on two passes, the symbol stands. Not as planned: the copier prints at
      "Fit to printable area" by a hidden default, so every code landed up to 0.3 in off and 8% small, and
      the crop still read them all. WO-4.2 treats that as normal. See `docs/field-test-2026-12-16.md`.)*
- [x] Decode the fixed rectangle first, Otsu-threshold the crop, then decode; a deep full-page pass only for
      pages that fail (rubricPrint §12).
- [x] 🚩 The boundary rule: a code starts a section; every page after it belongs to that student until the
      next code. Nothing else is inferred (rubricPrint §3).
- [x] 🚩 Every page kept, blanks labelled, never dropped (rubricPrint §5).
- [x] 🚩 **Quarantine, don't refuse**: unreadable code, unknown or other-year student, pages before the first
      code, suspicious length → unresolved, shown by page range, never filed until resolved (rubricPrint §28).
- [x] 🚩 The arithmetic on screen: pages ready + pages unresolved = pages scanned. *(WO-4.6, 2026-12-22.)*
- [x] Review screen: thumbnails, target file name, flags (short count is firm, long count is soft).
- [x] Split a section, assign an unresolved range to a student, exclude a section, confirm a cover seen but
      not read. *(Reworded 2026-12-22 from "Move pages between sections, merge, split, assign..." when the
      owner deferred WO-4.13 (move pages, merge any two, undo) to Ship 2; this box is now WO-4.8's.)*
- [x] Mixed classes and mixed assignments in one scan. *(WO-4.9, 2026-12-23; WO-4.15, 2026-12-23.)*
- [ ] Memory: one reused canvas, render the crop not the page where possible, release each page. State the
      limit found in the field test in the app's own words. **⏳ DEFERRED — 2026-12-22** *(to Ship 2, by the
      owner: WO-4.2 already keeps memory flat; WO-4.10's measuring and sentence wait. Not counted on the
      dashboard.)*
- [x] Students already filed for this assignment marked `(2)` from the record.

---

## Phase 5 — File to Drive

**Goal:** confirmed sections land in the right folders, and the app can say exactly what it did.

- [x] 🚩 Upload one PDF per confirmed section into the student's current folder; name from the pattern.
- [x] 🚩 `(2)`, `(3)` for resubmissions, from the filing record. Never overwrite.
- [x] 🚩 **A refused upload fails loudly for that student**, names them, and offers "pick this folder"; the
      rest of the run continues (DESIGN.md § Direction, the caution).
- [ ] Progress shown per file; a dropped connection mid-run resumes without re-uploading what landed.
- [x] 🚩 **Record each filing**: Drive file id, student, assignment, folder, file name, pages, run, date.
      The file id is the permanent handle: it survives the teacher renaming or moving the file.
      *(Phase 1 review, 2026-12-14: the core cannot yet wait for a write to land — `update()` only starts
      the store's 800 ms debounce — so a filing made just before the app is killed is lost and uploaded
      again. This box needs an awaitable write and a core-contract amendment.)*
      *(2026-12-15, Phase 2's decisions: a confirmed section whose student has no folder is held as
      unresolved with the reason `no_folder`, not attempted and refused: in review by WO-4.5, which adds the
      reason to data-model.md § Runs, and again at upload by WO-5.6. The awaitable write is WO-5.1.)*
      *(2026-12-23: done by WO-5.4 on WO-5.1's awaited write. The date is the run's `at`.)*
- [x] **Tag every upload** with Drive `appProperties` (`studentId`, `assignmentId`, `runId`), as Planbook tags
      its synced document with `appProperties.docId`. The files then describe themselves, in Drive.
- [x] **Rebuild and check the record from Drive**: list this app's own files by their tags — `drive.file`
      can always see files the app created — to restore a lost filing record, and to name any filed file
      since deleted or trashed rather than counting it as turned in.
- [ ] Run report kept: what was filed where, what stayed unresolved, the scan's hash — not the scan
      (rubricPrint §17).
- [ ] 🚩 **Ship 1 run**: one real class, one homework assignment, end to end, every page reconciled, the
      filed PDFs opened and checked in three students' folders.

---

## Phase 6 — Assignments & make-up

**Goal:** the year at a glance: what was printed, what came back, who still owes it.

- [ ] Assignments screen per class: version printed, printed / turned in / owe.
- [ ] All-classes view: the by-class table and the class filter.
- [ ] Make-up list: printed minus filed; a student never printed a sheet never shows as owing.
- [ ] "Print their sheet": one student's cover, byte-identical from the snapshot.
- [ ] "Print more sheets" lands on Print with the assignment loaded.
- [ ] Re-import keeps history: a student or class gone from a newer roster is named, never dropped from the
      record.
- [ ] **Add a student to a class already printed for** *(added 2026-12-14, the owner's call; Phase 1 covers
      a class before its first print)*: a student who joins a running class gets an id the same way, and the
      Assignments screen shows them as owing nothing printed before they arrived.
- [ ] **Create the missing portfolio folders** *(added 2026-12-16, the owner's call;
      [`proposal-create-folders.md`](proposal-create-folders.md))*: under one parent folder for the year,
      a subfolder per class by default, each student's folder named by a pattern the teacher sets for the
      year (likely name and graduation year); never two folders for one student, and every name matches
      back to its student in Set up folders….
- [ ] **A print already confirmed can't be confirmed again by accident** *(added 2026-12-21, the owner's
      call, from WO-3.12's close)*: after I printed it, Make the PDF stays offered, and a second confirm
      writes a second print record with no `reprintOf`. A second confirm either asks first or goes through
      the reprint path with `reprintOf`.

---

## Phase 7 — The Planbook module 🔒

**Gated on Ship 2 delivered and in use** (Delivery plan, the note on the gate), and worked under Planbook's own process: these boxes are planned as
work orders in Planbook's `plans/`, not here.

- [ ] Planbook work orders written for this phase, in Planbook's `plans/work-orders/`.
- [ ] **The core sync**: a script copies the core from this repo into Planbook. The copy in Planbook is
      never edited; a change to the core lands here first.
- [ ] **Planbook roster source**: classes, students and assignments read from Planbook's live year document
      through the contract.
- [ ] **Planbook record store**: the record as a year-document block, created by its first write; folder ids
      on Planbook's `students[]` (nested, no schema bump).
- [ ] **Planbook shell**: a segment on Planbook's class `.screen-nav`; filing a scan reachable from
      wherever Planbook puts cross-class work.
- [ ] Printing starts from a Planbook gradebook assignment (`a_…`); the QR payload is unchanged.
- [ ] Filing may **offer** to clear a `missing` flag; never sets one (Planbook: the teacher marks missing).
- [ ] Planbook's no-dependency rule gets its written exception (libraries loaded only on the filing screen).
- [ ] **Moving a class from the standalone to the module**: import the standalone's record for a class whose
      ids are Planbook's (the backup path in Phase 1); refuse, by name, a class whose ids are not.

---

## Phase 8 — Ready for other teachers

**Goal:** a teacher who has never met the owner can find the standalone, set it up, and trust it with a
class's work. *(Added 2026-12-13: other teachers are the reason the standalone is permanent.)*

- [ ] **Google verification** for the standalone's sign-in, under the project and consent-screen decision
      made in Phase 0: privacy policy, verified domain, demo video, one scope and no warning screen.
- [ ] **Privacy policy** published on the site, reachable from inside the app (an installed app has no
      address bar — Planbook's lesson).
- [ ] **`docs/FERPA.md`**: what is stored where (names and ids in the teacher's browser; work in the
      teacher's own Drive; no server of ours), and what leaves the building and how. Modelled on Planbook's.
- [ ] **First run with no documentation**: a downloadable CSV template, the folder setup explained on the
      screen where it happens, and a sample class to practise on.
- [ ] **A paper-and-copier guide** on one page: duplex settings, 300 dpi, one PDF per stack, cover sheet on
      top, grade before scanning.
- [ ] **`README.md` with Known limitations** named out loud — memory per scan, the undocumented
      unseen-folder write, one class one form.
- [ ] **Accessibility pass** run, not asserted: keyboard-only, a screen reader, contrast (Planbook's note:
      the first headless run found 66 unlabelled buttons in an area already ticked done).
- [ ] **Optional sharing of each student's folder with them** *(added 2026-12-16, the owner's call;
      [`proposal-create-folders.md`](proposal-create-folders.md) decision 5)*: off by default, since some
      teachers keep the folders as their own records and others use them as a digital passback. Sharing
      stays the teacher's responsibility; the app makes it easier. It needs student emails: a Planbook
      backup carries them, and a CSV could. That changes data-model.md's "no contacts" rule.
- [ ] **A tester round**: two or three colleagues set it up from the README alone and file a homework
      assignment; every question they ask becomes a fix or a line in the guide.

---

## What "Ship 1" means

Judged on criteria, not on how finished it feels.

| Criterion | Bar |
|---|---|
| Wrong-folder filing | **Not possible without a human confirming it.** Nothing files from an unconfirmed section or an unconfirmed folder match. The only absolute blocker. |
| Every page accounted for | Ready + unresolved = scanned, on every run, checkable by hand. |
| The record recoverable | Backup and restore proven before the first real filing. |
| Codes decode on real paper | Field-tested on the school copier at 300 dpi, preflight passing on the printed run. |
| Failure is loud | A refused upload, an unreadable code and an unknown student each name the student or page range. |
| Student data contained | No accommodation, medical, guardian or grade data in the store or the repo. |
| The seam holds | The core-import check passes: nothing in the core reaches into a shell. |

---

## Cross-cutting rules

- **One core, two shells.** The core never imports a shell, a roster source or a store; it is handed them
  through the contract. One master copy of the core, in this repo; Planbook's is a synced copy, never edited.
- **`drive.file` is the only Drive scope, ever**, in both forms. No `spreadsheets`, no `drive`.
- **The standalone never writes Planbook's document.** Only the module does, and only its own block.
- **One class, one form.** Never run both forms on the same class: each keeps its own record.
- **The app proposes, a person confirms** (rubricPrint §6): column matches, folder matches, section
  boundaries, filing.
- **No real student data in the repo.** Develop against fictional fixtures; `data/` is ignored except
  `data/samples/`.
- **No build step and no framework.** Libraries are vendored as plain files, each recorded where the
  style-book exception is. The core follows Planbook's `src/` conventions so it drops in unchanged.
- **Every visible element comes from the style book** in `design/`, or from Planbook where Planbook has the
  surface. Run the conformance check before calling a screen done.
- **`TESTING.md` and `CHANGELOG.md` start in Phase 1 and accrete.**
- **`main` deploys.** Every push to `main` goes live at portfolios.hwgteach.com, so `main` stays shippable.

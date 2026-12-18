# Brief: WO-3.8 — The assignment

Dispatched 2026-12-17 by the wo-orchestrator (`/wo next`: row 19 of `plans/work-orders/run-order.md`; its
one dependency, WO-3.6, is `✅ DONE — 2026-12-17`).

## 1. The work order, quoted in full from `plans/work-orders/phase-3-print.md`

> ## WO-3.8 — The assignment
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** WO-3.6
> **Closes roadmap** Phase 3 → "**The assignment**, through the contract: in the standalone, created at print
> time (named from the Doc, editable) and reused when the same Doc is printed for another class; the module
> will supply Planbook's instead."
>
> **Why it exists.** The assignment id is half of every code. In the standalone it is created by printing, not
> in a separate screen, and printing the same Doc for Block C must reuse Block B's assignment, or the make-up
> list and `(2)` would treat one essay as two. The core is handed `{ id, title }` and never creates one
> (core-contract.md § 2b).
>
> **Reference.** core-contract.md § 2b; data-model.md § The standalone's year document (`assignments`, with
> `docId` kept for a later move to Planbook, decision 3); `app/shell/ids.js` (`newId('a')`, 12 bytes).
>
> **Deliverables**
> - **The assignment step** on the Print screen: if an assignment with this `docId` exists, it is shown and
>   reused (its title editable, which renames it everywhere); otherwise a new one is proposed, titled from the
>   Doc's name, editable before printing.
> - The new assignment is **written when printing is confirmed** (WO-3.12), in the same save as the print
>   record, never on picking a Doc. A Doc picked and abandoned leaves nothing.
> - `app/shell/assignments.js`: find by `docId`, create `{ id: newId('a'), title, docId, created }`, rename.
>   Node-tested.
>
> **Acceptance**
> - [ ] Printing the same Doc for a second class reuses the first class's assignment id.
> - [ ] A new assignment's title defaults to the Doc's name and can be edited before printing.
> - [ ] Picking a Doc and leaving the screen writes nothing (`rev` unchanged).
> - [ ] Assignment ids are 12 bytes and pass `ids.js`'s assignment rule.
> - [ ] `node tools/test.mjs` passes.

## 2. Read first

- `CLAUDE.md`, all of it (no student data in any address; the Content Security Policy; the layout of
  `app/shell/` versus `app/core/`).
- `plans/work-orders/phase-3-print.md`: its preamble (the two ordering rules, "What is already decided"),
  WO-3.6 and WO-3.7 (the steps this one follows), and WO-3.12 (Print, confirm, record: the save this
  work order's new assignment is written in, which is not built yet).
- `docs/core-contract.md` § 2b (the assignment: an id and a title; the core never creates one) and § 5
  (what belongs in `app/shell/`).
- `docs/data-model.md` § The standalone's year document (the `assignments` array, `docId`, decision 3) and
  § Prints.
- `docs/qr-spec.md` § 1 (the id alphabet and the 12-byte assignment limit).
- `app/shell/ids.js` (`newId(prefix, taken)`) and `app/core/logic/ids.js` (the assignment id rule the
  core validates against); `tools/tests/ids.test.mjs`.
- `app/shell/print.js` and `app/shell/print-tabs.js` (WO-3.6 and WO-3.7: the chosen Doc and tab are held
  in module memory per year document and class, never written); `tools/tests/print-prompt.test.mjs` and
  `tools/tests/print-tabs.test.mjs` for how the Print screen is tested without Google.
- `app/shell/store.js` and `app/shell/year-document.js` (how a save happens and what moves `rev`);
  `app/shell/edit-strip.js` (`WRITE_CONTROLS`: whether a title box is a write control in a read-only window).
- `design/RULES.md` for the text field, its label, and the step layout; `design/tokens.json` for values.
- No Planbook or rubricPrint file to lift from for this work order. rubricPrint's `docs/decisions.md` may be
  read if a rule about assignment naming there is relevant; cite the section if you use it.

## 3. The state it starts from

- Last commit: `afd2ada WO-3.7: done — the Doc's tabs, live site passes` (2026-12-17). Tree clean.
- The Print screen (`app/shell/print.js`) draws Choose the prompt (WO-3.6) and the Doc's tabs
  (`print-tabs.js`, WO-3.7) under it. Its header comment says the steps after them (WO-3.8 to WO-3.12) are
  not built yet and the screen says so; the assignment step goes after the tab step, and that wording
  needs updating to match.
- `year-document.js` creates `assignments: []`; nothing in `app/shell/` reads or writes it yet.
  `app/shell/ids.js` already documents `newId('a')` for assignments.
- **WO-3.12 (Print, confirm, record) is not built**, so there is no print-confirm save yet. This work order's
  deliverable says the new assignment is written in that save, never on picking a Doc. Build the pieces this
  work order owns (`assignments.js`, the step, and whatever WO-3.12 will call to write the assignment in its
  save), and in your result say plainly, per Acceptance line, what is shown by a test now and what can only
  be shown once WO-3.12 exists. Do not build WO-3.12's print record or its confirm, and do not add a write
  that happens on picking a Doc or editing the title of an unprinted assignment.
- "Its title editable, which renames it everywhere": an existing assignment's rename is a real write to
  the year document. Decide where and when it is saved (on change, or with the print), say which in the
  result, and keep it off a read-only window if it is a write.
- `app/sw.js` is at `CACHE = 'portfolios-shell-v36'`; a new or changed shell file needs it bumped and the
  file in the shell list (`tools/tests/sw.test.mjs` checks).
- `TESTING.md` § Phase 3 ends with `### WO-3.7 — The Doc's tabs` (line ~2477), before `## Phase 4`.
- WO-2.2 is `🔨 IN PROGRESS` with a hand-run owed later; nothing here touches it.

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

- Your report: `.claude/dispatch/WO-3.8-result.md`: what you built, files changed, each Acceptance line with
  its evidence (command or file), what waits for WO-3.12, and anything you departed from and why.
- `TESTING.md`: add `### WO-3.8 — The assignment` under `## Phase 3 — Print cover sheets`, after WO-3.7,
  with each Acceptance line and its evidence, and an "At the desk" hand-run for what only a real Doc picked
  on Google can show (the proposed title from a real Doc's name, editing it, reuse for a second class).
- Do not tick roadmap boxes, the dashboard or `CHANGELOG.md`; do not change the work order's Status.

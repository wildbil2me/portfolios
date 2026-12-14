# WO-1.14 brief — Corrections from the WO-1.10 and WO-1.11 verdicts

Dispatched 2026-12-14 by the wo-orchestrator.

## 1. The work order, quoted in full from `plans/work-orders/phase-1-shell-store-roster.md`

## WO-1.14 — Corrections from the WO-1.10 and WO-1.11 verdicts

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** WO-1.11
**Closes roadmap** (no box)
*(Added 2026-12-14, the owner's call, from WO-1.11's verdict. Runs next, ahead of WO-1.12: both defects
are in code already on `main`.)*

**Why it exists.** WO-1.11's implementer and verifier each found two defects in earlier work orders,
outside WO-1.11's scope (`.claude/dispatch/WO-1.11-verdict.md`).

1. **Two elements share `id="rosterIdTitle"`** in `app/index.html`: the Ids card's title in the import
   dialog (`:385`, WO-1.9) and the Edit-id dialog's heading (`:425`, WO-1.10). `getElementById` returns the
   first, the import card. So `openIdEdit` (`app/shell/roster.js:756`) writes "Edit id" or "This id is on
   paper" into the **import** dialog's card, and never sets the Edit-id heading. The Edit-id dialog's
   `aria-labelledby` points a screen reader at the wrong element.
2. **WO-1.9's `id_not_encodable` message** (`app/shell/roster-csv.js:403-405`) says "or leave the cell empty
   for a new code". Since WO-1.11, a row with an empty id cell for a class that already has students is
   refused (`reimport_row_no_id`). Following the advice there leads to a second refusal.

**Deliverables**
- Every `id` in `app/index.html` is unique. The import dialog's Ids card gets its own id. `roster.js` reads
  it through a named constant, like the others at `:58-66`, and `ID_TITLE_ID` names only the Edit-id
  heading.
- The `id_not_encodable` message for an import row offers "leave the cell empty for a new code" only when
  that row's class would get one: a new class, or one with no students. That uses the same test as
  WO-1.11's `canMint`, not a second copy of it. For a class with students, it says to fix the id in the
  spreadsheet, because that class matches on ids and an empty cell is refused.
- A test that fails if any `id` appears twice in `app/index.html`, so the next duplicate is caught by
  `node tools/test.mjs`, not by a verifier.
- Shell cache version bumped.

**Out of scope** — the other notes in WO-1.11's verdict: a no-id file that also renames the class
(settle with WO-1.13), `canMint` and empty classes (WO-1.13), and the lost import on reload within the
store's 800 ms save delay (WO-1.6's store, not yet investigated). Any message other than
`id_not_encodable`'s import wording. `roster-id-edit.js`'s own `id_not_encodable` message is correct as it
stands.

**Acceptance**
- [ ] No `id` appears twice in `app/index.html`, and a Node test fails if one does.
- [ ] Opening Edit id sets the Edit-id dialog's own heading ("Edit id", or "This id is on paper" for a
      locked student), and its `aria-labelledby` names that heading. The import dialog's Ids card is
      untouched by it.
- [ ] An import with a bad id in a row for a class that has students is refused with a message that does
      not suggest leaving the cell empty. The same bad id in a row for a new class still offers it.
- [ ] `node tools/test.mjs` passes, and the conformance check shows no new violation.

**Traps** — Don't rename the Edit-id heading's id and leave the card's. `roster.js:400` reads the card by
the literal `'rosterIdTitle'`, and both readers must move together. Don't fork the "would this row get a
new code" rule into the message: ask the planner the same question the refusal does.

## 2. Read first

- `CLAUDE.md` (project root), all of it, especially § Student data stays out of the repo and § The Content
  Security Policy (no inline script or handler).
- `plans/work-orders/phase-1-shell-store-roster.md`: the phase preamble (lines 1–50), WO-1.9, WO-1.10 and
  WO-1.11 (what this corrects), and WO-1.14 itself. WO-1.12 and WO-1.13 only to know what you must **not**
  build.
- `.claude/dispatch/WO-1.11-verdict.md`, lines ~78–85: the two notes this work order comes from.
- `app/index.html`: the import dialog's Ids card (`:385`, `<div class="pf-doc-title" id="rosterIdTitle">`)
  and the Edit-id dialog (`:423` `aria-labelledby="rosterIdTitle"`, `:425` `<h2 id="rosterIdTitle">`).
- `app/shell/roster.js`: the id constants at `:51-70` (`ID_TITLE_ID = 'rosterIdTitle'` at `:63`), the
  import preview's Ids card at `:400` (`$('rosterIdTitle')` and `$('rosterIdSub')`, literal strings), and
  `openIdEdit` at `:750`.
- `app/shell/roster-csv.js`: the `id_not_encodable` refusal (`:398-406`), `planImport` and how it groups
  rows into classes (`groupOf`, `g.existing`, `g.reconcile`), and `plan.codesToMake` (`:518-524`), which
  already asks the "would this row get a new code" question via `g.reconcile.canMint`.
- `app/shell/roster-reconcile.js`: `canMint` (`:57`, `:81`). Reuse it; no second copy of the rule.
- `app/shell/roster-id-edit.js`: its own `id_not_encodable` message (`:148`). Out of scope; leave it.
- `app/sw.js`: the hand-bumped `CACHE`, currently `portfolios-shell-v8`; `tools/tests/sw.test.mjs` checks
  it against origin/main.
- Test style: `tools/test.mjs` (runs every `tools/tests/*.test.mjs`), `tools/tests/roster-csv.test.mjs`,
  `tools/tests/roster-reconcile.test.mjs`, `tools/tests/headers.test.mjs` (an example of a test that reads
  `app/index.html`). `node:assert`, plain functions.
- The style book, only if you touch markup: `design/RULES.md`.
- Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`. At
  WO-1.11 it printed `PASS — 0 violations`, with one pre-existing warning (`mockups/interface.html:96
  [SHAPE-01]`).

No Planbook or rubricPrint lift applies to this work order.

## 3. The state it starts from

- Last commit: `4d4d3ce Plan WO-1.14: corrections from the WO-1.10 and WO-1.11 verdicts` (the commit before
  it, `73dd043`, is WO-1.11's code). Tree clean apart from `.claude/dispatch/`. WO-1.1 through WO-1.11 are
  ✅ DONE.
- WO-1.9 left the import dialog's Ids card with `id="rosterIdTitle"`; WO-1.10 added the Edit-id dialog
  reusing the same id for its heading. Both readers exist: `roster.js:63` (constant, used by `openIdEdit`)
  and `roster.js:400` (literal, used by the import preview). They must move together (see Traps).
- WO-1.11 made a re-import with an empty id cell, into a class that has students, a refusal
  (`reimport_row_no_id`); a new class, or one with no students, still mints codes (`canMint`).
- Fictional fixtures in `data/samples/` (see its `README.md`). If you need a new fixture, make it fictional
  and list it there. No real names, ever.
- `TESTING.md` has `## Phase 1 — Shell, store, roster import` with sections through
  `### WO-1.11 — Re-import reconciles on ids` (line 691, ends at the file's end, line 768). Leave earlier
  sections' open steps alone. Add your section after WO-1.11's.

## 4. Standing constraints (verbatim)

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

- Your report: `.claude/dispatch/WO-1.14-result.md`. Say what you changed, file by file; the new id for
  the import card and every place that reads either id; how the message asks the planner's question
  rather than restating the rule; the test that catches a duplicate id (and that you saw it fail on the
  old file); each Acceptance line with what you ran or opened to check it; what you could not check and
  why; anything you left or doubted. Tick a line in the phase file only if you genuinely checked it; never
  tick a 👤 line.
- `TESTING.md`: `### WO-1.14 — Corrections from the WO-1.10 and WO-1.11 verdicts` under
  `## Phase 1 — Shell, store, roster import`, with any hand-run steps, each naming its device and browser.

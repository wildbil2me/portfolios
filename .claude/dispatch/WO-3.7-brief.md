# Brief — WO-3.7 The Doc's tabs

Dispatched 2026-12-17 by the wo-orchestrator, `/wo next` (row 18 of `plans/work-orders/run-order.md`).

## 1. The work order, quoted in full from `plans/work-orders/phase-3-print.md`

> ## WO-3.7 — The Doc's tabs
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** WO-3.6
> **Closes roadmap** Phase 3 → "List the Doc's tabs, nested included; a one-tab Doc skips the choice."
>
> **Why it exists.** One Doc often holds several versions of a prompt as tabs, and exporting the whole Doc
> gives every tab concatenated (DESIGN.md § Tabs and versions). The teacher chooses which version this class
> gets.
>
> **Reference.** DESIGN.md § Tabs and versions; spike-tab-export.md (the Docs API's tab list and page size, both
> logged by the spike page).
>
> **Deliverables**
> - `listTabs(docId)` in `app/google/`: the Docs API's `documents.get` with `includeTabsContent`, → a flat list
>   of `{ id, title, depth, pageSize }` in document order, nested tabs included, or a named refusal.
> - **The tab step** on the Print screen: a list (indented by depth) to choose one; a one-tab Doc shows its
>   tab as chosen, with no choice to make.
> - **A tab whose page size is not Letter** is shown as refused, with why, before any export (`not_letter`).
> - `tools/tests/` for the tree-flattening, from a saved Docs API response with nested tabs (a fixture made by
>   hand, holding no student data).
>
> **Acceptance**
> - [ ] A multi-tab Doc lists every tab, nested ones indented under their parents, in the Doc's order.
> - [ ] A one-tab Doc skips the choice.
> - [ ] An A4 tab is refused with the reason, and cannot be chosen.
> - [ ] `node tools/test.mjs` passes, including the flattening test.

(The work order has no Out of scope or Traps section of its own. Read the phase's preamble, "What is
already decided", as its standing out-of-scope: in particular, **exporting the tab is WO-3.9's** (route D),
and the assignment is WO-3.8's. Do not build either.)

## 2. Read first

- `CLAUDE.md` (all of it: the no-student-data-in-addresses rule and the Content Security Policy apply here).
- `plans/work-orders/phase-3-print.md`: its preamble (ordering rules, "What is already decided") and WO-3.6
  (the step this one follows).
- `docs/DESIGN.md` § Tabs and versions (line ~192). Note its "Decided 2026-12-13" paragraph names the per-tab
  URL; that is superseded by route D (spike-tab-export.md § Decision) and is WO-3.9's to correct, not yours.
- `docs/spike-tab-export.md`, especially § Decision and the route D row.
- `docs/core-contract.md` § 2e and § 5 (what belongs in `app/google/`), and `app/google/README.md`.
- `docs/qr-spec.md` for what "Letter" means here (612 × 792 pt; WO-3.3's `not_letter` allows 1 pt).
- **Lift from**: `app/spike/tab-export/tab-export.js` — `readTabs()` (the `documents.get ?includeTabsContent=true`
  call and the recursive walk of `tabs` / `childTabs`) and `pageSizeText()` (where the page size lives:
  `node.documentTab.documentStyle.pageSize`, and `documentFormat.documentMode`, which may be pageless).
- `app/shell/print.js` and `app/shell/picker.js` (WO-3.6's Print step and `pickDoc()`); `tools/tests/print-prompt.test.mjs`
  for how that screen is tested without Google.
- `tools/tests/addresses.test.mjs` (a new fetch must be listed there with why it carries no student data) and
  `tools/tests/headers.test.mjs` (`docs.googleapis.com` is already in `connect-src`).
- `design/RULES.md` for the list, indentation, refused state and callout.

## 3. The state it starts from

- Last commit: `fb0e959 WO-3.6: done — choose the prompt Doc, live site passes` (2026-12-17). Tree clean.
- `app/google/` holds only `README.md`: `listTabs()` is the **first file in the Google adapter**. Per its
  README, the adapter takes a token handed to it by the shell (it does not import `app/shell/`), puts it only
  in the `Authorization` header, and turns a refusal into a value, not a thrown error. The Doc id goes in the
  path of a call to Google's own API, which CLAUDE.md allows (a Google resource id, to Google only).
- `app/shell/print.js` (WO-3.6) draws the Print screen's first step, Choose the prompt, holding the chosen
  Doc in module memory per year document and class, never written to the store, and says the later steps
  are not built yet. The tab step goes under it. The same session-only rule should hold for the chosen tab
  unless you find a reason it cannot (say so in the result).
- `app/sw.js` is at `CACHE = 'portfolios-shell-v35'`; a new or changed shell file needs it bumped and the
  file in the shell list (`sw.test.mjs` checks).
- `TESTING.md` § Phase 3 ends with `### WO-3.6 — Choose the prompt Doc` (line ~2424).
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

- Your report: `.claude/dispatch/WO-3.7-result.md` (what you built, files changed, each Acceptance line
  with its evidence, anything a real Google Doc must still show, and anything you departed from and why).
- `TESTING.md`: add `### WO-3.7 — The Doc's tabs` under `## Phase 3 — Print cover sheets`, after WO-3.6,
  with each Acceptance line and its evidence, and an "At the desk" hand-run for what only a real multi-tab
  Doc, a one-tab Doc and an A4 Doc on Google can show.
- Do not tick roadmap boxes, the dashboard or `CHANGELOG.md`; do not change the work order's Status.

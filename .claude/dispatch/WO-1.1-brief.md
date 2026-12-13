# Brief: WO-1.1 — `TESTING.md`, `CHANGELOG.md` and the work-order spine

Dispatched 2026-12-13 by the wo-orchestrator. This is the pipeline's first run.

## 1. The work order, quoted in full

From `plans/work-orders/phase-1-shell-store-roster.md`:

## WO-1.1 — `TESTING.md`, `CHANGELOG.md` and the work-order spine

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** nothing
**Closes roadmap** Phase 1 → "Start `TESTING.md` and `CHANGELOG.md`"

**Why it exists.** The maintenance protocol asks for a `TESTING.md` line and a `CHANGELOG.md` entry from
the first ticked box, so both have to exist before anything is ticked. Phase 0 skipped the changelog step
for that reason.

**Reference:** Planbook's `TESTING.md` and `CHANGELOG.md`.

**Deliverables**
- `TESTING.md`: an environment section naming the devices. **The primary device is a laptop browser**
  (filing is a laptop job: DESIGN.md, Lessons § Memory). An iPad is the second device, for the screens a
  teacher may use there (the roster, the make-up list). Then one section per phase, filled as work orders
  land.
- `CHANGELOG.md`: Keep-a-Changelog shape, `## [Unreleased]` at the top. The first entry records Phase 0's
  outcome in a few lines: the spikes, the contract, the data model, the QR spec and the libraries.
- `TESTING.md` § Phase 1 opens with the pipeline's own check: `/wo` ran this work order end to end, and
  `.claude/dispatch/` holds its brief, result and verdict.

**Out of scope** — any app code.

**Acceptance**
- [ ] `TESTING.md` exists with an environment section naming the laptop browser and iPad Safari.
- [ ] `CHANGELOG.md` exists with `## [Unreleased]` and a real Phase 0 entry.
- [ ] No dependency manifest exists anywhere in the repo: no `package.json`, no `node_modules`.
- [ ] `.claude/dispatch/` holds `WO-1.1-brief.md`, `WO-1.1-result.md` and `WO-1.1-verdict.md`: the
      pipeline's first run, proving the trail is written.

## 2. Read first

- `CLAUDE.md` (the project's), then `plans/work-orders/README.md` (§ The pipeline, § How to use one).
- `plans/ROADMAP.md`: § Maintenance protocol (what a `TESTING.md` line and a `CHANGELOG.md` entry are for),
  § Phase 0 (the source for the Phase 0 changelog entry: every box, and its italic "differed from the plan"
  notes), § Phase 1.
- `docs/DESIGN.md` § Lessons, § Memory (why the laptop browser is the primary device).
- For the Phase 0 entry: `docs/spike-folder-access.md`, `docs/spike-tab-export.md`, `docs/core-contract.md`,
  `docs/data-model.md`, `docs/qr-spec.md`, `docs/libraries.md`. Summarise their outcomes; do not restate them.
- `git log --oneline` for Phase 0's dates and commits.
- **Reference to lift from:** Planbook's `TESTING.md` and `CHANGELOG.md`, public, at
  `https://raw.githubusercontent.com/wildbil2me/planbook/main/TESTING.md` and
  `https://raw.githubusercontent.com/wildbil2me/planbook/main/CHANGELOG.md` (try `master` if `main` 404s).
  Planbook is not cloned locally. Lift the shape (environment section, per-phase sections, `### WO-x.y`
  headings, how evidence and the device are recorded), not its content.

## 3. The state it starts from

- Last commit: `80e2abf Open Phase 1: work orders, the /wo pipeline, and the mockup brought up to date`.
  Tree clean.
- Phase 0 is closed in `plans/ROADMAP.md`. No `TESTING.md` or `CHANGELOG.md` exists. No work order has run
  before this one. `tools/` holds only `serve.mjs`.
- **`tools/test.mjs` does not exist yet**: it is WO-1.2's deliverable. The standing constraint below that
  says it passes cannot be met by running it; say so in your report, and do not create it (Out of scope).
- `.claude/dispatch/` has just been created and holds only this brief. Of the fourth Acceptance line, you
  can produce only `WO-1.1-result.md`. The verdict is written by the orchestrator after the verifier
  returns, so that line cannot be true when you report: leave it `[ ]` and say so.
- The `CHANGELOG.md` **Phase 0 entry is a deliverable** of this work order. The separate entry recording
  WO-1.1 itself is maintenance: draft it in your report, do not write it.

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

- Your report: `.claude/dispatch/WO-1.1-result.md` (and return it).
- Your `TESTING.md` section: ``### WO-1.1 — `TESTING.md`, `CHANGELOG.md` and the work-order spine``, under
  `## Phase 1`, which the work order says opens with the pipeline's own check.
- Run the conformance check before reporting:
  `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`

# WO-1.8 brief — The id rules, in code

Dispatched 2026-12-14 by wo-orchestrator. Last commit: `9a9eefb WO-1.7: backup and restore, done after the owner's laptop run`.

## 1. The work order, quoted in full from `plans/work-orders/phase-1-shell-store-roster.md`

## WO-1.8 — The id rules, in code

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · 🚩 · **Depends on** WO-1.2
**Closes roadmap** (no box — the rules WO-1.9 and WO-1.10 apply; the Student ids box closes at WO-1.10)

**Why it exists.** An id is on paper once printed, so what an id may be has to be decided in one place and
tested, not re-implemented on each screen. Validation is **core**, because the core refuses an id it cannot
encode before stamping (core-contract.md § 2a). Generation is **shell**, because only the standalone mints
ids; in the module Planbook owns them (data-model.md).

**Reference:** [`../../docs/qr-spec.md`](../../docs/qr-spec.md) § 1; data-model.md § The standalone's year
document (the id bullets).

**Deliverables**
- `app/core/logic/ids.js`: `checkStudentId(id)` and `checkAssignmentId(id)`. Each returns `ok`, or a named
  reason: `empty`, `too_long` (over 24 or 12 bytes), `bad_character` naming the character. The alphabet is
  `A–Z a–z 0–9 - _ .`, ASCII only.
- `app/shell/ids.js`: `randomStudentCode(taken)`, 6 characters from `23456789ABCDEFGHJKMNPQRSTUVWXYZ`
  drawn with `crypto.getRandomValues`, redrawn on a clash with `taken`; and `findCollisions(ids)`.
- Node tests for both: every reason, the 24- and 12-byte edges, a non-ASCII letter, a forced clash, and
  10,000 draws that are all valid and unique.

**Out of scope** — any screen.

**Acceptance**
- [ ] `node tools/test.mjs` runs the id tests and passes.
- [ ] Every id example in qr-spec.md and data-model.md (`K7M3QX`, `s_0a9z8y7x6w`, `a_k3j9x0q2mz`) passes,
      and `2026|0042`, `Joy Adeyemi` and a 25-byte id each fail with the right reason.
- [ ] `check-core.mjs` passes: `ids.js` in the core uses nothing outside the core.

**Traps** — `Math.random` is not for ids. And never "clean up" an id (trim, upper-case, strip a character)
to make it valid: an id typed by a teacher that is silently changed no longer matches what she typed, or
what is already printed. Refuse it, by name.

## 2. Read first

- `CLAUDE.md` (project root), all of it.
- `plans/work-orders/phase-1-shell-store-roster.md`: the phase preamble (lines 1–43) and WO-1.8 above.
- `docs/qr-spec.md` § 1 · The payload — on paper (what an id may contain, the byte limits), and § Decisions.
- `docs/data-model.md` § The standalone's year document (the id bullets) and § Conventions, all Planbook's.
- `docs/core-contract.md` § 2a (the core refuses an id it cannot encode before stamping), § 2f (the clock
  and ids), § 4 and § 5 (where code lives).
- `app/core/logic/README.md` and `app/shell/README.md`: what belongs in each folder.
- `tools/check-core.mjs`, `tools/test.mjs` and an existing test such as `tools/tests/prefs.test.mjs`, for the
  test style (`node:assert`, plain functions, no framework).
- No Planbook or rubricPrint file is named to lift from for this work order.

## 3. The state it starts from

- `app/core/logic/` holds only `README.md`: `ids.js` will be the first core logic module. The seam check
  (`tools/check-core.mjs`, WO-1.2) already applies to it: no DOM, storage, network, or anything imported
  from outside `app/core/`.
- `app/shell/` holds the shell from WO-1.3–1.7. `app/shell/year-document.js` already has a private
  `randomUuid()` (around line 65) for record UUIDs; that is a different thing from the 6-character student
  code this work order adds, and is not to be changed by this work order.
- No id-validation or student-code code exists anywhere in `app/` yet.
- `TESTING.md` has `## Phase 1 — Shell, store, roster import` with sections through `### WO-1.7`; add
  `### WO-1.8 — The id rules, in code` after it.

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

- Write your report to `.claude/dispatch/WO-1.8-result.md`: what you built, file by file; each Acceptance
  line with the command or file that proves it; anything you could not do or chose not to, and why.
- Add the `TESTING.md` section `### WO-1.8 — The id rules, in code` under `## Phase 1 — Shell, store, roster
  import`, after `### WO-1.7`.
- Tick only Acceptance lines you genuinely checked. Do not touch the work order's Status, `ROADMAP.md`, the
  dashboard or `CHANGELOG.md`.

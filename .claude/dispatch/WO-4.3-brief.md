# Brief — WO-4.3 The boundary rule

Dispatched 2026-12-16 by the wo-orchestrator (`/wo next`, row 11 of `plans/work-orders/run-order.md`).

## 1. The work order, quoted in full from `plans/work-orders/phase-4-split-review.md`

## WO-4.3 — The boundary rule

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · 🚩 · **Depends on** WO-3.1
**Closes roadmap** Phase 4 → "🚩 The boundary rule: a code starts a section; every page after it belongs to
that student until the next code. Nothing else is inferred (rubricPrint §3)."

**Why it exists.** This one rule is the whole split. It is simple on purpose: every inference added to it
(page counts, blank pages, a guess at a missing cover) is a way for one student's pages to end up in
another's section without anyone seeing why.

**Reference.** rubricPrint `docs/decisions.md` §3 and `tools/lib/packets.mjs`; qr-spec.md § 2 (only `ours`
starts a section; `not_ours` is a picture; `unknown_format` and `unreadable_payload` quarantine).

**Deliverables**
- `app/core/logic/split.js`: `splitPages(results)` → sections, each `{ from, to, code: { studentId,
  assignmentId } | null, issue? }`, in page order. A page whose code `readPayload()` calls `ours` starts a
  section; `not_ours` and `null` do not; `unknown_format` and `unreadable_payload` start a section marked with
  that issue (so the pages after it are not given to the previous student). Pages before the first code are
  one section with the issue `leading_pages`.
- `tools/tests/split.test.mjs`: the rule and every way it goes wrong — no codes at all, a code on every page,
  a code on the last page, a student's QR pasted into their work (`not_ours`), a `PF2` sheet, two codes for
  the same student in a row (`duplicate_code`, for WO-4.5), and a scan of 210 pages.

**Acceptance**
- [ ] Every section starts at a page with a code, or is the leading section.
- [ ] `not_ours` never starts a section; `unknown_format` and `unreadable_payload` always do, marked.
- [ ] No page is in two sections, and no page is in none (the test sums them).
- [ ] `split.js` imports only inside `app/core/logic/`, and the seam check passes.
- [ ] `node tools/test.mjs` passes.

---

## 2. What to read first

- `CLAUDE.md` (the repo root).
- `plans/work-orders/phase-4-split-review.md`, the top of the file down to "## Running order": the phase's
  four rules, and "A split is a proposal".
- `docs/qr-spec.md` § 2 (Reading a code — on paper): only `ours` starts a section; `not_ours` is a picture;
  `unknown_format` and `unreadable_payload` quarantine.
- `docs/DESIGN.md` § Part 2 (splitting rules).
- `docs/core-contract.md` § 3 (a split and a review write nothing) and § 5 (what belongs in `app/core/logic/`).
- `app/core/logic/README.md` and `app/core/logic/payload.js` (`readPayload()` and the kinds it returns).
- rubricPrint, to lift from: `c:\dev\hwg-rubricPrint\docs\decisions.md` §3 (and §5, §28 for context) and
  `c:\dev\hwg-rubricPrint\tools\lib\packets.mjs`.
- An existing test for the house style: any of `tools/tests/*.test.mjs` (e.g. the payload test).

## 3. The state it starts from

- Last commit: `d297d80` "WO-4.2 and WO-4.10 revised from the field test; run order brought up to date".
  The tree is clean.
- `app/core/logic/` holds `folder-match.js`, `ids.js`, `otsu.js`, `payload.js`, `qr-encode.js` and a
  `README.md`. No `split.js` exists yet.
- `payload.js` (WO-3.1) exports `buildPayload(studentId, assignmentId)` and `readPayload(text)`, which returns
  `{ kind: 'ours', … }`, `{ kind: 'not_ours' }`, `{ kind: 'unknown_format' }` or
  `{ kind: 'unreadable_payload', why, … }`. Decide, and say in the report, what shape `results` takes
  (per-page decoded text or `null`, or per-page `readPayload()` results) and document it in `split.js`.
- WO-4.5 (Quarantine) will build on the `duplicate_code` case this work order's test names; WO-4.2 (reading
  every page) is not built yet, so `splitPages` is tested on hand-made per-page lists, with no scan.
- `TESTING.md` has `## Phase 4 — Split & review a scan` with `### WO-4.1 — Field test on real paper` under it.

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

(This work order has no **Out of scope** list; read it as: the rule and its tests only. No screen, no
rendering, no reading of pages, no quarantine resolution beyond marking the issue, and nothing that writes
the record.)

## 5. Where to report

- Your report: `.claude/dispatch/WO-4.3-result.md`.
- `TESTING.md`: add `### WO-4.3 — The boundary rule` under `## Phase 4 — Split & review a scan`.
- Do not edit `CHANGELOG.md`: the orchestrator drafts that entry for the owner.
- `app/sw.js`: the shell cache is `portfolios-shell-v28` with a hand-maintained `SHELL` list (read its header
  rules 1-2). Whether `core/logic/split.js` joins the list now or when a screen first imports it, follow the
  header's own rule and the history notes (WO-3.1 added payload.js before any screen used it); say what you
  decided, and bump the cache if the list changes.

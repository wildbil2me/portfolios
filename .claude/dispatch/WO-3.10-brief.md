# Brief: WO-3.10 — Warn when the stamp areas hold something

Written by the wo-orchestrator on 2026-12-17, run as `/wo next`: row 21 of `plans/work-orders/run-order.md`,
the first `⬜ NOT STARTED` row whose dependencies are all `✅ DONE` (WO-3.4, done 2026-12-15; WO-3.9, done
2026-12-17). No earlier row was skipped as blocked. (Row 8, WO-2.2, is `🔨 IN PROGRESS` with a hand-run line
owed, not a dispatch candidate.)

## 1. The work order, quoted in full from `plans/work-orders/phase-3-print.md`

## WO-3.10 — Warn when the stamp areas hold something

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** WO-3.4, WO-3.9
**Closes roadmap** Phase 3 → "Warn if the stamp corners of page 1 already hold text."

**Why it exists.** An older prompt with a "Name: ____ Date: ____" line in its header would get the student's
name printed on top of it, and a picture in the top-right corner can break the code (qr-spec.md § 4).

**Reference.** qr-spec.md § 4 (the name block and the code footprint) and § 7 (`stamp_area_not_empty` warns;
a non-white footprint blocks).

**Deliverables**
- `app/core/pdf/stamp-areas.js`: render page 1 of the snapshot (before stamping) at a modest resolution and
  report any non-white pixels inside the name block or the code footprint. → `{ nameBlock, footprint }`,
  each clear or not.
- **On the Print screen**, after export: a caution callout if the name block is not clear (printing still
  allowed after it is read); a danger callout that **blocks** if the code footprint is not clear, saying
  the Doc needs its top-right corner emptied.
- On `/spike/pdf-check/`: a clean sample, one with a "Name:" line, one with an image in the top-right corner.

**Acceptance**
- [ ] The clean sample shows no warning; the "Name:" sample warns and allows printing; the top-right image
      blocks, naming the corner.
- [ ] The check renders page 1 only.
- [ ] `node tools/test.mjs` passes.


## 2. Read first

- `CLAUDE.md` (all of it: the seam rules, no student data in any address, the CSP, `ARCH-10`).
- `docs/qr-spec.md`, all of it, and especially § 4 (the name block and the code footprint: take the
  rectangles from there and nowhere else) and § 7 (`stamp_area_not_empty` warns; a non-white footprint
  blocks).
- `docs/core-contract.md` § 1–3 and § 5 (what belongs in `app/core/pdf/`: libraries handed in, never
  imported by path).
- `docs/libraries.md` (how pdf.js is handed in, and its settings).
- `plans/work-orders/phase-3-print.md`, the header: the note "Testing PDFs without a build or a package
  manager" (rendering is checked in a browser on `/spike/pdf-check/`, not in Node).
- `plans/ROADMAP.md` Phase 3: the box quoted under **Closes roadmap**.
- The code this builds on: `app/core/pdf/preflight.js` and `app/core/pdf/read-code.js` (how the core
  already renders a page with pdf.js handed in, and its canvas), `app/core/pdf/stamp.js` (the stamp
  geometry and `LETTER`), `app/core/pdf/README.md`, `app/shell/libs.js` (loading the libraries),
  `app/shell/print-export.js` (`chosenSnapshot(key)` gives the exported bytes; `paintExport`),
  `app/shell/print.js`, `app/index.html` (the Print screen, and its "Next, not built yet" line),
  `app/spike/pdf-check/index.html` and `pdf-check.js`, `app/sw.js`.
- `.claude/dispatch/WO-3.4-result.md` and `WO-3.9-result.md` for how rendering and the Print screen were
  tested (Node for pure parts; Playwright on localhost for rendering and the screen, with Google calls
  intercepted).

## 3. The state it starts from

- Last commit: `be5d17b WO-3.12: keep the snapshot at I printed it, not at export` (2026-12-17), which
  changed only WO-3.12's text and a roadmap note. The tree is clean.
- WO-3.9 is done: the Print screen exports the chosen tab by route D (`app/shell/print-export.js`), and
  `chosenSnapshot(key)` returns `{ docId, tabId, bytes, pages, ref, sha256 }`. It still uploads the snapshot
  at export; **moving that upload to "I printed it" is WO-3.12's job, not this one's. Leave it as it is.**
- WO-3.4's `app/core/pdf/preflight.js` and `read-code.js` already render pages with pdf.js handed in.
  Reuse that pattern; do not import pdf.js by path in the core.
- `/spike/pdf-check/` (localhost only; `app/_redirects` sends `/spike/*` to `/` on the live site) is where
  rendering checks live. This work order adds three samples there. Any sample PDFs it needs are fictional
  and generated or kept under `data/samples/` or the spike folder, never a real prompt with student data.
- `app/sw.js` cache is `portfolios-shell-v38`. Any new or changed shell file means bumping it and listing
  new files in `SHELL`.
- The Print screen's "Next, not built yet" line in `app/index.html` names the students and printing as
  still to come; it stays true after this work order (adjust only if its words become false).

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

- Your report: `.claude/dispatch/WO-3.10-result.md`. Mark each Acceptance line with what you ran and what
  it printed (for the rendering line, the `/spike/pdf-check/` run in a browser; for "page 1 only", how you
  showed it: e.g. a count of `getPage` calls on a multi-page sample). Say which of the callouts you saw on
  the Print screen itself, and how (Playwright with Google intercepted, or not at all).
- `TESTING.md`: add `### WO-3.10 — Warn when the stamp areas hold something` under
  `## Phase 3 — Print cover sheets`, after `### WO-3.9 — Export the chosen tab, kept as the snapshot`
  (before `## Phase 4`), with any "At the desk" steps a person must run (device and browser named), for
  example exporting a real Doc with a "Name:" header line and one with a top-right image on the live site.

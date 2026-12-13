# Brief — WO-1.2

Dispatched 2026-12-13 by the wo-orchestrator. Build this one work order, write its `TESTING.md` section and
an honest report. Never commit.

## 1. The work order, quoted in full

From `plans/work-orders/phase-1-shell-store-roster.md`:

> ## WO-1.2 — Core and shell folders, the seam check, and the test runner
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · 🚩 · **Depends on** WO-1.1
> **Closes roadmap** Phase 1 → "**Core and shell in separate folders**"
>
> **Why it exists.** The core is copied into Planbook unchanged (core-contract.md § 5). It stays one core only
> if nothing in it reaches into a shell, a roster source or a store. The ROADMAP's Ship 1 criterion "The seam
> holds" asks for a check that fails, not a rule that is remembered. And DESIGN.md § Decisions settled how the
> core is tested: dependency-free Node scripts, run before every push.
>
> **Reference:** core-contract.md § 1 and § 5; rubricPrint's `tools/packets-test.mjs` for the test-script
> pattern.
>
> **Deliverables**
> - `app/core/logic/`, `app/core/pdf/`, `app/google/` and `app/shell/`, each with a short `README.md`
>   saying what belongs in it and what does not (Planbook's `src/README.md` is the model).
> - `tools/check-core.mjs`: reads every `.js` file under `app/core/` and fails, naming the file and line,
>   on any `import` that is not relative and inside `app/core/`, and on any use of `document`, `window`,
>   `localStorage`, `indexedDB`, `fetch` or `XMLHttpRequest` in `app/core/logic/`.
> - `tools/test.mjs`: runs `check-core.mjs` and every `*.test.mjs` under `tools/tests/`, prints one line per
>   test file, and exits non-zero on any failure. No framework: `node:assert` and plain functions.
>   It also fails, naming the path, if a dependency manifest appears anywhere outside `.git/`: a
>   `package.json`, a lockfile (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`), `deno.json` or a
>   `node_modules/` folder (ARCH-10: no package manager). Suggested by the WO-1.1 verifier.
> - A first test proving the seam check works: a fixture core file that imports from `app/shell/` is
>   refused, and a clean one passes.
>
> **Out of scope** — any core feature. The id rules are WO-1.8's.
>
> **Acceptance**
> - [ ] `node tools/test.mjs` passes on the tree and exits 0.
> - [ ] The fixture core file importing from `app/shell/` makes `check-core.mjs` fail, naming the file and line.
> - [ ] A `fetch(` in `app/core/logic/` makes it fail. The same call in `app/google/` does not.
> - [ ] A `package.json` placed anywhere in the repo makes `node tools/test.mjs` fail, naming its path;
>       removing it brings the run back to 0.
> - [ ] `CLAUDE.md` § Layout names the four folders and says to run `node tools/test.mjs` before every push.
>
> **Traps** — `app/core/pdf/` is allowed a canvas but not a global library: the libraries are handed in
> (docs/libraries.md § How the core gets them). A `PDFLib.` reference there is the seam breaking in a
> quieter way, and the check should catch it too.

## 2. Read first

- `c:\dev\portfolios\CLAUDE.md` (note § Layout, which you must update, and the ARCH-10 fence).
- `c:\dev\portfolios\docs\core-contract.md` § 1 (What the core is) and § 5 (Where the code lives).
- `c:\dev\portfolios\docs\libraries.md` § How the core gets them (for the `PDFLib.` trap; consider the other
  vendored globals too: pdf.js, jsQR, fontkit).
- `c:\dev\portfolios\docs\DESIGN.md` § Decisions (how the core is tested).
- `c:\dev\portfolios\plans\ROADMAP.md` Phase 1 and § What "Ship 1" means ("The seam holds").
- `c:\dev\hwg-rubricPrint\tools\packets-test.mjs` — the test-script pattern. Read only; do not copy
  anything from rubricPrint's `package.json` or `node_modules` (rubricPrint is a different repo with
  different rules).
- Planbook's `src/README.md`, the model for the folder READMEs:
  https://github.com/wildbil2me/planbook/blob/main/src/README.md (no local checkout exists on this machine).
- `c:\dev\portfolios\.claude\dispatch\WO-1.1-verdict.md` — where the manifest check was suggested.

## 3. Starting state

- Last commit: `f0b33f8 WO-1.2: add the dependency-manifest check, from the WO-1.1 verdict` (the owner
  amended this work order's Deliverables to add the manifest check). Tree clean.
- `app/` holds `index.html`, `spike/` and `vendor/` only. No `app/core/`, `app/google/` or `app/shell/` yet.
- `tools/` holds only `serve.mjs`. No `tools/test.mjs`, `tools/check-core.mjs` or `tools/tests/`.
- No `package.json` or other manifest exists in the repo (checked).
- WO-1.1 left `TESTING.md` with `## Phase 1 — Shell, store, roster import` and a `### WO-1.1` section;
  add yours after it. `CHANGELOG.md` exists with `## [Unreleased]`; do not add the changelog entry (the
  orchestrator drafts that on the owner's say-so).
- Design note: the acceptance lines that plant a fixture (`fetch(` in `app/core/logic/`, a `package.json`
  anywhere) must be provable without leaving the planted file in the tree. Tests that plant fixtures should
  do so in a temporary directory or clean up after themselves, so `node tools/test.mjs` on the clean tree
  exits 0. Do not leave a fixture core file that imports from `app/shell/` inside the real `app/core/`
  (it would fail the real run); keep fixtures under `tools/tests/` or a temp dir and point the checker at
  them. If `check-core.mjs` needs a root argument to make that possible, give it one.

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

- Your report: `c:\dev\portfolios\.claude\dispatch\WO-1.2-result.md` — what you built, every Acceptance line
  with the command you ran and its output as evidence, anything you could not do, and anything you changed
  outside the Deliverables.
- `TESTING.md`: add `### WO-1.2 — Core and shell folders, the seam check, and the test runner` under
  `## Phase 1 — Shell, store, roster import`.
- You may tick an Acceptance line in the phase file only if you genuinely checked it. Do not change the
  work order's Status field.

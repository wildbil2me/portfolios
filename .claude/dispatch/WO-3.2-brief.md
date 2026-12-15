# Brief — WO-3.2 The libraries handed in, and a browser check page

Dispatched 2026-12-15 by the wo-orchestrator (`/wo next`: row 2 of `plans/work-orders/run-order.md`; its
one dependency, WO-3.1, is ✅ DONE).

## 1. The work order, quoted in full from `plans/work-orders/phase-3-print.md`

## WO-3.2 — The libraries handed in, and a browser check page

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** WO-3.1
**Closes roadmap** (no box)

**Why it exists.** `core/pdf/` never names a library path or reads a global; the shell loads the libraries
and hands them in as one object (libraries.md § How the core gets them). That loader has to exist before the
first stamp, and it has to load the libraries only on the screens that need them, so the rest of the app
pays nothing (the same rule the module will live under in Planbook). And rendering can only be checked in a
browser, so later work orders need one page to check it on.

**Reference.** libraries.md § What is vendored and § How the core gets them; `tools/tests/vendor.test.mjs`
(the checksums); `app/_redirects` (how `/spike/*` stays off the live site, WO-1.17).

**Deliverables**
- `app/shell/libs.js`: `loadPdfLibs()` → `{ PDFLib, fontkit, pdfjs, jsQR, fonts }`, loading the three
  classic scripts and pdf.js's module once, on first call, and the Noto Sans bytes. A missing library is a
  named error at the hand-over. Called by the Print and File screens only.
- `tools/tests/lib/vendored.mjs`: the Node loader for pdf-lib, fontkit, jsQR and the fonts, from
  `app/vendor/`, with no package manager. Used by every later PDF test.
- `app/spike/pdf-check/`: a localhost-only page (covered by `/spike/*` in `_redirects`) that loads the
  libraries through `libs.js` and exposes each check later work orders add, with a result a script can read.
- libraries.md § How the core gets them corrected: tests load the vendored files, never npm copies.
- `tools/tests/addresses.test.mjs` and `sw.test.mjs` updated for whatever they ask about the new loads.
- Shell cache version bumped, and the vendored files added to the shell's cache list if the Print and File
  screens must work offline once loaded (say which, and why, in the result).

**Out of scope**
- Any stamping, rendering or decoding beyond proving each library loaded.

**Acceptance**
- [ ] `loadPdfLibs()` returns all five, and a second call does not load anything again.
- [ ] Opening Roster or Assignments loads no PDF library (the network panel).
- [ ] The Node loader hands a test pdf-lib, fontkit, jsQR and the fonts with no `package.json` or
      `node_modules` anywhere, and `node tools/test.mjs` (which refuses both) passes.
- [ ] `/spike/pdf-check/` loads on localhost and redirects to `/` on the live site (`redirects.test.mjs`).
- [ ] The conformance check shows no new violation.


The phase file's preamble also binds this work order (read it in full): the "already decided" list, and
**"Testing PDFs without a build or a package manager"** — pdf-lib, fontkit and jsQR are plain UMD files that
load in Node from `app/vendor/` (read the file, run it in a `vm` context or with `createRequire`); rendering
is not Node-testable (pdf.js needs a canvas), so rendering checks happen in a browser on the localhost-only
page this work order makes, which the verifier drives with Playwright. It also says libraries.md § How the
core gets them ("the core's tests hand in the npm copies") predates the no-`node_modules` check and that
**WO-3.2 corrects it**.

## 2. Read first

- `c:\dev\portfolios\CLAUDE.md` (all of it: the CSP, the address rule, the `ARCH-10` fence, `/spike/*`).
- `c:\dev\portfolios\plans\work-orders\phase-3-print.md`, the preamble above the running-order table.
- `c:\dev\portfolios\docs\libraries.md` (all of it; § What is vendored, § How the core gets them, and
  § Proven before vendoring, whose two settings — `updateMetadata: false`, `embedFont(…, { subset: true,
  customName: 'PFName' })` — later work orders need; this one only proves each library loaded).
- `c:\dev\portfolios\docs\core-contract.md` § 1–3 and § 5, and `app/core/pdf/README.md`, `app/shell/README.md`.
- `c:\dev\portfolios\app\vendor\` (pdf-lib-1.17.1, fontkit-1.1.1, jsqr-1.4.0, pdfjs-6.5.438, noto-sans-2.015)
  and `tools/tests/vendor.test.mjs` (the checksums).
- `c:\dev\portfolios\app\_redirects`, `app/_headers` and `tools/tests/redirects.test.mjs`,
  `headers.test.mjs`, `addresses.test.mjs`, `sw.test.mjs`; `tools/serve.mjs`.
- `c:\dev\portfolios\app\sw.js` (the header's rules: SHELL is a hand-maintained list, CACHE a hand-bumped
  string) and `app/shell/nav.js` (the Print and File screens).
- `c:\dev\portfolios\tools\test.mjs` and `tools\check-core.mjs` (how tests are found, the seam check, the
  `ARCH-10` refusals). Note `tools/tests/lib/` is new; make sure the runner does not mistake it for tests
  and the seam check stays meaningful.
- WO-3.1's Node use of jsQR in `tools/tests/qr-encode.test.mjs`: the new Node loader should become the one
  place that does this (moving that test onto it is in scope only if it is a pure substitution).
- Existing spike pages in `app/spike/` (`tab-export/`, `csp/`) for how a localhost-only page is laid out
  and styled.
- **rubricPrint:** `c:\dev\hwg-rubricPrint` — if it has a library loader or a browser test page, read it
  before deciding the shape of `libs.js`; `docs/decisions.md` for anything on library loading.

## 3. The state it starts from

- Last commit: `213e365 WO-3.1: changelog entry; Phase 3 in progress` (2026-12-15). Tree clean.
- Phase 1 is done; WO-3.1 is ✅ DONE. WO-3.1 left `app/core/logic/payload.js` and `qr-encode.js`, their
  tests (`payload.test.mjs`, `qr-encode.test.mjs`, which already load the vendored jsQR in Node), the
  service worker at `portfolios-shell-v17`, and a `### WO-3.1` section under `## Phase 3 — Print cover
  sheets` in `TESTING.md`.
- `app/core/pdf/` holds only `README.md`. `app/shell/` has no library loader.
- The Print and File screens exist only as nav entries (`app/shell/nav.js`: `print`, `file`); there is no
  Print or File screen code yet. "Called by the Print and File screens only" means: nothing on Roster or
  Assignments may call or import `libs.js`; wire it so those screens can call it when they arrive, and say
  in the result how the network-panel Acceptance line can be checked today.
- `/spike/*` already redirects to `/` on the live site (`_redirects`, WO-1.17); `tools/serve.mjs` does not
  apply it, so spike pages run on localhost.
- Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`. At the
  last run: `0 violations · 1 warning` (`mockups/interface.html:96 [SHAPE-01]`, predating this work).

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

- Your report: `c:\dev\portfolios\.claude\dispatch\WO-3.2-result.md` — what you built, every Acceptance
  line with the command or file that shows it, what you decided and why (including the offline-cache
  decision the Deliverables ask for), and anything left open.
- `TESTING.md`: a section `### WO-3.2 — The libraries handed in, and a browser check page` under
  `## Phase 3 — Print cover sheets`, after WO-3.1's.
- Do not edit the work order's Status, the roadmap, the dashboard or `CHANGELOG.md`; the orchestrator
  handles those on the owner's say-so. You may tick Acceptance lines you genuinely checked by command.

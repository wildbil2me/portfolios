**PASS**

WO-1.2 (core and shell folders, the seam check, the test runner) passes. All five Acceptance lines are verified, the mechanical pass is clean, and nothing needs a human.

## Acceptance

1. **Verified: `node tools/test.mjs` passes on the tree and exits 0.** I ran it myself. It printed `ok check-core.mjs: 0 file(s) under app/core/`, `ok no dependency manifest outside .git/ (ARCH-10)`, `ok tools/tests/check-core.test.mjs`, `ok tools/tests/manifests.test.mjs` and `all passed`, with EXIT=0.
   - I also checked that a failing test makes the run fail. I put a test file containing `assert.equal(1,2)` in `tools/tests/` for one run, then deleted it. The runner printed `FAIL tools/tests/zz-verifier.test.mjs` with the assertion beneath, then `1 failed`, and exited 1.
2. **Verified: the fixture core file that imports from `app/shell/` makes `check-core.mjs` fail, naming the file and line.**
   - `node tools/check-core.mjs tools/tests/fixtures/imports-shell/app/core` printed `tools/tests/fixtures/imports-shell/app/core/logic/imports-shell.js:4  import '../../shell/screen.js' leaves ...` and exited 1.
   - The same import planted in the real `app/core/logic/` was refused at `:1` with EXIT=1. I removed it.
   - `tools/tests/check-core.test.mjs` asserts this file and line on every run.
3. **Verified: a `fetch(` in `app/core/logic/` makes it fail, and the same call in `app/google/` does not.** I planted a 3-line file at `app/core/logic/zz-verifier-plant.js`.
   - `check-core.mjs` printed `app/core/logic/zz-verifier-plant.js:2  fetch: core/logic/ is pure ...` with EXIT=1, and `test.mjs` exited 1.
   - I moved the same file to `app/google/`. The check printed `check-core: ok, 0 file(s)` with EXIT=0. I removed the file.
4. **Verified: a `package.json` anywhere makes `node tools/test.mjs` fail, naming its path, and removing it brings the run back to 0.**
   - `docs/package.json` gave `FAIL no dependency manifest ...` with `docs/package.json` named beneath, and EXIT=1.
   - A root `package.json` gave the same failure naming `package.json`, EXIT=1.
   - An empty `app/vendor/node_modules/` folder was also named.
   - After removing all three, the run printed `all passed`, EXIT=0.
5. **Verified: `CLAUDE.md` § Layout names the four folders and says to run `node tools/test.mjs` before every push.** The `app/` row names `app/core/logic/`, `app/core/pdf/`, `app/google/` and `app/shell/`. Beneath the table, in bold: "Run `node tools/test.mjs` before every push."
   - The `tools/` row was also updated to list `test.mjs`, `check-core.mjs` and `tests/`.

**The trap (`PDFLib.` in `core/pdf/`) is caught.** I planted `PDFLib.PDFDocument.load(b)` in the real `app/core/pdf/`. The check printed `app/core/pdf/zz-verifier-plant.js:1  PDFLib: a library read as a global ...` and exited 1. I removed it. The fixture `pdflib-global/` covers this too, along with `fontkit`, `jsQR`, `pdfjsLib`, `window.PDFLib` and `globalThis.jsQR`.

After every file I planted, `git status --short` matched the starting state exactly.

## Mechanical pass

- **`node tools/test.mjs`:** 4 `ok` lines, `all passed`, EXIT=0.
- **`conformance.mjs c:/dev/portfolios --skip design/`:** `PASS — 0 violations across 1 app`, with 3 warnings. All three are in files this work order did not touch:
  - TOUCH-04 at `app/index.html:53`
  - TOUCH-04 at `app/spike/tab-export/index.html:65`
  - SHAPE-01 at `mockups/interface.html:96`
- **`git status --short`:** shows `M` for `CLAUDE.md`, `TESTING.md` and the phase-1 file. It shows `??` for `.claude/dispatch/WO-1.2-brief.md`, `.claude/dispatch/WO-1.2-result.md`, `app/core/`, `app/google/`, `app/shell/`, `tools/check-core.mjs`, `tools/test.mjs` and `tools/tests/`.
- **Commits:** `git log -1` is still `f0b33f8`, the brief's starting commit. Nothing was committed or pushed.
- **Standing sweep:** clean.
  - No dependency manifest.
  - No `prefers-color-scheme` or `data-theme`.
  - No CSS custom property.
  - `localStorage` appears only in prose and in the ban list.
  - No imports from the core to outside it, because the core has no code yet.
  - No student data, no ids in URLs, no `.env` touched.
  - `findManifests` skips names starting with `.env` without opening them, which follows the rule.
- **Browser check:** none done, because there is no screen in this work order.

## Fixture assumption

The real `app/core/` holds no `.js` files yet. A checker that never opened a file would still pass line 1, and the tests only use their own fixture trees. My planted files break that assumption. Planted in the real tree, the `fetch(`, the shell import and the `PDFLib.` were each refused at the right file and line. The manifest walk was likewise tested on the real repo, not only on the test's temporary folder.

## Boundaries

- **Out of scope was honoured.** There is no core feature and no id rule; the folders hold only READMEs. A few small additions go past the literal Deliverables. Each one is tested and documented, and in my judgement none is a scope breach:
  - `require(` and `import(computed)` are refused.
  - Files in the core outside `pdf/` are held to `logic/`'s rules.
  - Library globals are refused in `logic/` as well as `pdf/`.
  - `.mjs` files are scanned as well as `.js`.
- **Ticks are true.** The five `[x]` lines in the `TESTING.md` § WO-1.2 section match what I reproduced, and none is a 👤 line. The phase-file Acceptance boxes are still unticked.
- **Status field.** `🔍 AWAITING VERDICT — 2026-12-13` was set by the orchestrator, which README line 50 allows. One formatting nit: README line 87 says only DONE, STRUCK and DEFERRED carry a date.
- **The reasoning survived.** The check fails rather than relying on a remembered rule, and it uses no dependencies.

**Something for the owner to decide.** The four READMEs sit under `app/`, as the work order requires, so Cloudflare Pages will publish them as public `.md` files. The implementer flagged this and left it alone.

## Files inspected

- c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md
- c:\dev\portfolios\plans\work-orders\README.md
- c:\dev\portfolios\.claude\dispatch\WO-1.2-brief.md
- c:\dev\portfolios\.claude\dispatch\WO-1.2-result.md
- c:\dev\portfolios\tools\check-core.mjs
- c:\dev\portfolios\tools\test.mjs
- c:\dev\portfolios\tools\tests\check-core.test.mjs
- c:\dev\portfolios\tools\tests\manifests.test.mjs
- c:\dev\portfolios\tools\tests\fixtures\ (all files, including README.md)
- c:\dev\portfolios\app\core\logic\README.md
- c:\dev\portfolios\app\core\pdf\README.md
- c:\dev\portfolios\app\google\README.md
- c:\dev\portfolios\app\shell\README.md
- c:\dev\portfolios\CLAUDE.md (diff)
- c:\dev\portfolios\TESTING.md
- c:\dev\portfolios\docs\core-contract.md (the `google/` sync lines)

## What comes next

Row 3 is **WO-1.3, The frame** (size M), which depends only on WO-1.2. Once the owner accepts this verdict, its dependency is met. **WO-1.8, The id rules in code** (row 8) also depends only on WO-1.2, so it becomes unblocked too.

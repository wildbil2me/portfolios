# Result — WO-1.2: Core and shell folders, the seam check, and the test runner

Implementer, 2026-12-13. Nothing committed or pushed.

## 1. Acceptance

**1. `node tools/test.mjs` passes on the tree and exits 0.** Met. Last run, after every edit:
```
ok    check-core.mjs: 0 file(s) under app/core/
ok    no dependency manifest outside .git/ (ARCH-10)
ok    tools/tests/check-core.test.mjs
ok    tools/tests/manifests.test.mjs

all passed
exit 0
```
I also checked that the runner fails when it should. A planted `tools/tests/zz-planted.test.mjs` that sets
`process.exitCode = 1` printed `FAIL  tools/tests/zz-planted.test.mjs / exited with code 1 / 1 failed` and
exited 1. I then removed it.

**2. The fixture core file importing from `app/shell/` makes `check-core.mjs` fail, naming the file and line.** Met.
The fixture is `tools/tests/fixtures/imports-shell/app/core/logic/imports-shell.js`, and line 4 imports
`../../shell/screen.js`. Running `node tools/check-core.mjs tools/tests/fixtures/imports-shell/app/core` printed
`tools/tests/fixtures/imports-shell/app/core/logic/imports-shell.js:4  import '../../shell/screen.js' leaves tools/tests/fixtures/imports-shell/app/core/: ...`
and exited 1. `check-core.test.mjs` asserts exactly one refusal, at that file and line 4. I also planted the same
import in the real `app/core/logic/planted.js`. It was refused as `app/core/logic/planted.js:2 ...` with exit 1,
and I removed the file.

**3. A `fetch(` in `app/core/logic/` makes it fail. The same call in `app/google/` does not.** Met.
- With `export const f = (u) => fetch(u);` planted at `app/core/logic/planted.js`, `node tools/check-core.mjs`
  printed `app/core/logic/planted.js:1  fetch: core/logic/ is pure: ...` and exited 1.
- The same file at `app/google/planted.js` gave `check-core: ok, 0 file(s) under app/core/` and exit 0.
- Both planted files are removed. The fixture tree `tools/tests/fixtures/fetch-in-logic/` keeps the pair for good
  (the same file in `app/core/logic/` and in `app/google/`), and the test asserts one refusal, at line 4 of the
  logic file.

**4. A `package.json` placed anywhere in the repo makes `node tools/test.mjs` fail, naming its path; removing it brings the run back to 0.** Met.
- `app/core/package.json` gave `FAIL  no dependency manifest outside .git/ (ARCH-10)`, then
  `app/core/package.json  is a package-manager file; ...`, and exit 1.
- A root `package.json` failed the same way, with the path `package.json`, and exit 1.
- After each was removed, the run printed `all passed` with exit 0.
- `tools/tests/manifests.test.mjs` plants files in an OS temporary folder. It covers all five file kinds and
  `node_modules/` at depth, checks that `.git/` is skipped, and checks that `node_modules/` is reported once and
  not walked.

**5. `CLAUDE.md` § Layout names the four folders and says to run `node tools/test.mjs` before every push.** Met.
- The `app/` row of the Layout table names `app/core/logic/`, `app/core/pdf/`, `app/google/` and `app/shell/`.
- The `tools/` row names `test.mjs`, `check-core.mjs` and `tests/`.
- A new paragraph under the table, still inside § Layout, opens with **Run `node tools/test.mjs` before every push.**

**Conformance:** `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed
`PASS — 0 violations`. Its 3 warnings were there before this work order and are not in files I touched.

**Phase-file ticks:** I tried to tick these five lines in `plans/work-orders/phase-1-shell-store-roster.md`.
The permission classifier denied the edit, so they are still `[ ]` there. The file's `M` status in git is the
orchestrator's change from before I started; I made no change to it. In `TESTING.md` the five lines are ticked,
each with its evidence.

## 2. Files changed

New:
- `app/core/logic/README.md`, `app/core/pdf/README.md`, `app/google/README.md`, `app/shell/README.md`
- `tools/check-core.mjs`
- `tools/test.mjs`
- `tools/tests/check-core.test.mjs`: 39 checks
- `tools/tests/manifests.test.mjs`: 3 checks
- `tools/tests/fixtures/README.md`, plus four fixture trees:
  - `clean/`: core logic and pdf files, `app/google/adapter.js`, `app/shell/screen.js`
  - `imports-shell/`
  - `fetch-in-logic/`
  - `pdflib-global/`

Modified:
- `CLAUDE.md`: § Layout only.
- `TESTING.md`: the new `### WO-1.2` section.

## 3. Decisions the work order did not settle

- **`check-core.mjs` takes an optional core-folder argument.** It defaults to `app/core/`. The tests point it at
  the fixture trees, so no fixture ever sits in the real core. It also exports `checkCore(dir)`, which returns
  `{ files, refusals: [{file, line, message}] }`.
- **The `PDFLib.` trap is caught by name.**
  - In all of `app/core/`, the bare identifiers `PDFLib`, `fontkit`, `jsQR` and `pdfjsLib` are refused. So are
    `window.`, `globalThis.` or `self.` followed by one of them.
  - They are allowed only as properties, e.g. `libs.PDFLib.PDFDocument`, or as object keys.
  - Consequence: `const { PDFLib } = libs` is refused, because a regex check cannot tell a destructured name from
    the global. The convention is therefore to always name the handed object. `app/core/pdf/README.md` says so,
    and a test covers it.
  - `pdfjs`, the handed-in key for pdf.js, is not refused. pdf.js is an ES module, so reaching for it directly
    would be an import out of the core, which the import rule already catches.
- **What counts as an import.** Checked: static `import ... from`, `export ... from`, side-effect `import '...'`,
  and `import('literal')`. Refused outright: `import(expr)` with a computed path (it cannot be checked) and
  `require(`. `import.meta` is allowed.
- **Logic rules apply everywhere in the core except `pdf/`.** A file directly in `app/core/` or in a new
  subfolder is held to `logic/`'s rules. Stricter by default means a new folder cannot slip past.
- **How the check reads code.**
  - Comments and string contents are blanked first, so a comment or message that names `fetch` is not refused.
  - Template `${...}` stays as code and is checked.
  - Regex literals are skipped by a heuristic.
  - Properties (`o.fetch`) and object keys (`{ fetch: 1 }`) pass. A shorthand `{ fetch }` and a spread
    `...document` are refused.
- **Known limit:** the import scan runs on code with comments blanked but strings intact. A string literal whose
  text looks like `import x from '../../shell/y.js'` would be refused. That errs safe, so I left it.
- **Manifest walk.** `findManifests(root)` lives in and is exported from `test.mjs`, which has a main-guard so the
  test can import it.
  - It skips `.git/`.
  - It skips any entry whose name starts with `.env` without opening or naming it (CLAUDE.md's rule).
  - It reports a `node_modules/` folder once and does not walk it.
  - It does walk the gitignored `data/`, since the rule is "anywhere outside `.git/`".
- **Runner output.** Each test file runs in its own `node` process. A failing file's output is printed indented
  under its `FAIL` line, followed by `exited with code N`. The fixtures folder is never searched for tests.
- **The READMEs sit under `app/`**, as the deliverable requires. That means Cloudflare Pages will publish them.
  They are harmless prose, but the owner may want `.md` excluded from the publish later. I did not act on this.

## 4. Out-of-scope temptations declined; conventions set

- **Declined:**
  - Any core code.
  - A pre-push git hook.
  - Adding `navigator`, `self` or `globalThis` as bare banned names in `logic/` (only the forms that reach a banned
    name or library are refused).
  - Restricting `app/google/` (it must not import `app/shell/`, but the work order checks only the core).
  - Changing the publish settings for the READMEs.
- **Conventions set**, since none existed:
  - Test files are `tools/tests/*.test.mjs`, written in rubricPrint's `check(label, ...)` pattern with
    `node:assert/strict`.
  - Each test prints `ok`/`FAIL` lines, ends with `all passed` or `N failed`, and sets `process.exitCode`.
  - Fixtures go in `tools/tests/fixtures/<case>/app/...`, one reason to fail per tree.
  - Planted cases go in `os.tmpdir()` and are removed in `finally`.
  - Tool scripts export their function and run only when invoked directly (the main-guard).

## 5. Draft CHANGELOG entry (under `## [Unreleased]`)

```
### Added
- WO-1.2: the core and shell folders (`app/core/logic/`, `app/core/pdf/`, `app/google/`, `app/shell/`), each
  with a README saying what belongs in it. `tools/check-core.mjs`, the seam check: it refuses, by file and
  line, any import that leaves `app/core/`, any DOM, storage or network use in `core/logic/`, and any vendored
  library read as a global (`PDFLib`, `fontkit`, `jsQR`, `pdfjsLib`). `tools/test.mjs`, the test runner: it runs
  the seam check and every `tools/tests/*.test.mjs`, and fails on any `package.json`, lockfile, `deno.json` or
  `node_modules/` (ARCH-10). Run it before every push.
```

**Verdict: PASS WITH MANUAL CHECKS**

Nothing failed. Seven of the eight Acceptance lines are ✅, each checked from my own runs. The one 🙋 line needs a deploy: I checked its localhost half here, and the live redirect is still open.

## Manual checklist for the owner (one sitting, laptop, Chrome)
- [ ] Deploy, then open https://portfolios.hwgteach.com/spike/ and https://portfolios.hwgteach.com/spike/csp/. Both should end on `https://portfolios.hwgteach.com/` with the app showing. `curl -sI https://portfolios.hwgteach.com/spike/` should show `301` and `location: /`.
  - Done here: `/spike/*  /  301` is in `c:\dev\portfolios\app\_redirects` and the redirects test guards it.
  - Still physical: proving that Pages applies the rule over the matching files.
- [ ] Optional, already shown by curl: restart `node tools/serve.mjs` and check that its start-up line says "localhost only".

## Acceptance
1. **Each escape fails `check-core.mjs`, and `check-core.test.mjs` holds each case.** ✅
   - I put each escape in its own scratch `core/logic/` file, outside the repo, and ran `node tools/check-core.mjs <scratch>`. All seven named cases plus the other new names exited 1, with refusals such as:
     - `import(…) with a computed path cannot be checked`
     - `a global object read by a computed name`
     - `navigator:`, `WebSocket:`, `sessionStorage:`
     - `import '../../shell/w.js' leaves …` together with `Worker:`, for the `new Worker(new URL(...))` case
     - `import '../../shell/w.js' leaves …` for `import.meta.resolve`
     - `caches`, `EventSource`, `SharedWorker`, `importScripts`, `location`, `open`, `self.open`
   - The HEAD check (`git show HEAD:tools/check-core.mjs`) on the same core refused only the old `window` case.
   - The new `check-core.test.mjs` run against the HEAD check gave `24 failed`; against the new check it passes.
   - `dialog.open`, `doc.location` and `{ open: 1, location: 2 }` pass.
2. **Each form in item 2 is matched by the sink list, with a fixture for each.** ✅
   - All 11 fixtures are in `tools/tests/addresses.test.mjs` at lines 152–163.
   - I ran them against the HEAD `SINK` regex: it printed `MISSED` for all 11. The new regex matches them all, because the test passes.
   - Four new matches in `app/spike/` (`innerHTML = ''` and a constant `<span>`) went on the `SINKS` allow-list with reasons; the regex was not loosened, as the Traps require.
3. **`curl /%E0` returns 400, and the server keeps answering.** ✅ `curl -i http://localhost:5178/%E0` returned `HTTP/1.1 400 Bad Request` with the CSP and Referrer-Policy headers. The next requests `/`, `/spike/` and `/spike/csp/` returned `200`, and `/spike/` has the title "Folder access test". The fix is the `try` around `decodeURIComponent` in `tools/serve.mjs:47-49`.
4. **`_headers` and DESIGN.md state the Google-host limit.** ✅
   - `app/_headers`: the "THE FENCE'S LIMIT (WO-1.17)" comment under `connect-src`.
   - `docs/DESIGN.md:362-370`, in § Architecture.
   - Both say that Forms and Cloud Storage accept data from anyone, and that what keeps this acceptable is vendored, checksummed scripts, no inline script and no `eval`. The header line itself is unchanged, and `headers.test.mjs` passes.
5. **`_redirects` sends `/spike/*` to `/`, and a test fails if the rule goes.** ✅ The rule is at `app/_redirects:14`, with a comment saying why. I deleted it in a scratch copy of the repo and `tools/tests/redirects.test.mjs` failed with "expected exactly one /spike/* rule", exit 1.
6. **🙋 Live `/spike/` and `/spike/csp/` land on the app; localhost still serves the spike.** Localhost half verified (200, "Folder access test"); the live redirect is the checklist item above.
7. **One changed byte of a vendored file fails `node tools/test.mjs`.** ✅ In a scratch copy of the repo I flipped one byte of `app/vendor/pdf-lib-1.17.1/pdf-lib.min.js`. `node tools/test.mjs` exited 1, and `vendor.test.mjs` named the file: `pdf-lib-1.17.1/pdf-lib.min.js: sha256 4b2efbd7…, docs/libraries.md says 0f9a5cad…`. The real `app/vendor/` matches its checksums and `git status` shows no change there.
8. **`node tools/test.mjs` passes; nothing in `app/` is newly refused.** ✅ It printed `all passed` (exit 0), and the seam check printed `ok … 1 file(s) under app/core/`. No code in `app/` changed.

## Mechanical pass
- `node tools/test.mjs`: every line `ok`, including the new `redirects.test.mjs` and `vendor.test.mjs`, then `all passed`, exit 0.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`: `PASS — 0 violations`, with the one existing warning (`mockups/interface.html:96 [SHAPE-01]`).
- `git status --short`: 12 modified files and 4 untracked, all in this work order's scope. There are no changes under `app/vendor/` or `app/spike/`, and no dependency manifest.
- `git log -1`: still `6151fe8`, the brief's starting commit, so nothing was committed.
- Sweep:
  - No `prefers-color-scheme`, `data-theme` or CSS custom property in `app/`.
  - The `app/` changes are comments, `_redirects` and a README, so no new storage key and nothing in an address.
- In the phase file only the Status line changed, set by the orchestrator. TESTING.md has no ticks, and neither does any 🙋 line.

## Fixture assumption
- **Address test:** it greps one line at a time, and every new fixture is one line. A link split across lines would pass unseen: `Object.assign(a, {\n href: u })` or `setAttribute(\n 'href', …)`. No fixture tests that. It is not in the Acceptance list, and the old `setAttribute` pattern had the same limit.
- **Seam check:**
  - Every escape fixture names the global directly, so `const g = globalThis; g.fetch()` still gets through. The implementer reported this and chose not to fix it.
  - Every pass fixture uses `open` and `location` only as reads or `key:` entries. Defining them as names is refused in `core/logic/`, which I confirmed on scratch files: `{ open() {} }`, `class D { open() {} get location() {} }` and `const { open } = dialog`.
  - This follows the Trap's literal instruction ("the way `LIBRARY_GLOBALS` is handled"), and the implementer disclosed it as a known cost. But it is stricter than the Trap's intent: a Phase 3 core object with an `open()` method would be refused. This is for the owner to decide, not a ❌.

## Boundaries
- **Out of scope:** respected. `_redirects` is not applied in serve.mjs, `app/spike/` is not deleted, `sw.test.mjs` is untouched and no CACHE bump was made.
- **Small additions beyond the Deliverables, all disclosed:**
  - `vendor.test.mjs` also fails on a file in `app/vendor/` that has no checksum line.
  - Computed-global reads are refused in `core/pdf/` too. The Deliverable doesn't limit that one to `logic/`.
  - `app/core/logic/README.md` and `docs/libraries.md` were updated so their text matches the new checks.
- **Implementer's checks:** the implementer flipped bytes in the real `app/vendor/` and edited the real `_redirects`, then restored both. The brief allows this. I confirmed both are byte-identical now: the checksum test passes and `git status` is clean.
- **No automated test for the serve.mjs 400.** I read "a test for each check change" as covering the checks only; serve.mjs is not a check.

## Housekeeping
The local server I started (background task b443nq9xg, PID 3616) could not be stopped: auto mode refused `taskkill`. It should end with this session. If it is still listening on 5178, stop it by hand.

## Files inspected
- c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md
- c:\dev\portfolios\.claude\dispatch\WO-1.17-brief.md
- c:\dev\portfolios\.claude\dispatch\WO-1.17-result.md
- c:\dev\portfolios\tools\check-core.mjs
- c:\dev\portfolios\tools\tests\check-core.test.mjs
- c:\dev\portfolios\tools\tests\addresses.test.mjs
- c:\dev\portfolios\tools\tests\redirects.test.mjs
- c:\dev\portfolios\tools\tests\vendor.test.mjs
- c:\dev\portfolios\tools\serve.mjs
- c:\dev\portfolios\app\_redirects
- c:\dev\portfolios\app\_headers
- c:\dev\portfolios\app\core\logic\README.md
- c:\dev\portfolios\docs\DESIGN.md
- c:\dev\portfolios\docs\libraries.md
- c:\dev\portfolios\CLAUDE.md
- c:\dev\portfolios\TESTING.md (§ WO-1.17)

Scratch evidence is in C:\Users\wtoomey\AppData\Local\Temp\claude\s\823427183250\scratchpad\wo117

## What comes next
WO-1.17 is row 17, the last in Phase 1's running order, so Phase 1 has no next work order to run. Phase 1 closes when:
- WO-1.17's 🙋 live-redirect check passes;
- WO-1.15 (🔨 IN PROGRESS) passes its owed 🙋 cancelled-read check. It is a 🚩 work order, and the phase "is not closed until both [WO-1.15 and WO-1.16] pass".

There is no Phase 2 work-order file in `plans/work-orders/` yet, so Phase 2 (Google sign-in & portfolio folders) has no work order to run. Its orders have to be written first. WO-G1 also lists WO-1.17 among its dependencies, and it is not ready: it needs WO-1.15 done and every Phase 2–5 work order.

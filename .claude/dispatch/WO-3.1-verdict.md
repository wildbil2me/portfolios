**PASS**

There are no failed lines and nothing needs a human. WO-3.1 has no screen, so every Acceptance line could be checked from Node.

## Acceptance, line by line

1. **Every rule in qr-spec.md § 1 and § 2 has a test, and the tests pass.** ✅ verified.
   - `node tools/test.mjs` printed `ok    tools/tests/payload.test.mjs`.
   - § 1 is covered in `C:\dev\portfolios\tools\tests\payload.test.mjs`: the format, exactly two `|`, the 41-byte longest payload fits, "42 cannot occur" (a sweep of 30 × 20 length pairs), over-length / `|` / space / non-ASCII / empty ids return `id_not_encodable` naming the id, case kept, and a source check that payload.js imports `./ids.js` and holds no alphabet or limit.
   - § 1's random-code alphabet is already tested in `C:\dev\portfolios\tools\tests\ids.test.mjs:146` (WO-1.8).
   - § 2 rules 2 to 5 are each tested, including `PF2|…` returning `unknown_format`, a third `|` returning `field_count` with `fields: 4`, and a non-`PF` code returning `not_ours`.
   - **Interpretation:** § 2 rule 1 (decode the crop window, then the full-page deep pass) is reading a page. The work order's Out of scope gives that to WO-3.4, and its Deliverables scope the tests to § 2 rules 2–4. I accepted this line on that basis. The implementer raised the same point openly in the result file.

2. **The encoder has no version parameter, and a matrix is always 29 × 29.** ✅ verified.
   - `C:\dev\portfolios\app\core\logic\qr-encode.js`: `export function encodeQr(text)` takes one argument. The only tables are version 3's constants (`TOTAL_CODEWORDS = 70`, `EC_CODEWORDS = 26`, alignment centre 22).
   - rubricPrint's `VERSIONS`, `chooseVersion` and `maxVersion` (`c:\dev\hwg-rubricPrint\app\qr.js:28,113`) were not brought across.
   - 43 bytes or more returns `{ ok:false, reason:'id_not_encodable', bytes, max:42 }` rather than a larger symbol.
   - The tests assert `encodeQr.length === 1`, that a second argument changes nothing, and that every length from 0 to 42 gives 29 × 29 booleans.

3. **The longest payload, a random-code id and a Planbook `s_…` id decode through the vendored jsQR in Node to exactly their payloads.** ✅ verified.
   - `C:\dev\portfolios\tools\tests\qr-encode.test.mjs` loads `app/vendor/jsqr-1.4.0/jsQR.js` with `createRequire` (no npm copy). Each of the three payloads decodes exactly, as version 3.
   - I also ran my own check: 3,000 random valid id pairs went through build, encode, jsQR and `readPayload`. All 3,000 came back as `ours` with exactly their ids and version 3 (0 failures).

4. **Both files import only inside `app/core/logic/`, and the seam check passes.** ✅ verified.
   - payload.js has one import, `./ids.js`. qr-encode.js has no imports.
   - `node tools/check-core.mjs` printed `check-core: ok, 3 file(s) under app/core/, nothing reaches outside the core`.

5. **`node tools/test.mjs` passes.** ✅ verified. It printed `ok` on all 28 lines, then `all passed`, exit 0.

## Mechanical pass

- `node tools/test.mjs`: `ok` for check-core, for the no-manifest check (`ARCH-10`) and for all 26 test scripts, including `payload.test.mjs`, `qr-encode.test.mjs` and `sw.test.mjs`. Ended `all passed`, exit 0.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`: `0 violations · 1 warning`, then `PASS — 0 violations across 1 app`. The warning is `mockups/interface.html:96 [SHAPE-01] border-radius: 9px`, which predates this work order.
- `git status --short`:
  - Modified: TESTING.md, app/sw.js, docs/libraries.md, plans/work-orders/phase-3-print.md.
  - Untracked: the two dispatch files, payload.js, qr-encode.js and the two tests.
- `git log -1`: `f6cbb29`, the brief's starting commit. **Nothing was committed or pushed.**
- Standing sweep, all clean:
  - No dependency manifest, lockfile or `node_modules`.
  - No `.env` touched.
  - No `prefers-color-scheme`, `data-theme` or CSS custom property.
  - No `localStorage`, DOM, `fetch` or web address in either core file.
  - No real student data; the fixtures are fictional ids.
  - No browser pass was needed, because nothing has a screen.

## Fixture assumption

The encoder picks one of 8 masks per payload. The tests' fixtures are mostly `'x'.repeat(n)` plus three set payloads, so a broken mask pattern would stay invisible if those fixtures never picked that mask. My 3,000-payload random run used all 8 masks (counts 103 / 536 / 742 / 812 / 152 / 92 / 391 / 172 for masks 0–7), and every one decoded, so the assumption does not hold.

A second blind spot: a jsQR round trip still decodes when the Reed-Solomon generator is slightly wrong, because jsQR corrects the bad check codewords as errors. The implementer covered this with the standard's worked example (ISO/IEC 18004 Annex I). It is pinned in `qr-encode.test.mjs`, and the implementer reports that this check fails on a mutated generator. I did not repeat that mutation run.

## Boundaries

- **Out of scope was honoured.** No drawing, no page reading, no combined payload-to-matrix function. rubricPrint's `toSvg` and `toImageData` were left behind.
- **The `app/sw.js` change** (v16 to v17, two files added to SHELL) is required by the existing `sw.test.mjs` rules 1 and 3: every shipped file must be on SHELL, and a change to SHELL forces a version bump. It is not extra work.
- **The `docs/libraries.md` edit** brings § "Not vendored: the QR writer" in line with what was built. The brief allowed it.
- **The Status change in the work order file** ("AWAITING VERDICT") is not in the implementer's list of changed files, and the result says it left that file alone. It looks like the orchestrator's edit.
- **Ticks.** The work order's Acceptance boxes are still unticked. TESTING.md's five ticks are all Node checks, there is no 👤 line, and each tick's evidence matches what I reproduced.
- **The reasoning survived.** Building and reading the payload are in one file. The id rules come from `ids.js`, and the test deep-compares each refusal's reason with `ids.js`'s own answer. The encoder refuses rather than stepping up a version.
- **A judgement call, not a defect.** The Deliverables say `buildPayload` returns "the string" and `encodeQr` returns "the module matrix". The code returns `{ ok:true, payload }` and `{ ok:true, modules, mask }`, following `ids.js`'s `{ ok, reason }` convention. A refusal has to be a value, so a wrapper is needed, and the string and the matrix are both there. This sets the convention WO-3.3 will consume.

## Files inspected

- C:\dev\portfolios\plans\work-orders\phase-3-print.md
- C:\dev\portfolios\.claude\dispatch\WO-3.1-brief.md
- C:\dev\portfolios\.claude\dispatch\WO-3.1-result.md
- C:\dev\portfolios\docs\qr-spec.md (§ 1–3)
- C:\dev\portfolios\app\core\logic\payload.js
- C:\dev\portfolios\app\core\logic\qr-encode.js
- C:\dev\portfolios\tools\tests\payload.test.mjs
- C:\dev\portfolios\tools\tests\qr-encode.test.mjs
- C:\dev\portfolios\tools\tests\sw.test.mjs (header)
- C:\dev\portfolios\tools\tests\ids.test.mjs (alphabet line)
- C:\dev\portfolios\app\sw.js (diff)
- C:\dev\portfolios\docs\libraries.md (diff)
- C:\dev\portfolios\TESTING.md (diff)
- C:\dev\hwg-rubricPrint\app\qr.js (its version-selection code)
- My fuzz script: C:\Users\wtoomey\AppData\Local\Temp\claude\s\452369455973\scratchpad\v.mjs

## What comes next

Row 2 of `C:\dev\portfolios\plans\work-orders\run-order.md` is **WO-3.2, The libraries handed in, and a browser check page** (S). It depends only on WO-3.1, so its dependency is met once the owner accepts this verdict and WO-3.1 is marked done. The implementer's draft CHANGELOG entry is in section 5 of the result file, for the orchestrator to add on the owner's say-so.

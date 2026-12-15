# Result: WO-3.1 — The payload and the QR writer, in the core

Implementer, 2026-12-15, Node 24.18.0. Nothing committed or pushed.

## 1. Acceptance, line by line

**[x] Every rule in qr-spec.md § 1 and § 2 has a test, and the tests pass.**
`tools/tests/payload.test.mjs`. I ran `node tools/tests/payload.test.mjs` and it printed 21 `ok` lines, no `FAIL`, exit 0. Here is what each rule is held to:
- § 1, the format: `PF1|K7M3QX|a_k3j9x0q2mz`, and `buildPayload.length === 2`, so nothing else can go in it. The separator is U+007C, exactly twice.
- § 1, the longest payload: 24 + 12 is 41 bytes, and `encodeQr` accepts it.
- § 1, "42 cannot occur": the test tries every student/assignment length pair from 1–30 × 1–20. Each one either builds at most 41 bytes or is refused, it is refused exactly when it is over 24 / 12, and the longest built is 41.
- § 1, refusals: over-length ids, `|`, a space, `é`, an empty id, a leading space and a trailing `\n` are each `id_not_encodable`. Each names the `field` and carries ids.js's own answer as `why`. The test checks that `why` deep-equals `checkStudentId` / `checkAssignmentId` for the same id. A source check confirms payload.js imports `./ids.js` and has no alphabet and no 24 or 12 in its code.
- § 2 rule 2: `''`, `P`, a web address, `pf1|…`, `Pf1|…`, a leading space and a leading BOM all read as `not_ours`.
- § 2 rule 3: `PF2|…`, `PF`, `PF1`, `PF10|…`, `PF1:…`, `PF1 |…`, `PFX` and `PF|…` all read as `unknown_format`.
- § 2 rule 4: a third `|` gives `{ why: 'field_count', fields: 4 }`, as does a trailing `|`. `PF1|K7M3QX` and `PF1|` give `fields: 2`. An empty field, a bad character (space, trailing newline, `ễ`) and 25 or 13 bytes each give `unreadable_payload` naming the field, with ids.js's detail.
- § 2 rule 5: a valid code is `ours`, with its ids exactly as given and case kept. Every built payload reads back as `ours`.
- **Caveat for the verifier:** § 2 rule 1 ("decode the crop window, then the full-page deep pass") is reading a page. That is WO-3.4's, and Out of scope here, so it has no test in this work order. I ticked the line in TESTING.md on the reading that § 2's payload rules (2–5), the ones the Deliverables name ("exactly qr-spec.md § 2's rules 2–4"), are all tested. If the verifier reads "every rule" as including rule 1, this line is not met until WO-3.4.

**[x] The encoder has no version parameter, and a matrix is always 29 × 29.**
`app/core/logic/qr-encode.js` exports `encodeQr(text)` with one parameter. It has no version table, no `chooseVersion` and no `maxVersion`. `node tools/tests/qr-encode.test.mjs` checks the following:
- `encodeQr.length === 1`.
- A second argument (`4`, or `{ version: 6 }`) gives a deep-equal result.
- The source with its comments stripped has no `maxVersion|chooseVersion|VERSIONS`.
- Every `'x'.repeat(n)` for n = 0–42 gives 29 arrays of 29 booleans.
- For n = 1–42, jsQR decodes each to exactly the text, with `version: 3`.
- 43 bytes, and rubricPrint's own 54-byte Drive payload, give `{ ok: false, reason: 'id_not_encodable', bytes, max: 42 }`.
- The limit counts UTF-8 bytes: 21 `é` fit, 22 are `bytes: 44`.

I ran it and it printed 17 `ok`, no `FAIL`, exit 0.

**[x] Matrices for the longest payload, a random-code id and a Planbook `s_…` id decode, through the vendored jsQR in Node, to exactly their payloads.**
`qr-encode.test.mjs` loads `app/vendor/jsqr-1.4.0/jsQR.js` with `createRequire`, so there is no npm copy and no `node_modules`. It rasterizes each matrix itself at 8 px per module with a 4-module quiet zone. These three each decode exactly, as version 3:
- `PF1|Ab0-_.Cd1-_.Ef2-_.Gh3-_.|Zz9-_.Yy8-_.` (41 bytes)
- `PF1|K7M3QX|a_k3j9x0q2mz`
- `PF1|s_0a9z8y7x6w|a_k3j9x0q2mz`

A further check runs build → encode → jsQR → `readPayload` and gets `ours` with the ids. The longest also decodes at 3, 4, 5 and 7 px per module.

**[x] Both files import only inside `app/core/logic/`, and the seam check passes.**
payload.js has one import, `./ids.js`, and qr-encode.js has none. Each test file asserts this for its file by resolving every import specifier against `app/core/logic/`. `node tools/check-core.mjs` printed `check-core: ok, 3 file(s) under app/core/, nothing reaches outside the core`, exit 0.

**[x] `node tools/test.mjs` passes.**
Run after all edits. It printed `ok` for every line, including `check-core.mjs: 3 file(s) under app/core/`, `payload.test.mjs`, `qr-encode.test.mjs` and `sw.test.mjs`, then `all passed`, exit 0.

**Conformance check:** `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed `0 violations · 1 warning` and `PASS`. The one warning is `mockups/interface.html:96 [SHAPE-01]`, the same as in WO-1.18. This work order changes no markup or CSS.

The ticks are in `TESTING.md`, under a new `## Phase 3 — Print cover sheets` heading. I did not tick the work order file (`plans/work-orders/phase-3-print.md`): it already had uncommitted orchestrator edits, so I left it alone.

## 2. Files changed

- `app/core/logic/payload.js` (new): `buildPayload` and `readPayload`.
- `app/core/logic/qr-encode.js` (new): rubricPrint's encoder, fixed at version 3. It exports `encodeQr`, `formatBits`, `rsEncode`, `QR_VERSION`, `QR_SIZE` and `QR_BYTE_CAPACITY`.
- `tools/tests/payload.test.mjs` (new).
- `tools/tests/qr-encode.test.mjs` (new).
- `app/sw.js`: added both files to `SHELL` and bumped `CACHE` from v16 to v17, with a line in the version history.
- `docs/libraries.md`: § "Not vendored: the QR writer" changed from "a fixed-version option" to "fixed at version 3, with no version option at all", naming the file and its test.
- `TESTING.md`: the new Phase 3 heading and `### WO-3.1`.

## 3. Decisions the work order did not settle

- **Return shapes, and the convention they set.** `buildPayload` returns `{ ok: true, payload }` or `{ ok: false, reason: 'id_not_encodable', field, why }`, not a bare string. `encodeQr` returns `{ ok: true, modules, mask }` or `{ ok: false, reason: 'id_not_encodable', bytes, max: 42 }`. Both follow ids.js's `{ ok, reason }` convention, so a caller tests `.ok` and never `typeof`. The Deliverables say "→ the string" and "returns the module matrix", and both are there, at `.payload` and `.modules`. **A verifier reading those words literally may object.**
- **`why` is ids.js's answer, unchanged** (`{ ok: false, reason, character, codePoint | bytes, max }`). That keeps "never a second copy of the rules" checkable by deep-equality. When both ids are bad, the student id is named first.
- **`readPayload`'s `unreadable_payload` detail is flat.** It is `why` (`'field_count'` or ids.js's reason), plus `field`, plus ids.js's detail, or `fields` for a count error.
- **Rule 3 read literally:** `PF`, `PF1` (no `|`), `PF10|…` and `PF1 |…` are `unknown_format`, because each is "PF followed by anything other than `1|`".
- **Non-strings throw a TypeError** in `readPayload` and `encodeQr`. That matches ids.js: a thrown error means a bug, and "nothing decoded" is the caller's to say.
- **`rsEncode` is exported.** I tried a mutation (generator roots off by one) and it still decoded through jsQR, because jsQR corrects the EC codewords as errors. The rubricPrint vectors therefore did not pin the Reed-Solomon code. I added the standard's own worked example (ISO/IEC 18004 Annex I: `01234567` at 1-M gives EC `a5 24 d4 c1 ed 36 c7 87 2c 55`). With the mutation applied that check FAILs. I then restored the line, and the file has `EXP[d]` again.
- **The encoder counts UTF-8 bytes** (TextEncoder), as rubricPrint did. Any payload buildPayload makes is ASCII, so this only matters for other text.
- **The licence note** is the file's header comment. It says where the code came from (rubricPrint `app/qr.js`, the owner's own), that it is now under this repo's Apache 2.0 `LICENSE.md`, and what changed in the move. rubricPrint has no separate licence file to copy. This follows sw.js's "Lifted from Planbook's sw.js (Apache 2.0, same owner)".
- **sw.js bumped.** `sw.test.mjs` requires every file `app/` ships to be on SHELL, and SHELL changes need a bump. This follows v5's precedent for `ids.js`: "on the list before any screen imports them".

## 4. Out of scope declined; conventions set

- **Not moved: rubricPrint's `toSvg` and `toImageData`.** Drawing is WO-3.3's. The pixel rasterizer lives only in the test.
- **No combined "payload → matrix" function** (`buildPayload` then `encodeQr`). The stamper in WO-3.3 will want one, and it is WO-3.3's to add.
- **No rule-1 decoding path.** That is WO-3.4's.
- **Left as it is:** libraries.md § How the core gets them, "the core's tests hand in the npm copies". WO-3.2 corrects it.
- **Left as it is:** DESIGN.md's "a capped QR version". Fixed at 3 is a cap, so it is still true.
- **Convention set:** core encoders and parsers return `{ ok, … }` or `{ kind, … }` values, and tests load vendored UMD libraries with `createRequire` from `app/vendor/`.

## 5. Draft CHANGELOG.md entry (under `## [Unreleased]`)

```
### Added
- The QR payload and writer in the core (WO-3.1): `app/core/logic/payload.js` builds
  `PF1|<studentId>|<assignmentId>` through the id rules and reads a decoded code as ours, not ours,
  `unknown_format` or `unreadable_payload` (qr-spec.md § 1–2); `app/core/logic/qr-encode.js` is
  rubricPrint's encoder moved into the core, fixed at version 3, level M, byte mode, returning the
  29 × 29 module matrix and refusing a payload over 42 bytes as `id_not_encodable`. Tested in Node, every
  matrix decoded by the vendored jsQR. Service worker cache v17.
```

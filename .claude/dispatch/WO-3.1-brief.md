# Brief: WO-3.1 — The payload and the QR writer, in the core

Dispatched 2026-12-15 by the wo-orchestrator (`/wo next`: row 1 of `plans/work-orders/run-order.md`).

## 1. The work order, quoted in full from `plans/work-orders/phase-3-print.md`

> ## WO-3.1 — The payload and the QR writer, in the core
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · 🚩 · **Depends on** WO-1.18
> **Closes roadmap** (no box — the foundation of Phase 3's "🚩 Stamp page 1 only" box, closed by WO-3.3)
>
> **Why it exists.** The payload is on every sheet ever printed, and every later build must still read it
> (qr-spec.md § 1–2). Building and reading it belong in one file, so the writer and the reader can never
> disagree, and the QR encoder must refuse rather than quietly grow a bigger symbol (rubricPrint §4).
> rubricPrint's writer is field-tested and already chosen (DESIGN.md § Architecture, libraries.md).
>
> **Reference.** rubricPrint `app/qr.js` (its encoder and its Node self-test); qr-spec.md § 1–3;
> `app/core/logic/ids.js` (the id rules, WO-1.8).
>
> **Deliverables**
> - `app/core/logic/payload.js`: `buildPayload(studentId, assignmentId)` → the string, or `id_not_encodable`
>   naming which id and why (through `ids.js`, never a second copy of the rules); `readPayload(text)` →
>   `{ kind: 'ours', studentId, assignmentId }`, `{ kind: 'not_ours' }`, `{ kind: 'unknown_format' }` or
>   `{ kind: 'unreadable_payload', why }`, exactly qr-spec.md § 2's rules 2–4.
> - `app/core/logic/qr-encode.js`: rubricPrint's encoder, moved in with its licence note, **fixed at version 3,
>   error correction M, byte mode**. It returns the module matrix (29 × 29 booleans), not an image. A payload
>   that does not fit is `id_not_encodable`; there is no version option.
> - `tools/tests/payload.test.mjs` and `tools/tests/qr-encode.test.mjs`: every rule in qr-spec.md § 1–2 (the
>   41-byte longest payload fits; 42 cannot occur; `PF2|…` is `unknown_format`; a third `|` is unreadable;
>   a QR not starting `PF` is not ours), rubricPrint's self-test vectors, and **each matrix decoded by the
>   vendored jsQR in Node** back to its payload.
>
> **Out of scope**
> - Drawing the symbol on a page (WO-3.3) and reading one off a page (WO-3.4).
>
> **Acceptance**
> - [ ] Every rule in qr-spec.md § 1 and § 2 has a test, and the tests pass.
> - [ ] The encoder has no version parameter, and a matrix is always 29 × 29.
> - [ ] Matrices for the longest payload, a random-code id and a Planbook `s_…` id decode, through the
>       vendored jsQR in Node, to exactly their payloads.
> - [ ] Both files import only inside `app/core/logic/`, and the seam check passes.
> - [ ] `node tools/test.mjs` passes.

## 2. Read first

- `c:\dev\portfolios\CLAUDE.md` (all of it).
- `c:\dev\portfolios\plans\work-orders\phase-3-print.md`, the preamble above the running-order table: the
  "already decided" list and "Testing PDFs without a build or a package manager" (jsQR is a plain UMD file
  in `app/vendor/`; load it in Node by reading the file and running it in a `vm` context or with
  `createRequire`. No npm copy, no `node_modules`).
- `c:\dev\portfolios\docs\qr-spec.md` § 1–3 (the payload format and the symbol). It is the authority; the
  tests take their numbers from it and nowhere else.
- `c:\dev\portfolios\docs\core-contract.md` § 1–3 and § 5 (what `app/core/logic/` may touch), and
  `app/core/logic/README.md`.
- `c:\dev\portfolios\docs\libraries.md` (jsQR's entry; the encoder is not a vendored library but code moved
  into the core with its licence note — check how libraries.md / DESIGN.md § Architecture describe it, and
  keep them consistent if you need to note the move).
- `c:\dev\portfolios\docs\DESIGN.md` § Architecture.
- `c:\dev\portfolios\app\core\logic\ids.js` (WO-1.8's id rules; payload.js must go through it, never copy them)
  and its existing test in `tools/tests/`.
- **Lift from rubricPrint:** `c:\dev\hwg-rubricPrint\app\qr.js` (the encoder and its Node self-test vectors),
  and `c:\dev\hwg-rubricPrint\docs\decisions.md` §4 (why the encoder refuses rather than growing the symbol).
- `c:\dev\portfolios\tools\test.mjs` and `tools\check-core.mjs` (how tests are found and how the seam is checked).

## 3. The state it starts from

- Last commit: `f6cbb29 Plan Phases 2-5 and the Ship 1 run order` (2026-12-15). Tree clean.
- Phase 1 is done (WO-1.1 to WO-1.18 all ✅). This is the first work order of Phases 2–5.
- `app/core/logic/` holds only `README.md` and `ids.js`. `app/core/pdf/` has no stamping or decoding yet.
- `app/vendor/jsqr-1.4.0/` is vendored (with pdf-lib 1.17.1, fontkit 1.1.1, pdf.js, Noto Sans). Do not
  add or upgrade a library in this work order.
- `TESTING.md` has no Phase 3 section yet; add one if needed, following the existing phase headings.
- The run order notes that work orders edit the cache version in `app/sw.js`; bump it only if this change
  alters what the service worker serves or caches (read `app/sw.js` and decide; say what you decided).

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

- Your report: `c:\dev\portfolios\.claude\dispatch\WO-3.1-result.md` — what you built, every Acceptance
  line with the command or file that shows it, what you decided and why, and anything left open.
- `TESTING.md`: a section `### WO-3.1 — The payload and the QR writer, in the core` under a Phase 3 heading.
- Do not edit the work order's Status, the roadmap, the dashboard or `CHANGELOG.md`; the orchestrator
  handles those on the owner's say-so. You may tick Acceptance lines you genuinely checked by command.

# WO-1.8 result — The id rules, in code

Implementer, 2026-12-14. Nothing committed or pushed. Status, ROADMAP, dashboard and CHANGELOG are untouched.

## 1. Acceptance

- [x] **`node tools/test.mjs` runs the id tests and passes.** New `tools/tests/ids.test.mjs` (21 checks).
  Last full run, read after it exited: every line `ok`, including `ok    tools/tests/ids.test.mjs` and
  `ok    tools/tests/sw.test.mjs`, ending `all passed`, exit 0. The 21 checks cover every reason (`empty` for
  `""`/`undefined`/`null`, `bad_character`, `too_long`), the 24- and 12-byte edges (24 passes, 25 fails;
  12 passes, 13 fails), non-ASCII letters (`Nguyễn`, `José`, an emoji, a fullwidth digit), a forced clash
  (`crypto.getRandomValues` stubbed: first draw `222222`, taken, second `AAAAAA` returned after exactly 2
  draws) and 10,000 real draws, all 6 characters from the alphabet, all `checkStudentId` ok, all unique.
- [x] **Every id example passes, and `2026|0042`, `Joy Adeyemi` and a 25-byte id fail with the right
  reason.** ids.test.mjs, check "every id example in qr-spec.md and data-model.md passes": `K7M3QX`,
  `s_0a9z8y7x6w` (student) and `a_k3j9x0q2mz` (assignment) → `{ ok: true }`. `2026|0042` →
  `{ ok: false, reason: 'bad_character', character: '|', codePoint: 'U+007C' }`; `Joy Adeyemi` →
  `bad_character`, `' '`, `U+0020`; `'A'.repeat(25)` → `{ ok: false, reason: 'too_long', bytes: 25, max: 24 }`.
- [x] **`check-core.mjs` passes.** `node tools/check-core.mjs` printed `check-core: ok, 1 file(s) under
  app/core/, nothing reaches outside the core`, exit 0. `app/core/logic/ids.js` has no import and touches
  no global but `String`/`RegExp` built-ins.

Also run: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` →
`0 violations · 1 warning` (the pre-existing SHAPE-01 warning in `mockups/interface.html:96`), `PASS`.

## 2. Files changed

- `app/core/logic/ids.js` (new): `checkStudentId`, `checkAssignmentId`, `STUDENT_ID_MAX_BYTES` (24),
  `ASSIGNMENT_ID_MAX_BYTES` (12).
- `app/shell/ids.js` (new): `randomStudentCode(taken)`, `findCollisions(ids)`, `CODE_ALPHABET`, `CODE_LENGTH`.
- `tools/tests/ids.test.mjs` (new).
- `app/sw.js`: both new files added to `SHELL`, `CACHE` bumped `v4` → `v5` with a comment line. **Not named
  in the work order, and required:** `sw.test.mjs` fails ("every file app/ ships is on SHELL … add to SHELL
  in app/sw.js and bump CACHE: core/logic/ids.js, shell/ids.js") until both are listed, and its bump check
  refuses a SHELL addition without a bump. I saw that failure, made the change, and the suite then passed.
  No screen imports either file yet; they are precached ahead of WO-1.9.
- `TESTING.md`: `### WO-1.8 — The id rules, in code` appended after WO-1.7, Acceptance lines verbatim with
  evidence; all three ticked (none is 👤).

(`plans/work-orders/phase-1-shell-store-roster.md` was already modified before I started; I did not touch it.)

## 3. Decisions the work order did not settle

- **Return shape.** `{ ok: true }` or `{ ok: false, reason, … }`: an object, not the bare string `'ok'`,
  because `bad_character` must name the character. Extras: `bad_character` carries `character` and
  `codePoint` (`'U+00A0'`), so a tab, no-break space or zero-width space pasted from a spreadsheet can be
  named on a screen where it cannot be seen; `too_long` carries `bytes` and `max`.
- **Order of checks:** empty → bad_character (first one, by code point, so an emoji is named whole, not as
  half a surrogate pair) → too_long. A 25-byte id containing a space is named for the space. After the
  character check every character is ASCII, so `length` is the byte length; no `TextEncoder` needed.
- **`undefined`/`null` are `empty`** (an absent CSV cell); **a non-string throws `TypeError`**, per
  core-contract § 4 "a thrown error means a bug". No `not_a_string` reason was added, to keep the named
  reasons the work order's three.
- **`taken`** accepts a Set, an array, any iterable, or nothing. **Unbiased draw:** rejection sampling,
  bytes ≥ 248 discarded (31 × 8 = 248), not plain modulo. **Redraw cap:** 1,000 clashing draws throw
  (only reachable by a bug); never an infinite loop.
- **`findCollisions(ids)`** returns `[{ id, indexes }]` for every id occurring more than once, in
  first-appearance order, `indexes` being positions in the input (so WO-1.9 can name CSV rows). Exact,
  case-sensitive comparison per qr-spec § 1: `K7M3QX` and `k7m3qx` do not collide. It compares whatever it
  is given, empties included; the caller passes the ids it intends to keep.

## 4. Out of scope declined; conventions set

- Declined: any screen; wiring `checkStudentId` into the store or `year-document.js`; mapping reasons to
  teacher-facing sentences; touching `year-document.js`'s `randomUuid()`; a case-insensitive "looks like a
  clash" warning (`K7M3QX` vs `k7m3qx`), which WO-1.9/1.10 may want to consider.
- Conventions set (first core logic module): core validation answers are `{ ok: true }` / `{ ok: false,
  reason: '<snake_case>', …details }`; limits are exported constants; shell randomness is
  `globalThis.crypto.getRandomValues` with rejection sampling; a test stubs it by redefining
  `globalThis.crypto` for the length of one call and restoring the original descriptor.

## 5. Draft CHANGELOG entry (under `## [Unreleased]`)

```
### Added
- WO-1.8: the id rules, in code. `app/core/logic/ids.js` checks a student id (1–24 bytes) and an
  assignment id (1–12 bytes) against qr-spec.md § 1 and refuses by name: `empty`, `bad_character` (naming
  the character and its code point) or `too_long`; nothing is ever trimmed or re-cased to pass.
  `app/shell/ids.js` draws a 6-character student code from `23456789ABCDEFGHJKMNPQRSTUVWXYZ` with
  `crypto.getRandomValues`, redrawn on a clash, and finds repeated ids. Tested in `tools/tests/ids.test.mjs`
  (10,000 draws, a forced clash, both byte edges). The service worker precaches both files (cache v5).
```

FAIL

The code is sound. The failure is a contradiction inside the work order, which only the owner can settle.

## The one failure

- **Acceptance line 4: "Every existing caller of `update()` behaves as before (the whole test suite passes unchanged)". Failed as written.**
  - `tools/tests/store.test.mjs` around line 540, in the check "update(fn) hands over the existing block…", used to assert `store.core.update((b) => b.runs.length) === 1` ("returns what fn returned").
  - That assertion was replaced. It now checks that fn ran synchronously, that the return is a `Promise`, and that it resolves `true`.
  - So the suite is not unchanged, and that caller does not behave as before.
  - The implementer did not hide this. They left the line unticked, said so in a comment beside the test, and wrote it into TESTING.md.
  - It cannot be done another way. The first Deliverable says `store.core.update()` must return a promise, so line 4's parenthetical and the Deliverable cannot both hold.
  - Everything else in the suite is unchanged:
    - The only other test file that calls `store.core.update()` is `roster-id-edit.test.mjs`. It ignores the return, is untouched, and passes.
    - The shell's `store.update()` still returns what `mutate` returned. A new check asserts this.
    - The `memoryBackend` change is an optional argument, `releasePut(failWith)`. Existing calls pass nothing.
  - **The fix is the owner's decision, not a code change.** Either accept the one changed assertion and reword line 4 in the phase file (for example: "…passes, with the one assertion on `core.update`'s return value changed to the promise"), or say how else the conflict should go.

## Acceptance

1. **Verified.** `store.core.update()` resolves only after the write holding its change has landed, and `false` on a failed write.
   - `app/shell/store.js`: `core.update` returns `whenWritten()`. In `writeCurrent()`, `carried = editSeq` is read on the same turn as `putChecked`, and read again before the retry. A landed write calls `settleWaiting(true, carried)`; a failed one calls `settleWaiting(false)`.
   - Tests with a held backend:
     - "resolves true only once the write holding the change lands": unsettled at DEBOUNCE_MS-1 and while held, `true` once released.
     - "false when the write… fails, after its retry, and not before"
     - "held write that fails and a retry that lands is true"
     - "false, never a hang… conflict, and a stolen lock"
   - I ran `node tools/tests/store.test.mjs`: every check printed `ok`, including the 9 `WO-5.1:` checks. No `FAIL`, exit 0.
2. **Verified.** An edit made while a write is in flight resolves only when the following write lands.
   - The test "an edit made during a held write is in the next write, and its promise waits for that one" holds both writes.
   - The second promise is still unsettled after the first write lands, and still unsettled while the next write is held. It is `true` once that write lands, and the stored `open` is `['first','second']`.
3. **Verified.** The docs say what changed and why.
   - `docs/core-contract.md` § 2c: the signature comment now gives `Promise<boolean>`. A new paragraph gives the why and five rules, and says the module's store must give the same promise.
   - `docs/data-model.md`:
     - the block example gains `open`;
     - § Runs gains two bullets: the `open` shape, the add-and-await / remove-in-the-filing's-save rule with its reason, and that an interrupted run's entries are settled by WO-5.7;
     - § In Planbook gains a bullet.
4. **Failed.** See above.
5. **Verified.** `node tools/test.mjs` passes. Output is under "Mechanical pass".

## Mechanical pass

- **`node tools/test.mjs`:**
  - printed `ok check-core.mjs: 11 file(s) under app/core/`, `ok no dependency manifest outside .git/ (ARCH-10)`, then `ok` for all 37 `tools/tests/*.test.mjs` (store and sw among them);
  - ended with `all passed`, exit 0 (checked with a separate run whose exit code was not hidden by a pipe).
- **`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`:** printed `0 violations · 1 warning` and `PASS — 0 violations across 1 app`. The warning is the existing `mockups/interface.html:96 [SHAPE-01] border-radius: 9px`.
- **`git status --short`:** M on TESTING.md, app/shell/store.js, app/sw.js, docs/core-contract.md, docs/data-model.md, plans/work-orders/phase-5-file-to-drive.md (the orchestrator's Status line only) and tools/tests/store.test.mjs. `??` on the brief and the result.
- **Commits:** `git log -1` is `ab5fd45`, the brief's starting commit. Nothing was committed or pushed.
- **Standing sweep:** I grepped the lines this change adds under app/ and tools/ for `localStorage`, `prefers-color-scheme`, `data-theme`, CSS custom properties, `http(s)://`, `import`, `fetch(` and `.env`, and found none.
  - There is no package.json, deno.json or node_modules.
  - No `.env` was touched.
  - No student data, and no new address-sending code.
- **Browser:** not used. There is no screen in this work order.

## Boundaries

- **Out of scope was honoured.**
  - No code adds to or removes from `run.open`, and there is no filing or upload code.
  - `schedule()` and the debounce are unchanged, and the shell's `store.update()` return is unchanged.
  - The `sw.js` CACHE bump from v30 to v31 is required by that file's rule 2, because `store.js` is a shell file. It is not extra scope.
- **Ticks are all true.** The four `[x]` lines in TESTING.md have evidence I reproduced, none is a 👤 line, and line 4 is honestly left `[ ]`. The phase file's boxes are untouched.
- **The reasoning survived.** The promise gives the core a durable point before an upload and when a filing lands, which is what Why-it-exists asks for.
- **On "resolves through `flush()`":** the implementer reads this as "settles through the store's existing write path; `core.update()` never calls flush". I accept that reading, because the same sentence forbids making every core write immediate.
- **Consequence for WO-5.4, flagged in the store.js header:** each awaited write waits up to 800 ms of debounce. That is roughly 48 s across a 30-student run if every entry is awaited one by one.

## Edges I checked myself

- **Stolen lock while a write is in the air.** That write settles only the edits it carried. The later edits leave `dirty` set, so `schedule()` runs, then `save()`, which sees `stopped` and calls `settleWaiting(false)`. They get `false` within the debounce, not a hang. There is no test for this exact path; the reasoning is from reading `store.js`.
- **`mutate` throws, or returns a promise.** `editSeq` has already gone up but no waiter is created, so nothing is left waiting.

## Fixture assumption

- **What would hide a bug:** a test backend that stored a reference to the document rather than a copy taken at `put()`. Then an edit made after the write began would show up as "landed", and a promise resolved `true` too early would pass the test.
- **The fixture breaks that.** `memoryBackend.put` copies with `structuredClone(doc)` synchronously, at call time (store.test.mjs around line 96). Held writes store that copy. The test that asserts the stored `open` is `['first']` after the first write lands would catch an early copy.
- **The real backend:** its contract (store.js line 172-173) requires put() to copy synchronously. If it ever copied later, the result would be a later resolve, not a wrong `true`.

## Files inspected

- c:/dev/portfolios/plans/work-orders/phase-5-file-to-drive.md
- c:/dev/portfolios/.claude/dispatch/WO-5.1-brief.md
- c:/dev/portfolios/.claude/dispatch/WO-5.1-result.md
- c:/dev/portfolios/app/shell/store.js
- c:/dev/portfolios/app/sw.js
- c:/dev/portfolios/tools/tests/store.test.mjs
- c:/dev/portfolios/docs/core-contract.md
- c:/dev/portfolios/docs/data-model.md
- c:/dev/portfolios/TESTING.md
- c:/dev/portfolios/plans/work-orders/run-order.md

## What comes next

- **Next in run-order.md is row 14, WO-2.7 "Who has no folder yet"** (S, 🚩). It depends only on WO-1.18, which is ✅ DONE 2026-12-15, so it is not blocked by this verdict and can run.
- **Blocked until line 4 is settled:** WO-5.4 (row 34) depends on WO-5.1.
- **Still owed elsewhere:** row 8, WO-2.2, owes its hand-run revoke line.

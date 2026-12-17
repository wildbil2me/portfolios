# Result — WO-5.1 A save the core can wait for, and the run's open uploads

Implementer, 2026-12-16. Not committed or pushed. Four of the five Acceptance lines are ticked in `TESTING.md`.
**Line 4 is left `[ ]` on purpose** (see below).

## 1. Acceptance

1. **[x] `store.core.update()` returns a promise that resolves only after the write holding its change has
   landed, and `false` on a failed write (tests with a held backend).**
   - `app/shell/store.js`: `core.update(fn)` runs `update()` as before and then returns `whenWritten()`. That
     promise is settled by `settleWaiting()` from `writeCurrent()`.
   - The tests' `memoryBackend()` `releasePut(failWith)` can now fail a held write.
   - New checks in `tools/tests/store.test.mjs` (prefixed `WO-5.1:`):
     - The promise is unsettled at `DEBOUNCE_MS - 1`, with no write yet. It stays unsettled while the write
       is held, and is `true` once the write lands.
     - When the held write fails and its retry fails too, the promise is still unsettled after the first
       failure and `false` after the retry. The chip goes `saving, retry, error`.
     - When the held write fails and its retry lands, the promise is `true`.
     - A conflict, and a lock stolen while the change waited on its debounce, both give `false` rather than
       a hang.
   - Verified with `node tools/tests/store.test.mjs`: 54 `ok`, no `FAIL`.
2. **[x] An edit made while a write is in flight resolves only when the following write lands.**
   - The check "an edit made during a held write…" holds both writes.
   - The first promise is `true` when the first write lands. The second promise is still unsettled then,
     and still unsettled while the following write is held. It becomes `true` when that write lands, with
     both edits stored.
3. **[x] core-contract.md § 2c and data-model.md § Runs and § In Planbook say what this changed, and why.**
   - `docs/core-contract.md` § 2c:
     - The signature comment now gives the return value, `Promise<boolean>`.
     - A new paragraph, "`update(fn)` returns a promise the core can wait for", gives the why and five
       rules.
     - The module's store must give the same promise through Planbook's `update()`.
   - `docs/data-model.md`:
     - `open` is added to the block's `runs` example.
     - § Runs has two new bullets: the shape, the added-and-awaited / removed-in-the-filing's-save rule and
       why; and that a run left `"filing"` with `open` entries is interrupted, which WO-5.7 settles.
     - § In Planbook has a new bullet. I checked Planbook's `src/store.js`: its `update(mutate)` returns the
       live document, and `flush()` answers "nothing left", so the module's store has to build the promise.
4. **[ ] Every existing caller of `update()` behaves as before (the whole test suite passes unchanged).**
   - **Not ticked. The suite passes, but it is not unchanged.**
   - `store.test.mjs`, check "update(fn) hands over the existing block…", line 538 asserted
     `store.core.update((b) => b.runs.length) === 1` ("returns what fn returned"). The Deliverables make it
     return a promise, so the two cannot both hold. It is the only existing assertion changed, with a
     comment saying so. It now asserts that `fn` ran synchronously on the live block, that the return value
     is a `Promise`, and that it resolves `true`.
   - Every other caller is unchanged:
     - The shell's `store.update()` still returns what `mutate` returned. A new check asserts it.
     - `roster-id-edit.test.mjs` has two `store.core.update()` calls that ignore the return. It is untouched
       and passes.
     - No file under `app/` calls `store.core.update()`.
   - The owner decides whether this is acceptable.
5. **[x] `node tools/test.mjs` passes.**
   - `node tools/test.mjs` (run last, after every edit) printed `check-core.mjs: 11 file(s) under app/core/`,
     every test `ok`, and `all passed`, with exit 0.
   - The conformance check (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip
     design/`) printed `PASS — 0 violations` (1 warning, as before).
   - Mutation checks: I edited `store.js` by hand from a backup and restored it after. The file is
     byte-identical, and `diff -q` was silent.

     | Mutation | Checks failed |
     |---|---|
     | Settle every waiter `true` on any landed write | 1 |
     | Do not re-read `carried` before the retry | 1 |
     | Settle only the carried waiters `false` on failure | 1 |
     | No settle in `lostLock()` | 1 |
     | No settle on a failed write | 4 |
     | No `editSeq++` | 1 |

## 2. Files changed

- `app/shell/store.js`:
  - The header gets a new section, "A SAVE THE CORE CAN WAIT FOR (WO-5.1)".
  - New state: `editSeq` and `waitingFor`.
  - `update()` counts edits.
  - `writeCurrent()` records `carried` on the same turn as each `put()` and settles the waiters.
  - `save()` (when stopped), `lostLock()`, `load()` and `restore()` settle leftovers `false`.
  - New functions: `whenWritten()` and `settleWaiting()`.
  - `core.update()` returns the promise.
- `app/sw.js`: `CACHE` goes from `portfolios-shell-v30` to `v31`, with a note (rule 2: `store.js` is a shell file).
- `tools/tests/store.test.mjs`:
  - `releasePut(failWith)`.
  - Line 538 changed deliberately (above).
  - Nine new `WO-5.1:` checks, placed after the one-window section because they use `settleAll`, `YEAR` and
    `windows()`, which are defined there.
- `docs/core-contract.md` § 2c.
- `docs/data-model.md`: the block example, § Runs and § In Planbook.
- `TESTING.md`: a new `## Phase 5 — File to Drive` with `### WO-5.1 — …`.
- `plans/work-orders/phase-5-file-to-drive.md` was already modified (the orchestrator's Status line). I did not touch it.

## 3. Decisions the work order did not settle

- **Which write settles a promise.** It is the first write whose copy was taken after the edit. `carried =
  editSeq` is read on the same turn as `put()`, which copies synchronously, and is read again before a retry,
  because a retry copies afresh. So an edit made during the retry wait rides the retry. An edit made while a
  write is in the air waits for the next one.
- **On a failed write: settle at the failure, and settle everything `false`.** This includes edits made after
  the failed write's copy. The reason is that after a failure the store does not reschedule; that is its
  existing "chip stays red" rule. A promise left waiting would hang until some unrelated edit or flush.
  `false` means "not on disk now". The change stays in memory, and a later write may carry it, but the
  promise has already answered. A change that already landed is never re-answered.
- **No write coming means `false`, never a hang.** That covers a window stopped after a conflict or a stolen
  lock (`save()` when `stopped`, and `lostLock()` when no write is in the air) and a document replaced under
  the waiters (`load()`, `restore()`). The last two are defensive: a switch flushes first.
- **"Resolves through `flush()`" vs "does not make every core write immediate".** I read these together as:
  the promise settles through the store's existing write path, whichever write that is (the debounce, the
  5 s ceiling, the hide-flush or an explicit `flush()`), and `core.update()` itself never calls `flush()`.
  I implemented that. **Consequence for WO-5.4:** a core that awaits each `open` entry and each filing waits
  up to 800 ms per await, which is about 48 s across a 30-student run if done naively. I rejected a lazy
  thenable that flushes only when awaited: it is too clever, and it is not a real `Promise`. Whether filing
  wants a faster path is WO-5.4's decision. This is said in the `store.js` header.
- **What `fn` returned is not passed on.** The promise resolves to a boolean, as the deliverable says. The
  core reads anything it needs inside `fn`.
- **`update()` still throws synchronously** for no year open, `SWITCHING`, `READ_ONLY`, and an `fn` that
  returned a promise. No promise is made in those cases. This keeps the existing READ_ONLY and
  returned-a-promise assertions intact.
- **`open` in data-model.md: what I left open.** I did not settle when a *refused* upload's `open` entry is
  removed. It is marked as WO-5.4's and WO-5.6's decision, with the obvious choice named ("most likely in the
  save that writes its `refused` entry"). I also did not say what WO-5.7 writes when it settles an entry.

## 4. Out-of-scope temptations declined, and conventions set

- **Declined:**
  - Code that adds to or removes from `run.open`.
  - Any upload or filing code.
  - Giving the shell's `store.update()` a promise.
  - Changing the debounce.
  - An immediate-write mode for the core.
  - A `store.core.flush()`, which would widen the two-function contract.
- **Convention set:** the tests' `releasePut(failWith)` lets a held write fail. This is a new capability of
  the shared fake backend, and existing callers pass nothing.

## 5. Draft CHANGELOG.md entry (under `## [Unreleased]`)

```
### Changed
- The core's store (`store.core.update(fn)`) now returns a promise: `true` once a write holding the change
  has landed, `false` if that write failed. It does not hurry the debounced save, and the shell's own
  `store.update()` is unchanged. docs/core-contract.md § 2c gives the rules; Planbook's module store must
  give the same promise (data-model.md § In Planbook). (WO-5.1)

### Added
- `run.open` in the record (docs/data-model.md § Runs): the run's uploads started and not yet recorded,
  each added and saved before its upload starts and removed in the save that writes its filing, so an
  interrupted run leaves a trace to check against Drive. Documented only; filing writes it from WO-5.4.
  (WO-5.1)
```

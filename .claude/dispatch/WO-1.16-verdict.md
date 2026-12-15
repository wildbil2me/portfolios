**PASS WITH MANUAL CHECKS**

Nothing failed. The tests pass, the conformance check is clean, and nothing was committed. Six lines still need a person: lines 1 to 4 and 10 at the laptop, line 5 on the iPad. I ran lines 1 to 4 and part of line 10 in a real headless Chrome with two tabs, so what remains is mostly someone watching and the iPad.

## Acceptance

1. **🙋 A second tab opens read-only, with the banner and every writing control disabled.**
   - **Shown here:** headless Chrome 9 opened two tabs on `tools/serve.mjs`, using real Web Locks and BroadcastChannel. Tab B showed the strip ("Portfolios is open in another window, so this one is read-only."), and all 18 writing controls on the page were disabled. Tab A had no strip and 0 disabled. In B, `store.update()` threw `ReadOnlyError`.
   - **Left for a person:** looking at it in a visible window, including the dimmed look and the strip's layout.
2. **🙋 Edit here instead.**
   - **Shown here:** tab A made an edit it had not saved yet ("Unsaved in A"), then B pressed the strip's button. A went read-only with the strip shown, its chip read "✓ Saved", and its 18 controls were disabled. B became the editor with 0 disabled, and its class tabs held both "Verifier class" and "Unsaved in A". So A's last change was flushed and B reloaded it.
   - **Left for a person:** the same done by hand with a real CSV import.
3. **🙋 Closing the editing tab makes the read-only tab the editor by itself.**
   - **Shown here:** after `Target.closeTarget` on the editor (B), tab A had become the editor within 2.5 s, with no strip, 0 disabled and both classes shown.
   - **Left for a person:** closing a real tab with the mouse.
4. **🙋 A read-only tab shows a saved change without a reload.**
   - **Shown here:** a class saved in A appeared in B's class tabs within 1.5 s ("Verifier class", "+").
   - **Left for a person:** watching it happen.
5. **🙋 iPad: the installed app and a Safari tab, including a takeover from the background.**
   - **Shown here, on desktop:** with A paused in the debugger as a stand-in for a frozen tab, B's strip changed after 4 s to "The other window has not answered." with **Edit here anyway**. Pressing it made B the editor. When A was resumed it showed the strip, and its `update()` threw `ReadOnlyError`. No console errors.
   - **Left for the iPad:** iPadOS freezing a background app, and whether a page in the back-forward cache keeps its lock.
6. **✅ The lock is stolen while the old editor has a write pending; the `rev` check refuses it.**
   - `store.test.mjs` printed `ok ACCEPTANCE: the lock is stolen while the old editor has a write pending; the rev check refuses it` (`tools/tests/store.test.mjs:895-923`).
   - A's write is held open by the fake backend, so it has already passed `putChecked` and is refused by `storedMatches` inside `put`. The stored copy is B's.
   - I also forced a conflict through real IndexedDB, which the implementer said they had not done. I raised the stored `rev` behind A's back, then had A save. A's write was refused with "it is at save 9, and this window last saw save 4", the record was not overwritten, the chip read "✕ Save failed: another window", and A went read-only.
   - The check and the write share one readwrite transaction (`app/shell/store.js:913-939`).
7. **✅ `update()`, `createYear` and `restore` in a read-only window throw a named error and write nothing.**
   - Test `ok a second window opens read-only…` (`store.test.mjs:821-842`): `READ_ONLY` from all four calls, and the write count and stored record are unchanged after `MAX_WAIT_MS`.
   - The guards are at `store.js:226`, `:425` and `:743`.
8. **✅ `navigator.storage.persist()` is called once at boot, and Settings shows the result.**
   - There is a single `askToKeep(navigator.storage)` call, chained after both the success and failure branches of `store.boot()` (`app/shell/shell.js`, end of the boot chain).
   - `#storageKept` sits right after `#backupLast` in `app/index.html`.
   - Headless Chrome showed "This browser keeps Portfolios’ storage only as best it can…".
   - Tests: `ok navigator.storage.persist() is asked once…` and `ok Settings shows whether the storage is kept…`.
9. **✅ An `update()` during `openYear`, `createYear` or `restore` throws a named error, with `backend.get()` held open.**
   - Tests at `store.test.mjs:697-743`, using `holdGets`; each throws `YearSwitchingError` naming the switch.
   - The mechanism is `during()` at `store.js:379-388`.
10. **🙋 Closing with the chip red asks first; with nothing unsaved it doesn't.**
    - **Shown here:** the handler is at `store.js:810-818` and is wired in shell.js. In the live page a synthetic `beforeunload` came back `defaultPrevented=false` with nothing unsaved and `true` after an `update()`. Test `ok beforeunload asks only when something is unsaved`.
    - **Left for a person:** Chrome's real "Leave site?" dialog on closing a tab, which needs a click in the page first.
11. **✅ A backup with a shared id or an id holding a space is refused and the open year is unchanged; an extra student field is dropped.**
    - Three backup tests pass.
    - The checks are at `app/shell/backup-file.js:253-283`. `STUDENT_FIELDS` matches `docs/data-model.md:177-184` exactly.
    - I also confirmed that a number, `null` or a missing student id is still refused as `shape` by the shape check that runs first, so `checkStudentId` never throws a `TypeError` here.
12. **✅ The four in-flight save paths each have a test.** They are `in flight 1` to `4` at `store.test.mjs:614-693`. Each holds a write open, or fails the first write for path 4.
13. **✅ `node tools/test.mjs` passes, and the conformance check shows no new violation.** Both outputs are below.

## Mechanical pass

- **`node tools/test.mjs`:** printed `ok` for the core seam check and the dependency check, then 21 test files all `ok`, ending `all passed`, exit 0.
- **`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`:** printed `0 violations · 1 warning` and `PASS — 0 violations across 1 app`. The one warning is the old `mockups/interface.html:96 [SHAPE-01]`.
- **`git status --short`:** 14 changed files and 8 new ones, all within the work order: the dispatch brief and result, `edit-strip.js`, `persist.js`, three sample backups and `edit-strip.test.mjs`.
- **`git log -1`:** `1528c45`, which is the brief's starting commit. Nothing was committed or pushed.

**Standing sweep: all clear.**
- No dependency manifest or `node_modules/`.
- No `prefers-color-scheme`, `data-theme` or CSS custom property in the changed CSS, HTML or JS.
- No new `localStorage` use.
- Nothing under `app/core/` changed.
- Channel messages carry only `{from, type, to, year, rev}`, with no name or student id. Nothing new builds an address.
- The three new samples are fictional, derived from the existing sample (Ivy Sample, Omar Example and so on).
- No `.env` was touched.

## Boundaries

**Out of scope was honoured.**
- `sw.js` changes only `CACHE` (now `portfolios-shell-v14`) and two `SHELL` entries.
- `newId`, the uuid fallback, `core.update`'s empty `{}` and `docs/core-contract.md` are untouched.
- The `install-banner.test.mjs` change only lets the new strip sit before the install banner, which the new markup requires.

**Ticks.**
- In the phase file, every Acceptance box is still `[ ]`. That file's only change is the Status line, set by the orchestrator.
- In `TESTING.md` § WO-1.16, the seven non-🙋 lines are ticked, as WO-1.15's were. Each tick is true by the checks above. No 🙋 or 👤 line is ticked.

**Where it departs from the work order's words.** None of these undoes **Why it exists**, but you may want to rule on them:
1. **Strip wording.** The strip says "Portfolios is open in another window, so this one is read-only." rather than the deliverable's "This year is open in another window." The work order lets the wording follow `design/RULES.md`, and the implementer's reason is that the lock covers the whole app, not one year.
2. **How the handover passes the lock.** The old editor keeps the lock after answering `ready`, and the asker then takes it with `steal: true`. It falls back to releasing the lock after 10 s if the asker never takes it. The Trap says "steal only when no answer comes". Here the steal comes after an answer and after the old editor's flush has landed, so the Trap's worry (a late save landing after the reload) cannot arise. The reason given is that it stops a third queued tab slipping in between.
3. **Dialogs close.** Any dialog that writes is closed when a window becomes read-only, and an open restore confirmation is cancelled.

## Fixture assumption

**Line 6.** It would be meaningless if the old editor's held write had never reached the backend, because then the "no lock, no write" guard would refuse it before the `rev` check ever ran. The test holds the write inside the backend, after that guard, so the `rev` check really decides. My real-IndexedDB run settled the other open question: the in-memory fake could have hidden a transaction bug, and it doesn't.

**Line 11.** The duplicate check would be blind if ids were compared ignoring case. `qr-spec.md:26` says ids are case-sensitive and the check compares exactly, so it is right.

**Still uncovered.** Every store test opens a single year. A read-only window showing a different year from the editor is covered only by reading the code (`showSaved` ignores another year's message). None of the tests puts a third window in the queue.

## Files inspected

- `c:/dev/portfolios/plans/work-orders/phase-1-shell-store-roster.md`
- `c:/dev/portfolios/.claude/dispatch/WO-1.16-brief.md`
- `c:/dev/portfolios/.claude/dispatch/WO-1.16-result.md`
- `c:/dev/portfolios/app/shell/store.js`
- `c:/dev/portfolios/app/shell/edit-strip.js`
- `c:/dev/portfolios/app/shell/persist.js`
- `c:/dev/portfolios/app/shell/shell.js`
- `c:/dev/portfolios/app/shell/backup-file.js`
- `c:/dev/portfolios/app/shell/backup.js`
- `c:/dev/portfolios/app/shell/save-indicator.js`
- `c:/dev/portfolios/app/shell/shell.css`
- `c:/dev/portfolios/app/index.html`
- `c:/dev/portfolios/app/sw.js`
- `c:/dev/portfolios/app/core/logic/ids.js`
- `c:/dev/portfolios/docs/data-model.md`
- `c:/dev/portfolios/tools/tests/store.test.mjs`
- `c:/dev/portfolios/tools/tests/install-banner.test.mjs`
- `c:/dev/portfolios/TESTING.md`
- `c:/dev/portfolios/data/samples/README.md` and the three new sample backups

My browser scripts are in `C:/Users/wtoomey/AppData/Local/Temp/claude/s/412160555965/scratchpad/cdp/`. The Playwright browser was held by another session, so I drove Chrome directly. The `node tools/serve.mjs` I started in the background ends when this run ends.

## Manual checks for the owner

**Laptop, in a Chrome Guest window** (`TESTING.md` § WO-1.16 steps 1 to 5):
- [ ] Step 1: a second tab opens read-only.
- [ ] Step 2: **Edit here instead**, right after an import in the first tab.
- [ ] Step 3: closing the editing tab makes the other one the editor.
- [ ] Step 4: a third tab shows a new class without a reload.
- [ ] Step 5: with the chip forced red, closing the tab asks first; once saved, it closes without asking.

**iPad, after the push: the installed app plus a Safari tab** (steps 7 to 9):
- [ ] Step 7: the two windows, one editing and one read-only.
- [ ] Step 8: a takeover from the app frozen in the background, using **Edit here anyway**.
- [ ] Step 9: whether a page in the back-forward cache keeps its lock. Write down what happened.

## What comes next

The next row is 17, WO-1.17 (the checks and tools). It depends only on WO-1.14, which is done, so it is unblocked.

Phase 1's close still needs three things:
- WO-1.15's owed 🙋 check (the cancelled read).
- WO-1.16's manual checks above.
- WO-1.17.

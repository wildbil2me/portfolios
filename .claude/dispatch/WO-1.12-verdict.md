**PASS WITH MANUAL CHECKS**

There is no ❌. All four Acceptance lines are proved by code and by tests I ran. One thing I could not do: the Playwright browser was locked by another session ("Browser is already in use … use --isolated"), so I never saw the new dialog on screen. The manual checklist below covers that gap.

## Manual checks for the owner (one sitting)
Laptop, Chrome Guest window, `node tools/serve.mjs`, http://localhost:5178. These are TESTING.md § WO-1.12 steps 1–4.
- [ ] Choose `data/samples/planbook-sample-backup.json` in *Import a class list…*:
  - Three classes are listed, each toggled *✓ Import*, with the note "1 archived class … not offered".
  - The button reads *Import 3 classes (54 students)*.
  - After importing, there are three tabs, and the Roster rows show `s_…` ids marked *From Planbook*.
  - The console is clean.
- [ ] Choose the same file again: every class reads *Already here*, and the button reads *Nothing to change* and is disabled.
- [ ] Choose `data/samples/planbook-dangling-roster-backup.json`:
  - D2 reads *✕ Cannot import*, the red box names `s_samplegone`, and the button is disabled.
  - Toggle D2 off and the button reads *Import Sample Period D1 (2 students)*.
  - Cancel, and no D1 tab appears.
- [ ] (iPad, TESTING.md step 5, after the push.) The Files sheet lets you pick a `.json`, and the toggles are easy to hit with a finger.

## Acceptance
1. **The fictional sample imports, and its classes and students appear with their `s_…` ids.** ✅
   - The test `tools/tests/roster-planbook.test.mjs:164-204` runs against the real store.
     - The 3 classes that are not archived are each deep-equal to `{id, name, archived:false, roster}` with Planbook's class ids.
     - The 54 students are each deep-equal to `{id, idFrom:'planbook', first, last}` and match `/^s_[a-z0-9]{10}$/`.
     - The archived class and the 6 students only on it are not brought in.
   - My own probe (scratchpad `probe.mjs`) gave 3 classes and 54 students.
   - The on-screen half is in the manual checks above.
2. **After import, the year document has none of the sensitive fields.** ✅
   - The test (`:206-246`) first proves the fixture really has each key and the marker values. It then searches the stored record's JSON and `backupText()` for those keys and values, and checks that every record has only this app's own keys.
   - Fixture check: all five students who carry sensitive data (Achebe, Ferlinghetti, Ueda, Erdrich, Adichie) are in classes that are offered. A sensitive record is therefore imported, not skipped.
   - My probe put `{medical:'LEAK1'}` in place of a student's `first` and `{notes:'LEAK2'}` on a class. The saved JSON held none of `supports`, `guardians`, `medical`, `email`, `phone`, `notes`, `LEAK1`, `LEAK2` or `SAMPLE`.
   - Code: `app/shell/roster-planbook.js:104-115` copies field by field, with no spread of any Planbook record.
3. **A roster id with no student is refused with the id named, and nothing is saved.** ✅
   - The test (`:250-275`) gets exactly one refusal: `roster_id_missing`, naming `s_samplegone`.
   - `assertUnchanged` holds for the open doc, the stored record and the put count.
   - Code: refusal at `roster-planbook.js:181-187`; it is blocked before any write at `:332`.
4. **Re-importing the same backup reconciles (WO-1.11) and changes nothing.** ✅
   - The test (`:279-298`): every class is `existing`, every entry is `same` with no rename, and `changes` is 0.
   - It returns `unchanged`, and there are no writes.
   - It goes through `planReconcile`/`applyReconcile` (`:305-306`, `:341`), not a second reconcile.
   - My probe's re-import gave `changes 0, ready true`.

**Trap (detection order):** ✅ `readPlanbookText` calls `isPortfoliosDocument` first, then `looksLikePlanbookBackup` (`roster-planbook.js:134-143`). Both are imported from `backup-file.js`, so there is one rule. A test covers ours, Planbook's, other JSON and malformed JSON (`:101-123`).

## Mechanical pass
- `node tools/test.mjs` printed `ok` for check-core, for "no dependency manifest outside .git/ (ARCH-10)", and for all 18 test files including `roster-planbook.test.mjs`, then `all passed`. Exit 0.
- `conformance.mjs … --skip design/` printed `0 violations · 1 warning` (the existing `mockups/interface.html:96 [SHAPE-01]`), then `PASS — 0 violations across 1 app`. Exit 0.
- `git status --short`: the 9 modified and 6 untracked files the brief and result account for. No `.env` appears.
- `git log -1` is `74b3e57`, the brief's starting commit. Nothing was committed or pushed.
- Served check: `/`, `/shell/roster-planbook.js`, `/shell/roster.js` and `/sw.js` all return 200, and the CSP header is applied. I stopped my server (PID 13716).

Standing sweep, by grep: clean.
- No manifest.
- No `prefers-color-scheme`, `data-theme`, `var(--` or `localStorage` in the diff or in the new file.
- No core import is changed.
- `location`, `history` and `hash` are not used in `app/shell`, and the class id is a data attribute, not part of an address.
- No owner, school or email domain in the new fixtures. The sample's `teacher` block reads "Sample Teacher" / "Sample School", the emails are `@example.invalid` and the phones are `555-01xx`.
- `.toggle-btn` matches `design/style-guide.html:266-271` value for value, and the coarse 44px matches `:698`.

## Fixture assumption
The sensitive-field test could only miss a leak if the students carrying sensitive data were in the archived class, or if the values were empty. The original rubricPrint sample has empty `guardians`, `email` and `phone`, and no `supports`, `medical` or `notes`, so on that sample the test would have passed whatever the code did. The repo copy fills them for five students, all in offered classes, and the test first asserts the fixture contains them. The fixture breaks the assumption, so the test is meaningful.

The re-import fixture only covers the same backup into the year it made. The changed-backup test (`:300-334`) adds the rename, drop and new-student cases.

## Boundaries
- **Out of scope:** honoured. No renaming, no add-by-hand, and the store's timing is untouched.
- **Additions, judged in scope:**
  - Extra refusals (`class_name_taken`, `class_name_twice`, `class_archived`, `id_not_encodable`, `roster_id_twice`, `roster_not_an_id`, `row_no_name`, `class_no_name`). These are guards on the same import path and do not change it.
  - The Roster button now reads "Import a class list…".
  - The 640px wrap for the class rows.
- **Ticks:**
  - The four `[x]` in TESTING.md are agent ticks, but none of the lines is 👤, the README allows the implementer to tick lines it checked, and I reproduced each one.
  - The WO Status reads "AWAITING VERDICT", which the implementer says the orchestrator set.
  - No 👤 line was ticked.
- **Why it exists:** survived. Planbook `s_…` and `c_…` ids are kept, `idFrom: 'planbook'` is set, and only names and ids are copied.
- **Outside this work order (noted by the implementer, not checked by me):** the page is wider than the screen at 375px (`#classTabs` and the Roster table). This was already there.

## Files inspected
- c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md
- c:\dev\portfolios\.claude\dispatch\WO-1.12-brief.md
- c:\dev\portfolios\.claude\dispatch\WO-1.12-result.md
- c:\dev\portfolios\app\shell\roster-planbook.js
- c:\dev\portfolios\app\shell\roster.js (diff)
- c:\dev\portfolios\app\shell\shell.js (diff)
- c:\dev\portfolios\app\shell\shell.css (diff)
- c:\dev\portfolios\app\shell\backup-file.js (diff)
- c:\dev\portfolios\app\index.html (diff)
- c:\dev\portfolios\app\sw.js (diff, cache v10)
- c:\dev\portfolios\tools\tests\roster-planbook.test.mjs
- c:\dev\portfolios\data\samples\planbook-sample-backup.json
- c:\dev\portfolios\data\samples\planbook-dangling-roster-backup.json
- c:\dev\portfolios\data\samples\README.md (diff)
- c:\dev\portfolios\TESTING.md (diff)
- c:\dev\portfolios\design\style-guide.html and c:\dev\portfolios\design\RULES.md (TOGGLE-01/02)

## What comes next
Row 14: **WO-1.13**, a + for a new class, filled by import or by hand (M, depends on WO-1.11).
- Its dependency is met: WO-1.11 is ✅ DONE 2026-12-14.
- It is not blocked by this verdict.
- It is the first candidate to defer past Ship 1 at the Dec 23 review.
- WO-1.12 itself stays open until the owner runs the manual checks above and approves the commit.

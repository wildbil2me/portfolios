**PASS**

WO-4.16: all 7 Acceptance lines are ✅. The mechanical pass is clean and nothing is 🙋. There are three small findings below; none fails a line.

## Acceptance

I ran my own Playwright script (installed Chrome, headless, `http://localhost:5178/`, Google stood in for, nothing sent out). It used the review-30 sample, with the 10th cover whited out so pages 19–20 join Larch, Iris (17–20).

1. ✅ **Missed cover left unconfirmed, none of its pages sent.** At 1280 px, 26 sections were ready and Confirm all ready ticked 24. Rows 12 and 17 stayed `aria-pressed=false`.
   - The 24 uploads were tagged pages 2–11, 15–16, 21–28, 31–40 and 43–60, none of 17–20.
   - After that row's own Confirm, the 25th upload was 17–20.
   - Code: `inSweep()` in `app/shell/file-review.js:646`, used by `confirmAllReady()` in `app/shell/file.js`.
   - I put the old sweep back in a scratch copy: 4 checks failed in `file-review.test.mjs` and 3 in `file-send.test.mjs`, so the tests do guard this.
2. ✅ **Screen and announcement give the number, and neither says all.**
   - Line: "24 of 26 confirmed. 2 ⚠ Long sections are left for you: look at their pages, then confirm each one."
   - Live region: "24 of 26 ready sections confirmed. 2 ⚠ Long sections are left for you: …"
   - The singular form is right once one is left. After filing, the line under File starts "Confirm a section to file it."
3. ✅ **Own Confirm, one tap, still Ready, same sum.** At 640 px with touch, one tap went from 24 to 25 of 26. "55 pages ready + 5 unresolved = 60 scanned" was the same before and after.
4. ✅ **No ⚠ Long section: as before.** In Chrome: "28 sections are ready; 0 of 28 confirmed.", then "28 of 28 confirmed.", "All 28 ready sections confirmed." and "File 28 confirmed sections". In the diff, those strings are unchanged when none is left.
5. ✅ **Playwright at desktop width and 640 px.** Both ran, with no sideways scroll and no console errors. At 640 px, after split at page 19, assign and sweep again, 26 of 27 were confirmed, leaving only the lined-paper section.
6. ✅ **`TESTING.md` § WO-5.10 matches the screen.** I read all 32 steps. Steps 1, 23 and 25 are corrected and their quoted words match what I saw. The count of names against papers stays.
7. ✅ **`node tools/test.mjs`:** "all passed", exit 0.

## Mechanical pass

- `node tools/test.mjs`: "all passed", exit 0. I read the last 60 lines of output; no FAIL or SKIP in them.
- Conformance: "0 violations · 1 warning", "PASS — 0 violations across 1 app", exit 0. The warning is `mockups/interface.html:96` SHAPE-01, a file this work order did not touch.
- `git status --short`: 9 modified files, plus the untracked brief and result. HEAD is still `cb9c8a5`, so nothing was committed.
- Sweep: no manifest, theme query, CSS custom property, new storage key, new address, student data or `.env` change. `app/core/` is untouched. The service worker went from v61 (what `origin/main` holds) to v62, once.

## Fixture assumption

The implementer's browser runs used one assignment, nearly every section 2 pages, and a norm that never moved. Two bugs could hide there, so I ran both cases in Chrome:
- **Two assignments (the mixed sample):** 11 of 13 swept. The essay (3 pages against 2) and the lab report (5 against 4) were both left, each against its own norm.
- **A norm that moves after the sweep (sections of 2, 2, 3 and 3 pages):** all 4 were swept, then one 3-page section was excluded. The other turned ⚠ Long, lost its tick, and the announcement said so.

## Boundaries

- **Out of scope honoured:** `quarantine.js`, the norm and the sum are unchanged, no dialog was added, and Long stays soft.
- **`scan.swept` is not extra code.** It takes back a sweep's tick when a section later turns long, which would otherwise be a way round line 1. The brief asked for it.
- **Ticks:** the phase file's boxes are still unticked. The ticks in `TESTING.md` § WO-4.16 are supported, and none is a 👤 or 🙋 line.

## Findings (none blocks)

1. **Stale comment, `app/shell/shell.js:119-120`:** it still says Confirm all ready means "every ready section ticked". The result's claim that nothing else in `app/` is untrue is therefore wrong. It should add "but the ⚠ Long ones (WO-4.16)".
2. **Wrong pointer, `app/shell/file-review.js`, in the "WHAT EACH SECTION SAYS" header:** "(WO-4.16, below)" refers to a paragraph that is above it.
3. **For the owner to decide: "File all N refused sections again" ignores the ⚠ Long flag.** A section that was swept, refused by Google, and only then turned long by a change elsewhere would go with that button. The implementer disclosed this. I confirmed from the code that `againKeys()` and `fileAgain` never check `long`, but did not run it. It is narrow and outside this work order's deliverables.

## Files inspected

- **App:** `file.js`, `file-review.js`, `file-send.js` and `shell.js` in `c:\dev\portfolios\app\shell\`; `c:\dev\portfolios\app\index.html`; `c:\dev\portfolios\app\sw.js`; `c:\dev\portfolios\app\core\logic\quarantine.js`
- **Tests:** `file-review.test.mjs` and `file-send.test.mjs` in `c:\dev\portfolios\tools\tests\`; `c:\dev\portfolios\tools\make-review-scan.mjs`
- **Plans and records:** `c:\dev\portfolios\TESTING.md`; `phase-4-split-review.md`, `phase-5-file-to-drive.md` and `run-order.md` in `c:\dev\portfolios\plans\work-orders\`; the WO-4.16 brief and result in `c:\dev\portfolios\.claude\dispatch\`

I stopped the server I started.

## What comes next

Row 43, **WO-5.10, the Ship 1 run**. It is already 🔨 IN PROGRESS, prepared, and owed only the owner's four sittings: A before Jan 4, B on Jan 4 before class, C and D by Jan 8. WO-4.16 no longer blocks it, and WO-2.2 is excepted by the owner.

**v62 must be live before sitting A:** step 1 tells the owner not to file on v61. WO-4.16 therefore has to be committed and pushed first, on the owner's say-so.

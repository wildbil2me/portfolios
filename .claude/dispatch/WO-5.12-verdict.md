**PASS**

WO-5.12: all 8 Acceptance lines are ✅. The mechanical pass is clean and nothing is 🙋. I found no defects. There is one optional wording choice for the owner, below.

## Acceptance

I ran my own Playwright script in the installed Chrome (headless, `http://localhost:5178/`), at 1280 px by click and at 640 px by touch. Google was stood in for and nothing was sent out. For the old code I used a scratch copy of `87defba`.

1. ✅ **Swept, refused, turned ⚠ Long: not sent, and the test fails on the old code.**
   - The taps were: sweep 6, all refused, exclude pages 13–15, then the all-at-once button.
   - Old code: "File all 5 refused sections again" sent 1-2, 3-4, 5-6, **7-9 and 10-12**.
   - New code: "File all 3 refused sections again" sent 1-2, 3-4 and 5-6 only. Both results were the same at both widths.
   - The new `file-send.test.mjs` run against the old code gave "4 failed", exit 1: the 3 new checks and the changed 28 → 27 one.
2. ✅ **The number equals what is sent, and no button is drawn under two.**
   - Number on the button against uploads: 3 and 3, 2 and 2, 11 and 11.
   - With one not-long section and one long one left, there was no button.
   - One rule feeds both: `inAgain()` at `app/shell/file-review.js:664`, used by `paintSend()` and `againKeys()` in `app/shell/file.js`.
3. ✅ **The number left and what to do are on the screen, with or without a button.**
   - Seen in both cases: "1 refused ⚠ Long section is left for you, since another student's pages may be inside it: look at its pages, then tap File again on its row." The plural form is right too.
   - The case with no result callout (after a check against Drive) is covered by a passing Node check. I read that code but did not run it in Chrome myself.
4. ✅ **Its own File again sends it in one tap.** One click or touch sent 7-9 alone. **Pick this folder…** on a long row still works: a 17-20 section refused with a 404 was sent after picking another folder and confirming the change.
5. ✅ **With no refused ⚠ Long section, everything is as before.** I dumped the HTML of the review line, filing line, callout, live region and review list at 4 stages and both widths, with some uploads refused. Old and new were byte-identical (79,166 bytes each). This includes the callout's list of refusals, which the implementer's comparison left out.
6. ✅ **Playwright at desktop and 640 px.** Both ran as above, with no sideways scroll, page errors or unexpected console messages.
7. ✅ **`TESTING.md` § WO-5.10 matches the screen.** I read all the steps and the *When to stop* table. Step 1 asks for v63, and `app/sw.js` holds v63. The "Refused" row quotes the button and the note as shown. No other step mentions filing a refused section again.
8. ✅ **`node tools/test.mjs`:** "all passed", exit 0.

## Mechanical pass

- **`node tools/test.mjs`:** "all passed", exit 0. I read the last 70 lines of output; no FAIL or SKIP in them.
- **Conformance:** "0 violations · 1 warning", "PASS — 0 violations across 1 app", exit 0. The warning is `mockups/interface.html:96` SHAPE-01, a file this work order did not touch.
- **`git status --short`:** 8 modified files, plus the untracked brief and result.
- **Sweep of the diff:** no manifest, theme query, CSS custom property, storage key, new address, student data or `.env` change. `app/core/` is untouched. The service worker went from v62 to v63, once.

## Fixture assumption

The implementer's Chrome scans had one assignment, sections that only turned long through an exclusion, and mostly refusals of everything with "storage full". Bugs could hide in four other cases, so I ran each in Chrome:
- **A real hidden student** (`--covers` scan, pages 17–20 hold two students), confirmed by hand, with only 3 of 25 uploads refused: the button said 2, sent 2-3 and 21-22, and left 17-20 to its own row.
- **Two assignments with different norms** (mixed scan): of 13 refused, the button sent 11. The two long ones were left, each against its own norm.
- **Turned long by a split** instead of an exclusion: the button sent 3 and left 2.
- **Page reloaded after a refusal, same scan chosen again:** the sections come back as ready, not refused, so WO-4.16's rule covers them. The implementer had only read this in the code.

## Boundaries

- **Out of scope honoured:** `quarantine.js`, the norm and the sum are unchanged, Long stays soft, and WO-5.8's **File again…** is untouched. The refused row's new ⚠ Long wording and the announcements were raised by the brief and are within the deliverable.
- **Ticks:** the ticks in `TESTING.md` § WO-5.12 are supported, and none is a 👤 or 🙋 line. The phase file's boxes are still unticked.
- **Nothing committed:** HEAD is still `87defba`.

## For the owner (optional)

The button still says "File **all** 3 refused sections again" when it is leaving some out. The work order names it that way and the note sits directly above it, so this is not a defect. The implementer offers "File 3 refused sections again" for that case.

## Files inspected

- **App:** `file.js`, `file-review.js`, `file-send.js`, `shell.js` and `picker.js` in `c:\dev\portfolios\app\shell\`; `c:\dev\portfolios\app\sw.js`; `c:\dev\portfolios\app\core\logic\after-filing.js`
- **Tests:** `c:\dev\portfolios\tools\tests\file-send.test.mjs`; `c:\dev\portfolios\tools\make-review-scan.mjs`
- **Plans and records:** `c:\dev\portfolios\TESTING.md`; `phase-5-file-to-drive.md` and `run-order.md` in `c:\dev\portfolios\plans\work-orders\`; the WO-5.12 brief and result, and the WO-4.16 verdict, in `c:\dev\portfolios\.claude\dispatch\`

I stopped the servers I started. My scripts are only in the session scratchpad.

## What comes next

Row 43, **WO-5.10, the Ship 1 run**. It is already 🔨 IN PROGRESS, prepared, and owed only the owner's four sittings: A before Jan 4, B on Jan 4 before class, C and D by Jan 8. WO-5.12 no longer blocks it, and WO-2.2 is excepted by the owner.

**v63 must be live before sitting A**, because step 1 now asks for v63 or higher. WO-5.12 has to be committed and pushed first, on the owner's say-so.

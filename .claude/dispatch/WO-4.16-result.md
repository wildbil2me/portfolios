# WO-4.16 result — Confirm all ready leaves the ⚠ Long sections to you

2026-12-24. Built and checked. Nothing is left for the owner's desk. Not committed.

## 1. Acceptance

Browser evidence is from a Playwright script outside the repo: the installed Chrome, headless, http://localhost:5178/, service worker blocked, Google
stood in for by the script (no request reached Google). The scan was `make-review-scan.mjs --covers`, whose 10th cover is whited out whole, so pages 19–20
join Larch, Iris (17–20). Hazel, Gwen (12–14) has lined paper, so two sections are long.

| Line | State | Evidence |
|---|---|---|
| Missed cover: left unconfirmed, none of its pages sent | met | Chrome, 1280 px: 26 ready, 24 swept, 24 uploads. Their `pages` tags cover 2–11, 15–16, 21–28, 31–40, 43–60; none of 17–20. `file-send.test.mjs` "WO-4.16: A MISSED COVER'S PAGES ARE NOT SENT…" reads the pages out of each PDF |
| Screen and announcement give the number; neither says all | met | Line: "24 of 26 confirmed. 2 ⚠ Long sections are left for you: look at their pages, then confirm each one." Live region: "24 of 26 ready sections confirmed. 2 ⚠ Long sections are left for you: …" |
| Own Confirm, one tap, stays Ready, same sum | met | 640 and 390 px: one tap, 25 of 26; "55 pages ready + 5 unresolved = 60 scanned" before and after |
| No ⚠ Long section: as before, wording included | met | Chrome, the same class without the lined page: "28 of 28 confirmed.", "All 28 ready sections confirmed.", "File 28 confirmed sections". `file-review.test.mjs` compares the strings whole |
| Playwright at desktop width and 640 px | met | Filing at 1280 px. Own Confirm, then split, assign and sweep again at 640 px with touch, and at 390 px. No sideways scroll, no console error, Confirm all ready 127 × 44 |
| `TESTING.md` § WO-5.10 matches the screen | met | Steps 1, 23 and 25 changed; words compared with the run's output |
| `node tools/test.mjs` | met | "all passed", exit 0, no FAIL or SKIP. Conformance: 0 violations, 1 warning (as before), PASS |

Mutations, tried and put back: a sweep that takes long ones fails 4 checks in `file-review.test.mjs` and 3 in `file-send.test.mjs`; without the rule in § 3
point 3, its check fails. After the test run I changed only the evidence text of the last `TESTING.md` line and wrote this file.

## 2. Files changed

- `app/shell/file-review.js`: `long` on each row, `inSweep()`, `longLeft()`, `longLeftWords()`, the line, the button's disabled state, the ⚠ Long words.
- `app/shell/file.js`: `confirmAllReady()`, `scan.swept`, `paintFile()`, `toggleConfirm()`, `changed()`, comments.
- `app/shell/file-send.js`, `app/index.html`: comments only.
- `app/sw.js`: v62, once.
- `tools/tests/file-review.test.mjs` (6 new checks), `tools/tests/file-send.test.mjs` (1 new check).
- `TESTING.md`: § WO-4.16 added, § WO-5.10 corrected.

The Status line in the phase file was already changed when I started.

## 3. The brief's points

1. **Flag names.** A row now has `long`, from the core's `longer_than_norm`. Nothing matches the word.
2. **Which button leads.** File, once Confirm all ready has nothing left to tick, long sections open or not. A button that is off cannot lead, there is
   still at most one `.primary`, and File sends only what is confirmed. Comments corrected in `file.js`, `file-send.js` and `index.html`.
3. **Swept, then long.** It can happen, two ways, both tested: two coded sections have no norm until a third is assigned; or an exclude lowers the
   median. `scan.swept` records which ticks were the sweep's. When such a section turns long its tick is dropped on the paint, and the announcement
   says so. A tick made by hand stays.
4. **Edge counts.** Tested: only long ones ready (button off, the line says why); a long one confirmed by hand first; one left and several; a held one not counted.
   A filed one is not counted: from the code (`longLeft()` skips filed rows), not run on its own. The norm per assignment is the core's and
   untouched; no mixed-scan sweep was run. The sweep still does nothing during a filing (that guard is unchanged).
5. **After filing.** Read in Chrome: "Filed 24 of 24 confirmed sections", then "Not filed, as the review left them: … pages 17–20 … (held or not confirmed)".
   The line under File begins "Confirm a section to file it." The report: "the section was ready, and was not confirmed". All true, so left alone.
6. **No-long strings** are the same, checked whole.
7. **Counts.** The sweep of review-30 gives 27, not 28. Three counts changed, all because of Hazel, Gwen: 28 to 27 in the Confirm check and in THE BUTTON,
   26 to 25 in the cut-short run. Other `file-send` tests keep their counts: a helper, `sweepAndLong()`, also taps her own Confirm.
8. **`TESTING.md`.** § WO-5.10: step 1 asks for v62 or higher; step 23 no longer says the sweep would file a long row; step 25 has the long rows confirmed one
   by one. The names-against-papers count stays. A dated note follows the rehearsal's line. WO-2.2's real revoke (§ WO-5.6, step 10) still reads
   true. § WO-4.7 step 6 ("every row ticked") is no longer true of review-30, but WO-4.7 is done, so I left it as history.
9. **Other words** in `app/` and `docs/`: a search for the button's name and for "long" beside confirm or ready found nothing else untrue.

## 4. Decisions, and what I left alone

- The line says how many long ones wait from the first drawing, not only after the sweep. It sits directly under the button.
- The announcement after a sweep that leaves some copies Confirm's own form, "24 of 26 ready sections confirmed."
- Each Confirm tap's announcement is unchanged and does not repeat the long count, which is on the line.
- **File all N refused sections again** does not look at the long flag. A section swept, refused by Google, and only then turned long by a change elsewhere would go with
  that button. I read this from the code and did not run it. Its row shows ⚠ Long. Outside the deliverables; the owner may want to decide.
- With fewer than 3 sections of an assignment nothing is marked long. That is the work order's own exclusion; step 23's count stays the guard.

**Not checked:** an iPad's Safari, a real scan, real Drive (WO-5.10's run), and how a screen reader speaks "⚠".

## 5. Draft `CHANGELOG.md` entry

> - **Confirm all ready leaves the ⚠ Long sections to you** (WO-4.16). A cover the reader missed can hide one student's pages inside another's
>   section, marked only ⚠ Long. Confirm all ready no longer ticks those: the screen says how many are left, and each is confirmed on its own row after a
>   look at its pages. One that turns long after it was swept loses that tick. Long sections are still Ready, and a scan with none works as before.

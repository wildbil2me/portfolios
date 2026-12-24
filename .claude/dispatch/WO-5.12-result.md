# WO-5.12 result — File all refused sections again leaves the ⚠ Long ones to you

2026-12-24. Built and checked. Nothing is left for the owner's desk. Not committed.

## The reproduction, on the v62 code, before any change

It happens. In Chrome (Playwright script outside the repo, http://localhost:5178/, Google stood in for, nothing sent out), with six fictional
sections of 2, 2, 2, 3, 3 and 3 pages: Confirm all ready ticked 6; every upload got a 403; pages 13–15 were excluded, so 7–9 and 10–12 turned ⚠ Long; the
button said "File all 5 refused sections again" and sent `1-2, 3-4, 5-6, 7-9, 10-12`. The same at 1280 and 640 px. The new Node test, run on the
old code, failed for the same reason ("no page of 7 to 12").

## 1. Acceptance

| Line | State | Evidence |
|---|---|---|
| Swept, refused, turned long: not sent; the test fails on the old code | met | Chrome, v63, the same taps: the button said 3 and sent `1-2, 3-4, 5-6`. `file-send.test.mjs` "WO-5.12: SWEPT, REFUSED…" reads the pages out of each PDF |
| Number on the button = number sent; not drawn under two | met | Chrome: 3 and 3 uploads, then no button. Node "WO-5.12: THE NUMBER ON THE BUTTON…": 6, 3, 5, 3, 3, 2, then no button with 1 and with 0 |
| Number left and what to do, with no button too | met | Chrome: "2 refused ⚠ Long sections are left for you, since another student’s pages may be inside them: look at their pages, then tap File again on each row.", over the button and after it had gone |
| Own File again, one tap | met | Chrome: one click at 1280, one touch at 640: one upload, `7-9`, 3 pages |
| No refused long section: all as before | met | Chrome, old against new, six 2-page sections: button, callout head, sum and closing lines, review line and live region byte-identical at both widths (`cmp`). The callout's list of refusals was not in that comparison; its code is untouched |
| Playwright, desktop and 640 px | met | All of the above at both. Button 44 px high at 640, no sideways scroll, no page error |
| § WO-5.10 matches the screen | met | Step 1 and the "Refused" row changed. The row quotes the singular note, which Chrome showed |
| `node tools/test.mjs` | met | "all passed", exit 0, no FAIL or SKIP. Conformance: 0 violations, 1 warning (as before), PASS |

After that test run I changed only two phrases of evidence text in `TESTING.md` and wrote this file.

## 2. Files changed

- `app/shell/file-review.js`: `inAgain()`, `longRefused()`, `longRefusedWords()`; a refused row's ⚠ Long words.
- `app/shell/file.js`: `againKeys()` and `paintSend()` use `inAgain()`; the announcements.
- `app/shell/file-send.js`: `paintFiling()` draws the note.
- `app/shell/shell.js`: a comment. `app/sw.js`: v63, once.
- `tools/tests/file-send.test.mjs`: 3 new checks, 1 changed ("EVERY FOLDER REFUSES": 28 is now 27, then Hazel, Gwen alone).
- `TESTING.md`: § WO-5.12 added, § WO-5.10 corrected.

The Status line in the phase file was already changed when I started.

## 3. The brief's points

1. **Reproduced**, above.
2. **One rule.** `inAgain()` picks what is sent and counts the number.
3. **No callout.** After a reload a refusal is not held at all: the scan chosen again shows that section Ready, so Confirm all ready's own rule covers it
   (read in `scan-record.js`, not run). But there is another way: recording a check against Drive drops the result and leaves the refused rows. There the note
   now has a caution callout of its own (seen in Chrome). As before, no all-at-once button is drawn there.
4. **Two counts.** One counts ready rows, the other refused ones, so no row is in both; the new note says "refused". A refused ⚠ Long row now
   says "look at the pages before you file it again. Filing the refused sections all at once leaves this one out."
5. **Edges.** Tested in Node: 3 + 2, 2 + 1, 1 + 2, 0 + 2, 0 + 1; one also held as a duplicate is not counted; one no longer long goes back into the button.
   1 + 1 was not run by itself.
6. **After each change and retry** the number is recomputed on the paint. No button and no note while a filing runs or is paused (tested).
7. **Announcements.** Yes: when a change turns a refused section long, and when a filing ends with some left. Not repeated by other changes, nor when a filing
   could not start, nor by Record in a check (the callout shows it).
8. **Strings** the same, above.
9. **`TESTING.md`.** § WO-5.6's deferred steps still read true, so I left them.
10. **Words elsewhere.** `shell.js`'s comment corrected; a search of `docs/` and `index.html` found nothing else untrue.

## 4. Decisions, and what I left alone

- **The button still says "File all N…"** when it leaves some out, because the work order names it so. The note is directly above it. The owner may prefer
  "File N refused sections again" in that case.
- A ⚠ Long section confirmed by hand and then refused is left out too, as the work order says.
- No new control, colour or CSS.
- Declined: an all-at-once button where a check has cleared the result.

**Not checked:** real Google or Drive, an iPad's Safari, how a screen reader speaks "⚠".

## 5. Draft `CHANGELOG.md` entry

> ### File all refused sections again leaves the ⚠ Long ones to you — 2026-12-24
>
> - WO-5.12: a section could be confirmed, refused by Google, and only then turn ⚠ Long, and **File all … refused sections again** sent it with no
>   fresh look at its pages. It now leaves those out, and the number on it is the number it sends.
> - The screen says how many are left, and each is sent by its own **File again**, in one tap.
> - With no refused ⚠ Long section, nothing changes.
> - Service worker cache v63.

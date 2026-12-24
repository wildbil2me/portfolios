**PASS WITH MANUAL CHECKS**

WO-5.11: no ❌. One 🙋 line remains, for after the push. One deliverable is still owed: `CHANGELOG.md` does not yet say filing is live. The brief told the implementer to leave it for the owner's say-so, and a draft is in the result file, § 5. It must go in with the commit.

## Acceptance

- ✅ **`filingAllowed()` is true for the two hosts only.**
  - `app/shell/file-send.js:100-102` is two exact string comparisons.
  - `tools/tests/file-send.test.mjs`, "WHERE FILING WORKS", passes. It covers a preview host, the lookalike, subdomains, a LAN address, `127.0.0.1`, an empty name, `undefined`, `null` and no argument.
  - I also ran Chrome with the real `location.hostname`. At `abc123.portfolios.pages.dev` and `portfolios.hwgteach.com.example.com`, File and Check against Drive were disabled. Each said where filing works, and a forced click made no request.
- ✅ **Only confirmed sections can be sent; the existing tests are unchanged.**
  - `file-job.test.mjs` has no diff. In `file-send.test.mjs` the only check removed is "ON THE LIVE SITE", which the work order asked to have replaced.
  - In Chrome under the live name I confirmed 1 of 28 ready sections. There was exactly one upload, to that student's folder id, and the screen said "2 pages filed + 58 not filed = 60 scanned".
- ✅ **No live text calls filing a test; localhost still asks for test folders.**
  - My search of `app/` (vendor and spike left out) found only `TEST_WORDS`, drawn on localhost only, and comments that are true.
  - Under the live name, the whole page's text, hidden dialogs included, had none of the phrases. On localhost the "Test only… Use test folders" callout showed.
  - `fileSendTest` on the live name is `display: none` and 0 px high, with a 10 px gap from label to button at 1280 and 390 px and no sideways scroll. I looked at both screenshots and they are clean.
- 🙋 **On the live site after the push: a confirmed section files, opens from its test folder, and shows as filed.**
  - Established here: under the live host name with Google stood in, the section uploaded with its five tags, its row said "Filed", and Check against Drive said "The record and Drive agree". The live site already serves the same security policy (`curl -sI`).
  - Remaining: the deployed copy, the owner's real Google sign-in and Picker, and real Drive.
- ✅ **`node tools/test.mjs` passes**: "all passed", exit 0.

## For the owner: one thing to run after the push

About 15 minutes (the implementer's estimate), on the laptop in Chrome. The 12 steps are in `c:\dev\portfolios\TESTING.md` § WO-5.11, "At the desk". I read them and found them sound. In short:

1. Back up the live record, and check that Cache storage lists `portfolios-shell-v58`.
2. In a new Chrome profile, restore the fictional review-30 year and set Alder, Bram to an empty test folder.
3. Confirm only Alder, Bram and tap File. There should be no "Test only" callout, and his row should say Filed.
4. Open the PDF from the test folder, then tap Check against Drive.
5. Write down the result, then delete the test folder and the profile.

## Mechanical pass

- `node tools/test.mjs`: "all passed", exit 0. I read the last 40 lines and saw no SKIP there.
- Conformance: "PASS — 0 violations across 1 app", with 1 warning at `mockups/interface.html:96`, a file this work order did not touch.
- `git status --short`: the 10 modified files, plus the untracked brief and result.
- HEAD is `1369619`, the brief's starting commit and also `origin/main`. Nothing was committed or pushed.
- Standing sweep: nothing found. No manifest, dark mode, CSS custom property, new storage key, core change, student data or new address. No `.env` file appears in the git status output; I did not look for one.

## Fixture assumption

The old test switch (`setFilingAllowedForTests`) knows only "as localhost" and "refused". Tests using it alone could not show the "Test only" callout wrongly appearing on the live site. The new tests break that by giving the page a real host name, and my Chrome run used `location.hostname` itself.

What my run could not show:
- The service worker was blocked, so the update from v57 to v58 was not exercised. Step 2 of the desk run covers it.
- Google was stood in, so the real Picker and sign-in were not exercised.

I did not repeat the read-only second window in Chrome. The Node test covers it on the live host name.

## Boundaries

- **Out of scope honored.** There is no change to how a section is filed, named, tagged or recorded. `filingIsTest()` is needed for the callout and only picks it. The Settings text and the `auth.js` header corrections fit "the words made true".
- **Ticks are true.** The four ticks in `TESTING.md` match what I found, and the 🙋 line is unticked. No box in the work order is ticked. Its Status reads "AWAITING VERDICT"; the implementer says that was there before it began.
- **The reasoning survived.** `filingAllowed()` is still the one place that decides.

Not defects of this work order, but the owner may want them:
- `app/index.html:361` says nothing is "saved or sent anywhere until you file". Since WO-5.7, Check against Drive contacts Google and can record without filing. That matters slightly more now that it is live.
- The implementer reports that `README.md` still says "not built". I did not check that.

## Files inspected

- Diffs of all 10 changed files, `app/_headers`, and the File screen in `app/index.html`
- `app/google/upload-pdf.js` and `reach.js` in part, `tools/serve.mjs`, and `tools/make-review-scan.mjs` in part
- The work order, brief and result

My scripts, scan and screenshots are in the session scratchpad, not the repo. The server I started is stopped.

## What comes next

**WO-5.8, Progress, and a dropped run resumed** (row 8, size M). Its one dependency, WO-5.7, is ✅ DONE, so it is not blocked. Its lock on filed sections must stay in Ship 1. Until it lands, choosing the same scan again and tapping Confirm all ready would file every section a second time, and with this push that becomes possible on the live site.

# WO-5.11 result — Filing switched on for the live site

Built 2026-12-23. Not committed. Filing works at `portfolios.hwgteach.com` and `localhost`, by exact host name, and nowhere
else. The 🙋 line is open: it needs the push and the owner's Google account.

## 1. Acceptance

"In Chrome" = headless Chrome 159 driven by Playwright, the tree served by `tools/serve.mjs` and opened under each host's own
name (`--host-resolver-rules`), so the real `location.hostname` ran. Google was stood in by request routing, and every other
name resolved to nothing. The names were served over http with Chrome told to treat them as secure origins.

| Line | State | Evidence |
|---|---|---|
| `filingAllowed()` true for the two hosts only | met | `file-send.test.mjs` "WHERE FILING WORKS": two hosts pass, 22 refused (preview, subdomains, lookalike, capitals, trailing dot, port, LAN, `127.0.0.1`, empty, `undefined`, `null`…), and no argument at all. In Chrome, `preview.portfolios.hwgteach.com` and `portfolios.hwgteach.com.example.com`: both buttons disabled, a forced click sent nothing |
| Only confirmed sections sent; existing tests unchanged | met | `file-job.test.mjs` untouched; in `file-send.test.mjs` only the "ON THE LIVE SITE" check was replaced. In Chrome on the live name: 1 confirmed, 1 upload, "2 pages filed + 58 not filed = 60 scanned" |
| No text on the live site calls filing a test; localhost still asks for test folders | met | Search of `app/`: only `TEST_WORDS` (drawn on localhost only) and true comments are left. In Chrome on the live name the whole page's text, hidden dialogs included, had none of the phrases; on localhost the callout was there |
| 🙋 Live site after the push | open | The owner's. 12 steps in `TESTING.md` § WO-5.11 |
| `node tools/test.mjs` passes | met | Final tree: "all passed", exit 0. Conformance: 0 violations, 1 warning (`mockups/interface.html:96`, not touched) |

After the Chrome runs I changed only comments (`auth.js`, `file.js`), an import's line breaks and line wrapping in `index.html`;
the test suite was run again after that, the browser was not.

## 2. The brief's § 3, point by point

1. **Three cases.** `filingAllowed()` alone decides whether filing works. A second pure function, `filingIsTest()`, is true for
   `localhost` and only picks the callout; `paintFiling()` takes it as `testing`. `setFilingAllowedForTests(true/false/null)` keeps its
   meaning (as localhost, as a refused host, ask the page); the tests reach the live arm by giving the page its host name.
2. **Empty callout.** On the live site `fileSendTest` gets the class `hidden`: `display: none`, 0 px, not in the accessibility tree,
   10 px between label and button at 1280, 1024 and 390 px, no sideways scroll. Two screenshots read and looked right.
3. **Exact match.** Covered as above.
4. **Text.** All the places listed were corrected. `TEST_WORDS` was already true and is unchanged. **Found beyond the list:**
   Settings said "Later, Portfolios will also use it to read a prompt Doc and to file…" (now present tense), and `auth.js`'s header
   said the upload was a later work order and that nothing used sign-in beyond folders. v52's line in `sw.js` now says "until v58".
5. **What else came on.** Check against Drive and its Record button, File again, Pick this folder…, Sign in and go on, Try again, Stop
   filing. A read-only window on the live name had File and Check disabled with the reason, and taps made no request (Chrome and Node).
6. **Policy.** No change needed. `www.googleapis.com` (upload, list, reach), `accounts.google.com`, `apis.google.com` and
   `docs.google.com` are already allowed, and the console was empty with the policy applied. The Picker was checked by
   reading only. The live site serves the same policy (`curl -sI`).
7. **The live arm** was run as above. Not run: a `.pages.dev` name in a browser, because Chrome forces HTTPS on `.dev`. Node covers it.

## 3. Files changed

`app/shell/file-send.js`, `file.js`, `file-check.js`, `shell.js` (comment), `auth.js` (comment), `app/index.html`, `app/sw.js` (v58),
`tools/tests/file-send.test.mjs`, `TESTING.md`. The change to `plans/work-orders/phase-5-file-to-drive.md` was there before I began.

## 4. Decisions, and what I left alone

- `OFF_WORDS` and Check against Drive's line use the wording sign-in already uses for a refused host.
- The host names are written out in `filingAllowed()` rather than shared with `auth.js`; a test holds that filing never works where
  sign-in does not.
- The 🙋 steps use a **new Chrome profile**: the app has no way to remove a year, and a restore replaces the year it names.
- **For the owner, not changed:**
  - The File screen's note says "Nothing on this screen is saved or sent anywhere until you file". Since WO-5.7 that is not quite
    so: Check against Drive asks Google for a list, and Record saves.
  - `README.md` still says "Status: design and spikes; not built".

## 5. Draft CHANGELOG entry

### Filing is live — 2026-12-23

- WO-5.11: filing to Drive works at portfolios.hwgteach.com. **File N confirmed sections**, **Check against Drive** and the
  controls after a refusal or a pause are on there, with no test callout. Before this, filing ran at `localhost` only.
- At `localhost` filing still asks for test folders. At any other address (a preview, a LAN address) it is off, and the
  screen says where it works.
- Settings says what Google sign-in is used for now: choosing folders, reading a prompt Doc and filing.
- Service worker cache v58.

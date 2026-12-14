# WO-1.5 — result, correction 2: Referrer-Policy strict-origin

2026-12-13, the implementer. Nothing committed or pushed; no Status field or checkbox touched.

## 1. Acceptance lines (correction scope)

This correction changes one header value. The four Acceptance lines stand as they were; what this run touches:

- **Line 1, On the wire.** Not checkable from here: the live site changes only on a push. Locally, with
  `node tools/serve.mjs` (which applies `app/_headers`), `curl -sI` printed, for each of `/`, `/sw.js`
  and `/spike/csp/`, exactly one `referrer-policy: strict-origin`, one `x-content-type-options: nosniff`
  and the unchanged CSP:

  ```
  == /
  HTTP/1.1 200 OK
  content-security-policy: default-src 'self'; script-src 'self' https://accounts.google.com https://apis.google.com; style-src 'self' 'unsafe-inline'; connect-src 'self' https://www.googleapis.com https://docs.googleapis.com https://docs.google.com https://accounts.google.com; frame-src https://docs.google.com https://accounts.google.com; worker-src 'self'; font-src 'self'; img-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'
  referrer-policy: strict-origin
  x-content-type-options: nosniff
  Content-Type: text/html; charset=utf-8
  Cache-Control: no-store
  == /sw.js
  (same three security headers) referrer-policy: strict-origin
  Content-Type: text/javascript; charset=utf-8
  Cache-Control: no-store
  == /spike/csp/
  (same three security headers) referrer-policy: strict-origin
  Content-Type: text/html; charset=utf-8
  Cache-Control: no-store
  ```
  (`no-store` is serve.mjs's local Cache-Control, as before; live is `no-cache`.) Server stopped afterwards
  (taskkill on the PID listening on 5178).
- **Line 2 (person), the Picker.** Not run: it needs the owner's Google account on the live site after a push.
  The fix is aimed at step 4's failure ("The API Developer Key is invalid").
- **Line 3.** Unaffected (CSP unchanged).
- **Line 4.** Unaffected: no address was added or changed. `strict-origin` relies on it: only the origin
  leaves the site.

`node tools/test.mjs` (read after it exited, EXIT=0):
```
ok    check-core.mjs: 0 file(s) under app/core/
ok    no dependency manifest outside .git/ (ARCH-10)
ok    tools/tests/addresses.test.mjs
ok    tools/tests/check-core.test.mjs
ok    tools/tests/headers.test.mjs
ok    tools/tests/install-banner.test.mjs
ok    tools/tests/manifests.test.mjs
ok    tools/tests/nav.test.mjs
ok    tools/tests/prefs.test.mjs
ok    tools/tests/sw.test.mjs

all passed
```
Conformance (`--skip design/`): `0 violations · 1 warning` / `PASS`. The warning is the existing
`mockups/interface.html:96 [SHAPE-01] border-radius: 9px`, not from this change.

## 2. Files changed

- `app/_headers`: `/*` rule `Referrer-Policy: strict-origin`; the comment entry rewritten (origin only,
  never path/query/fragment, nothing on HTTPS-to-HTTP; why not `no-referrer`: the API key's HTTP-referrer
  restriction and the live-sitting error, owner's decision 2026-12-13; addresses carry no student data per
  Acceptance line 4).
- `tools/tests/headers.test.mjs`: asserts `'strict-origin'`; the "each once" check is kept as it was.
- `plans/work-orders/phase-1-shell-store-roster.md`: the deliverable bullet only, now
  `Referrer-Policy: strict-origin` with an italic note of the owner's 2026-12-13 amendment and its reason.
  (The file already had the owner's uncommitted modification when this run started; I did not touch it.)
- `TESTING.md` § WO-1.5: step 1 expects `referrer-policy: strict-origin` (one value); a dated
  correction-2 note added at the end of the section. The 2026-12-13 implementer note that records
  `no-referrer` was left as it was.
- `CLAUDE.md`: the one sentence now reads "`Referrer-Policy: strict-origin` sends other sites only our
  origin, never a path, query string or fragment." Nothing else in the paragraph changed.

## 3. Decisions the brief did not settle

- Put the dated TESTING.md note at the end of the § WO-1.5 section (after step 7), which is also the end of
  the file, so it reads after the steps it amends.

## 4. Out-of-scope, declined / flagged

- **Flag:** `tools/tests/addresses.test.mjs:62` has a reason string ending "no-referrer keeps our address
  out of it" (route E's `window.open` to docs.google.com). It is now inaccurate in wording, though still
  true in substance (strict-origin sends no path). Not in the brief's list, so left alone. Suggest it read
  "strict-origin sends only our origin".
- No `CACHE` bump in `app/sw.js`: I agree none is needed. Response headers come from the network, and the
  service worker caches the document, but the policy that matters for the Picker request is the Referer
  sent by the page; the installed app's cached `/` document would carry the old `no-referrer` header until
  it is refetched. The spike pages (where the Picker runs) are not precached, so they get the new header
  straight away. If the owner later puts the Picker in the app shell, a bump would make sure the cached
  document carries `strict-origin`.
- Left alone as instructed: `style-src 'unsafe-inline'`, the address rule's wording, the stale inline-style
  comments in the spike pages, `apple-mobile-web-app-capable`, the Cloudflare Web Analytics beacon.

## 5. Draft CHANGELOG.md entry

Under `## [Unreleased]`, `### Changed`:

- `Referrer-Policy` is now `strict-origin` (was `no-referrer`): the Picker's API key is restricted by HTTP
  referrer, and with no Referer Google rejected it as "The API Developer Key is invalid". Other sites now
  receive only our origin, never a path, query string or fragment, and nothing on HTTPS-to-HTTP. (WO-1.5,
  owner's decision 2026-12-13)

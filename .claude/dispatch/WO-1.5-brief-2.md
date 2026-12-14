# WO-1.5 — correction brief 2: Referrer-Policy strict-origin

Written 2026-12-13 by the wo-orchestrator, on the owner's explicit request for this correction run.

## 1. The work order, quoted in full from `plans/work-orders/phase-1-shell-store-roster.md`

> ## WO-1.5 — Security headers, and no student data in addresses
> 
> **Ship** 1 · **Status** 🔍 AWAITING VERDICT — 2026-12-13 · **Size** M · 🚩 · **Depends on** WO-1.4
> **Closes roadmap** Phase 1 → "**A Content Security Policy** in `app/_headers`…" and "**No student data in
> any web address**…"
> 
> **Why it exists.** Pinning stops a bad library version arriving; a Content Security Policy stops any script
> on the page sending student data anywhere but our site and Google (the owner's call, 2026-12-13). The audit
> found no library needs `eval` and no copier format needs WebAssembly, so the policy can be strict
> ([`../../docs/libraries.md`](../../docs/libraries.md) § Audit). Separately, the host logs web addresses, and
> the site already sends Cloudflare its failed-request reports, which include them.
> 
> **Deliverables**
> - A `Content-Security-Policy` header for every path in `app/_headers`, at minimum:
>   - `default-src 'self'`
>   - `script-src 'self' https://accounts.google.com https://apis.google.com`, with no `'unsafe-eval'` and
>     no `'unsafe-inline'`. The spike pages' inline scripts move to files.
>   - `connect-src 'self' https://www.googleapis.com https://docs.googleapis.com https://docs.google.com
>     https://accounts.google.com`
>   - `frame-src https://docs.google.com https://accounts.google.com`, for the Picker and sign-in.
>   - `worker-src 'self'`, `font-src 'self'`, `img-src 'self' data: blob:`, `object-src 'none'`,
>     `base-uri 'self'`, `form-action 'none'`, `frame-ancestors 'none'`.
>   - Each directive commented in `_headers` with why it holds what it holds.
> - `Referrer-Policy: no-referrer` and `X-Content-Type-Options: nosniff`.
> - The address rule written into `CLAUDE.md`: no name, id or token in a path, query string or fragment.
> 
> **Out of scope** — a report endpoint for policy violations: that would be a server of ours, which the
> design rules out.
> 
> **Acceptance**
> - [ ] **On the wire:** the live site's response headers carry the policy. Read them with `curl -I`; a green
>       `_headers` file proves nothing about what a browser was told (Planbook's lesson).
> - [ ] 👤 Under the policy, on the live site: sign-in, the Picker, a tab export (the tab-export spike), an
>       upload (the folder spike), a stamp and a decode (the vendored libraries) all work, with no violation
>       in the console.
> - [ ] A test page that tries `fetch('https://example.com')` and an inline script is refused by the browser,
>       and the console names the directive that refused it.
> - [ ] No page in `app/` puts a student name, id or token in an address. Checked by reading every `href`,
>       `location` write and `fetch` URL built from data.
> 
> **Traps** — The Picker and sign-in use frames and pop-ups on Google's origins; a policy that is too tight
> breaks them in ways that look like Google being down. Test both before tightening further. Google's own
> scripts may need more origins than listed (`*.gstatic.com`, `content.googleapis.com`). Add exactly what the
> console names, one at a time, and note each in `_headers`.
> 
> ---
> 
> ## WO-1.6 — The year document store
> 

## 2. Why this correction exists

WO-1.5 was committed and pushed as `1a08730` (the first verdict, `WO-1.5-verdict.md`, was FAIL on line 1
only, because the policy was not yet on the wire). The owner then ran `TESTING.md` § WO-1.5 on the live site:

- **Step 1 passed.** `curl -sI` on `/`, `/sw.js` and `/spike/csp/` showed the full CSP, exactly one
  `referrer-policy: no-referrer`, one `x-content-type-options: nosniff`, and `cache-control: no-cache` on
  `/` and `/sw.js`.
- **Steps 2 and 3 passed.** The `/spike/csp/` badges were refused by `script-src-elem` and `connect-src`;
  Stamp and decode was OK with "Policy refusals during the run: none"; `/` loaded with no policy line; Cache
  storage listed only `portfolios-shell-v2`.
- **Step 4 failed.** On `/spike/` the Google Picker reports **"The API Developer Key is invalid"** on both
  of the owner's machines. The API key in Google Cloud has Application restrictions = *Websites (HTTP
  referrer)*. `Referrer-Policy: no-referrer` strips the Referer, so Google cannot match the restriction.

**The owner's decision (2026-12-13):** change `Referrer-Policy` from `no-referrer` to **`strict-origin`**.
It sends only the origin (`https://portfolios.hwgteach.com/`), never a path, query or fragment, and nothing
at all on an HTTPS→HTTP request. The key stays restricted to Websites; nothing changes in Google Cloud.
Origin-only leaks nothing, because addresses carry no student data (Acceptance line 4, and the address rule
in `CLAUDE.md`).

## 3. Scope: exactly these changes

1. **`app/_headers`**, line ~126 (`/*` rule): `Referrer-Policy: strict-origin`. And the comment block at
   line ~112: replace the `no-referrer` entry with `strict-origin`, saying why: the Picker's API key is
   restricted by HTTP referrer, and `no-referrer` made Google reject it ("The API Developer Key is invalid",
   owner's live sitting, 2026-12-13); `strict-origin` sends only the origin, never path, query or fragment,
   and nothing on HTTPS→HTTP; addresses carry no student data (Acceptance line 4), so the origin leaks
   nothing.
2. **`tools/tests/headers.test.mjs`** line ~110: assert `strict-origin`. (Keep the "each once" check.)
3. **`plans/work-orders/phase-1-shell-store-roster.md`** line 222: amend the deliverable to
   `Referrer-Policy: strict-origin` and `X-Content-Type-Options: nosniff`, recording in the same bullet that
   this is the owner's 2026-12-13 decision and the reason (API key referrer restriction; `no-referrer`
   broke the Picker on the live site). This is the owner's amendment: edit that text only. **Do not touch
   the Status field or any checkbox** in the phase file.
4. **`TESTING.md`** § WO-1.5, step 1 (line ~260): expect `referrer-policy: strict-origin` (still exactly one
   value). Leave the dated implementer note at line ~227 as it is: it records what was printed then. You may
   add a short dated line under the section saying the Referrer-Policy was changed to `strict-origin` on
   2026-12-13 after step 4 failed, and what you checked locally. Do not tick or untick anything.
5. **`CLAUDE.md`** line ~55, consequential only: the sentence "`Referrer-Policy: no-referrer` keeps our
   addresses out of every request to another site" becomes false. Change it to say `Referrer-Policy:
   strict-origin` sends other sites only our origin, never a path, query or fragment. Change nothing else in
   that paragraph.

**Leave alone (the owner has NOT decided these; they are still pending):**
- `style-src 'self' 'unsafe-inline'` in `app/_headers`.
- The address rule's wording and its reading on Google resource ids.
- The stale inline-style comments at `app/spike/index.html:19` and `app/spike/tab-export/index.html:20`.
- `apple-mobile-web-app-capable` in `app/index.html` (Chrome's deprecation warning; a WO-1.4 follow-up).
- Cloudflare Web Analytics' injected `static.cloudflareinsights.com/beacon.min.js`, which the policy
  correctly refuses. **Do not allow it** in the policy (`ARCH-10`); the owner will turn Web Analytics off.
- No `CACHE` bump in `app/sw.js` is asked for: headers come from the network, and `v2` already went out.
  If you believe one is needed, say so in your report rather than doing it.

## 4. What to read first

- `CLAUDE.md` (project), § "No student data in any web address" and "The Content Security Policy".
- `app/_headers` (the whole file: its comments are the record), `tools/pages-headers.mjs`, `tools/serve.mjs`.
- `tools/tests/headers.test.mjs`.
- `TESTING.md` § WO-1.5.
- `.claude/dispatch/WO-1.5-verdict.md` (the first verdict), for context only.

## 5. The state it starts from

- Last commit: `1a08730` "WO-1.5: security headers, and no student data in addresses" (pushed, live).
- Tree clean apart from `.claude/dispatch/`. Status: 🔨 IN PROGRESS — dispatched 2026-12-13 (correction 2).
- `tools/serve.mjs` applies `app/_headers` on localhost, so `curl -sI http://localhost:5178/` shows the
  changed header once you run `node tools/serve.mjs`. Stop the server when done.

## 6. Standing constraints (verbatim)

- Buildless: no `package.json`, no dependency, no bundler, no framework. Libraries only as `ARCH-10`
  allows, recorded in `docs/libraries.md` in the same change.
- The core never imports a shell, a roster source, a store or a library path (`docs/core-contract.md`).
  `node tools/test.mjs` passes before you report.
- Every visible element from the style book in `design/`, and the conformance check passes with 0 violations.
- No student data in the repo, `localStorage` or any web address. Fictional fixtures in `data/samples/` only.
- Never read, create or check for a `.env` file.
- Honor **Out of scope** literally.
- No `git commit` or `git push`.

## 7. Where to report

- Write your report to `.claude/dispatch/WO-1.5-result-2.md`: every file changed, the local `curl -sI`
  output for `/`, `/sw.js` and `/spike/csp/` showing `referrer-policy: strict-origin` once, and the
  `node tools/test.mjs` output.
- `TESTING.md` heading: `### WO-1.5 — Security headers, and no student data in addresses`, under Phase 1
  (it exists; amend step 1 as above).

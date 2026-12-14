# Tab-export spike

> **Result, 2026-12-13 (owner's run, Planbook's Google project, https://portfolios.hwgteach.com, the 8-tab
> Crucible Doc, a tab other than the first):** **route A works.** A page `fetch` of
> `docs.google.com/document/d/<id>/export?format=pdf&tab=<tabId>` with `Authorization: Bearer <token>`
> (`drive.file` only, Doc picked in the Picker) returned a real PDF that is **exactly the chosen tab**.
> Printing exports the chosen tab directly. **Since WO-1.5's policy, Print uses route D instead** (§ Decision). Plan: [../plans/spike-tab-export.md](../plans/spike-tab-export.md).
>
> **The trap this run nearly fell into:** "HTTP 200" is not success. Google can answer 200 with a sign-in
> page. Success is the ✓ (the body starts `%PDF-`) **and** a person opening the PDF and seeing the right tab.

**One question:** with only `drive.file`, can a page get the PDF of **one chosen tab** of a multi-tab Doc the
teacher picked, and by which route? Printing (Phase 3) is designed around the answer.

## Setup

Nothing new beyond the folder spike's ([spike-folder-access.md](spike-folder-access.md)) and the Google Docs
API, enabled 2026-12-13. The page reuses the Google values saved by the folder spike on the same origin
(`localStorage` prefix `pfspike:`); on an origin where they are not saved, enter them on `/spike/` first.

## Run it

```
node tools/serve.mjs
```

Open <http://localhost:5178/spike/tab-export/>, then:

1. **Sign in** (drive.file only), **Pick a Doc…** → the 8-tab Crucible Doc.
2. The log lists every tab with its id and the page size the Docs API reports. **Choose a tab that is not the
   first.**
3. Press **A**, **B**, **D**, then **E**. Open each PDF that appears under the buttons.
4. If route A fails, open the browser console (F12) and copy its red line(s): the page cannot see why a
   request was blocked, only that it was.
5. **Copy results**, paste them into the chat, plus one line per PDF: exactly the chosen tab, nothing more,
   nothing less?
6. Repeat with a one-tab Doc, and with a nested tab if one exists.

What each route does:

| Route | Calls | Notes |
|---|---|---|
| A1 | `fetch` `docs.google.com/…/export?format=pdf&tab=<id>`, `Authorization: Bearer` | Preflighted; the likeliest CORS failure |
| A2 | Same URL, token as `access_token=` query parameter, no headers | A "simple" request, no preflight; the response is still unreadable without CORS headers |
| A3 | Same URL, browser cookies, no token | Would only show whether cookies matter |
| B1 | Drive `files.export` → PDF | CORS-enabled; expected to hold every tab |
| B2 | B1 + `&tab=<id>` | Undocumented; one call to rule it in or out |
| D | `files.copy` → `documents.get` on the copy → `batchUpdate` `deleteTab` for every other tab → `files.export` → delete the copy | Never touches the original. The copy's id is remembered until it is deleted; **Delete leftover copies** clears any a crashed run left. A nested chosen tab keeps its parents' own content (a parent cannot be deleted without its children) |
| E | Opens the per-tab export URL in a new browser tab | The manual fallback, one click instead of File → Download |

Page counts are approximate (counted `/Type /Page` objects). The first MediaBox and the Docs API's page
size are both logged, because the design is US Letter only and an A4 Doc must be refused before printing.

## Results

Reported by the owner in the session, not pasted as a log (the run was on another computer).

| Try | Result | Exactly the chosen tab? |
|---|---|---|
| A1 · Bearer header | ✓ HTTP 200, a PDF | **Yes** |
| A2 · token in URL, no preflight | ✓ HTTP 200, a PDF | Yes |
| A3 · Google cookies, no token | ✕ `Failed to fetch` (expected: Google does not allow credentialed cross-site reads) | — |
| B1 · Drive `files.export`, whole Doc | Returned a file | No — **all 8 tabs**, as expected (the control for B2) |
| B2 · B1 + `&tab=<tabId>` (undocumented) | Returned a file | No — all 8 tabs; Drive ignores `&tab=` |
| D · copy, `deleteTab` the rest, export, delete the copy | ✓, copy deleted (D5) | **Yes** |
| E · open in Google | Works | Yes (owner) |

Drive's `files.export` always exports every tab: B2's `&tab=` is ignored, as the plan expected. (The owner
first reported a B file as one tab, then corrected it: both B files hold all 8.) D's copy was deleted with the Drive API, which deletes
permanently, so it never appears in the trash; a Drive search afterwards found no leftover copy.

So the plan's expectation for A, "blocked by CORS, or 401", was **wrong**: `docs.google.com`'s export answers a
page's preflighted request and accepts a `drive.file` OAuth token for a picked Doc. A3 failing shows the
success came from the token, not from the browser's Google cookies.

**Not measured, worth checking when Phase 3 builds it:** bytes, page count and the MediaBox of the export;
the Docs API's page size per tab (logged by the page, not reported); a one-tab Doc and a nested tab; and the
control, a Doc never picked (expected to fail, which would prove the `drive.file` grant is what admits it).

## Decision

> **Superseded 2026-12-13 (owner's decision, after the WO-1.5 live sitting): Print uses route D.** Under
> WO-1.5's Content Security Policy, A1 fails: `docs.google.com`'s export redirects to a sharded
> `doc-…-docstext.googleusercontent.com` host, which `connect-src` refuses. Allowing it would take
> `https://*.googleusercontent.com`, every Google user-content host, for an undocumented route, so the
> policy is not widened. D uses only documented calls, needs no new origin, and returned exactly the chosen
> tab on the same run (8-tab Crucible Doc, a second Google account). It costs about 4.5 s per export, once
> per assignment. Phase 3 Print must keep **Delete leftover copies** (or an equivalent sweep on next start),
> so a page that dies mid-run never leaves a copy in the teacher's Drive. The original decision follows,
> kept as the record.

- ~~**Print exports the chosen tab with route A1**: `fetch` the per-tab export URL, token in the
  `Authorization` header.~~
- **Never A2.** It also works, but it puts the token in a URL, where it can land in logs and history.
- **The risk**: the per-tab export URL and its CORS behaviour are not a documented API; Google could change
  them. If A ever breaks, the fallbacks in order are D (copy, `deleteTab` the rest, Drive export, delete
  the copy; slower, but every call is documented) and E (the teacher downloads the tab). Both returned
  exactly the chosen tab on 2026-12-13. Drive's export alone (B) is not a fallback: it always gives every
  tab. The page stays in `app/spike/tab-export/` to re-test them.
- **No proxy** and no pdf.js for this: route C is not needed.

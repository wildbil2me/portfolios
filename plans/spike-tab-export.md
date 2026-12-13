# Plan: the per-tab download spike

**For:** a fresh Claude Code session in `c:\dev\portfolios`, working with the owner (Bill), who runs the
browser half. Written 2026-12-13 at the end of the session that made the roadmap. Roadmap item: Phase 0,
"🚩 Per-tab export spike" ([ROADMAP.md](ROADMAP.md)).

## Read first

1. [`../CLAUDE.md`](../CLAUDE.md) — what this is, the rules, the layout.
2. [`../docs/DESIGN.md`](../docs/DESIGN.md) § Direction and § Decisions, and Part 1 (Print) § Tabs and versions.
3. [`../docs/spike-folder-access.md`](../docs/spike-folder-access.md) — the previous spike: its setup, its
   results table, and **the trap it fell into** (a read line mistaken for the upload result). This spike
   reuses its page, its sign-in and its saved Google values.
4. [`../app/spike/index.html`](../app/spike/index.html) — the pattern to copy: plain script in an IIFE, Google
   Identity Services token flow, the Picker, a results log safe to paste (no token, no key).

## The question

The teacher writes prompts in Google Docs; some Docs hold several versions of a prompt, **one per tab**
(the owner's sample: an 8-tab Crucible essay Doc, seven prompt tabs plus a graphic organizer, one page each).
Printing needs **the PDF of one chosen tab**, from the page, with only the `drive.file` scope, for a Doc the
teacher picked in the Picker.

**Can the page get one tab's PDF, and by which route?** Printing (Phase 3) is designed around the answer.

## What is already known

- **The public export URL takes a tab id**: `https://docs.google.com/document/d/<docId>/export?format=pdf&tab=<tabId>`
  returned just that tab, one clean page, for a Doc shared "anyone with the link" — fetched by `curl`, not by a
  page, and without sign-in. (This session, 2026-12-13.)
- **Without `&tab=`, the export holds every tab**, one after another (8 tabs → 8 pages for the sample).
- **Tab ids look like `t.0`, `t.mlt5zny3u1ls`.** Tab titles ("Prompt 1" … "Timed Essay Graphic Organizer")
  were found in the Doc's edit page; the supported way is the Docs API, `documents.get` with
  `includeTabsContent=true`, which returns tabs (and nested `childTabs`) with `tabProperties.tabId` and
  `.title`.
- **Under `drive.file`, a teacher-made Doc is unreadable until it is picked** (the folder spike's refused
  reads). So the Doc is chosen in the Picker; that grant is per Google project and persists.
- **`docs.google.com` is not a CORS API.** A page's `fetch` to it will very likely be blocked from reading the
  response, even with a token. That is the first thing to confirm, not assume.

## Routes to try, in order

Run each against **one picked multi-tab Doc** and **one chosen tab**, and log for each: worked or not, the
exact error, bytes, page count, time.

| # | Route | What it tests | Expect |
|---|---|---|---|
| A | `fetch` the export URL above with `Authorization: Bearer <token>` | The direct route | Blocked by CORS, or 401 (docs.google.com may want cookies, not a bearer token) |
| B | Drive API `files.export` (`www.googleapis.com/drive/v3/files/<id>/export?mimeType=application/pdf`) | The supported, CORS-enabled export | Works, but **every tab** in one PDF; 10 MB export cap |
| C | B, then cut the chosen tab's pages out | The fallback if only B works | Needs to know which pages are which tab — see below |
| D | Copy the Doc (`files.copy`, which makes an app-owned file), delete every other tab in the copy with the Docs API, export the copy (B), delete the copy | A tab-exact fallback | **Check first** whether the Docs API has a request that deletes a tab; if it does not, skip D |
| E | The teacher downloads the tab as PDF in Google Docs and drops the file in | The manual fallback | Always works; costs a step per assignment |

Rejected before starting, and why: **a proxy of our own** (a Cloudflare Worker fetching route A server-side)
would get around CORS but puts the teacher's token through a server we run — the "no server of ours"
position in Planbook's architecture and in Phase 8's FERPA document. Name it in the results only if A–D all
fail and E is unacceptable.

**For route C, how to find a tab's pages.** Two candidate methods, cheapest first:

1. **Page counts by tab order**: if each tab always starts on a new page (the sample suggests so), the export
   is the tabs in order. Getting each tab's page count without exporting it is the hard part; test whether
   it can be found at all before relying on this.
2. **Text matching**: the Docs API gives each tab's text; find each tab's first line on the exported pages.
   This needs a PDF text reader (pdf.js), which this spike should **not** add — note it as the cost of
   route C instead.

## Build

- A new page **`app/spike/tab-export/index.html`**, same origin as the folder spike so it **reuses the saved
  client ID, API key and project number** (`localStorage` prefix `pfspike:`). Copy the folder spike's style
  block, sign-in and log; keep the "no token, no key in the log" rule.
- **Scope: `drive.file` only.** The Docs API accepts it for files the app was given.
- **Picker on Docs**: `DocsView(ViewId.DOCUMENTS)`, single select, `setAppId`, `setOAuthToken`,
  `setDeveloperKey`, exactly as the folder spike does.
- After the pick: call `documents.get?includeTabsContent=true`, list every tab with its id and title
  (nested tabs indented), and let the owner choose one.
- **One button per route** (A, B, D), each logging its result. For any route that returns a PDF, offer it as
  a blob link to open and eyeball, and log its byte size and a page count (counting `/Type /Page` objects
  is good enough for a spike; say that it is approximate).
- Log the PDF's **page size** if it can be read cheaply (the MediaBox of the first page): the design is
  **US Letter only** (DESIGN.md § Decisions), and a Doc set to A4 must be refused before printing.
- **Never write to the owner's Doc.** Route D works on a copy and deletes the copy at the end; log the copy's
  id so it can be cleaned up by hand if the page dies mid-run.
- Add a link to the new page from `app/spike/index.html`.
- Run the style book's checker: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`.
  The remote Google script tags carry the same `conformance-ignore ARCH-04` comments the folder spike uses.
- Test locally first: `node tools/serve.mjs`, then http://localhost:5178/spike/tab-export/.

## Owner's one-time setup (Google Cloud, Planbook's project)

- ✅ **Google Docs API enabled** — done by the owner, 2026-12-13. The Drive API and Picker API were already on;
  the OAuth client already lists both origins; the API key is already restricted to both.
- Nothing else. The values are already saved in the browser on each origin where the folder spike ran.
  (The API key's *API restrictions* name the Picker API only; the Docs and Drive calls go with the OAuth
  token, not the key, so the key needs no change. If a Docs call does come back refused for the key, that
  is the place to look.)

## What the owner runs, and reports

1. Open the page, sign in, pick the multi-tab Doc, choose a tab that is **not** the first (so "first page of
   the whole Doc" cannot pass for success).
2. Press A, B, D in turn; open each returned PDF.
3. **Copy results** and paste them into the session, plus one line per returned PDF: is it exactly the
   chosen tab, nothing more, nothing less?
4. Also try one Doc with a single tab, and (if one exists) one with a nested tab.

## Reading the result

| Outcome | Printing is designed as |
|---|---|
| A works | Export the chosen tab directly. Simplest; done. |
| A fails, D works | Copy → trim → export → delete, behind one button; slower, tab-exact. |
| Only B works | Whole-Doc export plus page cutting (route C), with pdf.js text matching as its cost; or E. |
| Nothing but E | The teacher downloads the tab's PDF and drops it in. One extra step per assignment; reliable. |

## When it is done

- Write the results into a new `docs/spike-tab-export.md`: setup, the results table, the decision, and any
  trap met on the way (the folder spike's document is the model).
- Record the decision in `docs/DESIGN.md` (Part 1 § Tabs and versions, and § Risk to check early).
- Tick the roadmap's Phase 0 box **only** once the owner's run is in and the decision is written, and update
  the dashboard (protocol step 3). If the outcome changes Phase 3's items, change them in the same sitting.
- Commit and push **only when the owner asks**, ending the message with the session's co-author line.

# Tab-export spike

> **Result: pending the owner's run.** Plan: [../plans/spike-tab-export.md](../plans/spike-tab-export.md).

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

_To fill in from the owner's run._

## Decision

_To fill in. Then record it in [DESIGN.md](DESIGN.md) Part 1 § Tabs and versions and § Risk to check early, and
tick the roadmap's Phase 0 box._

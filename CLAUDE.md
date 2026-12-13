# portfolios

Prints a personalized cover sheet per student (name + QR code stamped onto a Google Doc prompt), then
splits a scanned class stack back into per-student PDFs and files each into that student's Google Drive
portfolio folder.

**Read [docs/DESIGN.md](docs/DESIGN.md) before changing anything structural**, starting with § Direction.

## Where this is going

**A Planbook sibling now, a Planbook module later** (`github.com/wildbil2me/planbook`). Until the move:

- **Rosters and assignments come from a Planbook year backup file**, dropped in by the teacher. Copy
  Planbook's shapes and ids (`s_…` students, `c_…` classes, `a_…` assignments) so the move is a merge.
- **Never write to Planbook's document.** This app keeps its own record (folder ids, prints, filings),
  keyed by Planbook ids.
- **`drive.file` is the only Drive scope**, as in Planbook. The open question it raises is
  [docs/spike-folder-access.md](docs/spike-folder-access.md).

`c:\dev\hwg-rubricPrint` already prints coded sheets and splits scans; its `docs/decisions.md` is the
field-tested source for the rules DESIGN.md cites as "rubricPrint §n". Read the relevant section before
re-deciding anything it already decided.

## Student data stays out of the repo

A real Planbook backup carries IEP/504, medical and guardian details. **Never commit one**, and never
commit a real scan or a filled roster. Develop against the fictional sample in
`c:\dev\hwg-rubricPrint\data\planbook-sample-backup.json`. `.gitignore` keeps `data/` out except
`data/samples/`; anything real goes in `data/` and nowhere else.

## Layout

| Folder | What | Published? |
|---|---|---|
| `app/` | The site root Cloudflare Pages will publish (no build). `app/spike/` is the Drive folder-access test. | **Yes — only this** |
| `docs/` | Design and spike notes | No |
| `mockups/` | Interface mockup and cover-sheet stamping mockup | No |
| `tools/` | `serve.mjs`: serves `app/` at http://localhost:5178 | No |
| `design/` | The vendored style book (below) | No |

Run locally: `node tools/serve.mjs`, then http://localhost:5178/. Keep the port: OAuth origins and browser
storage are keyed to it.

## Known divergence from the style book, not yet recorded there

`ARCH-04` wants every app to run from `file://` with no dependencies. This one cannot: Google sign-in
refuses `file://`, and reading scanned PDFs and QR codes needs libraries (pdf.js, a QR reader). The plan is
served + installable like Planbook and rubricPrint, libraries vendored as plain script files, no build step.
Per `ARCH-09` that exception belongs in the style book itself, in the same change that first adds a library.

## Design

This app follows the educator suite style book, vendored in `design/`:

- `design/RULES.md` — every rule, as text. Start here.
- `design/tokens.json` — every value. Authoritative; never eyeball a hex.
- `design/style-guide.html` — live specimens and rationale. Open in a browser to *see* a component.

Rules have stable IDs (`ARCH-01`, `COLOR-08`, `FORM-05`). Cite them in commits.
Audit this app from the style book repo: `node tools/conformance.mjs <path-to-this-app>`

Five invariants that look like bugs and are not: no CSS custom properties, no dark
mode, responsive blocks last (coarse → 1024 → 640), no build step or dependencies,
px not rem. See `ARCH-01` through `ARCH-09`.

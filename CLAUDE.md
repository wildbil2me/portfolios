# portfolios

Prints a personalized cover sheet per student (name + QR code stamped onto a Google Doc prompt), then
splits a scanned class stack back into per-student PDFs and files each into that student's Google Drive
portfolio folder.

**Read [docs/DESIGN.md](docs/DESIGN.md) before changing anything structural**, starting with § Direction.

## Where this is going

**One core, two shells, both permanent** ([docs/DESIGN.md](docs/DESIGN.md) § Direction):

- **Standalone** (this repo, portfolios.hwgteach.com): roster from a **CSV**, assignments created in the
  app. **Other teachers will use it** (roadmap Phase 8), so nothing may assume the owner's classes, folders
  or Google account. A Planbook year backup is the second way to import students.
- **Ship dates**: Jan 8 (code ready Jan 3), Feb 3, Mar 3, 2027; reviewed Dec 23, 2026 ([plans/ROADMAP.md](plans/ROADMAP.md)
  § Delivery plan).
- **Planbook module** (`github.com/wildbil2me/planbook`): reads Planbook's live year document, tied to its
  gradebook. Built last, under Planbook's work-order process (roadmap Phase 7).

Rules that keep it one core:

- **The core never imports a shell, a roster source or a store.** It is handed them through the core/shell
  contract ([docs/core-contract.md](docs/core-contract.md)); the record is
  [docs/data-model.md](docs/data-model.md), the code on paper is [docs/qr-spec.md](docs/qr-spec.md). IDs are
  opaque to it.
- **The master copy of the core is here.** Planbook gets a synced copy that is never edited.
- **The standalone never writes Planbook's document**; only the module does, and only its own block.
- **`drive.file` is the only Drive scope** in both forms. Filing needs only a folder id
  ([docs/spike-folder-access.md](docs/spike-folder-access.md)).

The plan, phases and dashboard: [plans/ROADMAP.md](plans/ROADMAP.md).

**Work is done by work order**, through the `/wo <id>` pipeline: an orchestrator checks the gates and writes
a brief, an implementer builds, and a read-only verifier grades the result cold against the Acceptance list.
Briefs, results and verdicts are kept in `.claude/dispatch/`. Nothing is ticked, committed or pushed without
the owner's say-so. How it works and why: [plans/work-orders/README.md](plans/work-orders/README.md).

`c:\dev\hwg-rubricPrint` already prints coded sheets and splits scans; its `docs/decisions.md` is the
field-tested source for the rules DESIGN.md cites as "rubricPrint §n". Read the relevant section before
re-deciding anything it already decided.

## Student data stays out of the repo

A real Planbook backup carries IEP/504, medical and guardian details. **Never commit one**, and never
commit a real scan or a filled roster. Develop against the fictional sample in
`c:\dev\hwg-rubricPrint\data\planbook-sample-backup.json`. `.gitignore` keeps `data/` out except
`data/samples/`; anything real goes in `data/` and nowhere else.

**No student data in any web address** (WO-1.5): **no name, id or token in a path, query string or
fragment.** The host logs addresses, and the site sends Cloudflare its failed-request reports, which
include them. Ids travel in request bodies, headers or the store; the Google token only in the
`Authorization` header. An address may carry only three things, and only in a call to Google's own API, so
they go only to Google: a Google resource id (a Drive file or folder id) in the path, which has no other
form; the SHA-256 of the teacher's own exported prompt, in a Drive search's query string, used to find a
snapshot already kept (WO-3.12, `app/google/snapshots.js`). It is a fingerprint of a blank prompt with no
student on it; never a student's name or the record's student id. The third is the page cursor Google
itself issued (`pageToken`), sent back only to Google to read the next page of a list (WO-5.3,
`app/google/find-filed.js`). `Referrer-Policy: strict-origin` sends other sites only our
origin, never a path, query string or fragment. `tools/tests/addresses.test.mjs` lists every place in `app/` that sends or
navigates to an address, with why it carries none; a new one fails the tests until it is read and listed.

**The Content Security Policy** in `app/_headers` (WO-1.5) refuses inline scripts, inline event handlers
(`onclick=`, `onload=`), `eval` and any connection outside this site and Google. Every script is a file;
`tools/tests/headers.test.mjs` holds the file to the policy, and `tools/serve.mjs` applies it on localhost.
Widen it only by what the console names, one origin at a time, recorded in `_headers`.

## Layout

| Folder | What | Published? |
|---|---|---|
| `app/` | The site root Cloudflare Pages publishes (no build). Four code folders, each with a `README.md` saying what belongs in it ([docs/core-contract.md](docs/core-contract.md) § 5): **`app/core/logic/`** (the pure core: plain objects, no DOM, storage, network or library), **`app/core/pdf/`** (stamping, splitting, decoding, with the libraries handed in), **`app/google/`** (the Google adapter, shared but not core) and **`app/shell/`** (the standalone's screens, store and roster import). `app/vendor/` holds the pinned libraries ([docs/libraries.md](docs/libraries.md)); `app/spike/` holds the Drive folder-access and tab-export tests and the PDF check page `/spike/pdf-check/` (WO-3.2, which later work orders add their rendering checks to), **localhost only**: `app/_redirects` sends `/spike/*` to `/` on the live site (WO-1.17), and `tools/serve.mjs` does not apply it. | **Yes — only this** |
| `plans/` | [`ROADMAP.md`](plans/ROADMAP.md): phases, ships, dashboard, maintenance protocol. Work orders go in `plans/work-orders/` as each phase opens. | No |
| `TESTING.md`, `CHANGELOG.md` | At the root: the hand-run checklist, one `### WO-x.y` per work order; and the changelog, entries under `## [Unreleased]` | No |
| `docs/` | Design and spike notes | No |
| `mockups/` | Interface mockup and cover-sheet stamping mockup | No |
| `tools/` | `serve.mjs`: serves `app/` at http://localhost:5178. `test.mjs`: the test runner. `check-core.mjs`: the seam check. `tests/`: the `*.test.mjs` scripts and their fixtures | No |
| `design/` | The vendored style book (below) | No |

Run locally: `node tools/serve.mjs`, then http://localhost:5178/. Keep the port: OAuth origins and browser
storage are keyed to it.

**Run `node tools/test.mjs` before every push.** It runs the seam check (`tools/check-core.mjs`: nothing
under `app/core/` imports outside it, `core/logic/` touches no DOM, storage or network, and no library is
read as a global), fails on any `package.json`, lockfile, `deno.json` or `node_modules/` (`ARCH-10`), and
runs every `tools/tests/*.test.mjs`. It exits non-zero on any failure. No framework: `node:assert` and
plain functions.

## A served app: the style book's `ARCH-10` fence

`ARCH-04` wants every app to run from `file://` with no dependencies. This one cannot, because Google sign-in
refuses `file://`. It is a **served app** under `ARCH-10`, the fenced exception recorded in the style book
itself (2026-12-13): served over HTTPS as an installable PWA, ES modules allowed, and libraries vendored as
plain files in `app/vendor/`, each pinned, with its licence beside it and its checksum in
[docs/libraries.md](docs/libraries.md). Still no build step, bundler, package manager or framework, and
nothing from a CDN at runtime except Google's own sign-in and Picker scripts. Mark each module or vendored
script tag `<!-- conformance-ignore ARCH-04 served app, ARCH-10 -->`. **Adding or upgrading a library means
updating docs/libraries.md in the same change.**

## Design

This app follows the educator suite style book, vendored in `design/`:

- `design/RULES.md` — every rule, as text. Start here.
- `design/tokens.json` — every value. Authoritative; never eyeball a hex.
- `design/style-guide.html` — live specimens and rationale. Open in a browser to *see* a component.

Rules have stable IDs (`ARCH-01`, `COLOR-08`, `FORM-05`). Cite them in commits.
Audit this app from the style book repo: `node tools/conformance.mjs <path-to-this-app>`

Five invariants that look like bugs and are not: no CSS custom properties, no dark
mode, responsive blocks last (coarse → 1024 → 640), no build step or dependencies,
px not rem. See `ARCH-01` through `ARCH-09`, and `ARCH-10` for this app's served-app fence.

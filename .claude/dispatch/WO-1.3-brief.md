# Brief — WO-1.3

Dispatched 2026-12-13 by the wo-orchestrator. Build this one work order, write its `TESTING.md` section and
an honest report. Never commit.

## 1. The work order, quoted in full

From `plans/work-orders/phase-1-shell-store-roster.md`:

> ## WO-1.3 — The frame
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · **Depends on** WO-1.2
> **Closes roadmap** Phase 1 → "The frame: header, class tabs (All classes + each class), `.screen-nav` switcher…"
>
> **Why it exists.** Navigation is Planbook's pattern in both forms (DESIGN.md § Shared across both forms):
> class tabs in the header, `.screen-nav` on the panel. Lifting it keeps the standalone recognisable to a
> Planbook teacher and makes the module's shell (Phase 7) a swap rather than a redesign.
>
> **Reference:** [`../../mockups/interface.html`](../../mockups/interface.html) (the header, `hdr-class-tabs`,
> `cls-tab`, `.screen-nav`, and the four screens: Print, File a scan, Assignments, Roster); Planbook's
> `src/shell.js`, `shell.css`, `screen-nav.js`, `modal.js`, `live-region.js`, `save-indicator.js`, `prefs.js`;
> `design/RULES.md`.
>
> **Deliverables**
> - `app/index.html` replaced by the shell: the header with its class tabs (**All classes** plus one tab per
>   class, none until a roster exists), and the `.screen-nav` switcher with the four screens as empty panels.
> - The modal system, the `announce()` live region and the save-indicator chip, lifted from Planbook. The
>   chip is driven by a stub until WO-1.6.
> - `localStorage` prefixed `portfolios_`, holding whitelisted UI preferences only: the selected class tab
>   and screen.
> - The responsive blocks last, in the style book's order (`ARCH-03`), every control in the
>   `(pointer: coarse)` block at 44px.
>
> **Out of scope** — data, real screen content, sign-in.
>
> **Acceptance**
> - [ ] The style-book conformance check passes with 0 violations.
> - [ ] Every screen is reachable from `.screen-nav` by keyboard, and the selected screen and class tab
>       survive a reload.
> - [ ] A modal traps focus, closes on Escape and on backdrop click, and returns focus to its opener.
> - [ ] No `portfolios_` key holds anything but a UI preference.
> - [ ] 👤 On the iPad, no control is under 44px.
>
> **Traps** — No CSS custom properties, no dark mode, `px` not `rem` (`ARCH-01`, `ARCH-02`, `ARCH-07`). They
> look like oversights and are the suite's rules.
>

The phase file also says, for every Phase 1 work order: read ROADMAP Phase 1, `docs/core-contract.md`,
`docs/data-model.md` (§ The standalone's year document) and `docs/qr-spec.md` § 1 first. And: **"Lift,
don't redesign.** Planbook (Apache 2.0, same owner) already built the frame [...] Its `src/` is the reference
for WO-1.3 [...] Read its work order before lifting its file: the traps are in the work orders, not the code."

## 2. Read first

- `c:\dev\portfolios\CLAUDE.md` (§ Layout, § A served app: the ARCH-10 fence, § Design).
- `c:\dev\portfolios\design\RULES.md` (every rule), `design\tokens.json` (every value; never eyeball a hex),
  and `design\style-guide.html` for the live specimens (header, tabs, `.screen-nav`, modal, chip, live region).
- `c:\dev\portfolios\docs\DESIGN.md` § Direction and § Shared across both forms.
- `c:\dev\portfolios\docs\core-contract.md` § 5 (what belongs in `app/shell/` vs the core), and
  `app\shell\README.md`.
- `c:\dev\portfolios\plans\ROADMAP.md` Phase 1 (the box: "The frame: header, class tabs (All classes + each
  class), `.screen-nav` switcher, lifted from Planbook and the mockup. `localStorage` for whitelisted UI
  prefs only.").
- `c:\dev\portfolios\mockups\interface.html` — the header, `hdr-class-tabs`, `cls-tab`, `.screen-nav` and
  the four screens (Print, File a scan, Assignments, Roster). Lift the frame, not the screens' content.
- Planbook, the file source to lift from (no local checkout on this machine; read on GitHub):
  `https://github.com/wildbil2me/planbook` — `src/shell.js`, `src/shell.css`, `src/screen-nav.js`,
  `src/modal.js`, `src/live-region.js`, `src/save-indicator.js`, `src/prefs.js`, and the Planbook work
  order(s) that built them under `plans/work-orders/` (the traps are in the work orders). Apache 2.0, same
  owner: lifting is the default. If a file is not at that path, find it in the repo rather than inventing it,
  and say in your report what you lifted from where.

## 3. Starting state

- Last commit: `bb7b547 Work-order README: date the in-flight statuses, as the orchestrator does`. Tree
  clean apart from `.claude/dispatch/`.
- `app/index.html` is a 91-line placeholder (header only). It is the file this work order replaces.
- WO-1.2 left `app/core/logic/`, `app/core/pdf/`, `app/google/README.md`, `app/shell/README.md`,
  `tools/check-core.mjs`, `tools/test.mjs` and `tools/tests/`. The frame's JS and CSS belong in `app/shell/`
  (it is the standalone's shell), never in `app/core/`. `node tools/test.mjs` currently passes.
- `app/_redirects` sends the four folder READMEs to `/`. Keep it working; add nothing to it unless needed.
- No service worker, manifest or `_headers` yet (WO-1.4). No store (WO-1.6): drive the save chip with a stub.
- Conformance is run from the style-book repo:
  `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`. At WO-1.2 it gave
  0 violations and 3 warnings (TOUCH-04 at `app/index.html:53`, which your rewrite replaces; one in
  `app/spike/tab-export/index.html`; SHAPE-01 in `mockups/interface.html`). Do not leave new warnings in
  files you write.
- Module script tags carry `<!-- conformance-ignore ARCH-04 served app, ARCH-10 -->` (CLAUDE.md).
- `TESTING.md` has `## Phase 1 — Shell, store, roster import` with `### WO-1.1` and `### WO-1.2`; add yours
  after them. Do not add a `CHANGELOG.md` entry (the orchestrator drafts it on the owner's say-so).
- Design notes, not instructions to grow scope: with no roster, the class tabs show **All classes** only;
  a test harness for the class-tab behaviour must not put a class or student list in the shipped app (no
  default roster; WO-1.9 owns that). If you need a fake class to prove the tab persists across reload, do
  it in a way that ships nothing (e.g. a Node test of the prefs/tab logic, or a fixture injected only in a
  test), and say how in your report. The `portfolios_` whitelist should be enforced in code (unknown keys
  refused), so the "only UI preferences" line can be proven, not asserted.

## 4. Standing constraints (verbatim)

- Buildless: no `package.json`, no dependency, no bundler, no framework. Libraries only as `ARCH-10`
  allows, recorded in `docs/libraries.md` in the same change.
- The core never imports a shell, a roster source, a store or a library path (`docs/core-contract.md`).
  `node tools/test.mjs` passes before you report.
- Every visible element from the style book in `design/`, and the conformance check passes with 0 violations.
- No student data in the repo, `localStorage` or any web address. Fictional fixtures in `data/samples/` only.
- Never read, create or check for a `.env` file.
- Honor **Out of scope** literally.
- No `git commit` or `git push`.

## 5. Where to report

- Your report: `c:\dev\portfolios\.claude\dispatch\WO-1.3-result.md` — what you built, what you lifted from
  which Planbook file, every Acceptance line with the command you ran (or the browser steps) and its output
  as evidence, anything you could not do, and anything you changed outside the Deliverables.
- `TESTING.md`: add `### WO-1.3 — The frame` under `## Phase 1 — Shell, store, roster import`, including
  the 👤 iPad 44px check as a hand-run step.
- You may tick an Acceptance line in the phase file only if you genuinely checked it. Never tick the 👤 line.
  Do not change the work order's Status field.

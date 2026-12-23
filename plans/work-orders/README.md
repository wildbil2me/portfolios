# Work orders

[`../ROADMAP.md`](../ROADMAP.md) says **what** Portfolios will be and **why**. These work orders say **how
the work is cut and in what order**. The roadmap is the source of truth for intent: a work order that
contradicts it is wrong.

A **work order** is one self-contained brief: enough context to start cold, a bounded set of deliverables,
and acceptance lines that are testable rather than felt. It is sized to be picked up, finished and verified
without holding the rest of the project in your head.

The format and the pipeline are Planbook's (`github.com/wildbil2me/planbook`, `plans/work-orders/`),
streamlined, because Phase 7 is worked under Planbook's process. What was kept and what was cut is in
§ The pipeline.

Each phase's work orders are written **when the phase opens**, not before: a work order written two phases
early describes a codebase that does not exist yet. *(Exception, the owner's call, 2026-12-15: Phases 3–5
were written with Phase 2, so the Dec 23 review could size Ship 1 on work orders. Each says so at its top,
and is read against the tree as it is when it runs; Phase 4's provisional ones are revised after its field
test.)*

---

## The pipeline

**`/wo <id>`** (or `/wo next`) runs one work order through three agents, each with a different job and
deliberately different powers:

| Agent | Does | Can write? |
|---|---|---|
| [`wo-orchestrator`](../../.claude/agents/wo-orchestrator.md) | Checks the gates, writes the brief, dispatches the other two, waits for each, reports, and applies the maintenance **on the owner's say-so** | yes |
| [`wo-implementer`](../../.claude/agents/wo-implementer.md) | Builds the one work order it was handed, writes its `TESTING.md` section and an honest report | yes, never commits |
| [`wo-verifier`](../../.claude/agents/wo-verifier.md) | Reads the work order and the tree **cold**, marks every Acceptance line ✅ / ❌ / 🙋, names what's next | **no** |

**The verifier cannot write, on purpose.** A verifier that can repair what it finds is a second implementer
nobody checks, and in a phase file the acceptance line *is* the checkbox, so a judge who could write could
reword the test it just failed. **It never sees the implementer's reasoning**: it is handed only the work
order id, and the implementer's report reaches it as claims to check, never evidence. **The orchestrator does
not grade**, because it wrote the brief.

Every run leaves a trail in **`.claude/dispatch/`**, tracked in git: `<id>-brief.md` (what was asked),
`<id>-result.md` (the implementer's report) and `<id>-verdict.md` (the verifier's). A work order questioned
months later has all three.

**A tick has to be true.** The implementer may tick lines it genuinely checked. **If Playwright can test it, an agent
tests it** (the owner, 2026-12-23): screens, click paths, sizes with touch emulated, files dropped in, all
run on localhost and ticked with what was run. **No agent ever ticks a 👤 line**, and 👤 means only what
Playwright cannot reach: real hardware (an iPad's Safari, a printer, the copier, paper) or the owner's real
Google account and Drive. Those close when the owner reports running them. The roadmap
box, the dashboard, `CHANGELOG.md` and the commit happen only when the owner says go.

**Streamlined from Planbook, on purpose:**

| Planbook | Here | Why |
|---|---|---|
| Claude **or Codex**, with `ROUTING.md` choosing | Claude only | One implementer; nothing to route |
| `tools/wo-gate.mjs` writes claims, handoffs and ticks | The orchestrator edits the **Status** field itself, and checks gates by reading | Twelve work orders a phase, not a hundred; a tool to police the tool is not yet worth its upkeep |
| The verifier in a **second session**, every time | A fresh verifier subagent in the **same run**, with a fresh context | Planbook split them because runs kept dying at that handoff. Here a dead run **resumes**: `/wo <id>` sees a result with no verdict and goes straight to the verifier |
| `🤖 CLAIMED` · `🔨 IN PROGRESS` · `🔍 AWAITING VERDICT` | `🔨 IN PROGRESS` (dispatched or part-built) · `🔍 AWAITING VERDICT` | One status for "in flight", because there is one implementer and one tree |
| `wo-sweep.mjs` and its cross-file checks | The verifier's standing sweep, by grep, plus `node tools/test.mjs` and the conformance check | Added as scripts only when a grep keeps catching the same thing |

**If the pipeline itself changes**, change the three agent files, `/wo` (`.claude/commands/wo.md`) and this
section in the same sitting. Planbook's lesson: one of six files left behind went on telling people the
wrong thing for weeks, because nothing read it.

## How to use one

1. **`/wo <id>`**, or `/wo next` (the next unblocked row of [`run-order.md`](run-order.md) while Ship 1 is
   built). The orchestrator refuses if a dependency isn't ✅ or the tree isn't clean.
2. **Read the verdict it relays.** `PASS`, `PASS WITH MANUAL CHECKS` (run the 👤 checklist) or `FAIL` (a
   correction brief goes to the same work order when you say so).
3. **Say go**, and the orchestrator applies the maintenance ([`../ROADMAP.md`](../ROADMAP.md) § Maintenance
   protocol): ticks the lines the verifier proved, the work order's status, the roadmap box it names, the
   dashboard, and the `CHANGELOG.md` entry. Then **commit and push when you ask**. `main` deploys on every
   push, so it stays shippable.
4. **Run the 👤 lines** on the named device and say so; they are ticked then.

Working by hand, without `/wo`, follows the same order: read **Why it exists**, check **Depends on**, build,
verify against every Acceptance line, then the maintenance.

**Do not tick a work order that is written but unverified.** Same rule as the roadmap, same reason.

## The header

```
## WO-1.4 — Title

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-1.3
**Closes roadmap** Phase 1 → "quoted fragment of the box"
```

| Field | Meaning |
|---|---|
| **Ship** | `1`, `2`, `3` or `4`, the ship whose delivery depends on it ([`../ROADMAP.md`](../ROADMAP.md) § Delivery plan). `—` means in no ship. |
| **Status** | One of the vocabulary below. `✅ DONE`, `🚫 STRUCK` and `⏳ DEFERRED` carry `— <date>`; `🔨 IN PROGRESS` carries `— dispatched <date>` or `— <what is owed>`; `🔍 AWAITING VERDICT` carries `— <date>`; `🔒 GATED` carries `— <what it waits for>`. |
| **Size** | `S` ≈ a sitting · `M` ≈ a day · `L` ≈ several days, and a candidate for splitting if it sprawls. |
| 🚩 | A **first-filing blocker**: it must work before a real class's work is filed into real folders. |
| **Depends on** | Work order ids, or `nothing`. |
| **Closes roadmap** | The roadmap box or boxes it ticks, quoted, not paraphrased. **One box, one work order.** `(no box)` when it closes none. |

**Status vocabulary:** `⬜ NOT STARTED` · `🔨 IN PROGRESS — dispatched <date>` or `— <what is owed>` ·
`🔍 AWAITING VERDICT — <date>` · `✅ DONE — <date>` · `🚧 BLOCKED` ·
`🔒 GATED — <what it waits for>` · `🚫 STRUCK — <date>` · `⏳ DEFERRED — <date>`. `🚫` is *whether*
(the owner decided it should not be built). `⏳` is *when* (not now; it comes back the first time
somebody wants it). Neither counts toward a dashboard.

## The body

- **Why it exists.** The reasoning, with its sources (DESIGN.md, a rubricPrint §, a Planbook work order).
- **Reference.** What to read or lift. Planbook is Apache 2.0 under the same owner, so **lifting its code
  is the default** wherever it already solved the problem.
- **Deliverables.** What exists when it is done.
- **Out of scope.** What it must not grow into.
- **Acceptance.** `- [ ]` lines, each one checkable. A line closed by a person rather than a script or a Playwright run
  is marked 👤 and recorded in `TESTING.md` with the device and browser.
- **Traps.** What looks like an improvement and is not, or what bit Planbook or rubricPrint.

## Files

| File | Holds |
|---|---|
| [`phase-1-shell-store-roster.md`](phase-1-shell-store-roster.md) | Phase 1: shell, store, roster import |
| [`phase-2-signin-folders.md`](phase-2-signin-folders.md) | Phase 2: Google sign-in and portfolio folders |
| [`phase-3-print.md`](phase-3-print.md) | Phase 3: print cover sheets |
| [`phase-4-split-review.md`](phase-4-split-review.md) | Phase 4: split and review a scan |
| [`phase-5-file-to-drive.md`](phase-5-file-to-drive.md) | Phase 5: file to Drive |
| [`run-order.md`](run-order.md) | The Ship 1 run order across Phases 2–5: the list `/wo next` follows until Ship 1's gate passes |
| [`gates.md`](gates.md) | The ship gates: one work order per ship, run against [`../ROADMAP.md`](../ROADMAP.md) § What "Ship 1" means |

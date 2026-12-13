---
description: Run a Portfolios work order through the pipeline — implement, then verify cold
argument-hint: <WO-ID | next | verify WO-ID>
---

Use the Agent tool to spawn the `wo-orchestrator` subagent for: $ARGUMENTS

If no argument was given, treat it as `next`.

**Run it in the background** (`run_in_background: true`), and tell the user in one line which work order was
dispatched and that the brief, the implementer's result and the verdict will appear in `.claude/dispatch/`.
Stay responsive while it works: a dispatch spends most of its time inside nested subagents, and in the
foreground it reads as a hang.

When it returns, **relay its report as it stands**: the verdict line, the Acceptance list with the
verifier's marks in full, the 👤 checklist, what landed, the maintenance proposal and what's next. Never
fill in a verdict from the implementer's own claims. If the run died before the verifier returned, say so:
`/wo <same id>` resumes at the verifier.

The maintenance proposal is applied only when the owner says go, and nothing is committed or pushed until
the owner asks.

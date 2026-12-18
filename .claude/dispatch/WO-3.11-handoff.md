# Handoff: WO-3.11 Choose the students (2026-12-18)

Written so work can carry on from another machine.

## Where things stand

- **WO-3.11** has been built and verified. The verdict is **PASS WITH MANUAL CHECKS** ([WO-3.11-verdict.md](WO-3.11-verdict.md)).
  Acceptance lines 1, 2 and 4 are ✅ verified. Line 3 is 🙋 because it needs a person.
- The build is committed in the same commit as this note, with `node tools/test.mjs` passing (all passed).
- The work order's Status line reads `🔍 AWAITING VERDICT — 2026-12-18`. **Nothing has been ticked yet.**
  The maintenance proposal below has **not** been applied.

## Owed by hand: TESTING.md § WO-3.11

**A4 closes line 3.** On a laptop in Chrome, signed in to Google, use a class where two or more students
have no folder. On the Print screen, tap **Set up their folders…**, pick their folders in the Picker and
**save**. The callout should close, and those students should stay ticked.

The rest of the desk run (A1–A3, A5) and the iPad run (B) are not on the Acceptance list. B is the only
test on a real touch screen. Reload once first so the page loads service worker v40.

## Decisions waiting on the owner

1. **Apply the maintenance proposal?** (section 5 of the orchestrator's report, summarised here)
   - WO-3.11: tick Acceptance lines 1, 2 and 4, and leave line 3 until A4. Set the status to
     `🔨 IN PROGRESS — owed: line 3's whole-class "Set up their folders…" with a real Picker save (TESTING.md § WO-3.11, At the desk step 4)`.
     It becomes `✅ DONE` once A4 is reported.
   - ROADMAP Phase 3: tick "Choose students (leave someone out; one extra copy)", as was done for WO-3.9,
     or wait for A4. Dashboard: Phase 3 goes to 9/10 (90%), Overall to 49/94 (52%).
   - TESTING.md § WO-3.11: untick line 3. The implementer ticked all four.
   - CHANGELOG `[Unreleased]`: add "### Choose the students — 2026-12-18". The text is in the
     orchestrator's report and is easy to rebuild from [WO-3.11-result.md](WO-3.11-result.md).
2. **Close WO-3.11 now or after A4?** Next is **WO-3.12 Print, confirm, record** (M, 🚩). It is blocked
   until WO-3.11 is `✅ DONE`; its other dependencies are done.

## Notes from the run (no action yet)

- **Two no-folder callouts** now appear on the Print screen: WO-2.7's at the top, and this step's
  question. After **Print anyway**, the top one still names the student. That is intended, but it may
  look cluttered.
- **An older bug:** when an export finishes, the screen repaints without re-applying the read-only state.
  In a read-only window, the **Set up…** button can then look enabled, though `shell.js` still refuses the
  click. This would be a small fix for a later work order.
- **Choices the implementer made where the work order left room:** +1 is on or off, so a student gets at
  most two copies. "Sheets" was read as cover sheets. The student list shows before a Doc is chosen.
  **Set up…** reuses the Roster screen's folder dialogs. `chosenStudents()` reports `folder_question` until
  the question is answered, which is how WO-3.12 will hold printing back.

## Starting on the other machine

`git pull`, then `node tools/test.mjs`, then `node tools/serve.mjs` → http://localhost:5178 (keep this
port). Start the next `/wo` from a fresh chat.

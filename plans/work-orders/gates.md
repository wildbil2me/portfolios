# Ship gates

One work order per ship. A gate builds nothing: it checks, against the roadmap's own bar, that a ship
is what it says it is, and it is the last thing before telling the owner "ship it". Its **Depends on**
fills in as each phase's work orders are written.

A gate is verified like any work order (`/wo WO-G1`), and **never accepts a 🙋 line as passed**: its
manual checks are the point of it.

---

## WO-G1 — Ship 1 gate: first class filed

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-1.1 … WO-1.12, WO-1.14, WO-1.15, WO-1.16, WO-1.17, WO-1.18, and every
Phase 2–5 work order once written
**Target** Jan 8, 2027 *(moved from Jan 3 at the Dec 23, 2026 review: the class next meets on Jan 4)*
**Closes roadmap** (no box — it checks the bar in ROADMAP § What "Ship 1" means; Phase 5's "🚩 **Ship 1
run**" box is closed by its own work order)

**Why it exists.** Ship 1 is judged on criteria, not on how finished it feels (ROADMAP § What "Ship 1"
means). The folders are shared with students, so a mis-filed section shows one student another's graded
work (ROADMAP § The risk). The gate is where each criterion is checked on evidence, once, on the real run.

**Acceptance** — one line per criterion, each closed on the real Ship 1 run (one real class, one homework
assignment):

- [ ] 👤 **Wrong-folder filing is not possible without a human confirming it.** Nothing filed from an
      unconfirmed section or an unconfirmed folder match: tried deliberately, and refused.
- [ ] 👤 **Every page accounted for**: ready + unresolved = scanned on the run, checked by hand against
      the stack.
- [ ] 👤 **The record recoverable**: backup → clear site data → restore, done before the first real filing.
- [ ] 👤 **Codes decode on real paper**: Phase 4's field test passed on the school copier at 300 dpi, and
      preflight passed on the printed run.
- [ ] 👤 **Failure is loud**: a refused upload, an unreadable code and an unknown student each name the
      student or page range (forced on fixtures if the real run has none).
- [ ] **Student data contained**: no accommodation, medical, guardian or grade data in the store or the
      repo (a test searches both), and none in any web address (WO-1.5).
- [ ] **The seam holds**: `node tools/test.mjs` passes, the core-import check included.
- [ ] 👤 **The filed PDFs opened and checked in three students' folders**, the cover sheet first and
      every page present.

# Ship 1 run order

**Set 2026-12-15, the owner's call.** Phases 2–5 were written together, and their work orders cross phase
lines (WO-3.12 waits for WO-4.1; WO-5.2 waits for WO-4.7). So until Ship 1 passes its gate, **this list is
the running order `/wo next` follows**, not each phase file's own table. A phase file's table still gives that
phase's dependencies; this list puts all forty-seven in one line (WO-4.15 and WO-5.11 added 2026-12-23,
WO-4.16 and WO-5.12 on 2026-12-24).

**`/wo next` takes the first row here that is `⬜ NOT STARTED` and whose dependencies are all `✅ DONE`.** If
a row is blocked (say, WO-4.2 waiting for the field test), `next` moves on to the next row that isn't blocked,
and says which row it skipped and why. One work order runs at a time: they share a working tree, and every one
edits `TESTING.md`, `CHANGELOG.md` and the cache version in `app/sw.js`.

## How the order was set

1. **The field test first.** WO-4.1 is the only step that needs hours at the copier, and it is the last
   chance to move the code's size or position. Its chain (WO-3.1 → 3.5) is all core: no Google, no screen,
   and S/M sized. So it leads, and the sitting is booked while the rest goes on.
2. **Owner prep early.** WO-2.3 needs the Picker key made in the Cloud console (🙋, by the owner, never in
   chat), so sign-in and the Picker come right after the field-test kit is ready.
3. **Unblocked core next.** WO-4.3, WO-4.5 and WO-5.1 depend on nothing unfinished, and the review screen and
   filing both stand on them.
4. **Deferral candidates last in their block** (marked ✂), so trimming them at the Dec 23 review blocks
   nothing that follows.
5. **WO-4.2 and WO-4.10 waited for the field test's numbers**, and were revised from them on 2026-12-16.

## The order

| # | Work order | Size | 🚩 | Depends on | Note |
|---|---|---|---|---|---|
| | **A. The field-test kit** | | | | |
| 1 | WO-3.1 The payload and the QR writer | S | 🚩 | WO-1.18 | |
| 2 | WO-3.2 The libraries handed in, and a browser check page | S | | WO-3.1 | |
| 3 | WO-3.3 Stamp page 1 | M | 🚩 | WO-3.2 | |
| 4 | WO-3.4 Read a code, and preflight | M | 🚩 | WO-3.3 | |
| 5 | WO-3.5 One PDF per class, padded for duplex | S | | WO-3.4 | Book the copier sitting now |
| 6 | WO-4.1 Field test on real paper | M | 🚩 | WO-3.5 | 🙋 the owner's sitting, held 2026-12-16 |
| | **B. Sign-in and folders** | | | | |
| 7 | WO-2.1 Google sign-in | M | | WO-1.18 | |
| 8 | WO-2.2 Sign-out and an expired token | S | | WO-2.1 | |
| 9 | WO-2.3 The Picker: a range of folders | M | 🚩 | WO-2.1 | 🙋 make the Picker key first |
| 10 | WO-2.4 The app proposes, the teacher confirms | L | 🚩 | WO-2.3 | |
| | **C. Core that blocks review and filing** | | | | |
| 11 | WO-4.3 The boundary rule | S | 🚩 | WO-3.1 | |
| 12 | WO-4.5 Quarantine, don't refuse | M | 🚩 | WO-4.3 | |
| 13 | WO-5.1 A save the core can wait for | S | 🚩 | WO-1.18 | |
| 14 | WO-2.7 Who has no folder yet | S | 🚩 | WO-1.18 | |
| 15 | WO-2.5 One student's folder | S | | WO-2.3 | ✂ |
| 16 | WO-2.6 Change a student's folder later | S | | WO-2.4, WO-2.5 | ✂ |
| | **D. The Print screen** | | | | |
| 17 | WO-3.6 Choose the prompt Doc | S | 🚩 | WO-2.3 | |
| 18 | WO-3.7 The Doc's tabs | S | | WO-3.6 | |
| 19 | WO-3.8 The assignment | S | | WO-3.6 | |
| 20 | WO-3.9 Export the chosen tab, kept as the snapshot | M | | WO-3.7 | Corrects the route A text |
| 21 | WO-3.10 Warn when the stamp areas hold something | S | | WO-3.4, WO-3.9 | |
| 22 | WO-3.11 Choose the students | S | | WO-3.5, WO-2.7 | |
| 23 | WO-3.12 Print, confirm, record | M | 🚩 | WO-3.8, 3.10, 3.11, WO-4.1 | |
| | **E. Split and review** | | | | |
| 24 | WO-4.2 Read every page: crop, then deep pass | M | | WO-4.1 | Revised from the field test, 2026-12-16 |
| 25 | WO-4.12 A cover seen but not read | S | | WO-4.2 | Split out of WO-4.2, 2026-12-21 |
| 26 | WO-4.4 Every page kept, blanks labelled | S | 🚩 | WO-4.2, WO-4.3 | |
| 27 | WO-4.7 The review screen | M | | WO-4.2, WO-4.5 | |
| 28 | WO-4.6 The arithmetic on screen | S | 🚩 | WO-4.5, WO-4.7 | |
| 29 | WO-4.8 Assign, split, confirm a cover | M | | WO-4.7, WO-4.12 | Split 2026-12-22: the half Ship 1 needs |
| 30 | WO-4.11 Already filed, shown as `(2)` | S | | WO-4.7 | |
| 31 | WO-4.14 Keep both copies | S | | WO-4.11 | Opened 2026-12-22 from WO-4.11's verdict; not ✂: the only way round it is a rescan |
| 32 | WO-4.10 Memory, measured and said | S | | WO-4.2, WO-4.7 | ✂ ⏳ Deferred to Ship 2 by the owner, 2026-12-22 |
| 33 | WO-4.9 Mixed classes and assignments in one scan | S | | WO-4.7 | ✂ |
| 33a | WO-4.15 Choose the assignment when a scan holds more than one | S | | WO-4.8, WO-4.9 | ✂ Opened 2026-12-23 from WO-4.9's verdict; Ship 1 by the owner. Runs while WO-5.2 waits on WO-2.2; first to cut if Phase 5 slips |
| 34 | WO-4.13 Move pages, merge, undo | M | | WO-4.8 | ✂ ⏳ Deferred to Ship 2 by the owner, 2026-12-22 |
| | **F. File to Drive** | | | | |
| 35 | WO-5.2 Upload one PDF per confirmed section | M | 🚩 | WO-4.7, WO-2.1 | Test folders only until row 37. Was WO-2.2 until 2026-12-23: WO-2.2 stays open for its real revoke only. ✅ DONE 2026-12-23, the owner's Drive run |
| 36 | WO-5.3 Tag every upload | S | | WO-5.2 | ✅ DONE 2026-12-23, the owner's Drive read-back |
| 37 | WO-5.4 Record each filing, and the run | M | 🚩 | WO-5.1, WO-5.3 | ✅ DONE 2026-12-23 |
| 38 | WO-5.5 `(2)` and `(3)`, never an overwrite | S | 🚩 | WO-5.4, WO-4.11 | ✅ DONE 2026-12-23 |
| 39 | WO-5.6 A refused upload fails loudly | M | 🚩 | WO-5.4, WO-2.5 | Without WO-2.5, its fix button points to WO-2.4. ✅ DONE 2026-12-23; its line 4 (access removed mid-run) deferred by the owner |
| 40 | WO-5.7 Rebuild and check the record from Drive | M | | WO-5.4 | ✅ DONE 2026-12-23, the owner's desk run on real Drive |
| 40a | WO-5.11 Filing switched on for the live site | S | 🚩 | WO-5.6, WO-5.7 | Opened 2026-12-23 at the review. 🙋 one test filing on the live site. Not ✂: WO-5.10 cannot run without it. ✅ DONE 2026-12-23, the owner's filing on the live site |
| 41 | WO-5.8 Progress, and a dropped run resumed | M | | WO-5.7 | ✂ its progress half only; the lock on filed sections stays. Moved ahead of WO-5.9 on 2026-12-23. ✅ DONE 2026-12-24, the owner's desk run on real Drive |
| 42 | WO-5.9 The run report | S | | WO-5.4 | ✂ ✅ DONE 2026-12-24 |
| 42a | WO-4.16 Confirm all ready leaves the ⚠ Long sections to you | S | 🚩 | WO-4.8, WO-5.8 | Opened 2026-12-24 from WO-5.10's verdict. Before the real run's review (row 43, sitting C). Not ✂. ✅ DONE 2026-12-24 |
| 42b | WO-5.12 File all refused sections again leaves the ⚠ Long ones to you | S | 🚩 | WO-5.6, WO-4.16 | Opened 2026-12-24 from WO-4.16's verdict. Before the real filing (row 43, sitting C). Not ✂. ✅ DONE 2026-12-24 |
| 43 | WO-5.10 The Ship 1 run | M | 🚩 | every row above that wasn't trimmed, except WO-2.2 | 🙋 one real class |

## At the Dec 23 review

- **Aim to have block A done and the copier sitting held**, with B under way. If WO-4.1 hasn't run by then,
  every row from 23 on is at risk: say so at the review, not after.
- **Trim from the ✂ rows.** Trimming WO-2.5 means WO-5.6's "pick this folder" opens the range Picker
  (WO-2.4) instead; the work order is amended when trimmed.
- **Re-cut this list then**, from what is done, and date the change here.
- *2026-12-22, a day early, the owner:* WO-4.10 and WO-4.13 deferred to Ship 2 (`⏳ DEFERRED`), so `next`
  skips them. WO-4.6's line 2 now closes with WO-4.8 alone, as WO-4.13 said it would if trimmed.
- *2026-12-23, the owner:* WO-4.15 opened from WO-4.9's verdict and placed in Ship 1 as row 33a, ✂.
- *2026-12-23, the owner:* WO-2.2 left open (line 4, the real revoke, still owed) and WO-5.2's dependency changed from WO-2.2 to WO-2.1, so Phase 5 can start. Line 4 runs with WO-5.6's 🙋 line, or sooner on the Print screen, whose tab read and export already end the session on a 401.
- *2026-12-23, the review, the owner:* **Ship 1 moves to Jan 8, 2027; the code (rows 39–42) is still due Jan 3.**
  The class next meets on Jan 4, so WO-5.10 cannot run before then. The order stands, and WO-5.8 is the first to
  cut if the code runs late. The dates:
  - **By Jan 3:** rows 39–42 done; every student in the class has a confirmed folder; backup → clear site data →
    restore proven on the live site (WO-G1's third line, due before the first real filing).
  - **Before class on Jan 4:** the covers printed, with WO-4.8's taped-over cover at the same copier visit.
  - **Jan 4:** the homework handed out. **By Jan 8:** collected, graded, scanned, reviewed, filed and checked in
    three students' folders (WO-5.10), then WO-G1.
- *2026-12-23, the owner:* WO-5.11 opened as row 40a, due with the code by Jan 3. Filing is allowed on localhost
  only (`filingAllowed()` in `app/shell/file-send.js`), WO-5.10 runs on the live site, and no work order
  switched it on.
- *2026-12-23, the owner, after WO-5.7:* **WO-5.8 and WO-5.9 change places, and WO-5.8 is no longer the first to
  cut**, which replaces what the review said above. WO-5.7's check does not stop a scan chosen again from filing its
  filed sections a second time; WO-5.8's lock does. If the code runs late, cut WO-5.8's progress half, then WO-5.9.
- *2026-12-24, the owner:* **WO-5.10 may go ahead without WO-2.2**, which stays open for line 4, the real revoke,
  and no longer holds up the Ship 1 run.
- *2026-12-24, the owner, after WO-5.10's verdict:* **WO-4.16 opened as row 42a.** The rehearsal showed Confirm all
  ready taking a ⚠ Long section that held a second student's pages. It lands before the real scan is reviewed
  (by Jan 8). WO-5.10 is `🔨 IN PROGRESS`: its preparation passed, and the run itself is owed.
- *2026-12-24, the owner, after WO-4.16's verdict:* **WO-5.12 opened as row 42b.** File all N refused sections again does
  not look at the ⚠ Long mark, so it is a second way to send a long section without a fresh look. It lands before
  sitting C (by Jan 8). Until then, use **File again** on each refused row, not the all-at-once button.

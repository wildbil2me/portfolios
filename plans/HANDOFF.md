# Handoff — 2026-12-16

A note for picking this up on another machine. Delete or rewrite it once it has been read; the
work orders and [ROADMAP.md](ROADMAP.md) stay the record.

## Where things stand

- **WO-2.2** (sign-out and an expired token): committed, `🔨 IN PROGRESS`. Lines 1, 2, 3, 5 and 6 are
  ticked. **Line 4 is owed:** a real revoke mid-session (sign in, remove the app's access in the Google
  account's security settings, then try a Drive action: it should ask to sign in again). That needs a
  Drive call, which arrives with WO-2.3. When it passes: tick line 4 here and in `TESTING.md` § WO-2.2,
  set `✅ DONE`, tick the roadmap box "Sign-out and expired token handled as a foreground act…" (Phase 2),
  recount the dashboard, and add the changelog entry drafted in
  `.claude/dispatch/WO-2.2-result-2.md`.
- **WO-2.3** (the Picker) is next in the run order. Its dependency, WO-2.1, is done, and the Picker key is
  in `app/shell/google-config.js` (commit "Picker API key for WO-2.3"). Start it from a fresh chat with
  `/wo WO-2.3`.
- **WO-4.1** is waiting on the copier sitting, which has to happen by **Fri 2026-12-18**, the last day of
  school copier access before the break. Afterwards: fill in `docs/field-test-<date>.md`, write the
  verdict in `docs/qr-spec.md` § 8, then tick WO-4.1 lines 2–3.
- If the Picker key isn't usable yet, WO-4.3, WO-5.1 and WO-2.7 also have their dependencies met.

## Before anything else on the new machine

1. **Check the Picker key's restrictions** in the Cloud console (APIs & Services → Credentials). The
   repo is public, so the key is readable by anyone. It must allow only the websites
   `https://portfolios.hwgteach.com/*` and `http://localhost:5178/*`, and only the Google Picker API.
2. **Serve on port 5178** (`node tools/serve.mjs`). The OAuth origins and browser storage are keyed to it.
3. **Browser storage does not travel.** The year (classes, students, folders) lives in that browser's
   IndexedDB. Restore it from a Settings backup, or start a fresh year from the fictional sample in
   `c:\dev\hwg-rubricPrint\data\planbook-sample-backup.json`. Nothing real goes in the repo; real data
   goes in `data/` (ignored).
4. **A stale page means the service worker**, not the server. If a screen looks out of date, open
   DevTools → Application → Service workers, tick Update on reload (or Unregister), and reload. Cache
   storage should show the `CACHE` name in `app/sw.js` (now `portfolios-shell-v25`). A reload signs you
   out of Google, so do this before signing in.
5. **`node tools/test.mjs`** before every push.

## Working agreements that live outside the repo

These were kept in Claude's memory on the old machine, which does not travel:

- **Each `/wo` is started by the owner from a fresh chat.** Claude doesn't dispatch the next work order
  unasked.
- Nothing is ticked, committed or pushed without the owner's say-so (also in `CLAUDE.md`).
- `.claude/settings.local.json` is ignored, so permission settings start fresh on the new machine.
- `c:\dev\hwg-rubricPrint` (its `docs/decisions.md`) is the field-tested source cited as "rubricPrint §n".
  Clone it beside this repo.

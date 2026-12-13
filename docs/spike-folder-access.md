# Folder-access spike

> **Result, 2026-12-13 (owner's run, Planbook's Google project).**
> A — picked folder: read ✓, upload ✓. B — after a reload, no re-pick: upload ✓.
> C — a never-picked folder, ID pasted: **read refused, upload ✓.**
> D — a child of a picked parent, ID pasted: **read refused, upload ✓.** Picking a parent grants nothing
> inside it, so it cannot be used to collect the student folders' IDs.
> E — Shift-click range selection in the Picker: **every folder in the range returned, uploads into all ✓.**
> Setup is one selection.
> So `drive.file` writes into any folder whose ID the app knows; the refused read proves no broader scope.
> Picking is how the IDs are collected, not what grants the write. See [DESIGN.md](DESIGN.md) § Direction.
>
> **The trap this run fell into:** each test logs two lines, a read and an upload. Test C's "refused" was the
> read, and was first taken for the whole result. Read the upload line.

**One question:** with only the `drive.file` permission, can the app save a file into a folder the teacher
made, after the teacher picks that folder once in Google's file picker? And does that still work after a
reload, without picking again?

The answer decides the Drive setup in [DESIGN.md](DESIGN.md) § Direction: pick the student folders once (if yes), or
have the app create the portfolio folders (if no).

## One-time setup in Google Cloud Console

Use **Planbook's** Google Cloud project, so a folder picked now stays granted when this becomes a Planbook
module. Do these yourself in the console; none of the values go into a file or the chat.

1. **Authorized JavaScript origins — both of ours, beside Planbook's own two.** Google Auth Platform →
   Clients (or APIs & Services → Credentials) → Planbook's web client → *Authorized JavaScript origins*:

   | Origin | For |
   |---|---|
   | `https://planbook.hwgteach.com` | Planbook (already there) |
   | `https://localhost:8443` | Planbook local (already there) |
   | `https://portfolios.hwgteach.com` | Portfolios live (Cloudflare Pages, publishes `app/`) |
   | `http://localhost:5178` | Portfolios local (`node tools/serve.mjs`); exactly this, not `127.0.0.1` |

   No trailing slash. Changes can take a few minutes to apply. An origin missing here ends in
   `origin_mismatch` at sign-in.
2. **Enable the Google Picker API.** APIs & Services → Library → "Google Picker API" → Enable.
   The Google Drive API should already be enabled for Planbook's sync.
3. **An API key for the Picker.** Credentials → Create credentials → API key. Restrict it:
   *Application restrictions* → Websites → `https://portfolios.hwgteach.com/*` and `http://localhost:5178/*`;
   *API restrictions* → Google Picker API only.
4. **Project number.** The project's Dashboard (or IAM & Admin → Settings) shows a 12-digit project number.
5. **Test user.** The OAuth consent screen should still be in Testing with your school account listed as a
   test user.

## Make two test folders in Drive

- `Portfolio test — picked`: the one you will pick. Share it with a colleague or a test account as viewer
  if you want it to mirror a real portfolio folder.
- `Portfolio test — not picked`: the control. You will paste its ID; never pick it.

Optionally, also pick one real student folder: the test file it uploads can be deleted at the end. Note the
student can see it until then, because the folder is shared with them.

## Run it

The page is `app/spike/index.html`, so it is published with the app and runs at `/spike/` on whichever origin
serves `app/`: locally <http://localhost:5178/spike/>, or on the Cloudflare site once it exists. Either origin
must be in the OAuth client's *Authorized JavaScript origins* and the API key's website restrictions. The
result does not depend on which: a picked folder is granted to the Google project, not to an address.

The three values typed into the page, and the list of remembered folders, are saved per origin, so each
origin asks for the values once. A free extra check follows: pick a folder on one origin, then on the other
paste that folder's ID into **Try a folder by ID**. If the upload works, the grant belongs to the Google
project, not the address.

```
node tools/serve.mjs
```

Open <http://localhost:5178/spike/>, then:

1. Paste the client ID, API key and project number; **Save in this browser**.
2. **Sign in.** Google asks for "See, edit, create, and delete only the specific Google Drive files you use
   with this app." That is `drive.file`.
3. **Pick folders…** → choose `Portfolio test — picked` (and any others).
4. **Run tests on picked folders** (test A).
5. Paste the not-picked folder's ID into the folder-ID box, **Try a folder by ID** (test C, the control —
   expected to fail).
6. **Reload the page**, sign in again, do **not** pick, **Upload to remembered folders** (test B).
7. **Delete test files**, then **Copy results** and paste them into the chat. They contain no token or key.

Stop the server with Ctrl+C when done.

## Reading the result

| A (picked) | B (after reload) | C (control) | Meaning |
|---|---|---|---|
| ✓ | ✓ | ✕ | **Pick once works.** Setup is a one-time multi-select of the student folders. |
| ✓ | ✕ | ✕ | Works only in the session that picked. Usable, but setup repeats; leans toward app-created folders. |
| ✕ | — | ✕ | `drive.file` cannot write into picked folders. App-created folders it is. |
| ✓ | ✓ | ✓ | The client has a broader grant than `drive.file`; the test proved nothing. Check the scopes line in the results. |

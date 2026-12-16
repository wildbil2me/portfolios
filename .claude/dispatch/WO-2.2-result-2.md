# Result 2 (correction): WO-2.2 — Sign-out and an expired token

The implementer wrote this on 2026-12-16 against `WO-2.2-brief-2.md`. It corrects the A11Y-07 ❌ in
`WO-2.2-verdict.md`. Only the items in brief § 3 were changed.

## The fix, in one place

The fix lives in `refreshAuthChrome()` in `app/shell/auth.js`, not in a shell.js branch. That function is
the only code that hides either button, and it is the only code running when the session arrives in
Google's callback. A fix there covers every repaint at once, and `auth.js` still has its one import.

How it works:
- Before the paint, it notes whether `document.activeElement` was one of the section's three elements:
  `#googleStatus`, `#googleSignInBtn` or `#googleSignOutBtn`.
- After the paint, a new helper, `keepPlace()`, decides where focus goes:
  - If the button that had focus can still be pressed, focus stays where it is and `focus()` is not called.
  - Otherwise focus goes to whichever button is shown and enabled (Sign out first, then Sign in).
  - Otherwise focus goes to `#googleStatus`. Its `tabindex="-1"` is set by script, so it can take focus
    but Tab never reaches it.
- Every move uses `{ preventScroll: true }`.
- If focus was anywhere else, including `<body>`, nothing is moved.

## Evidence for each § 3 item

1. **Focus to `#googleSignInBtn` after Sign out, only when focus was in the section.**
   - Test: `auth.test.mjs` § 4c, "after Sign out, focus is on Sign in, not <body>, and the page did not
     scroll for it". It asserts `document.activeElement === #googleSignInBtn` and
     `focusOpts = { preventScroll: true }`.
   - Test: "a paint that hides nothing moves nothing, and focus elsewhere on the page is never taken".
     Focus on another element, or on `<body>`, is left alone, and a repaint that hides nothing does not
     call `focus()`.
   - Browser: headless Chrome at http://localhost:5178, fresh profile, service worker cache
     `portfolios-shell-v25`, Settings open, a synthetic session.
     - Before a real mouse press on Sign out, `document.activeElement` was `BUTTON#googleSignOutBtn.class-action-btn`.
     - After the press it was `BUTTON#googleSignInBtn.class-action-btn.primary`, and the status read
       "✓ Signed out of Google. …".
     - The next Tab landed on `BUTTON.class-action-btn`, which is the dialog's footer Close (next in DOM
       order), not the ✕.
2. **Sign in success, and the other repaints.**
   - Covered:
     - Sign-in success in Google's callback: focus goes to Sign out.
     - Sign-in failure: focus goes back to Sign in.
     - The busy paint: Sign in is greyed while Google's window is out, so the status line takes focus.
     - `expireNowForTesting()` with focus on Sign out: focus goes to Sign in.
     - `refused()` (a 401) with focus on Sign out: focus goes to Sign in.
     - The refusal paints in `attempt()` (wrong host, no client id, offline) go through the same rule.
   - Tests in § 4c: "after a sign-in succeeds (in Google's callback, after the tap), focus is on Sign out,
     not <body>", "a sign-in that fails gives focus back to Sign in, for the next try", and "a lapse
     pushed by the hook, or a 401, with focus on Sign out: focus goes to Sign in".
   - Browser: a stand-in `window.google` was put on the page, then Sign in was pressed with a real mouse
     press.
     - While the window was out: `P#googleStatus.backup-last`, `tabindex -1`.
     - After the callback was handed a token: `BUTTON#googleSignOutBtn.class-action-btn`, and the status
       read "✓ Signed in to Google, …".
     - Then `expireNowForTesting()`: `BUTTON#googleSignInBtn.class-action-btn.primary`.
   - Why the busy case: greying a focused button can drop focus to `<body>` under the HTML focus fixup
     rule. Putting focus on the status line keeps it inside the section, so the callback's paint can move
     it on.
3. **The test.** The stand-in DOM in `tools/tests/auth.test.mjs` now has `document.activeElement`
   (it starts on a `body` stand-in), and each element has `focus(opts)`, `setAttribute` and `getAttribute`.
   § 4c adds five checks. `node tools/tests/auth.test.mjs` prints 52 `ok` lines and `all passed`.
4. **The cache bump.** `app/sw.js` now has `const CACHE = 'portfolios-shell-v25';` and a v25 line in the
   history comment. `sw.test.mjs` passes, including "this tree: CACHE is bumped …".
5. **`TESTING.md` `### WO-2.2`.**
   - The `portfolios-shell-v24` mention is now `v25`.
   - A new dated note (2026-12-16, the correction) gives the evidence above.
   - At-the-desk step 4 gained a **Keyboard focus** check: after Sign in, focus is on Sign out; after
     Sign out, it is on Sign in; `document.activeElement` is never `<body>`.
   - Nothing is ticked.

**Runs, after the last edit:**
- `node tools/test.mjs`: exit 0, 36 `ok` lines, `all passed`.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`:
  `PASS — 0 violations across 1 app`, with 1 warning (SHAPE-01 in `mockups/interface.html`, which was
  there before this work order).

**Line endings.** My first edits, made with Python, turned `app/sw.js`, `TESTING.md` and
`tools/tests/auth.test.mjs` into CRLF files. That made `sw.test.mjs` fail its fixture check. I converted
all three back to LF and checked that each has 0 CRs, then ran the tests again with the result above.

## Files changed in this correction

- `c:\dev\portfolios\app\shell\auth.js`:
  - `refreshAuthChrome()` records whether focus was in the section and then calls `keepPlace()`.
  - Its comment block gained a paragraph explaining why.
  - New helpers `pressable()` and `keepPlace()`, placed after it.
  - No new import, timer or listener. The "nothing runs on its own" grep test still passes.
- `c:\dev\portfolios\tools\tests\auth.test.mjs`: the focus-aware stand-in, a header note, and § 4c.
- `c:\dev\portfolios\app\sw.js`: v25.
- `c:\dev\portfolios\TESTING.md`: the § WO-2.2 edits above.

## Deviations and decisions

- **The fix is in `auth.js`, not `shell.js`.** The brief allowed either. A shell.js branch could not
  catch the sign-in success, which arrives later in Google's callback, or `refused()`, or the console
  hook.
- **`tabindex="-1"` is set by script, not in `index.html`.** The status line only needs to take focus
  while a request is out. Leaving the markup alone also keeps the existing markup assertion ("Settings
  has the Google section") unchanged.
- **The status line takes focus while Google's window is out.** The brief offered the status line only
  as the fallback when Sign out is not shown. It also turned out to be the one safe place while Sign in
  is greyed.
- **Focus on `<body>` is not reclaimed.** The brief said "only when focus was on the Sign out button (or
  in the dialog)". I read "in the dialog" as the section's own elements. A press that left focus on
  `<body>` (Safari does not focus buttons on a mouse click) was not lost by this paint, so it is left
  alone.

## Out of scope, declined

- No focus-ring styling for the status `<p>` while it holds focus. No CSS changed.
- No other dialogs were audited for the same pattern.

## Draft CHANGELOG line (an addition to the WO-2.2 entry)

- Settings keeps keyboard focus when Google sign-in changes state. After **Sign out**, focus moves to
  **Sign in with Google**. After a sign-in succeeds, it moves to **Sign out of Google**. While Google's
  window is out, it sits on the status line. Before this fix, focus fell to the page body inside the
  open dialog (A11Y-07). The shell cache is now v25.

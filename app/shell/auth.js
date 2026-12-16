/*
  Google sign-in: the token flow, and nothing else (WO-2.1). Lifted from Planbook's src/auth.js (Apache
  2.0, same owner; last touched there by e732ade, "Land WO-7.17"), with what is sync-specific cut: the
  opt-in, the header sync button and its reconnect wording, the launch-time preload on a device that
  synced before, the testing-mode note, and the first-run door. What is left is Planbook's shape, and each
  rule below carries Planbook's comment, shortened only where it spoke of sync.

  ── WHAT THIS IS ──

  One OAuth client, Planbook's, shared by both forms (docs/DESIGN.md § Decisions, Google project): a
  teacher deploys nothing and configures nothing. Browser-only Google Identity Services token flow. No
  client secret, no backend, no redirect URI of ours, and NO REFRESH TOKEN — there is no such thing in
  this flow, which is why sign-in is a foreground act and why nothing in this app may be built on the
  assumption that it can reach Google while the teacher is not looking (Planbook docs/sync.md § Auth;
  this phase's third rule, plans/work-orders/phase-2-signin-folders.md).

  ── WHAT THIS IS NOT ──

  It moves no data. The Picker (WO-2.3), the tab export and the upload are later work orders, and so are
  sign-out, revoke and an expired or refused token (WO-2.2). This file signs in, says so, and stops —
  which is why the Settings copy in index.html says what sign-in is FOR, and that nothing uses it yet
  beyond choosing folders.

  This file imports shell/live-region.js and nothing else, as Planbook's does. There is no path from here
  to shell/store.js, so nothing about signing in can write, clear or reorder the year document. A later
  work order that needs the token takes it from accessToken() below rather than bringing the store in.
  THE CLIENT ID IS HANDED IN for the same reason: shell/google-config.js holds it, shell.js imports both
  and passes it to signIn(), and this file's one import stays the one import.

  ── THE DECISION THIS KEEPS FROM PLANBOOK: THE TOKEN LIVES IN MEMORY, AND ONLY IN MEMORY ──

  `session` below is a module variable; a reload signs the teacher out. In Planbook's words: "An access
  token is a bearer credential: anything holding it can read and write the files this app made in the
  teacher's Drive, with no password and no second factor. Written to localStorage it outlives the tab,
  survives a laptop handed to a substitute or a student … What persisting it would buy is *nothing*:
  there is no refresh token, so the most it could preserve is the tail of one hour, and the thing that
  actually makes the next sign-in silent is the teacher's Google session — which is Google's cookie, not
  our storage. So: memory only, and a page reload is a sign-out." This app's prefs.js keeps UI
  preferences only, and a token is not one.

  ── THE ONE SCOPE, IN THE ONE PLACE ──

  SCOPE below is the only occurrence of the string in app/, and tools/tests/auth.test.mjs asserts that by
  reading every file under it (the two spike pages take it from here too). That is not tidiness: the
  consent screen shows one line per scope string requested, so "exactly one permission" is guaranteed by
  there being exactly one string, requested from one call site. Never a broader Drive scope (the folder
  spike proved `drive.file` alone can file into a folder whose id we hold, docs/spike-folder-access.md),
  and not `openid`/`profile`/`email` to show who is signed in: each is another line on the consent screen,
  and the app has no use for the address.
*/

import { announce } from './live-region.js';

/* The whole permission this app will ever ask for. See the header. */
export const SCOPE = 'https://www.googleapis.com/auth/drive.file';

/* Google Identity Services, fetched on demand rather than from a <script> tag in index.html (Planbook's
   reasoning, kept). A tag would fetch it on every launch, for a teacher who never signs in; and the app
   must boot with no network and no Google at all: sw.js precaches the shell, and a shell that cannot boot
   without a Google script is not a shell. It is deliberately NOT on sw.js's SHELL list: that list is
   same-origin by rule, and the worker's fetch handler leaves every other origin to the network. */
const GIS_SRC = 'https://accounts.google.com/gsi/client';

/* A token within a minute of lapsing is treated as already lapsed. A request that starts with five
   seconds left arrives expired, and the failure lands on whatever the caller was in the middle of. */
const FRESH_MARGIN_MS = 60 * 1000;

/* What to assume when Google answers without an `expires_in`. It always sends one (3599), so this is the
   shape of the guess, and it guesses SHORT on purpose: a credential of unknown lifetime treated as fresh
   for an hour is a silent failure waiting for the fifty-ninth minute. */
const ASSUMED_LIFETIME_MS = 5 * 60 * 1000;

/* How long to wait for Google's window before giving up and saying so. It includes a teacher reading the
   consent screen, choosing between two accounts and finding her phone for a second factor. Planbook has
   a second, shorter wait for its silent attempt; this file makes no silent attempt (see signIn()). */
const VISIBLE_TIMEOUT_MS = 180 * 1000;

/* ────────────────────────────── state ────────────────────────────── */

/*
  The whole of it, and all of it dies with the page.

  `session` is null or exactly three fields — see acceptTokenResponse(), which is where the three-field
  rule is the enforcement of "no refresh token is stored" rather than a formatting choice. Its writer is
  acceptTokenResponse(), which sets it or clears it. (WO-2.2 adds sign-out, and Planbook's refused() for a
  401, as its other writers.) Nothing else in the app can reach it.
*/
let session = null;
/* A sentence for the teacher, or ''. Never a raw Google error string on its own: `popup_closed` is not
   something to put in a dialog. */
let lastError = '';
/* True while a request is out. Guards a second window, and greys the button. */
let busy = false;

/* The GIS loader and the token client are each created once and reused. `pending` is the resolve of the
   request in flight: GIS answers through callbacks it was handed at init time, so the promise-shaped
   wrapper has to park its resolver somewhere. */
let gisLoading = null;
let tokenClient = null;
let pending = null;
let pendingTimer = null;

/* The Settings dialog's Google section (index.html). */
const STATUS_ID = 'googleStatus';
const SIGN_IN_ID = 'googleSignInBtn';

/* ────────────────────────────── the flag ────────────────────────────── */

/* Is sign-in reachable on this origin at all. */
export function signInAvailable() {
  return hostAllowsSignIn(location.hostname);
}

/*
  The flag as a pure function of a hostname, split out for Planbook's reason: A PAGE CANNOT CHANGE ITS
  OWN HOSTNAME, so the arm a test cannot be served from (the live host) is unreachable from a page that
  can only measure its own origin. Written this way, tools/tests/auth.test.mjs drives the whole truth
  table, near misses included.

  EXACT STRINGS, NEVER A SUFFIX OR A PATTERN (Planbook WO-7.4's first Trap). These are the two origins the
  OAuth client lists for this app: `http://localhost:5178` and `https://portfolios.hwgteach.com`
  (docs/spike-folder-access.md, setup step 1). A host the client does not list can only be sent a
  handshake that ends in Google's `origin_mismatch`, and that includes `127.0.0.1`, which is NOT
  `localhost` to Google: Planbook lists it because its own harness serves from it, and this app has no
  such harness, so it is left off and a sign-in from it is refused here in words rather than at Google
  in an error code. A new origin is a new line here AND a new row in the Cloud console, in the same
  sitting.
*/
export function hostAllowsSignIn(hostname) {
  return hostname === 'localhost' || hostname === 'portfolios.hwgteach.com';
}

/* ────────────────────────────── reading the state ────────────────────────────── */

function fresh() {
  return !!session && session.expiresAt - Date.now() > FRESH_MARGIN_MS;
}

/*
  Everything a screen needs, and NOT THE TOKEN. A state object handed to a renderer, a log line or a
  debug dump cannot leak a credential it never carried. accessToken() below is the one door to the
  string.

  `signedIn` is COMPUTED every time it is read, never stored as a flag, from whether there is a session
  and whether the clock has run it out: a lapsed token reads as signed out everywhere at once. (Planbook
  WO-7.14's scar, a token Google refuses before its hour is up, is WO-2.2's to handle here.)
*/
export function authState() {
  return {
    available: signInAvailable(),
    signedIn: fresh(),
    /* Null rather than 0 when there is no session: "no token" and "a token with no time left" are
       different facts and the dialog says different things about them. */
    expiresAt: session ? session.expiresAt : null,
    /* What Google says it granted: the scope list, not a credential, so a screen may say it. */
    granted: session ? session.granted : '',
    busy: busy,
    lastError: lastError,
    scope: SCOPE,
    /* THE FIELD NAMES OF WHAT IS HELD, AND NEVER THE VALUES. This is how "no refresh token is stored" is
       checkable from outside the module: the answer is `['token','expiresAt','granted']` or it is a
       defect. The edit it exists to catch — acceptTokenResponse() spreading the whole Google response
       instead of copying three fields — passes every grep. */
    fields: session ? Object.keys(session) : [],
  };
}

/*
  The token, for the code that will need it: the Picker (WO-2.3) and the Google adapter's calls, handed
  it by the shell. Null when there is none or when what there is has less than FRESH_MARGIN_MS left — a
  stale token is never handed out, because the caller cannot tell the difference and the request would
  fail somewhere less able to explain itself. It never asks Google for anything (Planbook WO-7.10: there
  is no windowless path, so a token is fetched only by a tap, through signIn()).
*/
export function accessToken() {
  return fresh() ? session.token : null;
}

/* ────────────────────────────── taking a token ────────────────────────────── */

/*
  THE SEAM, and the reason it is exported. No test can be handed a real Google token, so the success
  path is unreachable from any harness; everything after the token arrives is the same code either way,
  and this function is where it arrives. The GIS callback in ask() below is its only caller in the app,
  and tools/tests/auth.test.mjs calls it with synthetic responses. It mints nothing: a string Google did
  not issue buys its caller nothing from Google.

  THE THREE-FIELD COPY IS THE "NO REFRESH TOKEN" RULE, WRITTEN AS CODE. It reads `access_token`,
  `expires_in` and `scope` off the response and constructs its own object; it never keeps the response.
  So there is no field a refresh token could be sitting in, whatever Google sends and whatever a later
  edit to the request adds. Refusing a `refresh_token` key would have been the other way to write this,
  and it is weaker: it only refuses the name it was told about.

  IT REFUSES A GRANT THAT IS NOT THE ONE WE ASKED FOR. `resp.scope` is what Google says it granted; if
  it is present and does not contain ours, this returns false and stores nothing. An absent `scope` is
  accepted, because the consent screen can only ever grant what was requested and exactly one string was
  requested — but it is recorded as unreported rather than assumed to be ours, so a state dump cannot
  claim a grant Google never described.
*/
export function acceptTokenResponse(resp) {
  if (!resp || typeof resp.access_token !== 'string' || !resp.access_token) {
    session = null;
    lastError = 'Google did not send a sign-in back, so Portfolios is not signed in. Try again.';
    return false;
  }

  const granted = typeof resp.scope === 'string' ? resp.scope : '';
  if (granted && granted.split(/\s+/).indexOf(SCOPE) === -1) {
    session = null;
    lastError = 'Google granted a different permission than the one Portfolios asked for, so it is '
      + 'not signed in. Portfolios asks for one permission and works with no other.';
    return false;
  }

  const seconds = Number(resp.expires_in);
  const lifetime = Number.isFinite(seconds) && seconds > 0
    ? seconds * 1000
    : ASSUMED_LIFETIME_MS;

  session = {
    token: resp.access_token,
    expiresAt: Date.now() + lifetime,
    granted: granted || '(Google did not say)',
  };
  lastError = '';
  return true;
}

/* ────────────────────────────── talking to Google ────────────────────────────── */

/* Is the library already on the page, so that a request can be made in THIS call stack rather than
   after a promise settles (Planbook WO-7.5; see signIn()). */
function gisReady() {
  return !!(window.google && window.google.accounts && window.google.accounts.oauth2);
}

/*
  Fetch the GIS library, once. Resolves when `google.accounts.oauth2` is there to be called, and rejects
  rather than throwing a stack: the likeliest cause by far is no network, and the second likeliest is a
  school network that blocks accounts.google.com, which is a real configuration and not a bug, and the
  app keeps working under it.

  THE ONLY APPEND OF GOOGLE'S SCRIPT IN THE APP, and its only way in is a tap of Sign in (signIn() below).
  Nothing at launch, on opening Settings or on any other screen loads it, which is what makes "no request
  to accounts.google.com before Sign in is tapped" true. The address is the constant GIS_SRC and nothing
  else (tools/tests/addresses.test.mjs lists it).
*/
function loadGis() {
  if (gisReady()) return Promise.resolve();
  if (gisLoading) return gisLoading;

  gisLoading = new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = GIS_SRC;
    el.async = true;
    el.defer = true;
    el.onload = () => {
      if (gisReady()) resolve();
      else reject(new Error('loaded but empty'));
    };
    el.onerror = () => {
      /* The failed element is taken back out, so the next tap's attempt is the only one on the page. */
      el.remove();
      reject(new Error('did not load'));
    };
    document.head.appendChild(el);
  }).catch((e) => {
    /* Cleared so a later tap tries again: a teacher who joins the wi-fi and taps again should not be
       held to the first answer. */
    gisLoading = null;
    throw e;
  });
  return gisLoading;
}

/* Settle the request in flight, whichever way it ended. Idempotent: GIS can call both the callback and
   the error callback in some flows, and a second settle must be a no-op. */
function settle(outcome) {
  clearTimeout(pendingTimer);
  pendingTimer = null;
  const done = pending;
  pending = null;
  busy = false;
  if (done) done(outcome);
}

const UNREACHABLE = 'Google could not be reached, so Portfolios is not signed in. Check the network: '
  + 'some school networks block Google’s sign-in. Everything else in Portfolios works without it.';

/* The library first, then the request. Reached only when the library was not already on the page, and
   only when the browser does not already know it is offline (signIn() says that itself). A load that
   fails here is a network that is up but does not reach Google. */
function requestToken(clientId) {
  if (pending) return Promise.resolve(alreadyWaiting());
  return loadGis().then(() => ask(clientId), () => ({ ok: false, why: UNREACHABLE }));
}

function alreadyWaiting() {
  return { ok: false, why: 'Portfolios is already waiting for Google. Finish or close that window first.' };
}

/*
  THE REQUEST ITSELF, AND IT IS SYNCHRONOUS UP TO requestAccessToken() — which is the only reason it is a
  function of its own (Planbook WO-7.5). A promise executor runs in the caller's stack, so when this is
  called from a tap handler with the library already loaded, Google's window is asked for inside the
  tap, and a pop-up blocker lets it through. Requires gisReady().

  No `prompt` is passed (Planbook's visible attempt): the library's default shows the account chooser
  and the consent screen where one is needed, where forcing `consent` would re-ask a teacher who granted
  it this morning.

  The timeout is not belt-and-braces. A window closed by the operating system, or a device that sleeps
  mid-flow, can leave neither callback fired, and without it the button stays greyed with no
  explanation.
*/
function ask(clientId) {
  if (pending) return Promise.resolve(alreadyWaiting());
  if (!tokenClient) {
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      /* THE ONE PLACE THE SCOPE IS REQUESTED. One string, one call site — see the header. */
      scope: SCOPE,
      callback: (resp) => {
        if (resp && resp.access_token) {
          settle({ ok: acceptTokenResponse(resp), why: lastError });
          return;
        }
        /* GIS reports some refusals through the success callback with an `error` field. */
        settle({ ok: false, why: describe(resp && resp.error) });
      },
      error_callback: (err) => settle({ ok: false, why: describe(err && err.type) }),
    });
  }

  return new Promise((resolve) => {
    pending = resolve;
    busy = true;
    pendingTimer = setTimeout(
      () => settle({ ok: false, why: 'Google did not answer, so Portfolios is not signed in. Try again.' }),
      VISIBLE_TIMEOUT_MS
    );
    try {
      tokenClient.requestAccessToken({});
    } catch (e) {
      settle({ ok: false, why: 'Portfolios could not open the Google sign-in window.' });
    }
  });
}

/* Google's own words are identifiers, not sentences. The ones a teacher can act on get a sentence;
   everything else gets an honest shrug with the identifier appended so a bug report carries it. */
function describe(type) {
  if (type === 'popup_failed_to_open') {
    return 'The browser blocked the Google sign-in window. Allow pop-ups for Portfolios and try again.';
  }
  if (type === 'popup_closed') return 'The Google sign-in window closed before it finished.';
  if (type === 'access_denied') return 'Google did not grant access, so Portfolios is not signed in.';
  return 'The sign-in did not finish, so Portfolios is not signed in'
    + (type ? ' (Google said: ' + String(type) + ')' : '') + '.';
}

/* ────────────────────────────── the one control ────────────────────────────── */

/*
  Sign in: a tap of the button in Settings, and THE ONLY WAY A TOKEN IS EVER ASKED FOR. Nothing calls it
  at launch or on first run; a screen that needs Google says so and offers this same button.

  PLANBOOK'S reconnect() SHAPE, NOT ITS connect(). connect() makes a "silent" attempt first and a visible
  one when that fails, and Planbook WO-7.10 is the scar of what "silent" means: `prompt: ''` STILL OPENS
  GOOGLE'S WINDOW, so the second attempt lands after the tap's gesture has been spent and Safari blocks
  it. So this makes one visible request, IN THIS CALL STACK when the library is already on the page: an
  async function runs synchronously up to its first `await`, and ask() is synchronous up to
  requestAccessToken().

  THE FIRST TAP ON A PAGE has to fetch the library first, so its request lands outside the tap, and a
  browser may block the window. That is said in words that name the fix: the library is on the page now,
  so the SECOND tap is inside its own gesture and opens. It is the one path on which this takes two taps,
  and it is said rather than hidden. Fetching the library earlier (on opening Settings, say) would save
  the tap and break "no request to accounts.google.com before Sign in is tapped", so it is not done.

  The client id is handed in (see the header).
*/
export async function signIn(clientId) {
  if (!signInAvailable()) {
    /* Refused here and not only hidden in the markup: a hidden control is a cosmetic flag. */
    lastError = 'Google sign-in works only at portfolios.hwgteach.com, and at localhost on the computer '
      + 'serving Portfolios. This address is neither.';
    refreshAuthChrome();
    return false;
  }
  if (busy) return false;
  if (typeof clientId !== 'string' || !clientId) {
    lastError = 'This copy of Portfolios has no Google client id, so it cannot sign in.';
    refreshAuthChrome();
    return false;
  }

  /* OFFLINE IS SAID BEFORE GOOGLE IS TOUCHED (the verdict of 2026-12-15). Google serves gsi/client with
     `Cache-Control: private, max-age=1800`, so for half an hour after any tap an offline browser loads it
     from its HTTP cache, loadGis() resolves (or gisReady() is already true), and ask() opens Google's
     window into no network, which ends as "closed before it finished". So a browser that knows it is
     offline is told so here, with no script and no window. `=== false` exactly: a browser (or a test)
     with no navigator.onLine is not taken for offline. loadGis()'s onerror stays, for the network that
     is up but blocks Google, where onLine is true. */
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    lastError = UNREACHABLE;
    refreshAuthChrome();
    announce('Portfolios is not signed in to Google. ' + lastError);
    return false;
  }

  lastError = '';
  const loadedFirst = !gisReady();
  /* Evaluated before the await, which is the point: ask() reaches requestAccessToken() right here. */
  const asking = loadedFirst ? requestToken(clientId) : ask(clientId);
  busy = true;
  refreshAuthChrome();

  const out = await asking;
  busy = false;
  lastError = out.ok ? '' : (out.why || describe(null));
  if (!out.ok && loadedFirst && lastError === describe('popup_failed_to_open')) {
    lastError = 'Portfolios had to fetch Google’s sign-in first, so the browser blocked its window. '
      + 'It is ready now: tap Sign in again and it will open.';
  }
  refreshAuthChrome();
  announce(out.ok
    ? 'Signed in to Google.'
    : 'Portfolios is not signed in to Google. ' + lastError);
  return out.ok;
}

/* ────────────────────────────── the Settings section ────────────────────────────── */

/* The permission in words: the line Google's consent screen shows for `drive.file`, said for this app. */
function grantedWords(granted) {
  if (granted && granted.split(/\s+/).indexOf(SCOPE) !== -1) {
    return 'one permission: only the Drive files and folders you use with Portfolios, and nothing else '
      + 'in your Drive.';
  }
  return 'the one permission Portfolios asked for (only the Drive files and folders you use with it), '
    + 'though Google did not say so in its answer.';
}

/*
  Paint the Settings dialog's Google section from the state above.

  Not at boot: everything it writes lives in a dialog nobody has opened yet, and a fact about an access
  token goes stale faster than any other line in the app. Its callers, all of them: shell.js, as Settings
  opens (before the dialog appears, so it does not open and then fill in); and signIn() above, on a
  refusal, as the request goes out and as it settles.

  NOTHING CALLS IT WHEN A TOKEN LAPSES. `signedIn` is computed from the clock, so authState() is right the
  moment the hour is up, but this is a paint, and a dialog left open across the lapse goes on saying
  signed in until it is opened again. So the end is said as A CLOCK TIME AND NOT A COUNTDOWN (Planbook):
  "until 2:47" stays true while the dialog sits open, where "for 58 minutes" is wrong a minute later.

  The status line is the backup section's own status grammar (.backup-status, ✓ or ✕ in the text, shell.css
  § BACKUP AND RESTORE), or its quiet grey line (.backup-last) when there is nothing to report but the
  state, so the dialog's two sections read alike.
*/
export function refreshAuthChrome() {
  const status = document.getElementById(STATUS_ID);
  const button = document.getElementById(SIGN_IN_ID);
  if (!status && !button) return;

  const state = authState();
  let tone = 'quiet';
  let text;
  if (!state.available) {
    text = 'Google sign-in works only at portfolios.hwgteach.com, and at localhost on the computer '
      + 'serving Portfolios. This address is neither, so it is switched off here.';
  } else if (state.lastError) {
    tone = 'error';
    text = state.lastError;
  } else if (state.busy) {
    text = 'Waiting for Google. Finish in Google’s window.';
  } else if (state.signedIn) {
    tone = 'ok';
    const at = new Date(state.expiresAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    text = 'Signed in to Google, with ' + grantedWords(state.granted) + ' It lasts until you close this '
      + 'page or until ' + at + ', whichever comes first: Portfolios keeps no sign-in on this device.';
  } else {
    text = 'Not signed in. Everything else in Portfolios works without it.';
  }

  if (status) {
    status.className = tone === 'quiet' ? 'backup-last' : 'backup-status ' + tone;
    status.textContent = tone === 'quiet' ? text : (tone === 'error' ? '✕ ' : '✓ ') + text;
  }
  if (button) {
    button.classList.toggle('hidden', !state.available || state.signedIn);
    button.disabled = state.busy;
  }
}

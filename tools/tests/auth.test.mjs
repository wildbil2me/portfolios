/* Google sign-in (WO-2.1), held without a browser: what app/shell/auth.js may do, and what it may never
   do. Lifted in spirit from Planbook's tools/verify/drive-sign-in.mjs, re-expressed as plain node:assert
   against the module and a grep over app/, because this repo has no headless browser.

   WHAT A GREEN HERE DOES NOT MEAN. No test can be handed a real Google token, open Google's window or
   read the consent screen. Those are TESTING.md § WO-2.1's hand-run lines. What this proves is the shape
   around them: the host flag, the three-field copy, the refused foreign scope, the one scope string, that
   the token never reaches storage or a state object, that Google's script is loaded only by a tap, and
   what Sign in says when Google cannot be reached. WO-2.2 added § 4b: the one-minute margin, the state
   after the clock passes expiresAt, ensureToken() and its four named reasons, refused() on a 401 from a
   fake fetch (and not on anything else), Sign out and its revoke, and a grep that nothing in auth.js
   runs on its own. Its correction (2026-12-16, A11Y-07) added § 4c: where keyboard focus lands when a
   paint hides the button that held it.

   The module runs against a stand-in page installed on globalThis before it is imported: `location`,
   `window`, and a `document` with the Settings section's three elements, the live region, an
   `activeElement` and a <head> that records what is appended to it.

   Run:  node tools/tests/auth.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = join(REPO, 'app');
const SCOPE_URL = 'https://www.googleapis.com/auth/drive.file';
const GIS = 'https://accounts.google.com/gsi/client';

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

/* ── the stand-in page ──────────────────────────────────────────────────────────────────────── */

function element(id) {
  const classes = new Set();
  const attrs = {};
  return {
    id, textContent: '', className: '', disabled: false,
    classList: {
      toggle: (c, on) => { if (on) classes.add(c); else classes.delete(c); },
      contains: (c) => classes.has(c),
    },
    setAttribute: (k, v) => { attrs[k] = String(v); },
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
    /* Focus, as the page does it: the element becomes document.activeElement. The options are kept, so
       a test can see preventScroll. */
    focus(opts) { document.activeElement = this; this.focusOpts = opts; },
  };
}
const status = element('googleStatus');
const button = element('googleSignInBtn');
const outButton = element('googleSignOutBtn');
const live = element('srLive');
/* What a tap appends to <head>, and what happens to it: 'error' fires the script's onerror (no network),
   'none' leaves it pending. */
const appended = [];
let scriptOutcome = 'error';

globalThis.location = { hostname: 'localhost' };
globalThis.window = {};
/* `activeElement` starts as <body>, a stand-in that is none of the Settings section's elements. */
const body = { id: 'body' };
globalThis.document = {
  activeElement: body,
  getElementById: (id) => ({ googleStatus: status, googleSignInBtn: button, googleSignOutBtn: outButton, srLive: live })[id] || null,
  createElement: (tag) => ({ tag, remove() { this.removed = true; } }),
  head: {
    appendChild: (el) => {
      appended.push(el);
      if (scriptOutcome === 'error') queueMicrotask(() => el.onerror && el.onerror());
    },
  },
};

const auth = await import('../../app/shell/auth.js');

/* ── files ──────────────────────────────────────────────────────────────────────────────────── */

function files(dir, acc = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) files(p, acc);
    else acc.push(p);
  }
  return acc;
}
const rel = (p) => relative(APP, p).split(sep).join('/');
const read = (r) => readFileSync(join(APP, r), 'utf8');
/* Comments out, crudely: block and HTML comments, and // comments that are not part of a URL. */
const code = (src) => src
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
const TEXT_FILE = /\.(?:m?js|html|css|json|webmanifest|txt|md)$|_headers$|_redirects$/;
const appFiles = files(APP).filter((p) => TEXT_FILE.test(p));

/* ── 1. the host flag ───────────────────────────────────────────────────────────────────────── */

await check('the host flag is true for exactly the two hosts the OAuth client lists for this app', () => {
  assert.equal(auth.hostAllowsSignIn('localhost'), true);
  assert.equal(auth.hostAllowsSignIn('portfolios.hwgteach.com'), true);
});

await check('and false for every near miss: no suffix, no prefix, no pattern, no loopback IP, no case games', () => {
  for (const h of [
    'hwgteach.com', 'www.hwgteach.com', 'planbook.hwgteach.com', 'portfolios.hwgteach.co',
    'portfolios.hwgteach.com.evil.example', 'evil-portfolios.hwgteach.com', 'xportfolios.hwgteach.com',
    'portfolios.hwgteach.com.', 'PORTFOLIOS.HWGTEACH.COM', 'localhost.evil.example', 'mylocalhost',
    '127.0.0.1', '::1', '[::1]', '192.168.1.20', '', undefined, null,
  ]) assert.equal(auth.hostAllowsSignIn(h), false, String(h));
});

await check('signInAvailable() reads the page\'s own hostname through that flag', () => {
  location.hostname = '127.0.0.1';
  assert.equal(auth.signInAvailable(), false);
  location.hostname = 'localhost';
  assert.equal(auth.signInAvailable(), true);
});

/* ── 2. nothing at boot, and an honest no when Google cannot be reached ─────────────────────── */

await check('importing the module asks Google for nothing: no script appended, no session', () => {
  assert.equal(appended.length, 0);
  assert.equal(auth.authState().signedIn, false);
  assert.equal(auth.accessToken(), null);
});

await check('Sign in off the two hosts is refused in words, and still loads nothing', async () => {
  location.hostname = '127.0.0.1';
  assert.equal(await auth.signIn('client-id'), false);
  assert.equal(appended.length, 0);
  assert.match(auth.authState().lastError, /only at portfolios\.hwgteach\.com/);
  auth.refreshAuthChrome();
  assert.equal(button.classList.contains('hidden'), true, 'no button where sign-in cannot work');
  location.hostname = 'localhost';
});

await check('with no network, Sign in appends Google\'s script once, and says Google could not be reached', async () => {
  scriptOutcome = 'error';
  const ok = await auth.signIn('client-id');
  assert.equal(ok, false);
  assert.equal(appended.length, 1);
  assert.equal(appended[0].src, GIS);
  assert.equal(appended[0].removed, true, 'the failed script element is taken back out');
  const state = auth.authState();
  assert.match(state.lastError, /^Google could not be reached/);
  assert.equal(state.busy, false, 'the button is not left greyed');
  auth.refreshAuthChrome();
  assert.equal(status.className, 'backup-status error');
  assert.match(status.textContent, /^✕ Google could not be reached/);
  assert.equal(button.disabled, false);
});

await check('and a second tap tries again rather than holding the teacher to the first answer', async () => {
  await auth.signIn('client-id');
  assert.equal(appended.length, 2);
});

/* The browser's own offline flag. Node's navigator has no onLine, which signIn() must read as "not known
   to be offline" (it compares with === false); these set it, and put it back. */
const setOnLine = (v) => Object.defineProperty(globalThis.navigator, 'onLine', { value: v, configurable: true });
const clearOnLine = () => { delete globalThis.navigator.onLine; };
await check('offline, script not yet loaded: Sign in says Google could not be reached and appends no script', async () => {
  const before = appended.length;
  live.textContent = '';
  setOnLine(false);
  try {
    button.disabled = true;
    const p = auth.signIn('client-id');
    assert.equal(await p, false);
    assert.equal(appended.length, before, 'no script element appended');
    assert.match(auth.authState().lastError, /^Google could not be reached/);
    assert.equal(auth.authState().busy, false);
    assert.match(status.textContent, /^✕ Google could not be reached/);
    assert.equal(button.disabled, false, 'the button is enabled again');
    await new Promise((r) => setTimeout(r, 50));
    assert.match(live.textContent, /^Portfolios is not signed in to Google\. Google could not be reached/);
  } finally { clearOnLine(); }
});

/* ── 3. a sign-in, through a stand-in for Google's library ──────────────────────────────────── */

let clientConfig = null;
let requests = 0;
window.google = {
  accounts: {
    oauth2: {
      initTokenClient: (cfg) => {
        clientConfig = cfg;
        return { requestAccessToken: () => { requests++; } };
      },
    },
  },
};

await check('with the library on the page, the window is asked for inside the tap\'s own call stack', async () => {
  const before = requests;
  const p = auth.signIn('the-client-id');
  /* Not awaited yet: a request made after a promise settles is outside the gesture, and blocked. */
  assert.equal(requests, before + 1);
  assert.equal(clientConfig.client_id, 'the-client-id');
  assert.equal(clientConfig.scope, SCOPE_URL, 'one scope, the exported one');
  assert.equal(auth.authState().busy, true);
  auth.refreshAuthChrome();
  assert.equal(button.disabled, true, 'greyed while Google\'s window is out');
  clientConfig.callback({
    access_token: 'ya29.synthetic', expires_in: 3599, scope: SCOPE_URL, token_type: 'Bearer',
    refresh_token: 'must-not-be-kept', id_token: 'nor-this',
  });
  assert.equal(await p, true);
  assert.equal(appended.length, 2, 'no further script: it was already on the page');
});

await check('signed in: the session is exactly three fields, whatever Google sent', () => {
  const state = auth.authState();
  assert.equal(state.signedIn, true);
  assert.deepEqual(state.fields, ['token', 'expiresAt', 'granted']);
});

await check('the state a screen reads never carries the token; accessToken() is the one door to it', () => {
  const state = auth.authState();
  assert.ok(!JSON.stringify(state).includes('ya29.synthetic'));
  assert.ok(!JSON.stringify(state).includes('must-not-be-kept'));
  assert.equal(auth.accessToken(), 'ya29.synthetic');
});

await check('Settings says signed in, which permission, and until when; and hides the button', () => {
  auth.refreshAuthChrome();
  assert.equal(status.className, 'backup-status ok');
  assert.match(status.textContent, /^✓ Signed in to Google, with one permission: only the Drive files and folders you use with Portfolios/);
  assert.match(status.textContent, /until you close this page or until /);
  assert.equal(button.classList.contains('hidden'), true);
});

/* ── 4. the three-field copy and the refused grant, through the seam ────────────────────────── */

await check('a grant that is not ours is refused and stores nothing, and drops what was held', () => {
  assert.equal(auth.acceptTokenResponse({
    access_token: 'ya29.other', expires_in: 3599, scope: 'https://www.googleapis.com/auth/spreadsheets',
  }), false);
  assert.equal(auth.accessToken(), null);
  assert.deepEqual(auth.authState().fields, []);
  assert.match(auth.authState().lastError, /different permission/);
});

await check('so is a grant of openid, email and profile without drive.file', () => {
  assert.equal(auth.acceptTokenResponse({ access_token: 't', expires_in: 3599, scope: 'openid email profile' }), false);
  assert.equal(auth.accessToken(), null);
});

await check('a grant whose scope list contains ours is accepted, and what Google said is kept as granted', () => {
  assert.equal(auth.acceptTokenResponse({ access_token: 't2', expires_in: 3599, scope: `${SCOPE_URL} openid` }), true);
  assert.equal(auth.authState().granted, `${SCOPE_URL} openid`);
});

await check('an absent scope is accepted but recorded as unreported, not assumed', () => {
  assert.equal(auth.acceptTokenResponse({ access_token: 't3', expires_in: 3599 }), true);
  assert.equal(auth.authState().granted, '(Google did not say)');
});

await check('a response with no token stores nothing', () => {
  for (const r of [null, {}, { access_token: '' }, { access_token: 42 }, { error: 'access_denied' }]) {
    assert.equal(auth.acceptTokenResponse(r), false);
    assert.equal(auth.accessToken(), null);
  }
});

await check('the lifetime: Google\'s expires_in when given, five minutes when not, and nothing in its last minute', () => {
  const t0 = Date.now();
  auth.acceptTokenResponse({ access_token: 'a', expires_in: 3599, scope: SCOPE_URL });
  const hour = auth.authState().expiresAt - t0;
  assert.ok(hour >= 3599000 && hour < 3600000, String(hour));
  auth.acceptTokenResponse({ access_token: 'b', scope: SCOPE_URL });
  const guess = auth.authState().expiresAt - t0;
  assert.ok(guess >= 300000 && guess < 301000, String(guess));
  auth.acceptTokenResponse({ access_token: 'c', expires_in: 30, scope: SCOPE_URL });
  assert.equal(auth.authState().signedIn, false);
  assert.equal(auth.accessToken(), null, 'a token about to lapse is never handed out');
});

await check('Google\'s own refusals become sentences, not identifiers', async () => {
  const p = auth.signIn('the-client-id');
  clientConfig.error_callback({ type: 'popup_closed' });
  assert.equal(await p, false);
  assert.equal(auth.authState().lastError, 'The Google sign-in window closed before it finished.');
  const q = auth.signIn('the-client-id');
  clientConfig.callback({ error: 'access_denied' });
  assert.equal(await q, false);
  assert.match(auth.authState().lastError, /did not grant access/);
});

/* The verdict of 2026-12-15: Google's script is HTTP-cached for 30 minutes (`max-age=1800`), so an
   offline browser that tapped Sign in earlier has gisReady() true. It must still say "could not be
   reached", and must not ask Google's library for a window it cannot fill. */
await check('offline, script already loaded: no token request, no script, "could not be reached", announced, button enabled', async () => {
  assert.equal(typeof window.google.accounts.oauth2.initTokenClient, 'function', 'gisReady() is true');
  let inits = 0;
  const realInit = window.google.accounts.oauth2.initTokenClient;
  window.google.accounts.oauth2.initTokenClient = (cfg) => { inits++; return realInit(cfg); };
  const beforeRequests = requests;
  const beforeAppended = appended.length;
  setOnLine(false);
  try {
    button.disabled = true;
    live.textContent = '';
    const ok = await auth.signIn('the-client-id');
    assert.equal(ok, false);
    assert.equal(requests, beforeRequests, 'requestAccessToken was not called');
    assert.equal(inits, 0, 'initTokenClient was not called');
    assert.equal(appended.length, beforeAppended, 'no script element appended');
    const state = auth.authState();
    assert.match(state.lastError, /^Google could not be reached/);
    assert.equal(state.busy, false);
    assert.equal(status.className, 'backup-status error');
    assert.match(status.textContent, /^✕ Google could not be reached/);
    assert.equal(button.disabled, false, 'the button is enabled again');
    await new Promise((r) => setTimeout(r, 50));
    assert.match(live.textContent, /^Portfolios is not signed in to Google\. Google could not be reached/);
  } finally {
    clearOnLine();
    window.google.accounts.oauth2.initTokenClient = realInit;
  }
});

await check('back online (onLine true), the same tap asks Google again, in the tap\'s own call stack', async () => {
  setOnLine(true);
  try {
    const before = requests;
    const p = auth.signIn('the-client-id');
    assert.equal(requests, before + 1);
    clientConfig.error_callback({ type: 'popup_closed' });
    assert.equal(await p, false);
  } finally { clearOnLine(); }
});

/* ── 4b. sign-out, an expired token and a refused one (WO-2.2) ──────────────────────────────── */

/* Google's revoke, recorded. Added to the stand-in library above; signOut() reaches it only through
   window.google, as on the page. */
const revoked = [];
window.google.accounts.oauth2.revoke = (token, cb) => { revoked.push(token); if (cb) cb({}); };

const signInAs = (token, seconds = 3599) =>
  assert.equal(auth.acceptTokenResponse({ access_token: token, expires_in: seconds, scope: SCOPE_URL }), true);
const settleLive = () => new Promise((r) => setTimeout(r, 50));
/* The clock, moved: fresh() reads Date.now() every time, so this is the hour running out. */
const realNow = Date.now;
const atClock = (ms, fn) => { Date.now = () => ms; try { return fn(); } finally { Date.now = realNow; } };

await check('the margin: a token with 59 seconds left is not handed out, by accessToken() or by ensureToken()', async () => {
  signInAs('ya29.margin');
  const end = auth.authState().expiresAt;
  atClock(end - 61 * 1000, () => {
    assert.equal(auth.authState().signedIn, true, '61 s left: still signed in');
    assert.equal(auth.accessToken(), 'ya29.margin');
  });
  atClock(end - 59 * 1000, () => {
    assert.equal(auth.authState().signedIn, false, '59 s left: signed out');
    assert.equal(auth.accessToken(), null);
  });
  /* And ensureToken(), at 59 s left, asks Google rather than hand it back. */
  const before = requests;
  Date.now = () => end - 59 * 1000;
  let p;
  try { p = auth.ensureToken('the-client-id'); } finally { Date.now = realNow; }
  assert.equal(requests, before + 1, 'a request, in the tap\'s own call stack');
  clientConfig.error_callback({ type: 'popup_closed' });
  assert.deepEqual(await p, { ok: false, reason: 'popup_closed' });
});

await check('after the clock passes expiresAt, every reading says signed out, computed, with nothing cleared', () => {
  signInAs('ya29.lapse');
  const end = auth.authState().expiresAt;
  atClock(end + 1000, () => {
    const state = auth.authState();
    assert.equal(state.signedIn, false);
    assert.equal(state.expiresAt, end, '"no token" and "a lapsed token" stay different facts');
    assert.deepEqual(state.fields, ['token', 'expiresAt', 'granted'], 'nothing ran to clear it: it is computed');
    assert.equal(auth.accessToken(), null);
    auth.refreshAuthChrome();
    assert.equal(status.className, 'backup-last');
    assert.match(status.textContent, /^Not signed in: the Google sign-in ended at .+\. Sign in again when you next need Google\./);
    assert.equal(button.classList.contains('hidden'), false, 'Sign in is back');
    assert.equal(outButton.classList.contains('hidden'), true, 'Sign out is gone: nothing to sign out of');
  });
  /* And back inside the hour the same session reads signed in again: the state is the clock's. */
  auth.refreshAuthChrome();
  assert.equal(auth.authState().signedIn, true);
  assert.equal(outButton.classList.contains('hidden'), false);
});

await check('the console hook moves the end into the past and repaints: Settings reads signed out at once', () => {
  signInAs('ya29.hook');
  auth.refreshAuthChrome();
  assert.equal(status.className, 'backup-status ok');
  auth.expireNowForTesting();
  assert.equal(auth.authState().signedIn, false);
  assert.equal(auth.accessToken(), null);
  assert.match(status.textContent, /^Not signed in: the Google sign-in ended at /);
  assert.equal(button.classList.contains('hidden'), false);
});

await check('ensureToken() with a fresh token hands it back and asks Google nothing', async () => {
  signInAs('ya29.fresh');
  const before = requests;
  const appendedBefore = appended.length;
  assert.deepEqual(await auth.ensureToken('the-client-id'), { ok: true, token: 'ya29.fresh' });
  assert.equal(requests, before);
  assert.equal(appended.length, appendedBefore);
});

await check('ensureToken() after a lapse asks for sign-in on the tap, inside its call stack, and hands back the new token', async () => {
  signInAs('ya29.old');
  auth.expireNowForTesting();
  const before = requests;
  const p = auth.ensureToken('the-client-id');
  assert.equal(requests, before + 1, 'requestAccessToken() was reached before anything was awaited');
  assert.equal(auth.authState().busy, true);
  clientConfig.callback({ access_token: 'ya29.new', expires_in: 3599, scope: SCOPE_URL });
  assert.deepEqual(await p, { ok: true, token: 'ya29.new' });
  assert.equal(auth.accessToken(), 'ya29.new');
  assert.equal(auth.authState().busy, false);
});

await check('ensureToken() names why it could not: popup_closed, popup_blocked, signed_out', async () => {
  const cases = [
    [() => clientConfig.error_callback({ type: 'popup_closed' }), 'popup_closed'],
    [() => clientConfig.error_callback({ type: 'popup_failed_to_open' }), 'popup_blocked'],
    [() => clientConfig.callback({ error: 'access_denied' }), 'signed_out'],
    [() => clientConfig.error_callback({ type: 'unknown' }), 'signed_out'],
    [() => clientConfig.callback({ access_token: 'x', expires_in: 3599, scope: 'openid' }), 'signed_out'],
  ];
  for (const [answer, reason] of cases) {
    auth.expireNowForTesting();
    const p = auth.ensureToken('the-client-id');
    answer();
    const out = await p;
    assert.deepEqual(out, { ok: false, reason }, reason);
    assert.ok(auth.REASONS.includes(out.reason));
    assert.ok(auth.authState().lastError, 'and Settings has the sentence');
  }
});

await check('ensureToken() names network: offline, and a script that will not load; signed_out off the two hosts or with no client id', async () => {
  auth.expireNowForTesting();
  setOnLine(false);
  try {
    assert.deepEqual(await auth.ensureToken('the-client-id'), { ok: false, reason: 'network' });
  } finally { clearOnLine(); }

  const lib = window.google;
  window.google = undefined;
  scriptOutcome = 'error';
  try {
    assert.deepEqual(await auth.ensureToken('the-client-id'), { ok: false, reason: 'network' });
  } finally { window.google = lib; }

  location.hostname = '127.0.0.1';
  try {
    assert.deepEqual(await auth.ensureToken('the-client-id'), { ok: false, reason: 'signed_out' });
  } finally { location.hostname = 'localhost'; }
  assert.deepEqual(await auth.ensureToken(''), { ok: false, reason: 'signed_out' });
  assert.deepEqual([...auth.REASONS].sort(), ['network', 'popup_blocked', 'popup_closed', 'signed_out']);
});

/* A Drive caller, as later work orders will write one: the token in the Authorization header, and on a
   401, refused(). Handed a fake fetch, so the test decides what Google answers. */
const driveCall = async (fetchImpl) => {
  const token = auth.accessToken();
  try {
    const res = await fetchImpl('https://www.googleapis.com/drive/v3/about?fields=kind',
      { headers: { Authorization: 'Bearer ' + token } });
    if (res.status === 401) auth.refused();
    return res.status;
  } catch (e) {
    return 'network';
  }
};
const answering = (statusCode) => async (url, init) => {
  assert.ok(!url.includes('ya29.'), 'the token is never in the address');
  assert.match(init.headers.Authorization, /^Bearer ya29\./);
  return { status: statusCode };
};

await check('a Drive call answered 401 ends the session: signed out at once, no token handed out, no revoke', async () => {
  signInAs('ya29.refused');
  auth.refreshAuthChrome();
  assert.equal(status.className, 'backup-status ok');
  const revokesBefore = revoked.length;
  assert.equal(await driveCall(answering(401)), 401);
  const state = auth.authState();
  assert.equal(state.signedIn, false);
  assert.equal(state.expiresAt, null, 'no session at all, not a lapsed one');
  assert.deepEqual(state.fields, []);
  assert.equal(auth.accessToken(), null);
  assert.equal(revoked.length, revokesBefore, 'Google already refused it: nothing to revoke');
  assert.equal(status.textContent, 'Not signed in. Everything else in Portfolios works without it.',
    'refused() repaints Settings itself');
  assert.equal(button.classList.contains('hidden'), false);
});

await check('and the next tap that needs Google asks for sign-in instead of failing', async () => {
  const before = requests;
  const p = auth.ensureToken('the-client-id');
  assert.equal(requests, before + 1);
  clientConfig.callback({ access_token: 'ya29.again', expires_in: 3599, scope: SCOPE_URL });
  assert.deepEqual(await p, { ok: true, token: 'ya29.again' });
});

await check('a 403, a 500 or a network failure says nothing about the token: the session stands', async () => {
  signInAs('ya29.stands');
  for (const code of [200, 403, 404, 429, 500, 503]) {
    assert.equal(await driveCall(answering(code)), code);
    assert.equal(auth.accessToken(), 'ya29.stands', String(code));
  }
  assert.equal(await driveCall(async () => { throw new TypeError('Failed to fetch'); }), 'network');
  assert.equal(auth.accessToken(), 'ya29.stands');
});

await check('Sign out forgets the token first, revokes it at Google once, and says nothing on this device changed', async () => {
  signInAs('ya29.out');
  auth.refreshAuthChrome();
  assert.equal(outButton.classList.contains('hidden'), false, 'Sign out shows while signed in');
  assert.equal(button.classList.contains('hidden'), true);
  const before = revoked.length;
  live.textContent = '';
  assert.equal(auth.signOut(), true);
  assert.deepEqual(revoked.slice(before), ['ya29.out']);
  const state = auth.authState();
  assert.equal(state.signedIn, false);
  assert.equal(state.expiresAt, null);
  assert.deepEqual(state.fields, []);
  assert.equal(auth.accessToken(), null);
  assert.equal(status.className, 'backup-status ok');
  assert.equal(status.textContent,
    '✓ Signed out of Google. Your classes, students and folders on this device are as they were.');
  assert.equal(outButton.classList.contains('hidden'), true);
  assert.equal(button.classList.contains('hidden'), false, 'Sign in is back');
  await settleLive();
  assert.equal(live.textContent, 'Signed out of Google. Nothing on this device changed.');
});

await check('after Sign out, the next action needing Google asks Google again', async () => {
  const before = requests;
  const p = auth.ensureToken('the-client-id');
  assert.equal(requests, before + 1);
  assert.equal(auth.authState().notice, '', 'the sign-out sentence gives way to the attempt');
  clientConfig.error_callback({ type: 'popup_closed' });
  assert.deepEqual(await p, { ok: false, reason: 'popup_closed' });
});

await check('the sign-out sentence gives way to any token Google sends, and to a later lapse or refusal', () => {
  signInAs('ya29.note');
  auth.signOut();
  assert.match(auth.authState().notice, /^Signed out of Google/);
  signInAs('ya29.note2');
  assert.equal(auth.authState().notice, '');
  auth.expireNowForTesting();
  assert.match(status.textContent, /^Not signed in: the Google sign-in ended at /, 'the lapse, not the old sign-out');
  signInAs('ya29.note3');
  auth.signOut();
  signInAs('ya29.note4');
  auth.refused();
  assert.equal(status.textContent, 'Not signed in. Everything else in Portfolios works without it.');
});

await check('Sign out with no fresh token revokes nothing, and a revoke that throws still signs out', async () => {
  signInAs('ya29.lapsed');
  auth.expireNowForTesting();
  const before = revoked.length;
  auth.signOut();
  assert.equal(revoked.length, before, 'a lapsed token is left to lapse');
  assert.deepEqual(auth.authState().fields, []);

  const realRevoke = window.google.accounts.oauth2.revoke;
  window.google.accounts.oauth2.revoke = () => { throw new Error('blocked'); };
  try {
    signInAs('ya29.throws');
    assert.equal(auth.signOut(), true);
    assert.equal(auth.accessToken(), null);
    assert.deepEqual(auth.authState().fields, []);
  } finally { window.google.accounts.oauth2.revoke = realRevoke; }
});

await check('Sign out with Google\'s library not on the page loads nothing and still signs out', () => {
  const lib = window.google;
  window.google = undefined;
  const appendedBefore = appended.length;
  try {
    signInAs('ya29.nolib');
    auth.signOut();
    assert.equal(auth.accessToken(), null);
    assert.equal(appended.length, appendedBefore, 'no script appended to reach a revoke');
  } finally { window.google = lib; }
});

/* ── 4c. keyboard focus after a paint hides the pressed button (A11Y-07, 2026-12-16) ─────────── */

/* The verdict of 2026-12-16: Sign out hid itself with focus on it, and document.activeElement was <body>
   inside the open Settings dialog. Each press below starts with focus where a keyboard user's would be. */
const isBody = () => document.activeElement === body;

await check('after Sign out, focus is on Sign in, not <body>, and the page did not scroll for it', () => {
  signInAs('ya29.focus-out');
  auth.refreshAuthChrome();
  outButton.focus();
  auth.signOut();
  assert.equal(outButton.classList.contains('hidden'), true);
  assert.equal(document.activeElement, button, 'focus on #googleSignInBtn');
  assert.ok(!isBody());
  assert.deepEqual(button.focusOpts, { preventScroll: true });
});

await check('after a sign-in succeeds (in Google\'s callback, after the tap), focus is on Sign out, not <body>', async () => {
  auth.refused();
  button.focus();
  const p = auth.signIn('the-client-id');
  /* While Google's window is out Sign in is greyed, so the status line holds focus, by script only. */
  assert.equal(button.disabled, true);
  assert.equal(document.activeElement, status, 'the status line, "Waiting for Google"');
  assert.equal(status.getAttribute('tabindex'), '-1', 'focusable by script, never by Tab');
  clientConfig.callback({ access_token: 'ya29.focus-in', expires_in: 3599, scope: SCOPE_URL });
  assert.equal(await p, true);
  assert.equal(button.classList.contains('hidden'), true);
  assert.equal(document.activeElement, outButton, 'focus on #googleSignOutBtn');
  assert.ok(!isBody());
  assert.deepEqual(outButton.focusOpts, { preventScroll: true });
});

await check('a sign-in that fails gives focus back to Sign in, for the next try', async () => {
  auth.refused();
  button.focus();
  const p = auth.signIn('the-client-id');
  assert.equal(document.activeElement, status);
  clientConfig.error_callback({ type: 'popup_closed' });
  assert.equal(await p, false);
  assert.equal(document.activeElement, button);
});

await check('a lapse pushed by the hook, or a 401, with focus on Sign out: focus goes to Sign in', async () => {
  signInAs('ya29.focus-hook');
  auth.refreshAuthChrome();
  outButton.focus();
  auth.expireNowForTesting();
  assert.equal(document.activeElement, button, 'expireNowForTesting()');
  signInAs('ya29.focus-401');
  auth.refreshAuthChrome();
  outButton.focus();
  assert.equal(await driveCall(answering(401)), 401);
  assert.equal(document.activeElement, button, 'refused()');
});

await check('a paint that hides nothing moves nothing, and focus elsewhere on the page is never taken', () => {
  signInAs('ya29.focus-still');
  auth.refreshAuthChrome();
  outButton.focus();
  outButton.focusOpts = 'untouched';
  auth.refreshAuthChrome();
  assert.equal(document.activeElement, outButton);
  assert.equal(outButton.focusOpts, 'untouched', 'focus() was not called again');
  const elsewhere = element('rosterAddBtn');
  elsewhere.focus();
  auth.signOut();
  assert.equal(document.activeElement, elsewhere);
  document.activeElement = body;
  signInAs('ya29.focus-body');
  auth.signOut();
  assert.ok(isBody(), 'focus that was on <body> is left there: nothing was lost by this paint');
  document.activeElement = body;
});

await check('nothing runs on its own: no interval, no timer but the window\'s wait, no listener, no fetch in auth.js', () => {
  const src = code(read('shell/auth.js'));
  for (const api of ['setInterval', 'requestAnimationFrame', 'requestIdleCallback', 'addEventListener',
    'onvisibilitychange', 'onfocus', 'ononline', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'EventSource'])
    assert.ok(!new RegExp(`\\b${api}\\b`).test(src), api);
  /* fetch as a call: the word itself is in a sentence ("had to fetch Google's sign-in first"). */
  assert.ok(!/\bfetch\s*\(/.test(src), 'fetch(');
  /* The one timer: ask()'s wait for Google's window, started by a tap; its callback only settles. */
  const timers = src.match(/\bsetTimeout\s*\(/g) || [];
  assert.equal(timers.length, 1, 'one setTimeout');
  assert.match(src, /pendingTimer = setTimeout\(\s*\(\) => settle\(\{/);
  /* The one request for a token, in ask(); and nothing calls ensureToken() or refused() at load. */
  assert.equal((src.match(/\brequestAccessToken\s*\(/g) || []).length, 1);
  const tail = src.slice(src.lastIndexOf('export function refreshAuthChrome'));
  assert.ok(!/\b(?:ensureToken|signIn|attempt|refused)\s*\(/.test(tail.slice(tail.indexOf('{'))), 'the paint asks for nothing');
});

await check('Settings has Sign out, and shell.js calls signOut() once, from its click; nothing else does', () => {
  const html = read('index.html');
  assert.match(html, /<button class="class-action-btn hidden" type="button" id="googleSignOutBtn" data-google-sign-out>Sign out of Google<\/button>/);
  assert.match(html, /leaves your classes, students and folders on\s+this device as they were/);
  const shell = code(read('shell/shell.js'));
  const calls = shell.split('\n').filter((l) => /\bsignOut\s*\(/.test(l));
  assert.equal(calls.length, 1, calls.join(' | '));
  assert.match(calls[0], /closest\('\[data-google-sign-out\]'\)\)\s*\{\s*signOut\(\)/);
  const others = appFiles.filter((p) => /\.m?js$/.test(p) && !['shell/shell.js', 'shell/auth.js'].includes(rel(p))
    && /\b(?:signOut|expireNowForTesting)\s*\(/.test(code(readFileSync(p, 'utf8')))).map(rel);
  assert.deepEqual(others, []);
});

/* ── 5. the source: one scope string, one import, no storage, no tag ────────────────────────── */

await check('the scope string occurs exactly once in app/, and it is in shell/auth.js', () => {
  const hits = [];
  for (const f of appFiles) {
    readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      let at = line.indexOf(SCOPE_URL);
      while (at !== -1) { hits.push(`${rel(f)}:${i + 1}`); at = line.indexOf(SCOPE_URL, at + 1); }
    });
  }
  assert.equal(hits.length, 1, hits.join(', ') || 'nowhere');
  assert.ok(hits[0].startsWith('shell/auth.js:'), hits[0]);
  assert.ok(appFiles.length > 50, `${appFiles.length} files read`);
});

await check('and it is the only Google scope of any kind in app/: no openid, email or profile either', () => {
  const scopes = new Set();
  for (const f of appFiles) {
    for (const m of readFileSync(f, 'utf8').matchAll(/https:\/\/www\.googleapis\.com\/auth\/[A-Za-z0-9._-]+/g)) scopes.add(m[0]);
  }
  assert.deepEqual([...scopes], [SCOPE_URL]);
  const src = code(read('shell/auth.js'));
  /* A property named scope is only ever SCOPE: once in initTokenClient, once in authState. */
  assert.deepEqual(src.match(/[{,\s]scope\s*:\s*(?!SCOPE\b)\S+/g) || [], [], 'scope: set to something but SCOPE');
  assert.match(src, /initTokenClient\(\{[\s\S]*?scope: SCOPE,/);
  assert.equal((src.match(/initTokenClient\(/g) || []).length, 1, 'one call site');
  assert.ok(!/['"`](?:openid|email|profile)\b/.test(src), 'no openid/email/profile string in auth.js');
});

await check('shell/auth.js imports live-region.js and nothing else; google-config.js imports nothing', () => {
  const imports = (s) => [...code(s).matchAll(/\bimport\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]/g)]
    .map((m) => m[1] || m[2]);
  assert.deepEqual(imports(read('shell/auth.js')), ['./live-region.js']);
  assert.deepEqual(imports(read('shell/google-config.js')), []);
});

await check('the token touches no storage: no localStorage, sessionStorage, IndexedDB, Cache Storage or cookie in auth.js', () => {
  const src = code(read('shell/auth.js'));
  for (const api of ['localStorage', 'sessionStorage', 'indexedDB', 'caches', 'cookie', 'setPref', 'store'])
    assert.ok(!new RegExp(`\\b${api}\\b`).test(src), api);
});

await check('no client secret and no refresh token is used anywhere in app/ outside vendor/', () => {
  const found = [];
  for (const f of appFiles.filter((p) => !rel(p).startsWith('vendor/'))) {
    if (/\b(?:client_secret|refresh_token|clientSecret)\b/.test(code(readFileSync(f, 'utf8')))) found.push(rel(f));
  }
  assert.deepEqual(found, []);
});

await check('Google\'s sign-in script is no <script> tag in the app, and not on the service worker\'s list', () => {
  assert.ok(!code(read('index.html')).includes('accounts.google.com'), 'index.html names accounts.google.com');
  const sw = read('sw.js');
  const shell = sw.slice(sw.indexOf('const SHELL = ['), sw.indexOf('];', sw.indexOf('const SHELL = [')));
  assert.ok(!/https?:|accounts\.google|gsi/.test(shell), 'another origin, or Google\'s script, on SHELL');
  assert.ok(shell.includes("'./shell/auth.js'") && shell.includes("'./shell/google-config.js'"));
  /* Outside the localhost-only spikes, the address is written once, in auth.js. */
  const users = appFiles.filter((p) => !rel(p).startsWith('spike/') && code(readFileSync(p, 'utf8')).includes(GIS)).map(rel);
  assert.deepEqual(users, ['shell/auth.js']);
});

await check('nothing signs in by itself: shell.js calls signIn() once, from the Sign in button\'s click, and nothing else calls it', () => {
  const shell = code(read('shell/shell.js'));
  const calls = shell.split('\n').filter((l) => /\bsignIn\s*\(/.test(l));
  assert.equal(calls.length, 1, calls.join(' | '));
  assert.match(calls[0], /closest\('\[data-google-sign-in\]'\)\)\s*\{\s*signIn\(CLIENT_ID\)/);
  const others = appFiles.filter((p) => /\.m?js$/.test(p) && !['shell/shell.js', 'shell/auth.js'].includes(rel(p))
    && /\bsignIn\s*\(/.test(code(readFileSync(p, 'utf8')))).map(rel);
  assert.deepEqual(others, []);
});

await check('Settings has the Google section: the status line and the one Sign in button', () => {
  const html = read('index.html');
  assert.ok(!html.includes('Google sign-in will be here'), 'the placeholder is gone');
  assert.match(html, /<p class="backup-last" id="googleStatus"><\/p>/);
  assert.match(html, /<button class="class-action-btn primary" type="button" id="googleSignInBtn" data-google-sign-in>Sign in with Google<\/button>/);
});

await check('google-config.js holds the client id and project number, and a slot for the Picker key', async () => {
  const cfg = await import('../../app/shell/google-config.js');
  assert.match(cfg.CLIENT_ID, /^\d{12}-[a-z0-9]+\.apps\.googleusercontent\.com$/);
  assert.ok(cfg.CLIENT_ID.startsWith(cfg.PROJECT_NUMBER + '-'), 'the project number is the client id\'s prefix');
  /* A string, not '' only: the owner pastes the key in by hand (WO-2.3), and that must not fail here. */
  assert.equal(typeof cfg.PICKER_API_KEY, 'string');
});

/* Let announce()'s deferred writes run before the summary. */
await new Promise((r) => setTimeout(r, 50));
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;

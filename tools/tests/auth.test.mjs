/* Google sign-in (WO-2.1), held without a browser: what app/shell/auth.js may do, and what it may never
   do. Lifted in spirit from Planbook's tools/verify/drive-sign-in.mjs, re-expressed as plain node:assert
   against the module and a grep over app/, because this repo has no headless browser.

   WHAT A GREEN HERE DOES NOT MEAN. No test can be handed a real Google token, open Google's window or
   read the consent screen. Those are TESTING.md § WO-2.1's hand-run lines. What this proves is the shape
   around them: the host flag, the three-field copy, the refused foreign scope, the one scope string, that
   the token never reaches storage or a state object, that Google's script is loaded only by a tap, and
   what Sign in says when Google cannot be reached.

   The module runs against a stand-in page installed on globalThis before it is imported: `location`,
   `window`, and a `document` with the Settings section's two elements, the live region and a <head> that
   records what is appended to it.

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
  return {
    id, textContent: '', className: '', disabled: false,
    classList: {
      toggle: (c, on) => { if (on) classes.add(c); else classes.delete(c); },
      contains: (c) => classes.has(c),
    },
  };
}
const status = element('googleStatus');
const button = element('googleSignInBtn');
const live = element('srLive');
/* What a tap appends to <head>, and what happens to it: 'error' fires the script's onerror (no network),
   'none' leaves it pending. */
const appended = [];
let scriptOutcome = 'error';

globalThis.location = { hostname: 'localhost' };
globalThis.window = {};
globalThis.document = {
  getElementById: (id) => ({ googleStatus: status, googleSignInBtn: button, srLive: live })[id] || null,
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

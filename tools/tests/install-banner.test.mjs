/* The install warning (WO-1.4): when it shows, that "Not now" brings it back, and that the markup says
   what the work order asks it to say, in the place the style book puts a banner.

   Runs app/shell/install-banner.js against an in-memory localStorage and a two-element stand-in for
   the page, installed on globalThis before the module is imported.

   Run:  node tools/tests/install-banner.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
};

/* The page: the banner, its classes, and which element has focus. matchMedia and navigator.standalone
   are the two install signals the module reads. */
const env = { standalone: false, iosStandalone: undefined };
const banner = {
  classes: new Set(['install-banner', 'hidden']),
  classList: { toggle: (c, on) => { if (on) banner.classes.add(c); else banner.classes.delete(c); } },
  contains: () => false,
};
globalThis.window = {
  matchMedia: (q) => ({ matches: q === '(display-mode: standalone)' && env.standalone }),
  get navigator() { return { standalone: env.iosStandalone }; },
};
globalThis.document = {
  activeElement: null,
  getElementById: (id) => (id === 'installBanner' ? banner : id === 'srLive' ? { textContent: '' } : null),
  querySelector: () => null,
};

const { shouldShowBanner, isInstalled, refreshInstallBanner, dismissInstallBanner, RETURN_AFTER_MS } =
  await import('../../app/shell/install-banner.js');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1765000000000;
const shown = () => !banner.classes.has('hidden');

check('the return interval is under half the ~7-day eviction window', () => {
  assert.equal(RETURN_AFTER_MS, 3 * DAY);
  assert.ok(RETURN_AFTER_MS < 3.5 * DAY);
});

check('installed: never shown, dismissed or not', () => {
  assert.equal(shouldShowBanner({ installed: true, dismissedAt: 0, now: NOW }), false);
  assert.equal(shouldShowBanner({ installed: true, dismissedAt: NOW - 10 * DAY, now: NOW }), false);
});

check('uninstalled and never dismissed: shown', () => {
  assert.equal(shouldShowBanner({ installed: false, dismissedAt: 0, now: NOW }), true);
});

check('dismissed: hidden for three days, then it returns', () => {
  assert.equal(shouldShowBanner({ installed: false, dismissedAt: NOW - 60 * 1000, now: NOW }), false);
  assert.equal(shouldShowBanner({ installed: false, dismissedAt: NOW - 3 * DAY + 1, now: NOW }), false);
  assert.equal(shouldShowBanner({ installed: false, dismissedAt: NOW - 3 * DAY, now: NOW }), true);
  assert.equal(shouldShowBanner({ installed: false, dismissedAt: NOW - 30 * DAY, now: NOW }), true);
});

check('a dismissal dated in the future (a clock set wrong) does not snooze it', () => {
  assert.equal(shouldShowBanner({ installed: false, dismissedAt: NOW + DAY, now: NOW }), true);
});

check('detection: display-mode standalone, or iOS navigator.standalone, and nothing else', () => {
  env.standalone = false; env.iosStandalone = undefined;
  assert.equal(isInstalled(), false);
  env.standalone = true;
  assert.equal(isInstalled(), true);
  env.standalone = false; env.iosStandalone = true;
  assert.equal(isInstalled(), true);
  env.iosStandalone = false;
  assert.equal(isInstalled(), false);
});

check('in the page: shown uninstalled, hidden installed, hidden after Not now, back after three days', () => {
  store.clear();
  env.standalone = false; env.iosStandalone = undefined;
  refreshInstallBanner();
  assert.equal(shown(), true, 'uninstalled, never dismissed');

  env.standalone = true;
  refreshInstallBanner();
  assert.equal(shown(), false, 'installed');
  env.standalone = false;
  refreshInstallBanner();

  const realNow = Date.now;
  try {
    Date.now = () => NOW;
    dismissInstallBanner();
    assert.equal(shown(), false, 'just dismissed');
    assert.equal(store.get('portfolios_installBannerDismissedAt'), String(NOW));
    Date.now = () => NOW + 2 * DAY;
    refreshInstallBanner();
    assert.equal(shown(), false, 'two days later');
    Date.now = () => NOW + 3 * DAY;
    refreshInstallBanner();
    assert.equal(shown(), true, 'three days later');
  } finally { Date.now = realNow; }
});

/* ── the markup ───────────────────────────────────────────────────────────────────────────── */

const html = readFileSync(join(REPO, 'app', 'index.html'), 'utf8');
const code = html.replace(/<!--[\s\S]*?-->/g, '');
const aside = (/<aside class="install-banner hidden" id="installBanner"[\s\S]*?<\/aside>/.exec(code) || [''])[0];
const words = aside.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

check('the banner ships hidden, between the header and main (BANNER-03, LAYOUT-01)', () => {
  assert.ok(aside, 'no <aside class="install-banner hidden" id="installBanner">');
  const at = code.indexOf(aside);
  assert.ok(code.lastIndexOf('</header>', at) !== -1 && code.indexOf('<main', at) > at);
  /* Nothing between the header and it but the read-only strip (WO-1.16): a mode strip goes before a
     caution (BANNER-03), and it is the only one. */
  const between = code.slice(code.indexOf('</header>') + 9, at)
    .replace(/<aside class="presentation-strip hidden" id="editStrip"[\s\S]*?<\/aside>/, '');
  assert.equal(between.trim(), '');
});

check('it says what can be lost, why, and how to install on the iPad and the laptop', () => {
  assert.match(words, /not installed/);
  assert.match(words, /erases/);
  assert.match(words, /week/);
  assert.match(words, /folder/);
  assert.match(words, /Share/);
  assert.match(words, /Add to Home Screen/);
  assert.match(words, /Chrome or Edge/);
  assert.match(words, /install icon/);
});

check('Not now is a real button wired by data-install-dismiss', () => {
  assert.match(aside, /<button class="install-banner-btn" type="button" data-install-dismiss>Not now<\/button>/);
});

if (failures) { console.log(`${failures} failed`); process.exitCode = 1; }

/* `portfolios_` keys hold UI preferences and nothing else (WO-1.3): app/shell/prefs.js refuses an
   undeclared key and a value its key does not allow, and no other file under app/ names
   localStorage.

   Runs against an in-memory stand-in for localStorage, installed on globalThis before prefs.js is
   imported. The class ids and names here are fictional.

   Run:  node tools/tests/prefs.test.mjs */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const store = new Map();
const fake = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
  clear: () => store.clear(),
  key: (i) => [...store.keys()][i] ?? null,
  get length() { return store.size; },
};
Object.defineProperty(globalThis, 'localStorage', { value: fake, configurable: true, writable: true });

const { PREFIX, PREFS, getPref, setPref } = await import('../../app/shell/prefs.js');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};
/* The refusals log on purpose; keep the test output to the verdicts. */
const quiet = (fn) => { const e = console.error; console.error = () => {}; try { return fn(); } finally { console.error = e; } };

check('the prefix is portfolios_ and the whitelist is the five UI preferences', () => {
  assert.equal(PREFIX, 'portfolios_');
  assert.deepEqual(Object.keys(PREFS).sort(),
    ['installBannerDismissedAt', 'lastBackupAt', 'openClassId', 'openScreen', 'openYear']);
});

check('the last-backup times are year labels and whole timestamps, and nothing else (WO-1.7)', () => {
  store.clear();
  assert.deepEqual(getPref('lastBackupAt'), {});
  assert.ok(Object.isFrozen(getPref('lastBackupAt')), 'the default cannot be changed through a read');
  const times = { '2026-2027': 1765720800000, '2027-2028': 0 };
  assert.equal(setPref('lastBackupAt', times), true);
  assert.deepEqual(getPref('lastBackupAt'), times);
  assert.equal(store.get('portfolios_lastBackupAt'), JSON.stringify(times));
  store.clear();
  quiet(() => {
    assert.equal(setPref('lastBackupAt', 1765720800000), false);
    assert.equal(setPref('lastBackupAt', [1765720800000]), false);
    assert.equal(setPref('lastBackupAt', null), false);
    assert.equal(setPref('lastBackupAt', { 'Test Student': 1765720800000 }), false);
    assert.equal(setPref('lastBackupAt', { '2026-2028': 1 }), false);
    assert.equal(setPref('lastBackupAt', { '2026-2027': 'Test Student' }), false);
    assert.equal(setPref('lastBackupAt', { '2026-2027': -1 }), false);
    assert.equal(setPref('lastBackupAt', { '2026-2027': 1.5 }), false);
    assert.equal(setPref('lastBackupAt', { '2026-2027': { students: ['Test Student'] } }), false);
    const many = {};
    for (let y = 2000; y < 2051; y++) many[y + '-' + (y + 1)] = 1;
    assert.equal(setPref('lastBackupAt', many), false);
  });
  assert.equal(store.size, 0);
  store.set('portfolios_lastBackupAt', JSON.stringify({ 'Test block 1': 5 }));
  assert.deepEqual(getPref('lastBackupAt'), {});
});

check('the open year is a school-year label and nothing else (WO-1.6)', () => {
  store.clear();
  assert.equal(getPref('openYear'), '');
  assert.equal(setPref('openYear', '2026-2027'), true);
  assert.equal(getPref('openYear'), '2026-2027');
  assert.equal(store.get('portfolios_openYear'), '"2026-2027"');
  store.clear();
  quiet(() => {
    assert.equal(setPref('openYear', '2026-2028'), false);
    assert.equal(setPref('openYear', '2026-27'), false);
    assert.equal(setPref('openYear', 'Test Student'), false);
    assert.equal(setPref('openYear', { year: '2026-2027', classes: [] }), false);
  });
  assert.equal(store.size, 0);
  store.set('portfolios_openYear', JSON.stringify('Test block 1'));
  assert.equal(getPref('openYear'), '');
});

check('defaults when nothing is stored', () => {
  store.clear();
  assert.equal(getPref('openClassId'), '');
  assert.equal(getPref('openScreen'), '');
  assert.equal(getPref('installBannerDismissedAt'), 0);
});

check('a declared key and an allowed value are written under the prefix', () => {
  store.clear();
  assert.equal(setPref('openClassId', 'c_test1'), true);
  assert.equal(setPref('openScreen', 'roster'), true);
  assert.equal(getPref('openClassId'), 'c_test1');
  assert.equal(getPref('openScreen'), 'roster');
  assert.deepEqual([...store.keys()].sort(), ['portfolios_openClassId', 'portfolios_openScreen']);
});

check('an undeclared key is refused and nothing is written', () => {
  store.clear();
  quiet(() => {
    assert.equal(setPref('roster', [{ first: 'Test', last: 'Student' }]), false);
    assert.equal(setPref('students', 'anything'), false);
    assert.equal(setPref('folderId', '1AbC'), false);
  });
  assert.equal(store.size, 0);
  assert.equal(getPref('roster'), undefined);
});

check('a class NAME is refused where a class id belongs', () => {
  store.clear();
  quiet(() => {
    assert.equal(setPref('openClassId', 'Test block 1'), false);
    assert.equal(setPref('openClassId', { id: 'c_test1', name: 'Test block 1' }), false);
    assert.equal(setPref('openClassId', 'c_has a space'), false);
  });
  assert.equal(store.size, 0);
});

check('a screen that is not one of the four is refused', () => {
  store.clear();
  quiet(() => {
    assert.equal(setPref('openScreen', 'printView'), false);
    assert.equal(setPref('openScreen', 'Test Student'), false);
  });
  assert.equal(store.size, 0);
});

check('the install-banner dismissal is a whole timestamp and nothing else (WO-1.4)', () => {
  store.clear();
  assert.equal(setPref('installBannerDismissedAt', 1765000000000), true);
  assert.equal(getPref('installBannerDismissedAt'), 1765000000000);
  assert.equal(store.get('portfolios_installBannerDismissedAt'), '1765000000000');
  store.clear();
  quiet(() => {
    assert.equal(setPref('installBannerDismissedAt', 'Test Student'), false);
    assert.equal(setPref('installBannerDismissedAt', -1), false);
    assert.equal(setPref('installBannerDismissedAt', 1.5), false);
    assert.equal(setPref('installBannerDismissedAt', { at: 1 }), false);
  });
  assert.equal(store.size, 0);
  store.set('portfolios_installBannerDismissedAt', JSON.stringify('Test block 1'));
  assert.equal(getPref('installBannerDismissedAt'), 0);
});

check('a stored value the key does not allow reads as the default', () => {
  store.clear();
  store.set('portfolios_openClassId', JSON.stringify('Test block 1'));
  store.set('portfolios_openScreen', '{not json');
  assert.equal(getPref('openClassId'), '');
  assert.equal(getPref('openScreen'), '');
});

check('a localStorage that throws degrades to the default (Safari private mode)', () => {
  const real = globalThis.localStorage;
  globalThis.localStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  try {
    assert.equal(getPref('openScreen'), '');
    assert.equal(setPref('openScreen', 'file'), false);
  } finally { globalThis.localStorage = real; }
});

/* Every .js/.mjs/.html under app/ except the vendored libraries, as [path relative to app/, code
   with its comments removed]. Comments may name localStorage; only code is judged. */
function appCode() {
  const out = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir)) {
      const p = join(dir, e);
      if (statSync(p).isDirectory()) { if (e !== 'vendor') walk(p); continue; }
      if (!/\.(m?js|html)$/.test(e)) continue;
      const code = readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '')
        .split('\n').map((l) => l.replace(/(^|[^:])\/\/.*$/, '$1')).join('\n');
      out.push([relative(join(REPO, 'app'), p).split(sep).join('/'), code]);
    }
  };
  walk(join(REPO, 'app'));
  return out;
}

check('no file under app/ but shell/prefs.js names localStorage (the spikes aside)', () => {
  /* app/spike/ holds Phase 0's throwaway Google test pages. They keep the values typed into them
     under their own `pfspike:` prefix, never a `portfolios_` key, and the next check holds them
     to that. Everything that is the app goes through prefs.js. */
  const offenders = appCode()
    .filter(([rel, code]) => rel !== 'shell/prefs.js' && !rel.startsWith('spike/')
      && /localStorage|sessionStorage/.test(code))
    .map(([rel]) => rel);
  assert.deepEqual(offenders, []);
});

check('no file under app/ but shell/prefs.js writes the portfolios_ prefix', () => {
  const offenders = appCode()
    .filter(([rel, code]) => rel !== 'shell/prefs.js' && /portfolios_/.test(code))
    .map(([rel]) => rel);
  assert.deepEqual(offenders, []);
});

if (failures) { console.log(`${failures} failed`); process.exitCode = 1; }

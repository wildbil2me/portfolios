/* The Picker (WO-2.3), held without a browser: app/shell/picker.js's pickFolders() and the Roster screen's
   Set up folders dialog in app/shell/roster.js.

   WHAT A GREEN HERE DOES NOT MEAN. No test can open Google's real Picker, sign in or Shift-click a range
   of real folders: those are TESTING.md § WO-2.3's hand-run lines. What this proves is everything around
   them, against a stand-in of Google's Picker API that records every builder call: an empty key's slot
   answers `no_key` with no script loaded (not the Picker's, not sign-in's); ensureToken() is reached before
   pickFolders() awaits anything; each way of not getting a token is named; the loader is fetched on first
   use only, once, and again after a failure; the view is folders only, in list view, with folder
   selection and multi-select on; only folders come back from a pick; Cancel is `cancelled`; and the
   dialog's words and rows. And that the pick writes nothing: since WO-2.4 the dialog saves, but only its
   Save does, read from the code (tools/tests/folder-setup.test.mjs holds the save itself).

   NO KEY IS USED HERE. The tests hand pickFolders() a stand-in key ('test-picker-key') through its
   options; the served file's key is never read, printed or compared.

   Run:  node tools/tests/picker.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = join(REPO, 'app');
const read = (r) => readFileSync(join(APP, r), 'utf8');
/* Comments out, crudely: block and HTML comments, and // comments that are not part of a URL. */
const code = (src) => src
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');

const FOLDER = 'application/vnd.google-apps.folder';
const LOADER = 'https://apis.google.com/js/api.js';
const KEY = 'test-picker-key';
const TOKEN = 'not-a-real-token';

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

/* ── the stand-in page ──────────────────────────────────────────────────────────────────────── */

class FakeElement {
  constructor(tag, id) {
    this.tagName = tag; this.id = id || ''; this.ownText = ''; this.disabled = false;
    this.children = []; this.attrs = {}; this.title = '';
    this.classes = new Set();
    const self = this;
    this.classList = {
      add: (c) => self.classes.add(c), remove: (c) => self.classes.delete(c),
      contains: (c) => self.classes.has(c),
      toggle: (c, on) => { const want = on === undefined ? !self.classes.has(c) : !!on; if (want) self.classes.add(c); else self.classes.delete(c); return want; },
    };
  }
  get textContent() { return this.ownText; }
  set textContent(v) { this.ownText = String(v); this.children = []; }
  get className() { return [...this.classes].join(' '); }
  set className(v) { this.classes = new Set(String(v).split(/\s+/).filter(Boolean)); }
  append(...kids) { for (const k of kids) this.children.push(k); }
  focus() { document.activeElement = this; }
  remove() { this.removed = true; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  addEventListener() {}
  removeEventListener() {}
  querySelector() { return null; }
  querySelectorAll() { return []; }
}

const IDS = ['folderSetupModal', 'folderSetupTitle', 'folderSetupLead', 'folderSetupCounts', 'folderSetupPlan',
  'folderSetupError', 'folderSetupSaveBtn', 'folderSetupCancelBtn', 'srLive'];
const els = {};
for (const id of IDS) els[id] = new FakeElement('div', id);
els.folderSetupModal.classList.add('hidden');
els.folderSetupPlan.classList.add('hidden');

/* What is appended to <head>, and what happens to it: 'error' fires onerror (no network), 'load' puts a
   stand-in gapi on window and fires onload, 'none' leaves it pending. */
const appended = [];
let scriptOutcome = 'error';

globalThis.location = { hostname: 'localhost' };
globalThis.window = {};
globalThis.document = {
  activeElement: null,
  body: new FakeElement('body'),
  getElementById: (id) => els[id] || null,
  createElement: (tag) => new FakeElement(tag),
  querySelector: () => null,
  addEventListener: () => {},
  head: {
    appendChild: (el) => {
      appended.push(el);
      if (scriptOutcome === 'error') queueMicrotask(() => el.onerror && el.onerror());
      if (scriptOutcome === 'load') queueMicrotask(() => { window.gapi = fakeGapi; el.onload && el.onload(); });
    },
  },
};
/* Node has a navigator of its own; this one can be offline. */
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true, writable: true });
/* live-region.js writes a moment later; that timer must not hold the test open. */
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...rest) => { const t = realSetTimeout(fn, ms, ...rest); t.unref(); return t; };

/* ── a stand-in of Google's Picker API, recording every call ───────────────────────────────── */

const calls = { load: [], views: [], builders: [] };
let builderThrows = false;
function fakePickerApi() {
  class DocsView {
    constructor(viewId) { this.rec = { viewId }; calls.views.push(this.rec); }
    setIncludeFolders(v) { this.rec.includeFolders = v; return this; }
    setSelectFolderEnabled(v) { this.rec.selectFolder = v; return this; }
    setMimeTypes(v) { this.rec.mimeTypes = v; return this; }
    setMode(v) { this.rec.mode = v; return this; }
  }
  class PickerBuilder {
    constructor() { this.rec = { views: [], features: [] }; calls.builders.push(this.rec); }
    addView(v) { this.rec.views.push(v.rec); return this; }
    enableFeature(f) { this.rec.features.push(f); return this; }
    setSelectableMimeTypes(v) { this.rec.selectable = v; return this; }
    setOAuthToken(t) { this.rec.token = t; return this; }
    setDeveloperKey(k) { this.rec.key = k; return this; }
    setAppId(a) { this.rec.appId = a; return this; }
    setTitle(t) { this.rec.title = t; return this; }
    setCallback(cb) { this.rec.callback = cb; return this; }
    build() {
      if (builderThrows) throw new TypeError('not a function');
      const rec = this.rec;
      return { setVisible(v) { rec.visible = v; }, dispose() { rec.disposed = true; } };
    }
  }
  return {
    DocsView, PickerBuilder,
    ViewId: { FOLDERS: 'folders', DOCS: 'all' },
    DocsViewMode: { GRID: 'grid', LIST: 'list' },
    Feature: { MULTISELECT_ENABLED: 'multiselectEnabled' },
    Action: { PICKED: 'picked', CANCEL: 'cancel', LOADED: 'loaded' },
    Response: { ACTION: 'action', DOCUMENTS: 'docs' },
  };
}
const fakeGapi = {
  load(name, cfg) {
    calls.load.push(name);
    window.google = Object.assign(window.google || {}, { picker: fakePickerApi() });
    queueMicrotask(() => cfg.callback());
  },
};

const picker = await import('../../app/shell/picker.js');
const roster = await import('../../app/shell/roster.js');

const tokenOk = () => Promise.resolve({ ok: true, token: TOKEN });
const opts = (more) => Object.assign({ apiKey: KEY, appId: '123456789012', clientId: 'cid', ensureToken: tokenOk }, more);
const tick = () => new Promise((r) => realSetTimeout(r, 0));
const lastBuilder = () => calls.builders[calls.builders.length - 1];

/* ── 1. the empty slot ──────────────────────────────────────────────────────────────────────── */

await check('importing the modules loads nothing: no script appended', () => {
  assert.equal(appended.length, 0);
});

await check('with the key empty, pickFolders() answers no_key, asks for no token and loads no script at all', async () => {
  let asked = 0;
  for (const apiKey of ['', '   ', undefined, null]) {
    const out = await picker.pickFolders(opts({ apiKey, ensureToken: () => { asked++; return tokenOk(); } }));
    assert.deepEqual(out, { ok: false, reason: 'no_key' }, String(apiKey));
  }
  const out = await picker.pickFolders(opts({ appId: '', ensureToken: () => { asked++; return tokenOk(); } }));
  assert.deepEqual(out, { ok: false, reason: 'no_key' }, 'no project number is not set up either');
  assert.equal(asked, 0, 'ensureToken() was not called');
  assert.equal(appended.length, 0, 'no script element appended');
});

await check('and through the REAL ensureToken(): an empty key still appends no script (not even Google sign-in\'s)', async () => {
  const out = await picker.pickFolders({ apiKey: '' });
  assert.deepEqual(out, { ok: false, reason: 'no_key' });
  assert.equal(appended.length, 0);
});

/* ── 2. the token ───────────────────────────────────────────────────────────────────────────── */

await check('ensureToken() is called before pickFolders() awaits anything (so a sign-in window opens inside the tap)', () => {
  let called = false;
  let handed = null;
  picker.pickFolders(opts({ ensureToken: (cid) => { called = true; handed = cid; return new Promise(() => {}); } }));
  assert.equal(called, true, 'called synchronously, in the same call stack as the tap');
  assert.equal(handed, 'cid', 'the client id is handed in');
});

await check('each way of not getting a token is named, and no Picker script is loaded for any of them', async () => {
  const cases = [
    [{ ok: false, reason: 'signed_out' }, { ok: false, reason: 'not_signed_in', signIn: 'signed_out' }],
    [{ ok: false, reason: 'popup_closed' }, { ok: false, reason: 'not_signed_in', signIn: 'popup_closed' }],
    [{ ok: false, reason: 'popup_blocked' }, { ok: false, reason: 'not_signed_in', signIn: 'popup_blocked' }],
    [{ ok: false, reason: 'network' }, { ok: false, reason: 'network' }],
    [{ ok: true, token: '' }, { ok: false, reason: 'not_signed_in', signIn: 'signed_out' }],
    [null, { ok: false, reason: 'not_signed_in', signIn: 'signed_out' }],
  ];
  for (const [answer, want] of cases) {
    assert.deepEqual(await picker.pickFolders(opts({ ensureToken: () => Promise.resolve(answer) })), want, JSON.stringify(answer));
  }
  const thrown = await picker.pickFolders(opts({ ensureToken: () => Promise.reject(new Error('boom')) }));
  assert.deepEqual(thrown, { ok: false, reason: 'not_signed_in', signIn: 'signed_out' }, 'it never throws');
  assert.equal(appended.length, 0);
});

await check('every reason pickFolders() can answer is one of the four the work order names', () => {
  assert.deepEqual([...picker.PICKER_REASONS], ['cancelled', 'no_key', 'not_signed_in', 'network']);
});

/* ── 3. the script, on first use ────────────────────────────────────────────────────────────── */

await check('offline, with a token: network, and nothing fetched', async () => {
  navigator.onLine = false;
  try {
    assert.deepEqual(await picker.pickFolders(opts()), { ok: false, reason: 'network' });
    assert.equal(appended.length, 0);
  } finally { navigator.onLine = true; }
});

await check('Google\'s loader that does not load: network, its element taken back out, and the next tap tries again', async () => {
  scriptOutcome = 'error';
  assert.deepEqual(await picker.pickFolders(opts()), { ok: false, reason: 'network' });
  assert.equal(appended.length, 1);
  assert.equal(appended[0].src, LOADER, 'the loader is the constant address, nothing added');
  assert.equal(appended[0].removed, true);
  assert.deepEqual(await picker.pickFolders(opts()), { ok: false, reason: 'network' });
  assert.equal(appended.length, 2, 'tried again rather than held to the first answer');
});

/* ── 4. the Picker ──────────────────────────────────────────────────────────────────────────── */

let pending;
await check('the first tap that gets a token loads the loader once, then gapi.load(\'picker\'), and opens the Picker', async () => {
  scriptOutcome = 'load';
  pending = picker.pickFolders(opts());
  for (let i = 0; i < 5; i++) await tick();
  assert.equal(appended.length, 3);
  assert.equal(appended[2].src, LOADER);
  assert.deepEqual(calls.load, ['picker']);
  assert.equal(calls.builders.length, 1);
  assert.equal(lastBuilder().visible, true, 'setVisible(true)');
});

await check('the view: folders only, in list view, with folder selection on', () => {
  const b = lastBuilder();
  assert.equal(b.views.length, 1, 'one view');
  const v = b.views[0];
  assert.equal(v.viewId, 'folders', 'ViewId.FOLDERS');
  assert.equal(v.includeFolders, true);
  assert.equal(v.selectFolder, true, 'setSelectFolderEnabled(true)');
  assert.equal(v.mimeTypes, FOLDER, 'the folder MIME type and no other');
  assert.equal(v.mode, 'list', 'DocsViewMode.LIST');
});

await check('the builder: multi-select on, only folders selectable, the token, the key, the project number', () => {
  const b = lastBuilder();
  assert.deepEqual(b.features, ['multiselectEnabled']);
  assert.equal(b.selectable, FOLDER);
  assert.equal(b.token, TOKEN, 'setOAuthToken() is handed the token ensureToken() gave');
  assert.equal(b.key, KEY, 'setDeveloperKey() is handed the key');
  assert.equal(b.appId, '123456789012', 'setAppId() is handed the project number');
  assert.equal(typeof b.callback, 'function');
});

await check('Google\'s `loaded` settles nothing; `picked` returns every folder in the range, in order, and no document', async () => {
  const b = lastBuilder();
  let settled = false;
  pending.then(() => { settled = true; });
  b.callback({ action: 'loaded' });
  await tick();
  assert.equal(settled, false);
  const range = Array.from({ length: 30 }, (_, i) => ({ id: 'f' + i, name: 'Folder ' + i, mimeType: FOLDER }));
  b.callback({
    action: 'picked',
    docs: [
      ...range.slice(0, 15),
      { id: 'd1', name: 'A worksheet', mimeType: 'application/vnd.google-apps.document' },
      { id: 's1', name: 'A shortcut', mimeType: 'application/vnd.google-apps.shortcut' },
      ...range.slice(15),
      { id: 'f3', name: 'Folder 3', mimeType: FOLDER },
    ],
  });
  const out = await pending;
  assert.equal(out.ok, true);
  assert.equal(out.folders.length, 30, 'the count equals the folders selected');
  assert.deepEqual(out.folders, range.map(({ id, name }) => ({ id, name })), 'id and name only, each once');
  assert.equal(b.disposed, true, 'the Picker\'s frame is taken back out');
});

await check('a second tap uses the Picker already loaded: no script appended, no second gapi.load', async () => {
  const p = picker.pickFolders(opts());
  for (let i = 0; i < 3; i++) await tick();
  assert.equal(appended.length, 3);
  assert.deepEqual(calls.load, ['picker']);
  lastBuilder().callback({ action: 'cancel' });
  assert.deepEqual(await p, { ok: false, reason: 'cancelled' });
});

await check('Cancel answers `cancelled`, and a later answer from Google changes nothing', async () => {
  const p = picker.pickFolders(opts());
  for (let i = 0; i < 3; i++) await tick();
  const b = lastBuilder();
  b.callback({ action: 'cancel' });
  b.callback({ action: 'picked', docs: [{ id: 'x', name: 'x', mimeType: FOLDER }] });
  assert.deepEqual(await p, { ok: false, reason: 'cancelled' });
});

await check('a Select of only documents comes back ok with no folders (not as a cancel)', async () => {
  const p = picker.pickFolders(opts());
  for (let i = 0; i < 3; i++) await tick();
  lastBuilder().callback({ action: 'picked', docs: [{ id: 'd', name: 'Doc', mimeType: 'application/pdf' }] });
  assert.deepEqual(await p, { ok: true, folders: [] });
});

await check('a Picker that cannot be built answers network rather than throwing', async () => {
  builderThrows = true;
  try {
    assert.deepEqual(await picker.pickFolders(opts()), { ok: false, reason: 'network' });
  } finally { builderThrows = false; }
});

await check('one folder (WO-2.5): multi-select off, its own constant title, beforeShow() just before the Picker is shown, and one folder back', async () => {
  const order = [];
  const p = picker.pickFolders(opts({ single: true, beforeShow: () => order.push(['beforeShow', lastBuilder().visible]) }));
  for (let i = 0; i < 3; i++) await tick();
  const b = lastBuilder();
  assert.deepEqual(b.features, [], 'no MULTISELECT_ENABLED');
  assert.equal(b.selectable, FOLDER);
  assert.equal(b.views[0].viewId, 'folders');
  assert.equal(b.title, 'Choose the student’s folder', 'a constant: Google puts the title in its frame\'s address');
  assert.deepEqual(order, [['beforeShow', undefined]], 'called once, before setVisible(true)');
  assert.equal(b.visible, true);
  b.callback({ action: 'picked', docs: [{ id: 'f1', name: 'One', mimeType: FOLDER }, { id: 'f2', name: 'Two', mimeType: FOLDER }] });
  assert.deepEqual(await p, { ok: true, folders: [{ id: 'f1', name: 'One' }] }, 'one folder at most');
  /* The range pick is unchanged: multi-select on, its own title. */
  const q = picker.pickFolders(opts());
  for (let i = 0; i < 3; i++) await tick();
  assert.deepEqual(lastBuilder().features, ['multiselectEnabled']);
  assert.equal(lastBuilder().title, 'Choose the student folders');
  lastBuilder().callback({ action: 'cancel' });
  await q;
});

await check('beforeShow() is never called when no Picker is shown: no key, no token, offline', async () => {
  let shown = 0;
  const beforeShow = () => { shown++; };
  assert.deepEqual(await picker.pickFolders(opts({ single: true, beforeShow, apiKey: '' })), { ok: false, reason: 'no_key' });
  assert.equal((await picker.pickFolders(opts({ single: true, beforeShow, ensureToken: () => Promise.resolve({ ok: false, reason: 'popup_closed' }) }))).reason, 'not_signed_in');
  navigator.onLine = false;
  try {
    assert.deepEqual(await picker.pickFolders(opts({ single: true, beforeShow })), { ok: false, reason: 'network' });
  } finally { navigator.onLine = true; }
  assert.equal(shown, 0);
});

await check('foldersFrom(): folders only, an id required, each id once, a missing name as empty', () => {
  assert.deepEqual(picker.foldersFrom(null), []);
  assert.deepEqual(picker.foldersFrom([
    { id: 'a', name: 'A', mimeType: FOLDER, url: 'https://drive.google.com/x', sizeBytes: 3 },
    { id: '', name: 'no id', mimeType: FOLDER },
    { id: 'b', mimeType: FOLDER },
    { id: 'a', name: 'A again', mimeType: FOLDER },
    { id: 'c', name: 'C', mimeType: 'application/vnd.google-apps.spreadsheet' },
    null,
  ]), [{ id: 'a', name: 'A' }, { id: 'b', name: '' }]);
});

/* ── 5. the dialog ──────────────────────────────────────────────────────────────────────────── */

await check('Cancel leaves the screen as it was: no dialog, focus back on the button', () => {
  const button = new FakeElement('button', 'rosterFoldersBtn');
  const before = { title: els.folderSetupTitle.textContent, lead: els.folderSetupLead.textContent };
  assert.equal(roster.showFolderSetup({ ok: false, reason: 'cancelled' }, readOnlyStore(), 'c_p3', button), false);
  assert.equal(els.folderSetupModal.classList.contains('hidden'), true, 'no dialog opened');
  assert.equal(els.folderSetupTitle.textContent, before.title);
  assert.equal(els.folderSetupLead.textContent, before.lead);
  assert.equal(document.activeElement, button);
});

/* A year with one class, for the dialog to match against: a store with getDoc() and NO update(), so a
   write on this path would throw. Fictional names. */
function readOnlyStore() {
  const doc = {
    docId: 'test-doc', year: '2026-2027', rev: 4,
    classes: [{ id: 'c_p3', name: 'Period 3', archived: false, roster: ['S1', 'S2'] }],
    students: [{ id: 'S1', idFrom: 'random', first: 'Avery', last: 'Example' },
      { id: 'S2', idFrom: 'random', first: 'Bo', last: 'Sample' }],
  };
  return { getDoc: () => doc };
}
/* Every text in a drawn tree, depth first. */
const texts = (node) => [node.textContent].concat(...node.children.map(texts)).filter(Boolean);

await check('folders: the heading counts them, every folder is shown, and the dialog says nothing is saved yet (WO-2.4\'s dialog)', () => {
  const button = new FakeElement('button', 'rosterFoldersBtn');
  const store = readOnlyStore();
  const before = JSON.stringify(store.getDoc());
  const folders = [{ id: 'a', name: 'Example, Avery – Portfolio' }, { id: 'b', name: 'Bo <b>x</b>' }, { id: 'c', name: '' }];
  assert.equal(roster.showFolderSetup({ ok: true, folders }, store, 'c_p3', button), true);
  assert.equal(els.folderSetupModal.classList.contains('hidden'), false, 'the dialog is open');
  assert.equal(els.folderSetupTitle.textContent, '3 folders chosen');
  assert.match(els.folderSetupLead.textContent, /You chose 3 folders from Period 3’s Roster: 1 matched a student by name and 2 matched no student\./);
  assert.match(els.folderSetupLead.textContent, /Nothing has been saved yet\./);
  const shown = texts(els.folderSetupPlan);
  assert.ok(shown.includes('Example, Avery'), 'the match');
  assert.ok(shown.includes('Bo <b>x</b>'), 'a name with <b> in it, as text');
  assert.ok(shown.includes('A folder with no name'));
  assert.equal(JSON.stringify(store.getDoc()), before, 'the year is as it was');
  /* modal.js's close, so the next case opens it again. */
  els.folderSetupModal.classList.add('hidden');
});

await check('one folder reads as one', () => {
  const w = roster.folderSetupWords({ ok: true, folders: [{ id: 'a', name: 'A' }] }, 'Block C',
    { picked: 1, matched: 1, unsure: 0, noStudent: 0 });
  assert.equal(w.title, '1 folder chosen');
  assert.match(w.lead, /^You chose 1 folder from Block C’s Roster: 1 matched a student by name\./);
});

await check('the empty key\'s words: the Picker is not set up yet, and nothing was opened', () => {
  roster.showFolderSetup({ ok: false, reason: 'no_key' }, readOnlyStore(), 'c_p3', null);
  assert.equal(els.folderSetupTitle.textContent, 'The folder picker is not set up yet');
  assert.match(els.folderSetupLead.textContent, /Nothing was opened/);
  assert.equal(els.folderSetupPlan.classList.contains('hidden'), true, 'no list');
  assert.equal(els.folderSetupPlan.children.length, 0);
  assert.equal(els.folderSetupSaveBtn.classList.contains('hidden'), true, 'no Save');
  assert.equal(els.folderSetupCancelBtn.textContent, 'Close');
  els.folderSetupModal.classList.add('hidden');
});

await check('not signed in, a blocked window, and Google out of reach each have their own words', () => {
  assert.equal(roster.folderSetupWords({ ok: false, reason: 'not_signed_in', signIn: 'popup_closed' }).title, 'Not signed in to Google');
  assert.match(roster.folderSetupWords({ ok: false, reason: 'not_signed_in', signIn: 'popup_blocked' }).lead, /blocked Google’s sign-in window/);
  assert.equal(roster.folderSetupWords({ ok: false, reason: 'network' }).title, 'Google could not be reached');
  assert.match(roster.folderSetupWords({ ok: true, folders: [] }).lead, /Nothing you chose was a folder/);
});

/* ── 6. nothing written, read from the code ─────────────────────────────────────────────────── */

const imports = (s) => [...code(s).matchAll(/\bimport\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]/g)]
  .map((m) => m[1] || m[2]);

await check('picker.js imports auth.js and google-config.js and nothing else, so it cannot reach the store', () => {
  assert.deepEqual(imports(read('shell/picker.js')), ['./auth.js', './google-config.js']);
  const src = code(read('shell/picker.js'));
  for (const api of ['store', 'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'fetch', 'console'])
    assert.ok(!new RegExp(`\\b${api}\\b`).test(src), api);
});

await check('a pick writes nothing: roster.js\'s Set up folders section calls no update(), its one save is Save\'s, and pickFolders() comes before any await', () => {
  const all = read('shell/roster.js');
  const section = code(all.slice(all.indexOf('/* ── Set up folders')));
  assert.ok(section.length > 200, 'the section is found');
  assert.ok(!/\bupdate\s*\(/.test(section), 'no update() in the section');
  const saves = section.match(/\bsaveFolderSetup\s*\(/g) || [];
  assert.equal(saves.length, 1, 'saveFolderSetup() is called once');
  const commit = section.slice(section.indexOf('export function commitFolderSetup'));
  assert.ok(commit.indexOf('saveFolderSetup(') > 0, 'and only from commitFolderSetup(), the dialog\'s Save');
  const pick = section.slice(section.indexOf('export async function setUpFolders'), section.indexOf('export function folderSetupWords'));
  assert.ok(!/saveFolderSetup|commitFolderSetup|\.update\b/.test(pick), 'setUpFolders() saves nothing');
  assert.equal((code(read('shell/roster-folders.js')).match(/\bstore\.update\s*\(/g) || []).length, 1, 'roster-folders.js has one store.update()');
  const body = section.slice(section.indexOf('export async function setUpFolders'));
  assert.ok(body.indexOf('pickFolders()') > 0 && body.indexOf('pickFolders()') < body.indexOf('}\n'), 'pickFolders() in setUpFolders');
  assert.equal((body.slice(0, body.indexOf('pickFolders()')).match(/\bawait\b/g) || []).length, 1,
    'the only await before the call is the one on the call itself');
  assert.match(body.slice(0, body.indexOf('pickFolders()') + 13), /await pickFolders\(\)$/);
});

await check('shell.js routes Set up folders straight from the click listener: setUpFolders() is the first call, with the store and the class id', () => {
  const lines = code(read('shell/shell.js')).split('\n').filter((l) => /setUpFolders\s*\(/.test(l));
  assert.equal(lines.length, 1, lines.join(' | '));
  assert.match(lines[0], /^\s*if \(folders\) \{ setUpFolders\(folders, store, current\(\)\.classId\)\.then\(\(\) => applyReadOnly\(readOnly\)\); return; \}$/);
});

await check('the button and the dialog are in index.html; since WO-2.4 the button and Save are writing controls and the dialog a writing dialog', async () => {
  const html = read('index.html');
  assert.match(html, /<button class="class-action-btn hidden" type="button" id="rosterFoldersBtn" data-folders-setup aria-haspopup="dialog">Set up folders…<\/button>/);
  for (const id of ['folderSetupModal', 'folderSetupTitle', 'folderSetupLead', 'folderSetupCounts', 'folderSetupPlan',
    'folderSetupError', 'folderSetupSaveBtn', 'folderSetupCancelBtn'])
    assert.ok(html.includes(`id="${id}"`), id);
  assert.ok(!code(html).includes('apis.google.com'), 'no <script> tag for Google\'s loader in the app');
  const { WRITE_CONTROLS, WRITING_DIALOGS } = await import('../../app/shell/edit-strip.js');
  assert.ok(WRITE_CONTROLS.includes('[data-folders-setup]'));
  assert.ok(WRITE_CONTROLS.includes('[data-folder-setup-save]'));
  assert.ok(WRITING_DIALOGS.includes('folderSetupModal'));
});

await check('the loader\'s address is written once in the app outside the spikes: in picker.js', () => {
  const sw = read('sw.js');
  const shell = sw.slice(sw.indexOf('const SHELL = ['), sw.indexOf('];', sw.indexOf('const SHELL = [')));
  assert.ok(shell.includes("'./shell/picker.js'"), 'picker.js is on the service worker\'s list');
  assert.ok(!shell.includes('apis.google.com'), 'Google\'s loader is not');
  for (const f of ['index.html', 'shell/shell.js', 'shell/roster.js', 'shell/auth.js', 'sw.js'])
    assert.ok(!code(read(f)).includes(LOADER), f);
  assert.ok(code(read('shell/picker.js')).includes(LOADER));
});

await new Promise((r) => realSetTimeout(r, 50));
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;

/* Choose the prompt Doc (WO-3.6), held without a browser: app/shell/picker.js's pickDoc() and the Print
   screen's first step, app/shell/print.js.

   WHAT A GREEN HERE DOES NOT MEAN. No test can open Google's real Picker, sign in or pick a real Doc:
   that is TESTING.md § WO-3.6's hand-run line. What this proves is everything around it, against a
   stand-in of Google's Picker API that records every builder call: the view is Google Docs only, one of
   them, with folders shown to be opened and never chosen; a folder, a PDF or a shortcut that comes back
   anyway is dropped; the key, the token and the loader are pickFolders()'s own steps (no key loads
   nothing, the token is asked before any await); and on the screen, a Doc's name is shown and Change…
   picks another, a cancel leaves every element as it was, each other answer is said, and nothing is
   written to the store.

   NO KEY IS USED HERE. pickDoc() is handed a stand-in key ('test-picker-key') through its options; the
   served file's key is never read, printed or compared. Every name below is fictional.

   Run:  node tools/tests/print-prompt.test.mjs */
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

const DOC = 'application/vnd.google-apps.document';
const FOLDER = 'application/vnd.google-apps.folder';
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
    this.tagName = tag; this.id = id || ''; this.ownText = ''; this.title = '';
    this.children = []; this.attrs = {};
    this.classes = new Set();
    const self = this;
    this.classList = {
      add: (c) => self.classes.add(c), remove: (c) => self.classes.delete(c),
      contains: (c) => self.classes.has(c),
      toggle: (c, on) => { const want = on === undefined ? !self.classes.has(c) : !!on; if (want) self.classes.add(c); else self.classes.delete(c); return want; },
    };
  }
  get textContent() { return this.ownText + this.children.map((k) => k.textContent).join(''); }
  set textContent(v) { this.ownText = String(v); this.children = []; }
  get className() { return [...this.classes].join(' '); }
  set className(v) { this.classes = new Set(String(v).split(/\s+/).filter(Boolean)); }
  append(...kids) { for (const k of kids) this.children.push(k); }
  focus() { document.activeElement = this; }
  remove() { this.removed = true; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
}

const IDS = ['printDocName', 'printDocSub', 'printDocBtn', 'printDocNote', 'srLive'];
const els = {};
for (const id of IDS) els[id] = new FakeElement('div', id);
els.printDocBtn.classList.add('class-action-btn');
els.printDocBtn.classList.add('primary');
els.printDocNote.classList.add('hidden');

const appended = [];
let scriptOutcome = 'load';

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
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true, writable: true });
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...rest) => { const t = realSetTimeout(fn, ms, ...rest); t.unref(); return t; };

/* ── a stand-in of Google's Picker API, recording every call ───────────────────────────────── */

const calls = { load: [], builders: [] };
function fakePickerApi() {
  class DocsView {
    constructor(viewId) { this.rec = { viewId }; }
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
      const rec = this.rec;
      return { setVisible(v) { rec.visible = v; }, dispose() { rec.disposed = true; } };
    }
  }
  return {
    DocsView, PickerBuilder,
    ViewId: { FOLDERS: 'folders', DOCUMENTS: 'documents', DOCS: 'all' },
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
const print = await import('../../app/shell/print.js');

const tokenOk = () => Promise.resolve({ ok: true, token: TOKEN });
const opts = (more) => Object.assign({ apiKey: KEY, appId: '123456789012', clientId: 'cid', ensureToken: tokenOk }, more);
const tick = () => new Promise((r) => realSetTimeout(r, 0));
const lastBuilder = () => calls.builders[calls.builders.length - 1];
/* Opens pickDoc() and waits until the stand-in Picker is shown; returns { p }, the answer's promise
   (wrapped, or awaiting open() would await the answer itself). */
async function open(more) {
  const before = calls.builders.length;
  const p = picker.pickDoc(opts(more));
  for (let i = 0; i < 8 && calls.builders.length === before; i++) await tick();
  return { p };
}

/* ── 1. pickDoc(): the key, the token, the loader (pickFolders()'s own steps) ───────────────── */

await check('with the key empty, pickDoc() answers no_key, asks for no token and loads no script', async () => {
  let asked = 0;
  for (const apiKey of ['', '  ', undefined, null]) {
    assert.deepEqual(await picker.pickDoc(opts({ apiKey, ensureToken: () => { asked++; return tokenOk(); } })),
      { ok: false, reason: 'no_key' });
  }
  assert.deepEqual(await picker.pickDoc(opts({ appId: '' })), { ok: false, reason: 'no_key' });
  assert.equal(asked, 0);
  assert.equal(appended.length, 0);
});

await check('ensureToken() is called before pickDoc() awaits anything (so a sign-in window opens inside the tap)', () => {
  let called = false;
  picker.pickDoc(opts({ ensureToken: () => { called = true; return new Promise(() => {}); } }));
  assert.equal(called, true);
});

await check('not signed in, a blocked window and no network are named as for folders, and nothing is loaded', async () => {
  assert.deepEqual(await picker.pickDoc(opts({ ensureToken: () => Promise.resolve({ ok: false, reason: 'popup_blocked' }) })),
    { ok: false, reason: 'not_signed_in', signIn: 'popup_blocked' });
  assert.deepEqual(await picker.pickDoc(opts({ ensureToken: () => Promise.resolve({ ok: false, reason: 'network' }) })),
    { ok: false, reason: 'network' });
  navigator.onLine = false;
  try { assert.deepEqual(await picker.pickDoc(opts()), { ok: false, reason: 'network' }); }
  finally { navigator.onLine = true; }
  assert.equal(appended.length, 0);
});

await check('DOC_REASONS: pickFolders()\'s four, and not_a_doc', () => {
  assert.deepEqual([...picker.DOC_REASONS], ['cancelled', 'no_key', 'not_signed_in', 'network', 'not_a_doc']);
  assert.deepEqual([...picker.PICKER_REASONS], ['cancelled', 'no_key', 'not_signed_in', 'network'], 'unchanged');
  assert.equal(picker.DOC_MIME, DOC);
});

/* ── 2. pickDoc(): the view, Google Docs only ──────────────────────────────────────────────── */

let pending;
await check('the first tap loads Google\'s loader once and opens the Picker', async () => {
  pending = (await open()).p;
  assert.equal(appended.length, 1);
  assert.deepEqual(calls.load, ['picker']);
  assert.equal(lastBuilder().visible, true);
});

await check('the view: Google Docs only (ViewId.DOCUMENTS and the Docs MIME type), list view; folders shown to open, never selectable', () => {
  const b = lastBuilder();
  assert.equal(b.views.length, 1, 'one view');
  const v = b.views[0];
  assert.equal(v.viewId, 'documents', 'ViewId.DOCUMENTS');
  assert.equal(v.mimeTypes, DOC, 'the Google Docs MIME type and no other');
  assert.equal(v.includeFolders, true, 'folders are shown, so the teacher can open one to find the Doc');
  assert.equal(v.selectFolder, false, 'setSelectFolderEnabled(false): a folder cannot be chosen');
  assert.equal(v.mode, 'list');
});

await check('the builder: one Doc (multi-select off), only Docs selectable, a constant title, the token, the key, the project number', () => {
  const b = lastBuilder();
  assert.deepEqual(b.features, [], 'no MULTISELECT_ENABLED');
  assert.equal(b.selectable, DOC, 'a folder, a PDF or any other file is not selectable');
  assert.equal(b.title, 'Choose the prompt', 'a constant: Google puts the title in its frame\'s address');
  assert.equal(b.token, TOKEN);
  assert.equal(b.key, KEY);
  assert.equal(b.appId, '123456789012');
});

await check('`picked`: a folder, a PDF and a shortcut that come back anyway are dropped; the first Doc is the answer', async () => {
  const b = lastBuilder();
  b.callback({ action: 'loaded' });
  b.callback({
    action: 'picked',
    docs: [
      { id: 'f1', name: 'A folder', mimeType: FOLDER },
      { id: 'p1', name: 'A scan.pdf', mimeType: 'application/pdf' },
      { id: 's1', name: 'Shortcut to the essay', mimeType: 'application/vnd.google-apps.shortcut' },
      { id: 'd1', name: 'The Crucible – Essay', mimeType: DOC, url: 'https://docs.google.com/x', sizeBytes: 3 },
      { id: 'd2', name: 'Another Doc', mimeType: DOC },
    ],
  });
  assert.deepEqual(await pending, { ok: true, doc: { id: 'd1', name: 'The Crucible – Essay' } }, 'id and name only');
  assert.equal(b.disposed, true);
});

await check('a Select of only a folder or a PDF answers not_a_doc (never a folder as the prompt)', async () => {
  const { p } = await open();
  lastBuilder().callback({ action: 'picked', docs: [{ id: 'f', name: 'F', mimeType: FOLDER }, { id: 'p', name: 'P', mimeType: 'application/pdf' }] });
  assert.deepEqual(await p, { ok: false, reason: 'not_a_doc' });
});

await check('Cancel answers cancelled, and a later answer from Google changes nothing', async () => {
  const { p } = await open();
  const b = lastBuilder();
  b.callback({ action: 'cancel' });
  b.callback({ action: 'picked', docs: [{ id: 'd', name: 'D', mimeType: DOC }] });
  assert.deepEqual(await p, { ok: false, reason: 'cancelled' });
});

await check('a second tap uses the Picker already loaded, and the folders\' Picker is unchanged beside it', async () => {
  const { p } = await open();
  assert.equal(appended.length, 1);
  assert.deepEqual(calls.load, ['picker']);
  lastBuilder().callback({ action: 'cancel' });
  await p;
  const q = picker.pickFolders(opts());
  for (let i = 0; i < 3; i++) await tick();
  assert.equal(lastBuilder().views[0].viewId, 'folders');
  assert.equal(lastBuilder().selectable, FOLDER);
  assert.deepEqual(lastBuilder().features, ['multiselectEnabled']);
  lastBuilder().callback({ action: 'cancel' });
  await q;
});

await check('docFrom(): Google Docs only, an id required, the first one', () => {
  assert.equal(picker.docFrom(null), null);
  assert.equal(picker.docFrom([{ id: 'f', name: 'F', mimeType: FOLDER }]), null);
  assert.equal(picker.docFrom([{ id: '', name: 'no id', mimeType: DOC }]), null);
  assert.deepEqual(picker.docFrom([null, { id: 'd', mimeType: DOC }, { id: 'e', name: 'E', mimeType: DOC }]), { id: 'd', name: '' });
});

/* ── 3. the Print screen's first step ──────────────────────────────────────────────────────── */

/* A year with two classes: a store with getDoc() and NO update(), so a write on this path would throw. */
function makeStore(docId) {
  const doc = {
    docId: docId || 'test-doc', year: '2026-2027', rev: 7,
    classes: [{ id: 'c_a', name: 'Block A', archived: false, roster: ['S1'] }, { id: 'c_b', name: 'Block B', archived: false, roster: ['S2'] }],
    students: [{ id: 'S1', idFrom: 'random', first: 'Avery', last: 'Example' }, { id: 'S2', idFrom: 'random', first: 'Bo', last: 'Sample' }],
  };
  return { getDoc: () => doc };
}
/* Everything the step draws, so "as it was" can be compared whole. */
const snapshot = () => JSON.stringify(IDS.filter((id) => id !== 'srLive').map((id) => {
  const e = els[id];
  return [id, e.textContent, e.title, e.className, e.attrs];
}));

const store = makeStore();
const year = JSON.stringify(store.getDoc());

await check('with no Doc chosen: "No prompt chosen yet" and Choose the prompt…, the step\'s one solid button', () => {
  print.paintPrint(store, 'c_a');
  assert.equal(els.printDocName.textContent, 'No prompt chosen yet');
  assert.equal(els.printDocBtn.textContent, 'Choose the prompt…');
  assert.equal(els.printDocBtn.getAttribute('aria-label'), 'Choose the prompt');
  assert.ok(els.printDocBtn.classList.contains('primary'));
  assert.match(els.printDocSub.textContent, /no box to paste a link into/);
  assert.equal(els.printDocNote.classList.contains('hidden'), true);
  assert.equal(print.chosenPrompt(store, 'c_a'), null);
});

await check('Cancelling with no Doc chosen leaves the screen exactly as it was, focus back on the button', () => {
  const before = snapshot();
  const opener = els.printDocBtn;
  document.activeElement = document.body;
  assert.equal(print.showPromptPick({ ok: false, reason: 'cancelled' }, store, 'c_a', opener), false);
  assert.equal(snapshot(), before);
  assert.equal(document.activeElement, els.printDocBtn);
  assert.equal(print.chosenPrompt(store, 'c_a'), null);
});

await check('after picking, the step shows the Doc\'s name (whole in its title), and the button is Change…', () => {
  const doc = { id: 'd1', name: 'The Crucible – Essay <b>v2</b>' };
  assert.equal(print.showPromptPick({ ok: true, doc }, store, 'c_a', els.printDocBtn), true);
  assert.equal(els.printDocName.textContent, 'The Crucible – Essay <b>v2</b>', 'as text');
  assert.equal(els.printDocName.title, 'The Crucible – Essay <b>v2</b>');
  assert.equal(els.printDocBtn.textContent, 'Change…');
  assert.equal(els.printDocBtn.getAttribute('aria-label'), 'Change the prompt');
  assert.ok(!els.printDocBtn.classList.contains('primary'), 'outline once a Doc is chosen');
  assert.deepEqual(print.chosenPrompt(store, 'c_a'), doc);
  assert.equal(document.activeElement, els.printDocBtn);
});

await check('Cancelling a Change… leaves the chosen Doc and the screen as they were', () => {
  const before = snapshot();
  print.showPromptPick({ ok: false, reason: 'cancelled' }, store, 'c_a', els.printDocBtn);
  assert.equal(snapshot(), before);
  assert.equal(print.chosenPrompt(store, 'c_a').id, 'd1');
});

await check('Change… picks another: the new Doc replaces the old', () => {
  print.showPromptPick({ ok: true, doc: { id: 'd9', name: 'Lord of the Flies – Prompt' } }, store, 'c_a', els.printDocBtn);
  assert.equal(els.printDocName.textContent, 'Lord of the Flies – Prompt');
  assert.deepEqual(print.chosenPrompt(store, 'c_a'), { id: 'd9', name: 'Lord of the Flies – Prompt' });
});

await check('each answer that is neither a Doc nor a cancel is said in the caution callout, and the chosen Doc stays', () => {
  const cases = [
    [{ ok: false, reason: 'no_key' }, /does not have the Google key it needs yet/],
    [{ ok: false, reason: 'network' }, /could not be reached/],
    [{ ok: false, reason: 'not_a_doc' }, /Nothing you chose was a Google Doc/],
    [{ ok: false, reason: 'not_signed_in', signIn: 'popup_closed' }, /Tap Change… again to sign in/],
    [{ ok: false, reason: 'not_signed_in', signIn: 'popup_blocked' }, /blocked Google’s sign-in window\. Tap Change… again/],
  ];
  for (const [out, words] of cases) {
    print.showPromptPick(out, store, 'c_a', els.printDocBtn);
    assert.equal(els.printDocNote.classList.contains('hidden'), false, out.reason);
    assert.match(els.printDocNote.textContent, words, out.reason);
    assert.equal(els.printDocName.textContent, 'Lord of the Flies – Prompt', 'the Doc chosen before is still shown');
  }
  print.showPromptPick({ ok: true, doc: { id: 'd9', name: 'Lord of the Flies – Prompt' } }, store, 'c_a', els.printDocBtn);
  assert.equal(els.printDocNote.classList.contains('hidden'), true, 'a Doc picked clears the callout');
});

await check('the words name the button as it reads: Choose the prompt… before a Doc is chosen', () => {
  assert.match(print.promptPickWords({ ok: false, reason: 'not_signed_in', signIn: 'signed_out' }, 'Choose the prompt…'),
    /Tap Choose the prompt… again/);
  assert.equal(print.promptPickWords({ ok: false, reason: 'cancelled' }), null);
  assert.equal(print.promptPickWords({ ok: true, doc: { id: 'd', name: 'D' } }), null);
});

await check('the Doc is the selected class\'s: Block B has none of its own, and Block A\'s comes back with its tab', () => {
  print.paintPrint(store, 'c_b');
  assert.equal(els.printDocName.textContent, 'No prompt chosen yet');
  assert.equal(els.printDocBtn.textContent, 'Choose the prompt…');
  print.paintPrint(store, 'c_a');
  assert.equal(els.printDocName.textContent, 'Lord of the Flies – Prompt');
});

await check('an answer for a class no longer on screen is kept for that class and draws nothing here', () => {
  print.paintPrint(store, 'c_b');
  const before = snapshot();
  print.showPromptPick({ ok: true, doc: { id: 'd7', name: 'For Block A' } }, store, 'c_a', els.printDocBtn);
  assert.equal(snapshot(), before, 'Block B\'s step is as it was');
  assert.deepEqual(print.chosenPrompt(store, 'c_a'), { id: 'd7', name: 'For Block A' });
  print.paintPrint(store, 'c_a');
  assert.equal(els.printDocName.textContent, 'For Block A');
});

await check('another year\'s document does not see the choice', () => {
  const other = makeStore('another-year-doc');
  print.paintPrint(other, 'c_a');
  assert.equal(els.printDocName.textContent, 'No prompt chosen yet');
  assert.equal(print.chosenPrompt(other, 'c_a'), null);
  print.paintPrint(store, 'c_a');
});

await check('nothing was written: the year is as it was, rev unchanged (the store here has no update())', () => {
  assert.equal(JSON.stringify(store.getDoc()), year);
  assert.equal(store.getDoc().rev, 7);
});

/* ── 4. read from the code and the markup ──────────────────────────────────────────────────── */

const imports = (s) => [...code(s).matchAll(/\bimport\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]/g)]
  .map((m) => m[1] || m[2]);

await check('print.js imports picker.js, live-region.js, (WO-3.7) print-tabs.js, (WO-3.9) print-export.js, (WO-3.8) print-assignment.js, (WO-3.11) print-students.js and (WO-3.12) print-confirm.js only, and touches no store, storage or network', () => {
  assert.deepEqual(imports(read('shell/print.js')), ['./picker.js', './live-region.js', './print-tabs.js', './print-export.js', './print-assignment.js', './print-students.js', './print-confirm.js']);
  const src = code(read('shell/print.js'));
  for (const api of ['update', 'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'fetch', 'setPref', 'location', 'history'])
    assert.ok(!new RegExp(`\\b${api}\\b`).test(src), api);
});

await check('choosePrompt(): pickDoc() is its first await, with no options (the served key and token)', () => {
  const src = code(read('shell/print.js'));
  const body = src.slice(src.indexOf('export async function choosePrompt'), src.indexOf('export function showPromptPick'));
  assert.equal((body.match(/\bawait\b/g) || []).length, 1, 'one await');
  assert.match(body, /out = await pickDoc\(\);/);
});

await check('shell.js routes Choose the prompt straight from the click listener, and paints the step on every paint', () => {
  const src = code(read('shell/shell.js'));
  const lines = src.split('\n').filter((l) => /choosePrompt\s*\(/.test(l));
  assert.equal(lines.length, 1, lines.join(' | '));
  assert.match(lines[0], /^\s*if \(promptBtn\) \{ choosePrompt\(promptBtn, store, current\(\)\.classId\); return; \}$/);
  const paint = src.slice(src.indexOf('function paint() {'), src.indexOf('\n}\n', src.indexOf('function paint() {')));
  assert.match(paint, /paintPrint\(store, sel\.classId\);/);
});

await check('the markup: the no-folder callout above the step, the button, and no field to paste a link into', () => {
  const html = read('index.html').replace(/<!--[\s\S]*?-->/g, '');
  const at = html.indexOf('<section data-screen-panel="print"');
  const panel = html.slice(at, html.indexOf('</section>', at));
  assert.ok(panel.indexOf('id="printGaps"') > 0 && panel.indexOf('id="printGaps"') < panel.indexOf('id="printDocBtn"'),
    'WO-2.7\'s callout is above the step');
  assert.match(panel, /<button class="class-action-btn primary" type="button" id="printDocBtn" data-print-doc aria-haspopup="dialog" aria-label="Choose the prompt">Choose the prompt…<\/button>/);
  /* WO-3.8 adds the one text field on the screen, the assignment's title, after the prompt step; there is
     still none to paste a link into. */
  const inputs = panel.match(/<input\b[^>]*>/g) || [];
  assert.equal(inputs.length, 1, 'one input on the Print screen, the assignment title: a pasted link is not offered');
  assert.match(inputs[0], /id="printAssignTitle"/);
  assert.ok(panel.indexOf('id="printAssignTitle"') > panel.indexOf('id="printDocNote"'), 'after the prompt step');
  assert.ok(!/<textarea\b/.test(panel), 'no textarea');
  assert.ok(!/link|address|url/i.test(panel.slice(panel.indexOf('id="printAssignStep"'), panel.indexOf('class="pf-note"'))), 'the assignment step asks for no link'); 
  assert.ok(!/Not built yet\. A Google Doc/.test(panel), 'the old placeholder is gone');
  assert.match(panel, /Next, not built yet:/, 'the rest of the screen says what comes next');
  for (const id of ['printDocName', 'printDocSub', 'printDocNote']) assert.ok(panel.includes(`id="${id}"`), id);
});

await check('choosing a Doc is not a write: Choose the prompt… is not on WRITE_CONTROLS', async () => {
  const { WRITE_CONTROLS } = await import('../../app/shell/edit-strip.js');
  assert.ok(!WRITE_CONTROLS.includes('data-print-doc'));
});

await check('the service worker caches print.js', () => {
  const sw = read('sw.js');
  assert.ok(sw.slice(sw.indexOf('const SHELL = ['), sw.indexOf('];', sw.indexOf('const SHELL = ['))).includes("'./shell/print.js'"));
});

await new Promise((r) => realSetTimeout(r, 50));
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;

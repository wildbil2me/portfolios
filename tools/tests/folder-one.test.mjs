/* One student's folder, a pasted link or one pick (WO-2.5), in bare Node: app/shell/folder-one.js (the plan
   and the one save) and Set folder's dialog in app/shell/roster.js, against the real store
   (app/shell/store.js) on an in-memory backend and a stand-in page.

     - A PASTED LINK: a Drive folder link pasted for a student with no folder saves its id (and no name) in
       one store.update(), and the Roster screen's table shows the id.
     - NOT A FOLDER: a Doc link, an /open?id= link, a random address and a word are each refused by name
       (`folder_not_a_folder`, the value quoted and why), and nothing is saved: no update(), rev unchanged.
     - ONE PICK: a picked folder saves its id AND its name; a pick pasted over by another folder keeps no
       name. The Picker's one-folder mode itself is held in tools/tests/picker.test.mjs.
     - THE CSV HALF, CHECKED: a CSV row's folder column and a pasted link of the same folder store the same
       `folderId`, because both go through roster-csv.js folderFrom().
     - NO ADDRESS FROM THE PASTED TEXT: folder-one.js and roster.js's Set folder section open, fetch and
       navigate to nothing (the sink grep of addresses.test.mjs, on these two pieces).
     - THE REST: only a student with no folder (changing one is WO-2.6's: tools/tests/folder-change.test.mjs),
       a folder another student holds is refused naming them, an empty field, a student gone from the year,
       a store that refuses.

   Every name and folder id here is made up (CLAUDE.md: no student data in the repo).

   Run:  node tools/tests/folder-one.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = join(REPO, 'app');
const read = (r) => readFileSync(join(APP, r), 'utf8');
const code = (src) => src
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');

const results = [];
let failures = 0;
const check = async (label, fn) => {
  try { await fn(); results.push(`  ok    ${label}`); }
  catch (e) { failures++; results.push(`  FAIL  ${label}  — ${e.stack || e.message}`); }
};

/* ── the stand-in page ──────────────────────────────────────────────────────────────────────── */

class FakeElement {
  constructor(tag, id) {
    this.tagName = tag; this.id = id || ''; this.ownText = ''; this.disabled = false; this.value = '';
    this.children = []; this.attrs = {}; this.title = ''; this.parent = null; this.type = '';
    this.classes = new Set();
    const self = this;
    this.classList = {
      add: (c) => self.classes.add(c), remove: (c) => self.classes.delete(c),
      contains: (c) => self.classes.has(c),
      toggle: (c, on) => { const want = on === undefined ? !self.classes.has(c) : !!on; if (want) self.classes.add(c); else self.classes.delete(c); return want; },
    };
  }
  get textContent() { return this.ownText + this.children.map((k) => (typeof k === 'object' ? k.textContent : String(k))).join(''); }
  set textContent(v) { this.ownText = String(v); this.children = []; }
  get className() { return [...this.classes].join(' '); }
  set className(v) { this.classes = new Set(String(v).split(/\s+/).filter(Boolean)); }
  append(...kids) { for (const k of kids) { if (k && typeof k === 'object') k.parent = this; this.children.push(k); } }
  focus() { document.activeElement = this; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  hasAttribute(k) { return k in this.attrs; }
  addEventListener() {}
  removeEventListener() {}
  querySelector() { return null; }
  querySelectorAll() { return []; }
  all() { return this.children.filter((k) => typeof k === 'object').flatMap((k) => [k, ...k.all()]); }
}

const IDS = ['folderOneModal', 'folderOneTitle', 'folderOneLead', 'folderOneField', 'folderOneInput', 'folderOnePicked',
  'folderOneError', 'folderOneNote', 'folderOnePickBtn', 'folderOneSaveBtn',
  'rosterTitleClass', 'rosterStatus', 'rosterStats', 'rosterBody', 'srLive'];
const els = {};
for (const id of IDS) els[id] = new FakeElement('div', id);
for (const id of ['folderOneModal', 'folderOnePicked', 'folderOneError', 'folderOneNote', 'rosterStatus']) els[id].classList.add('hidden');

globalThis.location = { hostname: 'localhost' };
globalThis.window = {};
globalThis.document = {
  activeElement: null,
  body: new FakeElement('body'),
  getElementById: (id) => els[id] || null,
  createElement: (tag) => new FakeElement(tag),
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener: () => {},
  head: { appendChild: () => {} },
};
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true, writable: true });
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...rest) => { const t = realSetTimeout(fn, ms, ...rest); if (t && t.unref) t.unref(); return t; };

const { createStore } = await import('../../app/shell/store.js');
const one = await import('../../app/shell/folder-one.js');
const roster = await import('../../app/shell/roster.js');
const { readCsvFile, matchHeaders, importRoster, folderFrom } = await import('../../app/shell/roster-csv.js');

function memoryBackend() {
  const records = new Map();
  return {
    records,
    async get(year) { const r = records.get(year); return r ? structuredClone(r) : undefined; },
    async keys() { return [...records.keys()]; },
    put(doc) { records.set(doc.year, structuredClone(doc)); return Promise.resolve(); },
  };
}

function makeStore() {
  let seq = 0;
  const prefs = { year: '' };
  return createStore({
    backend: memoryBackend(),
    rememberYear: (y) => { prefs.year = y; },
    rememberedYear: () => prefs.year,
    setTimer: (fn) => setImmediate(fn),
    clearTimer: (t) => clearImmediate(t),
    now: () => new Date(2026, 11, 17, 9, 0, 0),
    uuid: () => 'test-doc-' + (++seq),
    log: { error: () => {}, info: () => {} },
  });
}

/* Fictional ids, the shape of Drive's (19+ characters of letters, digits, - and _). */
const JOY_FOLDER = 'fakeFolderIdOneJoy0001';
const SAM_FOLDER = 'fakeFolderIdOneSam0002';
const LIAM_FOLDER = 'fakeFolderIdOneLiam003';

/* Block A: Joy Adeyemi (no folder), Liam Byrne (a folder, with its name), Sam Okafor (no folder). Omar
   Haddad is dropped (on no roster) and holds a folder. */
function yearContent() {
  return {
    classes: [{ id: 'c_a', name: 'Block A', archived: false, roster: ['JOY01', 'LIAM02', 'SAM003'] }],
    students: [
      { id: 'JOY01', idFrom: 'random', first: 'Joy', last: 'Adeyemi' },
      { id: 'LIAM02', idFrom: 'csv', first: 'Liam', last: 'Byrne', folderId: LIAM_FOLDER, folderName: 'Byrne, Liam' },
      { id: 'SAM003', idFrom: 'random', first: 'Sam', last: 'Okafor' },
      { id: 'OMAR10', idFrom: 'random', first: 'Omar', last: 'Haddad', folderId: 'fakeFolderIdOneOmar010' },
    ],
  };
}

async function aYear() {
  const store = makeStore();
  await store.boot();
  store.update((d) => { Object.assign(d, yearContent()); });
  await store.flush();
  return store;
}

/* A store that counts update() calls, around a real one. */
function counting(store) {
  let updates = 0;
  return { store: { getDoc: () => store.getDoc(), update: (fn) => { updates++; return store.update(fn); } }, updates: () => updates };
}

const student = (store, id) => store.getDoc().students.find((s) => s.id === id);

/* ── 1. a pasted link ───────────────────────────────────────────────────────────────────────── */

await check('a Drive folder link pasted for a student with no folder saves its id, and no name, in ONE update (rev up by one)', async () => {
  const real = await aYear();
  const { store, updates } = counting(real);
  const rev = real.getDoc().rev;
  const others = structuredClone(real.getDoc().students.filter((s) => s.id !== 'JOY01'));
  const out = one.saveFolderOne(store, 'JOY01', { text: `https://drive.google.com/drive/folders/${JOY_FOLDER}?usp=sharing`, picked: null });
  assert.equal(out.ok, true, out.message);
  assert.equal(out.folderId, JOY_FOLDER);
  assert.equal(out.folderName, '');
  assert.equal(updates(), 1, 'one store.update()');
  await real.flush();
  assert.equal(real.getDoc().rev, rev + 1, 'rev up by one: one save');
  assert.deepEqual(student(real, 'JOY01'), { id: 'JOY01', idFrom: 'random', first: 'Joy', last: 'Adeyemi', folderId: JOY_FOLDER },
    'folderId and nothing else on the student: no folderName for a pasted link');
  assert.deepEqual(real.getDoc().students.filter((s) => s.id !== 'JOY01'), others, 'no other student changed');
});

await check('the Roster screen shows the pasted id in Joy\'s row, and the tiles count her', async () => {
  const store = await aYear();
  one.saveFolderOne(store, 'JOY01', { text: `https://drive.google.com/drive/u/0/folders/${JOY_FOLDER}`, picked: null });
  roster.paintRoster(store, 'c_a');
  const rows = els.rosterBody.all().filter((n) => n.tagName === 'tr');
  const joy = rows.find((r) => r.textContent.includes('Adeyemi, Joy'));
  assert.ok(joy, 'Joy has a row');
  const folder = joy.all().find((n) => n.classes.has('pf-folder'));
  assert.ok(folder, 'a folder, not "No folder yet"');
  assert.equal(folder.textContent, JOY_FOLDER, 'the id is what is shown: a pasted link has no name');
  assert.ok(folder.classes.has('pf-mono'), 'shown as an id');
  assert.ok(!joy.textContent.includes('No folder yet'));
  const tiles = els.rosterStats.all().filter((n) => n.classes.has('stat')).map((t) => t.textContent);
  assert.deepEqual(tiles, ['3Students', '2With a folder', '1No folder yet']);
});

await check('the dialog\'s path: Set folder… opens it for the student, a pasted link and Save folder save the id', async () => {
  const store = await aYear();
  const opener = new FakeElement('button');
  assert.equal(roster.openFolderOne(store, opener, 'JOY01'), true);
  assert.equal(els.folderOneModal.classList.contains('hidden'), false, 'open');
  assert.equal(els.folderOneTitle.textContent, 'Set a folder for Adeyemi, Joy');
  assert.equal(document.activeElement, els.folderOneInput, 'focus in the field');
  els.folderOneInput.value = `drive.google.com/drive/folders/${JOY_FOLDER}`;
  roster.changeFolderOneInput(store);
  assert.equal(els.folderOnePicked.classList.contains('hidden'), true, 'no picked name for a paste');
  const out = roster.commitFolderOne(store);
  assert.deepEqual(out, { classIds: ['c_a'], studentId: 'JOY01' });
  assert.equal(student(store, 'JOY01').folderId, JOY_FOLDER);
  assert.equal(els.folderOneModal.classList.contains('hidden'), true, 'closed');
  roster.paintRoster(store, 'c_a');
  assert.match(els.rosterStatus.textContent, /Saved a folder for Adeyemi, Joy: the folder id “fakeFolderIdOneJoy0001”/);
});

await check('a student with a folder is not offered Set folder, and a set for one is refused (Change folder… is WO-2.6\'s, folder-change.test.mjs)', async () => {
  const store = await aYear();
  els.folderOneModal.classList.add('hidden');
  assert.equal(roster.openFolderOne(store, null, 'LIAM02'), false);
  assert.equal(els.folderOneModal.classList.contains('hidden'), true);
  const rev = store.getDoc().rev;
  const out = one.saveFolderOne(store, 'LIAM02', { text: SAM_FOLDER });
  assert.equal(out.code, 'has_folder');
  assert.match(out.message, /^Byrne, Liam already has a folder \(Byrne, Liam\)\./);
  assert.equal(student(store, 'LIAM02').folderId, LIAM_FOLDER);
  assert.equal(store.getDoc().rev, rev);
});

/* ── 2. not a folder ────────────────────────────────────────────────────────────────────────── */

await check('a link that is not a folder (a Doc, an /open?id= link, a random address, a word) is refused by name, and nothing is saved', async () => {
  const real = await aYear();
  const { store, updates } = counting(real);
  const before = structuredClone(real.getDoc());
  const cases = [
    ['https://docs.google.com/document/d/fakeDocIdForTheTest0001/edit', /is a link to a Google document, sheet or slides, not to a folder/],
    [`https://drive.google.com/open?id=${JOY_FOLDER}`, /is an \/open\?id= link, which can point to a file as easily as a folder/],
    ['https://drive.google.com/file/d/fakeFileIdForTheTest00001/view', /is a link to a file in Drive, not to a folder/],
    ['https://example.com/folders/fakeFolderIdOneJoy0001', /is not a Drive address/],
    ['http://drive.google.com.evil.example/drive/folders/fakeFolderIdOneJoy0001', /is not a Drive address/],
    ['javascript:alert(1)', /is not a Drive folder link or folder id/],
    ['Portfolio', /is not a Drive folder link or folder id/],
  ];
  for (const [text, why] of cases) {
    assert.equal(folderFrom(text).kind, 'bad', 'folderFrom() itself refuses ' + text);
    const out = one.saveFolderOne(store, 'JOY01', { text, picked: null });
    assert.equal(out.ok, false, text);
    assert.equal(out.code, 'folder_not_a_folder', text);
    assert.equal(out.field, true);
    assert.ok(out.message.startsWith('“' + text + '” '), 'the value is named: ' + out.message);
    assert.match(out.message, why);
    assert.match(out.message, /Nothing has been saved\.$/);
  }
  assert.equal(updates(), 0, 'no store.update() at all');
  assert.deepEqual(real.getDoc(), before, 'the year is as it was');
});

await check('the dialog shows the refusal on the field (FORM-04), focuses it, and it clears once the field would pass (FORM-08)', async () => {
  const store = await aYear();
  roster.openFolderOne(store, null, 'SAM003');
  els.folderOneInput.value = 'https://docs.google.com/document/d/fakeDocIdForTheTest0001/edit';
  const rev = store.getDoc().rev;
  assert.equal(roster.commitFolderOne(store), null);
  assert.equal(store.getDoc().rev, rev);
  assert.ok(els.folderOneField.classList.contains('invalid'));
  assert.equal(els.folderOneInput.getAttribute('aria-invalid'), 'true');
  assert.match(els.folderOneError.textContent, /^✕ “https:\/\/docs\.google\.com/);
  assert.equal(document.activeElement, els.folderOneInput);
  els.folderOneInput.value = SAM_FOLDER;
  roster.changeFolderOneInput(store);
  assert.ok(!els.folderOneField.classList.contains('invalid'), 'cleared');
  assert.equal(els.folderOneError.classList.contains('hidden'), true);
});

await check('an empty field is refused, asking for a link or a pick', async () => {
  const store = await aYear();
  const out = one.saveFolderOne(store, 'JOY01', { text: '   ' });
  assert.equal(out.code, 'folder_missing');
  assert.match(out.message, /Paste the link to Adeyemi, Joy’s folder, or its folder id, or pick the folder/);
  assert.equal(student(store, 'JOY01').folderId, undefined);
});

/* ── 3. one pick ────────────────────────────────────────────────────────────────────────────── */

await check('Pick one folder saves the folder\'s id AND its name', async () => {
  const store = await aYear();
  const out = one.saveFolderOne(store, 'JOY01', { text: JOY_FOLDER, picked: { id: JOY_FOLDER, name: 'Adeyemi, Joy – Portfolio' } });
  assert.equal(out.ok, true, out.message);
  assert.deepEqual(student(store, 'JOY01'), { id: 'JOY01', idFrom: 'random', first: 'Joy', last: 'Adeyemi',
    folderId: JOY_FOLDER, folderName: 'Adeyemi, Joy – Portfolio' });
});

await check('the dialog\'s path: the Picker\'s answer fills the field with the id, shows the name, and Save folder saves both', async () => {
  const store = await aYear();
  roster.openFolderOne(store, null, 'JOY01');
  const before = structuredClone(store.getDoc());
  assert.equal(roster.showFolderOnePick({ ok: true, folders: [{ id: JOY_FOLDER, name: 'Adeyemi, Joy – Portfolio' }] }, store, true), true);
  assert.equal(els.folderOneInput.value, JOY_FOLDER, 'the field holds the id');
  assert.equal(els.folderOnePicked.classList.contains('hidden'), false);
  assert.equal(els.folderOnePicked.textContent, 'Picked from your Drive: Adeyemi, Joy – Portfolio');
  assert.equal(document.activeElement, els.folderOneSaveBtn, 'focus on Save folder');
  assert.deepEqual(store.getDoc(), before, 'the pick writes nothing');
  roster.commitFolderOne(store);
  assert.equal(student(store, 'JOY01').folderId, JOY_FOLDER);
  assert.equal(student(store, 'JOY01').folderName, 'Adeyemi, Joy – Portfolio');
  roster.paintRoster(store, 'c_a');
  const joy = els.rosterBody.all().filter((n) => n.tagName === 'tr').find((r) => r.textContent.includes('Adeyemi, Joy'));
  const folder = joy.all().find((n) => n.classes.has('pf-folder'));
  assert.equal(folder.textContent, 'Adeyemi, Joy – Portfolio', 'a picked folder shows its name');
});

await check('a pick pasted over with another folder keeps no name (the name is the picked folder\'s only)', async () => {
  const store = await aYear();
  roster.openFolderOne(store, null, 'JOY01');
  roster.showFolderOnePick({ ok: true, folders: [{ id: JOY_FOLDER, name: 'Adeyemi, Joy – Portfolio' }] }, store, false);
  els.folderOneInput.value = `https://drive.google.com/drive/folders/${SAM_FOLDER}`;
  roster.changeFolderOneInput(store);
  assert.equal(els.folderOnePicked.classList.contains('hidden'), true, 'the name goes with the folder');
  roster.commitFolderOne(store);
  assert.equal(student(store, 'JOY01').folderId, SAM_FOLDER);
  assert.equal('folderName' in student(store, 'JOY01'), false);
  /* And a LINK to the picked folder itself, pasted over the id, is still the picked folder: it keeps the name. */
  const out = one.planFolderOne(store.getDoc(), 'SAM003', { text: `https://drive.google.com/drive/folders/${JOY_FOLDER}`,
    picked: { id: JOY_FOLDER, name: 'Okafor, Sam – Portfolio' } });
  assert.equal(out.ok, true, out.message);
  assert.equal(out.folderName, 'Okafor, Sam – Portfolio');
});

await check('a Picker answer that is not a folder, or no Picker at all, says so in the dialog and leaves the field; a cancel says nothing', async () => {
  const store = await aYear();
  roster.openFolderOne(store, null, 'JOY01');
  els.folderOneInput.value = 'typed before the pick';
  const cases = [
    [{ ok: true, folders: [] }, /Nothing you chose was a folder/],
    [{ ok: false, reason: 'no_key' }, /does not have the Google key it needs yet.*Pasting the folder’s link works without it/],
    [{ ok: false, reason: 'network' }, /could not be reached.*Pasting the folder’s link works without it/],
    [{ ok: false, reason: 'not_signed_in', signIn: 'popup_blocked' }, /blocked Google’s sign-in window/],
    [{ ok: false, reason: 'not_signed_in', signIn: 'popup_closed' }, /signed in to Google, and the sign-in did not finish/],
  ];
  for (const [answer, words] of cases) {
    assert.equal(roster.showFolderOnePick(answer, store, false), false);
    assert.equal(els.folderOneNote.classList.contains('hidden'), false, JSON.stringify(answer));
    assert.ok(els.folderOneNote.classes.has('pf-callout-caution'));
    assert.match(els.folderOneNote.textContent, words);
    assert.equal(els.folderOneInput.value, 'typed before the pick');
    assert.equal(document.activeElement, els.folderOnePickBtn);
  }
  roster.showFolderOnePick({ ok: false, reason: 'cancelled' }, store, false);
  assert.equal(els.folderOneNote.classList.contains('hidden'), true, 'a cancel leaves no callout');
  assert.equal(one.planFolderOne(store.getDoc(), 'JOY01', { text: 'x' }).ok, false);
  assert.equal(student(store, 'JOY01').folderId, undefined, 'nothing saved by any of them');
});

await check('a picked folder another student holds is said at once, naming them, and Save refuses it', async () => {
  const store = await aYear();
  roster.openFolderOne(store, null, 'JOY01');
  roster.showFolderOnePick({ ok: true, folders: [{ id: LIAM_FOLDER, name: 'Byrne, Liam' }] }, store, false);
  assert.match(els.folderOneError.textContent, /“Byrne, Liam” is already the folder of Byrne, Liam, so it cannot be Adeyemi, Joy’s as well/);
  const rev = store.getDoc().rev;
  assert.equal(roster.commitFolderOne(store), null);
  assert.equal(store.getDoc().rev, rev);
  /* A dropped student's folder counts too: he still holds it. */
  const out = one.saveFolderOne(store, 'JOY01', { text: 'fakeFolderIdOneOmar010' });
  assert.equal(out.code, 'folder_held');
  assert.match(out.message, /The folder “fakeFolderIdOneOmar010” is already the folder of Haddad, Omar/);
});

/* ── 4. the CSV half, checked ───────────────────────────────────────────────────────────────── */

await check('the same folder given by a CSV row and by a pasted link stores the same folderId', async () => {
  const forms = [
    `https://drive.google.com/drive/folders/${SAM_FOLDER}`,
    `https://drive.google.com/drive/folders/${SAM_FOLDER}?usp=sharing`,
    `https://drive.google.com/drive/u/1/folders/${SAM_FOLDER}`,
    `drive.google.com/drive/folders/${SAM_FOLDER}/`,
    SAM_FOLDER,
  ];
  for (const csvCell of forms) {
    const byCsv = await aYear();
    const file = readCsvFile('id,first,last,folder\nJOY01,Joy,Adeyemi,\nLIAM02,Liam,Byrne,' + LIAM_FOLDER + '\n'
      + 'SAM003,Sam,Okafor,' + csvCell + '\n');
    assert.equal(file.ok, true, file.message);
    const imported = importRoster(byCsv, file, matchHeaders(file.headers), 'Block A');
    assert.equal(imported.ok, true, JSON.stringify(imported.plan && imported.plan.problems));
    for (const pasted of forms) {
      const byPaste = await aYear();
      const out = one.saveFolderOne(byPaste, 'SAM003', { text: pasted, picked: null });
      assert.equal(out.ok, true, out.message);
      assert.equal(student(byPaste, 'SAM003').folderId, student(byCsv, 'SAM003').folderId, csvCell + ' / ' + pasted);
    }
    assert.equal(student(byCsv, 'SAM003').folderId, SAM_FOLDER);
  }
});

await check('folder-one.js reads a link with roster-csv.js folderFrom(), and writes no second parser of a folder link', () => {
  const src = code(read('shell/folder-one.js'));
  assert.match(src, /import \{ folderFrom, displayName \} from '\.\/roster-csv\.js';/);
  assert.match(src, /const folder = folderFrom\(text\);/);
  assert.ok(!/folders\\\//.test(src), 'no /folders/ pattern of its own: the parse is folderFrom()\'s');
  assert.ok(!/DRIVE_ID|\[A-Za-z0-9_-\]\{19/.test(src), 'no Drive id rule of its own');
});

/* ── 5. no address from the pasted text ─────────────────────────────────────────────────────── */

await check('nothing is opened, fetched or navigated to from the pasted text: folder-one.js and roster.js\'s Set folder section have no address sink', () => {
  const all = read('shell/roster.js');
  const start = all.indexOf('/* ── Set folder: one student');
  const end = all.indexOf('/* ── the import dialog');
  assert.ok(start > 0 && end > start, 'the section is found');
  const pieces = { 'folder-one.js': code(read('shell/folder-one.js')), 'roster.js Set folder': code(all.slice(start, end)) };
  const SINK = /\bfetch\s*\(|\bopen\s*\(|\blocation\b|\bhistory\b|\.(?:href|src|srcset|action|formAction|ping)\s*=(?!=)|setAttribute\s*\(\s*['"](?:href|src)|innerHTML|outerHTML|insertAdjacentHTML|sendBeacon|XMLHttpRequest|\bimport\s*\(|new\s+(?:Worker|WebSocket|EventSource|Image)\b|createElement\s*\(\s*['"](?:a|img|iframe|link|script)['"]/;
  for (const [name, src] of Object.entries(pieces)) {
    const hit = src.split('\n').find((l) => SINK.test(l));
    assert.equal(hit, undefined, name + ': ' + hit);
  }
  /* The one call out of the section is the Picker, with constants only: no pasted text is handed to it. */
  const section = pieces['roster.js Set folder'];
  const calls = section.match(/pickFolders\([^)]*\)/g) || [];
  assert.equal(calls.length, 1);
  assert.ok(!/value|text|oneValues/.test(section.slice(section.indexOf('pickFolders('), section.indexOf('pickFolders(') + 120)),
    'the field is not handed to the Picker');
});

await check('Pick one folder…: pickFolders() is the first thing pickOneFolder() awaits, in one-folder mode, and shell.js calls it straight from the click listener', () => {
  const all = code(read('shell/roster.js'));
  const body = all.slice(all.indexOf('export async function pickOneFolder'), all.indexOf('export function showFolderOnePick'));
  const at = body.indexOf('pickFolders(');
  assert.ok(at > 0);
  assert.equal((body.slice(0, at).match(/\bawait\b/g) || []).length, 1, 'the only await before it is the one on the call');
  assert.match(body.slice(0, at + 12), /await pickFolders\($/);
  assert.match(body, /pickFolders\(\{ single: true, beforeShow: /);
  assert.ok(!/saveFolderOne|commitFolderOne|\.update\b/.test(body), 'the pick saves nothing');
  const lines = code(read('shell/shell.js')).split('\n').filter((l) => /pickOneFolder\s*\(/.test(l));
  assert.equal(lines.length, 1, lines.join(' | '));
  assert.match(lines[0], /^\s*if \(target\.closest\('\[data-folder-one-pick\]'\)\) \{ pickOneFolder\(store\)\.then\(/);
});

/* ── 6. the rest ────────────────────────────────────────────────────────────────────────────── */

await check('a student gone from the year, no year, and a store that refuses: refused, nothing written', async () => {
  const store = await aYear();
  assert.equal(one.saveFolderOne(store, 'NOBODY', { text: JOY_FOLDER }).code, 'no_student');
  assert.equal(one.planFolderOne(null, 'JOY01', { text: JOY_FOLDER }).code, 'no_year');
  const refusing = { getDoc: () => store.getDoc(), update: () => { throw new Error('This window is read-only.'); } };
  const out = one.saveFolderOne(refusing, 'JOY01', { text: JOY_FOLDER });
  assert.deepEqual([out.ok, out.code, out.message], [false, 'not_saved', 'This window is read-only.']);
  assert.equal(student(store, 'JOY01').folderId, undefined);
});

await check('a year change while the dialog is open: Save folder writes nothing and says so', async () => {
  const store = await aYear();
  roster.openFolderOne(store, null, 'JOY01');
  els.folderOneInput.value = JOY_FOLDER;
  roster.forgetImport();
  assert.equal(roster.commitFolderOne(store), null);
  assert.match(els.folderOneNote.textContent, /no longer open, so nothing has been saved/);
  assert.equal(student(store, 'JOY01').folderId, undefined);
});

await check('the markup, the writing controls and the service worker', async () => {
  const html = read('index.html');
  for (const id of IDS.slice(0, 10)) assert.ok(html.includes(`id="${id}"`), id);
  assert.match(html, /<button class="class-action-btn" type="button" id="folderOnePickBtn" data-folder-one-pick>Pick one folder…<\/button>/);
  assert.match(html, /<button class="class-action-btn primary" type="button" id="folderOneSaveBtn" data-folder-one-save>Save folder<\/button>/);
  assert.match(html, /<input class="field-input" type="text" id="folderOneInput" data-folder-one-input/);
  const { WRITE_CONTROLS, WRITING_DIALOGS } = await import('../../app/shell/edit-strip.js');
  assert.ok(WRITE_CONTROLS.includes('[data-folder-one]'));
  assert.ok(WRITE_CONTROLS.includes('[data-folder-one-save]'));
  assert.ok(WRITING_DIALOGS.includes('folderOneModal'));
  const sw = read('sw.js');
  assert.ok(sw.includes("'./shell/folder-one.js',"));
});

await new Promise((r) => realSetTimeout(r, 50));
console.log(results.join('\n'));
if (failures) { console.log(`\n${failures} failing`); process.exitCode = 1; }

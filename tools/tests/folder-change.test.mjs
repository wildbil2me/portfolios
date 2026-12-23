/* A student's folder changed or removed later (WO-2.6), in bare Node: app/shell/folder-one.js (the plans and
   the two writes) and the change dialog in app/shell/roster.js, against the real store (app/shell/store.js)
   on an in-memory backend and a stand-in page; then the proof that nothing else holds a folder.

     - CHANGE: Change folder… on a student with a folder opens the dialog in its change mode; Review change
       writes nothing and shows old → new; the confirmation's Change folder saves the new id (and the name,
       if picked) in ONE store.update(). An old folder's name never stays beside a new id.
     - REMOVE: Remove folder… shows old → No folder yet; the confirmation deletes `folderId` and
       `folderName` (absent = no folder yet, data-model.md) in ONE update. The student is "No folder yet"
       on the Roster and in the no-folder list, and the backup nag still counts the other students' folders.
     - CANCEL: Cancel, ✕, Escape (all closeModal()) and Back, from either view, write nothing.
     - NOTHING CARRIES A FOLDER FORWARD (rubricPrint §15; core-contract.md § 2a): the `prints` record has no
       folder field, the QR payload builder takes no folder, the print path never names one, and nothing in
       app/core/ writes `folderId`. Outside the core, every write of `folderId` is on a student record, in a
       file listed below with why.

   Every name and folder id here is made up (CLAUDE.md: no student data in the repo).

   Run:  node tools/tests/folder-change.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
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

/* ── the stand-in page (folder-one.test.mjs's) ──────────────────────────────────────────────── */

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

const IDS = ['folderOneModal', 'folderOnePanel', 'folderOneTitle', 'folderOneEditView', 'folderOneLead', 'folderOneField',
  'folderOneInput', 'folderOnePicked', 'folderOneError', 'folderOneNote', 'folderOnePickBtn', 'folderOneRemoveBtn',
  'folderOneSaveBtn', 'folderOneConfirmView', 'folderOneConfirmLead', 'folderOneCompare', 'folderOneConfirmNote',
  'folderOneConfirmError', 'folderOneBackBtn', 'folderOneConfirmCancelBtn', 'folderOneConfirmBtn',
  'rosterTitleClass', 'rosterStatus', 'rosterStats', 'rosterBody', 'srLive'];
const els = {};
for (const id of IDS) els[id] = new FakeElement('div', id);
for (const id of ['folderOneModal', 'folderOnePicked', 'folderOneError', 'folderOneNote', 'folderOneRemoveBtn',
  'folderOneConfirmView', 'folderOneConfirmError', 'rosterStatus']) els[id].classList.add('hidden');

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
const { closeModal } = await import('../../app/shell/modal.js');
const { folderGaps } = await import('../../app/shell/folder-gaps.js');
const { describe, hasSomethingToLose, nagDue } = await import('../../app/shell/backup-file.js');
const { buildPayload, readPayload } = await import('../../app/core/logic/payload.js');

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
const LIAM_OLD = 'fakeFolderIdChgLiam001';
const LIAM_NEW = 'fakeFolderIdChgLiam002';
const MAYA_FOLDER = 'fakeFolderIdChgMaya003';
const PASTED = 'fakeFolderIdChgPaste04';
const OMAR_FOLDER = 'fakeFolderIdChgOmar010';

/* Block A: Joy Adeyemi (no folder), Liam Byrne (a picked folder, with its name), Maya Chen (a pasted
   folder, id only). Omar Haddad is dropped (on no roster) and holds a folder. */
function yearContent() {
  return {
    classes: [{ id: 'c_a', name: 'Block A', archived: false, roster: ['JOY01', 'LIAM02', 'MAYA03'] }],
    students: [
      { id: 'JOY01', idFrom: 'random', first: 'Joy', last: 'Adeyemi' },
      { id: 'LIAM02', idFrom: 'csv', first: 'Liam', last: 'Byrne', folderId: LIAM_OLD, folderName: 'Byrne, Liam' },
      { id: 'MAYA03', idFrom: 'random', first: 'Maya', last: 'Chen', folderId: PASTED },
      { id: 'OMAR10', idFrom: 'random', first: 'Omar', last: 'Haddad', folderId: OMAR_FOLDER },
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
const shown = (id) => !els[id].classList.contains('hidden');
const rowOf = (name) => els.rosterBody.all().filter((n) => n.tagName === 'tr').find((r) => r.textContent.includes(name));

/* ── 1. the button, on a student with a folder only ─────────────────────────────────────────── */

await check('the Roster row of a student with a folder has Change folder…, named for them; a student with none has not', async () => {
  const store = await aYear();
  roster.paintRoster(store, 'c_a');
  const liam = rowOf('Byrne, Liam').all().find((n) => n.getAttribute && n.getAttribute('data-folder-change') !== null);
  assert.ok(liam, 'Liam has Change folder…');
  assert.equal(liam.tagName, 'button');
  assert.equal(liam.textContent, 'Change folder…');
  assert.equal(liam.getAttribute('data-folder-change'), 'LIAM02');
  assert.equal(liam.getAttribute('aria-label'), 'Change folder for Byrne, Liam');
  assert.equal(liam.getAttribute('aria-haspopup'), 'dialog');
  assert.ok(liam.classes.has('class-action-btn'));
  const joy = rowOf('Adeyemi, Joy').all().find((n) => n.getAttribute && n.getAttribute('data-folder-change') !== null);
  assert.equal(joy, undefined, 'Joy has no folder: Set folder… in the callout is hers');
  /* And each dialog only opens for its own kind of student. */
  assert.equal(roster.openFolderChange(store, null, 'JOY01'), false);
  assert.equal(roster.openFolderChange(store, null, 'NOBODY'), false);
  assert.equal(roster.openFolderOne(store, null, 'LIAM02'), false);
});

/* ── 2. change: old → new before saving, then the new id (and name, if picked) ──────────────── */

await check('Change folder: Review change writes nothing and shows old → new; Change folder saves the new id in ONE update', async () => {
  const real = await aYear();
  const { store, updates } = counting(real);
  const before = structuredClone(real.getDoc());
  const opener = new FakeElement('button');
  assert.equal(roster.openFolderChange(store, opener, 'LIAM02'), true);
  assert.ok(shown('folderOneModal') && shown('folderOneEditView') && !shown('folderOneConfirmView'));
  assert.equal(els.folderOneTitle.textContent, 'Change Byrne, Liam’s folder');
  assert.match(els.folderOneLead.textContent, /^Byrne, Liam’s folder is “Byrne, Liam”\. .*Nothing changes until you confirm\.$/);
  assert.ok(shown('folderOneRemoveBtn'), 'Remove folder… is offered for a change');
  assert.equal(els.folderOneSaveBtn.textContent, 'Review change');
  assert.equal(els.folderOneInput.value, '', 'the field starts empty');
  assert.equal(document.activeElement, els.folderOneInput);

  els.folderOneInput.value = `https://drive.google.com/drive/folders/${LIAM_NEW}?usp=sharing`;
  roster.changeFolderOneInput(store);
  assert.equal(roster.commitFolderOne(store), null, 'Review change saves nothing');
  assert.equal(updates(), 0);
  assert.deepEqual(real.getDoc(), before, 'the year is as it was');
  assert.ok(!shown('folderOneEditView') && shown('folderOneConfirmView'), 'the confirmation replaces the field (MODAL-06)');
  assert.equal(els.folderOnePanel.getAttribute('aria-describedby'), 'folderOneConfirmLead');
  assert.equal(els.folderOneTitle.textContent, 'Change Byrne, Liam’s folder?');
  assert.match(els.folderOneConfirmLead.textContent,
    /^Byrne, Liam’s folder will be the folder id “fakeFolderIdChgLiam002” in place of “Byrne, Liam”\. Nothing has changed yet\.$/);
  const sides = els.folderOneCompare.children;
  assert.equal(sides.length, 2, 'two cards: now and after');
  assert.deepEqual(sides[0].children.map((k) => k.textContent), ['Now', 'Byrne, Liam', LIAM_OLD], 'old');
  assert.deepEqual(sides[1].children.map((k) => k.textContent),
    ['After you confirm', LIAM_NEW, 'A folder id: its name shows once the folder is picked'], 'new');
  assert.match(els.folderOneConfirmNote.textContent, /Work already filed stays in the old folder/);
  assert.equal(els.folderOneConfirmBtn.textContent, 'Change folder');
  assert.ok(els.folderOneConfirmBtn.classes.has('primary'));
  assert.equal(document.activeElement, els.folderOneConfirmCancelBtn, 'Cancel first');

  const out = roster.confirmFolderOne(store);
  assert.deepEqual(out, { classIds: ['c_a'], studentId: 'LIAM02' });
  assert.equal(updates(), 1, 'one store.update()');
  await real.flush();
  assert.equal(real.getDoc().rev, before.rev + 1, 'rev up by one: one save');
  assert.deepEqual(student(real, 'LIAM02'), { id: 'LIAM02', idFrom: 'csv', first: 'Liam', last: 'Byrne', folderId: LIAM_NEW },
    'the new id, and the old folder\'s name gone: a pasted link has no name');
  assert.deepEqual(real.getDoc().students.filter((s) => s.id !== 'LIAM02'), before.students.filter((s) => s.id !== 'LIAM02'),
    'no other student changed');
  assert.ok(!shown('folderOneModal'), 'closed');
  assert.equal(document.activeElement, opener, 'focus back to the opener (MODAL-04)');
  roster.paintRoster(real, 'c_a');
  assert.match(els.rosterStatus.textContent,
    /^✓ Changed Byrne, Liam’s folder from “Byrne, Liam” to the folder id “fakeFolderIdChgLiam002”\. The next filing goes there/);
  assert.equal(rowOf('Byrne, Liam').all().find((n) => n.classes.has('pf-folder')).textContent, LIAM_NEW);
});

await check('Change folder by a pick saves the new id AND its name', async () => {
  const store = await aYear();
  roster.openFolderChange(store, null, 'MAYA03');
  assert.equal(roster.showFolderOnePick({ ok: true, folders: [{ id: MAYA_FOLDER, name: 'Chen, Maya – Portfolio' }] }, store, true), true);
  assert.equal(els.folderOneInput.value, MAYA_FOLDER);
  assert.equal(document.activeElement, els.folderOneSaveBtn, 'focus on Review change');
  assert.equal(roster.commitFolderOne(store), null);
  assert.deepEqual(els.folderOneCompare.children[0].children.map((k) => k.textContent),
    ['Now', PASTED, 'A folder id: its name shows once the folder is picked']);
  assert.deepEqual(els.folderOneCompare.children[1].children.map((k) => k.textContent),
    ['After you confirm', 'Chen, Maya – Portfolio', MAYA_FOLDER]);
  roster.confirmFolderOne(store);
  assert.deepEqual(student(store, 'MAYA03'), { id: 'MAYA03', idFrom: 'random', first: 'Maya', last: 'Chen',
    folderId: MAYA_FOLDER, folderName: 'Chen, Maya – Portfolio' });
});

await check('the same folder picked for a student who has only its id is a change (id → name); the same folder again is refused', async () => {
  const store = await aYear();
  const named = one.planFolderChange(store.getDoc(), 'MAYA03', { text: PASTED, picked: { id: PASTED, name: 'Chen, Maya' } });
  assert.equal(named.ok, true, named.message);
  assert.deepEqual([named.from, named.folderId, named.folderName], [{ folderId: PASTED, folderName: '' }, PASTED, 'Chen, Maya']);
  const out = one.saveFolderChange(store, 'MAYA03', { text: PASTED, picked: { id: PASTED, name: 'Chen, Maya' } }, named.from);
  assert.equal(out.ok, true, out.message);
  assert.deepEqual(student(store, 'MAYA03'), { id: 'MAYA03', idFrom: 'random', first: 'Maya', last: 'Chen', folderId: PASTED, folderName: 'Chen, Maya' });
  const rev = store.getDoc().rev;
  for (const input of [{ text: `https://drive.google.com/drive/folders/${LIAM_OLD}` },
    { text: LIAM_OLD, picked: { id: LIAM_OLD, name: 'Byrne, Liam' } }]) {
    const same = one.planFolderChange(store.getDoc(), 'LIAM02', input);
    assert.equal(same.code, 'same_folder');
    assert.equal(same.field, true);
    assert.match(same.message, /is Byrne, Liam’s folder already, so there is nothing to change\./);
  }
  assert.equal(store.getDoc().rev, rev);
});

await check('Change folder refuses as Set folder does (not a folder, held by another, empty), on the field, and saves nothing', async () => {
  const real = await aYear();
  const { store, updates } = counting(real);
  const before = structuredClone(real.getDoc());
  roster.openFolderChange(store, null, 'LIAM02');
  els.folderOneInput.value = 'https://docs.google.com/document/d/fakeDocIdForTheTest0001/edit';
  assert.equal(roster.commitFolderOne(store), null);
  assert.ok(shown('folderOneEditView') && !shown('folderOneConfirmView'), 'no confirmation for a refusal');
  assert.ok(els.folderOneField.classList.contains('invalid'));
  assert.match(els.folderOneError.textContent, /^✕ “https:\/\/docs\.google\.com.*not to a folder/);
  els.folderOneInput.value = OMAR_FOLDER;
  assert.equal(roster.commitFolderOne(store), null);
  assert.match(els.folderOneError.textContent, /The folder “fakeFolderIdChgOmar010” is already the folder of Haddad, Omar/);
  els.folderOneInput.value = '';
  assert.equal(roster.commitFolderOne(store), null);
  assert.match(els.folderOneError.textContent, /Paste the link to Byrne, Liam’s new folder/);
  assert.equal(updates(), 0);
  assert.deepEqual(real.getDoc(), before);
  assert.equal(one.planFolderChange(real.getDoc(), 'JOY01', { text: LIAM_NEW }).code, 'no_folder');
  assert.equal(one.planFolderChange(null, 'LIAM02', { text: LIAM_NEW }).code, 'no_year');
  assert.equal(one.planFolderChange(real.getDoc(), 'NOBODY', { text: LIAM_NEW }).code, 'no_student');
});

/* ── 3. remove: old → none, then "No folder yet", and the nag still counts the rest ─────────── */

await check('Remove folder: the confirmation shows old → No folder yet; Remove folder deletes both fields in ONE update', async () => {
  const real = await aYear();
  const { store, updates } = counting(real);
  const before = structuredClone(real.getDoc());
  roster.openFolderChange(store, null, 'LIAM02');
  els.folderOneInput.value = 'typed, then Remove chosen instead';
  assert.equal(roster.reviewFolderRemove(store), true);
  assert.equal(updates(), 0, 'Remove folder… saves nothing');
  assert.deepEqual(real.getDoc(), before);
  assert.ok(shown('folderOneConfirmView') && !shown('folderOneEditView'));
  assert.equal(els.folderOneTitle.textContent, 'Remove Byrne, Liam’s folder?');
  assert.equal(els.folderOneConfirmLead.textContent, 'Byrne, Liam will have no folder. Nothing has changed yet.');
  assert.deepEqual(els.folderOneCompare.children[0].children.map((k) => k.textContent), ['Now', 'Byrne, Liam', LIAM_OLD]);
  assert.deepEqual(els.folderOneCompare.children[1].children.map((k) => k.textContent),
    ['After you confirm', 'No folder yet', 'Listed under No folder yet until a folder is set again.']);
  assert.match(els.folderOneConfirmNote.textContent, /^Nothing in Drive is moved or deleted/);
  assert.equal(els.folderOneConfirmBtn.textContent, 'Remove folder');
  assert.ok(els.folderOneConfirmBtn.classes.has('danger') && !els.folderOneConfirmBtn.classes.has('primary'), 'the red button');
  assert.equal(document.activeElement, els.folderOneConfirmCancelBtn, 'Cancel first');

  assert.deepEqual(roster.confirmFolderOne(store), { classIds: ['c_a'], studentId: 'LIAM02' });
  assert.equal(updates(), 1, 'one store.update()');
  await real.flush();
  assert.equal(real.getDoc().rev, before.rev + 1);
  const liam = student(real, 'LIAM02');
  assert.deepEqual(liam, { id: 'LIAM02', idFrom: 'csv', first: 'Liam', last: 'Byrne' }, 'the student, kept');
  assert.equal('folderId' in liam, false, 'absent, not emptied: absent = no folder yet');
  assert.equal('folderName' in liam, false);
  assert.deepEqual(real.getDoc().students.filter((s) => s.id !== 'LIAM02'), before.students.filter((s) => s.id !== 'LIAM02'));
});

await check('after Remove: the Roster shows "No folder yet" for the student, the no-folder list names them, and the backup nag still counts the other folders', async () => {
  const store = await aYear();
  const lastAt = Date.UTC(2026, 11, 16);
  const now = lastAt + 8 * 86400000;
  const was = describe(store.getDoc());
  assert.equal(was.folders, 3, 'Liam, Maya and Omar (dropped) have folders');
  roster.openFolderChange(store, null, 'LIAM02');
  roster.reviewFolderRemove(store);
  roster.confirmFolderOne(store);
  roster.paintRoster(store, 'c_a');
  const row = rowOf('Byrne, Liam');
  assert.match(row.textContent, /No folder yet/);
  assert.equal(row.all().find((n) => n.classes.has('pf-folder')), undefined);
  assert.equal(row.all().find((n) => n.getAttribute && n.getAttribute('data-folder-change') !== null), undefined,
    'no Change folder… on a student with no folder');
  const tiles = els.rosterStats.all().filter((n) => n.classes.has('stat')).map((t) => t.textContent);
  assert.deepEqual(tiles, ['3Students', '1With a folder', '2No folder yet']);
  assert.deepEqual(folderGaps(store.getDoc(), 'c_a').map((s) => s.id), ['JOY01', 'LIAM02'], 'back in the no-folder list');
  const after = describe(store.getDoc());
  assert.equal(after.folders, 2, 'the other students\' folders still counted: Maya and Omar');
  assert.equal(hasSomethingToLose(store.getDoc()), true);
  assert.equal(nagDue({ doc: store.getDoc(), lastAt, now }), true, 'a stale backup is still nagged about');
  /* The nag is not kept up by the students alone: with no student but the folder holders, the folders count. */
  assert.equal(hasSomethingToLose({ students: [], classes: [], portfolios: {} }), false);
});

/* ── 4. cancelling writes nothing ───────────────────────────────────────────────────────────── */

await check('Cancel, ✕ or Escape (closeModal) and Back, from the field or either confirmation, write nothing', async () => {
  const real = await aYear();
  const { store, updates } = counting(real);
  const before = structuredClone(real.getDoc());
  const paths = [
    /* the field view, with a folder in it, then Cancel */
    () => { roster.openFolderChange(store, null, 'LIAM02'); els.folderOneInput.value = LIAM_NEW; closeModal('folderOneModal'); },
    /* the change confirmation, then Cancel */
    () => { roster.openFolderChange(store, null, 'LIAM02'); els.folderOneInput.value = LIAM_NEW; roster.commitFolderOne(store); closeModal('folderOneModal'); },
    /* the remove confirmation, then Cancel */
    () => { roster.openFolderChange(store, null, 'LIAM02'); roster.reviewFolderRemove(store); closeModal('folderOneModal'); },
    /* the change confirmation, Back, then Cancel */
    () => {
      roster.openFolderChange(store, null, 'MAYA03'); els.folderOneInput.value = MAYA_FOLDER; roster.commitFolderOne(store);
      assert.equal(roster.backToFolderField(), true);
      assert.ok(shown('folderOneEditView') && !shown('folderOneConfirmView'), 'Back shows the field');
      assert.equal(els.folderOneInput.value, MAYA_FOLDER, 'as it was');
      assert.equal(els.folderOneTitle.textContent, 'Change Chen, Maya’s folder');
      assert.equal(document.activeElement, els.folderOneInput);
      closeModal('folderOneModal');
    },
    /* the remove confirmation, Back, then Cancel */
    () => { roster.openFolderChange(store, null, 'MAYA03'); roster.reviewFolderRemove(store); roster.backToFolderField(); closeModal('folderOneModal'); },
  ];
  for (const path of paths) {
    path();
    assert.ok(!shown('folderOneModal'), 'closed');
    assert.equal(updates(), 0, 'no store.update()');
    assert.deepEqual(real.getDoc(), before, 'the year is as it was');
  }
  /* A dialog opened again starts with no confirmation pending: its button saves nothing until reviewed. */
  roster.openFolderChange(store, null, 'LIAM02');
  assert.equal(roster.confirmFolderOne(store), null);
  assert.equal(updates(), 0);
});

/* ── 5. the confirmation is for the folder it showed ────────────────────────────────────────── */

await check('a folder changed elsewhere between the confirmation and the press is refused by name, and nothing is written', async () => {
  const store = await aYear();
  roster.openFolderChange(store, null, 'LIAM02');
  els.folderOneInput.value = LIAM_NEW;
  roster.commitFolderOne(store);
  /* Another route (a re-import, another window's save) gives Liam another folder meanwhile. */
  store.update((d) => { const s = d.students.find((x) => x.id === 'LIAM02'); s.folderId = MAYA_FOLDER; delete s.folderName; });
  const rev = store.getDoc().rev;
  assert.equal(roster.confirmFolderOne(store), null);
  assert.ok(shown('folderOneConfirmError'));
  assert.match(els.folderOneConfirmError.textContent,
    /Byrne, Liam’s folder has changed since this was shown: it is the folder id “fakeFolderIdChgMaya003” now, not “Byrne, Liam”\./);
  assert.equal(store.getDoc().rev, rev);
  assert.equal(student(store, 'LIAM02').folderId, MAYA_FOLDER);
  const removed = one.removeFolderOne(store, 'LIAM02', { folderId: LIAM_OLD, folderName: 'Byrne, Liam' });
  assert.equal(removed.code, 'folder_moved');
  assert.equal(student(store, 'LIAM02').folderId, MAYA_FOLDER);
  const refusing = { getDoc: () => store.getDoc(), update: () => { throw new Error('This window is read-only.'); } };
  const out = one.removeFolderOne(refusing, 'LIAM02', { folderId: MAYA_FOLDER, folderName: '' });
  assert.deepEqual([out.ok, out.code, out.message], [false, 'not_saved', 'This window is read-only.']);
  assert.equal(one.planFolderRemove(store.getDoc(), 'JOY01').code, 'no_folder');
});

/* ── 6. nothing carries a folder forward (rubricPrint §15) ──────────────────────────────────── */

function filesUnder(dir) {
  const out = [];
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) out.push(...filesUnder(p));
    else if (/\.(?:m?js)$/.test(e)) out.push(p);
  }
  return out;
}
const rel = (p) => relative(APP, p).split(sep).join('/');

/* A WRITE to `folderId`: an assignment (=, ??=, ||=, &&=), a delete, a computed or bracketed key, an
   Object.assign / defineProperty / Reflect.set naming it, or an object-literal key (`folderId:` or the
   shorthand `{ folderId }`). A comparison (`===`) and a ternary's `? x.folderId :` are reads. */
const FOLDER_WRITE = new RegExp([
  String.raw`\bfolderId\s*(?:\?\?|\|\||&&)?=(?!=)`,
  String.raw`\[\s*['"\`]folderId['"\`]\s*\]\s*(?:\?\?|\|\||&&)?=(?!=)`,
  String.raw`\bdelete\s+[^;]*\bfolderId\b`,
  String.raw`\bdelete\s+[^;]*\[\s*['"\`]folderId`,
  String.raw`\b(?:Object\s*\.\s*(?:assign|defineProperty|defineProperties)|Reflect\s*\.\s*set)\s*\([^;]*folderId`,
  String.raw`(?:^|[{,(])\s*['"]?folderId['"]?\s*:`,
  String.raw`[{,]\s*folderId\s*(?=[,}])`,
].join('|'));
const writesIn = (src) => code(src).split('\n').map((l, i) => ({ line: i + 1, text: l.trim() })).filter((l) => FOLDER_WRITE.test(l.text));

await check('the write grep catches every form of write it names, and no read (a test of the test)', () => {
  for (const w of ['s.folderId = x;', 'student.folderId=x', 'a.folderId ??= x', 'delete s.folderId;', "s['folderId'] = x",
    'delete s["folderId"]', 'Object.assign(s, { folderId })', 'return { ok: true, folderId: x };', '{ folderId }',
    'Reflect.set(s, "folderId", x)', '  folderId: x,']) {
    assert.ok(FOLDER_WRITE.test(w), 'a write: ' + w);
  }
  for (const r of ['if (s.folderId === x)', "typeof student.folderId === 'string' ? student.folderId : ''",
    'const id = s.folderId;', 'f(s.folderId)', 's.folderId !== x']) {
    assert.ok(!FOLDER_WRITE.test(r), 'a read: ' + r);
  }
});

await check('nothing in app/core/ writes `folderId` (core-contract.md § 4: "It does not set `folderId`")', () => {
  const files = filesUnder(join(APP, 'core'));
  assert.ok(files.length >= 10, 'the core is found: ' + files.length + ' files');
  /* Phase 5's filing record: its `folderId` (evidence of where a file went, data-model.md
     § Filings, never a lookup) is a write by this grep, listed here by name, with that reason (WO-5.4).
     WO-5.2: the file job is the first. Each of its hits is an object key, never a property written on a
     record: the folder read from the snapshot at upload time, handed to the adapter's uploadPdf() and
     returned in the section's answer as where the file went. */
  const CORE_EVIDENCE = {
    'core/logic/file-job.js': 'WO-5.2: the student\'s current folder, read from the snapshot at upload time, as uploadPdf()\'s argument and in each answer as evidence of where the file went; the student is never written',
    'core/logic/after-filing.js': 'WO-5.6: the folder a refused file was sent to, copied from the file job\'s answer, to tell whether the student has another now; the student is never written',
    'core/logic/run-record.js': 'WO-5.4: a filing\'s `folderId` and a run\'s `open` entry\'s, evidence of where a file went (data-model.md § Filings, § Runs), never a lookup; the student is never written',
    'core/logic/reconcile-drive.js': 'WO-5.7: a filing\'s `folderId`, handed to recordFiling(): the `open` entry\'s, or the folder Drive lists the file in when a lost filing is restored; evidence, never a lookup; the student is never written',
  };
  const all = files.flatMap((f) => writesIn(readFileSync(f, 'utf8')).map((w) => ({ file: rel(f), line: w.line, text: w.text })));
  const hits = all.filter((h) => !CORE_EVIDENCE[h.file]).map((h) => h.file + ':' + h.line + '  ' + h.text);
  assert.deepEqual(hits, [], hits.join('\n'));
  const RECEIVER = /\b\w+\s*\.\s*folderId\s*(?:\?\?|\|\||&&)?=(?!=)|\bdelete\b/;
  const onRecord = all.filter((h) => CORE_EVIDENCE[h.file] && RECEIVER.test(h.text));
  assert.deepEqual(onRecord.map((h) => h.file + ':' + h.line), [], 'the listed core file only names folderId as a key, never writes it on a record');
  for (const f of Object.keys(CORE_EVIDENCE)) assert.ok(all.some((h) => h.file === f), f + ' is listed and still names folderId');
});

/* Outside the core, every write of `folderId` is listed: the file, and why it is a student's folder or a
   value on the way to one. A new one fails until it is read and listed; a listed one gone fails too. */
const SHELL_WRITERS = {
  'google/upload-pdf.js': 'WO-5.2: the folder a filed PDF goes into, as uploadPdf()\'s argument and in the metadata sent in the request body (parents); no record is written',
  'shell/file-review.js': 'WO-4.7: rosterSnapshot(), the roster snapshot handed to classify() (core-contract.md § 2a), built field by field into a new object; the year document is read, never written',
  'shell/folder-one.js': 'WO-2.5 and WO-2.6: a plan\'s folderId, then the one write, on the one student (writeFolder())',
  'shell/roster-csv.js': 'WO-1.9: folderFrom()\'s answer, a CSV row\'s folder, and a new student\'s folderId on import',
  'shell/roster-folders.js': 'WO-2.4: the confirmed proposals, then the one write on each student',
  'shell/roster-hand.js': 'WO-1.13: the add-student dialog\'s folder, on the new student',
  'shell/roster-reconcile.js': 'WO-1.11: a re-import\'s folder, on the student it names',
  'shell/roster.js': 'WO-2.6: the student\'s folder as the change dialog\'s lead names it (a value, not a store write)',
};
await check('outside app/core/, every file that writes `folderId` is listed with why; a write ON A RECORD is on a student', () => {
  const files = filesUnder(APP).filter((f) => !/^(?:core|vendor|spike)\//.test(rel(f)));
  const found = {};
  for (const f of files) {
    const hits = writesIn(readFileSync(f, 'utf8'));
    if (hits.length) found[rel(f)] = hits;
  }
  assert.deepEqual(Object.keys(found).sort(), Object.keys(SHELL_WRITERS).sort(),
    'files that write folderId: ' + Object.keys(found).join(', '));
  /* A property write or delete is on a student: the receiver is `s` or `student` (the store's record). */
  const RECEIVER = /\b(\w+)\s*\.\s*folderId\s*(?:\?\?|\|\||&&)?=(?!=)|\bdelete\s+(\w+)\s*\.\s*folderId\b/;
  for (const [file, hits] of Object.entries(found)) {
    for (const h of hits) {
      const m = RECEIVER.exec(h.text);
      if (m) assert.ok(['s', 'student'].includes(m[1] || m[2]), file + ':' + h.line + ' writes folderId on ' + (m[1] || m[2]));
    }
  }
});

await check('the QR payload builder takes no folder: buildPayload(studentId, assignmentId), and its payload and reading hold none', async () => {
  assert.equal(buildPayload.length, 2, 'two parameters, the ids');
  const store = await aYear();
  const liam = student(store, 'LIAM02');
  const out = buildPayload(liam.id, 'a_k3j9x0q2mz');
  assert.equal(out.ok, true);
  assert.equal(out.payload, 'PF1|LIAM02|a_k3j9x0q2mz', 'the code on paper is the student and the assignment');
  assert.ok(!out.payload.includes(liam.folderId));
  assert.deepEqual(Object.keys(readPayload(out.payload)).sort(), ['assignmentId', 'kind', 'studentId']);
  /* Handed a whole student (folder and all) it refuses: it is never a carrier of the record. */
  assert.throws(() => buildPayload(liam, 'a_k3j9x0q2mz'), TypeError);
});

await check('the print path never names a folder: payload.js, qr-encode.js, ids.js and app/core/pdf/ (stamp, class PDF, preflight)', () => {
  const files = ['core/logic/payload.js', 'core/logic/qr-encode.js', 'core/logic/ids.js',
    ...filesUnder(join(APP, 'core', 'pdf')).map(rel)];
  for (const f of files) {
    const hit = code(read(f)).split('\n').find((l) => /folder/i.test(l));
    assert.equal(hit, undefined, f + ': ' + hit);
  }
});

await check('the `prints` record has no folder field: data-model.md\'s shape, and no code in app/ builds a print with one', () => {
  const model = readFileSync(join(REPO, 'docs', 'data-model.md'), 'utf8');
  const start = model.indexOf('"prints": [{');
  const end = model.indexOf('"filings": [{', start);
  assert.ok(start > 0 && end > start, 'the prints shape is found in data-model.md § The block');
  const shape = model.slice(start, end);
  const keys = [...shape.matchAll(/^\s*"(\w+)":/gm)].map((m) => m[1]);
  assert.ok(keys.includes('copies') && keys.includes('assignmentId'), 'the shape read: ' + keys.join(', '));
  assert.ok(!keys.some((k) => /folder/i.test(k)), 'no folder key: ' + keys.join(', '));
  assert.ok(!/"copies":\s*\[\{[^\]]*folder/i.test(shape), 'and none on a copy');
  /* Code that builds a print record: a push onto, or an assignment to, `prints` (or a print's `copies`).
     None exists before Phase 3's print; when it does, no line of its statement may name a folder. */
  const WRITER = /\b(?:prints|copies)\s*\.\s*(?:push|unshift|splice)\s*\(|\b(?:prints|copies)\s*=(?!=)|\b(?:prints|copies)\s*:\s*\[/;
  const files = filesUnder(APP).filter((f) => !/^(?:vendor|spike)\//.test(rel(f)));
  for (const f of files) {
    const lines = code(readFileSync(f, 'utf8')).split('\n');
    lines.forEach((l, i) => {
      if (!WRITER.test(l)) return;
      const statement = lines.slice(i, i + 12).join('\n').split(/;\s*$/m)[0];
      assert.ok(!/folder/i.test(statement), rel(f) + ':' + (i + 1) + ' builds a print record naming a folder');
    });
  }
  /* The core's one reader of prints, the quarantine, reads the folder from the student, never a print. */
  const q = code(read('core/logic/quarantine.js'));
  assert.ok(!/\b(?:job|print|copy|j)\s*\.\s*folder/i.test(q), 'no folder read off a print record');
  assert.match(q, /student\.folderId/, 'the folder is the student\'s, read at filing time');
});

/* ── 7. the markup, the writing controls and the service worker ─────────────────────────────── */

await check('the markup, the writing controls, the routes and the service worker', async () => {
  const html = read('index.html');
  for (const id of IDS.slice(0, 21)) assert.ok(html.includes(`id="${id}"`), id);
  assert.match(html, /<button class="class-action-btn delete hidden" type="button" id="folderOneRemoveBtn" data-folder-one-remove>Remove folder…<\/button>/);
  assert.match(html, /<button class="class-action-btn" type="button" id="folderOneBackBtn" data-folder-one-back>Back<\/button>/);
  assert.match(html, /<button class="class-action-btn" type="button" id="folderOneConfirmCancelBtn" data-modal-close>Cancel<\/button>/);
  assert.match(html, /id="folderOneConfirmBtn" data-folder-one-confirm>/);
  const { WRITE_CONTROLS, WRITING_DIALOGS } = await import('../../app/shell/edit-strip.js');
  for (const hook of ['[data-folder-change]', '[data-folder-one-remove]', '[data-folder-one-confirm]', '[data-folder-one-save]']) {
    assert.ok(WRITE_CONTROLS.includes(hook), hook + ' is refused in a read-only window');
  }
  assert.ok(WRITING_DIALOGS.includes('folderOneModal'));
  const shell = code(read('shell/shell.js'));
  assert.match(shell, /target\.closest\('\[data-folder-change\]'\)/);
  assert.match(shell, /openFolderChange\(store, changeFolder, changeFolder\.getAttribute\('data-folder-change'\)\)/);
  assert.match(shell, /if \(target\.closest\('\[data-folder-one-confirm\]'\)\) \{\s*const done = confirmFolderOne\(store\);\s*afterFolderChange\(done\);\s*if \(done && done\.retry !== undefined\) fileAgain\(store, done\.retry\);\s*return;\s*\}/);
  assert.match(shell, /if \(target\.closest\('\[data-folder-one-back\]'\)\) \{ backToFolderField\(\); return; \}/);
  /* The read-only refusal comes before every route (shell.js: `readOnly && target.closest(WRITE_CONTROLS)`). */
  assert.ok(shell.indexOf('if (readOnly && target.closest(WRITE_CONTROLS))') < shell.indexOf("'[data-folder-change]'"));
  const sw = read('sw.js');
  assert.ok(sw.includes("'./shell/folder-one.js',"));
});

await new Promise((r) => realSetTimeout(r, 50));
console.log(results.join('\n'));
if (failures) { console.log(`\n${failures} failing`); process.exitCode = 1; }

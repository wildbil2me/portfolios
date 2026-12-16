/* Folders matched to students, the shell's half (WO-2.4): app/shell/roster-folders.js (the plan and the
   one save) and the confirmation dialog in app/shell/roster.js, in bare Node, against the real store
   (app/shell/store.js) on an in-memory backend and a stand-in page.

     - THE PLAN: proposals grouped by class, the class it was opened from first; a student in two classes
       listed once; the students of an archived class and the dropped not matched; the counts of folders
       (matched + unsure + no student) add up to the number picked; the folders offered by hand are those
       not matched; the other classes' students counted, not listed.
     - THE TICKS: a folder that sets or repeats one starts ticked; one that CHANGES a folder never does.
     - ONE SAVE: what is ticked or chosen by hand is written in one store.update() (`rev` up by one),
       `folderId` and `folderName` and nothing else on the student; an unticked change leaves the folder
       as it was; a folder chosen for two students, nothing ticked, a year changed under the dialog and a
       store that refuses each write nothing at all.
     - THE DIALOG: every folder returned is on screen as matched, unsure or with no student, in that many
       rows, and the tiles say so; the toggles start as the ticks; a change reads old → new; a student
       with no folder is given a left-over one from a menu and it saves; Cancel writes nothing.
     - A FOLDER ANOTHER STUDENT HOLDS (correction 2): counted over every student in the year document
       (the dropped and the archived class's too), a proposal of one starts unticked under a caution naming
       the holder, the menus mark one, and a save that would leave two students on one folder is refused
       by name and writes nothing, unless the same save moves the holder off it.

   Every name and folder here is made up (CLAUDE.md: no student data in the repo).

   Run:  node tools/tests/folder-setup.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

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
    this.children = []; this.attrs = {}; this.title = ''; this.parent = null; this.selected = false;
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
  append(...kids) { for (const k of kids) { if (k && typeof k === 'object') k.parent = this; this.children.push(k); } }
  focus() { document.activeElement = this; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  hasAttribute(k) { return k in this.attrs; }
  addEventListener() {}
  removeEventListener() {}
  closest(sel) {
    const want = sel.replace(/^\./, '');
    for (let n = this; n; n = n.parent) if (n.classes && n.classes.has(want)) return n;
    return null;
  }
  querySelector() { return null; }
  querySelectorAll() { return []; }
}

const IDS = ['folderSetupModal', 'folderSetupTitle', 'folderSetupLead', 'folderSetupCounts', 'folderSetupPlan',
  'folderSetupError', 'folderSetupSaveBtn', 'folderSetupCancelBtn', 'rosterStatus', 'srLive'];
const els = {};
for (const id of IDS) els[id] = new FakeElement('div', id);
for (const id of ['folderSetupModal', 'folderSetupPlan', 'folderSetupError', 'folderSetupSaveBtn']) els[id].classList.add('hidden');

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
/* live-region.js writes a moment later; that timer must not hold the test open. */
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...rest) => { const t = realSetTimeout(fn, ms, ...rest); if (t && t.unref) t.unref(); return t; };

const { createStore } = await import('../../app/shell/store.js');
const folders = await import('../../app/shell/roster-folders.js');
const roster = await import('../../app/shell/roster.js');
const { planFolderSetup, defaultTicks, checkChoices, saveFolderSetup, planKey } = folders;

/* ── a year, on the real store ──────────────────────────────────────────────────────────────── */

function memoryBackend() {
  const records = new Map();
  const b = {
    records, puts: 0,
    async get(year) { const r = records.get(year); return r ? structuredClone(r) : undefined; },
    async keys() { return [...records.keys()]; },
    put(doc) { b.puts++; records.set(doc.year, structuredClone(doc)); return Promise.resolve(); },
  };
  return b;
}

function makeStore(backend) {
  let seq = 0;
  const prefs = { year: '' };
  return createStore({
    backend,
    rememberYear: (y) => { prefs.year = y; },
    rememberedYear: () => prefs.year,
    setTimer: (fn) => setImmediate(fn),
    clearTimer: (t) => clearImmediate(t),
    now: () => new Date(2026, 11, 16, 9, 0, 0),
    uuid: () => 'test-doc-' + (++seq),
    log: { error: () => {}, info: () => {} },
  });
}

/*
  Period 3 (the class it is opened from): Joy Adeyemi (no folder), Liam O'Brien (a folder, which the pick
  changes), Ana Smith-Jones (this folder already), Maria Garcia, and Sam Okafor (no folder in the pick).
  Period 5: Maria Garcia (the same name), Kai Tanaka (no folder), and Joy Adeyemi again (in both classes).
  Period 7: Ivy Park and Theo Byrne (no folder in the pick, a class the pick never touches).
  Old Period (archived): Nia Rao. Dropped (on no roster): Omar Haddad.
*/
function yearContent() {
  return {
    classes: [
      { id: 'c_p3', name: 'Period 3', archived: false, roster: ['JOY01', 'LIAM02', 'ANA003', 'MARIA4', 'SAM005'] },
      { id: 'c_p5', name: 'Period 5', archived: false, roster: ['MARIA6', 'KAI007', 'JOY01'] },
      { id: 'c_p7', name: 'Period 7', archived: false, roster: ['IVY008', 'THEO09'] },
      { id: 'c_old', name: 'Old Period', archived: true, roster: ['NIA010'] },
    ],
    students: [
      { id: 'JOY01', idFrom: 'random', first: 'Joy', last: 'Adeyemi' },
      { id: 'LIAM02', idFrom: 'csv', first: 'Liam', last: 'O\'Brien', folderId: 'fakeFolderOld02', folderName: 'Liam (old)' },
      { id: 'ANA003', idFrom: 'manual', first: 'Ana', last: 'Smith-Jones', folderId: 'fakeFolderId0003', folderName: 'Smith-Jones, Ana' },
      { id: 'MARIA4', idFrom: 'random', first: 'Maria', last: 'Garcia' },
      { id: 'SAM005', idFrom: 'random', first: 'Sam', last: 'Okafor' },
      { id: 'MARIA6', idFrom: 'random', first: 'María', last: 'García' },
      { id: 'KAI007', idFrom: 'random', first: 'Kai', last: 'Tanaka' },
      { id: 'IVY008', idFrom: 'random', first: 'Ivy', last: 'Park' },
      { id: 'THEO09', idFrom: 'random', first: 'Theo', last: 'Byrne' },
      { id: 'NIA010', idFrom: 'random', first: 'Nia', last: 'Rao' },
      { id: 'OMAR11', idFrom: 'random', first: 'Omar', last: 'Haddad' },
    ],
  };
}

/* The Picker's answer: seven folders. */
const PICK = [
  { id: 'fakeFolderId0001', name: 'Adeyemi, Joy – Portfolio' },
  { id: 'fakeFolderId0002', name: 'O’Brien, Liam – Portfolio' },
  { id: 'fakeFolderId0003', name: 'Smith-Jones, Ana – Portfolio' },
  { id: 'fakeFolderId0004', name: 'Garcia, Maria – Portfolio' },
  { id: 'fakeFolderId0005', name: 'Rao, Nia – Portfolio' },
  { id: 'fakeFolderId0006', name: 'Haddad, Omar – Portfolio' },
  { id: 'fakeFolderId0007', name: 'Okafor S – Portfolio' },
];

async function aYear(change) {
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  const content = yearContent();
  if (change) change(content);
  store.update((d) => { Object.assign(d, content); });
  await store.flush();
  return { store, backend };
}

async function assertUnchanged(store, backend, act) {
  const doc = structuredClone(store.getDoc());
  const stored = structuredClone(backend.records.get(doc.year));
  const puts = backend.puts;
  const out = await act();
  await store.flush();
  assert.deepEqual(store.getDoc(), doc, 'the open document changed');
  assert.deepEqual(backend.records.get(doc.year), stored, 'the stored record changed');
  assert.equal(backend.puts, puts, 'something was written');
  return out;
}

const studentOf = (store, id) => store.getDoc().students.find((s) => s.id === id);

/* ── 1. the plan ────────────────────────────────────────────────────────────────────────────── */

await check('the plan: proposals by class, the opened class first; one student in two classes listed once, under it', async () => {
  const { store } = await aYear();
  const plan = planFolderSetup(store.getDoc(), PICK, 'c_p5');
  assert.deepEqual(plan.groups.map((g) => g.className), ['Period 5', 'Period 3'], 'opened from Period 5');
  assert.deepEqual(plan.groups[0].rows.map((r) => r.student.id), ['JOY01'], 'Joy is in both, so under Period 5');
  assert.deepEqual(plan.groups[1].rows.map((r) => [r.student.id, r.kind]), [['LIAM02', 'changes'], ['ANA003', 'repeats']]);
  const from3 = planFolderSetup(store.getDoc(), PICK, 'c_p3');
  assert.deepEqual(from3.groups.map((g) => g.className), ['Period 3']);
  assert.deepEqual(from3.groups[0].rows.map((r) => [r.folder.id, r.student.id, r.kind]), [
    ['fakeFolderId0001', 'JOY01', 'sets'], ['fakeFolderId0002', 'LIAM02', 'changes'], ['fakeFolderId0003', 'ANA003', 'repeats'],
  ]);
});

await check('the plan: Maria Garcia in two classes is unsure; the archived class and the dropped are not matched; the counts add up', async () => {
  const { store } = await aYear();
  const plan = planFolderSetup(store.getDoc(), PICK, 'c_p3');
  assert.deepEqual(plan.ambiguous.map((a) => [a.reason, a.folders.map((f) => f.id), a.students.map((s) => s.student.id)]),
    [['same_name', ['fakeFolderId0004'], ['MARIA4', 'MARIA6']]]);
  assert.deepEqual(plan.unmatchedFolders.map((u) => u.folder.id), ['fakeFolderId0005', 'fakeFolderId0006', 'fakeFolderId0007'],
    'Nia (archived class), Omar (dropped) and a folder with an initial');
  assert.deepEqual(plan.counts, { picked: 7, matched: 3, unsure: 1, noStudent: 3 });
  assert.equal(plan.counts.matched + plan.counts.unsure + plan.counts.noStudent, plan.counts.picked);
  assert.deepEqual(plan.handFolders.map((f) => f.id), ['fakeFolderId0004', 'fakeFolderId0005', 'fakeFolderId0006', 'fakeFolderId0007']);
});

await check('the plan: who is listed to give a folder by hand; Period 7, which the pick never touched, is counted, not listed', async () => {
  const { store } = await aYear();
  const plan = planFolderSetup(store.getDoc(), PICK, 'c_p3');
  assert.deepEqual(plan.handStudents.map((h) => [h.student.id, h.unsure]),
    [['MARIA4', 'same_name'], ['MARIA6', 'same_name'], ['SAM005', ''], ['KAI007', '']],
    'the unsure first, then Period 3 and Period 5 (the pick matched there)');
  assert.equal(plan.othersUnlisted, 2, 'Ivy and Theo');
  assert.deepEqual(plan.handStudents[1].classNames, ['Period 5']);
});

await check('the ticks: sets and repeats start ticked; a change NEVER does', async () => {
  const { store } = await aYear();
  const plan = planFolderSetup(store.getDoc(), PICK, 'c_p3');
  assert.deepEqual([...defaultTicks(plan)].sort(), ['ANA003', 'JOY01']);
  assert.ok(!defaultTicks(plan).has('LIAM02'));
});

/* ── 2. one save ────────────────────────────────────────────────────────────────────────────── */

await check('saving the default ticks: folderId and folderName on exactly those students, in one save (rev up by one), nothing else changed', async () => {
  const { store, backend } = await aYear();
  const before = structuredClone(store.getDoc());
  const plan = planFolderSetup(store.getDoc(), PICK, 'c_p3');
  const puts = backend.puts;
  const out = saveFolderSetup(store, plan, { ticked: defaultTicks(plan), byHand: new Map() });
  assert.equal(out.ok, true, out.message);
  await store.flush();
  assert.equal(backend.puts, puts + 1, 'one write');
  assert.equal(store.getDoc().rev, before.rev + 1, 'rev up by one');
  assert.deepEqual(out.counts, { sets: 1, changes: 0, repeats: 1 });
  const after = store.getDoc();
  for (const s of before.students) {
    const now = after.students.find((x) => x.id === s.id);
    if (s.id === 'JOY01') {
      assert.deepEqual(now, Object.assign({}, s, { folderId: 'fakeFolderId0001', folderName: 'Adeyemi, Joy – Portfolio' }));
    } else if (s.id === 'ANA003') {
      assert.deepEqual(now, Object.assign({}, s, { folderName: 'Smith-Jones, Ana – Portfolio' }), 'the same id, the name as Google gives it now');
    } else {
      assert.deepEqual(now, s, s.id + ' is as it was');
    }
  }
  assert.deepEqual(after.classes, before.classes, 'no roster changes');
  assert.equal(studentOf(store, 'JOY01').first, 'Joy', 'the folder name is never copied into the name');
  assert.deepEqual(backend.records.get(after.year).students, after.students, 'and it is what is stored');
});

await check('a change left unticked leaves that student\'s folder unchanged; ticked, it is old → new', async () => {
  const { store } = await aYear();
  const plan = planFolderSetup(store.getDoc(), PICK, 'c_p3');
  const ticked = defaultTicks(plan);
  saveFolderSetup(store, plan, { ticked, byHand: new Map() });
  await store.flush();
  assert.equal(studentOf(store, 'LIAM02').folderId, 'fakeFolderOld02');
  assert.equal(studentOf(store, 'LIAM02').folderName, 'Liam (old)');
  const again = planFolderSetup(store.getDoc(), PICK, 'c_p3');
  const out = saveFolderSetup(store, again, { ticked: new Set(['LIAM02']), byHand: new Map() });
  assert.equal(out.ok, true);
  assert.deepEqual(out.counts, { sets: 0, changes: 1, repeats: 0 });
  assert.equal(studentOf(store, 'LIAM02').folderId, 'fakeFolderId0002');
  assert.equal(studentOf(store, 'LIAM02').folderName, 'O’Brien, Liam – Portfolio');
});

await check('an unmatched student given an unmatched folder by hand saves; an unsure student given the unsure folder too', async () => {
  const { store } = await aYear();
  const plan = planFolderSetup(store.getDoc(), PICK, 'c_p3');
  const rev = store.getDoc().rev;
  const byHand = new Map([['SAM005', 'fakeFolderId0007'], ['MARIA4', 'fakeFolderId0004']]);
  const out = saveFolderSetup(store, plan, { ticked: new Set(), byHand });
  assert.equal(out.ok, true, out.message);
  await store.flush();
  assert.equal(store.getDoc().rev, rev + 1);
  assert.equal(studentOf(store, 'SAM005').folderId, 'fakeFolderId0007');
  assert.equal(studentOf(store, 'SAM005').folderName, 'Okafor S – Portfolio');
  assert.equal(studentOf(store, 'MARIA4').folderId, 'fakeFolderId0004');
  assert.equal(studentOf(store, 'MARIA6').folderId, undefined, 'the other Maria is untouched');
});

await check('one folder chosen by hand for two students is refused by name, and nothing is written', async () => {
  const { store, backend } = await aYear();
  const plan = planFolderSetup(store.getDoc(), PICK, 'c_p3');
  const byHand = new Map([['MARIA4', 'fakeFolderId0004'], ['MARIA6', 'fakeFolderId0004']]);
  const out = await assertUnchanged(store, backend, () => saveFolderSetup(store, plan, { ticked: defaultTicks(plan), byHand }));
  assert.equal(out.ok, false);
  assert.equal(out.code, 'folder_twice');
  assert.match(out.message, /“Garcia, Maria – Portfolio” is chosen for Garcia, Maria and García, María\. .*Nothing has been saved\./);
});

await check('a folder or a student the plan does not offer by hand is ignored: a matched folder cannot be given twice', async () => {
  const { store } = await aYear();
  const plan = planFolderSetup(store.getDoc(), PICK, 'c_p3');
  const check1 = checkChoices(plan, { ticked: new Set(['JOY01']), byHand: new Map([['SAM005', 'fakeFolderId0001'], ['IVY008', 'fakeFolderId0005']]) });
  assert.deepEqual(check1.writes.map((w) => [w.studentId, w.folderId]), [['JOY01', 'fakeFolderId0001']]);
});

await check('nothing ticked or chosen: refused, nothing written; Cancel (no save at all) writes nothing', async () => {
  const { store, backend } = await aYear();
  const plan = planFolderSetup(store.getDoc(), PICK, 'c_p3');
  const out = await assertUnchanged(store, backend, () => saveFolderSetup(store, plan, { ticked: new Set(), byHand: new Map() }));
  assert.equal(out.code, 'nothing');
  await assertUnchanged(store, backend, () => planFolderSetup(store.getDoc(), PICK, 'c_p3'));
});

await check('the year changed under the dialog: refused, nothing written, and the new plan handed back', async () => {
  const { store, backend } = await aYear();
  const plan = planFolderSetup(store.getDoc(), PICK, 'c_p3');
  store.update((d) => { d.students.find((s) => s.id === 'JOY01').folderId = 'fakeFolderElse'; });
  await store.flush();
  const out = await assertUnchanged(store, backend, () => saveFolderSetup(store, plan, { ticked: defaultTicks(plan), byHand: new Map() }));
  assert.equal(out.code, 'changed');
  assert.notEqual(planKey(out.plan), planKey(plan));
  assert.equal(out.plan.groups[0].rows[0].kind, 'changes', 'Joy now has a folder, so the pick would change it');
});

await check('a store that refuses (a read-only window): not_saved, and nothing changed', async () => {
  const { store } = await aYear();
  const plan = planFolderSetup(store.getDoc(), PICK, 'c_p3');
  const doc = structuredClone(store.getDoc());
  const refusing = { getDoc: () => store.getDoc(), update: () => { throw new Error('read-only'); } };
  const out = saveFolderSetup(refusing, plan, { ticked: defaultTicks(plan), byHand: new Map() });
  assert.deepEqual([out.ok, out.code], [false, 'not_saved']);
  assert.deepEqual(store.getDoc(), doc);
});

await check('a folder with no name, chosen by hand: folderId written, and no folderName kept from an older folder', async () => {
  const { store } = await aYear();
  const pick = [{ id: 'fakeFolderId0009', name: '' }];
  const plan = planFolderSetup(store.getDoc(), pick, 'c_p3');
  const out = saveFolderSetup(store, plan, { ticked: new Set(), byHand: new Map([['LIAM02', 'fakeFolderId0009']]) });
  assert.equal(out.ok, true, out.message);
  assert.equal(studentOf(store, 'LIAM02').folderId, 'fakeFolderId0009');
  assert.ok(!('folderName' in studentOf(store, 'LIAM02')));
});

/* ── 3. the dialog ──────────────────────────────────────────────────────────────────────────── */

/* Every node in a drawn tree, depth first. */
const nodes = (n) => [n].concat(...(n.children || []).filter((k) => k && typeof k === 'object').map(nodes));
const rowsIn = (n) => nodes(n).filter((x) => x.classes.has('row'));
const textOf = (n) => nodes(n).map((x) => x.ownText).filter(Boolean).join(' | ');

await check('after a pick: every folder returned is on screen as matched, unsure or with no student, and the tiles add up', async () => {
  const { store, backend } = await aYear();
  const button = new FakeElement('button', 'rosterFoldersBtn');
  await assertUnchanged(store, backend, () => roster.showFolderSetup({ ok: true, folders: PICK }, store, 'c_p3', button));
  assert.equal(els.folderSetupModal.classList.contains('hidden'), false, 'open');
  assert.equal(els.folderSetupTitle.textContent, '7 folders chosen');
  assert.match(els.folderSetupLead.textContent, /You chose 7 folders from Period 3’s Roster: 3 matched a student by name, 1 is unsure and 3 matched no student\./);
  const tiles = els.folderSetupCounts.children.map((t) => [t.children[1].textContent, Number(t.children[0].textContent)]);
  assert.deepEqual(tiles, [['Matched', 3], ['Unsure', 1], ['No student', 3]]);
  assert.equal(tiles.reduce((n, [, v]) => n + v, 0), PICK.length, 'the tiles add up to the number picked');
  const plan = els.folderSetupPlan;
  const lists = plan.children.filter((c) => c.classes.has('pick-list'));
  const [proposals, loose] = lists;
  assert.equal(lists.length, 3, 'proposals, folders with no student, students to give a folder by hand');
  assert.equal(rowsIn(proposals).length, 3, 'one row per proposal');
  const cards = plan.children.filter((c) => c.classes.has('reconcile-card'));
  const unsureFolders = cards.flatMap((c) => nodes(c).filter((x) => x.tagName === 'li' && /^Folder: /.test(x.ownText)));
  assert.equal(unsureFolders.length, 1, 'the unsure folder, listed');
  assert.equal(rowsIn(loose).length, 3, 'one row per folder with no student');
  assert.equal(rowsIn(proposals).length + unsureFolders.length + rowsIn(loose).length, PICK.length, 'every folder on screen once');
  for (const f of PICK) assert.ok(textOf(plan).includes(f.name), f.name);
  assert.equal(els.folderSetupSaveBtn.classList.contains('hidden'), false);
  assert.equal(els.folderSetupCancelBtn.textContent, 'Cancel');
});

await check('the toggles start as the ticks: on for a set and a repeat, off for the change, which reads old → new under a caution', async () => {
  const toggles = nodes(els.folderSetupPlan).filter((x) => x.hasAttribute('data-folder-tick'));
  assert.deepEqual(toggles.map((t) => [t.getAttribute('data-folder-tick'), t.getAttribute('aria-pressed')]),
    [['JOY01', 'true'], ['LIAM02', 'false'], ['ANA003', 'true']]);
  assert.ok(toggles.every((t) => t.classes.has('toggle-btn')));
  const liam = toggles[1].closest('row');
  assert.ok(!liam.classes.has('selected'));
  assert.match(textOf(liam), /Liam \(old\) → O’Brien, Liam – Portfolio/);
  assert.match(textOf(els.folderSetupPlan), /1 student already has a different folder\. Each is shown old → new and is not ticked/);
  assert.equal(els.folderSetupSaveBtn.textContent, 'Save 2 folders');
  assert.equal(els.folderSetupSaveBtn.disabled, false);
});

await check('Cancel writes nothing (modal.js closes it; nothing before Save writes)', async () => {
  /* The dialog above was drawn on its own store; Cancel is modal.js's close, which the dialog adds nothing to. */
  const src = readFileSync(join(REPO, 'app', 'index.html'), 'utf8');
  assert.match(src, /<button class="class-action-btn" type="button" id="folderSetupCancelBtn" data-modal-close>Close<\/button>/);
  const { store, backend } = await aYear();
  await assertUnchanged(store, backend, () => {
    roster.showFolderSetup({ ok: true, folders: PICK }, store, 'c_p3', null);
    els.folderSetupModal.classList.add('hidden');
  });
});

await check('ticking the change, choosing a folder by hand, and Save: exactly those rows written, in one save, and the dialog closes', async () => {
  const { store, backend } = await aYear();
  roster.showFolderSetup({ ok: true, folders: PICK }, store, 'c_p3', null);
  const toggles = nodes(els.folderSetupPlan).filter((x) => x.hasAttribute('data-folder-tick'));
  roster.toggleFolderTick(toggles[0]);                      /* Joy off */
  roster.toggleFolderTick(toggles[1]);                      /* Liam's change on */
  assert.equal(toggles[1].getAttribute('aria-pressed'), 'true');
  assert.ok(toggles[1].closest('row').classes.has('selected'));
  assert.equal(toggles[0].textContent, 'Confirm');
  const selects = nodes(els.folderSetupPlan).filter((x) => x.hasAttribute('data-folder-hand'));
  assert.deepEqual(selects.map((s) => s.getAttribute('data-folder-hand')), ['MARIA4', 'MARIA6', 'SAM005', 'KAI007']);
  const sam = selects[2];
  assert.deepEqual(sam.children.map((o) => o.value), ['', 'fakeFolderId0004', 'fakeFolderId0005', 'fakeFolderId0006', 'fakeFolderId0007']);
  const label = nodes(sam.parent).find((x) => x.tagName === 'label');
  assert.equal(label.htmlFor, sam.id, 'a real label for the menu (FORM-05)');
  sam.value = 'fakeFolderId0007';
  roster.chooseFolderByHand(sam);
  assert.equal(els.folderSetupSaveBtn.textContent, 'Save 3 folders');
  /* The same folder for Kai too: refused on screen, Save disabled. */
  selects[3].value = 'fakeFolderId0007';
  roster.chooseFolderByHand(selects[3]);
  assert.equal(els.folderSetupSaveBtn.disabled, true);
  assert.equal(els.folderSetupError.classList.contains('hidden'), false);
  assert.match(textOf(els.folderSetupError), /is chosen for Okafor, Sam and Tanaka, Kai/);
  selects[3].value = '';
  roster.chooseFolderByHand(selects[3]);
  assert.equal(els.folderSetupSaveBtn.disabled, false);
  assert.equal(els.folderSetupError.classList.contains('hidden'), true);

  const rev = store.getDoc().rev;
  const puts = backend.puts;
  const before = structuredClone(store.getDoc().students);
  const out = roster.commitFolderSetup(store);
  await store.flush();
  assert.deepEqual(out, { classIds: ['c_p3'] });
  assert.equal(store.getDoc().rev, rev + 1, 'rev up by one');
  assert.equal(backend.puts, puts + 1, 'one write');
  assert.equal(els.folderSetupModal.classList.contains('hidden'), true, 'closed');
  const changed = store.getDoc().students.filter((s, i) => JSON.stringify(s) !== JSON.stringify(before[i])).map((s) => s.id);
  assert.deepEqual(changed, ['LIAM02', 'ANA003', 'SAM005'], 'exactly the ticked rows and the one chosen by hand');
  assert.equal(studentOf(store, 'JOY01').folderId, undefined, 'unticked, unchanged');
});

await check('Save after a year change under the dialog (forgetImport()) says so and writes nothing', async () => {
  const { store, backend } = await aYear();
  roster.showFolderSetup({ ok: true, folders: PICK }, store, 'c_p3', null);
  roster.forgetImport();
  const out = await assertUnchanged(store, backend, () => roster.commitFolderSetup(store));
  assert.equal(out, null);
  assert.match(textOf(els.folderSetupError), /no longer open, so nothing has been saved/);
  els.folderSetupModal.classList.add('hidden');
});

/* ── 4. a folder another student already holds (WO-2.4, correction 2) ───────────────────────── */

/* A folder named for Kai Tanaka, and one for Theo Byrne. */
const KAI_F = { id: 'fakeFolderId0010', name: 'Tanaka, Kai – Portfolio' };
const THEO_F = { id: 'fakeFolderId0011', name: 'Byrne, Theo – Portfolio' };
const holding = (id, folderId, folderName) => (c) => {
  Object.assign(c.students.find((s) => s.id === id), { folderId, folderName });
};

await check('held: a proposal whose folder a DROPPED student holds starts unticked, the caution naming the holder', async () => {
  /* Omar is on no roster, so not in the matching pool: the core's heldBy cannot see him; the store can. */
  const { store, backend } = await aYear(holding('OMAR11', KAI_F.id, 'Omar’s'));
  const plan = planFolderSetup(store.getDoc(), [KAI_F], 'c_p5');
  const row = plan.groups[0].rows[0];
  assert.deepEqual([row.student.id, row.kind, row.heldBy.length], ['KAI007', 'sets', 0], 'a set, and the core sees no holder');
  assert.deepEqual(row.holders.map((s) => s.id), ['OMAR11'], 'the shell does');
  assert.equal(defaultTicks(plan).has('KAI007'), false, 'not ticked, though it sets');
  await assertUnchanged(store, backend, () => roster.showFolderSetup({ ok: true, folders: [KAI_F] }, store, 'c_p5', null));
  const toggles = nodes(els.folderSetupPlan).filter((x) => x.hasAttribute('data-folder-tick'));
  assert.deepEqual(toggles.map((t) => [t.getAttribute('data-folder-tick'), t.getAttribute('aria-pressed')]), [['KAI007', 'false']]);
  assert.match(textOf(toggles[0].closest('row')), /already the folder of Haddad, Omar/);
  assert.match(textOf(toggles[0].closest('row')), /Another’s folder/, 'the warn badge');
  const caution = els.folderSetupPlan.children.find((c) => c.classes.has('pf-callout-caution'));
  assert.ok(caution, 'a caution callout');
  assert.match(textOf(caution), /“Tanaka, Kai – Portfolio”, matched to Tanaka, Kai, is the folder of Haddad, Omar/);
  assert.equal(els.folderSetupSaveBtn.disabled, true, 'nothing ticked to save');
  els.folderSetupModal.classList.add('hidden');
});

await check('held: ticking it alone is refused, both named, Save disabled, and the save writes nothing (no put, rev unchanged)', async () => {
  const { store, backend } = await aYear(holding('OMAR11', KAI_F.id, 'Omar’s'));
  roster.showFolderSetup({ ok: true, folders: [KAI_F] }, store, 'c_p5', null);
  const toggle = nodes(els.folderSetupPlan).find((x) => x.getAttribute('data-folder-tick') === 'KAI007');
  roster.toggleFolderTick(toggle);
  assert.equal(els.folderSetupSaveBtn.disabled, true);
  assert.equal(els.folderSetupError.classList.contains('hidden'), false);
  assert.match(textOf(els.folderSetupError), /“Tanaka, Kai – Portfolio” is already the folder of Haddad, Omar, so it cannot be given to Tanaka, Kai as well\..*Nothing has been saved\./);
  const rev = store.getDoc().rev;
  const out = await assertUnchanged(store, backend, () => roster.commitFolderSetup(store));
  assert.equal(out, null);
  assert.equal(store.getDoc().rev, rev);
  /* And the save itself re-checks, with no dialog in front of it. */
  const plan = planFolderSetup(store.getDoc(), [KAI_F], 'c_p5');
  const direct = await assertUnchanged(store, backend, () => saveFolderSetup(store, plan, { ticked: new Set(['KAI007']), byHand: new Map() }));
  assert.deepEqual([direct.ok, direct.code, direct.studentIds], [false, 'folder_held', ['OMAR11', 'KAI007']]);
  els.folderSetupModal.classList.add('hidden');
});

await check('held: a holder in another class (Period 7, opened from Period 5) counts; ticking it while the same save moves the holder off saves (one put, rev + 1)', async () => {
  /* Theo (Period 7) holds Kai's folder; the pick also has Theo's own folder, so his row is a change. */
  const { store, backend } = await aYear(holding('THEO09', KAI_F.id, 'Kai’s, by mistake'));
  const plan = planFolderSetup(store.getDoc(), [KAI_F, THEO_F], 'c_p5');
  const rows = plan.groups.flatMap((g) => g.rows);
  assert.deepEqual(rows.map((r) => [r.student.id, r.kind, r.holders.map((s) => s.id)]),
    [['KAI007', 'sets', ['THEO09']], ['THEO09', 'changes', []]]);
  assert.equal(defaultTicks(plan).size, 0, 'neither: one is held, the other a change');
  const alone = checkChoices(plan, { ticked: new Set(['KAI007']), byHand: new Map() });
  assert.deepEqual([alone.ok, alone.code], [false, 'folder_held']);
  assert.match(alone.message, /already the folder of Byrne, Theo, so it cannot be given to Tanaka, Kai/);
  const rev = store.getDoc().rev;
  const puts = backend.puts;
  const out = saveFolderSetup(store, plan, { ticked: new Set(['KAI007', 'THEO09']), byHand: new Map() });
  assert.equal(out.ok, true, out.message);
  await store.flush();
  assert.equal(backend.puts, puts + 1, 'one write');
  assert.equal(store.getDoc().rev, rev + 1, 'rev up by one');
  assert.equal(studentOf(store, 'KAI007').folderId, KAI_F.id);
  assert.equal(studentOf(store, 'THEO09').folderId, THEO_F.id);
  assert.equal(store.getDoc().students.filter((s) => s.folderId === KAI_F.id).length, 1, 'one student per folder');
});

await check('held: a hand choice of a folder another student holds is marked in the menu and refused by name; moving the holder by hand in the same save saves', async () => {
  /* Kai (Period 5, listed by hand) holds the folder "Okafor S"; Sam chooses it. */
  const { store, backend } = await aYear(holding('KAI007', 'fakeFolderId0007', 'Okafor S – Portfolio'));
  roster.showFolderSetup({ ok: true, folders: PICK }, store, 'c_p3', null);
  const selects = nodes(els.folderSetupPlan).filter((x) => x.hasAttribute('data-folder-hand'));
  const sam = selects.find((s) => s.getAttribute('data-folder-hand') === 'SAM005');
  const kai = selects.find((s) => s.getAttribute('data-folder-hand') === 'KAI007');
  const optionText = (sel, id) => sel.children.find((o) => o.value === id).textContent;
  assert.equal(optionText(sam, 'fakeFolderId0007'), 'Okafor S – Portfolio — already the folder of Tanaka, Kai');
  assert.equal(optionText(sam, 'fakeFolderId0005'), 'Rao, Nia – Portfolio', 'a folder nobody holds is not marked');
  assert.equal(optionText(kai, 'fakeFolderId0007'), 'Okafor S – Portfolio', 'not marked on the holder\'s own menu');
  sam.value = 'fakeFolderId0007';
  roster.chooseFolderByHand(sam);
  assert.equal(els.folderSetupSaveBtn.disabled, true);
  assert.match(textOf(els.folderSetupError), /“Okafor S – Portfolio” is already the folder of Tanaka, Kai, so it cannot be given to Okafor, Sam as well/);
  const refused = await assertUnchanged(store, backend, () => roster.commitFolderSetup(store));
  assert.equal(refused, null);
  /* Kai given another folder in the same save: no longer a clash. */
  kai.value = 'fakeFolderId0005';
  roster.chooseFolderByHand(kai);
  assert.equal(els.folderSetupSaveBtn.disabled, false);
  assert.equal(els.folderSetupError.classList.contains('hidden'), true);
  const rev = store.getDoc().rev;
  const puts = backend.puts;
  const out = roster.commitFolderSetup(store);
  await store.flush();
  assert.ok(out, 'saved');
  assert.equal(backend.puts, puts + 1);
  assert.equal(store.getDoc().rev, rev + 1);
  assert.equal(studentOf(store, 'SAM005').folderId, 'fakeFolderId0007');
  assert.equal(studentOf(store, 'KAI007').folderId, 'fakeFolderId0005');
});

await check('held: a hand choice of a folder held by a student in an ARCHIVED class (not in the pool) is refused too', async () => {
  const { store, backend } = await aYear(holding('NIA010', 'fakeFolderId0007', 'Nia’s'));
  const plan = planFolderSetup(store.getDoc(), PICK, 'c_p3');
  assert.equal(plan.result.unmatchedFolders.find((u) => u.folder.id === 'fakeFolderId0007').heldBy.length, 0, 'the core cannot see Nia');
  const out = await assertUnchanged(store, backend, () => saveFolderSetup(store, plan, { ticked: new Set(), byHand: new Map([['SAM005', 'fakeFolderId0007']]) }));
  assert.deepEqual([out.ok, out.code, out.studentIds], [false, 'folder_held', ['NIA010', 'SAM005']]);
  assert.match(out.message, /already the folder of Rao, Nia, so it cannot be given to Okafor, Sam as well/);
});

await check('held: a student repeating their own folder is not a clash with themselves', async () => {
  const { store } = await aYear();
  const plan = planFolderSetup(store.getDoc(), PICK, 'c_p3');
  const ana = plan.groups[0].rows.find((r) => r.student.id === 'ANA003');
  assert.deepEqual([ana.kind, ana.holders.length], ['repeats', 0]);
  assert.equal(checkChoices(plan, { ticked: new Set(['ANA003']), byHand: new Map() }).ok, true);
});

await check('every student the dialog lists is drawn as text, never as markup or a link', () => {
  const src = readFileSync(join(REPO, 'app', 'shell', 'roster.js'), 'utf8');
  const section = src.slice(src.indexOf('/* ── Set up folders'));
  assert.ok(!/innerHTML|insertAdjacentHTML|\bhref\b/.test(section.replace(/\/\*[\s\S]*?\*\//g, '')));
});

await new Promise((r) => realSetTimeout(r, 50));
for (const line of results) console.log(line);
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;

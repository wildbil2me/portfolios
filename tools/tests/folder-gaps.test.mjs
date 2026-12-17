/* Who has no folder yet (WO-2.7), in bare Node: app/shell/folder-gaps.js (the one list) and what
   app/shell/roster.js paintFolderGaps() draws from it, against the real store (app/shell/store.js) on an
   in-memory backend and a stand-in page.

     - THE LIST: folderGaps(doc, classId) is the students on that class's CURRENT roster with no folderId,
       in roster order; a dropped student (on no roster) is left out, and so is a student taken off this
       class's roster who is still in another; a class where everyone has a folder, a class not in the
       year and no year at all give []; a roster id with no student record is left out, and an id listed
       twice is listed once.
     - ALL CLASSES' COUNTS: classGapCounts() is a row per class on the tabs (not archived), in tab order,
       and each count is the length of that class's own folderGaps().
     - THE THREE PLACES: a class with three students missing a folder shows a callout naming the three on
       the Roster screen (#rosterGaps) and on the Print screen (#printGaps); a class with none shows
       neither; All classes (#allGapsPanel) shows each class's count beside its name, and it matches the
       class's own list. Each name's Set folder… is the `data-folder-one` writing control, carrying that
       student's id (WO-2.5's own dialog), and the callout's Set up folders… is `data-folders-setup`.
     - WITHOUT A RELOAD: a folder set by Set up folders…'s Save (roster-folders.js saveFolderSetup()), by a
       re-import with a folder column (roster-csv.js importRoster()), or by a write to the store from
       anywhere (a restore, another window's save, store.update()) takes the student off both callouts and
       the count at the next paintFolderGaps(), which shell.js's paint() calls, and every one of those
       routes calls paint() (checked in shell.js's source).

   Every name and folder here is made up (CLAUDE.md: no student data in the repo).

   Run:  node tools/tests/folder-gaps.test.mjs */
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
    this.tagName = tag; this.id = id || ''; this.ownText = ''; this.disabled = false; this.type = '';
    this.children = []; this.attrs = {}; this.title = ''; this.parent = null;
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
  querySelector() { return null; }
  querySelectorAll() { return []; }
  /* Every element under this one, depth first. */
  all() { return this.children.filter((k) => typeof k === 'object').flatMap((k) => [k, ...k.all()]); }
}

const IDS = ['rosterGaps', 'printGaps', 'allGapsPanel', 'allGapsList', 'srLive'];
const els = {};
for (const id of IDS) els[id] = new FakeElement('div', id);
for (const id of ['rosterGaps', 'printGaps', 'allGapsPanel']) els[id].classList.add('hidden');
/* The callouts' tone is in the markup, as index.html has it (the last check below reads it there). */
for (const id of ['rosterGaps', 'printGaps']) els[id].className = 'pf-callout pf-callout-caution panel-callout hidden';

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
const { folderGaps, classGapCounts, gapHeading } = await import('../../app/shell/folder-gaps.js');
const { paintFolderGaps } = await import('../../app/shell/roster.js');
const { planFolderSetup, defaultTicks, saveFolderSetup } = await import('../../app/shell/roster-folders.js');
const { readCsvFile, matchHeaders, importRoster } = await import('../../app/shell/roster-csv.js');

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

/*
  Block A: Joy Adeyemi, Liam Byrne (a folder), Sam Okafor, Kai Tanaka (a folder), Ivy Park; so three with
  no folder, in this order: Joy, Sam, Ivy. Block B: Ana Smith (a folder) and Theo Rao (a folder): none.
  Block C: Ivy Park again, and Mo Chen, who has an empty folderId (no folder). Old Block (archived): Nia
  Diaz. Dropped, on no roster: Omar Haddad, with no folder.
*/
function yearContent() {
  return {
    classes: [
      { id: 'c_a', name: 'Block A', archived: false, roster: ['JOY01', 'LIAM02', 'SAM003', 'KAI004', 'IVY005'] },
      { id: 'c_b', name: 'Block B', archived: false, roster: ['ANA006', 'THEO07'] },
      { id: 'c_c', name: 'Block C', archived: false, roster: ['IVY005', 'MO0008'] },
      { id: 'c_old', name: 'Old Block', archived: true, roster: ['NIA009'] },
    ],
    students: [
      { id: 'JOY01', idFrom: 'random', first: 'Joy', last: 'Adeyemi' },
      { id: 'LIAM02', idFrom: 'csv', first: 'Liam', last: 'Byrne', folderId: 'fakeFolderIdForGapsLiam02', folderName: 'Byrne, Liam' },
      { id: 'SAM003', idFrom: 'random', first: 'Sam', last: 'Okafor' },
      { id: 'KAI004', idFrom: 'csv', first: 'Kai', last: 'Tanaka', folderId: 'fakeFolderIdForGapsKai004' },
      { id: 'IVY005', idFrom: 'random', first: 'Ivy', last: 'Park' },
      { id: 'ANA006', idFrom: 'csv', first: 'Ana', last: 'Smith', folderId: 'fakeFolderIdForGapsAna006' },
      { id: 'THEO07', idFrom: 'csv', first: 'Theo', last: 'Rao', folderId: 'fakeFolderIdForGapsTheo07' },
      { id: 'MO0008', idFrom: 'random', first: 'Mo', last: 'Chen', folderId: '' },
      { id: 'NIA009', idFrom: 'random', first: 'Nia', last: 'Diaz' },
      { id: 'OMAR10', idFrom: 'random', first: 'Omar', last: 'Haddad' },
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

const ids = (list) => list.map((s) => s.id);
const shown = (id) => !els[id].classList.contains('hidden');
/* The names a callout lists, in order. */
const calloutNames = (id) => els[id].all().filter((n) => n.classes.has('gap-name')).map((n) => n.textContent);
/* All classes' rows: [name, badge words]. */
const allRows = () => els.allGapsList.children.map((row) => {
  const name = row.all().find((n) => n.classes.has('row-name')).textContent;
  const badge = row.all().find((n) => n.classes.has('badge'));
  return [name, badge.textContent.replace(/^[⚠✓]/, '')];
});

/* ── 1. the list ────────────────────────────────────────────────────────────────────────────── */

await check('folderGaps(): the roster\'s students with no folder, in ROSTER order', async () => {
  const doc = (await aYear()).getDoc();
  assert.deepEqual(ids(folderGaps(doc, 'c_a')), ['JOY01', 'SAM003', 'IVY005']);
  /* Roster order, not the order of `students` or of the names. */
  const turned = structuredClone(doc);
  turned.classes[0].roster = ['IVY005', 'KAI004', 'SAM003', 'LIAM02', 'JOY01'];
  assert.deepEqual(ids(folderGaps(turned, 'c_a')), ['IVY005', 'SAM003', 'JOY01']);
  /* An empty folderId is no folder (data-model.md: absent = no folder yet; '' is not a folder). */
  assert.deepEqual(ids(folderGaps(doc, 'c_c')), ['IVY005', 'MO0008']);
});

await check('folderGaps(): a dropped student is left out, and so is one taken off this roster but in another class', async () => {
  const doc = (await aYear()).getDoc();
  const everyGap = doc.classes.flatMap((c) => ids(folderGaps(doc, c.id)));
  assert.ok(!everyGap.includes('OMAR10'), 'Omar is on no roster: nobody asks him for a folder');
  const moved = structuredClone(doc);
  moved.classes[0].roster = moved.classes[0].roster.filter((id) => id !== 'IVY005');
  assert.deepEqual(ids(folderGaps(moved, 'c_a')), ['JOY01', 'SAM003'], 'Ivy is off Block A\'s list');
  assert.deepEqual(ids(folderGaps(moved, 'c_c')), ['IVY005', 'MO0008'], 'and still on Block C\'s');
});

await check('folderGaps(): a class with none, a class not in the year and no year give an empty list', async () => {
  const doc = (await aYear()).getDoc();
  assert.deepEqual(folderGaps(doc, 'c_b'), []);
  assert.deepEqual(folderGaps(doc, 'c_nope'), []);
  assert.deepEqual(folderGaps(doc, ''), []);
  assert.deepEqual(folderGaps(null, 'c_a'), []);
  assert.deepEqual(folderGaps({ classes: [{ id: 'c_x', name: 'X' }] }, 'c_x'), [], 'a class with no roster array');
});

await check('folderGaps(): a roster id with no student record is left out; an id listed twice is listed once', async () => {
  const doc = structuredClone((await aYear()).getDoc());
  doc.classes[0].roster = ['JOY01', 'GHOST1', 'SAM003', 'JOY01'];
  assert.deepEqual(ids(folderGaps(doc, 'c_a')), ['JOY01', 'SAM003']);
});

await check('folderGaps() reads the year and changes nothing in it', async () => {
  const doc = (await aYear()).getDoc();
  const before = structuredClone(doc);
  folderGaps(doc, 'c_a'); classGapCounts(doc);
  assert.deepEqual(doc, before);
});

/* ── 2. All classes' counts ─────────────────────────────────────────────────────────────────── */

await check('classGapCounts(): a row per class on the tabs, in tab order, each count the length of its own list', async () => {
  const doc = (await aYear()).getDoc();
  const rows = classGapCounts(doc);
  assert.deepEqual(rows.map((r) => [r.name, r.students, r.gaps]),
    [['Block A', 5, 3], ['Block B', 2, 0], ['Block C', 2, 2]], 'the archived Old Block is not on the tabs');
  for (const r of rows) assert.equal(r.gaps, folderGaps(doc, r.classId).length, r.name);
  assert.deepEqual(classGapCounts(null), []);
});

/* ── 3. the three places ────────────────────────────────────────────────────────────────────── */

await check('a class with three students missing a folder: a callout naming the three, on the Roster screen AND the Print screen', async () => {
  const store = await aYear();
  paintFolderGaps(store, 'c_a', true);
  for (const id of ['rosterGaps', 'printGaps']) {
    assert.ok(shown(id), id + ' is shown');
    assert.ok(els[id].classes.has('pf-callout') && els[id].classes.has('pf-callout-caution'), id + ' keeps its caution tone');
    assert.equal(els[id].children[0].textContent, '⚠', 'its signpost first');
    assert.equal(els[id].children[0].getAttribute('aria-hidden'), 'true', 'which a screen reader skips (ICON-03)');
    assert.deepEqual(calloutNames(id), ['Adeyemi, Joy', 'Okafor, Sam', 'Park, Ivy'], id + ' names the three, in roster order');
    assert.ok(els[id].textContent.includes(gapHeading(3, 'Block A')), id + ' says how many: ' + gapHeading(3, 'Block A'));
    assert.match(gapHeading(3, 'Block A'), /^3 students in Block A have no folder yet$/);
    /* The ways to fix it: each name's Set folder… (WO-2.5: that student's own dialog, by id), and Set up
       folders…, each a writing control. */
    const buttons = els[id].all().filter((n) => n.tagName === 'button');
    assert.deepEqual(buttons.map((b) => b.textContent), ['Set folder…', 'Set folder…', 'Set folder…', 'Set up folders…']);
    assert.deepEqual(buttons.slice(0, 3).map((b) => b.getAttribute('data-folder-one')), ['JOY01', 'SAM003', 'IVY005'],
      'each Set folder… opens its own student\'s dialog');
    assert.ok(buttons.slice(0, 3).every((b) => !b.hasAttribute('data-folders-setup')), 'not the whole-class picker any more');
    assert.ok(buttons[3].hasAttribute('data-folders-setup'));
    const { WRITE_CONTROLS } = await import('../../app/shell/edit-strip.js');
    assert.ok(WRITE_CONTROLS.includes('[data-folder-one]') && WRITE_CONTROLS.includes('[data-folders-setup]'),
      'both on WRITE_CONTROLS, so refused in a read-only window');
    for (const b of buttons) {
      assert.equal(b.type, 'button');
      assert.ok(b.classes.has('class-action-btn'), '44px in the coarse block');
    }
    assert.deepEqual(buttons.slice(0, 3).map((b) => b.getAttribute('aria-label')),
      ['Set folder for Adeyemi, Joy', 'Set folder for Okafor, Sam', 'Set folder for Park, Ivy']);
    assert.ok(!/coming|later update/.test(els[id].textContent), 'nothing says the paste route is still to come');
    assert.ok(/paste the link to their folder, or pick it/.test(els[id].textContent), 'the note says what Set folder… does');
  }
  assert.equal(gapHeading(1, 'Block A'), '1 student in Block A has no folder yet');
});

await check('a class where everyone has a folder: no callout in either place', async () => {
  const store = await aYear();
  paintFolderGaps(store, 'c_a', true);
  paintFolderGaps(store, 'c_b', true);
  for (const id of ['rosterGaps', 'printGaps']) {
    assert.ok(!shown(id), id + ' is hidden');
    assert.equal(els[id].textContent, '', id + ' is emptied');
  }
  /* And nothing is drawn before the year is known, or on All classes. */
  paintFolderGaps(store, 'c_a', false);
  assert.ok(!shown('rosterGaps') && !shown('printGaps'));
  paintFolderGaps(store, '', true);
  assert.ok(!shown('rosterGaps') && !shown('printGaps'));
});

await check('All classes shows each class\'s count beside its name, and it matches the class\'s own list', async () => {
  const store = await aYear();
  paintFolderGaps(store, '', true);
  assert.ok(shown('allGapsPanel'));
  assert.deepEqual(allRows(), [['Block A', '3 with no folder'], ['Block B', 'All have folders'], ['Block C', '2 with no folder']]);
  const doc = store.getDoc();
  for (const [name, words] of allRows()) {
    const cls = doc.classes.find((c) => c.name === name);
    const n = folderGaps(doc, cls.id).length;
    assert.equal(words, n ? n + ' with no folder' : 'All have folders', name);
  }
  /* The panel is All classes' only: a class tab hides it. */
  paintFolderGaps(store, 'c_a', true);
  assert.ok(!shown('allGapsPanel'));
});

await check('All classes: hidden while no class has a student, and before the year is known', async () => {
  const store = await aYear();
  paintFolderGaps(store, '', false);
  assert.ok(!shown('allGapsPanel'));
  store.update((d) => { for (const c of d.classes) c.roster = []; });
  paintFolderGaps(store, '', true);
  assert.ok(!shown('allGapsPanel'));
});

/* ── 4. without a reload ───────────────────────────────────────────────────────────────────── */

const everywhere = (store, classId) => {
  paintFolderGaps(store, classId, true);
  const roster = calloutNames('rosterGaps');
  const print = calloutNames('printGaps');
  paintFolderGaps(store, '', true);
  const counts = Object.fromEntries(allRows());
  return { roster, print, counts };
};

await check('Set up folders…\'s Save: the student leaves both callouts and the count at the next paint', async () => {
  const store = await aYear();
  const plan = planFolderSetup(store.getDoc(), [{ id: 'fakeFolderIdForGapsJoy01', name: 'Adeyemi, Joy – Portfolio' }], 'c_a');
  const out = saveFolderSetup(store, plan, { ticked: defaultTicks(plan), byHand: new Map() });
  assert.equal(out.ok, true, out.message);
  const now = everywhere(store, 'c_a');
  assert.deepEqual(now.roster, ['Okafor, Sam', 'Park, Ivy']);
  assert.deepEqual(now.print, ['Okafor, Sam', 'Park, Ivy']);
  assert.equal(now.counts['Block A'], '2 with no folder');
});

await check('a re-import with a folder column: the student leaves both callouts and the count', async () => {
  const store = await aYear();
  const file = readCsvFile('id,first,last,folder\n'
    + 'JOY01,Joy,Adeyemi,\nLIAM02,Liam,Byrne,\n'
    + 'SAM003,Sam,Okafor,https://drive.google.com/drive/folders/fakeFolderIdForGapsSam003\n'
    + 'KAI004,Kai,Tanaka,\nIVY005,Ivy,Park,\n');
  assert.equal(file.ok, true, file.message);
  const out = importRoster(store, file, matchHeaders(file.headers), 'Block A');
  assert.equal(out.ok, true, JSON.stringify(out.plan && out.plan.problems));
  const now = everywhere(store, 'c_a');
  assert.deepEqual(now.roster, ['Adeyemi, Joy', 'Park, Ivy']);
  assert.deepEqual(now.print, ['Adeyemi, Joy', 'Park, Ivy']);
  assert.equal(now.counts['Block A'], '2 with no folder');
});

await check('any write to the store (a restore, another window\'s save): the list follows; a class with none left loses its callout', async () => {
  const store = await aYear();
  store.update((d) => { for (const s of d.students) if (['JOY01', 'SAM003', 'IVY005'].includes(s.id)) s.folderId = 'fakeFolderIdForGaps' + s.id; });
  const now = everywhere(store, 'c_a');
  assert.deepEqual(now.roster, []);
  assert.deepEqual(now.print, []);
  paintFolderGaps(store, 'c_a', true);
  assert.ok(!shown('rosterGaps') && !shown('printGaps'), 'no callout once nobody is missing one');
  assert.equal(now.counts['Block A'], 'All have folders');
  assert.equal(now.counts['Block C'], '1 with no folder', 'Ivy\'s folder counts in Block C too; Mo is left');
});

await check('shell.js: paint() draws the three places (before applyReadOnly), and every route that sets a folder calls paint()', () => {
  const src = readFileSync(join(REPO, 'app', 'shell', 'shell.js'), 'utf8');
  const paint = src.slice(src.indexOf('function paint() {'), src.indexOf('\n}\n', src.indexOf('function paint() {')));
  assert.match(paint, /paintFolderGaps\(store, sel\.classId, yearOpened\);\s*applyReadOnly\(readOnly\);/);
  const body = (name) => src.slice(src.indexOf('function ' + name + '('), src.indexOf('\n}\n', src.indexOf('function ' + name + '(')));
  for (const name of ['afterFolderSetup', 'afterImport', 'afterIdEdit', 'setClasses']) assert.match(body(name), /\bpaint\(\)/, name);
  assert.match(body('afterYearChange'), /setClasses\(/, 'a restore, a year switch and onReload (another window) repaint by way of setClasses()');
  assert.match(src, /onReload: \(\) => afterYearChange\(\)/);
});

await check('the markup: the two callouts and All classes\' panel are where the work order puts them', () => {
  const html = readFileSync(join(REPO, 'app', 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const panel = (name) => {
    const at = html.indexOf(`<section data-screen-panel="${name}"`);
    return html.slice(at, html.indexOf('</section>', at));
  };
  const print = panel('print');
  /* WO-3.6 replaced the placeholder with the first step, Choose the prompt; the callout stays above it. */
  assert.ok(print.indexOf('id="printGaps"') > 0 && print.indexOf('id="printGaps"') < print.indexOf('id="printDocBtn"'),
    'the Print callout is above the first step');
  assert.match(print, /<div class="pf-callout pf-callout-caution panel-callout hidden" id="printGaps"><\/div>/);
  const roster = panel('roster');
  assert.ok(roster.indexOf('id="rosterGaps"') > 0 && roster.indexOf('id="rosterGaps"') < roster.indexOf('id="rosterBody"'),
    'the Roster callout is above the table');
  const assignments = panel('assignments');
  assert.match(assignments, /<div class="panel hidden" id="allGapsPanel">/);
  assert.match(assignments, /<div class="row-list" id="allGapsList" role="list"><\/div>/);
});

await check('the service worker caches folder-gaps.js', () => {
  const sw = readFileSync(join(REPO, 'app', 'sw.js'), 'utf8');
  assert.ok(sw.includes("'./shell/folder-gaps.js',"));
});

await new Promise((r) => realSetTimeout(r, 50));
console.log(results.join('\n'));
if (failures) { console.log(`\n${failures} failing`); process.exitCode = 1; }

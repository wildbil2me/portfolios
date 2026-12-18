/* The Doc's tabs (WO-3.7), held without a browser: app/google/list-tabs.js's listTabs() and its
   tree-flattening, and the Print screen's tab step, app/shell/print-tabs.js through app/shell/print.js.

   WHAT A GREEN HERE DOES NOT MEAN. No test can sign in to Google or read a real Doc: that is TESTING.md
   § WO-3.7's hand-run lines. What this proves is everything around the call: the flattening of a Docs API
   answer with nested tabs (data/samples/docs-tabs-nested.json, made by hand, holding no student data),
   the one address listTabs() sends and where the token goes, each refusal as a value, the Letter rule,
   and on the screen, every tab in the Doc's order with nested ones indented and naming their parent, a
   one-tab Doc's tab shown chosen with nothing to choose, a tab not on Letter refused with why and no way
   to choose it, and nothing written to the store.

   No real token is used: 'not-a-real-token' is a stand-in. Every name below is fictional.

   Run:  node tools/tests/print-tabs.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = join(REPO, 'app');
const read = (r) => readFileSync(join(APP, r), 'utf8');
const FIXTURE = JSON.parse(readFileSync(join(REPO, 'data', 'samples', 'docs-tabs-nested.json'), 'utf8'));
/* Comments out, crudely: block and HTML comments, and // comments that are not part of a URL. */
const code = (src) => src
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');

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
    this.children = []; this.attrs = {}; this.tabIndex = 0;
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
  setAttribute(k, v) { this.attrs[k] = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  /* Every element below this one, depth-first. */
  all() { return this.children.flatMap((k) => [k, ...k.all()]); }
}

const IDS = ['printDocName', 'printDocSub', 'printDocBtn', 'printDocNote', 'printTabStep', 'printTabStatus',
  'printTabList', 'printTabNote', 'srLive'];
const els = {};
for (const id of IDS) els[id] = new FakeElement('div', id);
for (const id of ['printDocNote', 'printTabStep', 'printTabList', 'printTabNote']) els[id].classList.add('hidden');

globalThis.location = { hostname: 'localhost' };
globalThis.window = {};
globalThis.document = {
  activeElement: null,
  body: new FakeElement('body'),
  getElementById: (id) => els[id] || null,
  createElement: (tag) => new FakeElement(tag),
  querySelector: () => null,
  addEventListener: () => {},
  head: { appendChild: () => {} },
};
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true, writable: true });
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...rest) => { const t = realSetTimeout(fn, ms, ...rest); t.unref(); return t; };
const tick = () => new Promise((r) => realSetTimeout(r, 0));

const adapter = await import('../../app/google/list-tabs.js');
const tabsMod = await import('../../app/shell/print-tabs.js');
const print = await import('../../app/shell/print.js');
const { LETTER } = await import('../../app/core/pdf/stamp.js');

/* ── 1. the tree, flat (the fixture) ───────────────────────────────────────────────────────── */

await check('the fixture: every tab, nested ones included, in the Doc\'s order (each followed by its own children), with its depth', () => {
  const flat = adapter.flattenTabs(FIXTURE);
  assert.deepEqual(flat.map((t) => [t.id, t.depth]), [
    ['t.0', 0], ['t.a1', 1], ['t.a1x', 2], ['t.a2', 1], ['t.b', 0], ['t.c', 0], ['t.c1', 1],
  ]);
  assert.deepEqual(flat.map((t) => t.title), ['Version A', 'Version A – extended time', 'Version A – extended time, large print',
    'Version A – A4 copy', 'Version B', 'Version C (pageless)', 'Rubric']);
});

await check('each tab is exactly { id, title, depth, pageSize }, the page size in points, null where Google gives none', () => {
  const flat = adapter.flattenTabs(FIXTURE);
  for (const t of flat) assert.deepEqual(Object.keys(t), ['id', 'title', 'depth', 'pageSize']);
  assert.deepEqual(flat[0].pageSize, { width: 612, height: 792 });
  assert.deepEqual(flat[3].pageSize, { width: 595.2756, height: 841.8898 });
  assert.deepEqual(flat[4].pageSize, { width: 792, height: 612 });
  assert.equal(flat[6].pageSize, null, 'an empty documentStyle');
});

await check('a malformed answer is null, not a shorter list: no tabs array, a tab with no id (at any depth)', () => {
  assert.equal(adapter.flattenTabs(null), null);
  assert.equal(adapter.flattenTabs({ title: 'x' }), null);
  assert.equal(adapter.flattenTabs({ tabs: [{ tabProperties: { title: 'no id' } }] }), null);
  const deep = JSON.parse(JSON.stringify(FIXTURE));
  delete deep.tabs[0].childTabs[0].childTabs[0].tabProperties.tabId;
  assert.equal(adapter.flattenTabs(deep), null);
  assert.deepEqual(adapter.flattenTabs({ tabs: [] }), []);
});

await check('a page size in a unit other than PT, or half missing, is not guessed at', () => {
  assert.equal(adapter.tabPageSize({ documentTab: { documentStyle: { pageSize: { width: { magnitude: 8.5, unit: 'IN' }, height: { magnitude: 11, unit: 'IN' } } } } }), null);
  assert.equal(adapter.tabPageSize({ documentTab: { documentStyle: { pageSize: { width: { magnitude: 612, unit: 'PT' } } } } }), null);
  assert.equal(adapter.tabPageSize({}), null);
});

/* ── 2. listTabs(): the one call, and each refusal as a value ──────────────────────────────── */

const reply = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => (typeof body === 'function' ? body() : body) });

await check('one GET to the Docs API: the Doc id in Google\'s path, includeTabsContent, the token in the Authorization header only', async () => {
  const sent = [];
  const out = await adapter.listTabs('fakeDocId/0001', { token: TOKEN, fetch: async (u, init) => { sent.push([u, init]); return reply(200, FIXTURE); } });
  assert.equal(sent.length, 1);
  assert.equal(sent[0][0], 'https://docs.googleapis.com/v1/documents/fakeDocId%2F0001?includeTabsContent=true');
  assert.equal(sent[0][1].method, 'GET');
  assert.deepEqual(sent[0][1].headers, { Authorization: 'Bearer ' + TOKEN });
  assert.ok(!sent[0][0].includes(TOKEN), 'the token is never in the address');
  assert.equal(out.ok, true);
  assert.equal(out.tabs.length, 7);
});

await check('no token: no_token, and nothing is sent', async () => {
  let sent = 0;
  for (const token of [undefined, null, '']) {
    assert.deepEqual(await adapter.listTabs('d', { token, fetch: async () => { sent++; return reply(200, FIXTURE); } }), { ok: false, reason: 'no_token' });
  }
  assert.equal(sent, 0);
});

await check('each answer that is not the document is named, never thrown', async () => {
  const cases = [
    [401, 'token_refused'], [403, 'no_access'], [404, 'not_found'], [429, 'google_error'], [500, 'google_error'],
  ];
  for (const [status, reason] of cases) {
    assert.deepEqual(await adapter.listTabs('d', { token: TOKEN, fetch: async () => reply(status, { error: {} }) }), { ok: false, reason, status });
  }
  assert.deepEqual(await adapter.listTabs('d', { token: TOKEN, fetch: async () => { throw new TypeError('Failed to fetch'); } }), { ok: false, reason: 'network' });
  assert.deepEqual(await adapter.listTabs('d', { token: TOKEN, fetch: async () => reply(200, () => { throw new SyntaxError('x'); }) }), { ok: false, reason: 'google_error', status: 200 });
  assert.deepEqual(await adapter.listTabs('d', { token: TOKEN, fetch: async () => reply(200, { title: 'no tabs key' }) }), { ok: false, reason: 'google_error', status: 200 });
  assert.deepEqual(await adapter.listTabs('d', { token: TOKEN, fetch: async () => reply(200, { tabs: [] }) }), { ok: false, reason: 'no_tabs' });
  for (const r of ['token_refused', 'no_access', 'not_found', 'network', 'google_error', 'no_tabs', 'no_token']) assert.ok(adapter.TAB_REASONS.includes(r), r);
});

/* ── 3. the Letter rule ────────────────────────────────────────────────────────────────────── */

await check('Letter is the stamper\'s own LETTER (612 × 792 pt, 1 pt either way); A4, landscape Letter and Legal are refused, named', () => {
  assert.equal(LETTER.width, 612);
  assert.equal(tabsMod.tabRefusal({ width: 612, height: 792 }), null);
  assert.equal(tabsMod.tabRefusal({ width: 611.9999, height: 792.0001 }), null);
  assert.equal(tabsMod.tabRefusal({ width: 613, height: 791 }), null, 'within 1 pt');
  assert.deepEqual(tabsMod.tabRefusal({ width: 595.2756, height: 841.8898 }), { reason: 'not_letter', width: 595.2756, height: 841.8898, paper: 'A4' });
  assert.equal(tabsMod.tabRefusal({ width: 792, height: 612 }).paper, 'US Letter turned sideways (landscape)');
  assert.equal(tabsMod.tabRefusal({ width: 612, height: 1008 }).paper, 'US Legal');
  assert.equal(tabsMod.tabRefusal({ width: 614.5, height: 792 }).reason, 'not_letter', '2.5 pt off');
  assert.equal(tabsMod.tabRefusal({ width: 432, height: 648 }).paper, '6 × 9 inch paper');
  assert.equal(tabsMod.tabRefusal(null), null, 'a size Google does not report is not refused here (the stamper checks the PDF)');
});

/* ── 4. the screen ─────────────────────────────────────────────────────────────────────────── */

/* A year with two classes: a store with getDoc() and NO update(), so a write on this path would throw. */
function makeStore(docId) {
  const doc = {
    docId: docId || 'test-doc', year: '2026-2027', rev: 7,
    classes: [{ id: 'c_a', name: 'Block A', archived: false, roster: ['S1'] }, { id: 'c_b', name: 'Block B', archived: false, roster: ['S2'] }],
    students: [{ id: 'S1', idFrom: 'random', first: 'Avery', last: 'Example' }, { id: 'S2', idFrom: 'random', first: 'Bo', last: 'Sample' }],
  };
  return { getDoc: () => doc };
}
const store = makeStore();
const year = JSON.stringify(store.getDoc());

const fromFixture = (fixture) => async (docId, opts) => {
  assert.equal(opts.token, TOKEN);
  return adapter.listTabs(docId, { token: opts.token, fetch: async () => reply(200, fixture) });
};
const deps = (more) => Object.assign({ token: TOKEN, listTabs: fromFixture(FIXTURE), refused: () => { throw new Error('refused() called'); } }, more);
const rows = () => els.printTabList.children;
const rowOf = (id) => rows().find((r) => r.getAttribute('data-tab-row') === id);
const parts = (row) => {
  const all = row.all();
  return {
    name: all.find((e) => e.classes.has('row-name')),
    sub: all.find((e) => e.classes.has('row-sub')),
    badge: all.find((e) => e.classes.has('badge')),
    button: all.find((e) => e.tagName === 'button'),
  };
};
async function pick(doc, more, classId = 'c_a', s = store) {
  print.showPromptPick({ ok: true, doc }, s, classId, els.printDocBtn, deps(more));
  for (let i = 0; i < 5; i++) await tick();
}

await check('with no Doc chosen, the tab step is hidden', () => {
  print.paintPrint(store, 'c_a');
  assert.ok(els.printTabStep.classList.contains('hidden'));
});

await check('choosing a Doc shows the step at once, saying the tabs are being read', () => {
  let release;
  print.showPromptPick({ ok: true, doc: { id: 'd-slow', name: 'Slow Doc' } }, store, 'c_a', els.printDocBtn,
    deps({ listTabs: () => new Promise((r) => { release = r; }) }));
  assert.ok(!els.printTabStep.classList.contains('hidden'));
  assert.equal(els.printTabStatus.textContent, 'Reading the Doc’s tabs…');
  assert.ok(els.printTabList.classList.contains('hidden'));
  release({ ok: true, tabs: [] });
});

await check('a multi-tab Doc lists every tab, nested ones indented under their parents, in the Doc\'s order', async () => {
  await pick({ id: 'd-multi', name: 'Sample Essay Prompt' });
  assert.ok(!els.printTabList.classList.contains('hidden'));
  assert.deepEqual(rows().map((r) => r.getAttribute('data-tab-row')), ['t.0', 't.a1', 't.a1x', 't.a2', 't.b', 't.c', 't.c1']);
  assert.deepEqual(rows().map((r) => ['tab-depth-1', 'tab-depth-2', 'tab-depth-3'].find((c) => r.classes.has(c)) || ''),
    ['', 'tab-depth-1', 'tab-depth-2', 'tab-depth-1', '', '', 'tab-depth-1']);
  assert.match(parts(rowOf('t.a1')).sub.textContent, /^Inside “Version A”\./);
  assert.match(parts(rowOf('t.a1x')).sub.textContent, /^Inside “Version A – extended time”\./);
  assert.match(parts(rowOf('t.a2')).sub.textContent, /^Inside “Version A”\./);
  assert.match(parts(rowOf('t.c1')).sub.textContent, /^Inside “Version C \(pageless\)”\./);
  assert.ok(!/Inside/.test(parts(rowOf('t.b')).sub.textContent));
  assert.equal(els.printTabStatus.textContent, 'This Doc has 7 tabs. Choose the one this class gets.');
  assert.equal(print.chosenPromptTab(store, 'c_a'), null, 'a Doc of several tabs is never chosen for');
  for (const r of rows()) assert.equal(r.getAttribute('role'), 'listitem');
});

await check('a name is text, cut like a name, its whole in its title (LIST-04)', () => {
  const { name } = parts(rowOf('t.a1x'));
  assert.equal(name.textContent, 'Version A – extended time, large print');
  assert.equal(name.title, 'Version A – extended time, large print');
});

await check('an A4 tab and a landscape one are refused with the reason, with a ✕ Not Letter badge and no Choose button', () => {
  for (const [id, paper] of [['t.a2', 'A4'], ['t.b', 'US Letter turned sideways (landscape)']]) {
    const p = parts(rowOf(id));
    assert.equal(p.button, undefined, id + ' has no button');
    assert.ok(p.badge.classes.has('badge-bad'), id);
    assert.equal(p.badge.textContent, '✕ Not Letter');
    assert.ok(p.sub.textContent.includes('This tab is set to ' + paper + ', and cover sheets print on US Letter only, so it cannot be chosen.'), p.sub.textContent);
    assert.match(p.sub.textContent, /File → Page setup/);
  }
});

await check('every Letter tab has a Choose button named for its tab; the size Google gave none of is choosable, and says so', () => {
  for (const id of ['t.0', 't.a1', 't.a1x', 't.c', 't.c1']) {
    const { button } = parts(rowOf(id));
    assert.ok(button, id);
    assert.equal(button.textContent, 'Choose');
    assert.equal(button.getAttribute('data-print-tab'), id);
    assert.ok(button.classes.has('class-action-btn') && !button.classes.has('primary'), 'an outline button (BTN-04: the step has its primary)');
    assert.match(button.getAttribute('aria-label'), /^Choose /);
  }
  assert.equal(parts(rowOf('t.a1')).button.getAttribute('aria-label'), 'Choose Version A – extended time');
  assert.match(parts(rowOf('t.c1')).sub.textContent, /Google did not say its page size/);
});

await check('an A4 tab cannot be chosen, even by its id (the second lock)', () => {
  assert.equal(print.choosePromptTab(store, 'c_a', 't.a2'), false);
  assert.equal(print.choosePromptTab(store, 'c_a', 't.b'), false);
  assert.equal(print.choosePromptTab(store, 'c_a', 'no-such-tab'), false);
  assert.equal(print.chosenPromptTab(store, 'c_a'), null);
  assert.ok(rows().every((r) => !r.classes.has('selected')));
});

await check('Choose marks the tab twice (wash and bar, aria-current) with ✓ Chosen, the line names it, and focus goes to the line', () => {
  document.activeElement = document.body;
  assert.equal(print.choosePromptTab(store, 'c_a', 't.a1'), true);
  const row = rowOf('t.a1');
  assert.ok(row.classes.has('selected'));
  assert.equal(row.getAttribute('aria-current'), 'true');
  const p = parts(row);
  assert.equal(p.button, undefined);
  assert.equal(p.badge.textContent, '✓ Chosen');
  assert.ok(p.badge.classes.has('badge-ok'));
  assert.equal(els.printTabStatus.textContent, 'This class gets “Version A – extended time”. Choose another to change it.');
  assert.equal(document.activeElement, els.printTabStatus);
  assert.deepEqual(print.chosenPromptTab(store, 'c_a'), { id: 't.a1', title: 'Version A – extended time', depth: 1, pageSize: { width: 612, height: 792 } });
  assert.equal(rows().filter((r) => r.classes.has('selected')).length, 1);
  assert.ok(parts(rowOf('t.0')).button, 'the tab chosen before, if any, gets its button back');
});

await check('choosing the same Doc again keeps the tab chosen; another Doc starts with none', async () => {
  await pick({ id: 'd-multi', name: 'Sample Essay Prompt' });
  assert.equal(print.chosenPromptTab(store, 'c_a').id, 't.a1');
  await pick({ id: 'd-other', name: 'Another Prompt' });
  assert.equal(print.chosenPromptTab(store, 'c_a'), null);
});

const ONE_TAB = { tabs: [{ tabProperties: { tabId: 't.0', title: 'Tab 1' }, documentTab: { documentStyle: { pageSize: { width: { magnitude: 612, unit: 'PT' }, height: { magnitude: 792, unit: 'PT' } } } } }] };
const ONE_A4 = { tabs: [{ tabProperties: { tabId: 't.0', title: 'Tab 1' }, documentTab: { documentStyle: { pageSize: { width: { magnitude: 595.276, unit: 'PT' }, height: { magnitude: 841.89, unit: 'PT' } } } } }] };

await check('a one-tab Doc skips the choice: its tab is shown chosen, with no button, and the line says there is nothing to choose', async () => {
  await pick({ id: 'd-one', name: 'One Tab Prompt' }, { listTabs: fromFixture(ONE_TAB) });
  assert.equal(rows().length, 1);
  const row = rows()[0];
  assert.ok(row.classes.has('selected'));
  assert.equal(parts(row).button, undefined);
  assert.equal(parts(row).badge.textContent, '✓ Chosen');
  assert.equal(els.printTabStatus.textContent, 'This Doc has one tab, so it is the one printed. There is nothing to choose.');
  assert.deepEqual(print.chosenPromptTab(store, 'c_a'), { id: 't.0', title: 'Tab 1', depth: 0, pageSize: { width: 612, height: 792 } });
});

await check('a one-tab Doc on A4 is refused: nothing is chosen, and the line says nothing in it can be printed', async () => {
  await pick({ id: 'd-one-a4', name: 'A4 Prompt' }, { listTabs: fromFixture(ONE_A4) });
  assert.equal(print.chosenPromptTab(store, 'c_a'), null);
  assert.equal(parts(rows()[0]).badge.textContent, '✕ Not Letter');
  assert.equal(parts(rows()[0]).button, undefined);
  assert.match(els.printTabStatus.textContent, /one tab, and it is not on US Letter/);
});

await check('a read that fails is said in the callout, ending on Change…; a 401 drops the session; the list is hidden', async () => {
  const cases = [
    ['no_token', /sign-in has run out\. Tap Change…/],
    ['no_access', /would not let Portfolios read this Doc\. Tap Change…/],
    ['not_found', /deleted or moved to the trash\. Tap Change…/],
    ['network', /could not be reached\. Check the network, then tap Change…/],
    ['google_error', /Tap Change… and choose the Doc again in a moment/],
    ['no_tabs', /has no tabs/],
  ];
  for (const [reason, words] of cases) {
    await pick({ id: 'd-x', name: 'X' }, { listTabs: async () => ({ ok: false, reason }) });
    assert.ok(!els.printTabNote.classList.contains('hidden'), reason);
    assert.match(els.printTabNote.textContent, words, reason);
    assert.ok(els.printTabList.classList.contains('hidden'), reason);
    assert.equal(els.printTabStatus.textContent, '', reason);
    assert.equal(print.chosenPromptTab(store, 'c_a'), null);
  }
  let dropped = 0;
  await pick({ id: 'd-x', name: 'X' }, { listTabs: async () => ({ ok: false, reason: 'token_refused', status: 401 }), refused: () => { dropped++; } });
  assert.equal(dropped, 1, 'auth.js refused() is called once, for a 401');
  assert.match(els.printTabNote.textContent, /Google turned down the sign-in/);
  await pick({ id: 'd-multi', name: 'Sample Essay Prompt' });
  assert.ok(els.printTabNote.classList.contains('hidden'), 'a good read clears the callout');
});

await check('with no token in the session, the page\'s own path asks nothing of Google and says to sign in', async () => {
  print.showPromptPick({ ok: true, doc: { id: 'd-real-path', name: 'Y' } }, store, 'c_a', els.printDocBtn);
  for (let i = 0; i < 5; i++) await tick();
  assert.match(els.printTabNote.textContent, /sign-in has run out/);
});

await check('a read overtaken by a newer one is dropped when it lands', async () => {
  let releaseOld;
  print.showPromptPick({ ok: true, doc: { id: 'd-old', name: 'Old' } }, store, 'c_a', els.printDocBtn,
    deps({ listTabs: () => new Promise((r) => { releaseOld = r; }) }));
  await pick({ id: 'd-one', name: 'One Tab Prompt' }, { listTabs: fromFixture(ONE_TAB) });
  releaseOld({ ok: true, tabs: adapter.flattenTabs(FIXTURE) });
  for (let i = 0; i < 5; i++) await tick();
  assert.equal(rows().length, 1, 'still the one-tab Doc');
  assert.equal(print.chosenPromptTab(store, 'c_a').id, 't.0');
});

await check('the tabs are the selected class\'s: Block B has none of its own, and Block A\'s come back', async () => {
  print.paintPrint(store, 'c_b');
  assert.ok(els.printTabStep.classList.contains('hidden'));
  await pick({ id: 'd-multi', name: 'Sample Essay Prompt' }, {}, 'c_b');
  print.choosePromptTab(store, 'c_b', 't.c');
  print.paintPrint(store, 'c_a');
  assert.equal(rows().length, 1, 'Block A\'s one-tab Doc');
  assert.equal(print.chosenPromptTab(store, 'c_a').id, 't.0');
  assert.equal(print.chosenPromptTab(store, 'c_b').id, 't.c');
  const other = makeStore('another-year-doc');
  assert.equal(print.chosenPromptTab(other, 'c_a'), null, 'another year\'s document does not see it');
});

await check('nothing was written: the year is as it was, rev unchanged (the store here has no update())', () => {
  assert.equal(JSON.stringify(store.getDoc()), year);
  assert.equal(store.getDoc().rev, 7);
});

/* ── 5. read from the code and the markup ──────────────────────────────────────────────────── */

const imports = (s) => [...code(s).matchAll(/\bimport\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]/g)]
  .map((m) => m[1] || m[2]);

await check('the adapter imports nothing (no shell, no core), and touches no storage or DOM', () => {
  const src = code(read('google/list-tabs.js'));
  assert.deepEqual(imports(read('google/list-tabs.js')), []);
  for (const api of ['document', 'window', 'localStorage', 'sessionStorage', 'indexedDB', 'location', 'history'])
    assert.ok(!new RegExp(`\\b${api}\\b`).test(src), api);
});

await check('print-tabs.js imports the adapter, the stamper\'s LETTER and auth.js only, and touches no store or storage', () => {
  assert.deepEqual(imports(read('shell/print-tabs.js')), ['../google/list-tabs.js', '../core/pdf/stamp.js', './auth.js']);
  const src = code(read('shell/print-tabs.js'));
  for (const api of ['update', 'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'fetch', 'setPref', 'location', 'history'])
    assert.ok(!new RegExp(`\\b${api}\\b`).test(src), api);
});

await check('shell.js routes a tab\'s Choose to choosePromptTab() with the class on the tabs', () => {
  const src = code(read('shell/shell.js'));
  assert.match(src, /if \(tabBtn\) \{ choosePromptTab\(store, current\(\)\.classId, tabBtn\.getAttribute\('data-print-tab'\)\); return; \}/);
});

await check('the markup: the tab step under the prompt step, hidden, a labelled list, its line focusable, its callout', () => {
  const html = read('index.html').replace(/<!--[\s\S]*?-->/g, '');
  const at = html.indexOf('<section data-screen-panel="print"');
  const panel = html.slice(at, html.indexOf('</section>', at));
  assert.ok(panel.indexOf('id="printDocNote"') < panel.indexOf('id="printTabStep"'), 'after the prompt step');
  assert.match(panel, /<div class="print-tab-step hidden" id="printTabStep">/);
  assert.match(panel, /<p class="pf-tab-status" id="printTabStatus" tabindex="-1"><\/p>/);
  assert.match(panel, /id="printTabList" role="list" aria-labelledby="printTabLabel"/);
  assert.match(panel, /id="printTabNote"/);
  assert.match(panel, /Next, not built yet: the students, then printing\./, 'WO-3.8 built the assignment step');
});

await check('choosing a tab is not a write: data-print-tab is not on WRITE_CONTROLS', async () => {
  const { WRITE_CONTROLS } = await import('../../app/shell/edit-strip.js');
  assert.ok(!WRITE_CONTROLS.includes('data-print-tab'));
});

await check('the service worker caches print-tabs.js and list-tabs.js', () => {
  const sw = read('sw.js');
  const shell = sw.slice(sw.indexOf('const SHELL = ['), sw.indexOf('];', sw.indexOf('const SHELL = [')));
  assert.ok(shell.includes("'./shell/print-tabs.js'"));
  assert.ok(shell.includes("'./google/list-tabs.js'"));
});

await check('the coarse block covers the step: Choose is a .class-action-btn, a tab a .row (both 44px+ there), the lines at 13px', () => {
  const css = read('shell/shell.css');
  const coarse = css.slice(css.indexOf('@media (pointer: coarse)'), css.indexOf('@media (max-width: 1024px)'));
  assert.match(coarse, /\.class-action-btn \{ min-height: 44px;/);
  assert.match(coarse, /\.row \{ padding: 12px 20px; min-height: 56px; \}/);
  assert.match(coarse, /\.pf-tab-status, \.print-tab-list \.row-sub \{ font-size: 13px; \}/);
});

await new Promise((r) => realSetTimeout(r, 50));
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;

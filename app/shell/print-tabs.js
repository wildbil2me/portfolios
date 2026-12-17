/*
  The Print screen's second step (WO-3.7): the Doc's tab. One Doc often holds several versions of a prompt
  as tabs, and exporting the whole Doc gives every tab run together (docs/DESIGN.md § Tabs and versions),
  so the teacher chooses which version this class gets.

  ── WHAT IT SHOWS ──

  As soon as a Doc is chosen (print.js), its tabs are read through the Google adapter
  (google/list-tabs.js listTabs()) and drawn as one list in the Doc's order, a nested tab indented under
  its parent and its line naming that parent, so the nesting is said in words as well as by the indent.
  Each row is one of three things:

    chosen       the row marked twice, wash and inset bar (LIST-03), aria-current, and a ✓ Chosen badge
    choosable    a Choose button (`data-print-tab`, an outline .class-action-btn, 44px in the coarse block)
    refused      a ✕ Not Letter badge and, on its line, the paper it is on and what to do; NO button, so
                 it cannot be chosen (`not_letter`, before any export)

  A Doc with ONE tab skips the choice: its one tab is shown already chosen, with no button, and the line
  says there is nothing to choose. If that one tab is not on Letter, it is refused like any other and
  nothing is chosen. A Doc of several tabs is never chosen for: the teacher chooses.

  ── LETTER, AND WHO DECIDES IT ──

  The stamper's own LETTER (core/pdf/stamp.js: 612 × 792 pt, 1 pt either way, portrait) is the rule, read
  from there so there is one copy of it. A landscape Letter tab is refused too: qr-spec.md § 4's
  rectangles are on a portrait page, and the stamper refuses a rotated one. A tab whose size Google does
  not report is NOT refused here, because nothing says it is wrong; the stamper's check on the exported
  PDF (WO-3.3, `not_letter`) still stands behind it.

  ── WHERE IT IS KEPT: IN THIS PAGE, FOR THE SESSION ──

  As the chosen Doc is (print.js's header): in this module's memory, one entry per class under print.js's
  key (the open year document's docId and the class id), never in the year document, IndexedDB,
  localStorage or any address. The tab a class gets is recorded on the print, WO-3.12's, when printing is
  confirmed. Choosing a tab is not a write, so a read-only window may choose one.

  Reading the same Doc again (Change… and the same Doc) keeps the tab chosen, if it is still there and on
  Letter. A read overtaken by a newer one (another Doc chosen meanwhile) is dropped when it lands.

  ── A READ THAT FAILS ──

  Said in the step's caution callout, in words that end on what to tap: Change…, which opens the Picker
  and with it a fresh sign-in when one is needed (a read cannot open a sign-in window itself: it does not
  run inside a tap). A 401 drops the session (auth.js refused()), so that tap asks for a sign-in.

  Titles are drawn as text (textContent), never markup, and cut with an ellipsis with the whole of it in
  the title (LIST-04).
*/

import { listTabs } from '../google/list-tabs.js';
import { LETTER } from '../core/pdf/stamp.js';
import { accessToken, refused } from './auth.js';

const STEP_ID = 'printTabStep';
const STATUS_ID = 'printTabStatus';
const LIST_ID = 'printTabList';
const NOTE_ID = 'printTabNote';

/* The deepest indent drawn; Google Docs nests tabs three levels deep. Deeper still is drawn at this one. */
const MAX_INDENT = 3;

const $ = (id) => document.getElementById(id);

/* Per class (print.js's key): { docId, status: 'reading' | 'ok' | 'refused', tabs, reason, chosenId, seq }. */
const tabsByKey = new Map();
let seq = 0;

/* ── the rule ─────────────────────────────────────────────────────────────────────────────── */

const near = (a, b) => Math.abs(a - b) <= LETTER.tolerance;

/* The paper a size is, in the teacher's words, or null for a size with no common name. */
function paperName(w, h) {
  if (near(w, LETTER.height) && near(h, LETTER.width)) return 'US Letter turned sideways (landscape)';
  if (near(w, 595.28) && near(h, 841.89)) return 'A4';
  if (near(w, 841.89) && near(h, 595.28)) return 'A4 turned sideways (landscape)';
  if (near(w, 612) && near(h, 1008)) return 'US Legal';
  if (near(w, 1008) && near(h, 612)) return 'US Legal turned sideways (landscape)';
  return null;
}

const inches = (pt) => String(Math.round((pt / 72) * 100) / 100);

/* Why a tab of this page size cannot be chosen, or null. Pure: exported for the tests.
   → { reason: 'not_letter', width, height, paper } with `paper` the size in words. */
export function tabRefusal(pageSize) {
  if (!pageSize) return null;
  const { width, height } = pageSize;
  if (near(width, LETTER.width) && near(height, LETTER.height)) return null;
  const paper = paperName(width, height) || (inches(width) + ' × ' + inches(height) + ' inch paper');
  return { reason: 'not_letter', width, height, paper };
}

/* ── the words ────────────────────────────────────────────────────────────────────────────── */

/* What a row's second line says. `parent` is the title of the tab it is nested in, or ''. Pure. */
export function tabLineWords(tab, parent) {
  const inside = tab.depth > 0 ? 'Inside “' + (parent || 'Untitled tab') + '”. ' : '';
  if (tab.refusal) {
    return inside + 'This tab is set to ' + tab.refusal.paper + ', and cover sheets print on US Letter only, '
      + 'so it cannot be chosen. To use it, set it to Letter in the Doc (File → Page setup), then tap '
      + 'Change… and choose the Doc again.';
  }
  if (!tab.pageSize) return inside + 'Google did not say its page size; it is checked again when it is printed.';
  return inside + 'US Letter.';
}

/* What the line above the list says, for a class's entry (or none). Pure. */
export function tabStatusWords(entry) {
  if (!entry || entry.status === 'refused') return '';
  if (entry.status === 'reading') return 'Reading the Doc’s tabs…';
  const tabs = entry.tabs;
  const chosen = tabs.find((t) => t.id === entry.chosenId);
  const open = tabs.filter((t) => !t.refusal);
  if (tabs.length === 1) {
    return open.length
      ? 'This Doc has one tab, so it is the one printed. There is nothing to choose.'
      : 'This Doc has one tab, and it is not on US Letter, so nothing in it can be printed yet.';
  }
  if (!open.length) return 'None of this Doc’s ' + tabs.length + ' tabs is on US Letter, so nothing in it can be printed yet.';
  if (chosen) return 'This class gets “' + (chosen.title || 'Untitled tab') + '”. Choose another to change it.';
  return 'This Doc has ' + tabs.length + ' tabs. Choose the one this class gets.';
}

/* What the callout says for a read that failed, or null. Pure. */
export function tabReadWords(reason) {
  if (!reason) return null;
  if (reason === 'no_token') {
    return 'Reading the Doc’s tabs needs you signed in to Google, and the sign-in has run out. Tap Change… '
      + 'and choose the Doc again to sign in.';
  }
  if (reason === 'token_refused') {
    return 'Google turned down the sign-in, so the Doc’s tabs could not be read. Tap Change… and choose the '
      + 'Doc again to sign in again.';
  }
  if (reason === 'no_access') {
    return 'Google would not let Portfolios read this Doc. Tap Change… and choose it again from your Drive: '
      + 'Portfolios can read only a Doc you choose there.';
  }
  if (reason === 'not_found') {
    return 'Google could not find this Doc: it may have been deleted or moved to the trash. Tap Change… to '
      + 'choose another.';
  }
  if (reason === 'network') {
    return 'Reading the Doc’s tabs needs Google, and it could not be reached. Check the network, then tap '
      + 'Change… and choose the Doc again. Some school networks block Google.';
  }
  if (reason === 'no_tabs') {
    return 'Google says this Doc has no tabs, so there is nothing in it to print. Open it in Google Docs to '
      + 'check, or tap Change… to choose another.';
  }
  return 'Google could not give the Doc’s tabs just now. Tap Change… and choose the Doc again in a moment.';
}

/* What is said aloud when a read lands, or ''. Pure. */
export function tabReadAnnouncement(entry) {
  if (!entry) return '';
  if (entry.status === 'refused') return tabReadWords(entry.reason) || '';
  if (entry.status !== 'ok') return '';
  return tabStatusWords(entry);
}

/* ── the state ────────────────────────────────────────────────────────────────────────────── */

/* The class's entry, or null. For print.js and the tests. */
export function tabsFor(key) {
  return (key && tabsByKey.get(key)) || null;
}

/* The tab chosen for the class, { id, title, depth, pageSize }, or null. For the steps that follow. */
export function chosenTab(key) {
  const entry = tabsFor(key);
  if (!entry || entry.status !== 'ok' || !entry.chosenId) return null;
  const tab = entry.tabs.find((t) => t.id === entry.chosenId);
  return tab ? { id: tab.id, title: tab.title, depth: tab.depth, pageSize: tab.pageSize } : null;
}

/*
  Reads the Doc's tabs for a class. `doc` is the chosen Doc, { id, name }. Answers the adapter's answer, or
  null when a newer read for the class overtook this one (it is then dropped, and draws nothing). Never
  throws. `deps` is for the tests: { listTabs, token, refused }; the page hands nothing, so the adapter,
  the session's token and auth.js's refused() are used.
*/
export async function readTabs(key, doc, deps = {}) {
  if (!key || !doc || !doc.id) return null;
  const before = tabsByKey.get(key);
  const keep = before && before.docId === doc.id ? before.chosenId : '';
  const mine = ++seq;
  tabsByKey.set(key, { docId: doc.id, status: 'reading', tabs: [], reason: '', chosenId: '', seq: mine });

  const token = 'token' in deps ? deps.token : accessToken();
  const list = typeof deps.listTabs === 'function' ? deps.listTabs : listTabs;
  let out;
  try {
    out = await list(doc.id, { token });
  } catch (e) {
    out = { ok: false, reason: 'network' };
  }
  const now = tabsByKey.get(key);
  if (!now || now.seq !== mine) return null;

  if (!out || !out.ok) {
    const reason = out && out.reason ? out.reason : 'google_error';
    if (reason === 'token_refused') (typeof deps.refused === 'function' ? deps.refused : refused)();
    tabsByKey.set(key, { ...now, status: 'refused', reason });
    return out;
  }
  const tabs = out.tabs.map((t) => ({ ...t, refusal: tabRefusal(t.pageSize) }));
  const open = tabs.filter((t) => !t.refusal);
  let chosenId = '';
  if (tabs.length === 1 && open.length === 1) chosenId = tabs[0].id;
  else if (keep && open.some((t) => t.id === keep)) chosenId = keep;
  tabsByKey.set(key, { ...now, status: 'ok', tabs, chosenId });
  return out;
}

/* Chooses a tab for the class. True if it is now the chosen one; false for a tab not in the list or
   refused (a refused tab has no button, so this is the second lock, not the first). */
export function pickTab(key, tabId) {
  const entry = tabsFor(key);
  if (!entry || entry.status !== 'ok') return false;
  const tab = entry.tabs.find((t) => t.id === tabId);
  if (!tab || tab.refusal) return false;
  tabsByKey.set(key, { ...entry, chosenId: tab.id });
  return true;
}

/* ── the screen ───────────────────────────────────────────────────────────────────────────── */

/* The callout under the step: hidden with no message. */
function note(message) {
  const box = $(NOTE_ID);
  if (!box) return;
  box.textContent = '';
  box.classList.toggle('hidden', !message);
  if (!message) return;
  const sign = document.createElement('span');
  sign.className = 'pf-callout-glyph';
  sign.setAttribute('aria-hidden', 'true');
  sign.textContent = '⚠';
  const line = document.createElement('p');
  line.textContent = message;
  box.append(sign, line);
}

function badge(kind, text) {
  const b = document.createElement('span');
  b.className = 'badge badge-' + kind;
  b.textContent = text;
  return b;
}

/* One row, in the style book's grammar (LIST-01, LIST-02), built with createElement and textContent. */
function tabRow(tab, parent, chosenId) {
  const row = document.createElement('div');
  const depth = Math.min(tab.depth, MAX_INDENT);
  row.className = 'row' + (depth ? ' tab-depth-' + depth : '') + (tab.id === chosenId ? ' selected' : '');
  row.setAttribute('role', 'listitem');
  row.setAttribute('data-tab-row', tab.id);

  const main = document.createElement('div');
  main.className = 'row-main';
  const name = document.createElement('div');
  name.className = 'row-name';
  name.textContent = tab.title || 'Untitled tab';
  name.title = tab.title || 'Untitled tab';
  const sub = document.createElement('div');
  sub.className = 'row-sub';
  sub.textContent = tabLineWords(tab, parent);
  main.append(name, sub);
  row.append(main);

  if (tab.refusal) {
    row.append(badge('bad', '✕ Not Letter'));
  } else if (tab.id === chosenId) {
    row.setAttribute('aria-current', 'true');
    row.append(badge('ok', '✓ Chosen'));
  } else {
    const actions = document.createElement('div');
    actions.className = 'row-actions';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'class-action-btn';
    btn.setAttribute('data-print-tab', tab.id);
    btn.textContent = 'Choose';
    /* The visible word first, so a voice-control user who says it is understood (WCAG 2.5.3). */
    btn.setAttribute('aria-label', 'Choose ' + (tab.title || 'Untitled tab'));
    actions.append(btn);
    row.append(actions);
  }
  return row;
}

/* The step, for a class's key. `docChosen` false hides it: there is nothing to read yet. */
export function paintTabs(key, docChosen) {
  const step = $(STEP_ID);
  if (step) step.classList.toggle('hidden', !docChosen);
  const entry = docChosen ? tabsFor(key) : null;

  const status = $(STATUS_ID);
  if (status) {
    status.textContent = tabStatusWords(entry);
    status.classList.toggle('hidden', !status.textContent);
  }
  note(entry && entry.status === 'refused' ? tabReadWords(entry.reason) : '');

  const list = $(LIST_ID);
  if (!list) return;
  list.textContent = '';
  const tabs = entry && entry.status === 'ok' ? entry.tabs : [];
  list.classList.toggle('hidden', !tabs.length);
  /* The nearest tab above at one level up is a tab's parent: the list is depth-first. */
  const parents = [];
  for (const tab of tabs) {
    parents[tab.depth] = tab.title || 'Untitled tab';
    list.append(tabRow(tab, tab.depth > 0 ? parents[tab.depth - 1] : '', entry.chosenId));
  }
}

/*
  Where focus goes after Choose, whose button the chosen row no longer has (A11Y-07): the step's line,
  which now names the tab this class gets. Not the row: the boxed list clips its children, so a focus
  ring on a row would be cut off at the box's edge. The line is in the markup with tabindex="-1".
*/
export function focusChosenTab() {
  const status = $(STATUS_ID);
  if (status && typeof status.focus === 'function') status.focus({ preventScroll: true });
}

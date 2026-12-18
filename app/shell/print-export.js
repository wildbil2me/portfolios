/*
  The Print screen's export (WO-3.9): as soon as a tab is chosen (by Choose, or by itself for a one-tab
  Doc), it is made into a PDF through the Google adapter (google/export-tab.js exportTabPdf(), route D)
  and that PDF is kept in Drive as the print's snapshot (google/snapshots.js), so a reprint is these
  exact bytes, whatever happens to the Doc afterwards (DESIGN.md § Decisions; rubricPrint's rule).

  ── WHAT IT SHOWS ── (under the tab list, in the tab step)

    exporting   "Making a PDF of “<tab>” … This takes a few seconds." Route D costs about 4.5 s
                (docs/spike-tab-export.md), plus the upload.
    ready       the page count, and where the copy is kept
    refused     a caution callout saying why, in words that end on what to tap, with a Try again
                button (data-print-export-retry, a .class-action-btn, 44px in the coarse block)
    nested      whenever the chosen tab sits inside another, a caution callout saying the PDF also holds
                its parents' own text: Google cannot delete a parent tab without its children, and this
                file does not try to cut the text out (the work order's trap)
    stamp areas once ready, whether page 1 is empty where the name and the code are stamped (WO-3.10):
                core/pdf/stamp-areas.js checks the exported bytes as soon as they arrive, before the
                snapshot is kept, and print-stamp-areas.js draws its danger or caution callout. A check
                that throws leaves `areas` null, which is said and does not block

  ── WHAT IT KEEPS, AND WHERE ──

  In this module's memory, per class (print.js's key), for the session: the Doc and tab it is for, the
  bytes, the page count, and the snapshot's Drive id and SHA-256. Never in the year document, IndexedDB,
  localStorage or any address. It records no print: a print record is WO-3.12's, written when printing
  is confirmed (phase-3-print.md, ordering rule 2). chosenSnapshot() hands the steps that follow what
  they need.

  The snapshot is uploaded on every successful export, which is what keeps a reprint exact; a tab
  exported and never printed leaves one PDF in the snapshots folder. The same bytes twice in a session
  are uploaded once.

  An export overtaken by a newer one (another tab chosen, another Doc) is dropped when it lands, and is
  not uploaded; its copy in Drive is still deleted by the adapter, which does that whatever happens.

  ── TOKENS ──

  An automatic export (the tab just chosen) uses the session's token as it is (auth.js accessToken()),
  since it does not run inside a sign-in-capable tap. Try again IS a tap: it asks auth.js ensureToken()
  first, before any await, so an hour run out costs one sign-in, not a dead end. A 401 drops the session
  (auth.js refused()), as the tab read does.
*/

import { exportTabPdf } from '../google/export-tab.js';
import { createSnapshots, sha256Hex, FOLDER_NAME } from '../google/snapshots.js';
import { loadPdfLibs } from './libs.js';
import { accessToken, ensureToken, refused } from './auth.js';
import { CLIENT_ID } from './google-config.js';
import { tabRefusal } from './print-tabs.js';
import { announce } from './live-region.js';
import { checkStampAreas } from '../core/pdf/stamp-areas.js';
import { paintStampAreas, stampAreasVerdict, stampAreasAnnouncement } from './print-stamp-areas.js';

const BOX_ID = 'printExport';
const STATUS_ID = 'printExportStatus';
const NESTED_ID = 'printExportNested';
const NOTE_ID = 'printExportNote';

const $ = (id) => document.getElementById(id);

/* Per class: { docId, tabId, title, parents, status: 'exporting' | 'ready' | 'refused', result, seq }. */
const exportsByKey = new Map();
let seq = 0;
/* The page's one snapshot store, made on first use. */
let snapshotStore = null;
/* Bytes already kept this session, by SHA-256: the same bytes are not uploaded twice. */
const keptBySha = new Map();

/* ── the words ────────────────────────────────────────────────────────────────────────────── */

const quoted = (t) => '“' + (t || 'Untitled tab') + '”';
const pagesText = (n) => n + (n === 1 ? ' page' : ' pages');

/* The line under the list, for a class's entry (or none). Pure. */
export function exportStatusWords(entry) {
  if (!entry) return '';
  if (entry.status === 'exporting') {
    return 'Making a PDF of ' + quoted(entry.title) + ' and keeping a copy of it in your Google Drive. '
      + 'This takes a few seconds.';
  }
  if (entry.status !== 'ready') return '';
  const r = entry.result;
  let words = 'PDF ready: ' + pagesText(r.pages) + '. A copy is kept in “' + FOLDER_NAME + '” in your Google '
    + 'Drive, so a reprint is this exact PDF.';
  if (r.copyDeleted === false) {
    words += ' A temporary copy of the Doc could not be deleted just now; it is deleted the next time a PDF is made.';
  }
  return words;
}

/* What the nested callout says, or ''. `parents` are the chosen tab's parents' titles, outermost first. */
export function nestedWords(title, parents) {
  if (!parents || !parents.length) return '';
  const inner = parents[parents.length - 1];
  const chain = parents.map(quoted).join(', then ');
  return quoted(title) + ' is inside ' + quoted(inner) + '. Google cannot take a tab out of a Doc without the '
    + 'tabs it is inside, so the PDF starts with the text of ' + chain + ', then this tab’s. To print this tab '
    + 'alone, move it out of ' + quoted(inner) + ' in the Doc, then tap Change… and choose the Doc again.';
}

/* What the callout says for an export that failed, or null. `r` is the adapter's or the store's refusal. */
export function exportFailWords(r) {
  if (!r || r.ok) return null;
  const again = ' Tap Try again.';
  if (r.reason === 'no_token') return 'Making the PDF needs you signed in to Google, and the sign-in has run out.' + again;
  if (r.reason === 'token_refused') return 'Google turned down the sign-in, so the PDF was not made.' + again;
  if (r.reason === 'libraries') return 'The PDF tools did not load, so nothing was made. Reload the page, then tap Try again.';
  if (r.reason === 'network') {
    return 'Making the PDF needs Google, and it could not be reached. Check the network, then tap Try again. '
      + 'Some school networks block Google.';
  }
  if (r.step === 'folder' || r.step === 'upload') {
    return 'The PDF was made, but keeping its copy in your Google Drive failed, and a tab is printed only from '
      + 'a kept copy, so a reprint can match it exactly.' + again;
  }
  if (r.reason === 'export_not_pdf') return 'Google sent back something that is not a PDF, so nothing was kept.' + again;
  if (r.reason === 'not_letter') {
    const size = tabRefusal({ width: r.width, height: r.height });
    const paper = r.rotation ? 'pages turned sideways' : size ? size.paper : 'paper other than US Letter';
    return 'Google made this tab’s PDF on ' + paper + ' (page ' + r.page + '), and cover sheets print on US Letter '
      + 'only. Set the tab to Letter in the Doc (File → Page setup), then tap Try again.';
  }
  if (r.reason === 'tab_not_found') {
    return 'This tab is no longer in the Doc, or the Doc’s tabs changed since they were read. Tap Change… and '
      + 'choose the Doc again.';
  }
  if (r.reason === 'not_found') {
    return 'Google could not find this Doc to copy it: it may have been deleted or moved to the trash, or it is '
      + 'in a shared drive, which Portfolios cannot make a PDF from yet. Tap Change… to choose another.';
  }
  if (r.reason === 'no_access' && r.step === 'copy') {
    return 'Google would not let Portfolios copy this Doc, and a tab is made into a PDF from a copy that deletes '
      + 'itself. If the Doc’s owner has turned off copying, ask them to allow it, or make your own copy of the '
      + 'Doc and choose that. Then tap Try again.';
  }
  if (r.reason === 'no_access') return 'Google would not let Portfolios make the PDF.' + again;
  return 'Google could not make the PDF just now.' + again;
}

/* ── the state ────────────────────────────────────────────────────────────────────────────── */

/* The class's entry, or null. For print.js and the tests. */
export function exportFor(key) {
  return (key && exportsByKey.get(key)) || null;
}

/* What the steps after this one need, for the class's exported tab, or null until it is ready:
   { docId, tabId, bytes, pages, ref, sha256, stampAreas: { verdict, areas } }. `verdict` is
   print-stamp-areas.js stampAreasVerdict()'s: printing is offered only while it is not 'block' (WO-3.10). */
export function chosenSnapshot(key) {
  const e = exportFor(key);
  if (!e || e.status !== 'ready') return null;
  const r = e.result;
  const areas = r.areas === undefined ? null : r.areas;
  return {
    docId: e.docId, tabId: e.tabId, bytes: r.bytes, pages: r.pages, ref: r.ref, sha256: r.sha256,
    stampAreas: { verdict: stampAreasVerdict(areas), areas },
  };
}

/* The chosen tab's parents' titles, outermost first, from the list the tab step drew. Pure. */
export function parentTitles(tabs, tabId) {
  if (!Array.isArray(tabs)) return [];
  const i = tabs.findIndex((t) => t.id === tabId);
  if (i === -1) return [];
  const out = [];
  let depth = tabs[i].depth;
  for (let k = i - 1; k >= 0 && depth > 0; k--) {
    if (tabs[k].depth === depth - 1) { out.unshift(tabs[k].title || ''); depth--; }
  }
  return out;
}

/*
  Exports `tab` of `doc` for the class at `key`, unless that very tab of that Doc is already exported or
  exporting. `tabs` is the tab step's list. Answers the entry when it settles, or null when there was
  nothing to do or a newer export overtook this one. Never throws.
  `deps` is for the tests: { token, exportTabPdf, snapshots, loadLibs, refused, force, checkStampAreas }.
*/
export async function runExport(key, doc, tab, tabs, deps = {}) {
  if (!key || !doc || !doc.id || !tab || !tab.id) return null;
  const before = exportsByKey.get(key);
  if (!deps.force && before && before.docId === doc.id && before.tabId === tab.id && before.status !== 'refused') return null;
  const mine = ++seq;
  const entry = {
    docId: doc.id, tabId: tab.id, title: tab.title, parents: parentTitles(tabs, tab.id),
    status: 'exporting', result: null, seq: mine,
  };
  exportsByKey.set(key, entry);
  const current = () => { const now = exportsByKey.get(key); return now && now.seq === mine; };
  const settle = (status, result) => {
    if (!current()) return null;
    const done = { ...entry, status, result };
    exportsByKey.set(key, done);
    return done;
  };

  const token = 'token' in deps ? deps.token : accessToken();
  const drop = typeof deps.refused === 'function' ? deps.refused : refused;
  /* No token, nothing to send: said at once, and the libraries are not loaded for nothing. */
  if (typeof token !== 'string' || !token) return settle('refused', { ok: false, reason: 'no_token', step: 'sweep' });

  let libs;
  try {
    libs = await (typeof deps.loadLibs === 'function' ? deps.loadLibs : loadPdfLibs)();
  } catch (e) {
    return settle('refused', { ok: false, reason: 'libraries' });
  }

  let out;
  try {
    out = await (typeof deps.exportTabPdf === 'function' ? deps.exportTabPdf : exportTabPdf)(doc.id, tab.id, {
      token, PDFLib: libs.PDFLib, tabs,
    });
  } catch (e) {
    out = { ok: false, reason: 'google_error', step: 'export' };
  }
  if (!out || !out.ok) {
    if (out && out.reason === 'token_refused') drop();
    return settle('refused', out || { ok: false, reason: 'google_error' });
  }
  if (!current()) return null;

  /* Page 1's stamp areas, on the bytes as exported, before anything is stamped (WO-3.10). A check that
     fails is null: said, never a block, since the preflight reads every code back before printing. */
  let areas;
  try {
    areas = await (typeof deps.checkStampAreas === 'function' ? deps.checkStampAreas : checkStampAreas)(libs, out.bytes);
  } catch (e) {
    areas = null;
  }
  if (!current()) return null;

  /* Keep it. The same bytes already kept this session are not uploaded again. */
  const snaps = deps.snapshots || (snapshotStore || (snapshotStore = createSnapshots({ token: () => accessToken() })));
  let kept;
  try {
    const sha = await sha256Hex(out.bytes);
    kept = keptBySha.get(sha) || null;
    if (!kept) {
      kept = await snaps.put(out.bytes, { name: snapshotName(doc, tab) });
      if (kept && kept.ok) keptBySha.set(sha, kept);
    }
  } catch (e) {
    kept = { ok: false, reason: 'google_error', step: 'upload' };
  }
  if (!kept || !kept.ok) {
    if (kept && kept.reason === 'token_refused') drop();
    return settle('refused', kept || { ok: false, reason: 'google_error', step: 'upload' });
  }
  return settle('ready', {
    ok: true, bytes: out.bytes, pages: out.pages, resources: out.resources, copyDeleted: out.copyDeleted,
    ref: kept.ref, sha256: kept.sha256, areas: areas || null,
  });
}

/* The snapshot's name in Drive: the Doc's and the tab's, which are the teacher's, never a student's.
   It travels in the upload's body, never an address. */
export function snapshotName(doc, tab) {
  const d = (doc && doc.name ? doc.name : 'Google Doc').trim();
  const t = (tab && tab.title ? tab.title : 'Untitled tab').trim();
  return d + ' — ' + t + '.pdf';
}

/* Try again's tap: the token asked for FIRST, before any await, so a sign-in window may open inside the
   tap (auth.js ensureToken()). Then the same export, forced; `onStart` is called once it has started
   (its entry says exporting), for the caller to draw it. `deps.ensure` stands in for ensureToken(). */
export function retryExport(key, doc, tab, tabs, deps = {}, onStart) {
  const asked = typeof deps.ensure === 'function' ? deps.ensure() : ensureToken(CLIENT_ID);
  return Promise.resolve(asked).then((t) => {
    const token = t && t.ok ? t.token : null;
    const run = runExport(key, doc, tab, tabs, { ...deps, token, force: true });
    if (typeof onStart === 'function') onStart();
    return run;
  });
}

/* Forgets the class's export, so the next one runs afresh: a Doc picked again may have been edited. An
   export still running is dropped when it lands. */
export function forgetExport(key) {
  if (key) exportsByKey.delete(key);
}

/* ── the screen ───────────────────────────────────────────────────────────────────────────── */

function callout(id, message, withRetry) {
  const box = $(id);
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
  if (withRetry) {
    const actions = document.createElement('div');
    actions.className = 'pf-callout-actions';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'class-action-btn';
    btn.setAttribute('data-print-export-retry', '');
    btn.textContent = 'Try again';
    actions.append(btn);
    box.append(actions);
  }
}

/* The export's part of the tab step, for a class's key. `tabChosen` false hides it. */
export function paintExport(key, tabChosen) {
  const entry = tabChosen ? exportFor(key) : null;
  const box = $(BOX_ID);
  if (box) {
    box.classList.toggle('hidden', !entry);
    /* WO-3.3's question, for the owner's run: do the export's pages share one /Resources? Read in the
       console as document.getElementById('printExport').dataset.resources. */
    const res = entry && entry.status === 'ready' ? String(entry.result.resources || '') : '';
    if (res) box.setAttribute('data-resources', res); else box.removeAttribute('data-resources');
    box.setAttribute('aria-busy', entry && entry.status === 'exporting' ? 'true' : 'false');
  }
  const status = $(STATUS_ID);
  if (status) {
    status.textContent = exportStatusWords(entry);
    status.classList.toggle('hidden', !status.textContent);
  }
  callout(NESTED_ID, entry ? nestedWords(entry.title, entry.parents) : '', false);
  callout(NOTE_ID, entry && entry.status === 'refused' ? exportFailWords(entry.result) : '', true);
  /* Page 1's stamp areas (WO-3.10), once ready. */
  paintStampAreas(entry);
}

/* What is said aloud when an export settles. Pure. */
export function exportAnnouncement(entry) {
  if (!entry) return '';
  if (entry.status === 'ready') {
    const areas = stampAreasAnnouncement(entry.result.areas === undefined ? null : entry.result.areas);
    return 'PDF ready: ' + pagesText(entry.result.pages) + '.' + (areas ? ' ' + areas : '');
  }
  if (entry.status === 'refused') return exportFailWords(entry.result) || '';
  return '';
}

/* After Try again, whose button the callout no longer has while it runs (A11Y-07): the step's line. */
export function focusExportStatus() {
  const status = $(STATUS_ID);
  if (status && typeof status.focus === 'function') status.focus({ preventScroll: true });
}

export function announceExport(entry) {
  const said = exportAnnouncement(entry);
  if (said) announce(said);
}

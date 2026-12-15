/*
  Backup and restore, on screen: the Settings dialog's backup and restore section, the confirmation
  that names what a restore replaces, the drop target, and the backup nag under the header (WO-1.7).
  Lifted from Planbook's src/backup.js (Apache 2.0, same owner): downloadBackup(), handToBrowser(),
  the restore flow (restoreFromFile() → restoreFromText() → the confirmation → confirmRestore() or
  cancelRestore()), the drop target, the "last backup" line and refreshBackupNag() are Planbook's,
  cut down to one year and this app's document. What a file is and how it is checked is in
  backup-file.js; the one write a restore makes is store.restore().

  Shaped like year-picker.js: a shell feature in its own file, driven by the data-* hooks shell.js
  routes to it, the store handed in on every call (shell.js makes the one instance, and an import back
  into shell.js would be a cycle), rendering with createElement and textContent, never innerHTML: the
  year and the counts in the confirmation come out of a file somebody else's browser may have written.

  ── WHERE IT LIVES: THE SETTINGS DIALOG ──

  The header's gear has said "Settings: backup, restore, sign out" since WO-1.3, and its dialog said
  backup and restore would be there. They are. Not a fifth screen: the four screens are a class's work
  (DESIGN.md), and backup is about the whole year, reached from any class.

  ── ONE DIALOG, TWO VIEWS (MODAL-06) ──

  Planbook stacks its restore confirmation over its backup panel. The style book forbids that since
  ("Stack a second modal over the first. Replace its contents instead."), so the confirmation REPLACES
  the Settings dialog's contents: #settingsMain is hidden, #restoreConfirm shown, the heading changes.
  Cancel, a refusal and a finished restore all put the main view back. Escape or ✕ during the
  confirmation closes the dialog, which is a cancel: nothing was written, and the next open starts on
  the main view with nothing pending.

  ── NOTHING HERE WRITES THE RECORD BUT confirmRestore() ──

  Reading a file, parsing it, reading the stored side and drawing the confirmation are all reads.
  `pending` holds the checked document until the teacher answers; only the confirmation's own button
  reaches confirmRestore(), and that is the one line in this file that changes what is stored.
*/

import { openModal } from './modal.js';
import { announce } from './live-region.js';
import { getPref, setPref } from './prefs.js';
import {
  backupFileName, backupText, parseBackup, describe, nagDue, displayDate, plural,
  MAX_FILE_BYTES, UNCHANGED,
} from './backup-file.js';
import { SCHEMA_VERSION } from './year-document.js';
import { keptWords } from './persist.js';

const MODAL_ID = 'settingsModal';
const TITLE_ID = 'settingsTitle';
const MAIN_ID = 'settingsMain';
const CONFIRM_ID = 'restoreConfirm';
const STATUS_ID = 'backupStatus';
const CONFIRM_STATUS_ID = 'restoreStatus';
const LAST_ID = 'backupLast';
const DOWNLOAD_ID = 'backupDownloadBtn';
const FILE_ID = 'backupFile';
const DROP_ID = 'backupDrop';
const NAG_ID = 'backupNag';
const NAG_LEAD_ID = 'backupNagLead';
const KEPT_ID = 'storageKept';

/* The checked document waiting for the teacher's answer, and the file it came from. */
let pending = null;

/* The browser's answer to navigator.storage.persist() (persist.js, WO-1.16), asked once after boot by
   shell.js and handed in here. */
let storageKept = 'asking';

const $ = (id) => document.getElementById(id);

/* The store's messages are written for the teacher but carry a `store:` prefix for the console
   (Planbook, year-picker.js). */
function readable(e) {
  return String(e && e.message ? e.message : e).replace(/^store:\s*/, '');
}

/* One status line per view, two tones, each opening with its glyph so it is not colour alone (FORM-04's
   ✕; ✓ for done). Spoken too: it appears in the middle of a dialog, and there is one live region. */
function showStatus(id, message, tone) {
  const el = $(id);
  if (!el) return;
  if (!message) {
    el.textContent = '';
    el.className = 'backup-status hidden';
    return;
  }
  el.textContent = (tone === 'error' ? '✕ ' : '✓ ') + message;
  el.className = 'backup-status ' + (tone === 'error' ? 'error' : 'ok');
  announce(message);
}

/* ── when each year was last written out (prefs.js, `lastBackupAt`) ────── */

function backupTimes() {
  /* A copy: the stored default is frozen, and a map read here is changed before it is written back. */
  return Object.assign({}, getPref('lastBackupAt'));
}

export function lastBackupFor(year) {
  return Number(backupTimes()[year]) || 0;
}

/* Recorded as "the file was handed to the browser", against the year that is IN the file. A page is
   never told whether the teacher kept the download, and the alternative, never clearing the nag, is a
   strip that is permanent and so invisible by October (Planbook). */
function recordBackupFor(year, at) {
  const times = backupTimes();
  times[year] = at;
  setPref('lastBackupAt', times);
}

/* ── handing a file to the browser ──────────────────────────────────────── */

/*
  An <a download> over a blob: address, Planbook's mechanism, and the one proven on an installed iPad
  as well as a laptop (it lands in Downloads, or in the Files location the teacher picks). The blob:
  address is a random id the browser makes for bytes already in the page; it is never sent anywhere,
  so no student data reaches an address (tools/tests/addresses.test.mjs lists this line). Revoked a
  minute later rather than at once: Safari has cancelled a download whose address was revoked in the
  same task as the click.
*/
function handToBrowser(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  const address = a.href;
  setTimeout(() => URL.revokeObjectURL(address), 60000);
}

/*
  The one-click backup. Pending edits are written first, but the file is built from the document in
  memory, not re-read from disk: flush() resolves even when the write failed, and the file has to carry
  what the teacher typed (Planbook). Reachable from the dialog's button and from the nag's.
*/
export async function downloadBackup(store) {
  await store.flush();
  const doc = store.getDoc();
  if (!doc) {
    showStatus(STATUS_ID, 'No school year is open, so there is nothing to back up. Restoring from a '
      + 'file still works.', 'error');
    return false;
  }
  const name = backupFileName(doc.year, new Date());
  handToBrowser(name, backupText(doc));
  recordBackupFor(doc.year, Date.now());
  refreshLastBackupLine(store);
  refreshBackupNag(store);
  showStatus(STATUS_ID, 'Downloaded “' + name + '”. Keep it somewhere only you can reach: it holds '
    + 'your students’ names, ids and Drive folder ids.', 'ok');
  return true;
}

/* ── the dialog ─────────────────────────────────────────────────────────── */

function showView(which, title) {
  const main = $(MAIN_ID);
  const confirm = $(CONFIRM_ID);
  if (main) main.classList.toggle('hidden', which !== 'main');
  if (confirm) confirm.classList.toggle('hidden', which !== 'confirm');
  const heading = $(TITLE_ID);
  if (heading) heading.textContent = title || 'Settings';
}

function refreshDownloadButton(store) {
  const button = $(DOWNLOAD_ID);
  if (!button) return;
  const doc = store.getDoc();
  button.disabled = !doc;
  button.textContent = doc ? 'Download ' + doc.year + ' backup' : 'Nothing open to back up';
}

function refreshLastBackupLine(store) {
  const el = $(LAST_ID);
  if (!el) return;
  const doc = store.getDoc();
  if (!doc) {
    el.textContent = 'No school year is open, so there is nothing to date here.';
    return;
  }
  const at = lastBackupFor(doc.year);
  el.textContent = at
    ? 'Last ' + doc.year + ' backup downloaded from this browser: ' + displayDate(at) + '.'
    : 'No ' + doc.year + ' backup has been downloaded from this browser yet.';
}

/* Whether the browser keeps the storage, next to the backup line (WO-1.16). */
function refreshKeptLine() {
  const el = $(KEPT_ID);
  if (el) el.textContent = keptWords(storageKept);
}

/* shell.js hands in persist.js's answer once it has it. Redrawn at once, in case Settings is open. */
export function setStorageKept(state) {
  storageKept = state;
  refreshKeptLine();
}

/* Opened through its own hook rather than data-modal-open (year-picker.js's reason): the dialog states
   facts, and a dialog that opens and then fills in flickers. Always opens on the main view, with
   nothing pending. */
export function openSettings(store, opener) {
  pending = null;
  showView('main');
  showStatus(STATUS_ID, '');
  showStatus(CONFIRM_STATUS_ID, '');
  refreshLastBackupLine(store);
  refreshKeptLine();
  refreshDownloadButton(store);
  const input = $(FILE_ID);
  if (input) input.value = '';
  setDropActive(false);
  openModal(MODAL_ID, opener);
}

/* ── the confirmation ───────────────────────────────────────────────────── */

function line(parent, className, text) {
  const el = document.createElement('div');
  el.className = className;
  el.textContent = text;
  parent.append(el);
  return el;
}

/* One side of the before and after. The zeros are printed, not hidden: "0 filings" beside "41" is the
   sentence this dialog exists to say (Planbook). Counts only, never a name. */
function side(parent, label, facts, note) {
  const box = document.createElement('div');
  box.className = 'restore-side';
  line(box, 'restore-side-label', label);
  if (!facts) {
    line(box, 'restore-side-empty', note);
    parent.append(box);
    return;
  }
  line(box, 'restore-side-year', facts.year);
  line(box, 'restore-side-line', plural(facts.classes, 'class', 'classes') + ' · '
    + plural(facts.students, 'student', 'students'));
  line(box, 'restore-side-line', plural(facts.folders, 'student', 'students') + ' with a Drive folder');
  line(box, 'restore-side-line', plural(facts.prints, 'print', 'prints') + ' · '
    + plural(facts.filings, 'filing', 'filings'));
  line(box, 'restore-side-line', 'Last changed ' + displayDate(facts.updatedAt));
  if (note) line(box, 'restore-side-note', note);
  parent.append(box);
}

function renderConfirm(store, parsed, stored, fileName) {
  const doc = parsed.doc;
  const year = doc.year;
  const open = store.getDoc();

  const lead = $('restoreLead');
  if (lead) {
    lead.textContent = stored
      ? 'This replaces the ' + year + ' school year on this computer with the one in “' + fileName
        + '”. What is here now is overwritten, and that cannot be undone. Nothing has changed yet.'
      : 'There is no ' + year + ' school year on this computer, so nothing is overwritten: this adds '
        + 'it from “' + fileName + '” and opens it. Nothing has changed yet.';
  }

  /* Each document described once, and both sides drawn from those two answers. */
  const outgoing = stored ? describe(stored) : null;
  const incoming = describe(doc);
  const compare = $('restoreCompare');
  if (compare) {
    compare.textContent = '';
    side(compare, 'On this computer now', outgoing,
      stored
        ? (stored.schemaVersion !== SCHEMA_VERSION
          ? 'Written by a different version of Portfolios (schema ' + stored.schemaVersion + ')' : '')
        : 'Nothing for ' + year + ' is stored here.');
    /* Said here, before the answer (WO-1.16): what the restore will leave out of the file. */
    const notes = [];
    if (parsed.applied && parsed.applied.length) {
      notes.push('Brought up to date from an older version (' + parsed.applied.join(', ') + ').');
    }
    if (parsed.dropped) {
      notes.push(plural(parsed.dropped, 'field', 'fields') + ' inside student records that Portfolios '
        + 'does not keep will be removed.');
    }
    side(compare, 'In the backup file', incoming, notes.join(' '));
  }

  const note = $('restoreNote');
  if (note) {
    const other = open && open.year !== year;
    note.textContent = other
      ? 'The year you have open, ' + open.year + ', is not touched. Portfolios switches to ' + year
        + ' when the restore is done.'
      : '';
    note.classList.toggle('hidden', !other);
  }

  /* rubricPrint §26's second guard: offer the year about to be replaced as a file, in the same view.
     Taking it does not answer the question. Only when there is something stored to replace. */
  const keep = $('restoreKeepBtn');
  if (keep) keep.classList.toggle('hidden', !stored);

  /* VOICE-07: the verb and the object, never "OK". Red only when something is overwritten; adding a
     year that is not here destroys nothing, so it is the ordinary solid button. */
  const button = $('restoreConfirmBtn');
  if (button) {
    button.textContent = (stored ? 'Replace ' : 'Add ') + year;
    button.classList.toggle('danger', !!stored);
    button.classList.toggle('primary', !stored);
  }
  showStatus(CONFIRM_STATUS_ID, '');
}

/* A file from the input or the drop target; both land here. Reading and checking it is all that
   happens. The write waits for the confirmation. */
export async function restoreFromFile(store, file) {
  if (!file) return false;
  showStatus(STATUS_ID, '');
  if (file.size > MAX_FILE_BYTES) {
    showStatus(STATUS_ID, '“' + file.name + '” is ' + Math.round(file.size / (1024 * 1024)) + ' MB, '
      + 'far larger than a Portfolios backup ever is, so Portfolios has not read it.' + UNCHANGED, 'error');
    return false;
  }
  let text;
  try {
    text = await file.text();
  } catch (e) {
    showStatus(STATUS_ID, '“' + file.name + '” could not be read from this computer ('
      + readable(e) + ').' + UNCHANGED, 'error');
    return false;
  }
  return restoreFromText(store, text, file.name);
}

/* The same path with the file already read: every step after the read is identical whether the bytes
   came from a drop, the file input or a test at the console (Planbook's seam). */
export async function restoreFromText(store, text, fileName) {
  pending = null;
  showStatus(STATUS_ID, '');
  const overlay = $(MODAL_ID);
  if (overlay && overlay.classList.contains('hidden')) openSettings(store);

  let parsed;
  try {
    parsed = parseBackup(text, fileName);
  } catch (e) {
    showStatus(STATUS_ID, readable(e), 'error');
    return false;
  }

  /* The outgoing side, read raw off disk so a record this build would refuse to open can still be
     counted before it is replaced. If it cannot be read, nothing is offered: a confirmation that
     cannot say what it replaces is not one. */
  let stored;
  try {
    stored = await store.readStored(parsed.doc.year);
  } catch (e) {
    showStatus(STATUS_ID, 'Portfolios could not read the ' + parsed.doc.year + ' school year on this '
      + 'computer to show what a restore would replace (' + readable(e) + '), so it has not offered '
      + 'one.' + UNCHANGED, 'error');
    return false;
  }

  pending = { doc: parsed.doc, fileName: fileName || 'the backup file' };
  renderConfirm(store, parsed, stored, pending.fileName);
  showView('confirm', (stored ? 'Replace ' : 'Add ') + parsed.doc.year + '?');
  /* Focus on Cancel, not on the destructive button: a stray Enter or Space on arrival answers no. */
  const cancel = $('restoreCancelBtn');
  if (cancel) cancel.focus({ preventScroll: true });
  announce((stored ? 'Replace ' : 'Add ') + parsed.doc.year + '? The two sides are listed. Nothing '
    + 'has changed yet.');
  return true;
}

/* "Download what is here first". The year the file would replace, as a file, named apart from the
   backup it is about to be replaced by (two files with one name in one Downloads folder is how the
   wrong one gets restored next). The open year comes from memory after a flush, as downloadBackup()'s
   does; any other year is the stored record exactly as it sits. Leaves the question open. */
export async function downloadReplaced(store) {
  if (!pending) return false;
  const year = pending.doc.year;
  const open = store.getDoc();
  let doc;
  try {
    if (open && open.year === year) {
      await store.flush();
      doc = store.getDoc();
    } else {
      doc = await store.readStored(year);
    }
  } catch (e) {
    showStatus(CONFIRM_STATUS_ID, 'The ' + year + ' school year on this computer could not be read ('
      + readable(e) + '), so no copy was made. Nothing has been replaced.', 'error');
    return false;
  }
  if (!doc) {
    showStatus(CONFIRM_STATUS_ID, 'There is no ' + year + ' school year on this computer to copy. '
      + 'Nothing has been replaced.', 'error');
    return false;
  }
  const name = backupFileName(year, new Date(), 'before restore');
  handToBrowser(name, backupText(doc));
  recordBackupFor(year, Date.now());
  refreshBackupNag(store);
  showStatus(CONFIRM_STATUS_ID, 'Downloaded “' + name + '”. Nothing has been replaced: the question '
    + 'is still open.', 'ok');
  return true;
}

/* Yes. Everything before this was in memory; store.restore() is the one write. Returns true when the
   open year changed, so shell.js repaints the class strip, the year button and the nag. */
export async function confirmRestore(store) {
  if (!pending) return false;
  const { doc, fileName } = pending;
  pending = null;

  let restored;
  try {
    restored = await store.restore(doc);
  } catch (e) {
    showView('main');
    showStatus(STATUS_ID, 'The restore did not happen: ' + readable(e) + ' The school years on this '
      + 'computer are as they were.', 'error');
    focusAfterView();
    return false;
  }

  showView('main');
  refreshLastBackupLine(store);
  refreshDownloadButton(store);
  const f = describe(restored);
  showStatus(STATUS_ID, 'Restored ' + f.year + ' from “' + fileName + '”: '
    + plural(f.classes, 'class', 'classes') + ', ' + plural(f.students, 'student', 'students') + ', '
    + plural(f.prints, 'print', 'prints') + ' and ' + plural(f.filings, 'filing', 'filings')
    + '. It is the year open now.', 'ok');
  focusAfterView();
  return true;
}

/* No. Nothing was written, so there is nothing to undo, which is the point of checking the whole file
   before asking rather than after. */
export function cancelRestore() {
  pending = null;
  showView('main');
  showStatus(STATUS_ID, 'Restore cancelled.' + UNCHANGED, 'ok');
  focusAfterView();
}

/* The button that was pressed is in the view that just went away, and focus left on a hidden element
   falls to <body> (A11Y-07). The file input is where a teacher who is restoring goes next. */
function focusAfterView() {
  const input = $(FILE_ID);
  if (input) input.focus({ preventScroll: true });
}

/* ── the file input and the drop target ─────────────────────────────────── */

/* The file input, the path an iPad takes (a tablet has a Files picker and no drag). Its value is
   cleared afterwards, so choosing the SAME file again fires `change` again, which is exactly what a
   teacher does after fixing a refusal (Planbook). */
export function handleChosenFile(store, input) {
  const file = input && input.files && input.files[0];
  const clear = () => { if (input) input.value = ''; };
  return restoreFromFile(store, file).then(clear, clear);
}

export function setDropActive(on) {
  const zone = $(DROP_ID);
  if (zone) zone.classList.toggle('active', !!on);
}

/* A drop on the target. More than one file is refused rather than guessed at: a restore replaces a
   year, and which of two files that should be is the teacher's to say. */
export function handleDropped(store, files) {
  setDropActive(false);
  const list = Array.from(files || []);
  if (list.length > 1) {
    showStatus(STATUS_ID, list.length + ' files were dropped. Drop one backup file at a time.'
      + UNCHANGED, 'error');
    return Promise.resolve(false);
  }
  return restoreFromFile(store, list[0]);
}

/* ── the nag ────────────────────────────────────────────────────────────── */

/*
  The gold caution strip under the header (BANNER-01: a standing condition), like the install banner
  and for its reasons. NO "Not now", the one place it differs from that banner (Planbook): the way to
  make it go is to take the backup, which is one click on the strip's own button and always works, and
  a snooze here would be a snooze on the only copy of the record.

  It asks about the OPEN year. Evaluated at launch, on a year switch or a restore, after a download,
  and when the page comes back on screen; not on every save, because a strip that appears mid-task is
  one a teacher learns to ignore (Planbook). `now` is a parameter only so a test can pin it.
*/
export function refreshBackupNag(store, now = Date.now()) {
  const el = $(NAG_ID);
  if (!el) return;
  const doc = store.getDoc();
  const at = doc ? lastBackupFor(doc.year) : 0;
  const due = !!doc && nagDue({ doc, lastAt: at, now });
  const hadFocus = !due && el.contains(document.activeElement);
  el.classList.toggle('hidden', !due);

  if (due) {
    const lead = $(NAG_LEAD_ID);
    if (lead) {
      const days = Math.floor((now - at) / (24 * 60 * 60 * 1000));
      lead.textContent = at && days >= 0
        ? 'Your last ' + doc.year + ' backup was ' + plural(days, 'day', 'days') + ' ago.'
        : 'There is no backup of ' + doc.year + ' from this browser yet.';
    }
  } else if (hadFocus) {
    /* The strip's own button was pressed and the strip is gone: give focus to the open screen's
       selected segment, as the install banner's "Not now" does (A11Y-07). */
    const next = document.querySelector('[data-screen-panel]:not(.hidden) [data-screen-nav] [aria-current]');
    if (next) next.focus({ preventScroll: true });
  }
}

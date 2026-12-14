/*
  The year picker: the header button that names the open school year, and the dialog behind it that
  lists the years on this device and starts the next one. Lifted from Planbook's src/year-picker.js
  (Apache 2.0, same owner), with one deliberate difference, said below.

  A shell feature owns its own file and shell.js only routes the data-* hooks to it (install-banner.js
  set that shape). The store is handed in on every call rather than imported, because the one store
  instance is made in shell.js and an import back into shell.js would be a cycle.

  THE DIFFERENCE FROM PLANBOOK: NO FREE-TEXT FIELD. Planbook's dialog has a text input that creates
  any year typed into it. This work order asks for less ("open the current school year, create the
  next one"), so the dialog offers one button, `Start <year>`, for year-document.js's yearToOffer():
  the current school year if it is not on the device yet, else the next one, else nothing. A teacher
  cannot mistype a year she never types, and there is no form to validate (FORM-01..09 have nothing
  to hold). If a teacher ever needs a year further back or ahead, Planbook's field is the thing to lift.

  Creating a year makes an EMPTY document and opens it; it never copies anything out of the year that
  was open (Planbook's rule, and store.js's createYear()).

  Store errors are shown in the dialog and announced, not put on the save chip (Planbook). The chip
  says whether a save landed; "there is already a 2027-2028 school year" is not a save. The one save a
  dialog causes, the new year's first, shows on the chip as it lands; the dialog closes straight after,
  so the teacher sees ✓ Saved (or ✕ Save failed) the moment the overlay is gone. That is
  save-indicator.js's open question about edits inside a modal, met and not needing the chip raised
  above the overlay.
*/

import { openModal, closeModal } from './modal.js';
import { announce } from './live-region.js';
import { currentSchoolYear, yearToOffer } from './year-document.js';

const MODAL_ID = 'yearModal';
const LABEL_ID = 'yearButtonLabel';
const LIST_ID = 'yearList';
const OFFER_TEXT_ID = 'yearOfferText';
const OFFER_BTN_ID = 'yearCreateBtn';
const ERROR_ID = 'yearError';

/* The store's messages are written for the teacher, but carry a `store:` prefix that is for the
   console. It comes off on the way to the screen (Planbook). */
function readable(e) {
  return String(e && e.message ? e.message : e).replace(/^store:\s*/, '');
}

/* FORM-04's error line (`.field-error`, opening with ✕), and spoken through the one live region,
   because it appears in a corner of a dialog a screen-reader user has no reason to move to. */
function showError(message) {
  const el = document.getElementById(ERROR_ID);
  if (!el) return;
  el.textContent = message ? '✕ ' + message : '';
  el.classList.toggle('hidden', !message);
  if (message) announce(message);
}

/* The header button's label: the open year, or `—` when no year could be opened (storage refused). */
export function refreshYearButton(store) {
  const el = document.getElementById(LABEL_ID);
  if (!el) return;
  const doc = store.getDoc();
  el.textContent = doc ? doc.year : '—';
}

/* A row per year, newest first, in the style book's row grammar (LIST-01, LIST-02). Built with
   createElement and textContent, never innerHTML: Planbook's convention for every list drawn from the
   year document, set here before there is anything a teacher typed to draw. */
function yearRow(year, open, current) {
  const row = document.createElement('div');
  row.className = 'row' + (year === open ? ' selected' : '');
  if (year === open) row.setAttribute('aria-current', 'true');

  const main = document.createElement('div');
  main.className = 'row-main';
  const name = document.createElement('div');
  name.className = 'row-name';
  name.textContent = year;
  main.append(name);
  if (year === current) {
    const sub = document.createElement('div');
    sub.className = 'row-sub';
    sub.textContent = 'The current school year';
    main.append(sub);
  }
  row.append(main);

  if (year === open) {
    const badge = document.createElement('span');
    badge.className = 'badge badge-info';
    badge.textContent = 'Open now';
    row.append(badge);
  } else {
    const actions = document.createElement('div');
    actions.className = 'row-actions';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'class-action-btn';
    btn.setAttribute('data-year-switch', year);
    btn.textContent = 'Open';
    btn.setAttribute('aria-label', 'Open ' + year);
    actions.append(btn);
    row.append(actions);
  }
  return row;
}

async function renderYearList(store) {
  const list = document.getElementById(LIST_ID);
  const text = document.getElementById(OFFER_TEXT_ID);
  const btn = document.getElementById(OFFER_BTN_ID);
  if (!list || !text || !btn) return;

  list.textContent = '';
  text.textContent = '';
  btn.classList.add('hidden');
  btn.removeAttribute('data-year-create');

  const years = await store.listYears();
  const doc = store.getDoc();
  const open = doc ? doc.year : '';
  const current = currentSchoolYear();

  years.slice().sort().reverse().forEach((year) => list.append(yearRow(year, open, current)));
  if (!years.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'No school years on this device yet.';
    list.append(empty);
  }

  const offer = yearToOffer(years);
  if (offer) {
    text.textContent = 'Start ' + offer + ' when you are ready for it. It starts empty: nothing is '
      + 'carried over from the year you have open, because classes change every year and each '
      + 'year keeps its own record of what was printed and filed.';
    btn.textContent = 'Start ' + offer;
    btn.setAttribute('data-year-create', offer);
    btn.classList.remove('hidden');
  } else {
    text.textContent = 'This school year and the next are both on this device already.';
  }
}

/* Rendered at open time rather than kept in step, so a save never reads every key out of IndexedDB to
   redraw a dialog nobody is looking at. The dialog opens even if the list could not be read: a dialog
   saying why is a better answer than a button that does nothing. */
export async function openYearPicker(store, opener) {
  showError('');
  try {
    await renderYearList(store);
  } catch (e) {
    showError(readable(e));
  }
  if (!store.getDoc() && bootFailure) showError(bootFailure);
  openModal(MODAL_ID, opener);
}

/* Each returns true when the year changed, so shell.js repaints only then. */
export async function switchYear(store, year) {
  try {
    await store.openYear(year);
  } catch (e) {
    /* Kept open, with the reason on screen: the commonest cause is the store refusing to leave a year
       whose last change would not save, and closing here would look like a switch that worked. */
    showError(readable(e));
    return false;
  }
  refreshYearButton(store);
  announce('Opened the ' + year + ' school year.');
  closeModal(MODAL_ID);
  return true;
}

export async function createOfferedYear(store, year) {
  try {
    await store.createYear(year);
  } catch (e) {
    showError(readable(e));
    return false;
  }
  refreshYearButton(store);
  announce('Started and opened the ' + year + ' school year.');
  closeModal(MODAL_ID);
  return true;
}

/* When the store could not open any year at launch (IndexedDB refused: a private window, storage
   turned off), the header shows `—`, the reason is spoken now, and it is shown in the dialog whenever
   the year button is pressed. Never only in the console. */
let bootFailure = '';
export function showBootFailure(store, e) {
  bootFailure = 'Portfolios could not open its storage on this device, so nothing can be saved. '
    + 'This happens in a private browsing window or with site storage turned off. Cause: ' + readable(e);
  refreshYearButton(store);
  announce(bootFailure);
}

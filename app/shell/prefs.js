/*
  The only code in Portfolios that is allowed to touch localStorage. Lifted from Planbook's
  src/prefs.js (Apache 2.0, same owner), with its rules and its shape: a whitelist of declared keys,
  defaults merged on read, reads that never throw.

  Two rules from CLAUDE.md meet here (CODE-06, and § Student data):

    - every key is prefixed `portfolios_`, declared once below, and
    - localStorage holds UI preferences and nothing else. Class lists, students, folder ids and the
      record of prints and filings live in the year document in IndexedDB (docs/data-model.md,
      WO-1.6). A student's name never comes near this file.

  THE ENFORCEMENT IS PREFS, and it goes one step past Planbook's. Planbook refuses a key that is not
  declared; this file also refuses a VALUE its key does not allow, on write and on read. So "no
  `portfolios_` key holds anything but a UI preference" is something the code cannot violate without
  someone first adding a key, with its check, to a list whose name says what belongs in it.
  tools/tests/prefs.test.mjs proves both refusals, and that no other file under app/ names
  localStorage.

  Adding a preference is one entry below: a default and a check.
*/

import { SCREEN_IDS } from './nav.js';

export const PREFIX = 'portfolios_';

/* A class id as data-model.md mints it (`c_…`), never a class NAME: a name is teacher-typed content
   that belongs in the year document. The check is what keeps "Block B" out of localStorage if a
   caller ever hands over the wrong field. */
const CLASS_ID = /^c_[A-Za-z0-9_-]{1,60}$/;

/* A school-year label, `2026-2027`: two consecutive years and nothing else, so no text can be kept
   where one belongs. */
function isYearLabel(v) {
  return typeof v === 'string' && /^\d{4}-\d{4}$/.test(v)
    && Number(v.slice(5)) === Number(v.slice(0, 4)) + 1;
}

/* More school years than one browser will ever hold. A bound, so the map below cannot grow without one. */
const MAX_YEARS = 50;

/* key → { default, ok(value) }. A key absent from this map cannot be written. */
export const PREFS = {
  /* The selected class tab: a class id, or '' for All classes. A fact about this browser, not about
     a student: the laptop can sit on Block A while the iPad sits on Block C and neither is wrong
     (Planbook's `openClassId`). app/shell/nav.js resolves it against the class list on every paint,
     so an id naming a class that is archived, deleted or not loaded yet costs nothing. */
  openClassId: {
    default: '',
    ok: (v) => v === '' || (typeof v === 'string' && CLASS_ID.test(v)),
  },

  /* The selected screen: one of app/shell/nav.js's four screen names, or '' for the tab's first.
     A screen NAME and never an element id (Planbook's `openView`). Unlike Planbook, which always
     opens a class on Attendance, this one is restored on reload: WO-1.3 asks for it. */
  openScreen: {
    default: '',
    ok: (v) => v === '' || SCREEN_IDS.includes(v),
  },

  /* When "Not now" was last pressed on the install banner, in ms since the epoch; 0 for never
     (WO-1.4, Planbook's `installBannerDismissedAt`). A fact about this browser, not about a student.
     app/shell/install-banner.js shows the banner again three days after it, until the app is
     installed. A whole non-negative number and nothing else, so no text can be kept under it. */
  installBannerDismissedAt: {
    default: 0,
    ok: (v) => Number.isSafeInteger(v) && v >= 0,
  },

  /* The school year last opened on this browser, as its label (`2026-2027`), or '' for none yet
     (WO-1.6, Planbook's `openYear`). A fact about this browser, not about a student: the iPad can sit
     on next year while the laptop finishes this one. The label is the key of the year's document in
     IndexedDB; the document itself never comes here. Two consecutive years and nothing else, so no
     text can be kept under it. app/shell/year-document.js's yearToOpen() reads it at launch and
     ignores it if that year is no longer on the device. */
  openYear: {
    default: '',
    ok: (v) => v === '' || isYearLabel(v),
  },

  /* When a backup of each school year was last downloaded from this browser, in ms since the epoch,
     keyed by the year's label: `{ "2026-2027": 1765720800000 }` (WO-1.7, Planbook's `lastBackupAt`).
     A fact about this browser, not about a student: it says a file was handed to this browser's
     downloads, never what was in it. Per year and not one number, for the reason Planbook changed its
     own on 2026-08-04: one timestamp let a teacher holding two years download the one on screen and
     silence the nag for the other, which had never been written out at all. app/shell/backup.js
     reads it for the nag and the "last backup" line. Year labels and whole non-negative numbers and
     nothing else, so no name or id can be kept under it. The default is frozen: a caller that wants
     to change the map copies it first. */
  lastBackupAt: {
    default: Object.freeze({}),
    ok: (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
      && Object.getPrototypeOf(v) === Object.prototype
      && Object.keys(v).length <= MAX_YEARS
      && Object.entries(v).every(([year, at]) => isYearLabel(year) && Number.isSafeInteger(at) && at >= 0),
  },
};

/* Reads never throw: Safari in private mode can make localStorage itself throw on access, and a
   missing preference must degrade to the default rather than take the app down. A stored value the
   key does not allow (an older build, a hand edit) reads as the default too. */
export function getPref(key) {
  const spec = PREFS[key];
  if (!spec) return undefined;
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return spec.default;
    const value = JSON.parse(raw);
    return spec.ok(value) ? value : spec.default;
  } catch (e) {
    return spec.default;
  }
}

export function setPref(key, value) {
  const spec = PREFS[key];
  if (!spec) {
    /* Loud on purpose. The likely cause is someone reaching for localStorage to stash something
       that belongs in the year document. */
    console.error('prefs: refusing to write "' + key + '" — not a declared UI preference.');
    return false;
  }
  if (!spec.ok(value)) {
    console.error('prefs: refusing a value for "' + key + '" that it does not allow.');
    return false;
  }
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}

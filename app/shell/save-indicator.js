/*
  The save indicator chip: the one place the app tells the teacher whether her work is safe.
  Lifted from Planbook's src/save-indicator.js, with the style book's five states (CHIP-03):

    saving   ⏳  orange wash   a write is in flight
    saved    ✓   green wash    the write landed; the chip fades itself out after 2s
    error    ✕   red wash      the write failed and the teacher has to know
    syncing  ↻   indigo wash   reserved; nothing in the standalone syncs yet
    retry    ↻   orange wash   a failed write is being retried

  No sixth `queued`: the year document is written to IndexedDB on this device, so a write that has
  not landed has failed rather than queued (CHIP-03, VOICE-04).

  `conflict` (WO-1.16) is NOT a sixth state: it is `error`, the same red chip and class, with words
  that say why. The store sends it when the backstop refuses a write because another window changed
  the year, or when this window lost the editing lock with a change unsaved; the teacher's next move
  differs from a full disk (the other window has the year), so the chip says so (VOICE-03).

  DRIVEN BY THE STORE SINCE WO-1.6. app/shell/store.js's save loop calls showSaveState() through
  the `onSaveState` that shell.js hands it: `saving` as a write starts, `saved` when IndexedDB's
  transaction completes, `retry` on a first failure, and `error` when the retry fails too (the
  console then says why, and `rev` is put back). shell.js also shows `error` when no year could be
  opened at launch, because then nothing can be saved at all. WO-1.3's console stub
  (`portfoliosStub.saveCycle()` and demoSaveCycle()) is deleted, as Planbook's WO-1.10 deleted its
  own: a demo with no caller is dead code the next reader has to prove is dead.

  `error` and `retry` also go through announce() (CHIP-04): the chip is the only signal that a save
  failed, and a screen-reader user has no reason to be looking at it. `saving` and `saved` are
  silent on purpose: announcing every autosave would make the app unusable with a screen reader on.

  WHERE THE CHIP SITS, AND THE ONE THING PLANBOOK LEARNED THAT THIS DOES NOT YET DO. The chip is in
  the header's actions, as the mockup draws it. Planbook pins its chip to the viewport above the modal
  layer (z-index 1050), because on its WO-1.7 iPad sitting a teacher edited a guardian inside a modal
  and nothing told her the save landed. 1050 is not on the style book's z-index ladder (LAYOUT-06),
  so it is not lifted here. WO-1.6 met the question: the only save a dialog causes is a new school
  year's first, and the year dialog closes the moment that save settles (app/shell/year-picker.js),
  so the chip is in view while it still says ✓ Saved or ✕ Save failed. The first work order that
  saves from inside a dialog that stays open meets it again.
*/

import { announce } from './live-region.js';

const INDICATOR_ID = 'saveIndicator';

/* Text and voice for each state, in one table so adding a state is one entry and not a hunt
   through an if-chain. `voice: null` means visual only. */
const STATES = {
  saving:  { text: '⏳ Saving…',      voice: null },
  saved:   { text: '✓ Saved',          voice: null },
  error:   { text: '✕ Save failed',    voice: 'Save failed. Your last change may not be stored.' },
  syncing: { text: '↻ Syncing…',      voice: null },
  retry:   { text: '↻ Retrying…',     voice: 'Retrying the last save.' },
  conflict: { cls: 'error', text: '✕ Save failed: another window',
    voice: 'Save failed. Another Portfolios window changed this year, so your last change here was not '
      + 'stored. This window is read-only now.' },
};

let fadeTimer = null;

export function showSaveState(state) {
  const el = document.getElementById(INDICATOR_ID);
  const spec = STATES[state];
  if (!el || !spec) return;

  clearTimeout(fadeTimer);
  el.className = 'save-indicator ' + (spec.cls || state);
  el.textContent = spec.text;
  if (spec.voice) announce(spec.voice);

  /* `saved` is the only self-clearing state: a permanent green chip stops being read, and the
     others are all conditions the teacher should keep seeing. The className guard means a state
     that arrives during the 2s window is not wiped by a fade queued for the state before it. */
  if (state === 'saved') {
    fadeTimer = setTimeout(() => {
      if (el.className === 'save-indicator saved') {
        el.className = 'save-indicator';
        el.textContent = '';
      }
    }, 2000);
  }
}

/*
  One editing window, on screen (WO-1.16): the read-only strip under the header, and every control
  that would write, disabled while this window is read-only. The store decides who edits
  (app/shell/store.js, "ONE WINDOW EDITS"); this file only shows it. shell.js hands the store's
  onEditState to showEditStrip() and calls applyReadOnly() after every paint and every dialog it
  fills, because those draw new buttons.

  ── THE STRIP ──

  The style book's mode strip (`.presentation-strip`, BANNER-01), because read-only is a mode this
  window is in. Four moments, each with its own words (VOICE-03: what happened, then what to do), and
  one button, solid (BANNER-02), which is always the way out of the mode:

    read-only      "Edit here instead": asks the editing window to save and let go.
    asking         the same button, disabled in place (BTN-03) while the other window answers.
    no answer      "Edit here anyway": takes over without an answer. Said plainly what that costs.
    refused        the other window has a change it could not save; "Edit here anyway" again.

  ── WHAT IS DISABLED ──

  WRITE_CONTROLS, the work order's list: import, the +, add a student, edit id, delete a class, start
  a year, restore, (WO-2.4) set up folders, (WO-2.5) one student's Set folder… and (WO-2.6) a
  student's Change folder… and Remove folder…, (WO-3.8) the Print screen's Rename of an assignment,
  (WO-3.12) its I printed it and that step's Try again, (WO-5.4) the review's File N confirmed sections, and
  (WO-5.6) a refused row's Pick this folder… and File again, and a paused filing's Sign in and go on, Try again
  and Stop filing, (WO-5.8) a filed row's File again as (2), and (WO-5.7) Record N changes under a check against Drive;
  and the button inside each of their dialogs that makes the write. Disabled, not
  hidden (BTN-03: a control that vanishes is one the teacher hunts for). Only what this file disabled
  is enabled again, by its `data-read-only` mark, so a button a screen disabled for its own reason (an
  import with a refusal in it) stays disabled. Opening a year is NOT on the list: a read-only window
  may look at another year, and writes nothing to do so.

  A dialog that writes and is open when this window becomes read-only is closed (closeWritingDialogs):
  its button could only be refused, and a dialog with a dead button and no word why is worse than the
  strip that says why.
*/

import { announce } from './live-region.js';

export const WRITE_CONTROLS = [
  '[data-roster-import]', '[data-roster-import-class]', '[data-class-new]', '[data-roster-add]',
  '[data-roster-edit-id]', '[data-class-delete]', '#yearCreateBtn', '[data-year-create]',
  '[data-backup-file]', '[data-backup-confirm]', '[data-roster-commit]', '[data-roster-id-save]',
  '[data-class-new-save]', '[data-roster-add-save]', '[data-class-delete-confirm]',
  '[data-folders-setup]', '[data-folder-setup-save]', '[data-folder-one]', '[data-folder-one-save]',
  '[data-folder-change]', '[data-folder-one-remove]', '[data-folder-one-confirm]',
  '[data-print-assignment-rename]', '[data-print-done]', '[data-print-record-retry]',
  '[data-file-send]', '[data-file-again]', '[data-file-pick-folder]', '[data-file-resume]', '[data-file-stop]',
  '[data-file-twice]',
  '[data-drive-record]',
].join(', ');

/* The dialogs whose only purpose is a write. Settings is not one (its backup download is a read), and
   its restore confirmation is cancelled by shell.js instead. */
export const WRITING_DIALOGS = ['rosterImportModal', 'rosterIdModal', 'classNewModal', 'rosterAddModal',
  'classDeleteModal', 'folderSetupModal', 'folderOneModal'];

const STRIP_ID = 'editStrip';
const HEADING_ID = 'editStripHeading';
const BODY_ID = 'editStripBody';
const BUTTON_ID = 'editStripBtn';

/* The words for each moment. Pure, so the tests can read them. */
export function editStripWords(state) {
  if (!state || state.editing) return null;
  if (state.refused) {
    return {
      heading: 'The other window has a change it could not save, so it is still editing.',
      body: 'Its storage may be full. Free up space so that window can save, then try again here. Or '
        + 'edit here anyway, and that change will not be saved.',
      button: 'Edit here anyway', disabled: false,
    };
  }
  if (state.noAnswer) {
    return {
      heading: 'The other window has not answered.',
      body: 'It may be asleep in the background (an iPad pauses a window it is not showing), or it '
        + 'closed without letting go. Edit here anyway, and any change that window has not saved yet '
        + 'will not be saved.',
      button: 'Edit here anyway', disabled: false,
    };
  }
  if (state.asking) {
    return {
      heading: 'Portfolios is open in another window, so this one is read-only.',
      body: 'Asking the other window to save and let go…',
      button: 'Edit here instead', disabled: true,
    };
  }
  return {
    heading: 'Portfolios is open in another window, so this one is read-only.',
    body: 'You can look, but nothing can be changed here. Edit here instead, and the other window saves '
      + 'what it has and becomes read-only.',
    button: 'Edit here instead', disabled: false,
  };
}

let wasEditing = null;

export function showEditStrip(state) {
  const strip = document.getElementById(STRIP_ID);
  if (!strip) return;
  const words = editStripWords(state);
  strip.classList.toggle('hidden', !words);
  if (words) {
    const heading = document.getElementById(HEADING_ID);
    const body = document.getElementById(BODY_ID);
    const button = document.getElementById(BUTTON_ID);
    if (heading) heading.textContent = words.heading;
    if (body) body.textContent = words.body;
    if (button) { button.textContent = words.button; button.disabled = words.disabled; }
  }
  /* Spoken when it changes, not on every notice: one live region (A11Y-05). */
  const editing = !!(state && state.editing);
  if (wasEditing !== null && editing !== wasEditing) {
    announce(editing
      ? 'You can make changes in this window now. Any other Portfolios window is read-only.'
      : 'Portfolios is open in another window, so this one is read-only.');
  } else if (words && (state.noAnswer || state.refused)) {
    announce(words.heading);
  }
  wasEditing = editing;
}

/* Disable every writing control while read-only; on leaving read-only, enable only those this disabled. */
export function applyReadOnly(readOnly, root = document) {
  root.querySelectorAll(WRITE_CONTROLS).forEach((el) => {
    if (readOnly) {
      if (!el.disabled) {
        el.disabled = true;
        el.setAttribute('data-read-only', '');
      }
    } else if (el.hasAttribute('data-read-only')) {
      el.removeAttribute('data-read-only');
      el.disabled = false;
    }
  });
}

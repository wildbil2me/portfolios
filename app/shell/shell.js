/*
  Boot, and the wiring for the frame: the class tabs, the `.screen-nav` switcher, the modals, and the
  year document store with its save chip and year picker (WO-1.6), backup and restore (WO-1.7), and the
  roster: the Roster screen, the CSV import and what an empty year says (WO-1.9), an id typed by hand
  (WO-1.10), the Planbook backup import (WO-1.12), and a class made by hand and filled by import or by
  hand (WO-1.13). The only module index.html loads; everything else it imports, so the load order is
  stated in one place. Lifted in shape from Planbook's src/shell.js (Apache 2.0, same owner).

  A CONVENTION THIS FILE SETS, as Planbook's did, because every later work order copies what it finds
  here. Handlers are attached by delegation, from declarative `data-*` hooks in the markup, never
  `onclick="..."` attributes: an inline attribute is evaluated in global scope and cannot see a
  module's exports, so it would throw at click time rather than at load time. The hooks, all handled
  by the one listener at the bottom:

    data-class-tab="<classId>"   selects that class tab; '' is All classes. Drawn by paintClassTabs()
    data-screen="<screen>"       selects that screen of the open tab. Drawn into every
                                 `[data-screen-nav]` by paintScreenNavs()
    data-modal-open="<id>"       opens that overlay, remembering the button as the opener
    data-modal-close             closes the overlay it sits inside
    data-install-dismiss         "Not now" on the install banner (app/shell/install-banner.js)
    data-year-picker             draws the year list, then opens the year dialog (year-picker.js).
                                 Not `data-modal-open`, because the list has to be read from
                                 IndexedDB before the dialog opens, or it would open empty
    data-year-switch="<year>"    opens that school year's document
    data-year-create="<year>"    starts that school year, empty, and opens it
    data-settings-open           fills in, then opens, the Settings dialog: backup and restore
                                 (app/shell/backup.js, WO-1.7). Not `data-modal-open`, for the
                                 year picker's reason: the dialog states facts, and it would open
                                 and then change
    data-backup-download         downloads the open year's backup (the dialog's button and the nag's)
    data-backup-keep             in the restore confirmation: downloads the year about to be replaced
    data-backup-cancel           in the restore confirmation: no
    data-backup-confirm          in the restore confirmation: yes, the one write a restore makes
    data-google-sign-in          Settings' Sign in with Google (app/shell/auth.js, WO-2.1): the one
                                 control that asks Google for a token by itself
    data-google-sign-out         Settings' Sign out of Google (auth.js signOut(), WO-2.2): forgets
                                 the token, revokes it at Google, and writes no record
    data-folders-setup           the Roster screen's Set up folders… (roster.js setUpFolders(),
                                 WO-2.3): Google's Picker on folders, then the folders matched to
                                 students for the teacher to confirm (WO-2.4). The pick writes nothing.
                                 Also on the no-folder callouts (WO-2.7): their Set up folders…
    data-folder-tick="<id>"      in that dialog: a proposal's toggle, ticked or not (roster.js,
                                 WO-2.4). Not a write. The student id is in the page, never the URL
    data-folder-setup-save       in that dialog: Save, the one write it makes (roster-folders.js)
    data-folder-one="<id>"       a name's Set folder… in a no-folder callout (WO-2.5): opens that
                                 student's own folder dialog (roster.js openFolderOne()). The
                                 student id is in the page, never the URL
    data-folder-one-pick         in that dialog: Pick one folder…, Google's Picker for one folder
                                 (roster.js pickOneFolder()), called straight from the listener.
                                 Not a write: it fills the field
    data-folder-one-save         in that dialog: Save folder, the one write it makes (folder-one.js);
                                 for a change, Review change, which writes nothing and shows the
                                 confirmation (WO-2.6)
    data-folder-change="<id>"    a Roster row's Change folder… (WO-2.6), on a student with a folder:
                                 the same dialog in its change mode (roster.js openFolderChange())
    data-folder-one-remove       in that dialog: Remove folder…, the confirmation old → none. Not a write
    data-folder-one-back         in the confirmation: back to the field as it was. Not a write
    data-folder-one-confirm      in the confirmation: Change folder or Remove folder, the one write
                                 (folder-one.js saveFolderChange() or removeFolderOne())
    data-print-doc               the Print screen's Choose the prompt… / Change… (print.js
                                 choosePrompt(), WO-3.6): Google's Picker on Google Docs only, called
                                 straight from the listener. Not a write: the choice is held in the
                                 page, so it is not on WRITE_CONTROLS
    data-print-tab="<tabId>"     a Print screen tab row's Choose (print.js choosePromptTab(), WO-3.7):
                                 the Doc's tab this class gets. A refused (not Letter) tab has no
                                 button. Not a write, so it is not on WRITE_CONTROLS
    data-print-export-retry      the Print screen's Try again, in the export's failure callout
                                 (print.js retryPromptExport(), WO-3.9): asks for a sign-in if one
                                 is needed, straight from the listener, then exports the chosen tab
                                 again. It writes to Drive (the snapshot), never to the year
                                 document, so it is not on WRITE_CONTROLS
    data-print-assignment-rename the Print screen's Rename (print.js renamePromptAssignment(),
                                 WO-3.8), shown once the title of an assignment the year already
                                 has is changed: the step's one write, so it IS on WRITE_CONTROLS
    data-print-student="<id>"    a Print screen student's Print / ✓ Print (print.js
                                 togglePrintStudent(), WO-3.11): ticks or unticks them. Held in the
                                 page, never saved, so it is not on WRITE_CONTROLS
    data-print-extra="<id>"      a Print screen student's +1 / ✓ +1 (print.js togglePrintExtra(),
                                 WO-3.11): a second copy of their sheet, next to the first. Not a write
    data-print-gaps-anyway       the students step's question, Print anyway (print.js
                                 answerPrintQuestion(), WO-3.11): the ticked students with no folder
                                 stay ticked. Not a write. Its third answer, Set up their folder(s)…,
                                 is data-folder-one or data-folders-setup above, the Roster's dialogs
    data-print-gaps-leave        the same question's Leave them out: unticks them. Not a write
    data-print-make              the Print step's Make the PDF (print.js makeClassPdf(), WO-3.12): the
                                 class PDF, read back by the preflight. Writes nothing, anywhere, so it
                                 is not on WRITE_CONTROLS
    data-print-open              the Print step's Open to print (print.js openClassPdf(), WO-3.12): the
                                 PDF in a new tab from its blob: address, opened straight from this
                                 listener so the browser does not take it for a pop-up. Not a write
    data-print-done              the Print step's I printed it (print.js confirmClassPrinted(),
                                 WO-3.12), straight from the listener (it may ask for a sign-in):
                                 keeps the snapshot in Drive, then records the print. A year-document
                                 write, so it IS on WRITE_CONTROLS
    data-print-record-retry      Try again, in I printed it's failure callout: the same call. On
                                 WRITE_CONTROLS too
    data-review-confirm="<page>" a review section's Confirm / ✓ Confirm (file.js toggleConfirm(),
                                 WO-4.7), keyed by the section's first page: ticks a ready section or
                                 not. Held in the page, never saved, so it is not on WRITE_CONTROLS
    data-review-split-open="<page>"  a review section's Split… (file.js toggleSplit(), WO-4.8): its
                                 pages become New section from here buttons, or stop being
    data-review-split="<page>"  New section from here on a page (file.js splitHere()): the section
                                 cut before that page, the rest held until assigned
    data-review-assign-open="<page>"  Assign… and Someone else… on a held section (toggleAssign()):
                                 the search under it, opened or closed
    data-review-pick="<page>"   a student's button under a held section, with data-review-choice="<n>",
                                 its place in the list drawn (pickStudent()): the section is theirs
    data-review-assignment="<page>"  an assignment's pill under a held section with no code in a
                                 mixed scan, with data-review-assignment-choice="<n>", its place in
                                 the list drawn (chooseAssignment(), WO-4.15): the section is for it
    data-review-exclude="<page>"  Exclude (excludeSection()): held, never filed
    data-review-not-cover="<page>"  Not a cover, on a cover seen but not read (notACover()): its
                                 pages join the section before
    data-review-keep-both="<page>"  Both are theirs, on a section held as a duplicate
                                 (keepBothSections(), WO-4.14): every copy is the student's
    data-review-hold-both="<page>"  Hold again, on a kept copy (holdBothSections()): held as a
                                 duplicate again. None of the nine writes anything: the changes are
                                 held in the page as Confirm is, not on WRITE_CONTROLS
    data-review-confirm-all      the review's Confirm all ready (file.js confirmAllReady(), WO-4.7):
                                 every ready section ticked but the ⚠ Long ones, which take their own
                                 Confirm (WO-4.16). Not a write
    data-file-send               the review's File N confirmed sections (file.js fileConfirmed(),
                                 WO-5.2), straight from the listener (it may ask for a sign-in):
                                 uploads each confirmed section to its student's folder and
                                 records the run and each filing (WO-5.4), where filing works
                                 (file-send.js filingAllowed()). A write, so on WRITE_CONTROLS, as are WO-5.6's four:
    data-file-again="<page>"     File again, on a refused section: that one alone, in a run of its own
                                 (fileAgain()); "all" under the result, for every refused one
                                 but the ⚠ Long ones, which take their own (WO-5.12)
    data-file-pick-folder="<page>"  Pick this folder… beside it: the Picker for one folder
                                 (pickRefusedFolder()), then that section filed into it (folderPicked())
    data-file-resume             on a paused filing: Sign in and go on, or Try again (resumeFiling())
    data-file-stop               on a paused filing: Stop filing (stopFiling()). The first three
                                 straight from the listener: each may ask for a sign-in
    data-file-twice-open="<page>"  File again… on a filed section, and Cancel under it (toggleTwice(), WO-5.8):
                                 the panel saying what a second file will be called. Not a write
    data-file-twice="<page>"     File again as (2) in that panel: that section alone, a second time (fileTwice()),
                                 straight from the listener. A write, on WRITE_CONTROLS
    data-drive-check             Check against Drive (file.js checkDrive(), WO-5.7), at the foot of the
                                 File screen and in the callout of a run cut short: lists the filed PDFs
                                 and shows what disagrees. Straight from the listener. Not a write
    data-drive-record            its Record N changes (recordDriveCheck()): the one write, on WRITE_CONTROLS
    data-drive-close             its Leave the record as it is, or Close this check (closeDriveCheck())
    data-report-open="<run id>"  a past filing's Open the report / Close the report (file.js toggleRunReport(),
                                 WO-5.9). The run's id is in the page, never the URL. Not a write, as
                                 neither of the next two is, so a read-only window may use them
    data-report-download="<run id>"  Download this report: a text file (downloadRunReport())
    data-report-all              Show all N filings (showAllRunReports())
    data-roster-import           opens the class list import (app/shell/roster.js, WO-1.9), NOT
                                 fixed: the file says which classes it is for. All classes' import
                                 (#allImportBtn, on its Assignments screen) and every screen's "no
                                 class list yet" state. The one way in for a file of several classes
    data-roster-again            in the import's check view: back to choosing a file, nothing kept
    data-roster-commit           in the import's check view: the import, the one write it makes (the
                                 CSV's or, in the Planbook view, the backup's, WO-1.12)
    data-roster-pb-class="<id>"  in the import's Planbook view: a class's Import toggle, in or out of
                                 the import (roster.js, WO-1.12). The class id is in the page, never
                                 the URL
    data-roster-edit-id="<id>"   a Roster row's "Edit id": opens the id dialog for the student with
                                 that id (roster.js, WO-1.10). The id is in the page, never the URL
    data-roster-id-save          in the id dialog: Save, the one write it makes
    data-class-new               the + at the end of the class tabs: opens the new-class dialog
                                 (app/shell/class-fill.js, WO-1.13). Drawn by paintClassTabs()
    data-class-new-save          in the new-class dialog: Make the class, the one write it makes
    data-roster-import-class     opens the class list import FIXED to the class open on the tabs
                                 (roster.js, WO-1.13): the Roster screen's own import
                                 (#rosterImportBtn) and every screen's "no students in this class
                                 yet" state. Into a class with students it is WO-1.11's re-import of
                                 that class. Which class, for both hooks, is import-route.js's
                                 importClassFor(), the one rule the tests ask too
    data-roster-add              opens the add-student dialog for the class open on the tabs
                                 (class-fill.js, WO-1.13)
    data-roster-add-save         in the add-student dialog: Add student, the one write it makes
    data-class-delete            on an empty class's Roster screen: opens the delete confirmation
    data-class-delete-confirm    in the delete confirmation: the one write it makes
    data-edit-here               the read-only strip's button (WO-1.16): Edit here instead, or, once
                                 the other window has not answered, Edit here anyway

  More hooks are not clicks, and have their own delegated listeners further down, for the same
  reason: `data-backup-file` and `data-roster-file` (a file input's `change`), `data-roster-map` (a
  column's menu, `change`), `data-roster-class-name` (the class name, `input`, and Enter to import),
  `data-roster-id-input` (the id dialog's field, `input`, and Enter to save), `data-folder-hand` (a
  student's menu of left-over folders in the folder dialog, `change`, WO-2.4), `data-folder-one-input`
  (WO-2.5: Set folder's field, `input`, and Enter to save),
  `data-class-new-name` and `data-roster-add-input` (WO-1.13: the new class's name and the add-student
  dialog's fields, `input`, and Enter to save), `data-print-assignment-title` (WO-3.8: the Print
  screen's assignment title, `input`, which writes nothing; `focusout`, which says an empty title; and
  Enter, which is Rename when Rename is shown), `data-backup-drop` (the drop target's drag events), WO-4.8's
  `data-review-search` (the review's student search, `input`, which writes nothing), and
  WO-4.7's `data-scan-file` (the File screen's scanned PDF, a file input's `change`) and `data-scan-drop`
  (its drop target's drag events). Reading a scan writes nothing, so neither is refused while read-only.

  EVERY SCREEN DRAWS ITS OWN COPY OF THE SWITCHER, in its own panel header (Planbook's
  src/screen-nav.js; the mockup's `<nav class="screen-nav" data-screen-nav>`). All copies are
  repainted together from one answer, so two of them cannot disagree about which screen is up.

  ARIA: `aria-current`, NOT `role="tab"`, on both rows (Planbook's src/screen-nav.js gives the reason
  at length): each screen carries its own copy of the switcher inside the panel a tab would claim to
  control, so a tablist would contain itself. A group of buttons that says which one you are on is
  the truthful markup.

  WHERE THE CLASS LIST COMES FROM. The open year document's `classes` (WO-1.6), handed to
  setClasses() after the store opens a year at launch, after every year switch or restore, and after a
  CSV import adds classes (WO-1.9). With none, the strip shows All classes and "No classes yet.", and
  every screen says there is no class list and offers the import (roster.js, paintNoRoster()).
  setClasses() is also how tools/ checks the tab behaviour without shipping a class (TESTING.md
  § WO-1.3): there is no default roster in this file or anywhere in app/ (DESIGN.md § The
  standalone's roster).

  THE STORE IS MADE HERE, ONCE, AND EXPORTED. createStore() (app/shell/store.js) is handed IndexedDB,
  the save chip and the `openYear` preference. `store` is exported, and nothing is put on `window`:
  a person testing at the console reaches the same instance with
  `const { store } = await import('/shell/shell.js')` (a module is loaded once per page, so that is
  this instance, not a second one). TESTING.md § WO-1.6 uses exactly that to make a change and to
  force a real save failure. No fault-injection hook ships.

  ONE EDITING WINDOW (WO-1.16). The store is also handed the browser's Web Locks and a BroadcastChannel,
  and says through onEditState whether this window edits. While it does not, the read-only strip shows
  (edit-strip.js), every writing control is disabled (applyReadOnly(), after every paint and every
  dialog drawn), any dialog that writes is closed, and the click and drop routes below refuse a writing
  hook as a second guard. onReload repaints everything when the store replaces the open document from
  storage: a reader showing the editor's latest save, or this window taking over.
*/

import { getPref, setPref } from './prefs.js';
import {
  ALL_CLASSES, visibleClasses, screensFor, screenLabel, resolve, chooseClass, chooseScreen,
} from './nav.js';
import { openModal, closeModal } from './modal.js';
import { announce } from './live-region.js';
import { showSaveState } from './save-indicator.js';
import { refreshInstallBanner, dismissInstallBanner } from './install-banner.js';
import {
  createStore, indexedDbBackend, flushWhenHidden, askBeforeClosing, CHANNEL_NAME,
} from './store.js';
import { showEditStrip, applyReadOnly, WRITE_CONTROLS, WRITING_DIALOGS } from './edit-strip.js';
import { askToKeep } from './persist.js';
import {
  refreshYearButton, openYearPicker, switchYear, createOfferedYear, showBootFailure,
} from './year-picker.js';
import {
  openSettings, downloadBackup, downloadReplaced, confirmRestore, cancelRestore, handleChosenFile,
  handleDropped, setDropActive, refreshBackupNag, setStorageKept,
} from './backup.js';
import {
  paintRoster, openImport, handleImportFile, changeMapping, changeClassName,
  chooseAnotherFile, commitImport, forgetImport, openIdEdit, changeIdInput, commitIdEdit,
  togglePlanbookClass, setUpFolders, toggleFolderTick, chooseFolderByHand, commitFolderSetup,
  paintFolderGaps, openFolderOne, changeFolderOneInput, pickOneFolder, commitFolderOne,
  openFolderChange, openPickedFolder, reviewFolderRemove, backToFolderField, confirmFolderOne,
} from './roster.js';
import { saveFolderChange } from './folder-one.js';
import { IMPORT_BUTTONS, importClassFor } from './import-route.js';
import {
  paintPrint, choosePrompt, choosePromptTab, typePromptAssignmentTitle, leavePromptAssignmentTitle,
  renamePromptAssignment, retryPromptExport, togglePrintStudent, togglePrintExtra, answerPrintQuestion,
  makeClassPdf, openClassPdf, confirmClassPrinted,
} from './print.js';
import {
  paintFile, chooseScanFile, dropScanFiles, setScanDropActive, toggleConfirm, confirmAllReady,
  toggleSplit, splitHere, toggleAssign, typeReviewSearch, pickStudent, excludeSection, notACover,
  keepBothSections, holdBothSections, chooseAssignment, fileConfirmed,
  fileAgain, toggleTwice, fileTwice, pickRefusedFolder, resumeFiling, stopFiling, checkDrive, recordDriveCheck, closeDriveCheck,
  toggleRunReport, downloadRunReport, showAllRunReports,
} from './file.js';
import { signIn, signOut, refreshAuthChrome } from './auth.js';
import { CLIENT_ID } from './google-config.js';
import {
  paintClassFill, openNewClass, changeNewClassName, commitNewClass, openAddStudent, changeAddInput,
  commitAddStudent, openDeleteClass, commitDeleteClass, forgetClassFill,
} from './class-fill.js';

/* Whether this window is read-only (WO-1.16): another window is editing. Set by the store, through
   editStateChanged() below. */
let readOnly = false;

/* The one year document store (see the header). Web Locks and BroadcastChannel are platform APIs, not
   libraries, and send no address; a browser without one gets null, and the store's backstop guards. */
export const store = createStore({
  backend: indexedDbBackend(),
  onSaveState: showSaveState,
  rememberYear: (year) => setPref('openYear', year),
  rememberedYear: () => getPref('openYear'),
  locks: navigator.locks || null,
  channel: typeof BroadcastChannel === 'function' ? new BroadcastChannel(CHANNEL_NAME) : null,
  onEditState: (state) => editStateChanged(state),
  onReload: () => afterYearChange(),
});

/* The class list, as the store hands it over: id, name and archived, and nothing else is kept. */
let classes = [];
/* Whether the store has opened a year yet. Until it has, nobody knows if there is a roster, and the
   "no class list yet" state is not shown (roster.js, paintNoRoster()). */
let yearOpened = false;

function stored() {
  return { openClassId: getPref('openClassId'), openScreen: getPref('openScreen') };
}

/* What is on screen right now, derived every time from the preferences and the class list rather
   than kept in a second variable that could drift from them. */
function current() {
  return resolve(stored(), classes);
}

/* Written only on a teacher's own choice, and always both together, so what a reload restores is
   exactly what was on screen. Never written by a paint: see app/shell/nav.js on why. */
function remember(sel) {
  setPref('openClassId', sel.classId);
  setPref('openScreen', sel.screen);
}

function classTab(id, label, active) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cls-tab' + (id === ALL_CLASSES ? ' cls-tab-home' : '') + (active ? ' active' : '');
  btn.setAttribute('data-class-tab', id);
  /* textContent and a title, never innerHTML: a class name is teacher-typed, and a long one is cut
     with an ellipsis by the stylesheet, so the title carries the whole of it (LIST-04). */
  btn.textContent = label;
  btn.title = label;
  if (active) btn.setAttribute('aria-current', 'true');
  return btn;
}

/*
  The way to a new class, at the end of the tabs (WO-1.13), lifted from Planbook's src/classes.js
  addClassTab(): a "+" once there are classes, and the words "Add a class" when there are none, because a
  lone + on a fresh install is a puzzle. Dashed and transparent so it reads as a slot rather than a class
  named "+" (DARK-02, `.cls-tab-add`). It carries no data-class-tab and no aria-current: it is not a class.
*/
function addClassTab(label) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cls-tab cls-tab-add';
  btn.setAttribute('data-class-new', '');
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.title = 'Add a class';
  /* BTN-07: an icon-only button gets both a label and a title. */
  if (label === '+') btn.setAttribute('aria-label', 'Add a class');
  btn.textContent = label;
  return btn;
}

function paintClassTabs(sel) {
  const strip = document.getElementById('classTabs');
  if (!strip) return;
  /* The strip is redrawn, so the focused tab would be destroyed under a keyboard user's finger.
     Remember which one it was and give focus back to its replacement. */
  const focused = document.activeElement && strip.contains(document.activeElement)
    ? document.activeElement.getAttribute('data-class-tab') : null;
  const plusFocused = !!(document.activeElement && strip.contains(document.activeElement)
    && document.activeElement.hasAttribute('data-class-new'));

  strip.textContent = '';
  strip.append(classTab(ALL_CLASSES, 'All classes', sel.classId === ALL_CLASSES));
  const list = visibleClasses(classes);
  if (!list.length) {
    /* Planbook's `.hdr-empty`: a strip with one tab and nothing beside it reads as a bug, and
       "No classes yet." is the truth. Not a control, and styled so it cannot be read as one. */
    const empty = document.createElement('span');
    empty.className = 'hdr-empty';
    empty.textContent = 'No classes yet.';
    strip.append(empty);
  }
  list.forEach((c) => strip.append(classTab(c.id, c.name, sel.classId === c.id)));
  /* The + (WO-1.13), last, once a year is open: there is nowhere to put a class before then. */
  if (yearOpened) strip.append(addClassTab(list.length ? '+' : 'Add a class'));

  if (focused !== null) {
    const again = Array.from(strip.querySelectorAll('[data-class-tab]'))
      .find((b) => b.getAttribute('data-class-tab') === focused);
    if (again) again.focus({ preventScroll: true });
  } else if (plusFocused) {
    const plus = strip.querySelector('[data-class-new]');
    if (plus) plus.focus({ preventScroll: true });
  }
}

function paintScreenNavs(sel) {
  const offered = screensFor(sel.classId);
  document.querySelectorAll('[data-screen-nav]').forEach((strip) => {
    strip.textContent = '';
    offered.forEach((screen) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const on = screen.id === sel.screen;
      btn.className = 'screen-nav-btn' + (on ? ' active' : '');
      btn.setAttribute('data-screen', screen.id);
      btn.textContent = screen.label;
      if (on) btn.setAttribute('aria-current', 'true');
      strip.append(btn);
    });
  });
  document.querySelectorAll('[data-screen-panel]').forEach((panel) => {
    panel.classList.toggle('hidden', panel.getAttribute('data-screen-panel') !== sel.screen);
  });
}

function paint() {
  const sel = current();
  paintClassTabs(sel);
  paintScreenNavs(sel);
  paintClassFill(store, sel.classId, yearOpened);
  paintRoster(store, sel.classId);
  /* The Print screen's first step (WO-3.6): the prompt chosen for this class, or the way to choose one. */
  paintPrint(store, sel.classId);
  /* The File screen (WO-4.7): the year's scan, if one has been read, and its review, judged afresh. */
  paintFile(store);
  /* Who has no folder yet (WO-2.7): the Roster and Print screens' callouts and All classes' counts, from
     one list, redrawn on every paint, so a folder set by any route leaves all three without a reload.
     Before applyReadOnly(): each name's Set folder… is a writing control. */
  paintFolderGaps(store, sel.classId, yearOpened);
  applyReadOnly(readOnly);
  return sel;
}

/*
  The store says whether this window edits (WO-1.16). Becoming read-only closes every dialog that
  writes (edit-strip.js says why) and turns a restore confirmation into a cancel; then the strip and the
  controls follow. Becoming the editor again comes with onReload's repaint, which enables them.
*/
function editStateChanged(state) {
  const was = readOnly;
  readOnly = !state.editing;
  if (readOnly && !was) {
    WRITING_DIALOGS.forEach((id) => {
      const overlay = document.getElementById(id);
      if (overlay && !overlay.classList.contains('hidden')) closeModal(overlay);
    });
    forgetImport();
    forgetClassFill();
    const confirm = document.getElementById('restoreConfirm');
    if (confirm && !confirm.classList.contains('hidden')) cancelRestore();
  }
  showEditStrip(state);
  applyReadOnly(readOnly);
}

/* What a writing control says when it is reached anyway while read-only (the second guard). */
function refuseReadOnly() {
  announce('Portfolios is open in another window, so nothing can be changed here. Choose Edit here '
    + 'instead to make changes in this window.');
}

function tabName(classId) {
  if (classId === ALL_CLASSES) return 'All classes';
  const hit = visibleClasses(classes).find((c) => c.id === classId);
  return hit ? hit.name : '';
}

/* The door the store's document comes in by (WO-1.6): the open year's classes. Painting resolves the
   stored tab again, so a class remembered before a reload is reselected the moment it arrives. */
export function setClasses(list) {
  classes = (Array.isArray(list) ? list : []).map((c) => ({
    id: c && typeof c.id === 'string' ? c.id : '',
    name: c && c.name != null ? String(c.name) : '',
    archived: !!(c && c.archived),
  }));
  paint();
}

document.addEventListener('click', (e) => {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;

  const tab = target.closest('[data-class-tab]');
  if (tab) {
    const sel = chooseClass(current(), tab.getAttribute('data-class-tab'), classes);
    remember(sel);
    paint();
    /* A class switch can change the screen under the teacher, and a screen-reader user cannot see
       either move (Planbook's selectClass() says the same). */
    announce(tabName(sel.classId) + ', ' + screenLabel(sel.screen) + '.');
    return;
  }

  const seg = target.closest('[data-screen]');
  if (seg) {
    const sel = chooseScreen(current(), seg.getAttribute('data-screen'));
    remember(sel);
    paint();
    /* The button that was pressed is in a panel that is now hidden, and focus left on a hidden
       element falls to <body> (A11Y-07). Give it to the same segment on the screen now shown. */
    const here = document.querySelector('[data-screen-panel]:not(.hidden) [data-screen-nav] [aria-current]');
    if (here) here.focus({ preventScroll: true });
    announce(screenLabel(sel.screen) + '.');
    return;
  }

  if (target.closest('[data-install-dismiss]')) { dismissInstallBanner(); return; }

  /* The read-only strip's one button (WO-1.16): ask first; take over without an answer only once
     the store says none came. */
  if (target.closest('[data-edit-here]')) {
    if (store.editState().noAnswer) store.editAnyway(); else store.askToEdit();
    return;
  }
  /* The second guard: a writing control reached while read-only does nothing but say why. */
  if (readOnly && target.closest(WRITE_CONTROLS)) { refuseReadOnly(); return; }

  const picker = target.closest('[data-year-picker]');
  if (picker) { openYearPicker(store, picker).then(() => applyReadOnly(readOnly)); return; }

  const yearOpen = target.closest('[data-year-switch]');
  if (yearOpen) {
    switchYear(store, yearOpen.getAttribute('data-year-switch'))
      .then((changed) => { if (changed) afterYearChange(); });
    return;
  }

  const yearNew = target.closest('[data-year-create]');
  if (yearNew) {
    createOfferedYear(store, yearNew.getAttribute('data-year-create'))
      .then((changed) => { if (changed) afterYearChange(); });
    return;
  }

  const settings = target.closest('[data-settings-open]');
  if (settings) { refreshAuthChrome(); openSettings(store, settings); applyReadOnly(readOnly); return; }

  /* Google sign-in (WO-2.1): the one way a token is asked for. Called straight from this listener, not
     after an await, so that once Google's library is on the page its window opens inside the tap
     (shell/auth.js signIn()). The client id is handed in, so auth.js keeps its one import. */
  if (target.closest('[data-google-sign-in]')) { signIn(CLIENT_ID); return; }
  /* Sign out (WO-2.2): forgets the token here first, then revokes it at Google. It is not a write, so
     it is not on WRITE_CONTROLS and works in a read-only tab too: auth.js cannot reach the store. */
  if (target.closest('[data-google-sign-out]')) { signOut(); return; }
  /* Set up folders… (WO-2.3): Google's Picker on folders. Called straight from this listener, with no
     await before it, for Sign in's reason: when the token has lapsed, ensureToken() opens Google's
     sign-in window, and only inside the tap does a browser let it through (shell/picker.js). Since
     WO-2.4 its dialog saves, so it is on WRITE_CONTROLS (refused above in a read-only window), and the
     dialog it draws after the pick is held to the read-only state like any other. */
  const folders = target.closest('[data-folders-setup]');
  if (folders) { setUpFolders(folders, store, current().classId).then(() => applyReadOnly(readOnly)); return; }
  const folderTick = target.closest('[data-folder-tick]');
  if (folderTick) { toggleFolderTick(folderTick); applyReadOnly(readOnly); return; }
  if (target.closest('[data-folder-setup-save]')) { afterFolderSetup(commitFolderSetup(store)); return; }
  /* One student's folder (WO-2.5): Set folder… opens the dialog; Pick one folder… calls pickFolders()
     straight from this listener, for Set up folders…'s reason; Save folder is the one write. A dialog the
     Picker answered into is held to the read-only state like any other. */
  const one = target.closest('[data-folder-one]');
  if (one) { openFolderOne(store, one, one.getAttribute('data-folder-one')); applyReadOnly(readOnly); return; }
  if (target.closest('[data-folder-one-pick]')) { pickOneFolder(store).then(() => applyReadOnly(readOnly)); return; }
  if (target.closest('[data-folder-one-save]')) { afterFolderSetup(commitFolderOne(store)); return; }
  /* A folder changed or removed later (WO-2.6): Change folder… opens the same dialog in its change mode;
     Review change (the save hook above) and Remove folder… show the confirmation, Back returns to the
     field, and the confirmation's button is the one write. */
  const changeFolder = target.closest('[data-folder-change]');
  if (changeFolder) {
    openFolderChange(store, changeFolder, changeFolder.getAttribute('data-folder-change'));
    applyReadOnly(readOnly);
    return;
  }
  if (target.closest('[data-folder-one-remove]')) { reviewFolderRemove(store); applyReadOnly(readOnly); return; }
  if (target.closest('[data-folder-one-back]')) { backToFolderField(); return; }
  if (target.closest('[data-folder-one-confirm]')) {
    const done = confirmFolderOne(store);
    afterFolderChange(done);
    /* After a refused upload (WO-5.6): the section into its new folder, with no await since the tap. */
    if (done && done.retry !== undefined) fileAgain(store, done.retry);
    return;
  }
  /* Choose the prompt… (WO-3.6): Google's Picker on Google Docs only, called straight from this listener
     for Set up folders…'s reason (a sign-in window opens only inside the tap). Not a write. */
  const promptBtn = target.closest('[data-print-doc]');
  if (promptBtn) { choosePrompt(promptBtn, store, current().classId); return; }
  /* A tab's Choose (WO-3.7): the tab this class gets, held in the page as the Doc is. Not a write. */
  const tabBtn = target.closest('[data-print-tab]');
  if (tabBtn) { choosePromptTab(store, current().classId, tabBtn.getAttribute('data-print-tab')); return; }
  /* Try again (WO-3.9), straight from this listener for Choose the prompt…'s reason (a sign-in window
     opens only inside the tap). It writes to Drive, never to the year document. */
  if (target.closest('[data-print-export-retry]')) { retryPromptExport(store, current().classId); return; }
  /* Rename (WO-3.8): the assignment's new title, the step's one write (refused above while read-only). */
  if (target.closest('[data-print-assignment-rename]')) { renamePromptAssignment(store, current().classId); return; }
  /* The students (WO-3.11): a tick, a +1 and the no-folder question's first two answers, all held in the
     page and never saved, so a read-only window may use them. The third answer is a folder dialog's
     button (data-folder-one / data-folders-setup), handled above with the Roster screen's; the repaint
     may draw it again, so the read-only state is applied after each. */
  const studentBtn = target.closest('[data-print-student]');
  if (studentBtn) { togglePrintStudent(store, current().classId, studentBtn.getAttribute('data-print-student')); applyReadOnly(readOnly); return; }
  const extraBtn = target.closest('[data-print-extra]');
  if (extraBtn) { togglePrintExtra(store, current().classId, extraBtn.getAttribute('data-print-extra')); applyReadOnly(readOnly); return; }
  if (target.closest('[data-print-gaps-anyway]')) { answerPrintQuestion(store, current().classId, 'anyway'); applyReadOnly(readOnly); return; }
  if (target.closest('[data-print-gaps-leave]')) { answerPrintQuestion(store, current().classId, 'leave'); applyReadOnly(readOnly); return; }
  /* Print (WO-3.12). Make the PDF writes nothing; Open to print opens the PDF with no await before it, or
     the browser takes it for a pop-up; I printed it and its Try again ask for a sign-in first, inside the
     tap, then record the print (refused above while read-only, both being WRITE_CONTROLS). Each settles
     later and repaints, so the read-only state is applied again when it does. */
  if (target.closest('[data-print-make]')) { makeClassPdf(store, current().classId).then(() => applyReadOnly(readOnly)); applyReadOnly(readOnly); return; }
  if (target.closest('[data-print-open]')) { openClassPdf(store, current().classId); applyReadOnly(readOnly); return; }
  if (target.closest('[data-print-done], [data-print-record-retry]')) {
    confirmClassPrinted(store, current().classId).then(() => applyReadOnly(readOnly));
    applyReadOnly(readOnly);
    return;
  }

  /* The review (WO-4.7): a section's Confirm and Confirm all ready, held in the page and never saved, so
     a read-only window may use them (not on WRITE_CONTROLS). */
  const confirmBtn = target.closest('[data-review-confirm]');
  if (confirmBtn) { toggleConfirm(store, confirmBtn.getAttribute('data-review-confirm')); return; }
  if (target.closest('[data-review-confirm-all]')) { confirmAllReady(store); return; }
  /* File N confirmed sections (WO-5.2): straight from this listener, with no await before it, for Sign
     in's reason: ensureToken() may open Google's sign-in window, and only inside the tap does a browser
     let it through (shell/file-send.js runFiling()). */
  if (target.closest('[data-file-send]')) { fileConfirmed(store); return; }
  /* A refusal and a pause (WO-5.6), each from this listener for the same reason. */
  const again = target.closest('[data-file-again]');
  if (again) { fileAgain(store, again.getAttribute('data-file-again')); return; }
  /* A filed section, a second time (WO-5.8): its panel, then the button in it. */
  const twice = target.closest('[data-file-twice]');
  if (twice) { fileTwice(store, twice.getAttribute('data-file-twice')); return; }
  const twiceOpen = target.closest('[data-file-twice-open]');
  if (twiceOpen) { toggleTwice(store, twiceOpen.getAttribute('data-file-twice-open')); return; }
  const pickFor = target.closest('[data-file-pick-folder]');
  if (pickFor) { pickRefusedFolder(store, pickFor.getAttribute('data-file-pick-folder')).then(folderPicked); return; }
  if (target.closest('[data-file-resume]')) { resumeFiling(store); return; }
  if (target.closest('[data-file-stop]')) { stopFiling(store); return; }
  /* Check against Drive (WO-5.7), from this listener for the same reason; then its two answers. */
  if (target.closest('[data-drive-check]')) { checkDrive(store); return; }
  if (target.closest('[data-drive-record]')) { recordDriveCheck(store); return; }
  if (target.closest('[data-drive-close]')) { closeDriveCheck(store); return; }
  /* Filing reports (WO-5.9): reads only. */
  const report = target.closest('[data-report-open]');
  if (report) { toggleRunReport(store, report.getAttribute('data-report-open')); return; }
  const reportFile = target.closest('[data-report-download]');
  if (reportFile) { downloadRunReport(store, reportFile.getAttribute('data-report-download')); return; }
  if (target.closest('[data-report-all]')) { showAllRunReports(store); return; }
  /* The review's changes (WO-4.8): held in the page too, never saved, so not on WRITE_CONTROLS either. */
  const forAssignment = target.closest('[data-review-assignment]');
  if (forAssignment) { chooseAssignment(store, forAssignment.getAttribute('data-review-assignment'), forAssignment.getAttribute('data-review-assignment-choice')); return; }
  const pick = target.closest('[data-review-pick]');
  if (pick) { pickStudent(store, pick.getAttribute('data-review-pick'), pick.getAttribute('data-review-choice')); return; }
  const splitOpen = target.closest('[data-review-split-open]');
  if (splitOpen) { toggleSplit(store, splitOpen.getAttribute('data-review-split-open')); return; }
  const splitAtPage = target.closest('[data-review-split]');
  if (splitAtPage) { splitHere(store, splitAtPage.getAttribute('data-review-split')); return; }
  const assignOpen = target.closest('[data-review-assign-open]');
  if (assignOpen) { toggleAssign(store, assignOpen.getAttribute('data-review-assign-open')); return; }
  const excluder = target.closest('[data-review-exclude]');
  if (excluder) { excludeSection(store, excluder.getAttribute('data-review-exclude')); return; }
  const notCover = target.closest('[data-review-not-cover]');
  if (notCover) { notACover(store, notCover.getAttribute('data-review-not-cover')); return; }
  const keeper = target.closest('[data-review-keep-both]');
  if (keeper) { keepBothSections(store, keeper.getAttribute('data-review-keep-both')); return; }
  const holder = target.closest('[data-review-hold-both]');
  if (holder) { holdBothSections(store, holder.getAttribute('data-review-hold-both')); return; }

  if (target.closest('[data-backup-download]')) { downloadBackup(store); return; }
  if (target.closest('[data-backup-keep]')) { downloadReplaced(store); return; }
  if (target.closest('[data-backup-cancel]')) { cancelRestore(); return; }
  if (target.closest('[data-backup-confirm]')) {
    /* A restore can open a different year, and always replaces the open one's document object, so
       everything that describes the open year is redrawn. */
    confirmRestore(store).then((changed) => { if (changed) afterYearChange(); });
    return;
  }

  /* Both import hooks, one route: import-route.js says whether the button fixes the import to the
     class open on the tabs. Every import opened here asks it first (WO-1.13's FAIL: the Roster
     screen's button once skipped it); tools/tests/roster-hand.test.mjs holds this file to that. */
  const importer = target.closest(IMPORT_BUTTONS);
  if (importer) { openImport(store, importer, importClassFor(importer, current())); return; }
  if (target.closest('[data-roster-again]')) { chooseAnotherFile(store); return; }
  if (target.closest('[data-roster-commit]')) { afterImport(commitImport(store)); return; }
  const pbClass = target.closest('[data-roster-pb-class]');
  if (pbClass) { togglePlanbookClass(store, pbClass); return; }
  const idEdit = target.closest('[data-roster-edit-id]');
  if (idEdit) { openIdEdit(store, idEdit, current().classId); return; }
  if (target.closest('[data-roster-id-save]')) { afterIdEdit(commitIdEdit(store)); return; }

  const plus = target.closest('[data-class-new]');
  if (plus) { openNewClass(store, plus); return; }
  if (target.closest('[data-class-new-save]')) { afterClassChange(commitNewClass(store)); return; }
  const adder = target.closest('[data-roster-add]');
  if (adder) { openAddStudent(store, adder, current().classId); return; }
  if (target.closest('[data-roster-add-save]')) { afterClassChange(commitAddStudent(store)); return; }
  const deleter = target.closest('[data-class-delete]');
  if (deleter) { openDeleteClass(store, deleter, current().classId); return; }
  if (target.closest('[data-class-delete-confirm]')) { afterClassDelete(commitDeleteClass(store)); return; }

  const opener = target.closest('[data-modal-open]');
  if (opener) { openModal(opener.getAttribute('data-modal-open'), opener); return; }

  const closer = target.closest('[data-modal-close]');
  if (closer) {
    const overlay = closer.closest('.modal-overlay');
    if (overlay) closeModal(overlay);
  }
});

/* The file inputs and the import's column menus. A backup chosen is read and checked, and the restore
   confirmation drawn (backup.js); a CSV chosen is read and its columns shown (roster.js); a column's
   menu changed re-reads the file with the new mapping. None of them writes anything. */
document.addEventListener('change', (e) => {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;
  const backupInput = target.closest('[data-backup-file]');
  if (backupInput) {
    if (readOnly) { backupInput.value = ''; refuseReadOnly(); return; }
    handleChosenFile(store, backupInput);
    return;
  }
  const csvInput = target.closest('[data-roster-file]');
  if (csvInput) { handleImportFile(store, csvInput); return; }
  const column = target.closest('[data-roster-map]');
  if (column) { changeMapping(store, column); return; }
  /* A scanned PDF chosen on the File screen (WO-4.7): read in the page; nothing is written or sent. */
  const scanInput = target.closest('[data-scan-file]');
  if (scanInput) { chooseScanFile(store, current().classId, scanInput); return; }
  /* A student's menu in the folder dialog (WO-2.4): a choice, not a write. */
  const hand = target.closest('[data-folder-hand]');
  if (hand) { chooseFolderByHand(hand); applyReadOnly(readOnly); }
});

/* The class name in the import and the id in the id dialog, as they are typed; and Enter in either
   presses its dialog's button (FORM-07). */
document.addEventListener('input', (e) => {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;
  const field = target.closest('[data-roster-class-name]');
  if (field) { changeClassName(store, field); return; }
  const idField = target.closest('[data-roster-id-input]');
  if (idField) { changeIdInput(store, idField); return; }
  const newName = target.closest('[data-class-new-name]');
  if (newName) { changeNewClassName(store, newName); return; }
  const addField = target.closest('[data-roster-add-input]');
  if (addField) { changeAddInput(store, addField); return; }
  if (target.closest('[data-folder-one-input]')) { changeFolderOneInput(store); return; }
  /* The assignment's title on the Print screen (WO-3.8): held in the page, never written here. */
  /* The review's student search (WO-4.8): what it found, drawn again as it is typed. Writes nothing. */
  const reviewSearch = target.closest('[data-review-search]');
  if (reviewSearch) { typeReviewSearch(store, reviewSearch); return; }
  const assignTitle = target.closest('[data-print-assignment-title]');
  if (assignTitle) typePromptAssignmentTitle(store, current().classId, assignTitle);
});
/* Leaving the assignment title (WO-3.8): an empty one is said then, not on every keystroke (FORM-08). */
document.addEventListener('focusout', (e) => {
  const target = e.target instanceof Element ? e.target : null;
  if (target && target.closest('[data-print-assignment-title]')) leavePromptAssignmentTitle(store, current().classId);
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;
  const buttonId = target.closest('[data-roster-class-name]') ? 'rosterCommitBtn'
    : target.closest('[data-roster-id-input]') ? 'rosterIdSaveBtn'
      : target.closest('[data-class-new-name]') ? 'classNewSaveBtn'
        : target.closest('[data-roster-add-input]') ? 'rosterAddSaveBtn'
          : target.closest('[data-folder-one-input]') ? 'folderOneSaveBtn'
            : target.closest('[data-print-assignment-title]') ? 'printAssignRenameBtn' : '';
  if (!buttonId) return;
  e.preventDefault();
  const button = document.getElementById(buttonId);
  /* A hidden Rename (a new assignment, or a title not changed) has nothing to do. */
  if (button && !button.disabled && !button.classList.contains('hidden')) button.click();
});

/* An import landed (roster.js, commitImport()): the new classes go to the strip, and the first of them
   opens on its Roster screen, so the teacher sees the students she just imported, with their ids. The
   dialog has closed and given focus back to a button that may be in a hidden panel; focus goes to the
   switcher of the screen now shown (A11Y-07). The year now has something to lose, so the backup nag is
   asked again. */
function afterImport(result) {
  if (!result || !result.classIds.length) return;
  const doc = store.getDoc();
  setClasses(doc ? doc.classes : []);
  const sel = chooseClass(current(), result.classIds[0], classes);
  remember({ classId: sel.classId, screen: 'roster' });
  paint();
  const here = document.querySelector('[data-screen-panel]:not(.hidden) [data-screen-nav] [aria-current]');
  if (here) here.focus({ preventScroll: true });
  refreshBackupNag(store);
}

/* An id was changed (roster.js, commitIdEdit()): the Roster screen is redrawn with the new id and its
   "Typed by hand", and focus goes to the same student's "Edit id", which the redraw replaced (MODAL-04:
   the teacher's place in the roster is kept). Found by its attribute, not by a selector built from the
   id. The year has a change to keep, so the backup nag is asked again. */
function afterIdEdit(result) {
  if (!result) return;
  paint();
  const again = Array.from(document.querySelectorAll('[data-roster-edit-id]'))
    .find((b) => b.getAttribute('data-roster-edit-id') === result.studentId);
  if (again) again.focus({ preventScroll: true });
  refreshBackupNag(store);
}

/* Folders were saved (roster.js, commitFolderSetup(), WO-2.4; or one student's, commitFolderOne(),
   WO-2.5): the Roster screen is redrawn with each student's folder and its counts, and says what was
   saved. The dialog has given focus back to the button that opened it. The header's Set up folders…
   survives the redraw; a no-folder callout's button (WO-2.7) does not, since the callout is drawn again
   without the student it named, so focus would fall to <body> (A11Y-07): it goes to the first folder
   button still on the screen shown (on Roster, the header's Set up folders…; on Print, the callout's
   first Set folder…, while the class still has gaps), else to the switcher. A folder is something to
   lose, so the backup nag is asked again. */
function afterFolderSetup(result) {
  if (!result) return;
  paint();
  const focused = document.activeElement;
  if (!focused || focused === document.body || !document.body.contains(focused)) {
    const shown = document.querySelector('[data-screen-panel]:not(.hidden)');
    const next = shown && (Array.from(shown.querySelectorAll('[data-folder-one], [data-folders-setup]'))
      .find((b) => !b.closest('.hidden') && !b.disabled)
      || shown.querySelector('[data-screen-nav] [aria-current]'));
    if (next) next.focus({ preventScroll: true });
  }
  refreshBackupNag(store);
}

/* A student's folder was changed or removed (roster.js, confirmFolderOne(), WO-2.6): the Roster screen is
   redrawn with the new folder, or with the student back under No folder yet, and says what was done. The
   redraw replaced the button that opened the dialog, so focus goes to the same student's folder button,
   found by its attribute, not a selector built from the id (MODAL-04: the teacher's place in the roster
   is kept): their Change folder… after a change, their Set folder… in the no-folder callout after a
   remove. With neither on screen, it falls to afterFolderSetup()'s first folder button, else the
   switcher. The backup nag is asked again. */
function afterFolderChange(result) {
  if (!result) return;
  paint();
  const shown = document.querySelector('[data-screen-panel]:not(.hidden)');
  const again = shown && Array.from(shown.querySelectorAll('[data-folder-change], [data-folder-one]'))
    .find((b) => (b.getAttribute('data-folder-change') || b.getAttribute('data-folder-one')) === result.studentId
      && !b.closest('.hidden') && !b.disabled);
  const next = again || (shown && (Array.from(shown.querySelectorAll('[data-folder-one], [data-folders-setup]'))
    .find((b) => !b.closest('.hidden') && !b.disabled) || shown.querySelector('[data-screen-nav] [aria-current]')));
  if (next) next.focus({ preventScroll: true });
  refreshBackupNag(store);
}

/*
  Pick this folder… brought a folder back (file.js pickRefusedFolder(), WO-5.6). The student's own folder: nothing
  about where the file goes has changed, so the section is filed there again at once, and the folder's name is kept
  if the record had none. Another folder: WO-2.6's confirmation, old → new, and its button saves and files.
*/
function folderPicked(got) {
  if (!got) return;
  if (!got.same) {
    const opener = Array.from(document.querySelectorAll('[data-file-pick-folder]'))
      .find((b) => b.getAttribute('data-file-pick-folder') === String(got.key));
    openPickedFolder(store, opener, got.studentId, got.folder, got.key);
    applyReadOnly(readOnly);
    return;
  }
  /* 'same_folder' when there is no new name to keep: nothing to save, and nothing wrong. */
  if (saveFolderChange(store, got.studentId, { text: got.folder.id, picked: got.folder }).ok) paint();
  fileAgain(store, got.key);
}

/* A class was made by the +, or a student added to one (class-fill.js, WO-1.13): the class goes to the
   strip, and opens on its Roster screen, so the teacher sees the empty class with both ways to fill it,
   or the student she just added, with their id. Focus goes to the switcher of the screen now shown, as
   after an import (A11Y-07). A student is something to lose, so the backup nag is asked again. */
function afterClassChange(result) {
  if (!result) return;
  afterImport({ classIds: [result.classId] });
}

/* A class was deleted (class-fill.js, WO-1.13). Its tab is gone, so the open tab resolves to All classes
   (nav.js: a stored class id that names no class is All classes), and focus goes to the + that made it,
   where a teacher who deleted it by way of a typo will look next. */
function afterClassDelete(result) {
  if (!result) return;
  const doc = store.getDoc();
  setClasses(doc ? doc.classes : []);
  remember(current());
  paint();
  const plus = document.querySelector('#classTabs [data-class-new]');
  if (plus) plus.focus({ preventScroll: true });
}

/*
  The drop target (WO-1.7). A file dragged over the PAGE is always stopped from being opened in place
  of the app (the browser's default for a dropped file is to navigate to it, leaving Portfolios), but
  only a drop ON the target does anything: a restore that a file dropped anywhere could start is one
  that could start by accident (Planbook). The target exists only inside the open Settings dialog.
  Events that carry no files (a dragged link or text) are left alone.
*/
function carriesFiles(e) {
  return !!(e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files'));
}
/* The second target (WO-4.7) is the File screen's, for a scanned PDF. Reading one writes nothing, so it is
   not refused in a read-only window, where the restore's is. */
function dropTargetOf(e) {
  return e.target instanceof Element ? e.target.closest('[data-backup-drop], [data-scan-drop]') : null;
}
const isScanZone = (zone) => !!(zone && zone.hasAttribute('data-scan-drop'));
document.addEventListener('dragover', (e) => {
  if (!carriesFiles(e)) return;
  e.preventDefault();
  const zone = dropTargetOf(e);
  e.dataTransfer.dropEffect = zone ? 'copy' : 'none';
  setDropActive(!!zone && !isScanZone(zone));
  setScanDropActive(isScanZone(zone));
});
document.addEventListener('dragleave', (e) => {
  const zone = dropTargetOf(e);
  if (zone && !(e.relatedTarget instanceof Node && zone.contains(e.relatedTarget))) {
    if (isScanZone(zone)) setScanDropActive(false); else setDropActive(false);
  }
});
document.addEventListener('drop', (e) => {
  if (!carriesFiles(e)) return;
  e.preventDefault();
  setDropActive(false);
  setScanDropActive(false);
  const zone = dropTargetOf(e);
  if (!zone) return;
  if (isScanZone(zone)) { dropScanFiles(store, current().classId, e.dataTransfer.files); return; }
  if (readOnly) { refuseReadOnly(); return; }
  handleDropped(store, e.dataTransfer.files);
});

/* Everything that describes the open year, redrawn whenever the open year changes: at launch, and
   after a switch, a new year or a restore. The year's classes go to the class strip, its label to the
   header's year button, and whether it is due a backup to the nag (WO-1.7). */
function afterYearChange() {
  const doc = store.getDoc();
  yearOpened = !!doc;
  forgetImport();
  forgetClassFill();
  setClasses(doc ? doc.classes : []);
  refreshYearButton(store);
  refreshBackupNag(store);
}

paint();

/* THE STORE, OPENED (WO-1.6). The frame is painted first, so the page is never blank while IndexedDB
   answers. The year opened is the one last open on this browser, else the current school year, else
   the newest; a device with none gets the current school year, created (year-document.js). If no year
   can be opened at all, the chip goes red, because nothing the teacher does can be saved, and the
   year button and its dialog say why. */
store.boot().then(afterYearChange, (e) => {
  console.error('Portfolios: no school year could be opened, so nothing can be saved. Cause:', e);
  showSaveState('error');
  showBootFailure(store, e);
}).then(() => askToKeep(navigator.storage)).then(setStorageKept);
/* ↑ The browser is asked to keep the storage ONCE, after boot (WO-1.16, persist.js), and Settings shows
   its answer beside the backup line. */

/* The pending save is written the moment the page is hidden (store.js, flushWhenHidden), and closing
   the page with a change storage has not got asks first (store.js, askBeforeClosing; WO-1.16). */
flushWhenHidden(store, document, window);
askBeforeClosing(store, window);

/* The install warning (WO-1.4). Asked at every launch, and again whenever the page comes back on
   screen: an iPad brings a backgrounded tab back without loading anything, and a laptop tab can stay
   open for days, so a dismissal that has run out would otherwise wait for a reload to return. */
refreshInstallBanner();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    refreshInstallBanner();
    /* The backup nag, for the same reason (WO-1.7): a laptop tab left open for a week has to show it
       without a reload. */
    refreshBackupNag(store);
  }
});

/* The service worker, which is what makes an installed Portfolios open with the network off (WO-1.4).
   Lifted from Planbook's src/shell.js, with its three reasons:

     - It registers here rather than from a <script> in index.html, so the load order stays stated in
       one file, and NOT in install-banner.js: caching the shell and warning about the home screen are
       two concerns that happen to share a reason.
     - './sw.js' resolves against the document, not this module, which is what is wanted: a worker's
       scope is its own directory, so sw.js sits at the site root to control index.html.
     - Registration waits for `load`, so precaching the shell (the vendored libraries are several MB)
       does not compete with the first paint.

   A failure is logged and swallowed: no service worker means no offline, which is bad, but it must
   never be the reason the app does not start. `file://` and a LAN address are the usual causes. */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((e) => {
      console.error('Portfolios: the service worker did not register, so the app will not work '
        + 'offline. It needs https or http://localhost, never file:// or a LAN address. Cause: '
        + e.message);
    });
  });
}

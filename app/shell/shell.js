/*
  Boot, and the wiring for the frame: the class tabs, the `.screen-nav` switcher, the modals and the
  save chip's stub. The only module index.html loads; everything else it imports, so the load order
  is stated in one place. Lifted in shape from Planbook's src/shell.js (Apache 2.0, same owner).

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

  EVERY SCREEN DRAWS ITS OWN COPY OF THE SWITCHER, in its own panel header (Planbook's
  src/screen-nav.js; the mockup's `<nav class="screen-nav" data-screen-nav>`). All copies are
  repainted together from one answer, so two of them cannot disagree about which screen is up.

  ARIA: `aria-current`, NOT `role="tab"`, on both rows (Planbook's src/screen-nav.js gives the reason
  at length): each screen carries its own copy of the switcher inside the panel a tab would claim to
  control, so a tablist would contain itself. A group of buttons that says which one you are on is
  the truthful markup.

  WHERE THE CLASS LIST COMES FROM. Nowhere yet: there is no store until WO-1.6 and no roster until
  WO-1.9, so the list is empty and the strip shows All classes and "No classes yet." setClasses() is
  the door the store will call. It is also how tools/ checks the tab behaviour without shipping a
  class (TESTING.md § WO-1.3): there is no default roster in this file or anywhere in app/
  (DESIGN.md § The standalone's roster).
*/

import { getPref, setPref } from './prefs.js';
import {
  ALL_CLASSES, visibleClasses, screensFor, screenLabel, resolve, chooseClass, chooseScreen,
} from './nav.js';
import { openModal, closeModal } from './modal.js';
import { announce } from './live-region.js';
import { demoSaveCycle } from './save-indicator.js';
import { refreshInstallBanner, dismissInstallBanner } from './install-banner.js';

/* The class list, as the store hands it over: id, name and archived, and nothing else is kept. */
let classes = [];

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

function paintClassTabs(sel) {
  const strip = document.getElementById('classTabs');
  if (!strip) return;
  /* The strip is redrawn, so the focused tab would be destroyed under a keyboard user's finger.
     Remember which one it was and give focus back to its replacement. */
  const focused = document.activeElement && strip.contains(document.activeElement)
    ? document.activeElement.getAttribute('data-class-tab') : null;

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

  if (focused !== null) {
    const again = Array.from(strip.querySelectorAll('[data-class-tab]'))
      .find((b) => b.getAttribute('data-class-tab') === focused);
    if (again) again.focus({ preventScroll: true });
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
  return sel;
}

function tabName(classId) {
  if (classId === ALL_CLASSES) return 'All classes';
  const hit = visibleClasses(classes).find((c) => c.id === classId);
  return hit ? hit.name : '';
}

/* The door the store will call (WO-1.6), with the year document's classes. Painting resolves the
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

  const opener = target.closest('[data-modal-open]');
  if (opener) { openModal(opener.getAttribute('data-modal-open'), opener); return; }

  const closer = target.closest('[data-modal-close]');
  if (closer) {
    const overlay = closer.closest('.modal-overlay');
    if (overlay) closeModal(overlay);
  }
});

/* THE SAVE CHIP'S STUB, for the console only, until WO-1.6 wires the store and deletes this line:
   `portfoliosStub.saveCycle()` runs the chip through its five states. It writes nothing. */
window.portfoliosStub = { saveCycle: demoSaveCycle };

paint();

/* The install warning (WO-1.4). Asked at every launch, and again whenever the page comes back on
   screen: an iPad brings a backgrounded tab back without loading anything, and a laptop tab can stay
   open for days, so a dismissal that has run out would otherwise wait for a reload to return. */
refreshInstallBanner();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshInstallBanner();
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

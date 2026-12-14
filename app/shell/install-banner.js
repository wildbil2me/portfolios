/*
  Install detection, and the banner that warns a teacher who has not installed yet (WO-1.4). Lifted
  from Planbook's src/install-banner.js (Apache 2.0, same owner), its two decisions included.

  THIS IS DATA SAFETY WEARING A BANNER'S CLOTHES. iOS Safari erases the storage of a site that has not
  been opened in about seven days; an app on the home screen is exempt. Everything Portfolios keeps
  that cannot be rebuilt (which folder is each student's, every cover sheet printed, every scan filed)
  is in that storage (ROADMAP § Order of work, "Store before features"; rubricPrint §25).

  The copy lives in index.html, not here: it is the part a teacher reads, and it should be revisable
  without opening a module (Planbook's reason).

  DETECTION. `display-mode: standalone` covers Chrome, Edge and iOS 16.4+; `navigator.standalone` is the
  iOS-only flag, for the older iPads a school still has in a cart. Neither `minimal-ui` nor `fullscreen`
  counts: the manifest asks for standalone, no launch path produces the others, and a false "you are
  installed" is the silent failure. The teacher stops being warned and finds out after a holiday.

  THE RETURN INTERVAL. "Dismissible, and it returns": a banner dismissed for good fails the teacher
  who dismissed it in September and lost October, and one that cannot be dismissed trains the eye to
  skip it. Three days, derived rather than chosen: strictly less than half the ~7-day eviction window,
  so at least one warning always falls between a dismissal and the earliest moment data could go.
  Seven would have been the intuitive number and is exactly the wrong one.

  WHAT BRINGS IT BACK. The dismissal is a timestamp kept through app/shell/prefs.js
  (`installBannerDismissedAt`, a UI preference about this browser and never about a student). Every
  launch, and every time the page comes back on screen, asks again: three days after "Not now" the
  banner is shown. One change from Planbook: a timestamp in the future (a clock set wrong, then put
  right) does not snooze it; it shows at once rather than for up to three days plus the skew.
*/

import { getPref, setPref } from './prefs.js';
import { announce } from './live-region.js';

const BANNER_ID = 'installBanner';
const DISMISS_PREF = 'installBannerDismissedAt';
export const RETURN_AFTER_MS = 3 * 24 * 60 * 60 * 1000;

/* Pure, so tools/tests/install-banner.test.mjs can hold the rule without a browser. */
export function shouldShowBanner({ installed, dismissedAt, now }) {
  if (installed) return false;
  const since = now - (dismissedAt || 0);
  const snoozed = dismissedAt > 0 && since >= 0 && since < RETURN_AFTER_MS;
  return !snoozed;
}

export function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches
    || window.navigator.standalone === true;
}

/* Decides whether the banner is on screen right now. It ships `hidden` in the markup and is only ever
   revealed here, so an installed launch cannot flash it on the way past. */
export function refreshInstallBanner() {
  const el = document.getElementById(BANNER_ID);
  if (!el) return;
  const show = shouldShowBanner({
    installed: isInstalled(),
    dismissedAt: getPref(DISMISS_PREF),
    now: Date.now(),
  });
  el.classList.toggle('hidden', !show);
}

/* "Not now". Moves focus off the button it is about to hide, which would otherwise drop it to <body>
   (A11Y-07), and announces that the banner comes back: without sight, a strip of the page disappearing is
   no feedback, and a teacher should not think she has turned the warning off (Planbook's reason). */
export function dismissInstallBanner() {
  setPref(DISMISS_PREF, Date.now());
  const el = document.getElementById(BANNER_ID);
  const hadFocus = !!(el && el.contains(document.activeElement));
  refreshInstallBanner();
  if (hadFocus) {
    /* The next control in reading order that is always there: the open screen's selected segment. */
    const next = document.querySelector('[data-screen-panel]:not(.hidden) [data-screen-nav] [aria-current]');
    if (next) next.focus({ preventScroll: true });
  }
  announce('Install reminder hidden. It comes back in three days, until Portfolios is installed.');
}

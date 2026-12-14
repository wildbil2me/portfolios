/*
  The screen reader's channel into the app (A11Y-05). Lifted from Planbook's src/live-region.js
  unchanged but for the region's id.

  One `aria-live="polite"` region lives in index.html (`#srLive`, inside `.sr-only`), and everything
  that needs to tell a screen-reader user something goes through announce() rather than writing to
  the DOM and hoping. A screen switch and a save failure are the cases that matter: both are shown
  somewhere a screen reader has no reason to be looking.

  The scar, from Roll Call! by way of Planbook: setting a live region to text it already contains
  announces nothing at all, so an identical repeat message is cleared first, and the write is
  deferred a tick so the clear-then-set pair reaches assistive tech as a change.
*/

const REGION_ID = 'srLive';

let lastMessage = '';

export function announce(message) {
  const el = document.getElementById(REGION_ID);
  if (!el || !message) return;
  if (message === lastMessage) el.textContent = '';
  lastMessage = message;
  setTimeout(() => { el.textContent = message; }, 30);
}

/*
  Does Google answer at all? (WO-5.6.) Asked by Try again, before a paused filing goes on: an upload with no answer
  may have landed, so finding out by sending the next student's file would leave one more unknown at each tap.

    const reachGoogle = createReachGoogle({ token, fetch, onTokenRefused });
    await reachGoogle()  → { ok: true }                                  Google answered
                         → { ok: false, reason: 'network' }              no answer, or a 5xx
                         → { ok: false, reason: 'not_signed_in' }        no token, or a 401 (after `onTokenRefused`)

  One read that changes nothing: GET REACH_URL, Drive's about.get asked for a constant word (`kind`), which the
  drive.file scope allows. The address is a constant with nothing added. Any other answer, a 403 included, is an
  answer: the upload itself says what Google makes of each file.

  Imports request.js and nothing else (app/google/README.md).
*/

import { request, sender } from './request.js';

export const REACH_URL = 'https://www.googleapis.com/drive/v3/about?fields=kind';

export function createReachGoogle(opts = {}) {
  const send = sender(opts.fetch);
  return async function reachGoogle() {
    const out = await request(send, typeof opts.token === 'function' ? opts.token() : opts.token, 'GET', REACH_URL);
    if (out.reason === 'token_refused' && typeof opts.onTokenRefused === 'function') opts.onTokenRefused();
    if (out.reason === 'token_refused' || out.reason === 'no_token') return { ok: false, reason: 'not_signed_in' };
    return out.reason === 'network' || out.status >= 500 ? { ok: false, reason: 'network' } : { ok: true };
  };
}

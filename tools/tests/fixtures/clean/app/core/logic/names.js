/* Fixture: a clean logic file. A comment may say fetch, document or PDFLib without being a use. */
import { pad } from './text.js';

export const fileName = (title, n) => (n > 1 ? `${title} (${pad(n)})` : title);
export const adapterShape = { fetch: null, document: 'a key, not the global' };
export const note = 'a string that says window.fetch is not a use either';

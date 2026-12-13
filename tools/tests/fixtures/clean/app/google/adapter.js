/* Fixture: the Google adapter is outside the core, so it may fetch. */
export const exportTabPdf = (url, token) => fetch(url, { headers: { Authorization: `Bearer ${token}` } });

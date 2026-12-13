/* Fixture: the same call in app/google/. The core check does not read this folder. */

export async function loadRoster(url) {
  const res = await fetch(url);
  return res.json();
}

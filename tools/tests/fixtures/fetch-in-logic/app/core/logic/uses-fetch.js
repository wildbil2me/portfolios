/* Fixture: logic that goes to the network. check-core.mjs must refuse line 4. */

export async function loadRoster(url) {
  const res = await fetch(url);
  return res.json();
}

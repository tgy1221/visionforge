// Which place to show, the panel's text, and loading a place file. No imports: tested in Node
// (scripts/lib/districts-view.test.mjs). Every number shown comes from the place file, never typed by hand.

/** The place named by ?place=<slug> if it is listed exactly, else the first place. */
export function pickPlace(places, search) {
  const slug = new URLSearchParams(search).get('place');
  return places.find((p) => p.slug === slug) ?? places[0];
}

export const dataUrl = (place) => `data/${place.slug}.json`;

export const guessedShare = (counts) => Math.round((counts.guessed / counts.buildings) * 100);

export const statsLine = (data) =>
  `${data.counts.buildings.toLocaleString('en-US')} buildings · ${guessedShare(data.counts)}% of heights guessed`;

export function landmarkLine(place, data) {
  const lm = data.landmark;
  if (!lm) return '';
  const metres = Math.round(Math.max(lm.mappedH ?? 0, lm.h));
  const parts = lm.parts > 1 ? `built from ${lm.parts} map parts` : 'one map outline';
  return `${place.landmarkLabel}: ${metres} m on the map, ${parts}${lm.spire ? ', plus its spire' : ''}`;
}

export const sceneLabel = (place) => `3D view of ${place.title} at night, drawn from open map data`;

export const showSwitcher = (places) => places.length > 1;

export const switcherLinks = (places, current) =>
  places.map((p) => ({ href: `?place=${p.slug}`, text: p.name, current: p.slug === current.slug }));

/** The place file, or an Error with a plain message the page can show. */
export async function loadPlace(fetchFn, place) {
  const fail = () => new Error(`Couldn't load ${place.title}`);
  let res;
  try {
    res = await fetchFn(dataUrl(place));
  } catch {
    throw fail();
  }
  if (!res.ok) throw fail();
  try {
    return await res.json();
  } catch {
    throw fail();
  }
}

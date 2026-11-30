// Pure helpers for assets/site.js (no DOM), unit-tested in scripts/lib/site-core.test.mjs.
const clamp01 = (v) => Math.min(Math.max(v, 0), 1);

/** Words of a paragraph, split on any whitespace. */
export const splitWords = (text) => text.split(/\s+/).filter(Boolean);

/** How many of `total` words are lit at `progress` (0..1). */
export const litCount = (progress, total) => Math.round(clamp01(progress) * total);

/** Statement lighting: 0 while its top is below 80% of the viewport, 1 once it has scrolled well past. */
export const statementProgress = (top, height, vh) => clamp01((0.8 * vh - top) / (height + 0.3 * vh));

/** Section progress: 0 as it enters at the bottom, 1 as it leaves at the top. */
export const sectionProgress = (top, height, vh) => clamp01((vh - top) / (height + vh));

/** Is an element (by its viewport rect) visible on the screen the page loads on? */
export const onFirstScreen = (top, bottom, vh) => top < vh && bottom > 0;

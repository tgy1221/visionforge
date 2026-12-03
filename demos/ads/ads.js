// Pure helpers for the AI video ads demo. No DOM access and nothing runs on import.
export const LANGS = ['bm', 'zh', 'en'];
export const SCREENS = ['phone', 'mall'];

export const MEDIA = [
  ...LANGS.map((l) => `media/ep1-${l}.mp4`),
  ...LANGS.map((l) => `media/ep1-${l}.vtt`),
  ...LANGS.map((l) => `media/ep1-mall-${l}.mp4`),
  'media/open-a.mp4', 'media/open-b.mp4', 'media/open-c.mp4',
  'media/cny.mp4', 'media/cny.vtt',
  'media/end-setup.mp4', 'media/end-setup.vtt',
  'media/end-a.mp4', 'media/end-b.mp4', 'media/end-a.vtt', 'media/end-b.vtt',
  'media/preview.mp4',
  ...['ep1', 'cny', 'end', 'preview', 'character', 'story-1', 'story-2', 'story-3'].map((n) => `media/${n}.webp`),
  'media/cup.glb',
];

/** The episode clip (and caption track, phone only) for a language and screen. */
export function episode(lang, screen) {
  if (!LANGS.includes(lang)) throw new Error(`unknown language: ${lang}`);
  if (!SCREENS.includes(screen)) throw new Error(`unknown screen: ${screen}`);
  return screen === 'phone'
    ? { video: `media/ep1-${lang}.mp4`, track: `media/ep1-${lang}.vtt` }
    : { video: `media/ep1-mall-${lang}.mp4`, track: null };
}

const ENDINGS = new Map([['kopi', 'end-a'], ['teh', 'end-b']]);

/** The ending the viewer picked: kopi or teh. */
export function ending(choice) {
  const key = ENDINGS.get(choice);
  if (!key) throw new Error(`unknown ending: ${choice}`);
  return { video: `media/${key}.mp4`, track: `media/${key}.vtt` };
}

/** Autoplay only when the visitor has not asked for reduced motion. */
export function shouldAutoplay(matchMedia) {
  return matchMedia('(prefers-reduced-motion: no-preference)').matches === true;
}

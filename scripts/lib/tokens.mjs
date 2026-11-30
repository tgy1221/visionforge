// The Viewfinder palette: the single source for tailwind.config.js and for the
// contrast test, so a colour tweak can't silently make text unreadable.
export const colors = {
  ink: '#0B0B0C', // dark surfaces, text on paper
  'ink-2': '#141416', // raised dark surfaces
  line: '#222225', // hairlines on ink
  paper: '#ECE9E2', // light "story" surfaces, blog reading
  bone: '#F2F0EB', // text on ink
  mute: '#8D8A84', // secondary text on ink
  'mute-paper': '#625D55', // secondary text on paper
  ember: '#FF5B1F', // the one accent; never text on paper
  unlit: '#857F74', // statement words before they light up (on paper)
};

// [foreground, background, minimum ratio]: 4.5 for text, 3 for the unlit state.
export const contrastPairs = [
  ['bone', 'ink', 4.5],
  ['bone', 'ink-2', 4.5],
  ['mute', 'ink', 4.5],
  ['mute', 'ink-2', 4.5],
  ['ink', 'paper', 4.5],
  ['mute-paper', 'paper', 4.5],
  ['ember', 'ink', 4.5],
  ['ink', 'ember', 4.5],
  ['unlit', 'paper', 3],
];

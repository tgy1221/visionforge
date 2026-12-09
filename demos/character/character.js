// What the character page offers, as plain data (no DOM, no three.js). The model file must match it:
// scripts/lib/character-glb.test.mjs checks every clip, bone and part named here against abang-tapi.glb.

// clips inside the model file; `idle` plays whenever no move is asked for
export const CLIPS = ['idle', 'wave', 'dance', 'bow'];

// the move buttons, in page order; a move that doesn't loop plays once and goes back to idle
export const MOVES = [
  { id: 'wave', label: 'Wave', loop: false },
  { id: 'dance', label: 'Dance', loop: true },
  { id: 'bow', label: 'Bow', loop: false },
];

// parts that outfits switch on and off (everything else is always shown)
export const ACCESSORIES = ['apron', 'trim', 'songkok', 'orange.L', 'orange.R'];

// outfits: which parts show, and the apron and trim colours
export const OUTFITS = [
  { id: 'everyday', label: 'Everyday', show: ['apron'], apron: '#2f6b45', trim: null },
  { id: 'cny', label: 'Chinese New Year', show: ['apron', 'trim', 'orange.L', 'orange.R'], apron: '#b3202a', trim: '#e2b23c' },
  { id: 'raya', label: 'Hari Raya', show: ['apron', 'trim', 'songkok'], apron: '#1f6a4f', trim: '#e2b23c' },
];

// bones the page swings with springs, each chain listed from its root outward
export const SPRING_CHAINS = [
  ['ear.L'],
  ['ear.R'],
  ['string.L.1', 'string.L.2', 'string.L.3'],
  ['string.R.1', 'string.R.2', 'string.R.3'],
];

export const STICKER = { name: 'abang-tapi-sticker.png', size: 512 };

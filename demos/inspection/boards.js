// The 24 made-up flagged boards for Line 3 at Kilang Contoh. Scores are made up too: no AI runs here.

/** Plain names for each kind of thing the camera flagged. */
export const KIND_NAMES = {
  bridge: 'solder bridge', missing: 'missing part', tombstone: 'tombstone',
  dust: 'dust', glare: 'glare', shift: 'small shift', ink: 'ink mark',
};

const REAL_KINDS = ['bridge', 'missing', 'tombstone'];

// id number, kind, scene, score, what the camera called it, what is really there
const ROWS = [
  [1, 'dust', 'chip', 9, 'Foreign material', 'A speck of dust on the lens. The joints underneath are fine.'],
  [2, 'shift', 'chip', 24, 'Off position', 'The part sits a hair to one side, well within tolerance.'],
  [3, 'bridge', 'leads', 97, 'Possible bridge', 'A clear solder bridge joins two leads.'],
  [4, 'glare', 'chip', 7, 'Excess solder', 'A bright reflection off a smooth joint. The solder amount is normal.'],
  [5, 'ink', 'chip', 5, 'Foreign material', 'A printed marking on the board, not a stray particle.'],
  [6, 'missing', 'chip', 99, 'Missing part?', 'The part is not on the board.'],
  [7, 'dust', 'leads', 41, 'Possible bridge', 'A loose fibre lies across two leads. The leads are not joined.'],
  [8, 'shift', 'chip', 11, 'Off position', 'The part is slightly off centre but sits well on both pads.'],
  [9, 'glare', 'leads', 56, 'Possible bridge', 'Glare between two leads looks like a bridge. The leads are fine.'],
  [10, 'tombstone', 'chip', 95, 'Part lifted?', 'One end of the part has lifted off its pad.'],
  [11, 'dust', 'chip', 4, 'Foreign material', 'A small speck of dust sits near the part. It is not on any joint.'],
  [12, 'shift', 'chip', 47, 'Off position', 'The part is a little off its mark, but both joints are good.'],
  [13, 'ink', 'chip', 14, 'Foreign material', 'A dab of marker ink on the board. It does not touch any joint.'],
  [14, 'glare', 'chip', 3, 'Excess solder', 'The light bounces off a shiny joint and makes it look bigger than it is.'],
  [15, 'bridge', 'leads', 62, 'Possible bridge', 'A real bridge, but small and half hidden by glare, so the AI is less sure.', true],
  [16, 'dust', 'leads', 18, 'Foreign material', 'A bit of dust beside the leads. The joints are clean.'],
  [17, 'shift', 'chip', 33, 'Off position', 'The part sits slightly to one side. Both joints are fine.'],
  [18, 'missing', 'chip', 93, 'Missing part?', 'The pads are bare. The part never made it onto the board.'],
  [19, 'glare', 'leads', 22, 'Possible bridge', 'A bright reflection between leads. Nothing joins them.'],
  [20, 'ink', 'chip', 2, 'Foreign material', 'A small ink mark from handling. The board is fine.'],
  [21, 'tombstone', 'chip', 71, 'Part lifted?', 'One end of the part is barely lifted, but it is a real fault.'],
  [22, 'dust', 'chip', 12, 'Foreign material', 'A fine speck of dust on the surface. Nothing is wrong with the joints.'],
  [23, 'shift', 'chip', 6, 'Off position', 'The part is a touch off centre and still well soldered.'],
  [24, 'glare', 'chip', 15, 'Excess solder', 'A shiny joint catches the light and seems to have extra solder. It does not.'],
];

/** @type {{id:string,kind:string,scene:'chip'|'leads',truth:'real'|'false-call',aoiCall:string,score:number,note:string,seed:number,glare?:true}[]} */
export const BOARDS = ROWS.map(([n, kind, scene, score, aoiCall, note, glare]) => ({
  id: `B${String(n).padStart(2, '0')}`,
  kind,
  scene,
  truth: REAL_KINDS.includes(kind) ? 'real' : 'false-call',
  aoiCall,
  score,
  note,
  seed: n * 7919 + 13,
  ...(glare ? { glare: true } : {}),
}));

/** 'Real: solder bridge' or 'False call: dust'. */
export function truthLabel(board) {
  return `${board.truth === 'real' ? 'Real' : 'False call'}: ${KIND_NAMES[board.kind]}`;
}

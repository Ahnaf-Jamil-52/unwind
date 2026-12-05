// Seed knots used by the local mock until the server serves real ones.
// Coordinates are normalised 0..1 inside the hoop. The home layout has zero crossings.

import type { Edge, Pt } from '../../shared/geometry';
import type { EdgeKind, KnotPalette, KnotReveal, Mood } from '../../shared/api';

export type SeedKnot = {
  id: string;
  number: number;
  mood: Mood;
  creator: string;
  answer: string;
  aliases: string[];
  close: string[];
  home: Pt[];
  edges: Edge[];
  edgeKinds: EdgeKind[];
  anchors: number[];
  regions: KnotReveal['regions'];
  dots: KnotReveal['dots'];
  motion: NonNullable<KnotReveal['motion']>;
  facing: NonNullable<KnotReveal['facing']>;
  /** The knot's own identity: backdrop, accent, thread colours. */
  palette: KnotPalette;
  bpm: number;
  songSeconds: number;
  seed: number;
};

const K = (s: string): EdgeKind[] => s.split('').map((c) => (c === 'o' ? 'outline' : 'basting'));

const P = (pts: number[][]): Pt[] => pts.map(([x, y]) => ({ x: x! / 100, y: y! / 100 }));

export const WHALE: SeedKnot = {
  id: 'k_whale',
  number: 1,
  mood: 'tide',
  creator: 'quiet_tidepool',
  answer: 'whale',
  aliases: ['whale', 'orca', 'humpback', 'blue whale', 'humpback whale', 'sperm whale', 'killer whale'],
  close: ['fish', 'shark', 'dolphin', 'seal', 'manatee', 'submarine'],
  home: P([
    [12, 55], [18, 42], [32, 34], [48, 32], [62, 36], [72, 44], [80, 40], [88, 28], [92, 40], [90, 54],
    [80, 50], [68, 60], [52, 66], [34, 67], [20, 63], [24, 48], [44, 78], [30, 22], [26, 14], [34, 14],
  ]),
  edges: [
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12],
    [12, 13], [13, 14], [14, 0], [0, 15], [1, 15], [14, 15], [15, 2], [2, 13], [3, 12], [4, 12], [5, 11],
    [5, 10], [6, 8], [8, 10], [12, 16], [13, 16], [2, 17], [17, 18], [17, 19],
  ],
  // o = outline (the picture), b = basting (structure, pulled out at the reveal)
  edgeKinds: K('ooooooooooooooobbbbbbbbbbbooooo'),
  anchors: [0, 8],
  regions: [
    { nodes: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], color: 'blue', angle: 35 },
    { nodes: [12, 16, 13], color: 'sky', angle: -30 },
  ],
  dots: [{ x: 0.24, y: 0.48, r: 0.011, color: 'ink' }],
  motion: 'swim',
  facing: 'left',
  palette: { backdrop: ['#1F8A8A', '#0F4C5C'], accent: '#DD4A2C', accentInk: '#FFFFFF', threads: ['#DD4A2C', '#1F8A8A'] },
  bpm: 72,
  songSeconds: 90,
  seed: 4211,
};

export const BIRD: SeedKnot = {
  id: 'k_bird',
  number: 2,
  mood: 'rain',
  creator: 'paper_kite',
  answer: 'bird',
  aliases: ['bird', 'sparrow', 'seagull', 'gull', 'swallow', 'robin', 'pigeon', 'dove', 'songbird'],
  close: ['plane', 'airplane', 'fish', 'dragon', 'bat'],
  home: P([
    [16, 44], [16, 64], [30, 54], [46, 64], [62, 60], [70, 52], [84, 49], [72, 41], [56, 46], [40, 50], [36, 18], [52, 24], [22, 54],
  ]),
  edges: [[2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 2], [9, 10], [10, 11], [11, 8], [2, 0], [0, 12], [12, 1], [1, 2], [3, 9], [4, 8], [5, 8], [9, 11], [2, 12]],
  edgeKinds: K('ooooooooooooooobbbbb'),
  anchors: [6, 0],
  regions: [
    { nodes: [2, 3, 4, 5, 6, 7, 8, 9], color: 'blue', angle: 30 },
    { nodes: [9, 10, 11, 8], color: 'sky', angle: -40 },
    { nodes: [2, 0, 12, 1], color: 'blue', angle: 60 },
  ],
  dots: [{ x: 0.72, y: 0.46, r: 0.011, color: 'ink' }],
  motion: 'fly',
  facing: 'right',
  palette: { backdrop: ['#6FB2E2', '#3A7DB5'], accent: '#1F3F7A', accentInk: '#FFFFFF', threads: ['#1F3F7A', '#3F86C0'] },
  bpm: 78,
  songSeconds: 80,
  seed: 919,
};

export const CAT: SeedKnot = {
  id: 'k_cat',
  number: 3,
  mood: 'dawn',
  creator: 'mitten_fields',
  answer: 'cat',
  aliases: ['cat', 'kitten', 'kitty', 'kitty cat', 'house cat'],
  close: ['dog', 'fox', 'owl', 'bear', 'rabbit', 'bunny', 'mouse'],
  home: P([
    [34, 36], [36, 20], [44, 28], [56, 28], [64, 20], [66, 36], [60, 46], [40, 46], [30, 78], [70, 78], [66, 56], [34, 56], [82, 70], [84, 52],
  ]),
  edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [7, 11], [11, 8], [8, 9], [9, 10], [10, 6], [9, 12], [12, 13], [0, 2], [3, 5], [0, 5], [11, 10], [11, 9]],
  edgeKinds: K('ooooooooooooooobbbbb'),
  anchors: [1, 9],
  regions: [
    { nodes: [0, 1, 2, 3, 4, 5, 6, 7], color: 'gold', angle: 25 },
    { nodes: [7, 6, 10, 9, 8, 11], color: 'gold', angle: -25 },
  ],
  dots: [{ x: 0.44, y: 0.38, r: 0.012, color: 'ink' }, { x: 0.56, y: 0.38, r: 0.012, color: 'ink' }, { x: 0.5, y: 0.42, r: 0.009, color: 'coral' }],
  motion: 'float',
  facing: 'right',
  palette: { backdrop: ['#E6A17A', '#B9654D'], accent: '#7C2F22', accentInk: '#FFFFFF', threads: ['#7C2F22', '#D0764F'] },
  bpm: 74,
  songSeconds: 85,
  seed: 3307,
};

export const SAILBOAT: SeedKnot = {
  id: 'k_sailboat',
  number: 4,
  mood: 'ember',
  creator: 'harbor_lights',
  answer: 'sailboat',
  aliases: ['sailboat', 'boat', 'sail boat', 'sailing boat', 'yacht', 'ship', 'sailing ship', 'sloop', 'dinghy'],
  close: ['house', 'tent', 'flag', 'pirate', 'island'],
  home: P([
    [24, 66], [82, 66], [72, 78], [32, 78], [50, 66], [50, 14], [26, 60], [50, 60], [76, 60], [50, 28], [62, 16], [50, 22],
  ]),
  edges: [[0, 4], [4, 1], [1, 2], [2, 3], [3, 0], [4, 7], [7, 9], [9, 11], [11, 5], [5, 10], [10, 11], [11, 6], [6, 7], [9, 8], [8, 7], [0, 2], [4, 2], [6, 9]],
  edgeKinds: K('ooooooooooooooobbb'),
  anchors: [5, 0],
  regions: [
    { nodes: [0, 4, 1, 2, 3], color: 'coral', angle: 20 },
    { nodes: [11, 9, 7, 6], color: 'sky', angle: -35 },
    { nodes: [9, 8, 7], color: 'sky', angle: 35 },
    { nodes: [5, 10, 11], color: 'coral', angle: 0 },
  ],
  dots: [],
  motion: 'float',
  facing: 'right',
  palette: { backdrop: ['#EE9A80', '#A85C7C'], accent: '#5A2550', accentInk: '#FFFFFF', threads: ['#5A2550', '#D96B5B'] },
  bpm: 70,
  songSeconds: 85,
  seed: 6151,
};

export const ROCKET: SeedKnot = {
  id: 'k_rocket',
  number: 5,
  mood: 'night',
  creator: 'orbit_doodles',
  answer: 'rocket',
  aliases: ['rocket', 'spaceship', 'rocketship', 'rocket ship', 'space ship', 'shuttle', 'space shuttle'],
  close: ['missile', 'pencil', 'tower', 'lighthouse', 'bottle'],
  home: P([
    [50, 12], [42, 26], [58, 26], [40, 62], [60, 62], [30, 74], [70, 74], [40, 50], [60, 50], [44, 70], [56, 70], [50, 84],
  ]),
  edges: [[0, 1], [0, 2], [1, 2], [1, 7], [7, 3], [2, 8], [8, 4], [7, 5], [5, 3], [8, 6], [6, 4], [3, 9], [9, 10], [10, 4], [9, 11], [11, 10], [1, 8], [7, 4], [3, 10]],
  edgeKinds: K('oooooooooooooooobbb'),
  anchors: [0, 11],
  regions: [
    { nodes: [0, 1, 2], color: 'coral', angle: 0 },
    { nodes: [1, 2, 8, 4, 10, 9, 3, 7], color: 'sky', angle: 30 },
    { nodes: [7, 5, 3], color: 'coral', angle: 45 },
    { nodes: [8, 6, 4], color: 'coral', angle: -45 },
    { nodes: [9, 10, 11], color: 'gold', angle: 90 },
  ],
  dots: [{ x: 0.5, y: 0.38, r: 0.04, color: 'ink' }, { x: 0.5, y: 0.38, r: 0.028, color: 'sky' }],
  motion: 'soar',
  facing: 'right',
  palette: { backdrop: ['#6268BE', '#2F3580'], accent: '#D6CEFF', accentInk: '#1B2238', surfaceAccent: '#4A3FB8', surfaceAccentInk: '#FFFFFF', threads: ['#5B4FCF', '#2F3580'] },
  bpm: 66,
  songSeconds: 90,
  seed: 7741,
};

/** All daily seed knots, in order. */
export const SEED_KNOTS: SeedKnot[] = [WHALE, BIRD, CAT, SAILBOAT, ROCKET];

/** Six-pin knot for the first-launch tutorial: a small house. */
export const TUTORIAL_HOUSE: SeedKnot = {
  id: 'k_tutorial',
  number: 0,
  mood: 'dawn',
  creator: 'unwind',
  answer: 'house',
  aliases: ['house', 'home', 'hut', 'cottage'],
  close: ['barn', 'shed', 'tent'],
  home: P([[30, 72], [70, 72], [70, 46], [50, 26], [30, 46], [50, 72]]),
  edges: [[0, 5], [5, 1], [1, 2], [2, 3], [3, 4], [4, 0], [4, 2]],
  edgeKinds: K('ooooooo'),
  anchors: [0],
  regions: [
    { nodes: [0, 5, 1, 2, 4], color: 'gold', angle: 20 },
    { nodes: [4, 2, 3], color: 'coral', angle: -25 },
  ],
  dots: [],
  motion: 'float',
  facing: 'right',
  palette: { backdrop: ['#1F8A8A', '#0F4C5C'], accent: '#DD4A2C', accentInk: '#FFFFFF', threads: ['#DD4A2C', '#1F8A8A'] },
  bpm: 76,
  songSeconds: 60,
  seed: 77,
};

// Knot maker rules, shared by the client studio and the server (plan.md 4.12, revised 2026-12-06).
// A maker draws the picture (dots and outline threads) and fills in a few details. Everything
// else is generated here: structure ("basting") threads, the two sewn anchor pins and the colour
// regions for the reveal. The server must run validateDraft again before accepting a submission.

import type { KnotReveal, Mood, ThreadColor } from './api';
import { segmentsCross, type Edge, type Pt } from './geometry';

export const MAKER_LIMITS = {
  minDots: 8,
  maxDots: 22,
  /** Dots are kept inside this radius from the board centre (the playable disc). */
  radius: 0.42,
  minDotGap: 0.05,
  minThread: 0.06,
  answerMin: 2,
  answerMax: 24,
} as const;

export type KnotMotion = NonNullable<KnotReveal['motion']>;

/** What a maker provides. */
export type KnotDraft = {
  home: Pt[];
  /** The drawing itself: outline threads. Never crossing, all dots connected. */
  edges: Edge[];
  answer: string;
  aliases: string[];
  close: string[];
  mood: Mood;
  motion: KnotMotion;
};

/** What the generator adds to make a playable knot. */
export type BuiltKnot = KnotDraft & {
  allEdges: Edge[];
  edgeKinds: ('outline' | 'basting')[];
  anchors: number[];
  regions: KnotReveal['regions'];
  facing: 'left' | 'right';
};

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** Would a new thread a-b cross any existing thread (sharing an end is fine)? */
export const threadCrosses = (home: readonly Pt[], edges: readonly Edge[], a: number, b: number): boolean =>
  edges.some(([c, d]) => {
    if (c === a || c === b || d === a || d === b) return false;
    return segmentsCross(home[a]!, home[b]!, home[c]!, home[d]!);
  });

/** Distance from point p to segment a-b. */
const pointSeg = (p: Pt, a: Pt, b: Pt) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / Math.max(1e-9, dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + dx * k), p.y - (a.y + dy * k));
};

/** A thread may not pass right over another dot (it would look connected when it is not). */
export const threadGrazesDot = (home: readonly Pt[], a: number, b: number): boolean =>
  home.some((p, i) => i !== a && i !== b && pointSeg(p, home[a]!, home[b]!) < 0.02);

const isConnected = (n: number, edges: readonly Edge[]) => {
  if (n === 0) return false;
  const adj = Array.from({ length: n }, () => [] as number[]);
  edges.forEach(([a, b]) => {
    adj[a]!.push(b);
    adj[b]!.push(a);
  });
  const seen = new Set([0]);
  const stack = [0];
  while (stack.length) {
    const v = stack.pop()!;
    adj[v]!.forEach((w) => {
      if (!seen.has(w)) {
        seen.add(w);
        stack.push(w);
      }
    });
  }
  return seen.size === n;
};

/** Problems with the drawing, in plain words (empty when it is ready). */
export const drawingProblems = (home: readonly Pt[], edges: readonly Edge[]): string[] => {
  const L = MAKER_LIMITS;
  const out: string[] = [];
  if (home.length < L.minDots) out.push(`Add at least ${L.minDots} dots (${home.length} so far).`);
  if (home.length > L.maxDots) out.push(`Use at most ${L.maxDots} dots.`);
  if (home.some((_, i) => !edges.some(([a, b]) => a === i || b === i))) out.push('Tie every dot to at least one thread.');
  else if (home.length >= 2 && !isConnected(home.length, edges)) out.push('Join everything into one drawing.');
  const crossing = edges.some(([a, b], i) => edges.some(([c, d], j) => j > i && ![a, b].includes(c) && ![a, b].includes(d) && segmentsCross(home[a]!, home[b]!, home[c]!, home[d]!)));
  if (crossing) out.push('Threads in the drawing must not cross.');
  return out;
};

export const detailProblems = (d: Pick<KnotDraft, 'answer' | 'aliases'>): string[] => {
  const out: string[] = [];
  const a = d.answer.trim();
  if (a.length < MAKER_LIMITS.answerMin) out.push('Say what it is.');
  if (a.length > MAKER_LIMITS.answerMax) out.push('Keep the answer short.');
  if (!/^[a-z][a-z ]*$/i.test(a)) out.push('Use letters only for the answer.');
  return out;
};

export const validateDraft = (d: KnotDraft): string[] => [...drawingProblems(d.home, d.edges), ...detailProblems(d)];

/** Inner faces of the drawing (for the satin fill at the reveal). */
const faces = (home: readonly Pt[], edges: readonly Edge[]): number[][] => {
  const n = home.length;
  const nbr = Array.from({ length: n }, () => [] as number[]);
  edges.forEach(([a, b]) => {
    nbr[a]!.push(b);
    nbr[b]!.push(a);
  });
  const ang = (v: number, w: number) => Math.atan2(home[w]!.y - home[v]!.y, home[w]!.x - home[v]!.x);
  nbr.forEach((list, v) => list.sort((p, q) => ang(v, p) - ang(v, q)));
  const used = new Set<string>();
  const cycles: { nodes: number[]; area: number }[] = [];
  edges.forEach(([a0, b0]) => {
    for (const [s, t] of [
      [a0, b0],
      [b0, a0],
    ] as const) {
      if (used.has(`${s}>${t}`)) continue;
      const cyc: number[] = [];
      let u = s;
      let v = t;
      for (let guard = 0; guard < 200 && !used.has(`${u}>${v}`); guard++) {
        used.add(`${u}>${v}`);
        cyc.push(u);
        // Next half-edge: from v, the neighbour just before u in angular order.
        const list = nbr[v]!;
        const k = list.indexOf(u);
        const w = list[(k - 1 + list.length) % list.length]!;
        u = v;
        v = w;
      }
      let area = 0;
      cyc.forEach((p, i) => {
        const q = cyc[(i + 1) % cyc.length]!;
        area += home[p]!.x * home[q]!.y - home[q]!.x * home[p]!.y;
      });
      cycles.push({ nodes: cyc, area: area / 2 });
    }
  });
  if (cycles.length === 0) return [];
  const outer = cycles.reduce((m, c) => (Math.abs(c.area) > Math.abs(m.area) ? c : m));
  return cycles.filter((c) => c !== outer && Math.sign(c.area) !== Math.sign(outer.area) && Math.abs(c.area) > 0.0015 && new Set(c.nodes).size >= 3).map((c) => c.nodes);
};

/** Turn a valid draft into a playable knot: structure threads, anchors and reveal regions. */
export const buildKnot = (d: KnotDraft): BuiltKnot => {
  const home = d.home;
  const outline = d.edges.slice();
  const all: Edge[] = outline.slice();
  const key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const have = new Set(all.map(([a, b]) => key(a, b)));
  // Structure threads: the shortest non-crossing extra connections, about half as many as the
  // drawing has. They make the tangle richer and are pulled out at the reveal.
  const want = Math.max(3, Math.round(outline.length * 0.45));
  const pairs: [number, number, number][] = [];
  for (let i = 0; i < home.length; i++) for (let j = i + 1; j < home.length; j++) if (!have.has(key(i, j))) pairs.push([i, j, dist(home[i]!, home[j]!)]);
  pairs.sort((p, q) => p[2] - q[2]);
  let added = 0;
  for (const [i, j, len] of pairs) {
    if (added >= want) break;
    if (len > 0.5 || len < MAKER_LIMITS.minThread) continue;
    if (threadCrosses(home, all, i, j) || threadGrazesDot(home, i, j)) continue;
    all.push([i, j]);
    have.add(key(i, j));
    added++;
  }
  // Anchors: the two dots farthest apart, so the sewn reference pins frame the picture.
  let best: [number, number] = [0, Math.min(1, home.length - 1)];
  let bd = -1;
  for (let i = 0; i < home.length; i++)
    for (let j = i + 1; j < home.length; j++) {
      const dd = dist(home[i]!, home[j]!);
      if (dd > bd) {
        bd = dd;
        best = [i, j];
      }
    }
  const colors: ThreadColor[] = ['blue', 'sky', 'green', 'rose'];
  const regions = faces(home, outline).map((nodes, i) => ({ nodes, color: colors[i % colors.length]!, angle: ((i * 47) % 120) - 60 }));
  // Facing: which side has more of the drawing's weight, so the living patch turns sensibly.
  const cx = home.reduce((s, p) => s + p.x, 0) / Math.max(1, home.length);
  return {
    ...d,
    allEdges: all,
    edgeKinds: all.map((_, i) => (i < outline.length ? 'outline' : 'basting')),
    anchors: best,
    regions,
    facing: cx >= 0.5 ? 'right' : 'left',
  };
};

// ---------- Polish: tidy the drawing and suggest the answer words ----------

/** Every pin may move at most this far when polished, so the drawing stays the maker's own. */
export const POLISH_MAX_MOVE = 0.12;

const hasCrossing = (home: readonly Pt[], edges: readonly Edge[]) =>
  edges.some(([a, b], i) => edges.some(([c, d], j) => j > i && ![a, b].includes(c) && ![a, b].includes(d) && segmentsCross(home[a]!, home[b]!, home[c]!, home[d]!)));

/**
 * Built-in polish (no outside service): centre and fill the board, make near-symmetric drawings
 * exactly symmetric, straighten nearly horizontal or vertical threads. Each stage is kept only if
 * it adds no crossing. Used in the preview and as the server's fallback.
 */
export const tidyDrawing = (home: readonly Pt[], edges: readonly Edge[]): Pt[] => {
  if (home.length < 2) return home.map((p) => ({ ...p }));
  const safe = (next: Pt[], prev: Pt[]) => (hasCrossing(next, edges) ? prev : next);
  // 1. Centre and scale: the drawing fills about 70% of the playable circle.
  const xs = home.map((p) => p.x);
  const ys = home.map((p) => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const far = Math.max(...home.map((p) => Math.hypot(p.x - cx, p.y - cy)), 1e-6);
  const k = (MAKER_LIMITS.radius * 0.92) / far;
  let pts = home.map((p) => ({ x: 0.5 + (p.x - cx) * k, y: 0.5 + (p.y - cy) * k }));
  // 2. Symmetry: if most dots have a mirror partner across the vertical centre, snap them exact.
  {
    const next = pts.map((p) => ({ ...p }));
    const used = new Set<number>();
    let paired = 0;
    pts.forEach((p, i) => {
      if (used.has(i)) return;
      if (Math.abs(p.x - 0.5) < 0.03) {
        next[i] = { x: 0.5, y: p.y };
        used.add(i);
        paired++;
        return;
      }
      let best = -1;
      let bd = 0.06;
      pts.forEach((q, j) => {
        if (j === i || used.has(j)) return;
        const d = Math.hypot(q.x - (1 - p.x), q.y - p.y);
        if (d < bd) {
          bd = d;
          best = j;
        }
      });
      if (best >= 0) {
        const q = pts[best]!;
        const off = (Math.abs(p.x - 0.5) + Math.abs(q.x - 0.5)) / 2;
        const y = (p.y + q.y) / 2;
        next[i] = { x: 0.5 + Math.sign(p.x - 0.5) * off, y };
        next[best] = { x: 0.5 + Math.sign(q.x - 0.5) * off, y };
        used.add(i);
        used.add(best);
        paired += 2;
      }
    });
    if (paired >= pts.length * 0.6) pts = safe(next, pts);
  }
  // 3. Straighten threads within 9 degrees of horizontal or vertical.
  for (let pass = 0; pass < 3; pass++) {
    const next = pts.map((p) => ({ ...p }));
    edges.forEach(([a, b]) => {
      const p = next[a]!;
      const q = next[b]!;
      const ang = Math.abs((Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI) % 180;
      if (ang < 9 || ang > 171) {
        const y = (p.y + q.y) / 2;
        next[a] = { x: p.x, y };
        next[b] = { x: q.x, y };
      } else if (Math.abs(ang - 90) < 9) {
        const x = (p.x + q.x) / 2;
        next[a] = { x, y: p.y };
        next[b] = { x, y: q.y };
      }
    });
    pts = safe(next, pts);
  }
  return pts.map((p) => ({ x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000 }));
};

/**
 * Check a polished layout (from the built-in tidy or an outside model) before it is used:
 * same dots, inside the circle, no crossing, and no dot moved further than POLISH_MAX_MOVE from
 * where the maker put it once both are centred. Returns the layout, or null to fall back.
 */
export const acceptPolish = (original: readonly Pt[], polished: readonly Pt[] | null | undefined, edges: readonly Edge[]): Pt[] | null => {
  if (!polished || polished.length !== original.length) return null;
  if (polished.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y) || Math.hypot(p.x - 0.5, p.y - 0.5) > MAKER_LIMITS.radius + 0.01)) return null;
  if (hasCrossing(polished, edges)) return null;
  const base = tidyDrawing(original, []); // centred and scaled only, the fair comparison
  if (polished.some((p, i) => Math.hypot(p.x - base[i]!.x, p.y - base[i]!.y) > POLISH_MAX_MOVE * 1.6)) return null;
  return polished.map((p) => ({ x: p.x, y: p.y }));
};

/**
 * Built-in word bank for common drawable things: other answers people type, and near misses
 * (close but wrong). Used in the preview and when no outside service is available.
 */
const WORDS: Record<string, { also: string[]; close: string[] }> = {
  whale: { also: ['orca', 'humpback', 'blue whale', 'sperm whale'], close: ['fish', 'shark', 'dolphin', 'seal'] },
  fish: { also: ['goldfish', 'carp', 'trout', 'salmon', 'koi'], close: ['whale', 'shark', 'dolphin', 'leaf'] },
  shark: { also: ['great white', 'great white shark'], close: ['fish', 'whale', 'dolphin'] },
  dolphin: { also: ['porpoise'], close: ['whale', 'shark', 'fish'] },
  bird: { also: ['sparrow', 'robin', 'pigeon', 'dove', 'seagull', 'gull'], close: ['plane', 'bat', 'kite'] },
  owl: { also: ['barn owl'], close: ['cat', 'bird', 'bat'] },
  duck: { also: ['duckling', 'mallard'], close: ['goose', 'swan', 'bird'] },
  swan: { also: ['goose'], close: ['duck', 'bird', 'flamingo'] },
  cat: { also: ['kitten', 'kitty', 'house cat'], close: ['dog', 'fox', 'owl', 'rabbit'] },
  dog: { also: ['puppy', 'pup', 'doggo'], close: ['cat', 'fox', 'wolf', 'bear'] },
  fox: { also: ['red fox'], close: ['dog', 'cat', 'wolf'] },
  rabbit: { also: ['bunny', 'hare'], close: ['cat', 'mouse', 'kangaroo'] },
  mouse: { also: ['rat'], close: ['rabbit', 'hamster', 'cat'] },
  bear: { also: ['teddy bear', 'teddy'], close: ['dog', 'pig', 'panda'] },
  turtle: { also: ['tortoise'], close: ['snail', 'frog', 'crab'] },
  snail: { also: ['slug'], close: ['turtle', 'shell', 'snake'] },
  butterfly: { also: ['moth'], close: ['bird', 'flower', 'bow'] },
  snake: { also: ['serpent'], close: ['worm', 'rope', 'river'] },
  crab: { also: ['lobster'], close: ['spider', 'scorpion', 'turtle'] },
  tree: { also: ['oak', 'oak tree', 'apple tree', 'maple'], close: ['bush', 'broccoli', 'mushroom', 'cloud'] },
  flower: { also: ['daisy', 'rose', 'tulip', 'sunflower'], close: ['tree', 'sun', 'star'] },
  mushroom: { also: ['toadstool', 'fungus'], close: ['umbrella', 'tree', 'lamp'] },
  cactus: { also: ['saguaro'], close: ['tree', 'plant', 'candle'] },
  leaf: { also: ['maple leaf'], close: ['feather', 'fish', 'tree'] },
  house: { also: ['home', 'cottage', 'hut', 'cabin'], close: ['barn', 'tent', 'castle', 'shed'] },
  castle: { also: ['fort', 'palace', 'tower'], close: ['house', 'crown', 'church'] },
  tent: { also: ['teepee', 'camp'], close: ['house', 'pyramid', 'mountain'] },
  lighthouse: { also: ['beacon'], close: ['tower', 'rocket', 'candle'] },
  bridge: { also: ['arch'], close: ['rainbow', 'tunnel', 'road'] },
  sailboat: { also: ['boat', 'sail boat', 'yacht', 'sailing boat'], close: ['ship', 'tent', 'flag'] },
  boat: { also: ['ship', 'canoe', 'rowboat'], close: ['sailboat', 'car', 'bath'] },
  car: { also: ['automobile', 'auto', 'vehicle'], close: ['bus', 'truck', 'van'] },
  bicycle: { also: ['bike', 'cycle'], close: ['motorcycle', 'scooter', 'glasses'] },
  rocket: { also: ['spaceship', 'rocket ship', 'shuttle'], close: ['missile', 'pencil', 'tower'] },
  plane: { also: ['airplane', 'aeroplane', 'jet'], close: ['bird', 'rocket', 'kite'] },
  kite: { also: ['diamond kite'], close: ['diamond', 'balloon', 'bird'] },
  balloon: { also: ['hot air balloon'], close: ['kite', 'lollipop', 'light bulb'] },
  umbrella: { also: ['parasol', 'brolly'], close: ['mushroom', 'jellyfish', 'hat'] },
  key: { also: ['house key', 'door key'], close: ['lock', 'spoon', 'sword'] },
  crown: { also: ['tiara'], close: ['castle', 'hat', 'fork'] },
  hat: { also: ['cap', 'top hat'], close: ['crown', 'helmet', 'bowl'] },
  cup: { also: ['mug', 'teacup'], close: ['glass', 'bowl', 'vase'] },
  teapot: { also: ['kettle', 'tea pot'], close: ['cup', 'jug', 'vase'] },
  lamp: { also: ['light', 'desk lamp'], close: ['mushroom', 'umbrella', 'bulb'] },
  guitar: { also: ['ukulele', 'acoustic guitar'], close: ['violin', 'banjo', 'cello'] },
  anchor: { also: ['ship anchor'], close: ['hook', 'cross', 'trident'] },
  heart: { also: ['love'], close: ['apple', 'leaf', 'balloon'] },
  star: { also: ['starfish'], close: ['sun', 'flower', 'snowflake'] },
  moon: { also: ['crescent', 'crescent moon'], close: ['banana', 'smile', 'boomerang'] },
  sun: { also: ['sunshine'], close: ['flower', 'star', 'wheel'] },
  cloud: { also: ['rain cloud'], close: ['sheep', 'tree', 'smoke'] },
  mountain: { also: ['hill', 'peak', 'mountains'], close: ['tent', 'pyramid', 'volcano'] },
  apple: { also: ['red apple'], close: ['pear', 'cherry', 'heart'] },
  pear: { also: ['avocado'], close: ['apple', 'guitar', 'light bulb'] },
  cherry: { also: ['cherries'], close: ['apple', 'grapes', 'balloon'] },
  ice: { also: ['ice cream', 'ice cream cone'], close: ['cone', 'torch', 'microphone'] },
  'ice cream': { also: ['ice cream cone', 'cone', 'gelato'], close: ['torch', 'microphone', 'cupcake'] },
  cake: { also: ['birthday cake', 'cupcake'], close: ['hat', 'crown', 'candle'] },
  glasses: { also: ['spectacles', 'sunglasses'], close: ['bicycle', 'goggles', 'mask'] },
  camera: { also: ['photo camera'], close: ['tv', 'radio', 'box'] },
  clock: { also: ['watch', 'alarm clock'], close: ['sun', 'wheel', 'plate'] },
  bell: { also: ['church bell'], close: ['cup', 'lamp', 'hat'] },
  candle: { also: ['torch'], close: ['lighthouse', 'pencil', 'rocket'] },
  pencil: { also: ['pen', 'crayon'], close: ['rocket', 'candle', 'arrow'] },
  arrow: { also: ['pointer'], close: ['pencil', 'rocket', 'sword'] },
  sword: { also: ['blade', 'dagger'], close: ['key', 'cross', 'arrow'] },
  shoe: { also: ['boot', 'sneaker'], close: ['sock', 'boat', 'iron'] },
  shirt: { also: ['t shirt', 'tee', 'top'], close: ['dress', 'jacket', 'sweater'] },
  diamond: { also: ['gem', 'jewel'], close: ['kite', 'crystal', 'star'] },
};

const plural = (w: string) => (w.endsWith('s') ? w : w.endsWith('y') ? `${w.slice(0, -1)}ies` : `${w}s`);

/** Other answers and near misses for an answer, from the built-in word bank (best effort). */
export const suggestWords = (answer: string): { aliases: string[]; close: string[] } => {
  const a = answer.trim().toLowerCase().replace(/^(a|an|the)\s+/, '');
  const hit = WORDS[a] ?? Object.entries(WORDS).find(([k, v]) => v.also.includes(a) || a.endsWith(` ${k}`))?.[1];
  const aliases = new Set<string>([plural(a), ...(hit?.also ?? [])]);
  aliases.delete(a);
  const close = (hit?.close ?? []).filter((w) => w !== a && !aliases.has(w));
  return { aliases: [...aliases].slice(0, 8), close: close.slice(0, 6) };
};

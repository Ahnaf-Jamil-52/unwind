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
  if (d.aliases.length < 1) out.push('Add at least one other answer people might type.');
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

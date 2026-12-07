// Scrambler and silhouettes, shared by the server (daily knots) and the local preview.

import { countCrossings, type Pt } from './geometry';
import type { SeedKnot } from './knots';

export const mulberry32 = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** How far a free pin starts from its home (board units; the drawing spans about 0.8). */
export const START_NEAR = 0.17;
export const START_FAR = 0.33;
/** Free pins start inside this radius of the board centre. */
const START_DISC = 0.42;

/**
 * Seconds on the clock for a knot: 45 plus 5 per pin to place, so 7 pins get 80s and 18 get 135s.
 * The clock starts at the first touch and pauses while menus are open (revised 2026-12-07).
 */
export const songSecondsFor = (knot: Pick<SeedKnot, 'home' | 'anchors'>): number =>
  Math.max(70, Math.min(140, 45 + 5 * (knot.home.length - knot.anchors.length)));

/**
 * A local tangle (revised 2026-12-07). Every free pin starts a moderate distance from its own home
 * (START_NEAR..START_FAR) in a random direction, then pins are nudged until the crossing count lands in
 * the band. The tangle keeps the drawing's rough mass (a tall rocket makes a tall tangle) but never its
 * outline, and no pin has to cross the whole hoop. Before this, every knot started as the same ring.
 */
export const scrambleKnot = (
  knot: SeedKnot,
  seed: number,
  band: [number, number] = [20, 30]
): Pt[] => {
  const r = mulberry32(seed);
  const anchors = new Set(knot.anchors);
  const free = knot.home.map((_, i) => i).filter((i) => !anchors.has(i));
  const inDisc = (p: Pt) => Math.hypot(p.x - 0.5, p.y - 0.5) <= START_DISC;
  /** A spot START_NEAR..START_FAR from the pin's home, inside the disc. */
  const sample = (id: number): Pt => {
    const h = knot.home[id]!;
    for (let k = 0; k < 40; k++) {
      const a = r() * Math.PI * 2;
      const d = START_NEAR + r() * (START_FAR - START_NEAR);
      const p = { x: h.x + Math.cos(a) * d, y: h.y + Math.sin(a) * d };
      if (inDisc(p)) return p;
    }
    // Homes near the rim: head inward instead.
    const a = Math.atan2(0.5 - h.y, 0.5 - h.x) + (r() - 0.5) * 1.2;
    const d = START_NEAR + r() * (START_FAR - START_NEAR) * 0.5;
    return { x: h.x + Math.cos(a) * d, y: h.y + Math.sin(a) * d };
  };
  // A free pin starting on top of another pin (often a sewn anchor) is hard to pick up.
  const crowdedPin = (l: Pt[], id: number) => {
    let n = 0;
    for (let j = 0; j < l.length; j++)
      if (j !== id && Math.hypot(l[id]!.x - l[j]!.x, l[id]!.y - l[j]!.y) < 0.075) n++;
    return n;
  };
  const crowded = (l: Pt[]) => free.reduce((n, id) => n + crowdedPin(l, id), 0);
  const off = (l: Pt[]) => {
    const c = countCrossings(l, knot.edges);
    return (c < band[0] ? band[0] - c : c > band[1] ? c - band[1] : 0) + crowded(l) * 30;
  };
  const layout: Pt[] = knot.home.map((p) => ({ ...p }));
  free.forEach((id) => (layout[id] = sample(id)));
  let cost = off(layout);
  // Re-place one pin at a time; keep the move when it is no worse. Dense drawings may stay a little
  // above the band and sparse ones a little below: the cost only gets closer.
  for (let step = 0; step < 900 && cost > 0 && free.length; step++) {
    const id = free[Math.floor(r() * free.length)]!;
    const before = layout[id]!;
    layout[id] = sample(id);
    const next = off(layout);
    if (next > cost) layout[id] = before;
    else cost = next;
  }
  return layout;
};

/** Drop the least important vertices until every remaining one matters more than tol (Visvalingam). */
export const simplify = (pts: Pt[], tol: number): Pt[] => {
  const out = pts.slice();
  const area = (a: Pt, b: Pt, c: Pt) =>
    Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
  while (out.length > 4) {
    let best = -1;
    let bestA = Infinity;
    for (let i = 0; i < out.length; i++) {
      const a = area(
        out[(i - 1 + out.length) % out.length]!,
        out[i]!,
        out[(i + 1) % out.length]!
      );
      if (a < bestA) {
        bestA = a;
        best = i;
      }
    }
    if (bestA > tol * tol) break;
    out.splice(best, 1);
  }
  return out;
};

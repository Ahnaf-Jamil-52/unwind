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

/**
 * Pins on a circle, starting from their angular order around the drawing (almost untangled),
 * then random swaps until the crossing count lands in the target band (plan.md section 4.9).
 */
export const scrambleKnot = (
  knot: SeedKnot,
  seed: number,
  band: [number, number] = [20, 30]
): Pt[] => {
  const r = mulberry32(seed);
  const anchors = new Set(knot.anchors);
  const free = knot.home.map((_, i) => i).filter((i) => !anchors.has(i));
  const n = free.length;
  const order = free
    .map((i) => ({
      i,
      a: Math.atan2(knot.home[i]!.y - 0.5, knot.home[i]!.x - 0.5),
    }))
    .sort((a, b) => a.a - b.a)
    .map((o) => o.i);
  const place = (ord: number[]): Pt[] => {
    const out: Pt[] = knot.home.map((p) => ({ ...p }));
    ord.forEach((id, k) => {
      const ang = (k / n) * Math.PI * 2 - Math.PI / 2;
      const wobble = ((id * 9301 + seed) % 100) / 100 - 0.5;
      out[id] = {
        x: 0.5 + Math.cos(ang) * (0.33 + wobble * 0.03),
        y: 0.5 + Math.sin(ang) * (0.33 + wobble * 0.03),
      };
    });
    return out;
  };
  // A movable pin starting near its home would sew itself in before the player touches it.
  const nearHome = (l: Pt[]) =>
    free.filter(
      (id) =>
        Math.hypot(l[id]!.x - knot.home[id]!.x, l[id]!.y - knot.home[id]!.y) <
        0.18
    ).length;
  // A free pin starting on top of another pin (often a sewn anchor) is hard to pick up.
  const crowded = (l: Pt[]) => {
    let n = 0;
    for (const id of free)
      for (let j = 0; j < l.length; j++)
        if (j !== id && Math.hypot(l[id]!.x - l[j]!.x, l[id]!.y - l[j]!.y) < 0.07) n++;
    return n;
  };
  // Random swaps until the count lands in the band with no pin near home or crowded. A swap is kept
  // when it does not make things worse (dense drawings can start above the band and only get close).
  const off = (l: Pt[], c: number) =>
    (c < band[0] ? band[0] - c : c > band[1] ? c - band[1] : 0) +
    nearHome(l) * 50 +
    crowded(l) * 30;
  let layout = place(order);
  let cost = off(layout, countCrossings(layout, knot.edges));
  for (let step = 0; step < 800 && cost > 0; step++) {
    const i = Math.floor(r() * n);
    const j = Math.floor(r() * n);
    if (order[i] === undefined || order[j] === undefined || i === j) continue;
    [order[i], order[j]] = [order[j]!, order[i]!];
    const next = place(order);
    const c = countCrossings(next, knot.edges);
    const nc = off(next, c);
    if (nc > cost) {
      [order[i], order[j]] = [order[j]!, order[i]!];
      continue;
    }
    layout = next;
    cost = nc;
  }
  // Last resort if swaps could not clear every pin from its home.
  free.forEach((id) => {
    const h = knot.home[id]!;
    for (
      let k = 0;
      k < 6 && Math.hypot(layout[id]!.x - h.x, layout[id]!.y - h.y) < 0.18;
      k++
    ) {
      const p = layout[id]!;
      const a = Math.atan2(p.y - 0.5, p.x - 0.5) + Math.PI / 3;
      const r = Math.hypot(p.x - 0.5, p.y - 0.5) || 0.33;
      layout[id] = { x: 0.5 + Math.cos(a) * r, y: 0.5 + Math.sin(a) * r };
    }
  });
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

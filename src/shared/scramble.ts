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
export const scrambleKnot = (knot: SeedKnot, seed: number, band: [number, number] = [34, 52]): Pt[] => {
  const r = mulberry32(seed);
  const anchors = new Set(knot.anchors);
  const free = knot.home.map((_, i) => i).filter((i) => !anchors.has(i));
  const n = free.length;
  const order = free
    .map((i) => ({ i, a: Math.atan2(knot.home[i]!.y - 0.5, knot.home[i]!.x - 0.5) }))
    .sort((a, b) => a.a - b.a)
    .map((o) => o.i);
  const place = (ord: number[]): Pt[] => {
    const out: Pt[] = knot.home.map((p) => ({ ...p }));
    ord.forEach((id, k) => {
      const ang = (k / n) * Math.PI * 2 - Math.PI / 2;
      const wobble = ((id * 9301 + seed) % 100) / 100 - 0.5;
      out[id] = { x: 0.5 + Math.cos(ang) * (0.33 + wobble * 0.03), y: 0.5 + Math.sin(ang) * (0.33 + wobble * 0.03) };
    });
    return out;
  };
  let layout = place(order);
  let count = countCrossings(layout, knot.edges);
  for (let step = 0; step < 400 && count < band[0]; step++) {
    const i = Math.floor(r() * n);
    const j = Math.floor(r() * n);
    if (order[i] === undefined || order[j] === undefined) continue;
    if (i === j) continue;
    [order[i], order[j]] = [order[j]!, order[i]!];
    const next = place(order);
    const c = countCrossings(next, knot.edges);
    if (c > band[1]) {
      [order[i], order[j]] = [order[j]!, order[i]!];
      continue;
    }
    layout = next;
    count = c;
  }
  // No movable pin may start near its home: it would sew itself in before the player touches it.
  free.forEach((id) => {
    const h = knot.home[id]!;
    for (let k = 0; k < 6 && Math.hypot(layout[id]!.x - h.x, layout[id]!.y - h.y) < 0.14; k++) {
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
  const area = (a: Pt, b: Pt, c: Pt) => Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
  while (out.length > 4) {
    let best = -1;
    let bestA = Infinity;
    for (let i = 0; i < out.length; i++) {
      const a = area(out[(i - 1 + out.length) % out.length]!, out[i]!, out[(i + 1) % out.length]!);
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

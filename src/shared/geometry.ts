// Knot geometry shared by client (live feedback) and server (verification).
// Draft by Shawki for the UI; owner going forward: Ahnaf (plan.md section 9).

export type Pt = { x: number; y: number };
export type Edge = readonly [number, number];

/** A pin dropped this close to its true place is pulled in and sewn (locked). Client and server. */
export const LOCK = 0.075;

const EPS = 1e-9;

const orient = (a: Pt, b: Pt, c: Pt): number =>
  (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/** True when segments p1p2 and p3p4 properly intersect (touching endpoints do not count). */
export const segmentsCross = (p1: Pt, p2: Pt, p3: Pt, p4: Pt): boolean => {
  const d1 = orient(p3, p4, p1);
  const d2 = orient(p3, p4, p2);
  const d3 = orient(p1, p2, p3);
  const d4 = orient(p1, p2, p4);
  return (
    ((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) &&
    ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS))
  );
};

const shareNode = (a: Edge, b: Edge): boolean =>
  a[0] === b[0] || a[0] === b[1] || a[1] === b[0] || a[1] === b[1];

/** Intersection point of two segments known to cross. */
export const crossPoint = (p1: Pt, p2: Pt, p3: Pt, p4: Pt): Pt => {
  const d = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x);
  if (Math.abs(d) < EPS) return { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
  const t = ((p1.x - p3.x) * (p3.y - p4.y) - (p1.y - p3.y) * (p3.x - p4.x)) / d;
  return { x: p1.x + t * (p2.x - p1.x), y: p1.y + t * (p2.y - p1.y) };
};

export type CrossingInfo = {
  /** Number of crossing pairs. */
  count: number;
  /** Edge indices that take part in at least one crossing. */
  crossedEdges: Set<number>;
  /** Pairs of edge indices that cross, as "i:j" with i < j. */
  pairs: Set<string>;
};

export const analyzeCrossings = (nodes: readonly Pt[], edges: readonly Edge[]): CrossingInfo => {
  const crossedEdges = new Set<number>();
  const pairs = new Set<string>();
  for (let i = 0; i < edges.length; i++) {
    const a = edges[i]!;
    for (let j = i + 1; j < edges.length; j++) {
      const b = edges[j]!;
      if (shareNode(a, b)) continue;
      if (segmentsCross(nodes[a[0]]!, nodes[a[1]]!, nodes[b[0]]!, nodes[b[1]]!)) {
        crossedEdges.add(i);
        crossedEdges.add(j);
        pairs.add(`${i}:${j}`);
      }
    }
  }
  return { count: pairs.size, crossedEdges, pairs };
};

export const countCrossings = (nodes: readonly Pt[], edges: readonly Edge[]): number =>
  analyzeCrossings(nodes, edges).count;

/** True when none of the node's edges is crossed by any other edge. */
export const isNodeFree = (nodes: readonly Pt[], edges: readonly Edge[], id: number): boolean => {
  for (let i = 0; i < edges.length; i++) {
    const a = edges[i]!;
    if (a[0] !== id && a[1] !== id) continue;
    for (let j = 0; j < edges.length; j++) {
      if (j === i) continue;
      const b = edges[j]!;
      if (shareNode(a, b)) continue;
      if (segmentsCross(nodes[a[0]]!, nodes[a[1]]!, nodes[b[0]]!, nodes[b[1]]!)) return false;
    }
  }
  return true;
};

/** Progress p in 0..1: share of starting crossings removed. */
export const progressOf = (current: number, start: number): number =>
  start <= 0 ? 1 : Math.max(0, Math.min(1, 1 - current / start));

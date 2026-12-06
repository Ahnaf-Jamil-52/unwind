// Game state and rules for one knot. Rendering and sound subscribe to its events.

import type { EdgeKind, Imprint, KnotReveal, MoveRecord, PublicKnot } from '../../shared/api';
import { analyzeCrossings, crossPoint, isNodeFree, progressOf, type CrossingInfo, type Edge, type Pt } from '../../shared/geometry';

export type Phase = 'intro' | 'play' | 'reveal' | 'done';

export type GameEvent =
  | { type: 'grab'; id: number }
  | { type: 'release'; id: number; moved: boolean }
  | { type: 'drag'; id: number }
  | { type: 'cleared'; at: Pt; count: number }
  | { type: 'created'; at: Pt; count: number }
  | { type: 'settled'; id: number; snapped: boolean }
  | { type: 'locked'; id: number }
  | { type: 'solved' };

export type Fx =
  | { kind: 'puff'; at: Pt; born: number; seed: number }
  | { kind: 'ripple'; at: Pt; born: number }
  | { kind: 'snap'; at: Pt; born: number }
  | { kind: 'confetti'; at: Pt; born: number; seed: number }
  | { kind: 'lanterns'; born: number; seed: number };

/** Radius (normalised, from the disc center) pins are kept inside. */
export const BOARD_LIMIT = 0.455;
const SETTLE = 0.006;
/** A pin dropped this close to its true place clicks into it. */
const SNAP = 0.08;

export class KnotGame {
  readonly knot: PublicKnot;
  readonly edges: Edge[];
  readonly edgeKinds: EdgeKind[];
  readonly anchors: Set<number>;
  imprint: Imprint | null = null;
  imprintAt = 0;
  nodes: Pt[];
  homes: (Pt | null)[];
  settled: boolean[];
  lift: number[];
  crossing: CrossingInfo;
  startCrossings: number;
  drag = -1;
  hover = -1;
  moves = 0;
  moveLog: MoveRecord[] = [];
  phase: Phase = 'intro';
  reveal: KnotReveal | null = null;
  revealStart = 0;
  fx: Fx[] = [];
  reducedMotion = false;
  /** Thicker threads and ink-dark crossed threads (Settings, High contrast). */
  highContrast = false;
  setHighContrast(v: boolean): void {
    this.highContrast = v;
  }
  layoutVersion = 0;
  /** When the finished embroidery peeled off the fabric to come alive (ms), or null. */
  liftedAt: number | null = null;
  private dragStart: Pt | null = null;
  private grabOffset: Pt = { x: 0, y: 0 };
  private crossPoints = new Map<string, Pt>();
  private listeners = new Set<(e: GameEvent) => void>();
  private snapping = new Set<number>();
  private revealFrom: Pt[] = [];
  private t0 = performance.now();

  constructor(knot: PublicKnot) {
    this.knot = knot;
    this.edges = knot.edges;
    this.edgeKinds = knot.edgeKinds ?? knot.edges.map(() => 'outline');
    this.anchors = new Set(knot.anchors ?? []);
    this.nodes = knot.scrambled.map((p) => ({ ...p }));
    this.homes = this.nodes.map(() => null);
    this.settled = this.nodes.map((_, i) => this.anchors.has(i));
    this.anchors.forEach((i) => (this.homes[i] = { ...this.nodes[i]! }));
    this.lift = this.nodes.map(() => 0);
    this.crossing = analyzeCrossings(this.nodes, this.edges);
    this.startCrossings = knot.startCrossings || this.crossing.count;
    this.rememberCrossPoints();
  }

  on(fn: (e: GameEvent) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(e: GameEvent): void {
    this.listeners.forEach((l) => l(e));
  }

  /** Same measure the server scores guesses with: crossings cleared, or pins placed home. */
  get progress(): number {
    const movable = this.nodes.length - this.anchors.size;
    let placed = 0;
    this.settled.forEach((s, i) => {
      if (s && !this.anchors.has(i)) placed++;
    });
    return Math.max(progressOf(this.crossing.count, this.startCrossings), movable > 0 ? placed / movable : 0);
  }

  /** Where threads currently cross (normalised coords). */
  crossPointList(): Pt[] {
    return [...this.crossPoints.values()];
  }

  get crossings(): number {
    return this.crossing.count;
  }

  private rememberCrossPoints(): void {
    this.crossPoints.clear();
    this.crossing.pairs.forEach((key) => {
      const [i, j] = key.split(':').map(Number) as [number, number];
      const a = this.edges[i]!;
      const b = this.edges[j]!;
      this.crossPoints.set(key, crossPoint(this.nodes[a[0]]!, this.nodes[a[1]]!, this.nodes[b[0]]!, this.nodes[b[1]]!));
    });
  }

  private recompute(): void {
    const prev = this.crossing;
    const prevPoints = new Map(this.crossPoints);
    this.crossing = analyzeCrossings(this.nodes, this.edges);
    this.rememberCrossPoints();
    this.layoutVersion++;
    if (this.phase !== 'play') return;
    let cleared: Pt | null = null;
    prev.pairs.forEach((k) => {
      if (!this.crossing.pairs.has(k)) cleared = prevPoints.get(k) ?? cleared;
    });
    let created: Pt | null = null;
    this.crossing.pairs.forEach((k) => {
      if (!prev.pairs.has(k)) created = this.crossPoints.get(k) ?? created;
    });
    if (cleared) {
      this.fx.push({ kind: 'puff', at: cleared, born: performance.now(), seed: Math.random() * 1000 });
      this.emit({ type: 'cleared', at: cleared, count: this.crossing.count });
    }
    if (created) this.emit({ type: 'created', at: created, count: this.crossing.count });
    if (this.crossing.count === 0 && prev.count > 0) this.emit({ type: 'solved' });
  }

  begin(): void {
    this.phase = 'play';
    this.t0 = performance.now();
  }

  elapsedMs(): number {
    return performance.now() - this.t0;
  }

  /** Server sent a sharper silhouette of the hidden drawing. */
  setImprint(imprint: Imprint | null): void {
    if (!imprint) return;
    if (!this.imprint || imprint.level > this.imprint.level) {
      this.imprint = imprint;
      this.imprintAt = performance.now();
    }
  }

  /** Server told us where these free pins live. */
  applyHomes(list: { id: number; x: number; y: number }[]): void {
    list.forEach((h) => {
      if (h.id >= 0 && h.id < this.homes.length) this.homes[h.id] = { x: h.x, y: h.y };
    });
  }

  hitTest(p: Pt, radius: number): number {
    let best = -1;
    let bd = radius;
    this.nodes.forEach((n, i) => {
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }

  private clamp(p: Pt): Pt {
    const dx = p.x - 0.5;
    const dy = p.y - 0.5;
    const d = Math.hypot(dx, dy);
    if (d <= BOARD_LIMIT) return p;
    return { x: 0.5 + (dx / d) * BOARD_LIMIT, y: 0.5 + (dy / d) * BOARD_LIMIT };
  }

  pointerDown(p: Pt, radius: number): boolean {
    if (this.phase !== 'play') return false;
    const id = this.hitTest(p, radius);
    if (id < 0) return false;
    if (this.anchors.has(id)) {
      this.emit({ type: 'locked', id });
      return false;
    }
    this.drag = id;
    this.dragStart = { ...this.nodes[id]! };
    this.grabOffset = { x: this.nodes[id]!.x - p.x, y: this.nodes[id]!.y - p.y };
    this.emit({ type: 'grab', id });
    return true;
  }

  pointerMove(p: Pt): void {
    if (this.drag < 0) return;
    const next = this.clamp({ x: p.x + this.grabOffset.x, y: p.y + this.grabOffset.y });
    this.nodes[this.drag] = next;
    this.settled[this.drag] = false;
    this.recompute();
    this.emit({ type: 'drag', id: this.drag });
  }

  pointerUp(): void {
    if (this.drag < 0) return;
    const id = this.drag;
    const n = this.nodes[id]!;
    const moved = !!this.dragStart && Math.hypot(n.x - this.dragStart.x, n.y - this.dragStart.y) > 0.012;
    if (moved) {
      this.moves++;
      this.moveLog.push({ id, x: n.x, y: n.y, t: Math.round(this.elapsedMs()) });
    }
    this.drag = -1;
    this.dragStart = null;
    this.fx.push({ kind: 'ripple', at: { ...n }, born: performance.now() });
    this.emit({ type: 'release', id, moved });
  }

  layout(): Pt[] {
    return this.nodes.map((n) => ({ x: Math.round(n.x * 10000) / 10000, y: Math.round(n.y * 10000) / 10000 }));
  }

  startReveal(reveal: KnotReveal): void {
    this.reveal = reveal;
    this.phase = 'reveal';
    this.drag = -1;
    this.revealStart = performance.now();
    this.revealFrom = this.nodes.map((n) => ({ ...n }));
  }

  /** Seconds since the reveal began. */
  revealT(now = performance.now()): number {
    return this.phase === 'reveal' || this.phase === 'done' ? (now - this.revealStart) / 1000 : 0;
  }

  update(dtMs: number, now = performance.now()): void {
    const dt = Math.min(0.05, dtMs / 1000);
    // Pin lift springs.
    for (let i = 0; i < this.lift.length; i++) {
      const target = i === this.drag ? 1 : 0;
      this.lift[i]! += (target - this.lift[i]!) * Math.min(1, dt * 16);
    }

    if (this.phase === 'reveal' && this.reveal) {
      const t = this.revealT(now);
      const home = this.reveal.home;
      this.nodes = this.revealFrom.map((from, i) => {
        const h = home[i]!;
        const delay = Math.hypot(h.x - 0.5, h.y - 0.5) * 0.5;
        const k = Math.max(0, Math.min(1, (t - 0.15 - delay) / 0.75));
        const e = 1 - Math.pow(1 - k, 3);
        return { x: from.x + (h.x - from.x) * e, y: from.y + (h.y - from.y) * e };
      });
      this.settled = this.nodes.map(() => t > 0.9);
      if (t > 1.2) this.crossing = { count: 0, crossedEdges: new Set(), pairs: new Set() };
      if (t > 6) this.phase = 'done';
      return;
    }

    if (this.phase !== 'play') return;

    // Emergence: pins whose home we know drift home. Free pins drift gently; a pin dropped
    // near its true place clicks in. Neither ever adds a crossing.
    let moved = false;
    for (let i = 0; i < this.nodes.length; i++) {
      if (i === this.drag || this.anchors.has(i)) continue;
      const h = this.homes[i];
      if (!h) continue;
      const n = this.nodes[i]!;
      const dx = h.x - n.x;
      const dy = h.y - n.y;
      const d = Math.hypot(dx, dy);
      if (d < SETTLE) {
        if (!this.settled[i]) {
          this.nodes[i] = { ...h };
          this.settled[i] = true;
          moved = true;
          const snapped = this.snapping.has(i);
          this.snapping.delete(i);
          if (snapped) this.fx.push({ kind: 'snap', at: { ...h }, born: performance.now() });
          this.emit({ type: 'settled', id: i, snapped });
        }
        continue;
      }
      this.settled[i] = false;
      const near = d < SNAP;
      const free = isNodeFree(this.nodes, this.edges, i);
      if (!near && !free) continue;
      if (near) this.snapping.add(i);
      const rate = near ? 14 : 2.6;
      const speed = this.reducedMotion ? 1 : Math.max(0.05, d * rate) * dt;
      const step = Math.min(d, speed);
      const prev = this.nodes[i]!;
      this.nodes[i] = { x: n.x + (dx / d) * step, y: n.y + (dy / d) * step };
      // A near pin always clicks home: its true place belongs to the drawing, which has no crossings.
      const ok = near || isNodeFree(this.nodes, this.edges, i);
      if (ok) moved = true;
      else {
        this.nodes[i] = prev;
        this.snapping.delete(i);
      }
    }
    if (moved) this.recompute();
  }

  setReducedMotion(v: boolean): void {
    this.reducedMotion = v;
  }

  setLifted(at: number | null): void {
    this.liftedAt = at;
  }

  setHover(id: number): void {
    this.hover = id;
  }

  addFx(f: Fx): void {
    this.fx.push(f);
  }
}

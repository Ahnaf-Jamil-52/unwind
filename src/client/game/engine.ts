// Game state and rules for one knot. Rendering and sound subscribe to its events.
// Rules (revised 2026-12-06, plan.md 4.5c): every pin has one true home. Dragging shows warmth as you
// near it; dropping close sews it in for good; after a few misses its target flashes; a pin whose
// neighbour is sewn glides home if it is an end pin (one thread). The knot is solved when every pin is home, so the
// finished picture always matches the drawing.

import type { EdgeKind, Imprint, KnotRegion, KnotReveal, MoveRecord, PublicKnot } from '../../shared/api';
import { analyzeCrossings, crossPoint, LOCK, type CrossingInfo, type Edge, type Pt } from '../../shared/geometry';

export type Phase = 'intro' | 'play' | 'reveal' | 'done';

export type GameEvent =
  | { type: 'grab'; id: number }
  | { type: 'release'; id: number; moved: boolean; sewing: boolean }
  | { type: 'drag'; id: number }
  | { type: 'cleared'; at: Pt; count: number }
  | { type: 'created'; at: Pt; count: number }
  | { type: 'settled'; id: number; snapped: boolean }
  | { type: 'locked'; id: number }
  /** The client needs this pin's home (first grab): ask the server. */
  | { type: 'peek'; id: number }
  /** Warmth crossed into "hot" while dragging (close to home). */
  | { type: 'hot'; id: number }
  /** Rescue: after a few misses the pin's target briefly shows. */
  | { type: 'hint'; id: number }
  /** Every pin around a closed part of the drawing is sewn: it fills with satin. */
  | { type: 'shape'; index: number; filled: number; total: number }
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
/** A pin dropped this close to its true place is pulled in and sewn (locked). Same radius on the server. */
export { LOCK };
/**
 * Warmth fades to zero this far beyond the lock radius. It spans the whole board (about 0.91 across),
 * so a pin always answers hot or cold wherever it is picked up (revised 2026-12-07: no dead zone).
 */
const WARM_RANGE = 0.82;
/** How quickly a touch-dragged pin rises above the finger (share of the gap closed per move event). */
const LIFT_EASE = 0.3;
/** Misses on one pin before its target is shown briefly. */
const RESCUE_AFTER = 3;

export class KnotGame {
  readonly knot: PublicKnot;
  readonly edges: Edge[];
  readonly edgeKinds: EdgeKind[];
  readonly anchors: Set<number>;
  /** Closed parts of the drawing; each fills once every pin around it is sewn. */
  readonly regions: KnotRegion[];
  /** When each region filled (ms), or null while it is still open. */
  shapeAt: (number | null)[];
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
  /** Sewn pins: anchors from the start, then every pin that reaches home. Locked pins never move. */
  locked: boolean[];
  /** 0..1 closeness of the dragged pin to its home (0 when unknown or far). */
  warmth = 0;
  /** When each pin's rescue hint started (ms), for the renderer. */
  hintAt: (number | null)[];
  /** When each pin was last dropped or sewn (ms), for the squash and glow. */
  dropAt: (number | null)[];
  private misses: number[];
  private peeked = new Set<number>();
  /** Pins the server told to glide home (locks and cascades). */
  private autoHome = new Set<number>();
  private hot = false;

  layoutVersion = 0;
  /** When the finished embroidery peeled off the fabric to come alive (ms), or null. */
  liftedAt: number | null = null;
  private dragStart: Pt | null = null;
  private grabOffset: Pt = { x: 0, y: 0 };
  /** Where the grab offset is heading: straight above the finger on touch, so the finger never hides the pin. */
  private liftTarget: Pt = { x: 0, y: 0 };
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
    this.regions = (knot.regions ?? []).filter((r) => r.nodes.length >= 3 && r.nodes.every((i) => i >= 0 && i < knot.scrambled.length));
    this.shapeAt = this.regions.map(() => null);
    this.nodes = knot.scrambled.map((p) => ({ ...p }));
    this.homes = this.nodes.map(() => null);
    this.settled = this.nodes.map((_, i) => this.anchors.has(i));
    this.anchors.forEach((i) => (this.homes[i] = { ...this.nodes[i]! }));
    this.lift = this.nodes.map(() => 0);
    this.locked = this.nodes.map((_, i) => this.anchors.has(i));
    this.hintAt = this.nodes.map(() => null);
    this.misses = this.nodes.map(() => 0);
    this.dropAt = this.nodes.map(() => null);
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

  /** Share of movable pins sewn home: the picture you have uncovered. */
  get progress(): number {
    const movable = this.nodes.length - this.anchors.size;
    let placed = 0;
    this.locked.forEach((l, i) => {
      if (l && !this.anchors.has(i)) placed++;
    });
    return movable > 0 ? placed / movable : 1;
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
  }

  /** Fill every closed part whose pins are all sewn (once each). */
  private checkShapes(): void {
    const now = performance.now();
    const total = this.regions.length;
    this.regions.forEach((r, k) => {
      if (this.shapeAt[k] !== null || !r.nodes.every((i) => this.locked[i])) return;
      this.shapeAt[k] = now;
      this.emit({ type: 'shape', index: k, filled: this.shapeAt.filter((t) => t !== null).length, total });
    });
  }

  private checkSolved(): void {
    if (this.phase === 'play' && this.locked.every(Boolean)) this.emit({ type: 'solved' });
  }

  begin(): void {
    this.phase = 'play';
    this.t0 = performance.now();
  }

  elapsedMs(): number {
    return performance.now() - this.t0;
  }

  /** The silhouette was retired (it gave the picture away); kept as a no-op for older servers. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  setImprint(_imprint: Imprint | null): void {}

  /**
   * Homes from the server. auto = glide home and sew in (a lock the server confirmed, or a cascade:
   * every neighbour already sewn). Otherwise the home only powers the warmth guide.
   */
  applyHomes(list: { id: number; x: number; y: number }[], auto = false): void {
    list.forEach((h) => {
      if (h.id < 0 || h.id >= this.homes.length) return;
      this.homes[h.id] = { x: h.x, y: h.y };
      if (auto && !this.locked[h.id] && h.id !== this.drag) {
        this.autoHome.add(h.id);
        this.snapping.add(h.id);
      }
    });
  }

  /**
   * The pin under a point. Free pins win over sewn ones within the radius, so a free pin resting
   * next to (or on top of) a sewn pin can always be picked up.
   */
  hitTest(p: Pt, radius: number, preferFree = true): number {
    let best = -1;
    let bd = radius;
    let free = -1;
    let fd = radius;
    this.nodes.forEach((n, i) => {
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d < bd) {
        bd = d;
        best = i;
      }
      if (!this.locked[i] && d < fd) {
        fd = d;
        free = i;
      }
    });
    return preferFree && free >= 0 ? free : best;
  }

  private clamp(p: Pt): Pt {
    const dx = p.x - 0.5;
    const dy = p.y - 0.5;
    const d = Math.hypot(dx, dy);
    if (d <= BOARD_LIMIT) return p;
    return { x: 0.5 + (dx / d) * BOARD_LIMIT, y: 0.5 + (dy / d) * BOARD_LIMIT };
  }

  /** lift: on touch, how far (board units) the pin floats above the finger while dragged. */
  pointerDown(p: Pt, radius: number, lift = 0): boolean {
    if (this.phase !== 'play') return false;
    const id = this.hitTest(p, radius);
    if (id < 0) return false;
    if (this.locked[id]) {
      this.emit({ type: 'locked', id });
      return false;
    }
    this.drag = id;
    this.warmth = 0;
    this.hot = false;
    if (!this.homes[id] && !this.peeked.has(id)) {
      this.peeked.add(id);
      this.emit({ type: 'peek', id });
    }
    this.dragStart = { ...this.nodes[id]! };
    this.grabOffset = { x: this.nodes[id]!.x - p.x, y: this.nodes[id]!.y - p.y };
    this.liftTarget = lift > 0 ? { x: 0, y: -lift } : { ...this.grabOffset };
    this.emit({ type: 'grab', id });
    return true;
  }

  pointerMove(p: Pt): void {
    if (this.drag < 0) return;
    // Ease the offset toward its target: the pin rises smoothly instead of jumping.
    this.grabOffset = {
      x: this.grabOffset.x + (this.liftTarget.x - this.grabOffset.x) * LIFT_EASE,
      y: this.grabOffset.y + (this.liftTarget.y - this.grabOffset.y) * LIFT_EASE,
    };
    const next = this.clamp({ x: p.x + this.grabOffset.x, y: p.y + this.grabOffset.y });
    this.nodes[this.drag] = next;
    this.settled[this.drag] = false;
    const h = this.homes[this.drag];
    if (h) {
      const d = Math.hypot(next.x - h.x, next.y - h.y);
      this.warmth = Math.max(0, Math.min(1, 1 - (d - LOCK) / WARM_RANGE));
      const hotNow = d < LOCK * 1.25;
      if (hotNow && !this.hot) this.emit({ type: 'hot', id: this.drag });
      this.hot = hotNow;
    }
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
    this.warmth = 0;
    this.hot = false;
    this.fx.push({ kind: 'ripple', at: { ...n }, born: performance.now() });
    this.dropAt[id] = performance.now();
    const h = this.homes[id];
    if (h && Math.hypot(n.x - h.x, n.y - h.y) < LOCK) {
      // Close enough: pulled in and sewn.
      this.autoHome.add(id);
      this.snapping.add(id);
      this.misses[id] = 0;
    } else if (moved) {
      this.misses[id]! += 1;
      if (h && this.misses[id]! >= RESCUE_AFTER) {
        this.misses[id] = 0;
        this.hintAt[id] = performance.now();
        this.emit({ type: 'hint', id });
      }
    }
    this.emit({ type: 'release', id, moved, sewing: this.autoHome.has(id) });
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

    // Pins the game has decided are home glide in quickly and are sewn. Nothing else moves by itself.
    let moved = false;
    for (const i of [...this.autoHome]) {
      if (i === this.drag || this.locked[i]) {
        this.autoHome.delete(i);
        continue;
      }
      const h = this.homes[i];
      if (!h) continue;
      const n = this.nodes[i]!;
      const dx = h.x - n.x;
      const dy = h.y - n.y;
      const d = Math.hypot(dx, dy);
      if (d < SETTLE || this.reducedMotion) {
        this.nodes[i] = { ...h };
        this.settled[i] = true;
        this.locked[i] = true;
        this.autoHome.delete(i);
        this.snapping.delete(i);
        this.fx.push({ kind: 'snap', at: { ...h }, born: performance.now() });
        this.dropAt[i] = performance.now();
        moved = true;
        this.emit({ type: 'settled', id: i, snapped: true });
        continue;
      }
      const step = Math.min(d, Math.max(0.05, d * 14) * dt);
      this.nodes[i] = { x: n.x + (dx / d) * step, y: n.y + (dy / d) * step };
      moved = true;
    }
    if (moved) {
      this.recompute();
      this.checkShapes();
      this.checkSolved();
    }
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

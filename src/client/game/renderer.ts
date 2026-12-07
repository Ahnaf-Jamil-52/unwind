// Canvas 2D renderer for the hoop, fabric, yarn threads, pins, stitches and reveal.
// Canvas 2D (not WebGL) keeps the bundle small and is fast for ~30 threads and ~25 pins.

import type { ThreadColor } from '../../shared/api';
import type { Pt } from '../../shared/geometry';
import { satinOf, withAlpha, type Room } from '../theme/rooms';
import { shade, type Theme } from '../theme/tokens';
import type { KnotGame } from './engine';

type Hatch = { x1: number; y1: number; x2: number; y2: number; color: ThreadColor; alt: boolean; order: number };

const mulberry32 = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Satin-stitch fill lines for a polygon, at an angle, as in hand embroidery. */
export const satinLines = (poly: Pt[], angleDeg: number, gap: number, color: ThreadColor): Hatch[] => {
  const th = (angleDeg * Math.PI) / 180;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const P = poly.map((p) => ({ u: p.x * c + p.y * s, v: -p.x * s + p.y * c }));
  let vmin = Infinity;
  let vmax = -Infinity;
  P.forEach((p) => {
    vmin = Math.min(vmin, p.v);
    vmax = Math.max(vmax, p.v);
  });
  const out: Hatch[] = [];
  let k = 0;
  for (let v = vmin + gap / 2; v < vmax; v += gap, k++) {
    const xs: number[] = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[i]!;
      const b = P[(i + 1) % P.length]!;
      if ((a.v <= v && b.v > v) || (b.v <= v && a.v > v)) xs.push(a.u + ((v - a.v) * (b.u - a.u)) / (b.v - a.v));
    }
    xs.sort((m, n) => m - n);
    for (let j = 0; j + 1 < xs.length; j += 2) {
      const inset = gap * 0.35;
      const u1 = xs[j]! + inset;
      const u2 = xs[j + 1]! - inset;
      if (u2 <= u1) continue;
      out.push({ x1: u1 * c - v * s, y1: u1 * s + v * c, x2: u2 * c - v * s, y2: u2 * s + v * c, color, alt: k % 2 === 1, order: k });
    }
  }
  return out;
};

export type DrawState = {
  timerFrac: number | null; // 0..1 remaining, null when untimed
  timerUrgent: boolean;
  beatPhase: number;
};

/** Rescue hint: the struggling pin and its home glow together in the room's hint colour (used by nothing else). */
const HINT_MS = 3200;

/** Relative luminance (0 dark .. 1 light) of a hex colour. */
const lum = (hex: string) => {
  const n = parseInt(hex.slice(1, 7), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};

export class BoardRenderer {
  private ctx: CanvasRenderingContext2D;
  private size = 0;
  private dpr = 1;
  private hoopLayer: HTMLCanvasElement | null = null;
  /** Rope feel: each thread's middle is a small mass on a damped spring (verlet), in device px. */
  private ropePos: (Pt | null)[] = [];
  private ropePrev: (Pt | null)[] = [];
  /** Ambient life: a few dust motes drifting in the lamp light over the fabric. */
  private motes = Array.from({ length: 14 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.0025 + Math.random() * 0.004,
    s: 0.4 + Math.random() * 0.8,
    p: i * 1.7,
  }));
  private theme: Theme;
  private room: Room;
  private get scene(): Room {
    return this.room;
  }
  /** The fabric is dark (denim, felt at night): light marks on it. */
  private get darkPad(): boolean {
    return lum(this.room.fabric) < 0.4;
  }
  private hatch: Hatch[] = [];
  private hatchKey = '';
  /** Satin lines of each closed part filled during play, keyed by knot id and region index. */
  private shapeHatch = new Map<string, Hatch[]>();
  private edgeCrossed: boolean[] = [];
  private edgeChanged: number[] = [];
  private lastPhase = '';

  constructor(
    private canvas: HTMLCanvasElement,
    theme: Theme,
    room: Room,
  ) {
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    this.theme = theme;
    this.room = room;
  }

  setTheme(theme: Theme): void {
    if (theme.name === this.theme.name) return;
    this.theme = theme;
    this.hoopLayer = null;
  }

  setRoom(room: Room): void {
    if (room.id === this.room.id) return;
    this.room = room;
    this.hoopLayer = null;
  }

  /** A hoop ring sits outside the fabric; the song timer runs just outside it. */
  private get framed(): boolean {
    return this.room.hoop === 'wood' || this.room.hoop === 'bamboo' || this.room.hoop === 'flexi';
  }

  resize(cssSize: number): void {
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    if (Math.abs(cssSize - this.size) < 0.5 && dpr === this.dpr && this.hoopLayer) return;
    this.size = cssSize;
    this.dpr = dpr;
    this.canvas.width = Math.round(cssSize * dpr);
    this.canvas.height = Math.round(cssSize * dpr);
    this.canvas.style.width = `${cssSize}px`;
    this.canvas.style.height = `${cssSize}px`;
    this.hoopLayer = null;
  }

  // ---- geometry (device pixels) ----
  private get S(): number {
    return this.size * this.dpr;
  }
  /** Half the side of the fabric board, in device pixels. Normalised 0..1 spans the whole board. */
  private get fabricR(): number {
    return this.S * 0.44;
  }
  /** Normalised board coords (0..1) to device pixels. */
  px(p: Pt): Pt {
    const c = this.S / 2;
    const span = this.fabricR * 2;
    return { x: c + (p.x - 0.5) * span, y: c + (p.y - 0.5) * span };
  }
  /** Client (CSS) pixel offset inside the canvas to normalised coords. */
  toBoard(cssX: number, cssY: number): Pt {
    const c = this.S / 2;
    const span = this.fabricR * 2;
    return { x: (cssX * this.dpr - c) / span + 0.5, y: (cssY * this.dpr - c) / span + 0.5 };
  }
  /** Convert a CSS pixel radius to normalised units. */
  cssToBoard(r: number): number {
    return (r * this.dpr) / (this.fabricR * 2);
  }

  // ---- static hoop and fabric layer ----
  /** The room's fabric, stretched in its hoop (or loose, with a stitched or pinked edge). */
  private buildHoop(): HTMLCanvasElement {
    const S = this.S;
    const layer = document.createElement('canvas');
    layer.width = S;
    layer.height = S;
    const g = layer.getContext('2d')!;
    const room = this.room;
    const c = S / 2;
    const R = this.fabricR;
    const rnd = mulberry32(12345);
    const dark = this.darkPad;
    const d = this.dpr;

    /** The fabric's outline: a circle, or a zigzag for pinked felt. */
    const edgePath = (r: number) => {
      g.beginPath();
      if (room.hoop !== 'pinked') {
        g.arc(c, c, r, 0, Math.PI * 2);
        return;
      }
      const teeth = 72;
      for (let i = 0; i <= teeth * 2; i++) {
        const a = (i / (teeth * 2)) * Math.PI * 2;
        const rr = i % 2 === 0 ? r : r - S * 0.012;
        const x = c + Math.cos(a) * rr;
        const y = c + Math.sin(a) * rr;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
    };

    // Soft lifted shadow.
    g.save();
    g.shadowColor = room.dark ? 'rgba(0,0,0,0.55)' : 'rgba(30,25,20,0.32)';
    g.shadowBlur = S * 0.05;
    g.shadowOffsetY = S * 0.018;
    edgePath(R);
    g.fillStyle = room.fabric;
    g.fill();
    g.restore();

    // The fabric's own texture.
    g.save();
    edgePath(R);
    g.clip();
    g.fillStyle = room.fabric;
    g.fillRect(0, 0, S, S);
    const [hi, lo] = room.weave;
    const thin = Math.max(1, d * 0.7);
    switch (room.pad) {
      case 'aida': {
        // Cross-stitch cloth: an even grid of little holes.
        const step = Math.max(4, Math.round(S * 0.018));
        g.fillStyle = lo;
        for (let y = 0; y < S; y += step) g.fillRect(0, y, S, thin);
        for (let x = 0; x < S; x += step) g.fillRect(x, 0, thin, S);
        g.fillStyle = hi;
        for (let y = step / 2; y < S; y += step) for (let x = step / 2; x < S; x += step) g.fillRect(x - step * 0.22, y - step * 0.22, step * 0.44, step * 0.44);
        break;
      }
      case 'felt': {
        // Felt: no weave, a soft fuzzy speckle.
        for (let i = 0; i < 2600; i++) {
          g.fillStyle = rnd() < 0.5 ? hi : lo;
          g.globalAlpha = 0.5 + rnd() * 0.5;
          const r = (0.6 + rnd() * 1.6) * d;
          g.beginPath();
          g.arc(rnd() * S, rnd() * S, r, 0, Math.PI * 2);
          g.fill();
        }
        g.globalAlpha = 1;
        break;
      }
      case 'denim': {
        // Twill: fine diagonal ribs.
        g.lineWidth = thin;
        const step = Math.max(3, d * 3.2);
        for (let k = -S; k < S * 2; k += step) {
          g.strokeStyle = rnd() < 0.5 ? hi : lo;
          g.beginPath();
          g.moveTo(k, 0);
          g.lineTo(k - S, S);
          g.stroke();
        }
        break;
      }
      case 'quilt': {
        // Cotton with diamond quilting: dashed stitch lines, each with a soft puff of shade.
        const step = S * 0.085;
        g.lineWidth = Math.max(1, d * 1.1);
        g.setLineDash([d * 4, d * 3]);
        g.strokeStyle = lo;
        for (let k = -S; k < S * 2; k += step) {
          g.beginPath();
          g.moveTo(k, 0);
          g.lineTo(k + S, S);
          g.stroke();
          g.beginPath();
          g.moveTo(k, 0);
          g.lineTo(k - S, S);
          g.stroke();
        }
        g.setLineDash([]);
        break;
      }
      case 'satin': {
        const sheen = g.createLinearGradient(0, 0, S, S);
        sheen.addColorStop(0, 'rgba(255,255,255,0)');
        sheen.addColorStop(0.45, 'rgba(255,255,255,0.55)');
        sheen.addColorStop(0.55, 'rgba(255,255,255,0)');
        sheen.addColorStop(1, 'rgba(140,100,60,0.12)');
        g.fillStyle = sheen;
        g.fillRect(0, 0, S, S);
        break;
      }
      default: {
        // Woven linen, canvas (coarser) and muslin (finer).
        const step = Math.max(2, Math.round(d * (room.pad === 'canvas' ? 3.6 : room.pad === 'muslin' ? 1.8 : 2.4)));
        const w = room.pad === 'canvas' ? thin * 1.6 : thin;
        for (let y = 0; y < S; y += step) {
          g.fillStyle = lo;
          g.globalAlpha = 0.45 + rnd() * 0.45;
          g.fillRect(0, y, S, w);
        }
        for (let x = 0; x < S; x += step) {
          g.fillStyle = hi;
          g.globalAlpha = 0.3 + rnd() * 0.4;
          g.fillRect(x, 0, w, S);
        }
        g.globalAlpha = 1;
      }
    }
    // Gentle top light and a soft rim so the fabric reads as a slightly domed surface.
    const light = g.createRadialGradient(c - R * 0.3, c - R * 0.4, R * 0.05, c, c, R);
    light.addColorStop(0, dark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.45)');
    light.addColorStop(0.6, 'rgba(255,255,255,0)');
    light.addColorStop(1, dark ? 'rgba(0,0,0,0.28)' : 'rgba(27,34,56,0.09)');
    g.fillStyle = light;
    g.fillRect(0, 0, S, S);
    g.restore();

    switch (room.hoop) {
      case 'wood':
      case 'bamboo':
      case 'flexi': {
        // Two nested rings of an embroidery hoop, with the brass clamp at the top.
        const ringW = S * 0.026;
        const [a, b] = room.hoopColor;
        const ring = (r: number, w: number) => {
          const grad = g.createLinearGradient(c - r, c - r, c + r, c + r);
          grad.addColorStop(0, a);
          grad.addColorStop(1, b);
          g.strokeStyle = grad;
          g.lineWidth = w;
          g.beginPath();
          g.arc(c, c, r, 0, Math.PI * 2);
          g.stroke();
        };
        g.save();
        g.shadowColor = 'rgba(0,0,0,0.3)';
        g.shadowBlur = S * 0.012;
        g.shadowOffsetY = S * 0.006;
        ring(R + ringW * 0.5, ringW);
        g.restore();
        ring(R + ringW * 0.5, ringW);
        if (room.hoop !== 'flexi') {
          // Wood grain: faint arcs along the ring.
          g.save();
          g.lineWidth = Math.max(1, d * 0.6);
          for (let i = 0; i < 26; i++) {
            const a0 = rnd() * Math.PI * 2;
            g.strokeStyle = i % 2 ? 'rgba(90,50,20,0.25)' : 'rgba(255,240,210,0.25)';
            g.beginPath();
            g.arc(c, c, R + ringW * (0.15 + rnd() * 0.7), a0, a0 + 0.2 + rnd() * 0.6);
            g.stroke();
          }
          g.restore();
        }
        // The inner ring's thin edge, and a highlight.
        g.strokeStyle = 'rgba(255,255,255,0.35)';
        g.lineWidth = Math.max(1, d * 0.8);
        g.beginPath();
        g.arc(c, c, R + ringW * 0.15, Math.PI * 1.05, Math.PI * 1.65);
        g.stroke();
        g.strokeStyle = 'rgba(0,0,0,0.25)';
        g.beginPath();
        g.arc(c, c, R, 0, Math.PI * 2);
        g.stroke();
        // Clamp: two small tabs and a screw at twelve o'clock.
        const cw = S * 0.05;
        const ch = S * 0.034;
        const top = c - R - ringW - ch * 0.62;
        const brass = g.createLinearGradient(c - cw / 2, 0, c + cw / 2, 0);
        brass.addColorStop(0, '#9C7A3C');
        brass.addColorStop(0.5, '#F3D893');
        brass.addColorStop(1, '#8C6A2E');
        g.fillStyle = room.hoop === 'flexi' ? b : brass;
        this.roundRect(g, c - cw / 2, top, cw, ch, ch * 0.3);
        g.fill();
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.fillRect(c - d * 0.6, top + ch * 0.15, d * 1.2, ch * 0.7);
        break;
      }
      case 'stitched': {
        // Loose quilted fabric with a running stitch around its edge.
        g.save();
        g.setLineDash([S * 0.016, S * 0.011]);
        g.lineWidth = Math.max(1.2, d * 1.4);
        g.strokeStyle = room.hoopColor[1];
        g.beginPath();
        g.arc(c, c, R - S * 0.016, 0, Math.PI * 2);
        g.stroke();
        g.restore();
        break;
      }
      case 'pinked': {
        g.strokeStyle = 'rgba(0,0,0,0.12)';
        g.lineWidth = d;
        edgePath(R);
        g.stroke();
        break;
      }
      default: {
        // Frameless disc with a crisp edge highlight.
        g.beginPath();
        g.arc(c, c, R - d * 0.5, 0, Math.PI * 2);
        g.strokeStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.9)';
        g.lineWidth = d;
        g.stroke();
      }
    }
    return layer;
  }

  private roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  private ensureHatch(game: KnotGame): void {
    const r = game.reveal;
    if (!r) return;
    const key = `${game.knot.id}:${r.regions.length}`;
    if (key === this.hatchKey) return;
    this.hatchKey = key;
    const gap = 0.0095;
    this.hatch = r.regions.flatMap((reg) =>
      satinLines(
        reg.nodes.map((i) => r.home[i]!),
        reg.angle,
        gap,
        reg.color,
      ),
    );
  }

  // ---- frame ----
  draw(game: KnotGame, now: number, state: DrawState): void {
    const g = this.ctx;
    const S = this.S;
    if (!S) return;
    if (!this.hoopLayer) this.hoopLayer = this.buildHoop();
    g.clearRect(0, 0, S, S);
    g.drawImage(this.hoopLayer, 0, 0);

    const time = now / 1000;
    const calm = game.reducedMotion;
    if (!calm && game.phase !== 'done') this.drawAmbient(time);
    const w = Math.max(2.4 * this.dpr, S * 0.0105);
    const revealT = game.revealT(now);
    const sc = this.scene;
    const hint = this.room.hint;

    if (state.timerFrac !== null) this.drawTimer(state);

    // The fabric remembers: a soft silhouette of the hidden drawing that sharpens with progress.
    if (game.imprint && (game.phase === 'play' || (game.reveal && revealT < 1.8))) {
      const im = game.imprint;
      const grow = Math.min(1, (now - game.imprintAt) / 800);
      const level = im.level - 1 + grow;
      const fade = game.reveal ? Math.max(0, 1 - (revealT - 1.0) / 0.8) : 1;
      g.save();
      g.globalAlpha = Math.min(0.42, 0.1 + level * 0.07) * fade;
      g.filter = `blur(${Math.max(0.5, (5 - level) * S * 0.006 + S * 0.003)}px)`;
      im.shapes.forEach((shape) => {
        const pts = shape.points.map((q) => this.px(q));
        if (pts.length < 3) return;
        g.fillStyle = satinOf(this.room, shape.color)[0];
        g.beginPath();
        const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        const start = mid(pts[pts.length - 1]!, pts[0]!);
        g.moveTo(start.x, start.y);
        pts.forEach((q, k) => {
          const m = mid(q, pts[(k + 1) % pts.length]!);
          g.quadraticCurveTo(q.x, q.y, m.x, m.y);
        });
        g.closePath();
        g.fill();
      });
      g.restore();
    }

    // Once the patch has peeled off to come alive, only a faint ghost stays in the fabric.
    const ghost = game.liftedAt === null ? 1 : 1 - 0.85 * Math.max(0, Math.min(1, (now - game.liftedAt) / 450));

    // Satin fill (reveal).
    const SATIN_START = 1.55;
    const SATIN_DUR = 1.25;

    // Parts of the picture whose pins are all sewn fill with satin during play: the drawing paints
    // itself as you go. They stay until the reveal's own satin has covered them.
    if (game.regions.length && (game.phase === 'play' || (game.reveal && revealT < SATIN_START + SATIN_DUR))) {
      g.lineCap = 'round';
      g.lineWidth = Math.max(1.6 * this.dpr, S * 0.0072);
      game.regions.forEach((reg, k) => {
        const at = game.shapeAt[k];
        if (at === null || at === undefined) return;
        const key = `${game.knot.id}:${k}`;
        let lines = this.shapeHatch.get(key);
        if (!lines) {
          lines = satinLines(reg.nodes.map((i) => game.nodes[i]!), reg.angle, 0.0095, reg.color);
          this.shapeHatch.set(key, lines);
        }
        const k01 = calm ? 1 : Math.min(1, (now - at) / 650);
        const shown = Math.ceil((1 - Math.pow(1 - k01, 2)) * lines.length);
        g.globalAlpha = ghost;
        for (let i = 0; i < shown; i++) {
          const h = lines[i]!;
          const a = this.px({ x: h.x1, y: h.y1 });
          const b = this.px({ x: h.x2, y: h.y2 });
          const floss = satinOf(this.room, h.color);
          g.strokeStyle = 'rgba(0,0,0,0.12)';
          g.beginPath();
          g.moveTo(a.x + this.dpr * 0.6, a.y + this.dpr * 0.9);
          g.lineTo(b.x + this.dpr * 0.6, b.y + this.dpr * 0.9);
          g.stroke();
          g.strokeStyle = h.alt ? floss[1] : floss[0];
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(b.x, b.y);
          g.stroke();
        }
      });
      g.globalAlpha = 1;
    }
    if (game.reveal && revealT > SATIN_START) {
      this.ensureHatch(game);
      const total = this.hatch.length;
      const fillK = Math.min(1, (revealT - SATIN_START) / SATIN_DUR);
      const shown = Math.floor((1 - Math.pow(1 - fillK, 2)) * total);
      g.lineCap = 'round';
      g.lineWidth = Math.max(1.6 * this.dpr, S * 0.0072);
      g.globalAlpha = ghost;
      for (let i = 0; i < shown; i++) {
        const h = this.hatch[i]!;
        const a = this.px({ x: h.x1, y: h.y1 });
        const b = this.px({ x: h.x2, y: h.y2 });
        const floss = satinOf(this.room, h.color);
        g.strokeStyle = 'rgba(0,0,0,0.12)';
        g.beginPath();
        g.moveTo(a.x + this.dpr * 0.6, a.y + this.dpr * 0.9);
        g.lineTo(b.x + this.dpr * 0.6, b.y + this.dpr * 0.9);
        g.stroke();
        g.strokeStyle = h.alt ? floss[1] : floss[0];
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.stroke();
      }
      // A needle glint rides the stitching front.
      if (fillK < 1 && shown > 0) {
        const h = this.hatch[Math.min(shown, total) - 1]!;
        const tip = this.px({ x: h.x2, y: h.y2 });
        const glint = g.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, S * 0.03);
        glint.addColorStop(0, 'rgba(255,255,255,0.95)');
        glint.addColorStop(1, 'rgba(255,255,255,0)');
        g.globalAlpha = ghost;
        g.fillStyle = glint;
        g.beginPath();
        g.arc(tip.x, tip.y, S * 0.03, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    }

    // Threads.
    const nodes = game.nodes.map((n) => this.px(n));
    type ThreadPath = { a: Pt; b: Pt; cp: Pt; crossed: boolean; sewn: boolean; idx: number; hot: boolean; mix: number; glow: number; basting: boolean };
    // Basting threads are structure: lighter in play, pulled out during the reveal.
    const bastingFade = game.reveal ? Math.max(0, 1 - (revealT - 0.9) / 0.6) : 1;
    // When play begins, tension runs across the knot as a wave; freed threads bloom back into colour.
    const startWave = this.lastPhase === 'intro' && game.phase === 'play';
    this.lastPhase = game.phase;
    const paths: ThreadPath[] = game.edges.map(([ia, ib], idx) => {
      const a = nodes[ia]!;
      const b = nodes[ib]!;
      // Before play the tangle is a calm teaser in yarn colours; crossings only show red once you can act on them.
      const crossedNow = game.phase !== 'intro' && game.crossing.crossedEdges.has(idx);
      if (this.edgeCrossed[idx] === undefined) {
        this.edgeCrossed[idx] = crossedNow;
        this.edgeChanged[idx] = -1e9;
      } else if (this.edgeCrossed[idx] !== crossedNow) {
        this.edgeCrossed[idx] = crossedNow;
        this.edgeChanged[idx] = now + (startWave ? idx * 26 : 0);
      }
      const since = now - this.edgeChanged[idx]!;
      const k = calm ? 1 : Math.max(0, Math.min(1, since / 300));
      const mix = crossedNow ? k : 1 - k;
      const glow = !crossedNow && !calm && since >= 0 && since < 650 ? 1 - since / 650 : 0;
      const crossed = crossedNow && k >= 0.5;
      const sewn = !!game.settled[ia] && !!game.settled[ib];
      const hot = game.drag === ia || game.drag === ib;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      // Rest shape: free threads hang with gentle slack, crossed threads pull taut, sewn ones lie straight.
      let target = mid;
      if (!crossed && !sewn) {
        const sway = calm ? 1 : 0.75 + 0.25 * Math.sin(time * 1.3 + idx * 1.7);
        target = { x: mid.x, y: mid.y + Math.min(len * 0.06, S * 0.014) * sway };
      } else if (crossed && !calm) {
        const nx = -(b.y - a.y) / (len || 1);
        const ny = (b.x - a.x) / (len || 1);
        const j = Math.sin(time * 38 + idx * 3.1) * this.dpr * 0.7;
        target = { x: mid.x + nx * j, y: mid.y + ny * j };
      }
      let cp = target;
      if (!calm && !sewn && game.phase === 'play') {
        // Verlet step: the middle keeps some momentum and is pulled toward its rest point, so a
        // thread lags behind a moving pin, swings and settles like yarn.
        const pos = this.ropePos[idx] ?? target;
        const prev = this.ropePrev[idx] ?? target;
        const vx = (pos.x - prev.x) * 0.84;
        const vy = (pos.y - prev.y) * 0.84;
        const k = crossed ? 0.4 : 0.16;
        const next = { x: pos.x + vx + (target.x - pos.x) * k, y: pos.y + vy + (target.y - pos.y) * k };
        // Never let the middle wander far from the line (keeps crossings readable).
        const lim = Math.max(len * 0.22, this.dpr * 6);
        const ox = next.x - target.x;
        const oy = next.y - target.y;
        const o = Math.hypot(ox, oy);
        const clamped = o > lim ? { x: target.x + (ox / o) * lim, y: target.y + (oy / o) * lim } : next;
        this.ropePrev[idx] = pos;
        this.ropePos[idx] = clamped;
        cp = clamped;
      } else {
        this.ropePos[idx] = target;
        this.ropePrev[idx] = target;
      }
      // The moment it is solved, every thread twangs like a plucked string and settles.
      if (game.reveal && revealT < 1.1 && !calm) {
        const nx = -(b.y - a.y) / (len || 1);
        const ny = (b.x - a.x) / (len || 1);
        const decay = Math.max(0, 1 - revealT / 1.1);
        const j = Math.sin(revealT * 46 + idx * 1.3) * decay * decay * Math.min(len * 0.12, S * 0.03);
        cp = { x: cp.x + nx * j, y: cp.y + ny * j };
      }
      return { a, b, cp, crossed, sewn, idx, hot, mix, glow, basting: game.edgeKinds[idx] === 'basting' };
    });

    const stroke = (p: ThreadPath, dx = 0, dy = 0) => {
      g.beginPath();
      g.moveTo(p.a.x + dx, p.a.y + dy);
      g.quadraticCurveTo(p.cp.x + dx, p.cp.y + dy, p.b.x + dx, p.b.y + dy);
      g.stroke();
    };

    g.lineCap = 'round';
    // Shadows for raised yarn.
    g.strokeStyle = this.room.threadShadow;
    paths.forEach((p) => {
      if (p.sewn || (p.basting && bastingFade <= 0)) return;
      g.lineWidth = w * (p.hot ? 1.35 : 1.15) * (p.basting ? 0.62 : 1);
      g.setLineDash(p.crossed ? [w * 2.4, w * 1.2] : []);
      const off = p.hot ? 2.2 : 1;
      stroke(p, this.dpr * 1.3 * off, this.dpr * 2.2 * off);
    });
    g.globalAlpha = 1;
    // Outline stitch-in progress per edge during the reveal (0..1), outline edges in order.
    const outlineDraw = new Map<number, number>();
    if (game.reveal && revealT < 1.75 && !calm) {
      const order = paths.filter((p) => !p.basting);
      const k = Math.max(0, Math.min(1, (revealT - 0.85) / 0.85));
      const spread = order.length * k;
      order.forEach((p, n) => outlineDraw.set(p.idx, Math.max(0, Math.min(1, spread - n))));
    }

    // Sewn stitches: outline threads become the drawing; basting threads stay faint tacking.
    paths.forEach((p) => {
      if (!p.sewn) return;
      if (p.basting) {
        if (bastingFade <= 0) return;
        g.globalAlpha = 0.3 * bastingFade * ghost;
        g.setLineDash([w * 0.9, w * 1.4]);
        g.lineWidth = w * 0.45;
        g.strokeStyle = this.room.stitch;
        stroke(p);
        return;
      }
      g.globalAlpha = ghost;
      g.setLineDash([w * 2.1, w * 1.15]);
      g.lineWidth = w * 0.82;
      // During the reveal the outline stitches itself in, thread by thread.
      const draw = outlineDraw.get(p.idx);
      if (draw !== undefined) {
        if (draw <= 0) return;
        const end = { x: p.a.x + (p.b.x - p.a.x) * draw, y: p.a.y + (p.b.y - p.a.y) * draw };
        const part: ThreadPath = { ...p, b: end, cp: { x: (p.a.x + end.x) / 2, y: (p.a.y + end.y) / 2 } };
        g.strokeStyle = this.room.stitchShadow;
        stroke(part, this.dpr * 0.7, this.dpr * 1);
        g.strokeStyle = this.room.stitch;
        stroke(part);
        return;
      }
      g.strokeStyle = this.room.stitchShadow;
      stroke(p, this.dpr * 0.7, this.dpr * 1);
      g.strokeStyle = this.room.stitch;
      stroke(p);
    });
    g.globalAlpha = 1;
    // Yarn base.
    paths.forEach((p) => {
      if (p.sewn) return;
      g.setLineDash(p.crossed ? [w * 2.4, w * 1.2] : []);
      const floss = sc.floss[p.idx % sc.floss.length]!;
      g.lineWidth = w * (p.hot ? 1.15 : 1) * (1 + p.glow * 0.45) * (p.basting ? 0.62 : 1);
      const baseAlpha = p.basting ? 0.72 * bastingFade : 1;
      if (baseAlpha <= 0) return;
      if (p.glow > 0) {
        g.shadowColor = floss;
        g.shadowBlur = p.glow * 16 * this.dpr;
      }
      if (p.mix < 1) {
        g.globalAlpha = (1 - p.mix) * baseAlpha;
        g.strokeStyle = floss;
        stroke(p);
      }
      if (p.mix > 0) {
        g.globalAlpha = p.mix * baseAlpha;
        g.strokeStyle = sc.dull;
        stroke(p);
      }
      g.globalAlpha = 1;
      g.shadowBlur = 0;
    });
    // Ply twist highlight and fibre shade.
    paths.forEach((p) => {
      if (p.sewn || p.basting) return;
      g.lineWidth = w * 0.4;
      g.setLineDash([w * 0.7, w * 1.1]);
      g.lineDashOffset = p.crossed ? -time * w * 4 : 0;
      g.strokeStyle = p.mix > 0.5 ? sc.dullFibre : shade(sc.floss[p.idx % sc.floss.length]!, 0.5);
      g.globalAlpha = 0.85;
      stroke(p, -this.dpr * 0.35, -this.dpr * 0.45);
      g.lineWidth = w * 0.22;
      g.setLineDash([w * 0.5, w * 1.3]);
      g.lineDashOffset = w * 0.9;
      g.strokeStyle = 'rgba(0,0,0,0.18)';
      stroke(p, this.dpr * 0.4, this.dpr * 0.5);
      g.globalAlpha = 1;
      g.lineDashOffset = 0;
    });
    g.setLineDash([]);

    // Small fibre knots mark exactly where threads cross.
    if (game.phase === 'play') {
      const kr = w * 0.62;
      game.crossPointList().forEach((cp) => {
        const p = this.px(cp);
        g.fillStyle = sc.knotMark;
        g.beginPath();
        g.arc(p.x, p.y, kr, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = sc.dullFibre;
        g.beginPath();
        g.arc(p.x - kr * 0.3, p.y - kr * 0.3, kr * 0.35, 0, Math.PI * 2);
        g.fill();
      });
    }

    // Reveal accents (eyes and details).
    if (game.reveal && revealT > 2.2) {
      const a = Math.min(1, (revealT - 2.2) / 0.4);
      game.reveal.dots.forEach((d) => {
        const p = this.px(d);
        g.globalAlpha = a * ghost;
        g.fillStyle = satinOf(this.room, d.color)[0];
        g.beginPath();
        g.arc(p.x, p.y, d.r * this.fabricR * 2, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
      });
    }

    // Pins.
    // A light sweeps across the fabric the moment the knot is solved.
    if (game.reveal && revealT < 0.8 && !calm) {
      const k = revealT / 0.8;
      const c = S / 2;
      const R = this.fabricR;
      g.save();
      g.beginPath();
      g.arc(c, c, R, 0, Math.PI * 2);
      g.clip();
      const x = c - R * 1.6 + k * R * 3.2;
      const band = g.createLinearGradient(x - R * 0.35, 0, x + R * 0.35, 0);
      band.addColorStop(0, 'rgba(255,255,255,0)');
      band.addColorStop(0.5, `rgba(255,255,255,${0.55 * (1 - k * 0.5)})`);
      band.addColorStop(1, 'rgba(255,255,255,0)');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.translate(c, c);
      g.rotate(-0.5);
      g.translate(-c, -c);
      g.fillStyle = band;
      g.fillRect(0, -S, S, S * 3);
      g.restore();
    }

    if (game.phase === 'play') {
      // Rescue: the struggling pin and a soft dot at its home glow together in the hint colour, like a pair.
      game.hintAt.forEach((at, i) => {
        const h = game.homes[i];
        if (at === null || !h || game.locked[i]) return;
        const k = (now - at) / HINT_MS;
        if (k >= 1) return;
        const p = this.px(h);
        const pulse = 0.5 + 0.5 * Math.sin(k * Math.PI * 8);
        const fade = k < 0.85 ? 1 : (1 - k) / 0.15;
        const r = S * 0.05 * (1 + pulse * 0.2);
        g.save();
        const glow = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        glow.addColorStop(0, withAlpha(hint, 0.75 * fade));
        glow.addColorStop(0.45, withAlpha(hint, 0.35 * fade));
        glow.addColorStop(1, withAlpha(hint, 0));
        g.fillStyle = glow;
        g.beginPath();
        g.arc(p.x, p.y, r, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = withAlpha(hint, fade);
        g.beginPath();
        g.arc(p.x, p.y, Math.max(3 * this.dpr, S * 0.009), 0, Math.PI * 2);
        g.fill();
        g.restore();
      });
      // Warmth: a halo around the dragged pin that grows, brightens and pulses faster as it nears
      // home (like a metal detector). It is wider than a fingertip, and on touch the pin rides above
      // the finger, so the glow is always in view.
      if (game.drag >= 0 && game.homes[game.drag]) {
        const p = nodes[game.drag]!;
        const wk = game.warmth;
        const period = 1100 - wk * 850;
        const beat = calm ? 0.5 : 0.5 + 0.5 * Math.sin((now / period) * Math.PI * 2);
        const r = S * (0.032 + 0.07 * wk) * (1 + beat * 0.08 * (0.3 + wk));
        const ac = sc.accent;
        const halo = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        halo.addColorStop(0, withAlpha(ac, 0.1 + 0.5 * wk));
        halo.addColorStop(0.55, withAlpha(ac, 0.05 + 0.28 * wk));
        halo.addColorStop(1, withAlpha(ac, 0));
        g.fillStyle = halo;
        g.beginPath();
        g.arc(p.x, p.y, r, 0, Math.PI * 2);
        g.fill();
        // A thin ring at the halo's edge makes its size easy to read.
        g.strokeStyle = withAlpha(ac, 0.18 + 0.5 * wk);
        g.lineWidth = this.dpr * (1 + wk * 1.4);
        g.beginPath();
        g.arc(p.x, p.y, r * 0.92, 0, Math.PI * 2);
        g.stroke();
        if (wk > 0.85) {
          const beat = 0.5 + 0.5 * Math.sin(now / 90);
          g.strokeStyle = sc.accent;
          g.globalAlpha = 0.5 + beat * 0.4;
          g.lineWidth = this.dpr * 2;
          g.beginPath();
          g.arc(p.x, p.y, r * (0.72 + beat * 0.06), 0, Math.PI * 2);
          g.stroke();
          g.globalAlpha = 1;
        }
      }
    }

    // Pins are pulled out one by one and fly up off the fabric.
    const pinsGone = game.reveal ? revealT > 0.9 + nodes.length * 0.04 + 0.6 : false;
    if (!pinsGone) {
      nodes.forEach((p0, i) => {
        const lift = game.lift[i]!;
        const base = Math.max(4.5 * this.dpr, S * 0.0165);
        let p = p0;
        let pinAlpha = 1;
        let pop = 1;
        if (game.reveal) {
          const k = Math.max(0, Math.min(1, (revealT - 0.9 - i * 0.04) / 0.55));
          if (k >= 1) return;
          const e = k * k;
          p = { x: p0.x + Math.sin(i * 2.3) * S * 0.04 * k, y: p0.y - S * 0.12 * e };
          pinAlpha = 1 - e;
          pop = 1 + k * 0.5;
        }
        // Drop squash: the pin head flattens and springs back; a freshly sewn pin glows briefly.
        const since = game.dropAt[i] === null ? Infinity : now - game.dropAt[i]!;
        const sq = !calm && since < 320 ? Math.sin((since / 320) * Math.PI) * (1 - since / 320) : 0;
        const r = base * (game.settled[i] ? 0.8 : 1) * (1 + lift * 0.22) * pop * (1 + sq * 0.25);
        if (game.locked[i] && since < 900 && !game.reveal) {
          const k = since / 900;
          const glowR = r * (1.6 + k * 1.4);
          const halo = g.createRadialGradient(p.x, p.y, r * 0.5, p.x, p.y, glowR);
          halo.addColorStop(0, withAlpha(sc.accent, 0.5 * (1 - k)));
          halo.addColorStop(1, withAlpha(sc.accent, 0));
          g.fillStyle = halo;
          g.beginPath();
          g.arc(p.x, p.y, glowR, 0, Math.PI * 2);
          g.fill();
        }
        g.globalAlpha = pinAlpha;
        // Shadow grows and drifts as the pin lifts.
        g.fillStyle = this.room.pinShadow;
        g.beginPath();
        g.ellipse(p.x + r * (0.3 + lift * 0.8), p.y + r * (0.45 + lift * 1.1), r * (1 + lift * 0.15), r * (0.92 + lift * 0.1), 0, 0, Math.PI * 2);
        g.fill();
        const head = g.createRadialGradient(p.x - r * 0.38, p.y - r * 0.42, r * 0.08, p.x, p.y, r);
        const hinted = !game.reveal && !game.locked[i] && game.hintAt[i] !== null && now - game.hintAt[i]! < HINT_MS;
        if (hinted) {
          // The hinted pin wears the same colour as its home dot, with a breathing halo.
          const pulse = 0.5 + 0.5 * Math.sin(((now - game.hintAt[i]!) / HINT_MS) * Math.PI * 8);
          const hr = r * (2 + pulse * 0.5);
          const halo = g.createRadialGradient(p.x, p.y, r * 0.6, p.x, p.y, hr);
          halo.addColorStop(0, withAlpha(hint, 0.6));
          halo.addColorStop(1, withAlpha(hint, 0));
          g.fillStyle = halo;
          g.beginPath();
          g.arc(p.x, p.y, hr, 0, Math.PI * 2);
          g.fill();
        }
        const pc = hinted ? hint : sc.pins[i % sc.pins.length]!;
        head.addColorStop(0, shade(pc, 0.55));
        head.addColorStop(0.42, pc);
        head.addColorStop(1, shade(pc, -0.45));
        g.fillStyle = head;
        g.beginPath();
        g.arc(p.x, p.y, r, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.85)';
        g.beginPath();
        g.ellipse(p.x - r * 0.36, p.y - r * 0.42, r * 0.22, r * 0.15, -0.6, 0, Math.PI * 2);
        g.fill();
        if (game.locked[i] && !game.reveal) {
          // Sewn in place (anchors and every pin brought home): a small cross stitch over the pin head.
          g.strokeStyle = lum(pc) > 0.6 ? 'rgba(27,34,56,0.85)' : 'rgba(255,248,236,0.92)';
          g.lineWidth = Math.max(1.4 * this.dpr, r * 0.28);
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(p.x - r * 0.95, p.y - r * 0.95);
          g.lineTo(p.x + r * 0.95, p.y + r * 0.95);
          g.moveTo(p.x + r * 0.95, p.y - r * 0.95);
          g.lineTo(p.x - r * 0.95, p.y + r * 0.95);
          g.stroke();
        }
        if (game.hover === i && game.drag < 0) {
          g.strokeStyle = 'rgba(255,255,255,0.6)';
          g.lineWidth = this.dpr * 1.5;
          g.beginPath();
          g.arc(p.x, p.y, r + this.dpr * 4, 0, Math.PI * 2);
          g.stroke();
        }
        g.globalAlpha = 1;
      });
    }

    this.drawFx(game, now);
  }

  /** Breathing lamp light (an 8 s cycle) and dust motes over the fabric, clipped to the disc. */
  private drawAmbient(time: number): void {
    const g = this.ctx;
    const S = this.S;
    const c = S / 2;
    const R = this.fabricR;
    g.save();
    g.beginPath();
    g.arc(c, c, R * 1.02, 0, Math.PI * 2);
    g.clip();
    const breath = 0.5 + 0.5 * Math.sin((time * Math.PI * 2) / 8);
    const lx = c - R * 0.35 + Math.sin(time * 0.11) * R * 0.08;
    const ly = c - R * 0.4 + Math.cos(time * 0.09) * R * 0.06;
    const lamp = g.createRadialGradient(lx, ly, 0, lx, ly, R * 1.3);
    lamp.addColorStop(0, `rgba(255, 255, 255, ${0.1 + breath * 0.08})`);
    lamp.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = lamp;
    g.fillRect(c - R, c - R, R * 2, R * 2);
    this.motes.forEach((m) => {
      const x = c + (((m.x + time * 0.004 * m.s) % 1) - 0.5) * R * 2;
      const y = c + (((m.y - time * 0.006 * m.s + 10) % 1) - 0.5) * R * 2 + Math.sin(time * 0.7 + m.p) * R * 0.02;
      g.globalAlpha = 0.25 + 0.25 * Math.sin(time * 0.9 + m.p);
      g.fillStyle = '#FFFFFF';
      g.beginPath();
      g.arc(x, y, m.r * S, 0, Math.PI * 2);
      g.fill();
    });
    g.restore();
  }

  /** The song timer: an accent ring around the disc that runs out clockwise from the top. */
  private drawTimer(state: DrawState): void {
    const g = this.ctx;
    const S = this.S;
    const c = S / 2;
    const r = this.fabricR + S * (this.framed ? 0.044 : 0.022);
    const frac = Math.max(0, Math.min(1, state.timerFrac ?? 0));
    const pulse = state.timerUrgent ? 0.5 + 0.5 * Math.sin(state.beatPhase * Math.PI * 2) : 0;
    const start = -Math.PI / 2;
    g.save();
    g.lineCap = 'round';
    g.lineWidth = Math.max(3 * this.dpr, S * 0.011);
    g.strokeStyle = this.room.dark ? 'rgba(255,244,228,0.14)' : 'rgba(255,244,228,0.3)';
    g.beginPath();
    g.arc(c, c, r, 0, Math.PI * 2);
    g.stroke();
    if (frac > 0) {
      // The knot's accent; it pulses in the last 10 seconds.
      const col = this.scene.accent;
      g.strokeStyle = col;
      g.shadowColor = this.scene.accent;
      g.shadowBlur = this.dpr * (state.timerUrgent ? 6 + pulse * 12 : 3);
      g.beginPath();
      g.arc(c, c, r, start, start + Math.PI * 2 * frac);
      g.stroke();
      // Bead at the running end.
      const e = start + Math.PI * 2 * frac;
      g.fillStyle = col;
      g.beginPath();
      g.arc(c + Math.cos(e) * r, c + Math.sin(e) * r, g.lineWidth * (0.9 + pulse * 0.3), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  private drawFx(game: KnotGame, now: number): void {
    const g = this.ctx;
    const yarn: [string, string, string] = [this.scene.floss[0]!, this.scene.floss[2]!, shade(this.scene.floss[1]!, 0.4)];
    const S = this.S;
    game.fx = game.fx.filter((f) => {
      const age = (now - f.born) / 1000;
      if (age < 0) return true;
      if (f.kind === 'puff') {
        if (age > 0.7) return false;
        const p = this.px(f.at);
        const r = mulberry32(Math.floor(f.seed));
        const k = 1 - Math.pow(1 - age / 0.7, 2);
        g.lineCap = 'round';
        g.lineWidth = this.dpr * 1.6;
        g.globalAlpha = 1 - age / 0.7;
        for (let i = 0; i < 7; i++) {
          const ang = r() * Math.PI * 2;
          const dist = S * (0.015 + r() * 0.03) * k;
          const x = p.x + Math.cos(ang) * dist;
          const y = p.y + Math.sin(ang) * dist;
          g.strokeStyle = i % 2 ? yarn[2] : yarn[0];
          g.beginPath();
          g.moveTo(x, y);
          g.quadraticCurveTo(x + Math.cos(ang + 1.4) * this.dpr * 5, y + Math.sin(ang + 1.4) * this.dpr * 5, x + Math.cos(ang) * this.dpr * 7, y + Math.sin(ang) * this.dpr * 7);
          g.stroke();
        }
        g.globalAlpha = 1;
        return true;
      }
      if (f.kind === 'ripple') {
        if (age > 0.4) return false;
        const p = this.px(f.at);
        g.strokeStyle = this.darkPad ? 'rgba(255,255,255,0.22)' : 'rgba(80,50,20,0.25)';
        g.globalAlpha = 1 - age / 0.4;
        g.lineWidth = this.dpr * 1.2;
        g.beginPath();
        g.arc(p.x, p.y, S * 0.012 + age * S * 0.06, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
        return true;
      }
      if (f.kind === 'confetti') {
        if (age > 1.8) return false;
        const p = this.px(f.at);
        const r = mulberry32(Math.floor(f.seed));
        g.lineCap = 'round';
        g.lineWidth = this.dpr * 2.4;
        for (let i = 0; i < 30; i++) {
          const ang = -Math.PI / 2 + (r() - 0.5) * 2.4;
          const v = S * (0.25 + r() * 0.45);
          const x = p.x + Math.cos(ang) * v * age;
          const y = p.y + Math.sin(ang) * v * age + S * 0.35 * age * age;
          const rot = r() * 6 + age * (3 + r() * 5);
          const len = this.dpr * (6 + r() * 8);
          g.globalAlpha = Math.max(0, 1 - age / 1.8);
          g.strokeStyle = this.scene.floss[i % this.scene.floss.length]!;
          g.beginPath();
          g.moveTo(x - Math.cos(rot) * len, y - Math.sin(rot) * len);
          g.quadraticCurveTo(x + Math.sin(rot) * len * 0.6, y - Math.cos(rot) * len * 0.6, x + Math.cos(rot) * len, y + Math.sin(rot) * len);
          g.stroke();
        }
        g.globalAlpha = 1;
        return true;
      }
      if (f.kind === 'snap') {
        if (age > 0.55) return false;
        const p = this.px(f.at);
        const k = age / 0.55;
        g.save();
        g.strokeStyle = this.scene.accent;
        g.globalAlpha = 1 - k;
        g.lineWidth = this.dpr * (3 - k * 2);
        g.beginPath();
        g.arc(p.x, p.y, S * (0.012 + k * 0.045), 0, Math.PI * 2);
        g.stroke();
        g.restore();
        return true;
      }
      // Paper lanterns rising after the reveal.
      if (age > 7) return false;
      const r = mulberry32(Math.floor(f.seed));
      for (let i = 0; i < 12; i++) {
        const delay = r() * 2.5;
        const a = age - delay;
        // Lanterns rise along the sides so they frame the embroidery instead of covering it.
        const side = r();
        const x0 = S * (side < 0.5 ? 0.04 + side * 0.36 : 0.78 + (side - 0.5) * 0.36);
        const drift = Math.sin(a * 1.2 + i) * S * 0.015;
        if (a < 0 || a > 4.2) {
          r();
          continue;
        }
        const y = S * (0.92 - a * 0.22);
        const size = S * (0.018 + r() * 0.012);
        const alpha = Math.min(1, a / 0.4) * Math.max(0, 1 - (a - 3.2) / 1);
        g.globalAlpha = alpha;
        g.save();
        g.shadowColor = 'rgba(242,90,60,0.7)';
        g.shadowBlur = size * 1.4;
        const lg = g.createLinearGradient(x0 + drift, y - size, x0 + drift, y + size);
        lg.addColorStop(0, '#FFF4E4');
        lg.addColorStop(1, '#F7A27E');
        g.fillStyle = lg;
        this.roundRect(g, x0 + drift - size * 0.7, y - size, size * 1.4, size * 2, size * 0.6);
        g.fill();
        g.restore();
        g.strokeStyle = 'rgba(120,70,20,0.5)';
        g.lineWidth = this.dpr;
        g.beginPath();
        g.moveTo(x0 + drift, y + size);
        g.lineTo(x0 + drift, y + size * 1.6);
        g.stroke();
        g.globalAlpha = 1;
      }
      return true;
    });
  }
}

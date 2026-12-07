// The share picture: a spoiler-free result card, embroidered in the game's own blue. It shows the
// starting tangle (never the solved drawing), the score, when the player called it and their moves.
// Drawn pixel by pixel in plain code so the Reddit server needs no canvas library; the server turns
// the pixels into a PNG (src/server/core/shareImage.ts) and the local preview into a canvas.
// Text is stitched in a small cross-stitch alphabet: every lit cell of a 5x7 letter is an X stitch.

import type { ScoreBreakdown } from './api';
import type { Edge, Pt } from './geometry';

export type Raster = { w: number; h: number; rgb: Uint8Array };
type RGB = readonly [number, number, number];

const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** The brand palette (src/client/theme/tokens.ts BRAND). */
const C = {
  ink: hex('#1B2238'),
  inkSoft: hex('#4A5675'),
  ocean: hex('#2D6A9F'),
  sky: hex('#5E9BD1'),
  haze: hex('#8DB4DE'),
  cream: hex('#FFF9F1'),
  mist: hex('#DCE9F5'),
  seafoam: hex('#A9C6E2'),
  pale: hex('#D3E2F1'),
  gold: hex('#E8B04B'),
  disc: hex('#F7F3EA'),
};

// ---------- A tiny raster canvas ----------

class Pix {
  readonly rgb: Uint8Array;
  readonly w: number;
  readonly h: number;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.rgb = new Uint8Array(w * h * 3);
  }

  blend(x: number, y: number, c: RGB, a: number): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;
    const i = (y * this.w + x) * 3;
    const k = Math.min(1, a);
    this.rgb[i] = Math.round(this.rgb[i]! * (1 - k) + c[0] * k);
    this.rgb[i + 1] = Math.round(this.rgb[i + 1]! * (1 - k) + c[1] * k);
    this.rgb[i + 2] = Math.round(this.rgb[i + 2]! * (1 - k) + c[2] * k);
  }

  gradient(top: RGB, bottom: RGB): void {
    for (let y = 0; y < this.h; y++) {
      const t = y / (this.h - 1);
      const r = Math.round(top[0] * (1 - t) + bottom[0] * t);
      const g = Math.round(top[1] * (1 - t) + bottom[1] * t);
      const b = Math.round(top[2] * (1 - t) + bottom[2] * t);
      for (let x = 0; x < this.w; x++) {
        const i = (y * this.w + x) * 3;
        this.rgb[i] = r;
        this.rgb[i + 1] = g;
        this.rgb[i + 2] = b;
      }
    }
  }

  /** Fill by signed distance (negative inside); feather > 1 makes a soft shadow. */
  private sdf(x0: number, y0: number, x1: number, y1: number, d: (x: number, y: number) => number, c: RGB, a: number, feather: number): void {
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(this.h - 1, Math.ceil(y1)); y++)
      for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(this.w - 1, Math.ceil(x1)); x++) {
        const dist = d(x + 0.5, y + 0.5);
        const cover = feather > 1 ? Math.max(0, Math.min(1, 0.5 - dist / feather)) : Math.max(0, Math.min(1, 0.5 - dist));
        if (cover > 0) this.blend(x, y, c, a * cover);
      }
  }

  circle(cx: number, cy: number, r: number, c: RGB, a = 1, feather = 1): void {
    const pad = r + feather + 1;
    this.sdf(cx - pad, cy - pad, cx + pad, cy + pad, (x, y) => Math.hypot(x - cx, y - cy) - r, c, a, feather);
  }

  roundRect(x: number, y: number, w: number, h: number, r: number, c: RGB, a = 1, feather = 1): void {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const hw = w / 2 - r;
    const hh = h / 2 - r;
    const pad = feather + 1;
    this.sdf(
      x - pad,
      y - pad,
      x + w + pad,
      y + h + pad,
      (px, py) => {
        const qx = Math.abs(px - cx) - hw;
        const qy = Math.abs(py - cy) - hh;
        return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
      },
      c,
      a,
      feather
    );
  }

  line(ax: number, ay: number, bx: number, by: number, thick: number, c: RGB, a = 1): void {
    const half = thick / 2;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = Math.max(1e-9, dx * dx + dy * dy);
    this.sdf(
      Math.min(ax, bx) - half - 1,
      Math.min(ay, by) - half - 1,
      Math.max(ax, bx) + half + 1,
      Math.max(ay, by) + half + 1,
      (px, py) => {
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
        return Math.hypot(px - (ax + dx * t), py - (ay + dy * t)) - half;
      },
      c,
      a,
      1
    );
  }
}

// ---------- The cross-stitch alphabet (5 x 7) ----------

const GLYPHS: Record<string, string> = {
  A: '.###.|#...#|#...#|#####|#...#|#...#|#...#',
  B: '####.|#...#|#...#|####.|#...#|#...#|####.',
  C: '.###.|#...#|#....|#....|#....|#...#|.###.',
  D: '####.|#...#|#...#|#...#|#...#|#...#|####.',
  E: '#####|#....|#....|####.|#....|#....|#####',
  F: '#####|#....|#....|####.|#....|#....|#....',
  G: '.###.|#...#|#....|#.###|#...#|#...#|.###.',
  H: '#...#|#...#|#...#|#####|#...#|#...#|#...#',
  I: '.###.|..#..|..#..|..#..|..#..|..#..|.###.',
  J: '..###|...#.|...#.|...#.|...#.|#..#.|.##..',
  K: '#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#',
  L: '#....|#....|#....|#....|#....|#....|#####',
  M: '#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#',
  N: '#...#|#...#|##..#|#.#.#|#..##|#...#|#...#',
  O: '.###.|#...#|#...#|#...#|#...#|#...#|.###.',
  P: '####.|#...#|#...#|####.|#....|#....|#....',
  Q: '.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#',
  R: '####.|#...#|#...#|####.|#.#..|#..#.|#...#',
  S: '.####|#....|#....|.###.|....#|....#|####.',
  T: '#####|..#..|..#..|..#..|..#..|..#..|..#..',
  U: '#...#|#...#|#...#|#...#|#...#|#...#|.###.',
  V: '#...#|#...#|#...#|#...#|#...#|.#.#.|..#..',
  W: '#...#|#...#|#...#|#.#.#|#.#.#|#.#.#|.#.#.',
  X: '#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#',
  Y: '#...#|#...#|.#.#.|..#..|..#..|..#..|..#..',
  Z: '#####|....#|...#.|..#..|.#...|#....|#####',
  '0': '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.',
  '1': '..#..|.##..|..#..|..#..|..#..|..#..|.###.',
  '2': '.###.|#...#|....#|...#.|..#..|.#...|#####',
  '3': '#####|...#.|..#..|...#.|....#|#...#|.###.',
  '4': '...#.|..##.|.#.#.|#..#.|#####|...#.|...#.',
  '5': '#####|#....|####.|....#|....#|#...#|.###.',
  '6': '..##.|.#...|#....|####.|#...#|#...#|.###.',
  '7': '#####|....#|...#.|..#..|.#...|.#...|.#...',
  '8': '.###.|#...#|#...#|.###.|#...#|#...#|.###.',
  '9': '.###.|#...#|#...#|.####|....#|...#.|.##..',
  '%': '##...|##..#|...#.|..#..|.#...|#..##|...##',
  '.': '.....|.....|.....|.....|.....|.##..|.##..',
  ',': '.....|.....|.....|.....|.##..|..#..|.#...',
  ':': '.....|.##..|.##..|.....|.##..|.##..|.....',
  '/': '....#|....#|...#.|..#..|.#...|#....|#....',
  '-': '.....|.....|.....|.###.|.....|.....|.....',
  '+': '.....|..#..|..#..|#####|..#..|..#..|.....',
  '#': '.#.#.|.#.#.|#####|.#.#.|#####|.#.#.|.#.#.',
  '!': '..#..|..#..|..#..|..#..|..#..|.....|..#..',
  '?': '.###.|#...#|....#|...#.|..#..|.....|..#..',
  "'": '..#..|..#..|.....|.....|.....|.....|.....',
  _: '.....|.....|.....|.....|.....|.....|#####',
};

type Glyph = { cells: [number, number][]; width: number };
const glyphCache = new Map<string, Glyph>();
const glyph = (ch: string): Glyph => {
  const hit = glyphCache.get(ch);
  if (hit) return hit;
  const src = GLYPHS[ch];
  if (!src) return { cells: [], width: 3 };
  const rows = src.split('|');
  const cells: [number, number][] = [];
  rows.forEach((row, y) => [...row].forEach((v, x) => v === '#' && cells.push([x, y])));
  // Letters and digits keep a fixed width; punctuation is trimmed so "10." does not gape.
  const fixed = /[A-Z0-9]/.test(ch);
  const xs = cells.map(([x]) => x);
  const left = fixed ? 0 : Math.min(...xs);
  const width = fixed ? 5 : Math.max(...xs) - left + 1;
  const g = { cells: cells.map(([x, y]) => [x - left, y] as [number, number]), width };
  glyphCache.set(ch, g);
  return g;
};

/** Width in pixels of a line of stitched text (cell = one stitch). */
export const textWidth = (s: string, cell: number): number => {
  const chars = [...s.toUpperCase()];
  return chars.reduce((w, ch, i) => w + (glyph(ch).width + (i < chars.length - 1 ? 1 : 0)) * cell, 0);
};

type TextStyle = 'cross' | 'bead';

/** Stitch a line of text with its top left at (x, y). Cross: an X per cell; bead: a rounded dot (small text). */
const text = (p: Pix, s: string, x: number, y: number, cell: number, color: RGB, style: TextStyle = 'cross'): void => {
  let cx = x;
  const top = shade(color, 0.22);
  for (const ch of s.toUpperCase()) {
    const g = glyph(ch);
    for (const [gx, gy] of g.cells) {
      const x0 = cx + gx * cell;
      const y0 = y + gy * cell;
      if (style === 'bead') {
        p.roundRect(x0 + cell * 0.08, y0 + cell * 0.08, cell * 0.84, cell * 0.84, cell * 0.3, color);
        continue;
      }
      const inset = cell * 0.12;
      const t = Math.max(1.6, cell * 0.27);
      const sh = Math.max(1, cell * 0.08);
      // Soft shadow under the stitch, the under stitch (/), then the top stitch (\) a touch lighter.
      p.line(x0 + inset + sh, y0 + cell - inset + sh, x0 + cell - inset + sh, y0 + inset + sh, t, C.ink, 0.16);
      p.line(x0 + inset + sh, y0 + inset + sh, x0 + cell - inset + sh, y0 + cell - inset + sh, t, C.ink, 0.16);
      p.line(x0 + inset, y0 + cell - inset, x0 + cell - inset, y0 + inset, t, color);
      p.line(x0 + inset, y0 + inset, x0 + cell - inset, y0 + cell - inset, t, top);
    }
    cx += (g.width + 1) * cell;
  }
};

const shade = (c: RGB, amt: number): RGB =>
  c.map((v) => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))) as unknown as RGB;

// ---------- The card ----------

export type ResultCardInput = {
  /** Daily knot number; 0 for community knots. */
  number: number;
  community: boolean;
  /** The starting tangle (pins as they were when the round began) and its threads. */
  scrambled: readonly Pt[];
  edges: readonly Edge[];
  /** null for an untimed round. */
  score: ScoreBreakdown | null;
  /** Subreddit name without r/. */
  subreddit: string;
};

export const CARD_SIZE = 1080;

/** The share card as raw RGB pixels (1080 x 1080). */
export const resultCard = (o: ResultCardInput): Raster => {
  const W = CARD_SIZE;
  const p = new Pix(W, W);
  p.gradient(C.mist, C.seafoam);

  // Header: the stitched wordmark, and which knot this was.
  text(p, 'UNWIND', 80, 62, 10, C.ocean);
  const label = o.community ? 'COMMUNITY KNOT' : `KNOT NO. ${o.number}`;
  text(p, label, W - 80 - textWidth(label, 6), 76, 6, C.inkSoft);

  // The starting tangle on its fabric disc (spoiler free: this is how everyone's round began).
  const cx = W / 2;
  const cy = 380;
  const R = 205;
  p.circle(cx, cy + 12, R, C.ink, 0.22, 34);
  p.circle(cx, cy, R, C.disc);
  const inDisc = (x: number, y: number) => Math.hypot(x - cx, y - cy) < R - 1;
  // A faint linen weave.
  for (let y = Math.round(cy - R); y < cy + R; y += 5)
    for (let x = Math.round(cx - R); x < cx + R; x++) if (inDisc(x, y)) p.blend(x, y, C.haze, 0.12);
  const S = R * 2;
  const at = (q: Pt): [number, number] => [cx - R + q.x * S, cy - R + q.y * S];
  o.edges.forEach(([a, b], n) => {
    const [ax, ay] = at(o.scrambled[a]!);
    const [bx, by] = at(o.scrambled[b]!);
    p.line(ax + 1.5, ay + 2, bx + 1.5, by + 2, 4.6, C.ink, 0.12);
    p.line(ax, ay, bx, by, 4.2, n % 2 ? C.haze : C.sky);
  });
  o.scrambled.forEach((q) => {
    const [x, y] = at(q);
    p.circle(x + 2, y + 3, 9, C.ink, 0.25, 3);
    p.circle(x, y, 9, C.ocean);
    p.circle(x - 3, y - 3, 3, shade(C.ocean, 0.55), 0.9);
  });

  // The result panel.
  const px = 60;
  const py = 630;
  const pw = W - 120;
  const ph = 370;
  p.roundRect(px, py + 10, pw, ph, 40, C.ink, 0.16, 28);
  p.roundRect(px, py, pw, ph, 40, C.cream);
  const left = 110;
  const s = o.score;

  // Score (or "unwound" for an untimed round) with its badges on the right.
  const big = s ? String(s.total) : 'UNWOUND';
  const bigCell = s ? 15 : 12;
  text(p, big, left, 668, bigCell, C.ocean);
  if (s) text(p, 'POINTS', left + textWidth(big, bigCell) + 26, 668 + 7 * bigCell - 42, 6, C.inkSoft);
  const badges = s ? [...(s.untangle > 0 ? ['IN TIME'] : []), ...(s.perfectCadence ? ['ON BEAT'] : [])] : ['UNTIMED'];
  badges.forEach((b, i) => {
    const cell = 4;
    const bw = textWidth(b, cell) + 40;
    const bx = W - 100 - bw;
    const by = 672 + i * 56;
    p.roundRect(bx, by, bw, 46, 23, s ? C.ocean : C.sky);
    text(p, b, bx + 20, by + 9, cell, C.cream, 'bead');
  });

  // When they called it, and how many moves.
  const called = !s ? 'SOLVED IN A CALM ROUND' : s.calledAtP !== null ? `CALLED IT AT ${Math.round(s.calledAtP * 100)}%` : 'SOLVED WITHOUT A GUESS';
  text(p, called, left, 800, 6, C.ink);
  if (s) {
    const line = `${s.moves} MOVES, PAR ${s.parMoves}: ${s.golf.toUpperCase()}`;
    text(p, line, left, 864, Math.min(5, (pw - 2 * (left - px)) / textWidth(line, 1)), C.inkSoft, 'bead');
  }

  // A strip of ten: the progress when they called it (gold), like a timeline of the round.
  const cells = 10;
  const gap = 12;
  const stripW = pw - 2 * (left - px);
  const cw = (stripW - gap * (cells - 1)) / cells;
  const callIdx = s && s.calledAtP !== null ? Math.min(cells - 1, Math.floor(s.calledAtP * cells)) : null;
  for (let i = 0; i < cells; i++) {
    const x = left + i * (cw + gap);
    const y = 918;
    const color = callIdx === null ? (s ? C.sky : C.haze) : i < callIdx ? C.ocean : i === callIdx ? C.gold : C.pale;
    p.roundRect(x, y, cw, 48, 12, color);
    if (i === callIdx) {
      // A little cross stitch on the gold square: the moment of the call.
      const m = 13;
      p.line(x + cw / 2 - m, y + 24 - m, x + cw / 2 + m, y + 24 + m, 5, C.cream);
      p.line(x + cw / 2 - m, y + 24 + m, x + cw / 2 + m, y + 24 - m, 5, C.cream);
    }
  }

  // Where to play.
  const foot = `PLAY AT R/${o.subreddit}`;
  text(p, foot, (W - textWidth(foot, 5)) / 2, 1020, 5, C.ocean);
  return { w: W, h: W, rgb: p.rgb };
};

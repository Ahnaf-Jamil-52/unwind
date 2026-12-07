// Turns a finished knot into a puffy embroidered patch: satin fills, stitched outline,
// a cream merrowed border and a few layers of depth. Works for any drawing.

import type { KnotReveal } from '../../shared/api';
import type { Edge, Pt } from '../../shared/geometry';
import { satinOf, type Room } from '../theme/rooms';
import { satinLines } from './renderer';

export type Patch = {
  /** Front face: embroidery on its cream merrowed border. */
  canvas: HTMLCanvasElement;
  /** The patch's edge colour in its silhouette, used to show thickness when it turns. */
  depth: HTMLCanvasElement;
  /** Size in CSS pixels. */
  width: number;
  height: number;
  /** Top-left of the patch in normalised board units, including padding. */
  originX: number;
  originY: number;
  /** CSS pixels per normalised unit the patch was built at. */
  ppu: number;
  /** Head position inside the patch, in CSS pixels (for bubbles). */
  head: Pt;
  /** Lowest point inside the patch, in CSS pixels (rocket exhaust). */
  tail: Pt;
};

const PAD = 0.045;

export const buildPatch = (reveal: KnotReveal, edges: Edge[], room: Room, ppu: number, dpr: number): Patch => {
  const xs = reveal.home.map((p) => p.x);
  const ys = reveal.home.map((p) => p.y);
  const minX = Math.min(...xs) - PAD;
  const minY = Math.min(...ys) - PAD;
  const maxX = Math.max(...xs) + PAD;
  const maxY = Math.max(...ys) + PAD;
  const width = (maxX - minX) * ppu;
  const height = (maxY - minY) * ppu;
  const scale = ppu * dpr;
  const W = Math.ceil(width * dpr);
  const H = Math.ceil(height * dpr);
  const local = (p: Pt): Pt => ({ x: (p.x - minX) * scale, y: (p.y - minY) * scale });

  // 1. The embroidery itself.
  const content = document.createElement('canvas');
  content.width = W;
  content.height = H;
  const c = content.getContext('2d')!;
  c.lineCap = 'round';
  c.lineWidth = Math.max(1.4 * dpr, scale * 0.0085);
  reveal.regions.forEach((reg) => {
    const poly = reg.nodes.map((i) => reveal.home[i]!);
    // Solid underlay so the patch has no gaps between satin lines.
    c.fillStyle = satinOf(room, reg.color)[0];
    c.beginPath();
    poly.forEach((p, i) => {
      const q = local(p);
      if (i === 0) c.moveTo(q.x, q.y);
      else c.lineTo(q.x, q.y);
    });
    c.closePath();
    c.fill();
    satinLines(poly, reg.angle, 0.0095, reg.color).forEach((h) => {
      const a = local({ x: h.x1, y: h.y1 });
      const b = local({ x: h.x2, y: h.y2 });
      c.strokeStyle = satinOf(room, h.color)[h.alt ? 1 : 0];
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
    });
  });
  // On a light patch border the outline is the room's dark stitch; dark rooms stitch in ink too.
  c.strokeStyle = room.dark && room.pad !== 'satin' ? '#1B2238' : room.stitch;
  c.lineWidth = Math.max(1.6 * dpr, scale * 0.009);
  c.setLineDash([scale * 0.022, scale * 0.011]);
  edges.forEach(([i, j]) => {
    const a = local(reveal.home[i]!);
    const b = local(reveal.home[j]!);
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.stroke();
  });
  c.setLineDash([]);
  reveal.dots.forEach((d) => {
    const p = local(d);
    c.fillStyle = d.color === 'ink' ? '#1B2238' : satinOf(room, d.color)[0];
    c.beginPath();
    c.arc(p.x, p.y, d.r * scale, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.7)';
    c.beginPath();
    c.arc(p.x - d.r * scale * 0.3, p.y - d.r * scale * 0.3, d.r * scale * 0.3, 0, Math.PI * 2);
    c.fill();
  });

  // 2. Silhouette grown outward: the merrowed edge of a patch.
  const grow = (radius: number, color: string): HTMLCanvasElement => {
    const s = document.createElement('canvas');
    s.width = W;
    s.height = H;
    const g = s.getContext('2d')!;
    const steps = 20;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      g.drawImage(content, Math.cos(a) * radius, Math.sin(a) * radius);
    }
    g.drawImage(content, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, W, H);
    return s;
  };
  const border = scale * 0.024;
  const edge = grow(border, '#FFF8EC');
  const depth = grow(border, '#C9B08C');

  // 3. Front face: border, then embroidery. Depth stays separate for the 3D edge.
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const o = out.getContext('2d')!;
  o.drawImage(edge, 0, 0);
  o.drawImage(content, 0, 0);

  const facingLeft = (reveal.facing ?? 'left') === 'left';
  const headPt = reveal.home.reduce((best, p) => (facingLeft ? (p.x < best.x ? p : best) : p.x > best.x ? p : best));
  const head = local(headPt);
  const tailPt = reveal.home.reduce((best, p) => (p.y > best.y ? p : best));
  const tail = local(tailPt);
  return {
    canvas: out,
    depth,
    width,
    height,
    originX: minX,
    originY: minY,
    ppu,
    head: { x: head.x / dpr, y: head.y / dpr },
    tail: { x: tail.x / dpr, y: tail.y / dpr },
  };
};

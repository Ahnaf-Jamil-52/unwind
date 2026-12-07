// A spoiler-free share picture of the tangle (never the solved drawing), drawn as a PNG in plain
// code so the server needs no canvas library.

import { deflateSync } from 'node:zlib';
import type { Edge, Pt } from '../../shared/geometry';
import { resultCard, type ResultCardInput } from '../../shared/resultCard';

const W = 800;
const H = 420;

type RGB = [number, number, number];
const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];

const BG_TOP = hex('#DCE9F5');
const BG_BOTTOM = hex('#A9C6E2');
const DISC = hex('#F7F3EA');
const THREADS: RGB[] = [hex('#5E9BD1'), hex('#8DB4DE')];
const PIN = hex('#2D6A9F');

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

const crc32 = (buf: Uint8Array) => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++)
    c = crcTable[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const chunk = (type: string, data: Uint8Array) => {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
};

const encodePng = (rgb: Uint8Array, w: number = W, h: number = H): Uint8Array => {
  const raw = new Uint8Array((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1);
  }
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, w);
  v.setUint32(4, h);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', new Uint8Array(deflateSync(raw))),
    chunk('IEND', new Uint8Array()),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  parts.forEach((p) => {
    out.set(p, o);
    o += p.length;
  });
  return out;
};

/** Blend a colour into the pixel with coverage a (0..1). */
const blend = (img: Uint8Array, x: number, y: number, c: RGB, a: number) => {
  if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
  const i = (y * W + x) * 3;
  for (let k = 0; k < 3; k++)
    img[i + k] = Math.round(img[i + k]! * (1 - a) + c[k]! * a);
};

const segDist = (
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(
    0,
    Math.min(
      1,
      ((px - ax) * dx + (py - ay) * dy) / Math.max(1e-9, dx * dx + dy * dy)
    )
  );
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
};

/** PNG bytes of the scrambled knot on its fabric disc. */
export const tanglePng = (
  scrambled: readonly Pt[],
  edges: readonly Edge[]
): Uint8Array => {
  const img = new Uint8Array(W * H * 3);
  const cx = W / 2;
  const cy = H / 2;
  const R = H * 0.46;
  for (let y = 0; y < H; y++) {
    const t = y / (H - 1);
    const row: RGB = [0, 1, 2].map((k) =>
      Math.round(BG_TOP[k]! * (1 - t) + BG_BOTTOM[k]! * t)
    ) as RGB;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      img[i] = row[0];
      img[i + 1] = row[1];
      img[i + 2] = row[2];
      const d = Math.hypot(x - cx, y - cy);
      if (d < R + 1) blend(img, x, y, DISC, Math.min(1, R + 1 - d));
    }
  }
  // Board coordinates 0..1 map onto the disc.
  const S = R * 2;
  const toPx = (p: Pt): [number, number] => [
    cx - R + p.x * S,
    cy - R + p.y * S,
  ];
  const thick = 2.6;
  edges.forEach(([a, b], n) => {
    const [ax, ay] = toPx(scrambled[a]!);
    const [bx, by] = toPx(scrambled[b]!);
    const color = THREADS[n % 2]!;
    const x0 = Math.floor(Math.min(ax, bx) - thick - 1);
    const x1 = Math.ceil(Math.max(ax, bx) + thick + 1);
    const y0 = Math.floor(Math.min(ay, by) - thick - 1);
    const y1 = Math.ceil(Math.max(ay, by) + thick + 1);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++)
        blend(
          img,
          x,
          y,
          color,
          Math.min(1, thick - segDist(x, y, ax, ay, bx, by) + 0.5)
        );
  });
  scrambled.forEach((p) => {
    const [px, py] = toPx(p);
    const r = 7;
    for (let y = Math.floor(py - r - 1); y <= py + r + 1; y++)
      for (let x = Math.floor(px - r - 1); x <= px + r + 1; x++)
        blend(
          img,
          x,
          y,
          PIN,
          Math.min(1, r - Math.hypot(x - px, y - py) + 0.5)
        );
  });
  return encodePng(img);
};

export const tangleDataUrl = (
  scrambled: readonly Pt[],
  edges: readonly Edge[]
) =>
  `data:image/png;base64,${Buffer.from(tanglePng(scrambled, edges)).toString('base64')}`;

/** The spoiler-free result card (src/shared/resultCard.ts) as a PNG data URL. */
export const resultCardDataUrl = (o: ResultCardInput): string => {
  const r = resultCard(o);
  return `data:image/png;base64,${Buffer.from(encodePng(r.rgb, r.w, r.h)).toString('base64')}`;
};

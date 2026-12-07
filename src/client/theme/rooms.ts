// Rooms: where today's knot is being stitched. Each knot gets one room (the same for every player),
// which sets the backdrop, the fabric in the hoop, the hoop itself and the thread and pin colours.
// The UI (cards, buttons, logo) keeps the brand blue in every room.

import type { PublicKnot, ThreadColor } from '../../shared/api';
import { BRAND, shade, type Scene } from './tokens';

/** The fabric stretched in the hoop. */
export type PadKind = 'linen' | 'aida' | 'felt' | 'denim' | 'quilt' | 'canvas' | 'muslin' | 'satin';
/** What holds the fabric. */
export type HoopKind = 'none' | 'wood' | 'bamboo' | 'flexi' | 'stitched' | 'pinked';

export type Room = Scene & {
  id: string;
  /** Shown under the knot number, e.g. "Oak table". */
  name: string;
  /** CSS background for the page behind the hoop. */
  backdrop: string;
  /** Light text on the backdrop. */
  dark: boolean;
  pad: PadKind;
  hoop: HoopKind;
  /** Hoop ring colours (light, dark). */
  hoopColor: [string, string];
  /** Weave or texture colours on the fabric (light, dark). */
  weave: [string, string];
  /** Sewn outline: the drawing itself. */
  stitch: string;
  stitchShadow: string;
  threadShadow: string;
  pinShadow: string;
  /** The rescue hint glow: one colour no pin or thread in this room uses. */
  hint: string;
  /** Reveal satin colours, in region order. */
  satin: string[];
};

const room = (r: Omit<Room, 'gingham' | 'tagEdge' | 'accentInk'>): Room => ({
  ...r,
  gingham: 'transparent',
  tagEdge: shade(r.accent, -0.38),
  accentInk: '#FFFFFF',
});

const LIGHT_TEXT = { onBg: BRAND.ink, onBgMuted: 'rgba(27,34,56,0.66)' };
const DARK_TEXT = { onBg: BRAND.cream, onBgMuted: 'rgba(255,244,228,0.74)' };

export const ROOMS: Room[] = [
  room({
    id: 'studio',
    name: 'Blue studio',
    backdrop: `linear-gradient(180deg, ${BRAND.mist} 0%, ${BRAND.seafoam} 100%)`,
    bgTop: BRAND.mist,
    bgBottom: BRAND.seafoam,
    dark: false,
    ...LIGHT_TEXT,
    pad: 'linen',
    hoop: 'none',
    hoopColor: ['#FFFFFF', '#DCE9F5'],
    fabric: BRAND.cream,
    weave: ['rgba(255,255,255,0.55)', 'rgba(130,98,60,0.10)'],
    floss: [BRAND.sky, BRAND.haze, shade(BRAND.sky, 0.25), shade(BRAND.haze, -0.18), shade(BRAND.sky, -0.18), shade(BRAND.haze, 0.25)],
    pins: [BRAND.ocean, shade(BRAND.ocean, -0.12)],
    dull: '#AEB4B6',
    dullFibre: '#D7DBDB',
    knotMark: BRAND.ink,
    accent: BRAND.ocean,
    stitch: BRAND.ink,
    stitchShadow: 'rgba(27,34,56,0.2)',
    threadShadow: 'rgba(72,46,20,0.30)',
    pinShadow: 'rgba(50,30,12,0.34)',
    hint: '#E8B04B',
    satin: ['#4A86BF', '#9CC3E6', '#6E9FD2', '#A9C8EA', '#5A8FC6', '#B8D3EE'],
  }),
  room({
    id: 'oak',
    name: 'Walnut table',
    // Deep enough that the reversed cream logo and text pass 4:1 (lighter oak failed both logos).
    backdrop:
      'repeating-linear-gradient(90deg, rgba(50,25,8,0.14) 0 2px, transparent 2px 140px), repeating-linear-gradient(90deg, rgba(255,225,180,0.06) 0 9px, rgba(50,25,8,0.07) 9px 13px, transparent 13px 31px), linear-gradient(180deg, #A06E40 0%, #82573A 100%)',
    bgTop: '#A06E40',
    bgBottom: '#82573A',
    dark: false,
    ...DARK_TEXT,
    pad: 'linen',
    hoop: 'wood',
    hoopColor: ['#E6C08A', '#A8743F'],
    fabric: '#F1E8D8',
    weave: ['rgba(255,255,255,0.5)', 'rgba(120,85,45,0.14)'],
    floss: ['#C0392B', '#2F4B7C', '#D19A2A', '#6B8F5E', '#9E2F25', '#3E6299'],
    pins: ['#B23A2E', '#2F4B7C'],
    dull: '#B9AFA3',
    dullFibre: '#DDD5CB',
    knotMark: '#3A2A1E',
    accent: '#B5462F',
    stitch: '#2B2118',
    stitchShadow: 'rgba(43,33,24,0.22)',
    threadShadow: 'rgba(72,46,20,0.32)',
    pinShadow: 'rgba(50,30,12,0.36)',
    hint: '#2FB5A0',
    satin: ['#C0392B', '#D19A2A', '#2F4B7C', '#6B8F5E', '#E07B67', '#E8C27A'],
  }),
  room({
    id: 'gingham',
    name: 'Picnic cloth',
    backdrop:
      'repeating-linear-gradient(0deg, rgba(204,58,66,0.30) 0 24px, transparent 24px 48px), repeating-linear-gradient(90deg, rgba(204,58,66,0.30) 0 24px, transparent 24px 48px), #FBF3EC',
    bgTop: '#F6E1DC',
    bgBottom: '#EFCFC9',
    dark: false,
    ...LIGHT_TEXT,
    pad: 'aida',
    hoop: 'bamboo',
    hoopColor: ['#EBCB95', '#B98D52'],
    fabric: '#FCFBF6',
    weave: ['rgba(255,255,255,0.8)', 'rgba(70,80,90,0.16)'],
    floss: ['#2E7D4F', '#C8323C', '#24365C', '#E0A526', '#4FA36F', '#3B5A94'],
    pins: ['#2E7D4F', '#C8323C'],
    dull: '#B5B5B0',
    dullFibre: '#DCDCD6',
    knotMark: '#1E2A3A',
    accent: '#C8323C',
    stitch: '#1E2A3A',
    stitchShadow: 'rgba(30,42,58,0.2)',
    threadShadow: 'rgba(60,40,30,0.28)',
    pinShadow: 'rgba(40,30,20,0.32)',
    hint: '#8A4FD8',
    satin: ['#2E7D4F', '#E0A526', '#C8323C', '#24365C', '#7FBF8F', '#F0C96A'],
  }),
  room({
    id: 'quilt',
    name: 'Quilting room',
    backdrop:
      'repeating-linear-gradient(0deg, rgba(90,60,70,0.18) 0 2px, transparent 2px 96px), repeating-linear-gradient(90deg, rgba(90,60,70,0.18) 0 2px, transparent 2px 96px), conic-gradient(from 0deg at 50% 50%, #EBCBBB 0 25%, #C9D8C5 0 50%, #F2E2B6 0 75%, #CFD8E8 0) 0 0 / 192px 192px',
    bgTop: '#E7D6C8',
    bgBottom: '#D8CCB8',
    dark: false,
    ...LIGHT_TEXT,
    pad: 'quilt',
    hoop: 'stitched',
    hoopColor: ['#F7F1E6', '#B9A48C'],
    fabric: '#F8F2E7',
    weave: ['rgba(255,255,255,0.6)', 'rgba(120,90,80,0.18)'],
    floss: ['#7A3E6B', '#23767A', '#E0634A', '#C99A2E', '#A0558F', '#3C9A9E'],
    pins: ['#7A3E6B', '#23767A'],
    dull: '#B8ADA8',
    dullFibre: '#DDD3CE',
    knotMark: '#3A2433',
    accent: '#7A3E6B',
    stitch: '#3A2433',
    stitchShadow: 'rgba(58,36,51,0.2)',
    threadShadow: 'rgba(70,40,50,0.28)',
    pinShadow: 'rgba(50,30,40,0.32)',
    hint: '#E8B04B',
    satin: ['#23767A', '#E0634A', '#C99A2E', '#7A3E6B', '#79B8BA', '#EFA08F'],
  }),
  room({
    id: 'mat',
    name: 'Cutting mat',
    backdrop:
      'repeating-linear-gradient(0deg, rgba(255,255,255,0.22) 0 1px, transparent 1px 120px), repeating-linear-gradient(90deg, rgba(255,255,255,0.22) 0 1px, transparent 1px 120px), repeating-linear-gradient(0deg, rgba(255,255,255,0.09) 0 1px, transparent 1px 24px), repeating-linear-gradient(90deg, rgba(255,255,255,0.09) 0 1px, transparent 1px 24px), linear-gradient(180deg, #2F6B4F 0%, #255A42 100%)',
    bgTop: '#2F6B4F',
    bgBottom: '#255A42',
    dark: true,
    ...DARK_TEXT,
    pad: 'canvas',
    hoop: 'flexi',
    hoopColor: ['#F28A6C', '#C4553A'],
    fabric: '#EDE3CF',
    weave: ['rgba(255,255,255,0.45)', 'rgba(110,90,60,0.2)'],
    floss: ['#D23A2F', '#1F5FAF', '#1C8C84', '#2B2B2B', '#E0663C', '#3E7DC9'],
    pins: ['#D23A2F', '#1F5FAF'],
    dull: '#ADA595',
    dullFibre: '#D5CEC0',
    knotMark: '#1E1E1E',
    accent: '#F28A6C',
    stitch: '#1E1E1E',
    stitchShadow: 'rgba(0,0,0,0.22)',
    threadShadow: 'rgba(50,40,20,0.32)',
    pinShadow: 'rgba(30,20,10,0.38)',
    hint: '#B865E0',
    satin: ['#1F5FAF', '#D23A2F', '#1C8C84', '#E9B949', '#7AA6DC', '#EE8A7F'],
  }),
  room({
    id: 'denim',
    name: 'Denim bench',
    backdrop:
      'repeating-linear-gradient(45deg, rgba(255,255,255,0.05) 0 2px, transparent 2px 6px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.08) 0 1px, transparent 1px 9px), linear-gradient(180deg, #34507E 0%, #22365A 100%)',
    bgTop: '#34507E',
    bgBottom: '#22365A',
    dark: true,
    ...DARK_TEXT,
    pad: 'denim',
    hoop: 'wood',
    hoopColor: ['#DDB27A', '#9C6A36'],
    fabric: '#3C5A8A',
    weave: ['rgba(255,255,255,0.10)', 'rgba(0,0,0,0.22)'],
    floss: ['#FFF3DC', '#F2B84B', '#FF8A6B', '#9CD3F5', '#FFD9A0', '#FFB3A0'],
    pins: ['#FFF3DC', '#FF8A6B'],
    dull: '#7184A6',
    dullFibre: '#93A3C0',
    knotMark: '#14223B',
    accent: '#F2B84B',
    stitch: '#FFF3DC',
    stitchShadow: 'rgba(0,0,0,0.35)',
    threadShadow: 'rgba(0,0,0,0.45)',
    pinShadow: 'rgba(0,0,0,0.5)',
    hint: '#5CF2C2',
    satin: ['#F2B84B', '#FF8A6B', '#9CD3F5', '#FFF3DC', '#F7D27F', '#FFB8A6'],
  }),
  room({
    id: 'night',
    name: 'Night lamp',
    backdrop:
      'radial-gradient(ellipse 70% 50% at 18% 6%, rgba(255,200,120,0.32) 0%, transparent 70%), radial-gradient(ellipse 60% 40% at 90% 100%, rgba(120,140,255,0.12) 0%, transparent 70%), linear-gradient(180deg, #1D2540 0%, #10162A 100%)',
    bgTop: '#1D2540',
    bgBottom: '#10162A',
    dark: true,
    ...DARK_TEXT,
    pad: 'felt',
    hoop: 'wood',
    hoopColor: ['#9C6B45', '#5A3A22'],
    fabric: '#2E3342',
    weave: ['rgba(255,255,255,0.07)', 'rgba(0,0,0,0.25)'],
    floss: ['#FFB38A', '#8FE3C0', '#C6A8FF', '#FFE08A', '#FF9DB0', '#9CD3F5'],
    pins: ['#FFB38A', '#C6A8FF'],
    dull: '#5E6476',
    dullFibre: '#7E8597',
    knotMark: '#0B0E16',
    accent: '#FFB38A',
    stitch: '#FFF4E4',
    stitchShadow: 'rgba(0,0,0,0.4)',
    threadShadow: 'rgba(0,0,0,0.5)',
    pinShadow: 'rgba(0,0,0,0.55)',
    hint: '#FF5FA2',
    satin: ['#8FE3C0', '#FFB38A', '#C6A8FF', '#FFE08A', '#9CD3F5', '#FF9DB0'],
  }),
  room({
    id: 'cork',
    name: 'Cork board',
    backdrop:
      'radial-gradient(rgba(80,40,12,0.30) 1px, transparent 1.6px) 0 0 / 7px 7px, radial-gradient(rgba(255,230,190,0.22) 1px, transparent 1.6px) 3px 4px / 9px 9px, linear-gradient(180deg, #A97A47 0%, #8E6237 100%)',
    bgTop: '#A97A47',
    bgBottom: '#8E6237',
    dark: false,
    ...DARK_TEXT,
    pad: 'felt',
    hoop: 'pinked',
    hoopColor: ['#F6CFCB', '#D9A39E'],
    fabric: '#F6D2CE',
    weave: ['rgba(255,255,255,0.25)', 'rgba(150,80,80,0.14)'],
    floss: ['#253A66', '#13796F', '#B3263A', '#5B3F8C', '#3A5A9A', '#1E9A8D'],
    pins: ['#253A66', '#13796F'],
    dull: '#BB9E9B',
    dullFibre: '#DCC6C3',
    knotMark: '#2A1F33',
    accent: '#B3263A',
    stitch: '#2A1F33',
    stitchShadow: 'rgba(42,31,51,0.22)',
    threadShadow: 'rgba(90,40,40,0.28)',
    pinShadow: 'rgba(70,30,30,0.34)',
    hint: '#E8B04B',
    satin: ['#253A66', '#13796F', '#B3263A', '#5B3F8C', '#6F86B8', '#6FBFB5'],
  }),
  room({
    id: 'window',
    name: 'Window seat',
    backdrop:
      'linear-gradient(115deg, rgba(255,255,255,0.55) 0 16%, transparent 16% 24%, rgba(255,255,255,0.4) 24% 38%, transparent 38% 100%), linear-gradient(180deg, #FBEFD9 0%, #F0D6B0 100%)',
    bgTop: '#FBEFD9',
    bgBottom: '#F0D6B0',
    dark: false,
    ...LIGHT_TEXT,
    pad: 'muslin',
    hoop: 'bamboo',
    hoopColor: ['#EED29C', '#C29A5B'],
    fabric: '#FCF8EF',
    weave: ['rgba(255,255,255,0.7)', 'rgba(150,120,80,0.10)'],
    floss: ['#3949AB', '#D8577E', '#4E9A5B', '#E98A2C', '#5C6BC0', '#E57A9A'],
    pins: ['#3949AB', '#D8577E'],
    dull: '#BDB6A8',
    dullFibre: '#DFD9CD',
    knotMark: '#1E2238',
    accent: '#D8577E',
    stitch: '#1E2238',
    stitchShadow: 'rgba(30,34,56,0.2)',
    threadShadow: 'rgba(90,60,30,0.26)',
    pinShadow: 'rgba(70,45,20,0.32)',
    hint: '#18A999',
    satin: ['#3949AB', '#E98A2C', '#4E9A5B', '#D8577E', '#8C9AE0', '#F3B26F'],
  }),
  room({
    id: 'velvet',
    name: 'Velvet sewing box',
    backdrop:
      'radial-gradient(ellipse 80% 60% at 50% 30%, rgba(255,140,170,0.20) 0%, transparent 70%), repeating-linear-gradient(90deg, rgba(0,0,0,0.06) 0 3px, transparent 3px 7px), linear-gradient(180deg, #842843 0%, #561629 100%)',
    bgTop: '#842843',
    bgBottom: '#561629',
    dark: true,
    ...DARK_TEXT,
    pad: 'satin',
    hoop: 'wood',
    hoopColor: ['#E8C48A', '#A77A3A'],
    fabric: '#FFF8EC',
    weave: ['rgba(255,255,255,0.6)', 'rgba(140,100,60,0.10)'],
    floss: ['#1F7A5C', '#22305A', '#C8962E', '#B3243C', '#2E9C78', '#3A4C86'],
    pins: ['#C8962E', '#1F7A5C'],
    dull: '#BDB3A6',
    dullFibre: '#E0D8CC',
    knotMark: '#2A1420',
    accent: '#E8C48A',
    stitch: '#2A1420',
    stitchShadow: 'rgba(42,20,32,0.22)',
    threadShadow: 'rgba(60,20,30,0.3)',
    pinShadow: 'rgba(50,10,20,0.36)',
    hint: '#3FC1FF',
    satin: ['#1F7A5C', '#C8962E', '#B3243C', '#22305A', '#79C2A6', '#E3C27A'],
  }),
  room({
    id: 'knit',
    name: 'Wool basket',
    backdrop:
      'linear-gradient(135deg, rgba(150,110,80,0.16) 25%, transparent 25%) -14px 0 / 28px 28px, linear-gradient(225deg, rgba(150,110,80,0.16) 25%, transparent 25%) -14px 0 / 28px 28px, linear-gradient(315deg, rgba(150,110,80,0.10) 25%, transparent 25%) 0 0 / 28px 28px, linear-gradient(45deg, rgba(150,110,80,0.10) 25%, transparent 25%) 0 0 / 28px 28px, #EFE3CF',
    bgTop: '#EFE3CF',
    bgBottom: '#E4D3B9',
    dark: false,
    ...LIGHT_TEXT,
    pad: 'linen',
    hoop: 'wood',
    hoopColor: ['#E0B983', '#A6773F'],
    fabric: '#FAF4E8',
    weave: ['rgba(255,255,255,0.55)', 'rgba(120,90,60,0.12)'],
    floss: ['#B5502F', '#2C7A7B', '#C9952B', '#49607A', '#D0704F', '#3E9A9B'],
    pins: ['#B5502F', '#2C7A7B'],
    dull: '#BBB0A0',
    dullFibre: '#DED5C8',
    knotMark: '#2E241B',
    accent: '#B5502F',
    stitch: '#2E241B',
    stitchShadow: 'rgba(46,36,27,0.2)',
    threadShadow: 'rgba(80,55,30,0.3)',
    pinShadow: 'rgba(60,40,20,0.34)',
    hint: '#8A4FD8',
    satin: ['#2C7A7B', '#C9952B', '#B5502F', '#49607A', '#7FBDBD', '#E6BE6E'],
  }),
];

export const STUDIO: Room = ROOMS[0]!;

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/**
 * The room of a knot: daily knots walk through the rooms in order (so two days in a row never
 * share one), everything else picks by id. ?room=<id> forces one in the local preview.
 */
export const roomFor = (knot: Pick<PublicKnot, 'id' | 'number'>): Room => {
  if (typeof location !== 'undefined') {
    const forced = new URLSearchParams(location.search).get('room');
    const hit = forced ? ROOMS.find((r) => r.id === forced) : undefined;
    if (hit) return hit;
  }
  if (knot.id === 'k_tutorial' || knot.id.startsWith('k_draft')) return STUDIO;
  const i = knot.number > 0 && knot.id.startsWith('d_') ? knot.number - 1 : hash(knot.id);
  return ROOMS[i % ROOMS.length]!;
};

const SATIN_INDEX: Record<ThreadColor, number> = { blue: 0, sky: 1, green: 2, rose: 3, coral: 4, gold: 5, plum: 3, ink: -1 };

/** Reveal satin for a region colour name: the room's own embroidery floss (main, alternate row). */
export const satinOf = (r: Room, color: ThreadColor): [string, string] => {
  const i = SATIN_INDEX[color];
  const base = i < 0 ? r.stitch : r.satin[i % r.satin.length]!;
  return [base, shade(base, r.dark && r.pad !== 'satin' ? -0.12 : 0.2)];
};

/** A hex colour with alpha, for glows. */
export const withAlpha = (hex: string, a: number): string => {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

/** WCAG relative luminance of #rrggbb. */
const luminance = (hex: string): number => {
  const n = parseInt(hex.slice(1, 7), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
};
export const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m) as [number, number];
  return (x + 0.05) / (y + 0.05);
};

/** The reversed logo colour, for backdrops where brand blue does not stand out. */
export const LOGO_REVERSED = BRAND.cream;

/**
 * Two-tone logo (decided 2026-12-07): brand blue where it reaches 3:1 against both ends of the room's
 * backdrop (the WCAG level for graphics and large text), otherwise the reversed cream logo.
 */
export const logoFor = (r: Pick<Room, 'bgTop' | 'bgBottom'>): string => {
  const worst = (c: string) => Math.min(contrast(c, r.bgTop), contrast(c, r.bgBottom));
  return worst(BRAND.ocean) >= 3 ? BRAND.ocean : LOGO_REVERSED;
};

/** Backdrop CSS variables for the room (the UI accent stays brand blue). */
export const applyRoom = (r: Room): void => {
  const root = document.documentElement;
  const logo = logoFor(r);
  // Chips and accents follow the logo: a reversed logo means a deep backdrop.
  const deep = r.dark || logo === LOGO_REVERSED;
  const vars: Record<string, string> = {
    '--room-bg': r.backdrop,
    '--bg-top': r.bgTop,
    '--bg-bottom': r.bgBottom,
    '--on-bg': r.onBg,
    '--on-bg-muted': r.onBgMuted,
    '--on-bg-chip': deep ? 'rgba(255, 244, 228, 0.16)' : 'rgba(255, 255, 255, 0.62)',
    '--on-bg-accent': deep ? '#BFD9F2' : logo,
    '--room-accent': r.accent,
    '--logo': logo,
  };
  Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
};

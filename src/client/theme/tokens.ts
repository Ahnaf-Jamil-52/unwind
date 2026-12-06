import { getPrefs } from '../prefs';
import type { KnotPalette, Mood, ThreadColor } from '../../shared/api';

export type ThemeName = 'linen' | 'denim';

export type Theme = {
  name: ThemeName;
  table: string;
  tableGrain: string;
  fabric: string;
  fabricWarp: string;
  fabricWeft: string;
  fabricSpeck: string;
  vignette: string;
  woodLight: string;
  woodMid: string;
  woodDark: string;
  woodGrain: string;
  threadShadow: string;
  crossed: string;
  crossedFibre: string;
  stitch: string;
  stitchShadow: string;
  pinHead: string;
  pinHeadLight: string;
  pinHeadDark: string;
  pinShadow: string;
  text: string;
  textMuted: string;
  accent: string;
  accentInk: string;
  card: string;
  cardStitch: string;
  cardEdge: string;
  good: string;
  bad: string;
};

export const THEMES: Record<ThemeName, Theme> = {
  linen: {
    name: 'linen',
    table: '#E6D8BF',
    tableGrain: 'rgba(120, 85, 45, 0.06)',
    fabric: '#F2E9D9',
    fabricWarp: 'rgba(130, 98, 60, 0.10)',
    fabricWeft: 'rgba(255, 255, 255, 0.55)',
    fabricSpeck: 'rgba(110, 80, 45, 0.10)',
    vignette: 'rgba(110, 75, 35, 0.16)',
    woodLight: '#F6E8D2',
    woodMid: '#E6CFAB',
    woodDark: '#C9AA80',
    woodGrain: 'rgba(120, 85, 45, 0.16)',
    threadShadow: 'rgba(72, 46, 20, 0.30)',
    crossed: '#C8432C',
    crossedFibre: '#F0A08F',
    stitch: '#1B2238',
    stitchShadow: 'rgba(27, 34, 56, 0.2)',
    pinHead: '#C9473A',
    pinHeadLight: '#F4A497',
    pinHeadDark: '#7E2018',
    pinShadow: 'rgba(50, 30, 12, 0.34)',
    text: '#2B2621',
    textMuted: '#6A6056',
    accent: '#B4691A',
    accentInk: '#FFF8EE',
    card: '#FAF4EA',
    cardStitch: 'rgba(120, 85, 45, 0.42)',
    cardEdge: 'rgba(120, 85, 45, 0.20)',
    good: '#1F8A8A',
    bad: '#D94A2E',
  },
  denim: {
    name: 'denim',
    table: '#151B2B',
    tableGrain: 'rgba(255, 255, 255, 0.025)',
    fabric: '#25344F',
    fabricWarp: 'rgba(255, 255, 255, 0.06)',
    fabricWeft: 'rgba(0, 0, 0, 0.20)',
    fabricSpeck: 'rgba(255, 255, 255, 0.05)',
    vignette: 'rgba(4, 8, 20, 0.50)',
    woodLight: '#E8D7BC',
    woodMid: '#C9AE88',
    woodDark: '#9C8160',
    woodGrain: 'rgba(60, 40, 20, 0.2)',
    threadShadow: 'rgba(0, 0, 0, 0.55)',
    crossed: '#EB7560',
    crossedFibre: '#FFC0B3',
    stitch: '#FFF4E4',
    stitchShadow: 'rgba(0, 0, 0, 0.35)',
    pinHead: '#E0604F',
    pinHeadLight: '#FFC2B8',
    pinHeadDark: '#8A2A1E',
    pinShadow: 'rgba(0, 0, 0, 0.5)',
    text: '#F4EEE4',
    textMuted: '#BDB5A8',
    accent: '#F0B95B',
    accentInk: '#2A2622',
    card: '#1F2B45',
    cardStitch: 'rgba(243, 231, 211, 0.36)',
    cardEdge: 'rgba(0, 0, 0, 0.40)',
    good: '#6CC7C2',
    bad: '#FF8A70',
  },
};

/**
 * Embroidery floss for the reveal, mapped onto the 4 brand colours (tints and shades only):
 * cool colours become teal, warm colours become coral, dark colours become ink.
 */
const flossPair = (base: string, theme: ThemeName): [string, string] =>
  theme === 'linen' ? [base, shadeHex(base, 0.22)] : [shadeHex(base, 0.15), shadeHex(base, 0.35)];
export const FLOSS: Record<ThreadColor, Record<ThemeName, [string, string]>> = {
  blue: { linen: flossPair('#1F8A8A', 'linen'), denim: flossPair('#1F8A8A', 'denim') },
  sky: { linen: flossPair('#5FB7B2', 'linen'), denim: flossPair('#5FB7B2', 'denim') },
  green: { linen: flossPair('#3D9E8F', 'linen'), denim: flossPair('#3D9E8F', 'denim') },
  coral: { linen: flossPair('#F25A3C', 'linen'), denim: flossPair('#F25A3C', 'denim') },
  rose: { linen: flossPair('#F58A70', 'linen'), denim: flossPair('#F58A70', 'denim') },
  gold: { linen: flossPair('#F7A27E', 'linen'), denim: flossPair('#F7A27E', 'denim') },
  plum: { linen: flossPair('#3A4366', 'linen'), denim: flossPair('#8A93B8', 'denim') },
  ink: { linen: ['#1B2238', '#2A3354'], denim: ['#FFF4E4', '#FFFFFF'] },
};

export const MOOD_LABEL: Record<Mood, string> = {
  dawn: 'dawn',
  rain: 'rain',
  night: 'night',
  ember: 'ember',
  tide: 'tide',
};

/** UNWIND has one light look (dark mode was dropped on 2026-12-05). */
export const preferredTheme = (): ThemeName => 'linen';

export const prefersReducedMotion = (): boolean => {
  const own = getPrefs().reduceMotion;
  if (own !== null) return own;
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
};

/** Push the theme into CSS variables used by unwind.css. */
export const applyTheme = (theme: Theme, mood: Mood, palette?: KnotPalette): void => {
  const linen = theme.name === 'linen';
  const vars: Record<string, string> = {
    '--table': theme.table,
    '--table-light': linen ? 'rgba(255, 248, 232, 0.65)' : 'rgba(80, 100, 150, 0.22)',
    '--table-shade': linen ? 'rgba(120, 85, 45, 0.18)' : 'rgba(0, 0, 0, 0.45)',
    '--table-grain': theme.tableGrain,
    '--text': theme.text,
    '--text-muted': theme.textMuted,
    '--accent': theme.accent,
    '--accent-ink': theme.accentInk,
    '--tag-edge': linen ? '#7E4710' : '#B07E2E',
    '--card': theme.card,
    '--card-stitch': theme.cardStitch,
    '--card-edge': theme.cardEdge,
    '--chip': linen ? 'rgba(120, 85, 45, 0.10)' : 'rgba(255, 255, 255, 0.08)',
    '--field': linen ? '#FFFCF6' : '#17223A',
    '--label': linen ? '#FFF8EE' : '#F3E7D3',
    '--label-ink': '#4E3626',
    '--label-stitch': 'rgba(78, 54, 38, 0.45)',
    '--scrim': linen ? 'rgba(242, 233, 217, 0.72)' : 'rgba(21, 27, 43, 0.70)',
    '--stitch': theme.stitch,
    '--good': theme.good,
    '--bad': theme.bad,
  };
  const root = document.documentElement;
  Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
  const contrast = getPrefs().highContrast;
  const sc = sceneFor(mood, theme.name, palette);
  const extra: Record<string, string> = {
    '--bg-top': sc.bgTop,
    '--bg-bottom': sc.bgBottom,
    '--ink': BRAND.ink,
    '--gingham': sc.gingham,
    '--on-bg': sc.onBg,
    '--on-bg-muted': sc.onBgMuted,
    '--accent': sc.accent,
    '--accent-ink': sc.accentInk,
    '--tag-edge': sc.tagEdge,
    '--yarn': sc.floss[0]!,
    '--yarn-2': sc.floss[1]!,
    '--yarn-3': sc.floss[2]!,
    '--pin-heart': sc.pins[0]!,
    '--surface': linen ? '#FFF9F0' : shadeHex(BRAND.ink, 0.1),
    '--accent-hover': shadeHex(sc.accent, -0.08),
    '--accent-card': palette?.surfaceAccent ?? sc.accent,
    '--accent-card-ink': palette?.surfaceAccentInk ?? sc.accentInk,
    '--on-bg-chip': 'rgba(255, 244, 228, 0.16)',
    '--accent-hi': shade(sc.accent, 0.28),
    '--accent-glow': `${sc.accent}66`,
    '--accent-text': linen ? shade(sc.accent, -0.3) : shade(sc.accent, 0.15),
    '--glass': linen ? 'rgba(255, 248, 238, 0.78)' : 'rgba(27, 34, 56, 0.62)',
    '--glass-border': linen ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.12)',
    '--glass-highlight': linen ? 'rgba(255, 255, 255, 0.9)' : 'rgba(255, 255, 255, 0.08)',
    '--shadow': linen ? 'rgba(10, 40, 45, 0.18)' : 'rgba(0, 0, 0, 0.35)',
    '--quiet-edge': linen ? 'rgba(20, 16, 50, 0.12)' : 'rgba(0, 0, 0, 0.45)',
    '--chip': linen ? 'rgba(27, 34, 56, 0.06)' : 'rgba(255, 244, 228, 0.08)',
    '--field': linen ? 'rgba(27, 34, 56, 0.06)' : 'rgba(255, 244, 228, 0.07)',
    '--text': linen ? BRAND.ink : BRAND.cream,
    '--text-muted': linen ? 'rgba(27, 34, 56, 0.66)' : 'rgba(255, 244, 228, 0.7)',
    '--focus': linen ? BRAND.ink : BRAND.cream,
    '--blob-a': linen ? shadeHex(BRAND.teal, 0.35) : BRAND.teal,
    '--blob-b': BRAND.coral,
    '--halo': linen ? 'rgba(255, 244, 228, 0.5)' : 'rgba(31, 138, 138, 0.35)',
  };
  Object.entries(extra).forEach(([k, v]) => root.style.setProperty(k, v));
  // High contrast: solid text, stronger chips and edges (WCAG AAA for body text on the cards).
  if (contrast) {
    const hc: Record<string, string> = {
      '--text-muted': linen ? 'rgba(27, 34, 56, 0.92)' : BRAND.cream,
      '--on-bg-muted': '#FFFFFF',
      '--on-bg-chip': 'rgba(10, 14, 28, 0.42)',
      '--chip': linen ? 'rgba(27, 34, 56, 0.14)' : 'rgba(255, 244, 228, 0.18)',
      '--field': linen ? 'rgba(27, 34, 56, 0.1)' : 'rgba(255, 244, 228, 0.12)',
    };
    Object.entries(hc).forEach(([k, v]) => root.style.setProperty(k, v));
  }
  root.style.colorScheme = linen ? 'light' : 'dark';
};

// ---------- Colourful mood scenes ----------
// Each knot's mood sets the tablecloth, the fabric tint, the floss box and the pin box.
// Free threads show their floss colour; crossed threads are dull and dashed, so colour
// literally returns to the knot as it is unwound.

export type Scene = {
  bgTop: string;
  bgBottom: string;
  gingham: string;
  onBg: string; // text colour readable on the tablecloth
  onBgMuted: string;
  fabric: string;
  floss: string[];
  pins: string[];
  dull: string; // crossed threads
  dullFibre: string;
  knotMark: string; // marks where two threads cross
  accent: string;
  accentInk: string;
  tagEdge: string;
};

/** The four brand colours. Everything on screen is one of these or a tint or shade of one. */
export const BRAND = {
  ink: '#1B2238',
  teal: '#1F8A8A',
  coral: '#F25A3C',
  cream: '#FFF4E4',
} as const;

const brandScene = (theme: ThemeName): Scene => {
  const { ink, teal, coral, cream } = BRAND;
  if (theme === 'linen') {
    return {
      bgTop: shadeHex(teal, 0.12), bgBottom: shadeHex(teal, -0.42), gingham: 'rgba(255,255,255,0.08)', onBg: cream, onBgMuted: 'rgba(255,244,228,0.78)',
      fabric: cream,
      floss: [coral, teal, shadeHex(coral, 0.3), shadeHex(teal, -0.25), shadeHex(coral, -0.18), shadeHex(teal, 0.3)],
      pins: [coral, shadeHex(coral, -0.12)],
      dull: '#A9A6A0', dullFibre: '#D6D2CB', knotMark: ink,
      accent: coral, accentInk: '#FFFFFF', tagEdge: shadeHex(coral, -0.38),
    };
  }
  return {
    bgTop: shadeHex(ink, 0.14), bgBottom: shadeHex(ink, -0.45), gingham: 'rgba(255,255,255,0.05)', onBg: cream, onBgMuted: 'rgba(255,244,228,0.72)',
    fabric: shadeHex(ink, 0.1),
    floss: [shadeHex(coral, 0.12), shadeHex(teal, 0.28), shadeHex(coral, 0.38), shadeHex(teal, 0.05), shadeHex(coral, -0.05), shadeHex(teal, 0.48)],
    pins: [coral, shadeHex(coral, 0.2)],
    dull: '#59607A', dullFibre: '#848BA6', knotMark: shadeHex(ink, -0.4),
    accent: coral, accentInk: '#FFFFFF', tagEdge: shadeHex(coral, -0.42),
  };
};

/** Mood only changes the music; visuals always use the brand palette. */
export const SCENES: Record<ThemeName, Scene> = { linen: brandScene('linen'), denim: brandScene('denim') };

/** A knot's scene: its own backdrop, accent, pins and threads; neutrals stay the brand ink and cream. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const sceneFor = (_mood: Mood, theme: ThemeName, palette?: KnotPalette): Scene => {
  const base = SCENES[theme];
  if (!palette) return base;
  const [a, b] = palette.threads;
  return {
    ...base,
    bgTop: palette.backdrop[0],
    bgBottom: palette.backdrop[1],
    floss: [a, b, shadeHex(a, 0.3), shadeHex(b, -0.22), shadeHex(a, -0.18), shadeHex(b, 0.3)],
    pins: [palette.surfaceAccent ?? palette.accent, shadeHex(palette.surfaceAccent ?? palette.accent, -0.14)],
    accent: palette.accent,
    accentInk: palette.accentInk,
    tagEdge: shadeHex(palette.accent, -0.38),
  };
};

/** Mix a hex colour toward white (amt > 0) or black (amt < 0). */
function shadeHex(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt));
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
export const shade = shadeHex;

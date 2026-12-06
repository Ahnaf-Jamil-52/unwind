// UNWIND brand mark: a coil of thread that unwinds into a straight line ending in a pin.
// The whole game in one glyph: a tangle becoming a line. Geometric so it reads at 16 px.

/**
 * Points of the brand mark in its 48 x 48 box: an Archimedean coil (about 1.6 turns) that leaves
 * heading right along the bottom, then a straight tail to the pin. Shared by the logo and the
 * opening scene, so the intro thread lands exactly on the mark.
 */
export const markPoints = (steps = 64, tailSteps = 12): { x: number; y: number }[] => {
  const cx = 19;
  const cy = 22;
  const turns = 1.6;
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = 2.2 + 11.3 * t;
    const a = Math.PI / 2 + (1 - t) * turns * Math.PI * 2;
    pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
  }
  const end = pts[pts.length - 1]!;
  for (let i = 1; i <= tailSteps; i++) pts.push({ x: end.x + ((40 - end.x) * i) / tailSteps, y: end.y });
  return pts;
};

/** Where the pin sits in the mark's 48 x 48 box. */
export const MARK_PIN = { x: 41.5, y: 35.5, r: 4.6 };

const spiralPath = (() => {
  const pts = markPoints();
  return `M ${pts.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' L ')}`;
})();

type MarkProps = { size?: number; thread?: string; pin?: string; title?: string };

/** The logo is one colour: the pin always matches the thread. */
export const BrandMark = ({ size = 40, thread = 'currentColor', pin, title }: MarkProps) => (
  <svg width={size} height={size} viewBox="0 0 48 48" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
    <path d={spiralPath} fill="none" stroke={thread} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="41.5" cy="35.5" r="4.6" fill={pin ?? thread} />
  </svg>
);

type WordmarkProps = { size?: number; color?: string; pin?: string };

/** "unwind" in Fredoka with a pin head for the dot of the i. */
export const Wordmark = ({ size = 44, color = 'currentColor', pin = 'currentColor' }: WordmarkProps) => (
  <span className="wordmark" style={{ fontSize: size, color }} aria-label="unwind" role="img">
    <span aria-hidden="true">unw</span>
    <span className="wordmark-i" aria-hidden="true">
      {'ı'}
      <span className="wordmark-pin" style={{ background: pin }} />
    </span>
    <span aria-hidden="true">nd</span>
  </span>
);

export const Lockup = ({ size = 34, color = 'currentColor' }: { size?: number; color?: string }) => (
  <span className="lockup" style={{ color }}>
    <BrandMark size={size * 1.25} thread={color} />
    <Wordmark size={size} color={color} />
  </span>
);

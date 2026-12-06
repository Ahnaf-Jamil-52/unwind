// Purl, the Unwind mascot: one soft shape with droopy ears and a knitted scarf. Kept deliberately simple.
// Drawn in SVG and animated with CSS (breathing, blinking, ear wiggle, scarf sway, waves),
// so she is alive on screen without any image files. The scarf takes the knot's accent colour.

import type { CSSProperties } from 'react';

export type MascotMood = 'idle' | 'happy' | 'wow' | 'think' | 'wink' | 'sleepy' | 'cheer';

const LINE = '#3E2A2A';
const FUR = '#FFF4E2';
const MOUTH = '#E2574C';
const YARN = '#F2B33D';
const YARN_LINE = '#D58F1C';

const scarf: CSSProperties = { fill: 'var(--accent-card, #7B3FA0)' };
const stroke = { stroke: LINE, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

const Eyes = ({ mood }: { mood: MascotMood }) => {
  const arc = (x: number, up: boolean) => (
    <path d={up ? `M${x - 4.5} 60 Q${x} 53 ${x + 4.5} 60` : `M${x - 4.5} 57 Q${x} 62 ${x + 4.5} 57`} fill="none" stroke={LINE} strokeWidth="3" strokeLinecap="round" />
  );
  if (mood === 'happy' || mood === 'cheer') return <g>{arc(61, true)}{arc(82, true)}</g>;
  if (mood === 'sleepy') return <g>{arc(61, false)}{arc(82, false)}</g>;
  const look = mood === 'think' ? { dx: -1.5, dy: -2 } : { dx: 0, dy: 0 };
  const big = mood === 'wow' ? 1.12 : 1;
  const eye = (x: number) => (
    <g>
      <ellipse cx={x + look.dx} cy={57 + look.dy} rx={4.5 * big} ry={7 * big} fill={LINE} />
      <circle cx={x + 1.4 + look.dx} cy={53.8 + look.dy} r={1.5} fill="#fff" />
    </g>
  );
  if (mood === 'wink') {
    return (
      <g>
        <g className="mascot-blink">{eye(61)}</g>
        {arc(82, true)}
      </g>
    );
  }
  return (
    <g className="mascot-blink">
      {eye(61)}
      {eye(82)}
    </g>
  );
};

const Mouth = ({ mood }: { mood: MascotMood }) => {
  if (mood === 'wow') return <ellipse cx="72" cy="69" rx="3.2" ry="3.8" fill={MOUTH} stroke={LINE} strokeWidth="1.6" />;
  if (mood === 'happy' || mood === 'cheer') return <path d="M68.5 67 Q72 72 75.5 67 Z" fill={MOUTH} stroke={LINE} strokeWidth="1.8" strokeLinejoin="round" />;
  if (mood === 'think') return <path d="M69.5 69 Q72 67.5 74.5 69" fill="none" stroke={LINE} strokeWidth="2" strokeLinecap="round" />;
  if (mood === 'sleepy') return <path d="M70 68.5 Q72 70 74 68.5" fill="none" stroke={LINE} strokeWidth="2" strokeLinecap="round" />;
  return <path d="M69.5 67.5 Q72 70 74.5 67.5" fill="none" stroke={LINE} strokeWidth="2" strokeLinecap="round" />;
};

/** Reaction marks around her head. */
const Marks = ({ mood }: { mood: MascotMood }) => {
  const ink = 'var(--mascot-mark, #F2B33D)';
  if (mood === 'cheer') {
    const star = (x: number, y: number, r: number) =>
      `M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3} Z`;
    return (
      <g fill={ink}>
        <path d={star(105, 18, 7)} />
        <path d={star(114, 34, 4)} />
        <path d={star(14, 26, 5)} />
      </g>
    );
  }
  if (mood === 'happy') {
    return (
      <g stroke={ink} strokeWidth="3.4" strokeLinecap="round">
        <path d="M100 22 L104 13" />
        <path d="M106 30 L114 25" />
        <path d="M94 17 L95 8" />
      </g>
    );
  }
  if (mood === 'wow') {
    return (
      <g fill={ink}>
        <rect x="101" y="9" width="4.4" height="14" rx="2.2" />
        <circle cx="103.2" cy="28.5" r="2.5" />
        <rect x="110" y="13" width="4" height="10" rx="2" />
        <circle cx="112" cy="27.5" r="2.2" />
      </g>
    );
  }
  if (mood === 'think') return <path d="M98 16 Q98 8 105 8 Q112 8 112 15 Q112 20 105 22 L105 26 M105 32 L105 32.5" fill="none" stroke={ink} strokeWidth="3.4" strokeLinecap="round" />;
  if (mood === 'sleepy') return <path d="M98 18 H107 L98 27 H107 M109 7 H115 L109 13 H115" fill="none" stroke={ink} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />;
  if (mood === 'wink') return <path d="M104 12 L106 18 L112 20 L106 22 L104 28 L102 22 L96 20 L102 18 Z" fill={ink} />;
  return null;
};

type MascotProps = {
  mood?: MascotMood;
  size?: number;
  /** Hug her yarn ball. */
  yarn?: boolean;
  className?: string;
  /** Accessible name; decorative when absent. */
  label?: string;
};

export const Mascot = ({ mood = 'idle', size = 64, yarn = false, className = '', label }: MascotProps) => (
  <svg
    className={`mascot is-${mood} ${className}`}
    width={size}
    height={size}
    viewBox="0 0 120 120"
    role={label ? 'img' : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : true}
  >
    <ellipse className="mascot-shadow" cx="62" cy="113" rx="32" ry="4.5" fill={LINE} opacity="0.12" />
    <g className="mascot-all">
      {/* Scarf tail behind her, swaying */}
      <path className="mascot-tail" d="M42 86 C33 90 25 98 21 108 L33 111 C36 103 42 96 48 92 Z" style={scarf} {...stroke} />
      {/* Two droopy ears tucked behind the head: only the soft tips show */}
      <path className="mascot-ear is-left" d="M48 30 C35 25 21 33 18 47 C16 56 22 61 29 57 C33 50 37 44 44 40 Z" fill={FUR} {...stroke} />
      <path className="mascot-ear is-right" d="M78 30 C91 25 105 33 108 47 C110 56 104 61 97 57 C93 50 89 44 82 40 Z" fill={FUR} {...stroke} />
      {/* One soft shape: a round head that settles into a little body */}
      <path
        className="mascot-head"
        d="M30 70 C26 46 40 25 63 24 C86 23 99 42 97 63 C96 73 93 79 89 84 C92 93 91 103 85 108 C78 111 46 111 40 108 C34 103 33 93 37 84 C33 80 31 76 30 70 Z"
        fill={FUR}
        {...stroke}
      />
      <g className="mascot-face">
        <Eyes mood={mood} />
        <Mouth mood={mood} />
      </g>
      {/* Knitted scarf */}
      <path d="M33 77 C50 86 76 87 96 75 L98 87 C78 99 50 98 34 90 Z" style={scarf} {...stroke} />
      {yarn && (
        <g className="mascot-yarn">
          <circle cx="92" cy="100" r="12" fill={YARN} {...stroke} />
          <path d="M82 96 C88 91 97 91 103 97 M82 104 C88 98 97 98 103 104" fill="none" stroke={YARN_LINE} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}
    </g>
    <g className="mascot-marks">
      <Marks mood={mood} />
    </g>
  </svg>
);

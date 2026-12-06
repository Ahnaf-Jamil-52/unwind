// Purl, the Unwind mascot: a wide oval head with a curly yarn antenna and pom-pom, a little body
// and a knitted scarf. A friendly nod to Reddit's spirit, drawn as our own character.
// SVG plus CSS animation (breathing, blinking, antenna bob, scarf sway, mood moves).
// The scarf takes the knot's accent colour.

import { useState, type CSSProperties } from 'react';
import { audio } from '../audio/engine';

export type MascotMood =
  'idle' | 'happy' | 'wow' | 'think' | 'wink' | 'sleepy' | 'cheer';

const LINE = '#3E2A2A';
const FUR = '#FFF6E8';
const MOUTH = '#E2574C';
const YARN = '#9CC3E6';
const YARN_LINE = '#4A86BF';

const scarf: CSSProperties = { fill: 'var(--accent-card, #7B3FA0)' };
const stroke = {
  stroke: LINE,
  strokeWidth: 3,
  strokeLinejoin: 'round' as const,
  strokeLinecap: 'round' as const,
};

const EYE_Y = 58;
const EYES = [47, 73];

const Eyes = ({ mood }: { mood: MascotMood }) => {
  const arc = (x: number, up: boolean) => (
    <path
      key={x}
      d={
        up
          ? `M${x - 4.8} ${EYE_Y + 3} Q${x} ${EYE_Y - 4} ${x + 4.8} ${EYE_Y + 3}`
          : `M${x - 4.8} ${EYE_Y} Q${x} ${EYE_Y + 5} ${x + 4.8} ${EYE_Y}`
      }
      fill="none"
      stroke={LINE}
      strokeWidth="3"
      strokeLinecap="round"
    />
  );
  if (mood === 'happy' || mood === 'cheer')
    return <g>{EYES.map((x) => arc(x, true))}</g>;
  if (mood === 'sleepy') return <g>{EYES.map((x) => arc(x, false))}</g>;
  const look = mood === 'think' ? { dx: 1.6, dy: -2 } : { dx: 0, dy: 0 };
  const big = mood === 'wow' ? 1.12 : 1;
  const eye = (x: number) => (
    <g key={x}>
      <ellipse
        cx={x + look.dx}
        cy={EYE_Y + look.dy}
        rx={4.6 * big}
        ry={7 * big}
        fill={LINE}
      />
      <circle
        cx={x + 1.5 + look.dx}
        cy={EYE_Y - 2.8 + look.dy}
        r={1.6}
        fill="#fff"
      />
    </g>
  );
  if (mood === 'wink') {
    return (
      <g>
        <g className="mascot-blink">{eye(EYES[0]!)}</g>
        {arc(EYES[1]!, true)}
      </g>
    );
  }
  return <g className="mascot-blink">{EYES.map(eye)}</g>;
};

const Mouth = ({ mood }: { mood: MascotMood }) => {
  if (mood === 'wow')
    return (
      <ellipse
        cx="60"
        cy="71"
        rx="3.4"
        ry="4"
        fill={MOUTH}
        stroke={LINE}
        strokeWidth="1.6"
      />
    );
  if (mood === 'happy' || mood === 'cheer')
    return (
      <path
        d="M55.5 68.5 Q60 75 64.5 68.5 Z"
        fill={MOUTH}
        stroke={LINE}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    );
  if (mood === 'think')
    return (
      <path
        d="M57 71 Q60 69.5 63 71"
        fill="none"
        stroke={LINE}
        strokeWidth="2"
        strokeLinecap="round"
      />
    );
  if (mood === 'sleepy')
    return (
      <path
        d="M58 70.5 Q60 72 62 70.5"
        fill="none"
        stroke={LINE}
        strokeWidth="2"
        strokeLinecap="round"
      />
    );
  return (
    <path
      d="M56.5 69 Q60 72.5 63.5 69"
      fill="none"
      stroke={LINE}
      strokeWidth="2"
      strokeLinecap="round"
    />
  );
};

/** Reaction marks, placed on the side away from the antenna. */
const Marks = ({ mood }: { mood: MascotMood }) => {
  const ink = 'var(--mascot-mark, #5E9BD1)';
  if (mood === 'cheer') {
    const star = (x: number, y: number, r: number) =>
      `M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3} Z`;
    return (
      <g fill={ink}>
        <path d={star(107, 32, 6.5)} />
        <path d={star(114, 46, 3.6)} />
        <path d={star(14, 22, 5)} />
        <path d={star(8, 36, 3.2)} />
      </g>
    );
  }
  if (mood === 'happy') {
    return (
      <g stroke={ink} strokeWidth="3.4" strokeLinecap="round">
        <path d="M20 26 L15 18" />
        <path d="M13 34 L5 30" />
        <path d="M27 21 L26 12" />
      </g>
    );
  }
  if (mood === 'wow') {
    return (
      <g fill={ink}>
        <rect x="14" y="10" width="4.4" height="14" rx="2.2" />
        <circle cx="16.2" cy="29.5" r="2.5" />
        <rect x="5" y="14" width="4" height="10" rx="2" />
        <circle cx="7" cy="28.5" r="2.2" />
      </g>
    );
  }
  if (mood === 'think')
    return (
      <path
        d="M8 18 Q8 10 15 10 Q22 10 22 17 Q22 22 15 24 L15 28 M15 34 L15 34.5"
        fill="none"
        stroke={ink}
        strokeWidth="3.4"
        strokeLinecap="round"
      />
    );
  if (mood === 'sleepy')
    return (
      <path
        d="M100 30 H109 L100 39 H109 M111 19 H117 L111 25 H117"
        fill="none"
        stroke={ink}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  if (mood === 'wink')
    return (
      <path
        d="M106 24 L108 30 L114 32 L108 34 L106 40 L104 34 L98 32 L104 30 Z"
        fill={ink}
      />
    );
  return null;
};

type MascotProps = {
  mood?: MascotMood;
  size?: number;
  /** Hold her yarn ball. */
  yarn?: boolean;
  className?: string;
  /** Accessible name; decorative when absent. */
  label?: string;
};

export const Mascot = ({
  mood = 'idle',
  size = 64,
  yarn = false,
  className = '',
  label,
}: MascotProps) => {
  // Tap Purl and she squeaks and bounces.
  const [boop, setBoop] = useState(0);
  return (
    <svg
      key={boop}
      className={`mascot is-${mood} ${boop ? 'is-booped' : ''} ${className}`}
      onPointerDown={() => {
        audio.boop();
        setBoop((b) => b + 1);
      }}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <ellipse
        className="mascot-shadow"
        cx="60"
        cy="113"
        rx="30"
        ry="4.5"
        fill={LINE}
        opacity="0.12"
      />
      <g className="mascot-all">
        {/* Scarf tail behind her, swaying */}
        <path
          className="mascot-tail"
          d="M42 88 C33 92 27 99 23 108 L35 111 C38 103 43 97 49 93 Z"
          style={scarf}
          {...stroke}
        />
        {/* Little body */}
        <path
          d="M43 84 C39 95 41 105 48 108 L72 108 C79 105 81 95 77 84 Z"
          fill={FUR}
          {...stroke}
        />
        <g className="mascot-head">
          {/* Curly yarn antenna with a pom-pom */}
          <g className="mascot-antenna">
            <path
              d="M62 33 C61 26 66 23 69 20 C72 17 70 12 66 13 C62 14 64 20 70 19 C75 18 78 14 80 10"
              fill="none"
              {...stroke}
            />
            <g className="mascot-pompom">
              <circle cx="83" cy="8" r="6.5" fill={YARN} {...stroke} />
              <path
                d="M79.5 6.5 Q83 4 86.5 6.5 M79.5 10 Q83 7.5 86.5 10"
                fill="none"
                stroke={YARN_LINE}
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </g>
          </g>
          {/* Wide oval head */}
          <ellipse cx="60" cy="58" rx="38" ry="26" fill={FUR} {...stroke} />
          <Eyes mood={mood} />
          <Mouth mood={mood} />
        </g>
        {/* Knitted scarf around the neck */}
        <path
          d="M36 80 C48 88 72 88 84 80 L86 91 C72 99 48 99 34 91 Z"
          style={scarf}
          {...stroke}
        />
        {yarn && (
          <g className="mascot-yarn">
            <circle cx="88" cy="101" r="11" fill={YARN} {...stroke} />
            <path
              d="M79 97 C84 93 92 93 97 98 M79 104 C84 99 92 99 97 104"
              fill="none"
              stroke={YARN_LINE}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </g>
        )}
      </g>
      <g className="mascot-marks">
        <Marks mood={mood} />
      </g>
    </svg>
  );
};

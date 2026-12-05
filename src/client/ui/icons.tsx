// Hand-drawn stroke icons in the yarn style. All decorative unless labelled by the parent.

type IconProps = { size?: number; color?: string };

export const NeedleIcon = ({ size = 22, color = 'currentColor' }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round">
    <path d="M4 20 L17.5 6.5" />
    <ellipse cx="18.6" cy="5.4" rx="2.2" ry="1.2" transform="rotate(-45 18.6 5.4)" />
    <path d="M4 20 C 7 17, 10 19, 12 16 S 16 15, 15 12" strokeDasharray="1.6 2.2" />
  </svg>
);

export const ThreadIcon = ({ size = 20, color = 'currentColor' }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round">
    <path d="M4 7 C 9 7, 15 17, 20 17" />
    <path d="M4 17 C 9 17, 15 7, 20 7" />
  </svg>
);

/** One remaining guess: a plain dot. A used guess becomes an empty ring. */
export const GuessDot = ({ size = 12, used = false }: IconProps & { used?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
    {used ? (
      <circle cx="6" cy="6" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.45" />
    ) : (
      <circle cx="6" cy="6" r="5.2" fill="currentColor" />
    )}
  </svg>
);

export const SoundIcon = ({ size = 22, muted = false }: IconProps & { muted?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
    {muted ? (
      <path d="M16 9.5l5 5M21 9.5l-5 5" />
    ) : (
      <>
        <path d="M15.5 9a4.2 4.2 0 0 1 0 6" />
        <path d="M18.2 6.5a7.8 7.8 0 0 1 0 11" />
      </>
    )}
  </svg>
);

export const ThemeIcon = ({ size = 22, dark = false }: IconProps & { dark?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    {dark ? (
      <path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" />
    ) : (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5" />
      </>
    )}
  </svg>
);

/** Leaderboard: three plain bars. */
export const BoardIcon = ({ size = 22 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
    <path d="M6 19V12M12 19V6M18 19V10" />
  </svg>
);

export const CloseIcon = ({ size = 20 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export const ShareIcon = ({ size = 20 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 15V4M7.5 8.5L12 4l4.5 4.5" />
    <path d="M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13" />
  </svg>
);

export const SpoolIcon = ({ size = 40, color = 'currentColor' }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round">
    <rect x="9" y="7" width="22" height="4" rx="2" />
    <rect x="9" y="29" width="22" height="4" rx="2" />
    <path d="M12 13 C 18 15, 22 11, 28 13 M12 17 C 18 19, 22 15, 28 17 M12 21 C 18 23, 22 19, 28 21 M12 25 C 18 27, 22 23, 28 25" />
  </svg>
);

export const StarStitch = ({ size = 18 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" strokeDasharray="2.4 1.6" />
  </svg>
);

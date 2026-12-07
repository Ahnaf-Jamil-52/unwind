import type { ReactNode } from 'react';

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

// ---------- Action and label icons: 24 box, 2 px stroke, rounded, never emoji-like ----------

type Ic = { size?: number | undefined };
const Line = ({ size = 18, children }: Ic & { children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

export const PlayIcon = ({ size }: Ic) => (
  <Line size={size}>
    <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" />
  </Line>
);
export const RefreshIcon = ({ size }: Ic) => (
  <Line size={size}>
    <path d="M20 12a8 8 0 1 1-2.34-5.66" />
    <path d="M20 4v5h-5" />
  </Line>
);
export const CopyIcon = ({ size }: Ic) => (
  <Line size={size}>
    <rect x="9" y="9" width="11" height="11" rx="2.5" />
    <path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9" />
  </Line>
);
export const LinkIcon = ({ size }: Ic) => (
  <Line size={size}>
    <path d="M10 14a4.5 4.5 0 0 0 6.36 0l3-3a4.5 4.5 0 0 0-6.36-6.36l-1 1" />
    <path d="M14 10a4.5 4.5 0 0 0-6.36 0l-3 3a4.5 4.5 0 0 0 6.36 6.36l1-1" />
  </Line>
);
export const CommentIcon = ({ size }: Ic) => (
  <Line size={size}>
    <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V17H6.5A2.5 2.5 0 0 1 4 14.5z" />
  </Line>
);
export const CalendarIcon = ({ size }: Ic) => (
  <Line size={size}>
    <rect x="4" y="5.5" width="16" height="14.5" rx="2.5" />
    <path d="M8 3.5v4M16 3.5v4M4 10h16" />
  </Line>
);
export const UserIcon = ({ size }: Ic) => (
  <Line size={size}>
    <circle cx="12" cy="8.5" r="3.5" />
    <path d="M5 19.5a7 7 0 0 1 14 0" />
  </Line>
);
export const UsersIcon = ({ size }: Ic) => (
  <Line size={size}>
    <circle cx="9" cy="9" r="3.2" />
    <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
    <path d="M15.5 6.2a3.2 3.2 0 0 1 0 5.6M17 13.6a5.5 5.5 0 0 1 3.5 5.4" />
  </Line>
);
export const GlobeIcon = ({ size }: Ic) => (
  <Line size={size}>
    <circle cx="12" cy="12" r="8" />
    <path d="M4 12h16M12 4c2.5 2.3 3.6 5 3.6 8s-1.1 5.7-3.6 8c-2.5-2.3-3.6-5-3.6-8S9.5 6.3 12 4z" />
  </Line>
);
export const UserPlusIcon = ({ size }: Ic) => (
  <Line size={size}>
    <circle cx="10" cy="8.5" r="3.5" />
    <path d="M3.5 19.5a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6" />
  </Line>
);
export const UserCheckIcon = ({ size }: Ic) => (
  <Line size={size}>
    <circle cx="10" cy="8.5" r="3.5" />
    <path d="M3.5 19.5a6.5 6.5 0 0 1 13 0M16.5 11l2 2 3.5-4" />
  </Line>
);
export const ClockIcon = ({ size }: Ic) => (
  <Line size={size}>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 7.5V12l3 2" />
  </Line>
);
export const EyeOffIcon = ({ size }: Ic) => (
  <Line size={size}>
    <path d="M3.5 12S6.5 6 12 6c1.6 0 3 .5 4.2 1.2M20.5 12S17.5 18 12 18c-1.6 0-3-.5-4.2-1.2" />
    <path d="M4 20 20 4" />
  </Line>
);
export const BellIcon = ({ size }: Ic) => (
  <Line size={size}>
    <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z" />
    <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
  </Line>
);
export const ChevronLeftIcon = ({ size = 20 }: Ic) => (
  <Line size={size}>
    <path d="M14.5 6 8.5 12l6 6" />
  </Line>
);
export const ChevronRightIcon = ({ size = 20 }: Ic) => (
  <Line size={size}>
    <path d="m9.5 6 6 6-6 6" />
  </Line>
);
export const SettingsIcon = ({ size = 22 }: Ic) => (
  <Line size={size}>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2.2" />
    <circle cx="9" cy="17" r="2.2" />
  </Line>
);
/** Reddit-style upvote arrow (outline, or filled when voted). */
export const UpvoteIcon = ({ size = 20, filled = false }: Ic & { filled?: boolean }) => (
  <Line size={size}>
    <path d="M12 4.5 4.5 12.5H9v7h6v-7h4.5Z" fill={filled ? 'currentColor' : 'none'} />
  </Line>
);

/** A pin head with a cross stitch: pins sewn home. */
export const PinIcon = ({ size = 20 }: Ic) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <circle cx="12" cy="12" r="6.5" />
    <path d="M8.6 8.6 L15.4 15.4 M15.4 8.6 L8.6 15.4" strokeWidth="1.8" />
  </svg>
);

/** Shelves of books: the knot library. */
export const LibraryIcon = ({ size = 22 }: Ic) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 4 v16 M9 4 v16 M13.5 5.5 l4 14" />
    <path d="M3 20 h18" />
  </svg>
);

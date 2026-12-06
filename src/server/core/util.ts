// Small helpers shared by the server routes. All gameplay time is UTC (plan.md rule 10).

export const DAY_MS = 86_400_000;

/** YYYY-MM-DD for a time in ms (UTC). */
export const isoDay = (ms: number): string =>
  new Date(ms).toISOString().slice(0, 10);

export const todayUtc = (): string => isoDay(Date.now());

/** Days since 1970-01-01 for a YYYY-MM-DD date. */
export const dayIndex = (date: string): number =>
  Math.round(Date.parse(`${date}T00:00:00Z`) / DAY_MS);

export const addDays = (date: string, days: number): string =>
  isoDay(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS);

export const isIsoDate = (s: unknown): s is string =>
  typeof s === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  !Number.isNaN(Date.parse(s));

/** Random id made of letters and digits (safe in Redis keys and realtime channel names). */
export const randomId = (len = 16): string => {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < len; i++)
    out += abc[Math.floor(Math.random() * abc.length)];
  return out;
};

export const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

export const round2 = (v: number) => Math.round(v * 100) / 100;

export const parseJson = <T>(raw: string | undefined | null): T | null => {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

/** Usernames as Reddit allows them; anything else is rejected before it reaches Redis. */
export const cleanUsername = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null;
  const u = raw.trim().replace(/^\/?u\//i, '');
  return /^[A-Za-z0-9_-]{2,24}$/.test(u) ? u : null;
};

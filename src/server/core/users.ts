// Players: streaks, flair, moderator and maker status, friends, avatars. Keyed by username, with the
// Reddit user id kept on the record for notifications.

import { context, reddit, redis } from '@devvit/web/server';
import { addDays, parseJson, todayUtc } from './util';

export const U = {
  user: (name: string) => `user:${name}`,
  friends: (name: string) => `friends:${name}`,
  /** username -> '1' for players who joined through the game (Community leaderboard scope). */
  members: 'members',
  /** username -> JSON { approvedAt, knots } */
  makers: 'makers',
  mod: (name: string) => `modcache:${name}`,
  avatar: (name: string) => `avatar:${name}`,
  /** username -> ISO date: judges who unlocked the knot library with the pass code. */
  judges: 'judges',
  /** The judges' pass code, set by a moderator (absent = no pass). */
  judgeCode: 'judge:code',
  /** Wrong pass code attempts in the last hour (brute force guard). */
  judgeTries: (name: string) => `judgetries:${name}`,
  /** Reddit user ids that solved the day's knot (the reminder skips them). */
  solvedIds: (date: string) => `solvedids:${date}`,
} as const;

export type UserRecord = {
  id: string;
  streak: number;
  best: number;
  lastSolved: string;
  tutorialDone: boolean;
};

export const getUser = async (name: string): Promise<UserRecord> => {
  const h = await redis.hGetAll(U.user(name));
  return {
    id: h.id ?? '',
    streak: Number(h.streak ?? 0),
    best: Number(h.best ?? 0),
    lastSolved: h.lastSolved ?? '',
    tutorialDone: h.tutorialDone === '1',
  };
};

/** The streak as it stands today: it only survives if the last solve was today or yesterday. */
export const liveStreak = (
  u: UserRecord,
  today: string = todayUtc()
): number =>
  u.lastSolved === today || u.lastSolved === addDays(today, -1) ? u.streak : 0;

/** Keep the user id on the record (notifications need it) and mark the tutorial as seen. */
export const touchUser = async (
  name: string,
  fields: Record<string, string> = {}
) => {
  const userId = context.userId;
  await redis.hSet(U.user(name), {
    ...(userId ? { id: userId } : {}),
    ...fields,
  });
};

const FLAIRS: Record<number, string> = {
  3: '3 day streak',
  7: '7 day streak',
  30: '30 day streak',
};

/**
 * A solved daily knot on its own day extends the streak (past and community knots never do).
 * Returns the new streak and the flair earned, if this solve reached a milestone.
 */
export const recordDailySolve = async (
  name: string,
  date: string
): Promise<{ streak: number; newFlair: string | null }> => {
  const u = await getUser(name);
  if (context.userId) {
    await redis.hSet(U.solvedIds(date), { [context.userId]: '1' });
    await redis.expire(U.solvedIds(date), 2 * 86_400);
  }
  if (u.lastSolved === date) return { streak: u.streak, newFlair: null };
  const streak = u.lastSolved === addDays(date, -1) ? u.streak + 1 : 1;
  await redis.hSet(U.user(name), {
    streak: String(streak),
    best: String(Math.max(u.best, streak)),
    lastSolved: date,
  });
  const flair = FLAIRS[streak] ?? null;
  if (!flair) return { streak, newFlair: null };
  try {
    await reddit.setUserFlair({
      subredditName: context.subredditName,
      username: name,
      text: flair,
    });
    return { streak, newFlair: flair };
  } catch (err) {
    console.error('setUserFlair failed', err);
    return { streak, newFlair: flair };
  }
};

export const isMod = async (name: string | null): Promise<boolean> => {
  if (!name) return false;
  const cached = await redis.get(U.mod(name));
  if (cached === '1' || cached === '0') return cached === '1';
  let mod = false;
  try {
    const list = await reddit
      .getModerators({ subredditName: context.subredditName, username: name })
      .all();
    mod = list.some((m) => m.username.toLowerCase() === name.toLowerCase());
  } catch (err) {
    console.error('getModerators failed', err);
  }
  await redis.set(U.mod(name), mod ? '1' : '0', {
    expiration: new Date(Date.now() + 10 * 60_000),
  });
  return mod;
};

export type MakerInfo = { approvedAt: string; knots: number };

export const getMakers = async (): Promise<
  { username: string; approvedAt: string; knots: number }[]
> => {
  const all = await redis.hGetAll(U.makers);
  return Object.entries(all)
    .map(([username, raw]) => ({
      username,
      ...(parseJson<MakerInfo>(raw) ?? { approvedAt: '', knots: 0 }),
    }))
    .sort((a, b) => a.username.localeCompare(b.username));
};

export const isMaker = async (name: string | null): Promise<boolean> =>
  name ? Boolean(await redis.hGet(U.makers, name)) : false;

export const bumpMakerKnots = async (name: string) => {
  const info = parseJson<MakerInfo>(await redis.hGet(U.makers, name));
  if (info)
    await redis.hSet(U.makers, {
      [name]: JSON.stringify({ ...info, knots: info.knots + 1 }),
    });
};

export const getFriends = async (name: string): Promise<string[]> =>
  redis.hKeys(U.friends(name));

export const isMember = async (name: string): Promise<boolean> =>
  Boolean(await redis.hGet(U.members, name));

/** Reddit avatar, cached for a day (empty string means none). */
export const avatarOf = async (name: string): Promise<string | null> => {
  const cached = await redis.get(U.avatar(name));
  if (cached !== undefined && cached !== null) return cached || null;
  const url = await reddit
    .getSnoovatarUrl(name)
    .then((u) => u ?? '')
    .catch(() => '');
  await redis.set(U.avatar(name), url, {
    expiration: new Date(Date.now() + 86_400_000),
  });
  return url || null;
};

/** Judges who entered the pass code, by name. */
export const getJudges = async (): Promise<string[]> =>
  (await redis.hKeys(U.judges)).sort((a, b) => a.localeCompare(b));

/** The knot library (play any drawing, unranked) is open to moderators and pass holders. */
export const hasLibrary = async (name: string | null): Promise<boolean> => {
  if (!name) return false;
  if (await redis.hGet(U.judges, name)) return true;
  return isMod(name);
};

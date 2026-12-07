// Knot storage: daily knots by date, community knots, and what is safe to send before a solve.

import { redis } from '@devvit/web/server';
import type { PublicKnot } from '../../shared/api';
import { countCrossings, type Pt } from '../../shared/geometry';
import { BRAND_KNOT_PALETTE, type SeedKnot } from '../../shared/knots';
import { ALL_KNOTS } from '../../shared/library';
import type { BuiltKnot } from '../../shared/maker';
import { scrambleKnot, simplify, songSecondsFor } from '../../shared/scramble';
import { addDays, dayIndex, parseJson, randomId, todayUtc } from './util';

/** The daily queue: the seed knots, then the drawing library (one picture per day, in order). */
const DAILY_QUEUE: SeedKnot[] = ALL_KNOTS;

export type StoredKnot = SeedKnot & {
  date: string;
  scrambled: Pt[];
  startCrossings: number;
  par: number;
  source: 'daily' | 'community';
  /** The seed or community knot this daily was made from. */
  baseId: string;
  /** Scramble rules version; older daily knots are re-scrambled on first use (see ensureDay). */
  rules?: number;
};

/**
 * v2 (2026-12-06): easier weekday crossing bands, no pin starting within 0.18 of home.
 * v3 (2026-12-07): no free pin starts on top of another pin.
 * v4 (2026-12-07): local tangle (each pin starts 0.17 to 0.33 from home), clock scales with pin count.
 */
const RULES = 4;

export const K = {
  knot: (id: string) => `knot:${id}`,
  daily: (date: string) => `daily:${date}`,
  dailyPost: (date: string) => `dailypost:${date}`,
  /** Sorted set of published dates (member YYYY-MM-DD, score day index). */
  days: 'days',
  seq: 'daily:seq',
  seedIndex: 'daily:seedidx',
  dayLock: (date: string) => `daylock:${date}`,
  post: (postId: string) => `post:${postId}`,
  /** Community knots by post score (Top) and by approval time (New). */
  communityTop: 'community:top',
  communityNew: 'community:new',
  featured: 'community:featured',
} as const;

export const parFor = (knot: Pick<SeedKnot, 'home'>) =>
  Math.max(6, Math.round(knot.home.length * 0.75));

export const loadKnot = async (id: string): Promise<StoredKnot | null> =>
  parseJson<StoredKnot>(await redis.get(K.knot(id)));

export const saveKnot = async (knot: StoredKnot) => {
  await redis.set(K.knot(knot.id), JSON.stringify(knot));
};

/** Starting crossings by UTC weekday (0 = Sunday): gentle on Monday, a little harder toward Saturday. */
const WEEKDAY_BANDS: [number, number][] = [
  [22, 28],
  [18, 24],
  [20, 26],
  [22, 28],
  [24, 30],
  [26, 32],
  [28, 34],
];
export const bandFor = (date: string): [number, number] =>
  WEEKDAY_BANDS[new Date(`${date}T00:00:00Z`).getUTCDay()]!;

const finish = (
  base: SeedKnot,
  id: string,
  date: string,
  number: number,
  source: StoredKnot['source'],
  seed: number
): StoredKnot => {
  const scrambled = scrambleKnot(
    base,
    seed,
    source === 'community' ? [20, 28] : bandFor(date)
  );
  return {
    ...base,
    id,
    number,
    date,
    seed,
    scrambled,
    startCrossings: countCrossings(scrambled, base.edges),
    par: parFor(base),
    songSeconds: songSecondsFor(base),
    source,
    baseId: base.id,
    rules: RULES,
  };
};

const isSunday = (date: string) =>
  new Date(`${date}T00:00:00Z`).getUTCDay() === 0;

/** The best approved community knot that has not been a daily yet (for Sunday picks). */
const nextCommunityPick = async (): Promise<StoredKnot | null> => {
  const top = await redis.zRange(K.communityTop, 0, 9, {
    by: 'rank',
    reverse: true,
  });
  for (const { member } of top) {
    if (await redis.hGet(K.featured, member)) continue;
    const knot = await loadKnot(member);
    if (knot) return knot;
  }
  return null;
};

/** What tomorrow's knot will be made from (no side effects), for the start card teaser. */
export const predictNext = async (date: string): Promise<SeedKnot> => {
  if (isSunday(date)) {
    const pick = await nextCommunityPick();
    if (pick) return pick;
  }
  const used = Number((await redis.get(K.seedIndex)) ?? '0');
  return DAILY_QUEUE[used % DAILY_QUEUE.length]!;
};

/** Knot ids hold only letters, digits and underscores, so they are safe in realtime channel names. */
const dailyId = (date: string) => `d_${date.replace(/-/g, '')}`;

/**
 * The knot of a day, created on first use (by the scheduler at 00:00 UTC, or by the first visitor
 * if the scheduler has not run yet). Sundays feature a community knot when one is waiting.
 */
export const ensureDay = async (
  date: string = todayUtc()
): Promise<StoredKnot> => {
  for (let attempt = 0; attempt < 20; attempt++) {
    const id = await redis.get(K.daily(date));
    if (id) {
      const knot = await loadKnot(id);
      if (knot && knot.rules !== RULES) {
        // Made under older scramble rules: a fresh tangle of the same picture (homes never change).
        const fresh = finish(
          knot,
          knot.id,
          knot.date,
          knot.number,
          knot.source,
          knot.seed
        );
        await saveKnot({ ...fresh, baseId: knot.baseId });
        return { ...fresh, baseId: knot.baseId };
      }
      if (knot) return knot;
    }
    // incrBy is atomic: only the first caller sees 1 and builds the day.
    const gotLock = (await redis.incrBy(K.dayLock(date), 1)) === 1;
    if (gotLock) await redis.expire(K.dayLock(date), 15);
    if (gotLock) {
      try {
        const raced = await redis.get(K.daily(date));
        if (raced) {
          const knot = await loadKnot(raced);
          if (knot) return knot;
        }
        let base: SeedKnot | null = null;
        if (isSunday(date)) {
          const pick = await nextCommunityPick();
          if (pick) {
            base = pick;
            await redis.hSet(K.featured, { [pick.id]: date });
          }
        }
        if (!base) {
          const used = await redis.incrBy(K.seedIndex, 1);
          base = DAILY_QUEUE[(used - 1) % DAILY_QUEUE.length]!;
        }
        const number = await redis.incrBy(K.seq, 1);
        const knot = finish(
          base,
          dailyId(date),
          date,
          number,
          'daily',
          base.seed + number * 7919
        );
        await saveKnot(knot);
        await redis.set(K.daily(date), knot.id);
        await redis.zAdd(K.days, { member: date, score: dayIndex(date) });
        return knot;
      } finally {
        await redis.del(K.dayLock(date));
      }
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`could not create the knot for ${date}`);
};

/** The knot of a published day, or null (never creates past or future days). */
export const knotOfDay = async (date: string): Promise<StoredKnot | null> => {
  const id = await redis.get(K.daily(date));
  return id ? loadKnot(id) : null;
};

export const publishedDays = async (): Promise<string[]> => {
  const rows = await redis.zRange(K.days, 0, -1, { by: 'rank' });
  return rows.map((r) => r.member);
};

/** Turn an approved maker drawing into a stored community knot. */
export const createCommunityKnot = async (
  b: BuiltKnot,
  creator: string
): Promise<StoredKnot> => {
  const base: SeedKnot = {
    id: `c_${randomId(10)}`,
    number: 0,
    mood: b.mood,
    creator,
    answer: b.answer,
    aliases: [b.answer, ...b.aliases.filter((a) => a !== b.answer)],
    close: b.close,
    home: b.home,
    edges: b.allEdges,
    edgeKinds: b.edgeKinds,
    anchors: b.anchors,
    regions: b.regions,
    dots: [],
    motion: b.motion,
    facing: b.facing,
    palette: BRAND_KNOT_PALETTE,
    bpm: 74,
    songSeconds: 90,
    seed: Math.floor(Math.random() * 9000) + 100,
  };
  const knot = finish(base, base.id, todayUtc(), 0, 'community', base.seed);
  await saveKnot(knot);
  await redis.zAdd(K.communityTop, { member: knot.id, score: 0 });
  await redis.zAdd(K.communityNew, { member: knot.id, score: Date.now() });
  return knot;
};

/** A few rough blobs of the picture (never readable), for teasers and the community list. */
export const silhouetteOf = (
  knot: Pick<SeedKnot, 'regions' | 'home'>
): Pt[][] =>
  knot.regions
    .map((reg) =>
      simplify(
        reg.nodes.map((i) => knot.home[i]!),
        0.13
      )
    )
    .filter((s) => s.length >= 3);

/** Everything the client may see before the knot is solved: no answer, no home layout. */
export const toPublic = (k: StoredKnot): PublicKnot => ({
  id: k.id,
  number: k.number,
  date: k.date,
  mood: k.mood,
  creator: k.creator,
  edges: k.edges,
  scrambled: k.scrambled,
  anchors: k.anchors,
  edgeKinds: k.edgeKinds,
  startCrossings: k.startCrossings,
  par: k.par,
  seed: k.seed,
  bpm: k.bpm,
  songSeconds: k.songSeconds,
  palette: k.palette,
  regions: k.regions,
});

export const nextMidnight = (date: string = todayUtc()) =>
  `${addDays(date, 1)}T00:00:00.000Z`;

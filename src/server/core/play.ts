// One round of play: sessions (start tokens), sewing pins home, progress, scoring and crowd stats.

import { redis } from '@devvit/web/server';
import type {
  AttemptSummary,
  GolfLabel,
  ScoreBreakdown,
  WallEntry,
  WallResponse,
} from '../../shared/api';
import { LOCK, type Pt } from '../../shared/geometry';
import { GUESSES, guessPoints, inTimePoints, parFor, parPoints } from '../../shared/scoring';
import type { StoredKnot } from './knots';
import { clamp, parseJson, randomId, round2 } from './util';

export type Session = {
  token: string;
  knotId: string;
  /** null for logged-out visitors: nothing they do is saved. */
  user: string | null;
  mode: 'ranked' | 'calm';
  startedAt: number;
  hearts: number;
  calledAtP: number | null;
  closeUsed: boolean;
  peeks: number[];
  solved: boolean;
  lastLayout: Pt[] | null;
  lastBatchAt: number;
  /** Server time of the first move (about the first touch, when the clock starts). 0 before it. */
  firstBatchAt?: number;
};

export const P = {
  session: (token: string) => `session:${token}`,
  attempt: (knotId: string, user: string) => `attempt:${knotId}:${user}`,
  lb: (knotId: string) => `lb:${knotId}`,
  lbAll: 'lb:all',
  lbAllDays: 'lb:all:days',
  stats: (knotId: string) => `stats:${knotId}`,
  heat: (knotId: string) => `heat:${knotId}`,
  wrong: (knotId: string) => `wrong:${knotId}`,
  wrongVotes: (knotId: string) => `wrongvotes:${knotId}`,
  wrongMine: (knotId: string, user: string) => `wrongmine:${knotId}:${user}`,
  voted: (knotId: string, user: string) => `voted:${knotId}:${user}`,
  presence: (knotId: string) => `presence:${knotId}`,
} as const;

const SESSION_TTL_MS = 3 * 86_400_000;
export const HEARTS = GUESSES;
const HEAT_SIZE = 24;
const HEAT_FRAMES = 6;

export const newSession = async (
  knotId: string,
  user: string | null,
  mode: Session['mode']
): Promise<Session> => {
  const s: Session = {
    token: randomId(24),
    knotId,
    user,
    mode,
    startedAt: Date.now(),
    hearts: HEARTS,
    calledAtP: null,
    closeUsed: false,
    peeks: [],
    solved: false,
    lastLayout: null,
    lastBatchAt: 0,
  };
  await saveSession(s);
  return s;
};

export const loadSession = async (token: unknown): Promise<Session | null> =>
  typeof token === 'string' && /^[a-z0-9]{24}$/.test(token)
    ? parseJson<Session>(await redis.get(P.session(token)))
    : null;

export const saveSession = async (s: Session) => {
  await redis.set(P.session(s.token), JSON.stringify(s), {
    expiration: new Date(Date.now() + SESSION_TTL_MS),
  });
};

// ---------- Attempts (one ranked attempt per user per knot) ----------

export type AttemptRecord = {
  token: string;
  mode: 'ranked' | 'calm';
  solved: boolean;
  score: ScoreBreakdown | null;
  /** The answer was shown in an untimed round (read only here: set with markSeen). */
  seen?: boolean;
};

export const getAttempt = async (
  knotId: string,
  user: string
): Promise<AttemptRecord | null> => {
  const h = await redis.hGetAll(P.attempt(knotId, user));
  if (!h.mode) return null;
  return {
    token: h.token ?? '',
    mode: h.mode === 'ranked' ? 'ranked' : 'calm',
    solved: h.solved === '1',
    score: parseJson<ScoreBreakdown>(h.score),
    seen: h.seen === '1',
  };
};

/**
 * The player saw the answer in an untimed round (a correct guess or a finish). From then on the
 * knot cannot be played ranked by them, so practice never turns into a head start.
 */
export const markSeen = async (knotId: string, user: string) => {
  if (await getAttempt(knotId, user)) await redis.hSet(P.attempt(knotId, user), { seen: '1' });
};

/** Time a ranked round has had on the clock, as the server saw it (first to last move), for resuming. */
export const clockSoFar = (s: Session, songSeconds: number) =>
  s.firstBatchAt ? Math.max(0, Math.min(songSeconds * 1000, s.lastBatchAt - s.firstBatchAt)) : 0;

export const setAttempt = async (
  knotId: string,
  user: string,
  a: AttemptRecord
) => {
  await redis.hSet(P.attempt(knotId, user), {
    token: a.token,
    mode: a.mode,
    solved: a.solved ? '1' : '0',
    score: a.score ? JSON.stringify(a.score) : '',
  });
};

export const summary = (a: AttemptRecord | null): AttemptSummary | null =>
  a ? { mode: a.mode, solved: a.solved, score: a.score, seen: Boolean(a.seen) } : null;

// ---------- Sewing and progress (plan.md 4.5c) ----------

const validLayout = (knot: StoredKnot, layout: unknown): layout is Pt[] =>
  Array.isArray(layout) &&
  layout.length === knot.home.length &&
  layout.every(
    (p) =>
      p &&
      typeof p === 'object' &&
      Number.isFinite((p as Pt).x) &&
      Number.isFinite((p as Pt).y)
  );

export const readLayout = (knot: StoredKnot, layout: unknown): Pt[] | null =>
  validLayout(knot, layout)
    ? layout.map((p) => ({
        x: clamp(p.x, -0.2, 1.2),
        y: clamp(p.y, -0.2, 1.2),
      }))
    : null;

const near = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y) < LOCK;

/**
 * Pins within LOCK of home, plus cascades: an end pin (one thread) whose neighbour is sewn glides home
 * by itself. Pins inside the drawing always need the player. Repeated until stable.
 */
export const sewnPins = (knot: StoredKnot, layout: Pt[]): Set<number> => {
  const sewn = new Set<number>(knot.anchors);
  layout.forEach((p, i) => {
    if (near(p, knot.home[i]!)) sewn.add(i);
  });
  const nbrs = knot.home.map((_, id) =>
    knot.edges
      .filter(([a, b]) => a === id || b === id)
      .map(([a, b]) => (a === id ? b : a))
  );
  let grew = true;
  while (grew) {
    grew = false;
    nbrs.forEach((list, id) => {
      if (!sewn.has(id) && list.length === 1 && sewn.has(list[0]!)) {
        sewn.add(id);
        grew = true;
      }
    });
  }
  return sewn;
};

const movable = (knot: StoredKnot) =>
  knot.home.map((_, i) => i).filter((i) => !knot.anchors.includes(i));

/** Progress for scoring: share of movable pins sewn, or half the share peeked, whichever is larger. */
export const progressOf = (
  knot: StoredKnot,
  s: Session,
  layout: Pt[]
): number => {
  const ids = movable(knot);
  if (ids.length === 0) return 1;
  const sewn = sewnPins(knot, layout);
  const home = ids.filter((i) => sewn.has(i)).length / ids.length;
  const peeked = ids.filter((i) => s.peeks.includes(i)).length / ids.length;
  return round2(Math.max(home, peeked * 0.5));
};

/** Solved means every pin is within LOCK of home (sewn pins sit exactly on it). */
export const isSolved = (knot: StoredKnot, layout: Pt[]) =>
  layout.every((p, i) => near(p, knot.home[i]!));

// ---------- Scoring (plan.md 4.6) ----------

export { guessPoints };

/** Wrong guesses so far in this round (each one lowers the guess points). */
export const wrongGuesses = (s: Pick<Session, 'hearts'>) => Math.max(0, HEARTS - s.hearts);

const golfOf = (moves: number, par: number): GolfLabel => {
  const d = moves - par;
  if (d <= -2) return 'eagle';
  if (d === -1) return 'birdie';
  if (d === 0) return 'par';
  if (d === 1) return 'bogey';
  return 'double bogey';
};

/**
 * Time used on the clock, in ms. The clock starts at the first touch and pauses while menus are open,
 * so the client reports its time on the clock (activeMs). The server trusts it only when it fits: no
 * longer than the wall clock since Start, and at least 2.5 s and a quarter second per move.
 * Otherwise the wall clock decides.
 */
export const clockUsedMs = (o: { activeMs: unknown; wallMs: number; moves: number }): number => {
  const active = typeof o.activeMs === 'number' ? o.activeMs : NaN;
  const plausible =
    Number.isFinite(active) &&
    active <= o.wallMs + 1500 &&
    active >= Math.max(2500, o.moves * 250);
  return plausible ? active : o.wallMs;
};

/** Was the round finished on the clock? A small slack covers network latency. */
export const finishedOnClock = (o: {
  claimed: boolean;
  activeMs: unknown;
  wallMs: number;
  moves: number;
  songSeconds: number;
}): boolean => o.claimed && clockUsedMs(o) <= (o.songSeconds + 3) * 1000;

/** The rules live in src/shared/scoring.ts. Par is worked out from the drawing, not read from storage. */
export const scoreRound = (
  knot: StoredKnot,
  s: Session,
  moves: number,
  inTime: boolean,
  beatOffsetMs: number | null,
  usedMs: number
): ScoreBreakdown => {
  const parMoves = parFor(knot);
  const guess = s.calledAtP === null ? 0 : guessPoints(s.calledAtP, wrongGuesses(s));
  const untangle = inTimePoints(inTime, usedMs, knot.songSeconds);
  const par = parPoints(moves, parMoves);
  const onBeat =
    inTime && beatOffsetMs !== null && Math.abs(beatOffsetMs) <= 120 ? 50 : 0;
  return {
    guess,
    untangle,
    par,
    onBeat,
    total: guess + untangle + par + onBeat,
    moves,
    parMoves,
    golf: golfOf(moves, parMoves),
    calledAtP: s.calledAtP,
    perfectCadence: onBeat > 0,
  };
};

/** Leaderboard sort key: score first, then earlier call, then fewer moves (plan.md 4.6 ties). */
export const lbKey = (score: ScoreBreakdown) => {
  const called =
    score.calledAtP === null ? 100 : Math.round(score.calledAtP * 100);
  return (
    score.total * 100_000 +
    (100 - called) * 1_000 +
    Math.max(0, 999 - score.moves)
  );
};
export const totalFromKey = (key: number) => Math.floor(key / 100_000);

// ---------- Crowd stats ----------

export const recordCall = async (knotId: string, p: number) => {
  const bin = Math.min(9, Math.floor(p * 10));
  await redis.hIncrBy(P.stats(knotId), `b${bin}`, 1);
  await redis.hIncrBy(P.stats(knotId), 'calls', 1);
  await redis.hIncrBy(P.stats(knotId), 'callSum', Math.round(p * 1000));
};

export const recordSolver = async (knotId: string) =>
  redis.hIncrBy(P.stats(knotId), 'solvers', 1);

export const solverCount = async (knotId: string) =>
  Number((await redis.hGet(P.stats(knotId), 'solvers')) ?? 0);

export const crowdGuess = async (
  knotId: string
): Promise<{ hist: number[]; avg: number | null }> => {
  const h = await redis.hGetAll(P.stats(knotId));
  const bins = Array.from({ length: 10 }, (_, i) => Number(h[`b${i}`] ?? 0));
  const calls = bins.reduce((a, b) => a + b, 0);
  return {
    hist: calls > 0 ? bins.map((b) => round2(b / calls)) : bins,
    avg: calls > 0 ? round2(Number(h.callSum ?? 0) / 1000 / calls) : null,
  };
};

/** Add where pins were dragged to the knot's heat grid (aggregated, never individual). */
export const recordHeat = async (
  knot: StoredKnot,
  s: Session,
  layout: Pt[]
) => {
  const prev = s.lastLayout;
  if (!prev) return;
  const elapsed = (Date.now() - s.startedAt) / 1000;
  const frame = Math.min(
    HEAT_FRAMES - 1,
    Math.floor((elapsed / Math.max(30, knot.songSeconds)) * HEAT_FRAMES)
  );
  let added = 0;
  for (let i = 0; i < layout.length && added < 6; i++) {
    const a = layout[i]!;
    const b = prev[i]!;
    if (knot.anchors.includes(i) || Math.hypot(a.x - b.x, a.y - b.y) < 0.01)
      continue;
    const gx = clamp(Math.floor(a.x * HEAT_SIZE), 0, HEAT_SIZE - 1);
    const gy = clamp(Math.floor(a.y * HEAT_SIZE), 0, HEAT_SIZE - 1);
    await redis.hIncrBy(P.heat(knot.id), `${frame}:${gy * HEAT_SIZE + gx}`, 1);
    added++;
  }
};

export const crowdHeat = async (
  knotId: string
): Promise<{ size: number; frames: number[][] } | null> => {
  const h = await redis.hGetAll(P.heat(knotId));
  const keys = Object.keys(h);
  if (keys.length === 0) return null;
  const raw = Array.from({ length: HEAT_FRAMES }, () =>
    new Array<number>(HEAT_SIZE * HEAT_SIZE).fill(0)
  );
  keys.forEach((k) => {
    const [f, c] = k.split(':').map(Number);
    if (
      f === undefined ||
      c === undefined ||
      !raw[f] ||
      c < 0 ||
      c >= HEAT_SIZE * HEAT_SIZE
    )
      return;
    raw[f]![c] = Number(h[k] ?? 0);
  });
  // Soften each cell into its neighbours so a few players still read as a glow, then scale to 0..1.
  const frames = raw.map((grid) => {
    const soft = new Array<number>(grid.length).fill(0);
    grid.forEach((v, idx) => {
      if (!v) return;
      const x = idx % HEAT_SIZE;
      const y = Math.floor(idx / HEAT_SIZE);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const cx = x + dx;
          const cy = y + dy;
          if (cx < 0 || cy < 0 || cx >= HEAT_SIZE || cy >= HEAT_SIZE) continue;
          soft[cy * HEAT_SIZE + cx]! += dx === 0 && dy === 0 ? v : v * 0.35;
        }
    });
    const max = Math.max(...soft, 1e-9);
    return soft.map((v) => round2(v / max));
  });
  return { size: HEAT_SIZE, frames };
};

// ---------- Wrong-guess wall ----------

export const topWrongGuess = async (
  knotId: string
): Promise<{ guess: string; count: number } | null> => {
  const top = await redis.zRange(P.wrong(knotId), 0, 0, {
    by: 'rank',
    reverse: true,
  });
  return top[0]
    ? { guess: top[0].member, count: Math.round(top[0].score) }
    : null;
};

export const wallFor = async (
  knotId: string,
  user: string | null
): Promise<WallResponse> => {
  const rows = await redis.zRange(P.wrong(knotId), 0, 29, {
    by: 'rank',
    reverse: true,
  });
  const mine = user
    ? new Set(await redis.hKeys(P.wrongMine(knotId, user)))
    : new Set<string>();
  const votedFor = user
    ? ((await redis.get(P.voted(knotId, user))) ?? null)
    : null;
  const entries: WallEntry[] = [];
  for (const r of rows) {
    const votes = (await redis.zScore(P.wrongVotes(knotId), r.member)) ?? 0;
    entries.push({
      guess: r.member,
      count: Math.round(r.score),
      votes: Math.round(votes),
      mine: mine.has(r.member),
    });
  }
  entries.sort((a, b) => b.votes - a.votes || b.count - a.count);
  return { entries, votedFor };
};

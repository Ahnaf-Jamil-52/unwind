// Local stand-in for the server so the UI is fully playable before the backend lands.
// It follows the same rules as plan.md (home positions only revealed for free pins,
// server-side progress, scoring formulas in section 4.6).

import type {
  PendingKnot,
  WallEntry,
  WallResponse,
  ArchiveDay,
  ArchiveResponse,
  AttemptSummary,
  GolfLabel,
  LeaderEntry,
  LeaderboardResponse,
  GuessResponse,
  InitResponse,
  ScoreBreakdown,
  SolveResponse,
  StartResponse,
} from '../../shared/api';
import { countCrossings, type Pt } from '../../shared/geometry';
import { LOCK } from '../game/engine';
import { acceptPolish, suggestWords, tidyDrawing } from '../../shared/maker';
import { SEED_KNOTS, type SeedKnot } from '../content/knots';
import type { UnwindApi } from './api';

const mulberry32 = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * Pins on a circle, starting from their angular order around the drawing (almost untangled),
 * then random swaps until the crossing count lands in the target band (plan.md section 4.9).
 */
export const scrambleKnot = (knot: SeedKnot, seed: number, band: [number, number] = [34, 52]): Pt[] => {
  const r = mulberry32(seed);
  const anchors = new Set(knot.anchors);
  const free = knot.home.map((_, i) => i).filter((i) => !anchors.has(i));
  const n = free.length;
  const order = free
    .map((i) => ({ i, a: Math.atan2(knot.home[i]!.y - 0.5, knot.home[i]!.x - 0.5) }))
    .sort((a, b) => a.a - b.a)
    .map((o) => o.i);
  const place = (ord: number[]): Pt[] => {
    const out: Pt[] = knot.home.map((p) => ({ ...p }));
    ord.forEach((id, k) => {
      const ang = (k / n) * Math.PI * 2 - Math.PI / 2;
      const wobble = ((id * 9301 + seed) % 100) / 100 - 0.5;
      out[id] = { x: 0.5 + Math.cos(ang) * (0.33 + wobble * 0.03), y: 0.5 + Math.sin(ang) * (0.33 + wobble * 0.03) };
    });
    return out;
  };
  let layout = place(order);
  let count = countCrossings(layout, knot.edges);
  for (let step = 0; step < 400 && count < band[0]; step++) {
    const i = Math.floor(r() * n);
    const j = Math.floor(r() * n);
    if (order[i] === undefined || order[j] === undefined) continue;
    if (i === j) continue;
    [order[i], order[j]] = [order[j]!, order[i]!];
    const next = place(order);
    const c = countCrossings(next, knot.edges);
    if (c > band[1]) {
      [order[i], order[j]] = [order[j]!, order[i]!];
      continue;
    }
    layout = next;
    count = c;
  }
  // No movable pin may start near its home: it would sew itself in before the player touches it.
  free.forEach((id) => {
    const h = knot.home[id]!;
    for (let k = 0; k < 6 && Math.hypot(layout[id]!.x - h.x, layout[id]!.y - h.y) < 0.14; k++) {
      const p = layout[id]!;
      const a = Math.atan2(p.y - 0.5, p.x - 0.5) + Math.PI / 3;
      const r = Math.hypot(p.x - 0.5, p.y - 0.5) || 0.33;
      layout[id] = { x: 0.5 + Math.cos(a) * r, y: 0.5 + Math.sin(a) * r };
    }
  });
  return layout;
};

/** Drop the least important vertices until every remaining one matters more than tol (Visvalingam). */
const simplify = (pts: Pt[], tol: number): Pt[] => {
  const out = pts.slice();
  const area = (a: Pt, b: Pt, c: Pt) => Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
  while (out.length > 4) {
    let best = -1;
    let bestA = Infinity;
    for (let i = 0; i < out.length; i++) {
      const a = area(out[(i - 1 + out.length) % out.length]!, out[i]!, out[(i + 1) % out.length]!);
      if (a < bestA) {
        bestA = a;
        best = i;
      }
    }
    if (bestA > tol * tol) break;
    out.splice(best, 1);
  }
  return out;
};


/** Preview wrong guesses per knot, most common first. Real ones come from players (section 4.11). */
const WALL_GUESSES: Record<string, string[]> = {
  k_whale: ['submarine', 'a big bean', 'my cat after dinner', 'cloud', 'shoe', 'blimp'],
  k_bird: ['paper plane', 'airplane', 'boomerang', 'pizza slice', 'origami', 'a kite'],
  k_cat: ['owl', 'fox', 'batman', 'a crown', 'house with ears', 'bear'],
  k_sailboat: ['shark fin', 'tent', 'pizza on a plate', 'arrow', 'a slice of cake', 'flag'],
  k_rocket: ['pencil', 'lighthouse', 'carrot', 'bottle', 'space needle', 'firework'],
};

/** Preview crowd: when today's players called it, in 10% bands (a soft hump around 40 to 50%). */
const HISTOGRAM = [0.02, 0.05, 0.09, 0.15, 0.2, 0.18, 0.13, 0.09, 0.06, 0.03];

// Fake players for the local leaderboard preview.
const PLAYERS = [
  'quiet_tidepool', 'paper_kite', 'mitten_fields', 'harbor_lights', 'orbit_doodles', 'mossy_lantern', 'loose_thread',
  'button_jar', 'tide_pool_tom', 'skein_queen', 'night_owl_knits', 'purl_jam', 'cobalt_moth', 'saltwater_sam',
  'linen_and_ink', 'gentle_gale', 'knotty_ned', 'pinwheel_pia', 'velvet_fox', 'spool_and_spark', 'driftwood_dee',
  'marigold_mo', 'tangle_tamer', 'soft_static', 'hem_and_haw',
];
const COMMUNITY = new Set(['loose_thread', 'button_jar', 'skein_queen', 'purl_jam', 'linen_and_ink', 'knotty_ned', 'tangle_tamer', 'hem_and_haw', 'spool_and_spark', 'velvet_fox']);
const FRIENDS_KEY = 'unwind-mock-friends';

const normalise = (s: string): string =>
  s
    .toLowerCase()
    .trim()
    .replace(/^(a|an|the)\s+/, '')
    .replace(/[^a-z ]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/s$/, '');

const lev = (a: string, b: string): number => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length]![b.length]!;
};

const golfOf = (moves: number, par: number): GolfLabel => {
  const d = moves - par;
  if (d <= -2) return 'eagle';
  if (d === -1) return 'birdie';
  if (d === 0) return 'par';
  if (d === 1) return 'bogey';
  return 'double bogey';
};

const todayUtc = (): string => new Date().toISOString().slice(0, 10);
const delay = <T>(v: T, ms = 70 + Math.random() * 80): Promise<T> => new Promise((r) => setTimeout(() => r(v), ms));

const STORE_KEY_BASE = 'unwind-mock-attempt';

// ---------- Calendar preview ----------
// The preview pretends the game launched ARCHIVE_DAYS ago and cycles the five seed knots.
const ARCHIVE_DAYS = 14;
const DAY_MS = 86400000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

const mockParams = () => (typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams());

/** Today's seed: ?knot=1..5 for testing, otherwise rotate by UTC day. */
const todaySeedIndex = () => {
  const forced = Number(mockParams().get('knot'));
  return forced >= 1 && forced <= SEED_KNOTS.length ? forced - 1 : Math.floor(Date.now() / DAY_MS) % SEED_KNOTS.length;
};

/** The knot shown `offset` days ago. Today keeps the seed's own id; past days get a dated id. */
const knotForOffset = (offset: number): SeedKnot & { date: string } => {
  const n = SEED_KNOTS.length;
  const seed = SEED_KNOTS[(((todaySeedIndex() - offset) % n) + n) % n]!;
  const date = isoDay(Date.parse(todayUtc()) - offset * DAY_MS);
  return { ...seed, id: offset === 0 ? seed.id : `${seed.id}_${date}`, number: ARCHIVE_DAYS - offset, date };
};

/** Believable history for days before this session: some solved, one started, some missed. */
const fakeAttempt = (offset: number): AttemptSummary | null => {
  if (offset === 0) return null;
  const h = (offset * 37 + 11) % 10;
  if (h < 3) return null;
  if (h === 3) return { mode: 'calm', solved: false, score: null };
  const total = 320 + ((offset * 131) % 480);
  const calledAtP = 0.18 + (offset % 5) * 0.07;
  return {
    mode: 'ranked',
    solved: true,
    score: {
      guess: Math.round(total * 0.62),
      untangle: Math.round(total * 0.2),
      par: Math.round(total * 0.1),
      onBeat: total - Math.round(total * 0.62) - Math.round(total * 0.2) - Math.round(total * 0.1),
      total,
      moves: 9 + (offset % 6),
      parMoves: 10,
      golf: 'par',
      calledAtP,
      perfectCadence: false,
    },
  };
};

const attemptFor = (knotId: string, offset: number): AttemptSummary | null => {
  const saved = localStorage.getItem(`${STORE_KEY_BASE}-${knotId}`);
  return saved ? (JSON.parse(saved) as AttemptSummary) : fakeAttempt(offset);
};

/** `override` plays a fixed knot (the first-launch tutorial) with a gentle tangle. */
// ---------- Moderator preview ----------
const MOD_DECIDED = 'unwind-mock-mod-decided';
const MAKERS_KEY = 'unwind-mock-makers';
const makersList = () => {
  const names = JSON.parse(localStorage.getItem(MAKERS_KEY) ?? 'null') as string[] | null;
  return (names ?? ['loose_thread', 'skein_queen', 'tangle_tamer', 'you']).map((username, i) => ({
    username,
    approvedAt: isoDay(Date.now() - (i + 2) * DAY_MS),
    knots: (username.length * 3) % 5,
  }));
};
/** Two believable submissions so the queue is never empty in the preview. */
const samplePending = (): PendingKnot[] =>
  [SEED_KNOTS[6]!, SEED_KNOTS[9]!].map((k, i) => ({
    id: `sample_${k.id}`,
    creator: i === 0 ? 'tangle_tamer' : 'hem_and_haw',
    submittedAt: new Date(Date.now() - (i + 1) * 3.6e6).toISOString(),
    draft: {
      home: k.home,
      edges: k.edges.filter((_, j) => k.edgeKinds[j] === 'outline'),
      answer: k.answer,
      aliases: k.aliases.filter((a) => a !== k.answer).slice(0, 5),
      close: k.close.slice(0, 4),
      mood: k.mood,
      motion: k.motion,
    },
    selfSolveMoves: 11 + i * 4,
  }));

// ---------- Community preview ----------
const COMMUNITY_MAKERS = ['loose_thread', 'skein_queen', 'tangle_tamer', 'hem_and_haw', 'linen_and_ink', 'velvet_fox', 'spool_and_spark'];
/** Preview community knots reuse the seed drawings under community makers' names. */
const communitySeeds = () =>
  SEED_KNOTS.slice(0, COMMUNITY_MAKERS.length).map((k, i) => ({ ...k, id: `c_${k.id}`, number: 0, creator: COMMUNITY_MAKERS[(i * 3) % COMMUNITY_MAKERS.length]! }));

export const createMockApi = (date?: string, override?: SeedKnot, source: 'daily' | 'community' = 'daily'): UnwindApi => {
  const params = mockParams();
  const today = todayUtc();
  const offset = date ? Math.min(ARCHIVE_DAYS - 1, Math.max(0, Math.round((Date.parse(today) - Date.parse(date)) / DAY_MS))) : 0;
  const knot = override ? { ...override, date: today } : knotForOffset(offset);
  const index = todaySeedIndex();
  const nextKnot = SEED_KNOTS[(index + 1) % SEED_KNOTS.length]!;
  const scrambled = scrambleKnot(knot, knot.seed, override?.id === 'k_tutorial' ? [3, 6] : undefined);
  const startCrossings = countCrossings(scrambled, knot.edges);
  const par = Math.max(6, Math.round(knot.home.length * 0.75));
  const STORE_KEY = `${STORE_KEY_BASE}-${knot.id}`;
  const WALL_MINE = `unwind-mock-wall-mine-${knot.id}`;
  const WALL_VOTE = `unwind-mock-wall-vote-${knot.id}`;
  /** Preview wall: the knot's own funny wrong guesses with believable counts, plus yours. */
  const wallFor = (): WallResponse => {
    const base = WALL_GUESSES[knot.id.split('_').slice(0, 2).join('_')] ?? [];
    const mine = new Set<string>(JSON.parse(localStorage.getItem(WALL_MINE) ?? '[]') as string[]);
    const votedFor = localStorage.getItem(WALL_VOTE);
    const entries: WallEntry[] = base.map((guess, i) => ({ guess, count: Math.round(212 / (i + 1) + ((i * 37) % 11)), votes: Math.round(140 / (i + 1.4)) + ((i * 13) % 7), mine: mine.has(guess) }));
    mine.forEach((g) => {
      if (!entries.some((e) => e.guess === g)) entries.push({ guess: g, count: 1, votes: 0, mine: true });
    });
    entries.forEach((e) => {
      if (e.guess === votedFor) e.votes += 1;
    });
    entries.sort((a, b) => b.votes - a.votes);
    return { entries, votedFor };
  };
  /** Preview heat: crowd drags flow from the tangle toward each pin's home over six snapshots. */
  const heatFor = () => {
    const size = 24;
    const frames: number[][] = [];
    const ease = (k: number) => 1 - Math.pow(1 - k, 2);
    for (let f = 0; f < 6; f++) {
      const grid = new Array<number>(size * size).fill(0);
      knot.home.forEach((h, i) => {
        if (knot.anchors.includes(i)) return;
        const from = scrambled[i]!;
        // Each pin's crowd path: from its tangled spot toward home, with some players wandering.
        for (let s = 0; s < 5; s++) {
          const k = Math.min(1, ease(f / 5) + ((i * 7 + s * 3) % 5) * 0.03);
          const wob = Math.sin(i * 1.7 + s * 2.3) * 0.05 * (1 - k);
          const x = from.x + (h.x - from.x) * k + wob;
          const y = from.y + (h.y - from.y) * k - wob;
          const gx = Math.floor(x * size);
          const gy = Math.floor(y * size);
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const cx = gx + dx;
              const cy = gy + dy;
              if (cx < 0 || cy < 0 || cx >= size || cy >= size) continue;
              grid[cy * size + cx]! += dx === 0 && dy === 0 ? 1 : 0.35;
            }
        }
      });
      const max = Math.max(...grid, 1);
      frames.push(grid.map((v) => Math.round((v / max) * 100) / 100));
    }
    return { size, frames };
  };
  const topWrong = () => {
    const base = WALL_GUESSES[knot.id.split('_').slice(0, 2).join('_')] ?? [];
    return base[0] ? { guess: base[0], count: 212 } : null;
  };
  // ?guest=1 previews the logged-out experience.
  const guest = params.has('guest');
  if (offset === 0 && params.has('reset')) {
    localStorage.removeItem(STORE_KEY);
  }
  let hearts = 3;
  let calledAtP: number | null = null;
  let mode: 'ranked' | 'calm' = 'ranked';

  // Progress for scoring = the larger of crossings removed and share of pins already home.
  // Crossings alone can be gamed (untangle the picture, re-tangle elsewhere, then guess "early").
  // Progress for scoring = share of pins sewn home, or half the share of homes peeked, whichever is larger.
  // Peeking every home to read the picture early therefore never earns an early-guess bonus.
  const peeked = new Set<number>();
  const movableIds = knot.home.map((_, i) => i).filter((i) => !knot.anchors.includes(i));
  const isHome = (layout: Pt[], i: number) => Math.hypot(layout[i]!.x - knot.home[i]!.x, layout[i]!.y - knot.home[i]!.y) < 0.012;
  const progressFor = (layout: Pt[]) => {
    const home = movableIds.filter((i) => isHome(layout, i)).length / Math.max(1, movableIds.length);
    const peek = movableIds.filter((i) => peeked.has(i)).length / Math.max(1, movableIds.length);
    return Math.max(home, peek * 0.5);
  };

  return {
    isMock: true,
    init: async (): Promise<InitResponse> => {
      const attempt = attemptFor(knot.id, offset);
      const tomorrow = new Date();
      tomorrow.setUTCHours(24, 0, 0, 0);
      return delay({
        type: 'init',
        postId: 'mock_post',
        user: {
          username: guest ? null : 'you',
          streak: 4,
          tutorialDone: false,
          isMember: localStorage.getItem('unwind-mock-member') === '1',
          notifications: localStorage.getItem('unwind-mock-notify') === '1',
          // Preview: everyone is an approved maker unless ?maker=0.
          canMake: !guest && params.get('maker') !== '0',
          // Preview: you are a moderator unless ?mod=0.
          isMod: !guest && params.get('mod') !== '0',
        },
        community: 'UnwindKnots',
        isToday: offset === 0 && source === 'daily',
        source,
        playingNow: 38,
        knot: {
          id: knot.id,
          number: knot.number,
          date: knot.date,
          mood: knot.mood,
          creator: knot.creator,
          edges: knot.edges,
          edgeKinds: knot.edgeKinds,
          anchors: knot.anchors,
          scrambled,
          startCrossings,
          par,
          seed: knot.seed,
          bpm: knot.bpm,
          songSeconds: knot.songSeconds,
          palette: knot.palette,
        },
        attempt,
        tomorrow: {
          creator: nextKnot.creator,
          startsAt: tomorrow.toISOString(),
          silhouette: nextKnot.regions.map((reg) => simplify(reg.nodes.map((i) => nextKnot.home[i]!), 0.13)),
        },
        todaySolvers: 1204,
      });
    },
    start: async (req): Promise<StartResponse> => {
      mode = req.mode;
      hearts = 3;
      calledAtP = null;
      return delay({ startToken: `mock-${Date.now()}`, serverTime: Date.now(), hearts });
    },
    moveBatch: async (req) => {
      // Sew in pins dropped within LOCK of home, then cascade: a pin whose every neighbour is home follows.
      const home = new Set<number>(knot.anchors);
      const homes: { id: number; x: number; y: number }[] = [];
      req.layout.forEach((pt, id) => {
        const h = knot.home[id]!;
        if (Math.hypot(pt.x - h.x, pt.y - h.y) < LOCK) {
          home.add(id);
          homes.push({ id, x: h.x, y: h.y });
        }
      });
      let grew = true;
      while (grew) {
        grew = false;
        knot.home.forEach((h, id) => {
          if (home.has(id)) return;
          const nbrs = knot.edges.filter(([a, b]) => a === id || b === id).map(([a, b]) => (a === id ? b : a));
          if (nbrs.length > 0 && nbrs.every((n) => home.has(n))) {
            home.add(id);
            homes.push({ id, x: h.x, y: h.y });
            grew = true;
          }
        });
      }
      return delay({ crossings: countCrossings(req.layout, knot.edges), p: progressFor(req.layout), homes, imprint: null }, 40);
    },
    peek: async (req) => {
      peeked.add(req.id);
      const h = knot.home[req.id]!;
      return delay({ id: req.id, x: h.x, y: h.y }, 30);
    },
    guess: async (req): Promise<GuessResponse> => {
      const p = progressFor(req.layout);
      if (hearts <= 0 || calledAtP !== null) return delay({ result: 'locked', p, points: 0, heartsLeft: hearts });
      const g = normalise(req.text);
      const hit = knot.aliases.some((a) => {
        const n = normalise(a);
        return n === g || (n.length >= 5 && lev(n, g) <= 1);
      });
      if (hit) {
        calledAtP = p;
        const points = mode === 'ranked' ? Math.round(600 * Math.pow(1 - p, 1.2)) : 0;
        return delay({ result: 'correct', p, points, heartsLeft: hearts, answer: knot.answer });
      }
      if (knot.close.includes(g)) return delay({ result: 'close', p, points: 0, heartsLeft: hearts });
      hearts -= 1;
      const mine = new Set<string>(JSON.parse(localStorage.getItem(WALL_MINE) ?? '[]') as string[]);
      if (g) mine.add(g);
      localStorage.setItem(WALL_MINE, JSON.stringify([...mine]));
      return delay({ result: 'wrong', p, points: 0, heartsLeft: hearts });
    },
    solve: async (req): Promise<SolveResponse> => {
      const reveal = { answer: knot.answer, home: knot.home, regions: knot.regions, dots: knot.dots, motion: knot.motion, facing: knot.facing };
      if (mode === 'calm') {
        return delay({ score: null, reveal, rank: null, percentile: null, crowdAvgGuessP: 0.47, guessHistogram: HISTOGRAM, solvers: 1205, streak: 5, newFlair: null, topWrongGuess: topWrong(), crowdHeat: heatFor() });
      }
      const guess = calledAtP === null ? 0 : Math.round(600 * Math.pow(1 - calledAtP, 1.2));
      const untangle = req.finishedInTime ? 250 : 0;
      const diff = par - req.moves;
      const parPts = Math.max(0, Math.min(100, 50 + (diff > 0 ? diff * 15 : diff * 10)));
      const onBeat = req.releaseBeatOffsetMs !== null && Math.abs(req.releaseBeatOffsetMs) <= 120 ? 50 : 0;
      const score: ScoreBreakdown = {
        guess,
        untangle,
        par: parPts,
        onBeat,
        total: guess + untangle + parPts + onBeat,
        moves: req.moves,
        parMoves: par,
        golf: golfOf(req.moves, par),
        calledAtP,
        perfectCadence: onBeat > 0,
      };
      localStorage.setItem(STORE_KEY, JSON.stringify({ mode: 'ranked', solved: true, score }));
      const percentile = Math.min(0.99, Math.max(0.05, score.total / 1000 + 0.15));
      // Preview: today's solve takes the streak from 4 to 5; pretend milestone 7 for the flair demo with ?flair=1.
      const newFlair = params.has('flair') ? '7 day streak' : null;
      return delay({ score, reveal, rank: Math.max(1, Math.round((1 - percentile) * 1205)), percentile, crowdAvgGuessP: 0.47, guessHistogram: HISTOGRAM, solvers: 1205, streak: 5, newFlair, topWrongGuess: topWrong(), crowdHeat: heatFor() });
    },
    share: async () => delay({ ok: true, text: 'shared' }),
    leaderboard: async (req): Promise<LeaderboardResponse> => {
      const friends = new Set<string>(JSON.parse(localStorage.getItem(FRIENDS_KEY) ?? '[]') as string[]);
      const r = mulberry32(knot.seed + (req.period === 'all' ? 99 : 0));
      const rows = PLAYERS.map((username) => {
        const today = req.period === 'today';
        const calledAtP = today && r() > 0.2 ? Math.round((0.12 + r() * 0.7) * 100) / 100 : null;
        const score = today
          ? Math.round((calledAtP === null ? 0 : 600 * Math.pow(1 - calledAtP, 1.2)) + 250 * (r() > 0.15 ? 1 : 0) + 30 + r() * 70)
          : Math.round(3000 + r() * 22000);
        return { username, score, calledAtP, moves: today ? Math.round(12 + r() * 14) : Math.round(4 + r() * 60), streak: Math.round(r() * 30) };
      });
      const saved = localStorage.getItem(STORE_KEY);
      const mine = saved ? (JSON.parse(saved) as { score: { total: number; calledAtP: number | null; moves: number } | null }).score : null;
      if (mine) {
        rows.push({
          username: 'you',
          score: req.period === 'today' ? mine.total : mine.total + 9400,
          calledAtP: req.period === 'today' ? mine.calledAtP : null,
          moves: req.period === 'today' ? mine.moves : 5,
          streak: 5,
        });
      }
      const filtered = rows.filter((row) =>
        req.scope === 'everyone' ? true : req.scope === 'community' ? COMMUNITY.has(row.username) || row.username === 'you' : friends.has(row.username) || row.username === 'you',
      );
      filtered.sort((a, b) => b.score - a.score);
      // Preview: Reddit's default avatar images; the real server uses reddit.getSnoovatarUrl().
      const avatarFor = (name: string) => {
        if (name.length % 5 === 0) return null; // some players have no avatar: initials fallback
        let h = 0;
        for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
        return `https://www.redditstatic.com/avatars/defaults/v2/avatar_default_${h % 8}.png`;
      };
      const entries: LeaderEntry[] = filtered.map((row, i) => ({
        ...row,
        rank: i + 1,
        avatarUrl: avatarFor(row.username),
        isMe: row.username === 'you',
        isFriend: friends.has(row.username),
      }));
      const me = entries.find((e) => e.isMe) ?? null;
      const scale = req.scope === 'everyone' ? 48 : req.scope === 'community' ? 6 : 1;
      return delay({ entries: entries.slice(0, 20), me, total: req.scope === 'friends' ? entries.length : entries.length * scale, community: 'UnwindKnots' });
    },
    archive: async (): Promise<ArchiveResponse> => {
      const days: ArchiveDay[] = [];
      for (let off = ARCHIVE_DAYS - 1; off >= 0; off--) {
        const k = knotForOffset(off);
        const att = attemptFor(k.id, off);
        days.push({
          date: k.date,
          knotId: k.id,
          number: k.number,
          creator: k.creator,
          accent: k.palette.surfaceAccent ?? k.palette.accent,
          accentInk: k.palette.surfaceAccentInk ?? k.palette.accentInk,
          status: att?.solved ? 'solved' : att ? 'played' : 'new',
          score: att?.score?.total ?? null,
          constellation: att?.solved ? { stars: k.home, lines: k.edges.filter((_, i) => k.edgeKinds[i] === 'outline') } : null,
        });
      }
      // Streak: consecutive solved days ending today (or yesterday, if today is still open).
      let streak = 0;
      for (let i = days.length - 1; i >= 0; i--) {
        if (days[i]!.status === 'solved') streak++;
        else if (i === days.length - 1) continue;
        else break;
      }
      return delay({ days, today, streak });
    },
    openDay: async (d) => {
      const api = createMockApi(d);
      return { api, init: await api.init() };
    },
    community: async (sort) => {
      const list = communitySeeds().map((k, i) => {
        const saved = localStorage.getItem(`${STORE_KEY_BASE}-${k.id}`);
        const att = saved ? (JSON.parse(saved) as AttemptSummary) : null;
        return {
          knotId: k.id,
          creator: k.creator,
          solvers: Math.round(900 / (i + 1.3)) + ((i * 37) % 23),
          upvotes: Math.round(260 / (i + 1.1)),
          status: (att?.solved ? 'solved' : att ? 'played' : 'new') as 'solved' | 'played' | 'new',
          postedAt: isoDay(Date.now() - ((i * 5) % 7) * DAY_MS),
          silhouette: k.regions.map((reg) => simplify(reg.nodes.map((n) => k.home[n]!), 0.13)),
        };
      });
      list.sort((a, b) => (sort === 'top' ? b.upvotes - a.upvotes : b.postedAt.localeCompare(a.postedAt)));
      return delay({ knots: list });
    },
    openCommunity: async (knotId) => {
      const k = communitySeeds().find((c) => c.id === knotId);
      if (!k) throw new Error('unknown community knot');
      const api = createMockApi(undefined, k, 'community');
      return { api, init: await api.init() };
    },
    refineKnot: async (req) => {
      // Preview: the built-in polish and word bank (the server may use a model first).
      const home = acceptPolish(req.home, tidyDrawing(req.home, req.edges), req.edges) ?? tidyDrawing(req.home, []);
      const words = suggestWords(req.answer);
      return delay({ home, aliases: words.aliases, close: words.close, source: 'builtin' as const }, 900);
    },
    modQueue: async () => {
      const decided = new Set<string>(JSON.parse(localStorage.getItem(MOD_DECIDED) ?? '[]') as string[]);
      const mine = (JSON.parse(localStorage.getItem('unwind-mock-submitted') ?? '[]') as PendingKnot[]).filter((p) => p.id && p.draft);
      const pending = [...mine, ...samplePending()].filter((p) => !decided.has(p.id));
      return delay({ pending });
    },
    modDecide: async (req) => {
      const decided = new Set<string>(JSON.parse(localStorage.getItem(MOD_DECIDED) ?? '[]') as string[]);
      decided.add(req.id);
      localStorage.setItem(MOD_DECIDED, JSON.stringify([...decided]));
      return delay({ ok: true, ...(req.action === 'approve' ? { knotId: `c_${req.id}` } : {}) });
    },
    makers: async () => delay({ makers: makersList() }),
    setMaker: async (req) => {
      const names = new Set(makersList().map((m) => m.username));
      const u = req.username.replace(/^u\//, '').trim();
      if (req.add && u) names.add(u);
      else names.delete(u);
      localStorage.setItem(MAKERS_KEY, JSON.stringify([...names]));
      return delay({ makers: makersList() });
    },
    submitKnot: async (req) => {
      const list = JSON.parse(localStorage.getItem('unwind-mock-submitted') ?? '[]') as unknown[];
      list.push({ id: `draft_${Date.now()}`, creator: 'you', submittedAt: new Date().toISOString(), draft: req.draft, selfSolveMoves: req.selfSolveMoves });
      localStorage.setItem('unwind-mock-submitted', JSON.stringify(list));
      return delay({ id: `draft_${Date.now()}`, status: 'pending', queuePosition: list.length + 2 });
    },
    wall: async () => delay(wallFor()),
    voteWall: async (_knotId, guess) => {
      if (!localStorage.getItem(WALL_VOTE)) localStorage.setItem(WALL_VOTE, guess);
      return delay(wallFor());
    },
    acceptChallenge: async (req) => {
      const friends = new Set<string>(JSON.parse(localStorage.getItem(FRIENDS_KEY) ?? '[]') as string[]);
      if (req.from && req.from !== 'you') friends.add(req.from);
      localStorage.setItem(FRIENDS_KEY, JSON.stringify([...friends]));
      return delay({ friends: [...friends] });
    },
    setNotifications: async (req) => {
      localStorage.setItem('unwind-mock-notify', req.on ? '1' : '0');
      return delay({ on: req.on });
    },
    subscribe: async () => {
      localStorage.setItem('unwind-mock-member', '1');
      return delay({ member: true });
    },
    watchPresence: (_knotId, onCount) => {
      let n = 38;
      onCount(n);
      const id = window.setInterval(() => {
        n = Math.max(12, n + Math.round((Math.random() - 0.45) * 4));
        onCount(n);
      }, 2500);
      return () => window.clearInterval(id);
    },
    setFriend: async (req) => {
      const friends = new Set<string>(JSON.parse(localStorage.getItem(FRIENDS_KEY) ?? '[]') as string[]);
      if (req.add) friends.add(req.username);
      else friends.delete(req.username);
      localStorage.setItem(FRIENDS_KEY, JSON.stringify([...friends]));
      return delay({ friends: [...friends] });
    },
  };
};

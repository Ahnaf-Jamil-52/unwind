// Client API (plan.md 7.9, HANDOFF section 4). Identity always comes from the Devvit context,
// never from the request body.

import { Hono, type Context as HonoContext } from 'hono';
import {
  context,
  media,
  notifications,
  realtime,
  reddit,
  redis,
  RichTextBuilder,
} from '@devvit/web/server';
import type {
  AcceptChallengeRequest,
  ArchiveDay,
  ArchiveResponse,
  CommunityKnot,
  CommunityResponse,
  FriendRequest,
  FriendResponse,
  GuessRequest,
  GuessResponse,
  InitResponse,
  JudgeCodeRequest,
  JudgeCodeResponse,
  JudgeRequest,
  JudgeResponse,
  KnotReveal,
  LibraryResponse,
  LeaderEntry,
  LeaderboardResponse,
  MakerRequest,
  MakersResponse,
  ModDecisionRequest,
  ModDecisionResponse,
  ModQueueResponse,
  MoveBatchRequest,
  MoveBatchResponse,
  Mood,
  NotificationsRequest,
  NotificationsResponse,
  PeekRequest,
  PeekResponse,
  PendingKnot,
  PresenceMessage,
  RefineRequest,
  RefineResponse,
  ScoreBreakdown,
  ShareCardResponse,
  ShareImageResponse,
  ShareRequest,
  ShareResponse,
  SolveRequest,
  SolveResponse,
  StartRequest,
  StartResponse,
  SubmitKnotRequest,
  SubmitKnotResponse,
  SubscribeResponse,
  WallResponse,
  WallVoteRequest,
} from '../../shared/api';
import { countCrossings, type Edge, type Pt } from '../../shared/geometry';
import {
  acceptPolish,
  buildKnot,
  MAKER_LIMITS,
  suggestWords,
  tidyDrawing,
  validateDraft,
  type KnotDraft,
  type KnotMotion,
} from '../../shared/maker';
import {
  createCommunityKnot,
  ensureDay,
  K,
  knotOfDay,
  loadKnot,
  nextMidnight,
  predictNext,
  publishedDays,
  silhouetteOf,
  toPublic,
  type StoredKnot,
} from '../core/knots';
import {
  crowdGuess,
  crowdHeat,
  finishedOnClock,
  getAttempt,
  guessPoints,
  isSolved,
  lbKey,
  loadSession,
  newSession,
  P,
  progressOf,
  readLayout,
  recordCall,
  recordHeat,
  recordSolver,
  saveSession,
  scoreRound,
  setAttempt,
  sewnPins,
  solverCount,
  summary,
  topWrongGuess,
  totalFromKey,
  wallFor,
} from '../core/play';
import { createCommunityPost } from '../core/post';
import { resultCardDataUrl } from '../core/shareImage';
import { ALL_KNOTS } from '../../shared/library';
import {
  avatarOf,
  bumpMakerKnots,
  getFriends,
  getJudges,
  getMakers,
  getUser,
  hasLibrary,
  isMaker,
  isMember,
  isMod,
  liveStreak,
  recordDailySolve,
  touchUser,
  U,
} from '../core/users';
import {
  addDays,
  clamp,
  cleanUsername,
  isIsoDate,
  parseJson,
  randomId,
  todayUtc,
} from '../core/util';
import { isClean, judgeGuess, normalise, wallWorthy } from '../core/words';

export const api = new Hono();

/**
 * The signed-in player. context.username is not always filled on the server, so fall back to
 * Reddit's current user (cached by user id). No user id means logged out.
 */
const me = async (): Promise<string | null> => {
  if (context.username) return context.username;
  const id = context.userId;
  if (!id) return null;
  const cached = await redis.get(`uname:${id}`);
  if (cached) return cached;
  const name =
    (await reddit.getCurrentUsername().catch(() => undefined)) ?? null;
  if (name)
    await redis.set(`uname:${id}`, name, {
      expiration: new Date(Date.now() + 86_400_000),
    });
  return name;
};

const body = async <T>(c: HonoContext): Promise<Partial<T>> => {
  try {
    return ((await c.req.json()) ?? {}) as Partial<T>;
  } catch {
    return {};
  }
};

const fail = (
  c: HonoContext,
  status: 400 | 401 | 403 | 404 | 409 | 429 | 502,
  message: string
) => c.json({ status: 'error', message }, status);

const validKnotId = (id: unknown): id is string =>
  typeof id === 'string' && /^[a-z0-9_]{2,40}$/i.test(id);

const presenceCount = async (knotId: string) => {
  await redis.zRemRangeByScore(P.presence(knotId), 0, Date.now() - 60_000);
  return redis.zCard(P.presence(knotId));
};

const revealOf = (k: StoredKnot): KnotReveal => ({
  answer: k.answer,
  home: k.home,
  regions: k.regions,
  dots: k.dots,
  motion: k.motion,
  facing: k.facing,
});

const outline = (k: StoredKnot): Edge[] =>
  k.edges.filter((_, i) => k.edgeKinds[i] === 'outline');

// ---------- Init ----------

api.get('/init', async (c) => {
  const user = await me();
  const today = todayUtc();
  const date = c.req.query('date');
  const knotIdQ = c.req.query('knotId');
  let knot: StoredKnot | null;
  if (knotIdQ !== undefined) {
    if (!validKnotId(knotIdQ)) return fail(c, 400, 'bad knot id');
    knot = await loadKnot(knotIdQ);
  } else if (date !== undefined) {
    if (!isIsoDate(date) || date > today)
      return fail(c, 400, 'no knot for that day yet');
    knot = date === today ? await ensureDay(today) : await knotOfDay(date);
  } else {
    const mapped = context.postId
      ? await redis.get(K.post(context.postId))
      : undefined;
    knot = mapped ? await loadKnot(mapped) : null;
    knot ??= await ensureDay(today);
  }
  if (!knot) return fail(c, 404, 'knot not found');

  const [rec, attempt, mod, maker, member, optedIn, next, solvers, playing, library] =
    await Promise.all([
      user ? getUser(user) : null,
      user ? getAttempt(knot.id, user) : null,
      isMod(user),
      isMaker(user),
      user ? isMember(user) : false,
      user && context.userId
        ? notifications.isOptedIn(context.userId).catch(() => false)
        : false,
      predictNext(addDays(today, 1)),
      solverCount(knot.id),
      presenceCount(knot.id),
      hasLibrary(user),
    ]);

  const res: InitResponse = {
    type: 'init',
    postId: context.postId ?? '',
    user: {
      username: user,
      streak: rec ? liveStreak(rec, today) : 0,
      tutorialDone: rec?.tutorialDone ?? false,
      isMember: member,
      notifications: optedIn,
      canMake: Boolean(user) && (mod || maker),
      isMod: mod,
      library,
    },
    community: context.subredditName,
    isToday: knot.source === 'daily' && knot.date === today,
    source: knot.source,
    knot: toPublic(knot),
    attempt: summary(attempt),
    tomorrow: {
      creator: next.creator,
      startsAt: nextMidnight(today),
      silhouette: silhouetteOf(next),
    },
    todaySolvers: solvers,
    playingNow: Math.max(playing, 1),
  };
  return c.json(res);
});

// ---------- One round ----------

api.post('/attempt/start', async (c) => {
  const req = await body<StartRequest>(c);
  if (!validKnotId(req.knotId)) return fail(c, 400, 'bad knot id');
  const knot = await loadKnot(req.knotId);
  if (!knot) return fail(c, 404, 'knot not found');
  const user = await me();
  let mode: 'ranked' | 'calm' =
    req.mode === 'ranked' && user ? 'ranked' : 'calm';
  if (user) await touchUser(user, { tutorialDone: '1' });
  const att = user ? await getAttempt(knot.id, user) : null;

  if (mode === 'ranked' && user && att?.mode === 'ranked') {
    if (att.solved) {
      mode = 'calm';
    } else {
      // Coming back to an unfinished ranked attempt resumes it: same hearts, guess and peeks.
      const s = await loadSession(att.token);
      if (s && !s.solved)
        return c.json<StartResponse>({
          startToken: s.token,
          serverTime: Date.now(),
          hearts: s.hearts,
        });
    }
  }
  const s = await newSession(knot.id, user, mode);
  if (user && mode === 'ranked')
    await setAttempt(knot.id, user, {
      token: s.token,
      mode: 'ranked',
      solved: false,
      score: null,
    });
  else if (user && !att)
    await setAttempt(knot.id, user, {
      token: s.token,
      mode: 'calm',
      solved: false,
      score: null,
    });
  return c.json<StartResponse>({
    startToken: s.token,
    serverTime: s.startedAt,
    hearts: s.hearts,
  });
});

api.post('/attempt/peek', async (c) => {
  const req = await body<PeekRequest>(c);
  const s = await loadSession(req.startToken);
  if (!s) return fail(c, 401, 'unknown round');
  const knot = await loadKnot(s.knotId);
  const id = Number(req.id);
  if (!knot || !Number.isInteger(id) || id < 0 || id >= knot.home.length)
    return fail(c, 400, 'bad pin');
  if (!knot.anchors.includes(id) && !s.peeks.includes(id)) {
    s.peeks.push(id);
    await saveSession(s);
  }
  const h = knot.home[id]!;
  return c.json<PeekResponse>({ id, x: h.x, y: h.y });
});

api.post('/attempt/move-batch', async (c) => {
  const req = await body<MoveBatchRequest>(c);
  const s = await loadSession(req.startToken);
  if (!s) return fail(c, 401, 'unknown round');
  const knot = await loadKnot(s.knotId);
  if (!knot) return fail(c, 404, 'knot not found');
  const layout = readLayout(knot, req.layout);
  if (!layout) return fail(c, 400, 'bad layout');
  const sewn = sewnPins(knot, layout);
  const homes = [...sewn]
    .filter((i) => !knot.anchors.includes(i))
    .map((id) => ({ id, x: knot.home[id]!.x, y: knot.home[id]!.y }));
  const now = Date.now();
  if (now - s.lastBatchAt > 300) await recordHeat(knot, s, layout);
  s.lastLayout = layout;
  s.lastBatchAt = now;
  await saveSession(s);
  return c.json<MoveBatchResponse>({
    crossings: countCrossings(layout, knot.edges),
    p: progressOf(knot, s, layout),
    homes,
    imprint: null,
  });
});

api.post('/guess', async (c) => {
  const req = await body<GuessRequest>(c);
  const s = await loadSession(req.startToken);
  if (!s) return fail(c, 401, 'unknown round');
  const knot = await loadKnot(s.knotId);
  if (!knot) return fail(c, 404, 'knot not found');
  const layout = readLayout(knot, req.layout) ?? s.lastLayout ?? knot.scrambled;
  const p = progressOf(knot, s, layout);
  const text = typeof req.text === 'string' ? req.text.slice(0, 40) : '';
  if (s.hearts <= 0 || s.calledAtP !== null || s.solved)
    return c.json<GuessResponse>({
      result: 'locked',
      p,
      points: 0,
      heartsLeft: s.hearts,
    });

  const verdict = judgeGuess(text, knot.aliases, knot.close);
  if (verdict === 'correct') {
    s.calledAtP = p;
    await saveSession(s);
    const ranked = s.mode === 'ranked' && s.user !== null;
    if (ranked) await recordCall(knot.id, p);
    return c.json<GuessResponse>({
      result: 'correct',
      p,
      points: ranked ? guessPoints(p) : 0,
      heartsLeft: s.hearts,
      answer: knot.answer,
    });
  }
  if (verdict === 'close' && !s.closeUsed) {
    s.closeUsed = true;
    await saveSession(s);
    return c.json<GuessResponse>({
      result: 'close',
      p,
      points: 0,
      heartsLeft: s.hearts,
    });
  }
  s.hearts = Math.max(0, s.hearts - 1);
  await saveSession(s);
  const g = normalise(text);
  if (s.user && wallWorthy(g)) {
    // Each player counts once per guess on the wall.
    const fresh = await redis.hSetNX(P.wrongMine(knot.id, s.user), g, '1');
    if (fresh) await redis.zIncrBy(P.wrong(knot.id), g, 1);
  }
  return c.json<GuessResponse>({
    result: 'wrong',
    p,
    points: 0,
    heartsLeft: s.hearts,
  });
});

api.post('/attempt/solve', async (c) => {
  const req = await body<SolveRequest>(c);
  const s = await loadSession(req.startToken);
  if (!s) return fail(c, 401, 'unknown round');
  const knot = await loadKnot(s.knotId);
  if (!knot) return fail(c, 404, 'knot not found');
  const layout = readLayout(knot, req.layout);
  if (!layout || !isSolved(knot, layout)) return fail(c, 400, 'not solved yet');
  if (!s.solved && Date.now() - s.startedAt < 3000)
    return fail(c, 400, 'too fast');

  const user = s.user;
  const today = todayUtc();
  const moves = clamp(Math.round(Number(req.moves) || 0), 0, 9999);
  let score = null as SolveResponse['score'];
  let streak = 0;
  let newFlair: string | null = null;

  if (user && !s.solved) {
    const att = await getAttempt(knot.id, user);
    if (
      s.mode === 'ranked' &&
      att?.mode === 'ranked' &&
      att.token === s.token &&
      !att.solved
    ) {
      const inTime = finishedOnClock({
        claimed: Boolean(req.finishedInTime),
        activeMs: req.activeMs,
        wallMs: Date.now() - s.startedAt,
        moves,
        songSeconds: knot.songSeconds,
      });
      const beat =
        typeof req.releaseBeatOffsetMs === 'number'
          ? req.releaseBeatOffsetMs
          : null;
      score = scoreRound(knot, s, moves, inTime, beat);
      await setAttempt(knot.id, user, {
        token: s.token,
        mode: 'ranked',
        solved: true,
        score,
      });
      await redis.zAdd(P.lb(knot.id), { member: user, score: lbKey(score) });
      await redis.zIncrBy(P.lbAll, user, score.total);
      await redis.hIncrBy(P.lbAllDays, user, 1);
      await recordSolver(knot.id);
    } else if (!att || att.mode === 'calm') {
      await setAttempt(knot.id, user, {
        token: s.token,
        mode: 'calm',
        solved: true,
        score: null,
      });
    }
    // A daily knot solved on its own day (5 minutes of grace after midnight) extends the streak.
    const graceDay =
      Date.now() - Date.parse(`${today}T00:00:00Z`) < 5 * 60_000
        ? addDays(today, -1)
        : today;
    if (
      knot.source === 'daily' &&
      (knot.date === today || knot.date === graceDay)
    ) {
      const r = await recordDailySolve(user, knot.date);
      newFlair = r.newFlair;
    }
  } else if (user && s.solved) {
    score = (await getAttempt(knot.id, user))?.score ?? null;
    if (s.mode !== 'ranked') score = null;
  }
  if (user) streak = liveStreak(await getUser(user), today);
  s.solved = true;
  await saveSession(s);

  let rank: number | null = null;
  let percentile: number | null = null;
  if (score && user) {
    const [card, pos] = await Promise.all([
      redis.zCard(P.lb(knot.id)),
      redis.zRank(P.lb(knot.id), user),
    ]);
    if (pos !== undefined) {
      rank = card - pos;
      percentile =
        card > 1 ? Math.round(((card - rank) / (card - 1)) * 100) / 100 : null;
    }
  }
  const [crowd, heat, topWrong, solvers] = await Promise.all([
    crowdGuess(knot.id),
    crowdHeat(knot.id),
    topWrongGuess(knot.id),
    solverCount(knot.id),
  ]);
  const res: SolveResponse = {
    score,
    reveal: revealOf(knot),
    rank,
    percentile,
    crowdAvgGuessP: crowd.avg,
    guessHistogram: crowd.hist,
    solvers,
    streak,
    newFlair,
    crowdHeat: heat,
    topWrongGuess: topWrong,
  };
  return c.json(res);
});

// ---------- Share ----------

const pctText = (p: number) => `${Math.round(p * 100)}%`;

type SolvedRound =
  | { error: [400 | 401 | 404 | 409, string] }
  | { user: string; knot: StoredKnot; att: NonNullable<Awaited<ReturnType<typeof getAttempt>>> };

/** The player's solved round on this knot, with what the share card needs (or why not). */
const solvedRound = async (knotId: unknown): Promise<SolvedRound> => {
  const user = await me();
  if (!user) return { error: [401, 'sign in to share'] };
  if (!validKnotId(knotId)) return { error: [400, 'bad knot id'] };
  const knot = await loadKnot(knotId);
  if (!knot) return { error: [404, 'knot not found'] };
  const att = await getAttempt(knot.id, user);
  if (!att?.solved) return { error: [409, 'finish the knot first'] };
  return { user, knot, att };
};

/** The share card for a round, drawn on the server from stored data only (never a client image). */
const cardFor = (knot: StoredKnot, score: ScoreBreakdown | null) =>
  resultCardDataUrl({
    number: knot.number,
    community: knot.source === 'community',
    scrambled: knot.scrambled,
    edges: knot.edges,
    score,
    subreddit: context.subredditName ?? 'Unwindit',
  });

/** Upload the player's card to Reddit once and reuse it (i.redd.it URL). */
const uploadedCard = async (knot: StoredKnot, user: string, score: ScoreBreakdown | null): Promise<string | null> => {
  const key = `sharecard:${knot.id}:${user}`;
  const cached = await redis.get(key);
  if (cached) return cached;
  try {
    const asset = await media.upload({ url: cardFor(knot, score), type: 'image' });
    await redis.set(key, asset.mediaUrl, { expiration: new Date(Date.now() + 30 * 86_400_000) });
    return asset.mediaUrl;
  } catch (err) {
    console.error('share card upload failed', err);
    return null;
  }
};

api.get('/share-card/:knotId', async (c) => {
  const r = await solvedRound(c.req.param('knotId'));
  if ('error' in r) return fail(c, r.error[0], r.error[1]);
  return c.json<ShareCardResponse>({ dataUrl: cardFor(r.knot, r.att.score) });
});

api.post('/share-card/:knotId/upload', async (c) => {
  const r = await solvedRound(c.req.param('knotId'));
  if ('error' in r) return fail(c, r.error[0], r.error[1]);
  const url = await uploadedCard(r.knot, r.user, r.att.score);
  if (!url) return fail(c, 502, 'could not make the picture right now');
  return c.json<ShareImageResponse>({ url });
});

/**
 * One spoiler-free comment per player per knot, only when the player taps Share. It goes up as the
 * player; if Reddit refuses that, the app posts it and names the player (no u/ mention, so nobody is
 * pinged). With image: the result card is attached; if the subreddit does not allow pictures in
 * comments, the text goes up with a link to the picture instead.
 */
api.post('/share', async (c) => {
  const req = await body<ShareRequest>(c);
  const r = await solvedRound(req.knotId);
  if ('error' in r) return fail(c, r.error[0], r.error[1]);
  const { user, knot, att } = r;
  const head = knot.source === 'community' ? `Unwind community knot by u/${knot.creator}` : `Unwind #${knot.number}`;
  const s = att.score;
  const parts = s
    ? [
        head,
        s.calledAtP !== null ? `called it at ${pctText(s.calledAtP)}` : 'unwound it',
        s.golf,
        ...(s.perfectCadence ? ['perfect cadence'] : []),
        `${s.total} pts`,
      ]
    : [head, 'unwound it, untimed'];
  const text = parts.join(' | ');
  const sharedKey = `shared:${knot.id}:${user}`;
  if (await redis.get(sharedKey)) return c.json<ShareResponse>({ ok: true, text, withImage: false, already: true });
  const target = context.postId ?? (knot.source === 'daily' ? await redis.get(K.dailyPost(knot.date)) : undefined);
  if (!target) return fail(c, 404, 'no post to comment on');
  const id = target as `t3_${string}`;
  // Claim the share before posting, so a double tap never posts twice.
  if ((await redis.incrBy(`${sharedKey}:lock`, 1)) !== 1) return c.json<ShareResponse>({ ok: true, text, withImage: false, already: true });
  await redis.expire(`${sharedKey}:lock`, 60);

  const image = req.image ? await uploadedCard(knot, user, s) : null;
  const asApp = `${user} shared: ${text}`;
  const withPicture = (t: string) =>
    new RichTextBuilder().paragraph((p) => p.text({ text: t })).image({ mediaUrl: image!, caption: 'Spoiler free: the tangle it started from' });
  const tries: { label: string; run: () => Promise<unknown>; image: boolean }[] = [
    ...(image
      ? [
          { label: 'image as player', image: true, run: () => reddit.submitComment({ id, richtext: withPicture(text), runAs: 'USER' }) },
          { label: 'image as app', image: true, run: () => reddit.submitComment({ id, richtext: withPicture(asApp), runAs: 'APP' }) },
        ]
      : []),
    { label: 'text as player', image: false, run: () => reddit.submitComment({ id, text: image ? `${text}\n\n[Result card](${image})` : text, runAs: 'USER' }) },
    { label: 'text as app', image: false, run: () => reddit.submitComment({ id, text: image ? `${asApp}\n\n[Result card](${image})` : asApp, runAs: 'APP' }) },
  ];
  for (const t of tries) {
    try {
      await t.run();
      await redis.set(sharedKey, '1', { expiration: new Date(Date.now() + 3 * 86_400_000) });
      return c.json<ShareResponse>({ ok: true, text, withImage: t.image });
    } catch (err) {
      console.error(`share comment (${t.label}) failed`, err);
    }
  }
  await redis.del(`${sharedKey}:lock`);
  return fail(c, 502, 'could not post the comment right now');
});

// ---------- Leaderboards and friends ----------

/** Rows on a leaderboard page set (the client pages through them; your own row is always added). */
const LB_ROWS = 50;

api.get('/leaderboard/:knotId', async (c) => {
  const knotId = c.req.param('knotId');
  if (!validKnotId(knotId)) return fail(c, 400, 'bad knot id');
  const scope =
    c.req.query('scope') === 'community'
      ? 'community'
      : c.req.query('scope') === 'friends'
        ? 'friends'
        : 'everyone';
  const period = c.req.query('period') === 'all' ? 'all' : 'today';
  const user = await me();
  const key = period === 'today' ? P.lb(knotId) : P.lbAll;
  const friends = new Set(user ? await getFriends(user) : []);

  let rows: { member: string; score: number }[];
  let total: number;
  if (scope === 'friends') {
    const names = [...friends, ...(user ? [user] : [])];
    const scored = await Promise.all(
      names.map(async (member) => ({
        member,
        score: await redis.zScore(key, member),
      }))
    );
    rows = scored
      .filter(
        (r): r is { member: string; score: number } => r.score !== undefined
      )
      .sort((a, b) => b.score - a.score);
    total = rows.length;
  } else if (scope === 'community') {
    const members = await redis.hGetAll(U.members);
    const top = await redis.zRange(key, 0, 499, { by: 'rank', reverse: true });
    rows = top.filter((r) => members[r.member]);
    total = rows.length;
  } else {
    rows = await redis.zRange(key, 0, LB_ROWS - 1, { by: 'rank', reverse: true });
    total = await redis.zCard(key);
  }

  const entry = async (
    member: string,
    score: number,
    rank: number
  ): Promise<LeaderEntry> => {
    const [rec, att, days, avatarUrl] = await Promise.all([
      getUser(member),
      period === 'today' ? getAttempt(knotId, member) : null,
      period === 'all' ? redis.hGet(P.lbAllDays, member) : undefined,
      avatarOf(member),
    ]);
    return {
      rank,
      username: member,
      score: period === 'today' ? totalFromKey(score) : Math.round(score),
      calledAtP: att?.score?.calledAtP ?? null,
      moves: period === 'today' ? (att?.score?.moves ?? 0) : Number(days ?? 0),
      streak: liveStreak(rec),
      avatarUrl,
      isMe: member === user,
      isFriend: friends.has(member),
    };
  };
  const entries = await Promise.all(
    rows.slice(0, LB_ROWS).map((r, i) => entry(r.member, r.score, i + 1))
  );
  let mine: LeaderEntry | null = entries.find((e) => e.isMe) ?? null;
  if (!mine && user) {
    const idx = rows.findIndex((r) => r.member === user);
    if (idx >= 0) mine = await entry(user, rows[idx]!.score, idx + 1);
    else if (scope === 'everyone') {
      const sc = await redis.zScore(key, user);
      const pos = await redis.zRank(key, user);
      if (sc !== undefined && pos !== undefined)
        mine = await entry(user, sc, total - pos);
    }
  }
  return c.json<LeaderboardResponse>({
    entries,
    me: mine,
    total,
    community: context.subredditName,
  });
});

api.post('/friends', async (c) => {
  const user = await me();
  if (!user) return fail(c, 401, 'sign in first');
  const req = await body<FriendRequest>(c);
  const other = cleanUsername(req.username);
  if (!other || other === user) return fail(c, 400, 'bad username');
  if (req.add) await redis.hSet(U.friends(user), { [other]: '1' });
  else await redis.hDel(U.friends(user), [other]);
  return c.json<FriendResponse>({ friends: await getFriends(user) });
});

api.post('/challenge/accept', async (c) => {
  const user = await me();
  if (!user) return fail(c, 401, 'sign in first');
  const req = await body<AcceptChallengeRequest>(c);
  const other = cleanUsername(req.from);
  if (other && other !== user) {
    await redis.hSet(U.friends(user), { [other]: '1' });
    await redis.hSet(U.friends(other), { [user]: '1' });
  }
  return c.json<FriendResponse>({ friends: await getFriends(user) });
});

// ---------- Wrong-guess wall ----------

api.get('/wall/:knotId', async (c) => {
  const knotId = c.req.param('knotId');
  if (!validKnotId(knotId)) return fail(c, 400, 'bad knot id');
  const user = await me();
  // The wall never shows the answer, so anyone who has played this knot may read it.
  if (user && !(await getAttempt(knotId, user)))
    return fail(c, 403, 'play the knot first');
  return c.json<WallResponse>(await wallFor(knotId, user));
});

api.post('/wall/vote', async (c) => {
  const user = await me();
  if (!user) return fail(c, 401, 'sign in to vote');
  const req = await body<WallVoteRequest>(c);
  if (!validKnotId(req.knotId) || typeof req.guess !== 'string')
    return fail(c, 400, 'bad vote');
  const votedKey = P.voted(req.knotId, user);
  const exists =
    (await redis.zScore(P.wrong(req.knotId), req.guess)) !== undefined;
  if (exists && !(await redis.get(votedKey))) {
    await redis.set(votedKey, req.guess, {
      expiration: new Date(Date.now() + 7 * 86_400_000),
    });
    await redis.zIncrBy(P.wrongVotes(req.knotId), req.guess, 1);
  }
  return c.json<WallResponse>(await wallFor(req.knotId, user));
});

// ---------- Calendar and community ----------

api.get('/archive', async (c) => {
  const user = await me();
  const today = todayUtc();
  const dates = await publishedDays();
  const days = await Promise.all(
    dates.map(async (date): Promise<ArchiveDay | null> => {
      const knot = await knotOfDay(date);
      if (!knot) return null;
      const att = user ? await getAttempt(knot.id, user) : null;
      return {
        date,
        knotId: knot.id,
        number: knot.number,
        creator: knot.creator,
        accent: knot.palette.surfaceAccent ?? knot.palette.accent,
        accentInk: knot.palette.surfaceAccentInk ?? knot.palette.accentInk,
        status: att?.solved ? 'solved' : att ? 'played' : 'new',
        score: att?.score?.total ?? null,
        constellation: att?.solved
          ? { stars: knot.home, lines: outline(knot) }
          : null,
      };
    })
  );
  const streak = user ? liveStreak(await getUser(user), today) : 0;
  return c.json<ArchiveResponse>({
    days: days.filter((d): d is ArchiveDay => d !== null),
    today,
    streak,
  });
});

api.get('/community', async (c) => {
  const user = await me();
  const sort = c.req.query('sort') === 'new' ? 'new' : 'top';
  const rows = await redis.zRange(
    sort === 'top' ? K.communityTop : K.communityNew,
    0,
    49,
    { by: 'rank', reverse: true }
  );
  const knots = await Promise.all(
    rows.map(async ({ member }): Promise<CommunityKnot | null> => {
      const knot = await loadKnot(member);
      if (!knot) return null;
      const [solvers, upvotes, att] = await Promise.all([
        solverCount(knot.id),
        redis.zScore(K.communityTop, knot.id),
        user ? getAttempt(knot.id, user) : null,
      ]);
      return {
        knotId: knot.id,
        creator: knot.creator,
        solvers,
        upvotes: Math.max(0, Math.round(upvotes ?? 0)),
        status: att?.solved ? 'solved' : att ? 'played' : 'new',
        postedAt: knot.date,
        silhouette: silhouetteOf(knot),
      };
    })
  );
  return c.json<CommunityResponse>({
    knots: knots.filter((k): k is CommunityKnot => k !== null),
  });
});

// ---------- Reminders, joining, presence ----------

api.post('/notifications', async (c) => {
  const user = await me();
  if (!user) return fail(c, 401, 'sign in first');
  const req = await body<NotificationsRequest>(c);
  const on = Boolean(req.on);
  const r = on
    ? await notifications.optInCurrentUser()
    : await notifications.optOutCurrentUser();
  await touchUser(user);
  return c.json<NotificationsResponse>({ on: r.success ? on : !on });
});

api.post('/subscribe', async (c) => {
  const user = await me();
  if (!user) return fail(c, 401, 'sign in first');
  await reddit.subscribeToCurrentSubreddit();
  await redis.hSet(U.members, { [user]: '1' });
  return c.json<SubscribeResponse>({ member: true });
});

api.post('/presence', async (c) => {
  const req = await body<{ knotId: string }>(c);
  if (!validKnotId(req.knotId)) return fail(c, 400, 'bad knot id');
  const who = context.userId ?? context.loid ?? `anon_${randomId(8)}`;
  await redis.zAdd(P.presence(req.knotId), { member: who, score: Date.now() });
  const playing = Math.max(1, await presenceCount(req.knotId));
  const lastKey = `presence:last:${req.knotId}`;
  if ((await redis.get(lastKey)) !== String(playing)) {
    await redis.set(lastKey, String(playing), {
      expiration: new Date(Date.now() + 120_000),
    });
    try {
      await realtime.send(`presence_${req.knotId}`, {
        type: 'presence',
        playing,
      });
    } catch (err) {
      console.error('presence broadcast failed', err);
    }
  }
  return c.json<PresenceMessage>({ type: 'presence', playing });
});

// ---------- Knot maker (approved makers and mods) ----------

const canMake = async (user: string | null) =>
  Boolean(user) && ((await isMod(user)) || (await isMaker(user)));

const MOODS: Mood[] = ['dawn', 'rain', 'night', 'ember', 'tide'];
const MOTIONS: KnotMotion[] = ['swim', 'fly', 'float', 'soar'];

const readPoints = (raw: unknown): Pt[] | null =>
  Array.isArray(raw) &&
  raw.length <= 40 &&
  raw.every(
    (p) => p && Number.isFinite((p as Pt).x) && Number.isFinite((p as Pt).y)
  )
    ? raw.map((p: Pt) => ({ x: clamp(p.x, 0, 1), y: clamp(p.y, 0, 1) }))
    : null;

const readEdges = (raw: unknown, n: number): Edge[] | null =>
  Array.isArray(raw) &&
  raw.length <= 120 &&
  raw.every(
    (e) =>
      Array.isArray(e) &&
      e.length === 2 &&
      e.every((v) => Number.isInteger(v) && v >= 0 && v < n) &&
      e[0] !== e[1]
  )
    ? raw.map((e: number[]) => [e[0]!, e[1]!] as const)
    : null;

const cleanWords = (raw: unknown, max: number): string[] =>
  Array.isArray(raw)
    ? [
        ...new Set(
          raw
            .filter((w): w is string => typeof w === 'string')
            .map((w) =>
              w
                .trim()
                .toLowerCase()
                .replace(/[^a-z ]/g, '')
                .replace(/\s+/g, ' ')
            )
        ),
      ]
        .filter(
          (w) =>
            w.length >= 2 && w.length <= MAKER_LIMITS.answerMax && isClean(w)
        )
        .slice(0, max)
    : [];

const readDraft = (raw: unknown): KnotDraft | null => {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Partial<KnotDraft>;
  const home = readPoints(d.home);
  if (!home) return null;
  const edges = readEdges(d.edges, home.length);
  if (!edges || typeof d.answer !== 'string') return null;
  const answer = d.answer.trim().toLowerCase().replace(/\s+/g, ' ');
  return {
    home,
    edges,
    answer,
    aliases: cleanWords(d.aliases, 10).filter((w) => w !== answer),
    close: cleanWords(d.close, 10).filter((w) => w !== answer),
    mood: MOODS.includes(d.mood as Mood) ? (d.mood as Mood) : 'dawn',
    motion: MOTIONS.includes(d.motion as KnotMotion)
      ? (d.motion as KnotMotion)
      : 'float',
  };
};

api.post('/maker/refine', async (c) => {
  if (!(await canMake(await me()))) return fail(c, 403, 'approved makers only');
  const req = await body<RefineRequest>(c);
  const home = readPoints(req.home);
  const edges = home ? readEdges(req.edges, home.length) : null;
  if (!home || !edges || typeof req.answer !== 'string')
    return fail(c, 400, 'bad drawing');
  // Built-in polish: centre, mirror symmetry, straighten near-level threads; checked by acceptPolish.
  const polished =
    acceptPolish(home, tidyDrawing(home, edges), edges) ??
    tidyDrawing(home, []);
  const words = suggestWords(req.answer);
  return c.json<RefineResponse>({
    home: polished,
    aliases: cleanWords(words.aliases, 8),
    close: cleanWords(words.close, 6),
    source: 'builtin',
  });
});

api.post('/maker/submit', async (c) => {
  const user = await me();
  if (!user || !(await canMake(user)))
    return fail(c, 403, 'approved makers only');
  const req = await body<SubmitKnotRequest>(c);
  const draft = readDraft(req.draft);
  if (!draft) return fail(c, 400, 'bad drawing');
  const problems = validateDraft(draft);
  if (problems.length > 0 || !isClean(draft.answer))
    return fail(c, 400, problems[0] ?? 'Choose a different answer.');
  const pending: PendingKnot = {
    id: randomId(12),
    creator: user,
    submittedAt: new Date().toISOString(),
    draft,
    selfSolveMoves: clamp(Math.round(Number(req.selfSolveMoves) || 0), 0, 9999),
  };
  await redis.set(`pending:${pending.id}`, JSON.stringify(pending));
  await redis.zAdd('pending', { member: pending.id, score: Date.now() });
  const queuePosition = await redis.zCard('pending');
  return c.json<SubmitKnotResponse>({
    id: pending.id,
    status: 'pending',
    queuePosition,
  });
});

// ---------- Moderator tools ----------

api.get('/mod/queue', async (c) => {
  if (!(await isMod(await me()))) return fail(c, 403, 'moderators only');
  const ids = await redis.zRange('pending', 0, 49, { by: 'rank' });
  const list = await Promise.all(
    ids.map(async ({ member }) =>
      parseJson<PendingKnot>(await redis.get(`pending:${member}`))
    )
  );
  return c.json<ModQueueResponse>({
    pending: list.filter((p): p is PendingKnot => p !== null),
  });
});

const tellMaker = async (to: string, subject: string, text: string) => {
  try {
    await reddit.sendPrivateMessage({ to, subject, text });
  } catch (err) {
    console.error('message to maker failed', err);
  }
};

api.post('/mod/decide', async (c) => {
  if (!(await isMod(await me()))) return fail(c, 403, 'moderators only');
  const req = await body<ModDecisionRequest>(c);
  if (typeof req.id !== 'string' || !/^[a-z0-9]{6,24}$/.test(req.id))
    return fail(c, 400, 'bad id');
  const pending = parseJson<PendingKnot>(await redis.get(`pending:${req.id}`));
  if (!pending) return fail(c, 404, 'already decided');
  const done = async () => {
    await redis.del(`pending:${req.id}`);
    await redis.zRem('pending', [req.id!]);
  };
  if (req.action === 'reject') {
    await done();
    const reason =
      typeof req.reason === 'string' && req.reason.trim()
        ? req.reason.trim().slice(0, 300)
        : 'It did not quite fit this time.';
    await tellMaker(
      pending.creator,
      'Your Unwind knot',
      `Thanks for drawing a knot for r/${context.subredditName}. The moderators did not add it this time: ${reason}`
    );
    return c.json<ModDecisionResponse>({ ok: true });
  }
  const draft = readDraft({
    ...pending.draft,
    answer:
      typeof req.answer === 'string' && req.answer.trim()
        ? req.answer
        : pending.draft.answer,
    aliases: Array.isArray(req.aliases) ? req.aliases : pending.draft.aliases,
    close: Array.isArray(req.close) ? req.close : pending.draft.close,
  });
  if (!draft || validateDraft(draft).length > 0)
    return fail(c, 400, 'the drawing is not valid');
  const knot = await createCommunityKnot(buildKnot(draft), pending.creator);
  let postLink = '';
  try {
    const post = await createCommunityPost(knot);
    await redis.set(`knotpost:${knot.id}`, post.id);
    postLink = ` https://www.reddit.com${post.permalink}`;
  } catch (err) {
    console.error('community post failed', err);
  }
  await bumpMakerKnots(pending.creator);
  await done();
  await tellMaker(
    pending.creator,
    'Your Unwind knot is live',
    `Your knot is now a community knot in r/${context.subredditName}.${postLink}`
  );
  return c.json<ModDecisionResponse>({ ok: true, knotId: knot.id });
});

api.get('/mod/makers', async (c) => {
  if (!(await isMod(await me()))) return fail(c, 403, 'moderators only');
  return c.json<MakersResponse>({ makers: await getMakers() });
});

api.post('/mod/makers', async (c) => {
  if (!(await isMod(await me()))) return fail(c, 403, 'moderators only');
  const req = await body<MakerRequest>(c);
  const name = cleanUsername(req.username);
  if (!name) return fail(c, 400, 'bad username');
  if (req.add) {
    if (!(await redis.hGet(U.makers, name)))
      await redis.hSet(U.makers, {
        [name]: JSON.stringify({ approvedAt: todayUtc(), knots: 0 }),
      });
  } else {
    await redis.hDel(U.makers, [name]);
  }
  return c.json<MakersResponse>({ makers: await getMakers() });
});

// ---------- Knot library (moderators and judges) ----------

/**
 * Every drawing with its answer and layout, so it can be played locally and unranked. Only for
 * moderators and judges: everyone else gets one ranked knot a day and never sees future answers.
 */
api.get('/library', async (c) => {
  if (!(await hasLibrary(await me())))
    return fail(c, 403, 'the library is for moderators and judges');
  return c.json<LibraryResponse>({ knots: ALL_KNOTS });
});

const CODE_RE = /^[A-Za-z0-9-]{4,32}$/;

/** A judge types the pass code once; their account keeps library access. */
api.post('/judge', async (c) => {
  const user = await me();
  if (!user) return fail(c, 401, 'sign in to Reddit first');
  const req = await body<JudgeRequest>(c);
  const tries = U.judgeTries(user);
  const n = await redis.incrBy(tries, 1);
  if (n === 1) await redis.expire(tries, 3600);
  if (n > 8)
    return c.json<JudgeResponse>(
      { ok: false, library: false, message: 'Too many tries. Wait an hour.' },
      429
    );
  const code = await redis.get(U.judgeCode);
  const given = typeof req.code === 'string' ? req.code.trim() : '';
  if (!code || !CODE_RE.test(given) || given.toLowerCase() !== code.toLowerCase())
    return c.json<JudgeResponse>({
      ok: false,
      library: await hasLibrary(user),
      message: 'That pass code is not right.',
    });
  await redis.hSet(U.judges, { [user]: todayUtc() });
  await redis.del(tries);
  console.log(`[judge] ${user} unlocked the library`);
  return c.json<JudgeResponse>({
    ok: true,
    library: true,
    message: 'Library unlocked. Every drawing is yours to play.',
  });
});

api.get('/mod/judge', async (c) => {
  if (!(await isMod(await me()))) return fail(c, 403, 'moderators only');
  return c.json<JudgeCodeResponse>({
    code: (await redis.get(U.judgeCode)) ?? null,
    judges: await getJudges(),
  });
});

api.post('/mod/judge', async (c) => {
  if (!(await isMod(await me()))) return fail(c, 403, 'moderators only');
  const req = await body<JudgeCodeRequest>(c);
  const code = typeof req.code === 'string' ? req.code.trim() : '';
  if (code === '') await redis.del(U.judgeCode);
  else if (!CODE_RE.test(code))
    return fail(c, 400, 'use 4 to 32 letters, digits or dashes');
  else await redis.set(U.judgeCode, code);
  return c.json<JudgeCodeResponse>({
    code: code || null,
    judges: await getJudges(),
  });
});

api.all('/*', (c) => fail(c, 404, 'unknown endpoint'));

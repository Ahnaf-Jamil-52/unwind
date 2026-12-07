// API contracts between client and server (plan.md section 7.9).
// Draft by Shawki so the UI can be built against a mock; owner going forward: Ahnaf.

import type { Edge, Pt } from './geometry';

export type Mood = 'dawn' | 'rain' | 'night' | 'ember' | 'tide';

export type EdgeKind = 'outline' | 'basting';

/** Each knot's own identity: backdrop, accent (pins, buttons, timer) and the two thread colours. */
export type KnotPalette = {
  backdrop: [string, string];
  accent: string;
  accentInk: string;
  /** Optional deeper accent for elements on cream surfaces (card buttons, pins on the disc). */
  surfaceAccent?: string;
  surfaceAccentInk?: string;
  threads: [string, string];
};

/** A soft silhouette of the drawing that sharpens as the knot is unwound. Detail is earned, never sent early. */
export type Imprint = { level: number; shapes: { points: Pt[]; color: ThreadColor }[] };

/** Embroidery thread colours a knot creator can use for reveal fills. */
export type ThreadColor = 'blue' | 'coral' | 'gold' | 'green' | 'plum' | 'ink' | 'rose' | 'sky';

/** Knot data safe to send before the knot is solved (no answer, no home layout). */
export type PublicKnot = {
  id: string;
  number: number;
  date: string; // yyyy-mm-dd (UTC)
  mood: Mood;
  creator: string; // reddit username without the u/ prefix
  edges: Edge[];
  scrambled: Pt[]; // normalised 0..1, index = node id
  /** Pins sewn in place from the start (already at home, cannot move). They fix the picture's scale and orientation. */
  anchors: number[];
  /** Outline threads become the picture; basting threads are structure that is pulled out at the reveal. */
  edgeKinds: EdgeKind[];
  startCrossings: number;
  par: number;
  seed: number;
  bpm: number;
  songSeconds: number;
  /** The knot's own identity. Ink, cream and the logo stay constant across knots. */
  palette?: KnotPalette;
  /**
   * The closed parts of the drawing as pin ids (no positions). A part fills with satin once every
   * pin around it is sewn, so the picture paints itself as you go and early guesses become fair.
   */
  regions?: KnotRegion[];
};

export type KnotRegion = { nodes: number[]; color: ThreadColor; angle: number };

/** Revealed only after a solve. */
export type KnotReveal = {
  answer: string;
  home: Pt[];
  regions: KnotRegion[];
  dots: { x: number; y: number; r: number; color: ThreadColor }[];
  /** How the finished patch comes alive after the reveal. */
  motion?: 'swim' | 'fly' | 'float' | 'soar';
  /** Which way the drawing faces, so the patch turns toward where it travels. */
  facing?: 'left' | 'right';
};

export type AttemptSummary = {
  mode: 'ranked' | 'calm';
  solved: boolean;
  score: ScoreBreakdown | null;
};

export type InitResponse = {
  type: 'init';
  postId: string;
  /** username is null for logged-out visitors: they can play untimed but scores are not saved. */
  user: {
    username: string | null;
    streak: number;
    tutorialDone: boolean;
    /** Already subscribed to the subreddit. */
    isMember: boolean;
    /** Opted in to the daily reminder (Devvit notifications.optInCurrentUser). */
    notifications: boolean;
    /** Approved knot maker (mods approve; see plan.md 4.12): can open the knot maker. */
    canMake: boolean;
    /** Subreddit moderator: can open the moderator tools (review queue, makers). */
    isMod: boolean;
    /**
     * Can open the knot library: play any drawing, unranked (moderators, and judges who entered the
     * pass code). Everyone else plays one ranked knot a day.
     */
    library: boolean;
  };
  /** The subreddit this post lives in, without the r/ prefix. */
  community: string;
  /** False when a past knot was opened from the calendar (GET /api/init?date=YYYY-MM-DD). */
  isToday: boolean;
  /** 'community' when a community knot was opened (GET /api/init?knotId=...). */
  source?: 'daily' | 'community';
  knot: PublicKnot;
  attempt: AttemptSummary | null;
  /** silhouette: a few very rough blobs of tomorrow's picture (heavily simplified, never readable). */
  tomorrow: { creator: string; startsAt: string; silhouette: Pt[][] };
  todaySolvers: number;
  /** Players with the post open right now (live presence). */
  playingNow: number;
};

export type StartRequest = { knotId: string; mode: 'ranked' | 'calm' };
export type StartResponse = { startToken: string; serverTime: number; hearts: number };

export type MoveBatchRequest = { startToken: string; layout: Pt[]; movesSoFar: number };
export type MoveBatchResponse = {
  crossings: number;
  p: number;
  /**
   * Pins the server sews home: dropped within LOCK (0.075) of their home, or every neighbour already
   * sewn (a cascade). The client glides them in and locks them.
   */
  homes: { id: number; x: number; y: number }[];
  /** Retired (the silhouette gave the picture away); always null now. */
  imprint: Imprint | null;
};

/**
 * POST /api/attempt/peek: the home of one pin, asked the first time the player picks it up, so the
 * game can glow warmer as they near it. The server records every peek: scoring progress is
 * max(share of pins sewn home, 0.5 x share of pins peeked), so fetching every home never pays.
 */
export type PeekRequest = { startToken: string; id: number };
export type PeekResponse = { id: number; x: number; y: number };

export type GuessRequest = { startToken: string; text: string; layout: Pt[] };
export type GuessResponse = {
  result: 'correct' | 'wrong' | 'close' | 'locked';
  p: number;
  points: number;
  heartsLeft: number;
  answer?: string;
};

export type MoveRecord = { id: number; x: number; y: number; t: number };

export type SolveRequest = {
  startToken: string;
  layout: Pt[];
  moveLog: MoveRecord[];
  moves: number;
  finishedInTime: boolean;
  releaseBeatOffsetMs: number | null;
  /**
   * Time on the clock in ms: from the first pin touch, without the time a menu was open or the app
   * was hidden. The server accepts it only if it fits the wall clock and the moves made.
   */
  activeMs?: number;
};

export type GolfLabel = 'eagle' | 'birdie' | 'par' | 'bogey' | 'double bogey';

export type ScoreBreakdown = {
  guess: number;
  untangle: number;
  par: number;
  onBeat: number;
  total: number;
  moves: number;
  parMoves: number;
  golf: GolfLabel;
  calledAtP: number | null; // 0..1, null if never guessed correctly
  perfectCadence: boolean;
};

export type SolveResponse = {
  score: ScoreBreakdown | null; // null in calm mode
  reveal: KnotReveal;
  rank: number | null;
  percentile: number | null; // share of today's solvers you beat, 0..1
  crowdAvgGuessP: number | null;
  /** Share of today's correct callers in each 10% band of progress (10 numbers summing to 1). */
  guessHistogram: number[];
  solvers: number;
  streak: number;
  /** A flair newly earned with this solve (streak milestones 3, 7, 30), else null. */
  newFlair: string | null;
  /**
   * Crowd heatmap replay: where today's players dragged pins, aggregated (never individual).
   * frames: a few snapshots over the round, each size x size values 0..1 (row major).
   */
  crowdHeat: { size: number; frames: number[][] } | null;
  /** The most common wrong guess today, for the teaser on the result card. */
  topWrongGuess: { guess: string; count: number } | null;
};

export type ShareRequest = {
  knotId: string;
  /** Attach the result card picture to the comment (falls back to text if images are not allowed). */
  image?: boolean;
};
export type ShareResponse = {
  ok: boolean;
  text: string;
  /** The comment carries the picture (false: text only, with a link to the picture when there is one). */
  withImage: boolean;
  /** Already shared this knot: nothing new was posted. */
  already?: boolean;
};
/** The spoiler-free result card as a PNG data URL, for the preview in the share sheet. */
export type ShareCardResponse = { dataUrl: string };
/** The result card uploaded to Reddit (i.redd.it), to open and save. */
export type ShareImageResponse = { url: string };

// ---------- Leaderboards and friends ----------

/** everyone: all players of today's knot; community: this subreddit; friends: players you added. */
export type LeaderboardScope = 'everyone' | 'community' | 'friends';
export type LeaderboardPeriod = 'today' | 'all';

export type LeaderEntry = {
  rank: number;
  username: string;
  score: number;
  /** Today: how early they called it (0..1), or null. All time: null. */
  calledAtP: number | null;
  /** Today: moves. All time: days played. */
  moves: number;
  streak: number;
  /** Reddit avatar (snoovatar) URL from reddit.getSnoovatarUrl; null when the player has none. */
  avatarUrl: string | null;
  isMe: boolean;
  isFriend: boolean;
};

export type LeaderboardRequest = { knotId: string; scope: LeaderboardScope; period: LeaderboardPeriod };
export type LeaderboardResponse = {
  entries: LeaderEntry[];
  /** The player's own row, even when outside the top entries (null if they have not played). */
  me: LeaderEntry | null;
  total: number;
  community: string;
};

export type FriendRequest = { username: string; add: boolean };
export type FriendResponse = { friends: string[] };

// ---------- Challenges, reminders, community, presence ----------

/**
 * Attached to a shared link with showShareSheet({ data }) and read back with getShareData().
 * Untrusted input: validate it, and never treat it as identity or authorisation.
 */
export type ChallengeData = { type: 'challenge'; from: string; score: number; calledAtP: number | null; knotId: string };

/** Accepting a challenge makes the two players friends on the leaderboard. */
export type AcceptChallengeRequest = { from: string };

export type NotificationsRequest = { on: boolean };
export type NotificationsResponse = { on: boolean };

export type SubscribeResponse = { member: boolean };

/** Sent on the realtime channel `presence_<knotId>` and returned by the heartbeat. */
export type PresenceMessage = { type: 'presence'; playing: number };

// ---------- Calendar of past knots ----------

/** One day in the calendar. Never includes the answer: the calendar must not spoil a knot. */
export type ArchiveDay = {
  date: string; // YYYY-MM-DD (UTC)
  knotId: string;
  number: number;
  creator: string;
  /** The knot's own colour, so each day carries its identity. */
  accent: string;
  accentInk: string;
  status: 'solved' | 'played' | 'new';
  score: number | null;
  /** Solved days only: the picture as stars and lines for the streak sky (no spoiler once solved). */
  constellation: { stars: Pt[]; lines: Edge[] } | null;
};

/** GET /api/archive: every published day up to today, oldest first. */
export type ArchiveResponse = { days: ArchiveDay[]; today: string; streak: number };

// ---------- Wrong-guess wall ----------

/** One wrong guess on today's wall. Guesses are normalised and profanity-filtered on the server. */
export type WallEntry = {
  guess: string;
  /** How many players guessed it. */
  count: number;
  votes: number;
  /** You guessed this yourself. */
  mine: boolean;
};

/** GET /api/wall/:knotId (only after you finished today's knot). votedFor is your one vote today. */
export type WallResponse = { entries: WallEntry[]; votedFor: string | null };
export type WallVoteRequest = { knotId: string; guess: string };

// ---------- Knot maker ----------

/**
 * POST /api/maker/submit: an approved maker sends a drawing they solved themselves.
 * The server re-runs validateDraft and buildKnot (src/shared/maker.ts), then queues it for mods.
 */
export type SubmitKnotRequest = { draft: import('./maker').KnotDraft; selfSolveMoves: number };
export type SubmitKnotResponse = { id: string; status: 'pending'; queuePosition: number };

// ---------- Community knots ----------

/** One approved community knot. Never includes the answer or the drawing. */
export type CommunityKnot = {
  knotId: string;
  creator: string;
  solvers: number;
  upvotes: number;
  status: 'solved' | 'played' | 'new';
  postedAt: string;
  /** A few soft blobs of the picture, heavily simplified (never readable). */
  silhouette: Pt[][];
};
/** GET /api/community?sort=top|new */
export type CommunityResponse = { knots: CommunityKnot[] };

/**
 * POST /api/maker/refine: polish a drawing and fill in the answer words, given what it is.
 * The server may ask a model (OpenAI or Gemini, the only providers Devvit allows) for better dot
 * positions and word lists, then must pass the layout through acceptPolish and fall back to
 * tidyDrawing and suggestWords (src/shared/maker.ts) if the model is unavailable or its answer fails.
 */
export type RefineRequest = { answer: string; home: Pt[]; edges: Edge[] };
export type RefineResponse = { home: Pt[]; aliases: string[]; close: string[]; source: 'model' | 'builtin' };

// ---------- Moderator tools ----------

/** A knot waiting for review. The server stores the draft exactly as submitted (already validated). */
export type PendingKnot = {
  id: string;
  creator: string;
  submittedAt: string;
  draft: import('./maker').KnotDraft;
  selfSolveMoves: number;
};
/** GET /api/mod/queue (mods only) */
export type ModQueueResponse = { pending: PendingKnot[] };
/**
 * POST /api/mod/decide (mods only). Approve may correct the answer and word lists; the server then
 * builds the knot (buildKnot), creates its community post as the app, and notifies the maker.
 */
export type ModDecisionRequest = { id: string; action: 'approve' | 'reject'; answer?: string; aliases?: string[]; close?: string[]; reason?: string };
export type ModDecisionResponse = { ok: boolean; knotId?: string };
/** GET /api/mod/makers and POST /api/mod/makers { username, add } (mods only) */
export type MakersResponse = { makers: { username: string; approvedAt: string; knots: number }[] };
export type MakerRequest = { username: string; add: boolean };

// ---------- Knot library (moderators and judges) ----------

/** A library drawing with everything needed to play it locally (answer and home layout included). */
export type LibraryKnot = import('./knots').SeedKnot & { shelf: import('./shelves').Shelf };
/** GET /api/library (moderators and pass holders only) */
export type LibraryResponse = { knots: LibraryKnot[] };
/** POST /api/judge { code }: unlock the library for this account with the judges' pass code. */
export type JudgeRequest = { code: string };
export type JudgeResponse = { ok: boolean; library: boolean; message: string };
/** GET /api/mod/judge and POST /api/mod/judge { code } (mods only; empty code turns the pass off). */
export type JudgeCodeRequest = { code: string };
export type JudgeCodeResponse = { code: string | null; judges: string[] };

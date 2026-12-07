import { connectRealtime } from '@devvit/web/client';
import type {
  AcceptChallengeRequest,
  MakerRequest,
  MakersResponse,
  ModDecisionRequest,
  ModDecisionResponse,
  ModQueueResponse,
  RefineRequest,
  RefineResponse,
  CommunityResponse,
  SubmitKnotRequest,
  SubmitKnotResponse,
  PeekRequest,
  PeekResponse,
  WallResponse,
  ArchiveResponse,
  NotificationsRequest,
  NotificationsResponse,
  PresenceMessage,
  SubscribeResponse,
  FriendRequest,
  FriendResponse,
  LeaderboardRequest,
  LeaderboardResponse,
  GuessRequest,
  GuessResponse,
  InitResponse,
  JudgeCodeResponse,
  JudgeResponse,
  LibraryResponse,
  MoveBatchRequest,
  MoveBatchResponse,
  ShareCardResponse,
  ShareImageResponse,
  ShareRequest,
  ShareResponse,
  SolveRequest,
  SolveResponse,
  StartRequest,
  StartResponse,
} from '../../shared/api';
import { createMockApi } from './mock';

export type UnwindApi = {
  readonly isMock: boolean;
  init(): Promise<InitResponse>;
  start(req: StartRequest): Promise<StartResponse>;
  moveBatch(req: MoveBatchRequest): Promise<MoveBatchResponse>;
  peek(req: PeekRequest): Promise<PeekResponse>;
  guess(req: GuessRequest): Promise<GuessResponse>;
  solve(req: SolveRequest): Promise<SolveResponse>;
  /** Post the spoiler-free result as a comment (with the result card picture when image is true). */
  share(req: ShareRequest): Promise<ShareResponse>;
  /** The result card as a data URL, for the preview. */
  shareCard(knotId: string): Promise<ShareCardResponse>;
  /** The result card uploaded to Reddit, to open and save. */
  uploadShareCard(knotId: string): Promise<ShareImageResponse>;
  leaderboard(req: LeaderboardRequest): Promise<LeaderboardResponse>;
  setFriend(req: FriendRequest): Promise<FriendResponse>;
  /** Approved community knots, and loading one to play. */
  community(sort: 'top' | 'new'): Promise<CommunityResponse>;
  openCommunity(knotId: string): Promise<{ api: UnwindApi; init: InitResponse }>;
  /** Moderator tools (mods only). */
  modQueue(): Promise<ModQueueResponse>;
  modDecide(req: ModDecisionRequest): Promise<ModDecisionResponse>;
  makers(): Promise<MakersResponse>;
  setMaker(req: MakerRequest): Promise<MakersResponse>;
  /** Knot maker: polish a drawing and fill in its answer words. */
  refineKnot(req: RefineRequest): Promise<RefineResponse>;
  /** Knot maker: send a drawing (approved makers only). */
  submitKnot(req: SubmitKnotRequest): Promise<SubmitKnotResponse>;
  /** Today's wrong-guess wall, and casting your one vote. */
  wall(knotId: string): Promise<WallResponse>;
  voteWall(knotId: string, guess: string): Promise<WallResponse>;
  /** Calendar of past knots (never includes answers). */
  archive(): Promise<ArchiveResponse>;
  /** Load the knot of a given day (YYYY-MM-DD) in place of the current one. */
  openDay(date: string): Promise<{ api: UnwindApi; init: InitResponse }>;
  acceptChallenge(req: AcceptChallengeRequest): Promise<FriendResponse>;
  setNotifications(req: NotificationsRequest): Promise<NotificationsResponse>;
  subscribe(): Promise<SubscribeResponse>;
  /** Live count of players on this knot. Returns an unsubscribe function. */
  watchPresence(knotId: string, onCount: (playing: number) => void): () => void;
  /** Every drawing, playable unranked (moderators and judges only). */
  library(): Promise<LibraryResponse>;
  /** Unlock the library for this account with the judges' pass code. */
  redeemJudge(code: string): Promise<JudgeResponse>;
  /** Moderators: read or change the judges' pass code (empty turns it off). */
  judgeCode(): Promise<JudgeCodeResponse>;
  setJudgeCode(code: string): Promise<JudgeCodeResponse>;
};

const json = async <T>(path: string, body?: unknown, okStatuses: number[] = []): Promise<T> => {
  const res = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!res.ok && !okStatuses.includes(res.status)) throw new Error(`HTTP ${res.status} on ${path}`);
  return (await res.json()) as T;
};

const serverApi: UnwindApi = {
  isMock: false,
  init: () => json<InitResponse>('/api/init'),
  start: (req) => json<StartResponse>('/api/attempt/start', req),
  moveBatch: (req) => json<MoveBatchResponse>('/api/attempt/move-batch', req),
  peek: (req) => json<PeekResponse>('/api/attempt/peek', req),
  guess: (req) => json<GuessResponse>('/api/guess', req),
  solve: (req) => json<SolveResponse>('/api/attempt/solve', req),
  share: (req) => json<ShareResponse>('/api/share', req),
  shareCard: (knotId) => json<ShareCardResponse>(`/api/share-card/${encodeURIComponent(knotId)}`),
  uploadShareCard: (knotId) => json<ShareImageResponse>(`/api/share-card/${encodeURIComponent(knotId)}/upload`, {}),
  leaderboard: (req) =>
    json<LeaderboardResponse>(`/api/leaderboard/${encodeURIComponent(req.knotId)}?scope=${req.scope}&period=${req.period}`),
  setFriend: (req) => json<FriendResponse>('/api/friends', req),
  community: (sort) => json<CommunityResponse>(`/api/community?sort=${sort}`),
  openCommunity: async (knotId) => ({ api: serverApi, init: await json<InitResponse>(`/api/init?knotId=${encodeURIComponent(knotId)}`) }),
  modQueue: () => json<ModQueueResponse>('/api/mod/queue'),
  modDecide: (req) => json<ModDecisionResponse>('/api/mod/decide', req),
  makers: () => json<MakersResponse>('/api/mod/makers'),
  setMaker: (req) => json<MakersResponse>('/api/mod/makers', req),
  refineKnot: (req) => json<RefineResponse>('/api/maker/refine', req),
  submitKnot: (req) => json<SubmitKnotResponse>('/api/maker/submit', req),
  wall: (knotId) => json<WallResponse>(`/api/wall/${encodeURIComponent(knotId)}`),
  voteWall: (knotId, guess) => json<WallResponse>('/api/wall/vote', { knotId, guess }),
  archive: () => json<ArchiveResponse>('/api/archive'),
  openDay: async (date) => ({ api: serverApi, init: await json<InitResponse>(`/api/init?date=${encodeURIComponent(date)}`) }),
  acceptChallenge: (req) => json<FriendResponse>('/api/challenge/accept', req),
  setNotifications: (req) => json<NotificationsResponse>('/api/notifications', req),
  subscribe: () => json<SubscribeResponse>('/api/subscribe', {}),
  library: () => json<LibraryResponse>('/api/library'),
  // 429 (too many tries) still carries a message for the player.
  redeemJudge: (code) => json<JudgeResponse>('/api/judge', { code }, [429]),
  judgeCode: () => json<JudgeCodeResponse>('/api/mod/judge'),
  setJudgeCode: (code) => json<JudgeCodeResponse>('/api/mod/judge', { code }),
  watchPresence: (knotId, onCount) => {
    // Heartbeat keeps this player counted; the server broadcasts counts on the realtime channel.
    let stopped = false;
    const beat = () =>
      json<PresenceMessage>('/api/presence', { knotId })
        .then((m) => !stopped && onCount(m.playing))
        .catch(() => undefined);
    void beat();
    const id = window.setInterval(beat, 20000);
    let conn: { disconnect: () => void } | null = null;
    try {
      conn = connectRealtime({
        channel: `presence_${knotId}`,
        onMessage: (data) => {
          const m = data as PresenceMessage;
          if (!stopped && m && m.type === 'presence') onCount(m.playing);
        },
      });
    } catch {
      // Realtime unavailable: the heartbeat still updates the count.
    }
    return () => {
      stopped = true;
      window.clearInterval(id);
      conn?.disconnect();
    };
  },
};

const forcedMock = import.meta.env.VITE_UNWIND_MOCK === '1';

/**
 * Picks the real server when it answers /api/init with a knot. The local mock is used only in
 * development (npm run dev:ui, or VITE_UNWIND_MOCK=1); production builds surface the error.
 */
export const connectApi = async (): Promise<{ api: UnwindApi; init: InitResponse }> => {
  if (!forcedMock) {
    try {
      const init = await serverApi.init();
      if (init && init.type === 'init' && init.knot) return { api: serverApi, init };
    } catch (err) {
      // On Reddit (production builds) never fall back to fake data: show the error instead.
      if (!import.meta.env.DEV) throw err;
    }
    if (!import.meta.env.DEV) throw new Error('No knot from the server');
  }
  const mock = createMockApi();
  return { api: mock, init: await mock.init() };
};

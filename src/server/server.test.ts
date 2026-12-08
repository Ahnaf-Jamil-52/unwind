/// <reference types="node" />
// The whole server, end to end, as Reddit would call it: the real Hono routes against an in-memory
// Devvit (tests/fake-devvit.ts). One day of play by a few players, then makers, moderators
// and every scheduled job. Run with `npm run test:unit`.

import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { Hono } from 'hono';
// @ts-expect-error resolved to tests/fake-devvit.ts by tests/ts-resolve.mjs
import { fake, context } from '@devvit/web/server';
import { api } from './routes/api';
import { menu } from './routes/menu';
import { scheduler } from './routes/scheduler';
import { triggers } from './routes/triggers';
import { loadKnot, type StoredKnot } from './core/knots';
import { finishedOnClock } from './core/play';
import { guessPoints, parFor } from '../shared/scoring';
import type { ArchiveResponse, InitResponse, LeaderboardResponse, SolveResponse, StartResponse, WallResponse } from '../shared/api';

type Fake = {
  as(u: string | undefined): void;
  reset(): void;
  posts: { id: string; title: string; stickied: boolean }[];
  comments: { id: string; text: string; runAs: string; image?: string }[];
  uploads: string[];
  messages: { to: string; subject: string }[];
  pushes: { recipients: number; ids: string[] }[];
  subscribed: string[];
  refuseUserComment: boolean;
  refuseImageComments: boolean;
};
const F = fake as Fake;
const ctx = context as { postId: string | undefined };

const app = new Hono();
const internal = new Hono();
internal.route('/menu', menu);
internal.route('/triggers', triggers);
internal.route('/scheduler', scheduler);
app.route('/api', api);
app.route('/internal', internal);

const call = async <T,>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<{ status: number; json: T }> => {
  const res = await app.request(path, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, json: (await res.json()) as T };
};
const get = <T,>(path: string) => call<T>('GET', path);
const post = <T,>(path: string, body: unknown = {}) => call<T>('POST', path, body);

let knot: StoredKnot;
let postId: string;

/** Play a ranked round for the current user: wrong guess, right guess at about half, then solve. */
const playRound = async (opts: { guessAt: number; wrong?: string }) => {
  const start = await post<StartResponse>('/api/attempt/start', { knotId: knot.id, mode: 'ranked' });
  assert.equal(start.status, 200, JSON.stringify(start.json));
  const token = start.json.startToken;
  const free = knot.home.map((_, i) => i).filter((i) => !knot.anchors.includes(i));
  const layout = knot.scrambled.map((p) => ({ ...p }));
  const peek = await post<{ id: number; x: number; y: number }>('/api/attempt/peek', { startToken: token, id: free[0] });
  assert.equal(peek.status, 200);
  assert.ok(Math.hypot(peek.json.x - knot.home[free[0]!]!.x, peek.json.y - knot.home[free[0]!]!.y) < 1e-6, 'peek returns the home');
  if (opts.wrong) {
    const g = await post<{ result: string; heartsLeft: number }>('/api/guess', { startToken: token, text: opts.wrong, layout });
    assert.equal(g.json.result, 'wrong');
    assert.equal(g.json.heartsLeft, 2);
  }
  // Sew pins home a share at a time, as a player would.
  const sewUpTo = Math.round(free.length * opts.guessAt);
  free.slice(0, sewUpTo).forEach((i) => (layout[i] = { ...knot.home[i]! }));
  const mb = await post<{ homes: unknown[] }>('/api/attempt/move-batch', { startToken: token, layout, movesSoFar: sewUpTo });
  assert.equal(mb.status, 200);
  const right = await post<{ result: string; points: number }>('/api/guess', { startToken: token, text: knot.answer.toUpperCase(), layout });
  assert.equal(right.json.result, 'correct', `answer "${knot.answer}" accepted`);
  free.forEach((i) => (layout[i] = { ...knot.home[i]! }));
  // The server refuses solves under 3 s.
  await new Promise((r) => setTimeout(r, 3100));
  const solve = await post<SolveResponse>('/api/attempt/solve', {
    startToken: token,
    layout,
    moveLog: [],
    moves: free.length,
    finishedInTime: true,
    releaseBeatOffsetMs: 20,
    activeMs: 3000,
  });
  assert.equal(solve.status, 200, JSON.stringify(solve.json));
  assert.equal(solve.json.score?.guess, right.json.points, 'the points shown for the guess are the points scored');
  return solve.json;
};

before(async () => {
  F.reset();
  F.as(undefined);
  const r = await post<{ status: string; postId: string; created: boolean }>('/internal/scheduler/daily-post');
  assert.equal(r.status, 200);
  postId = r.json.postId;
  ctx.postId = postId;
  const init = await get<InitResponse>('/api/init');
  knot = (await loadKnot(init.json.knot.id))!;
});

void test('the scheduler posts and pins one knot a day, and the safety net never doubles it', async () => {
  assert.equal(F.posts.length, 1);
  assert.ok(F.posts[0]!.stickied, 'daily post is pinned');
  await post('/internal/scheduler/finalize-day');
  F.as('mod_alice');
  const menuRes = await post<{ showToast: string }>('/internal/menu/post-create');
  assert.match(menuRes.json.showToast, /already posted/);
  assert.equal(F.posts.length, 1, 'still one post');
  F.as(undefined);
});

void test('logged-out visitors get the tangle but never the answer or the homes', async () => {
  F.as(undefined);
  const r = await get<InitResponse>('/api/init');
  assert.equal(r.status, 200);
  assert.equal(r.json.user.username, null);
  const raw = JSON.stringify(r.json);
  assert.ok(!raw.includes(`"${knot.answer}"`), 'answer not sent');
  assert.ok(!('home' in r.json.knot), 'homes not sent');
  assert.ok((r.json.knot.regions ?? []).length >= 1, 'closed parts sent as pin ids (for fills)');
  assert.ok(r.json.knot.songSeconds >= 70 && r.json.knot.songSeconds <= 140, 'clock scales with the knot');
});

void test('a ranked round: hearts, early guess points, in-time bonus, one score per player', async () => {
  F.as('bob');
  const res = await playRound({ guessAt: 0.4, wrong: 'potato' });
  assert.ok(res.score, 'ranked score');
  assert.ok(res.score.guess > 200, `early guess pays (${res.score.guess})`);
  assert.equal(res.score.guess, guessPoints(res.score.calledAtP ?? 1, 1), 'the wrong guess took a quarter off');
  // 3 s on the clock: 150 for beating it plus nearly all of the 100 for time left.
  assert.equal(res.score.untangle, 150 + Math.round(100 * (1 - 3000 / (knot.songSeconds * 1000))), 'in time');
  assert.equal(res.score.parMoves, parFor(knot), 'par comes from the drawing');
  assert.equal(res.reveal.answer, knot.answer);
  assert.equal(res.streak, 1);
  // A second ranked start must not give a second score.
  const again = await post<StartResponse>('/api/attempt/start', { knotId: knot.id, mode: 'ranked' });
  assert.ok(again.status === 200 || again.status === 409);
  const init = await get<InitResponse>('/api/init');
  assert.equal(init.json.attempt?.solved, true);
  assert.equal(init.json.attempt?.score?.total, res.score.total);
});

void test('the clock: paused time is trusted only when it fits the wall clock and the moves', () => {
  const base = { claimed: true, moves: 12, songSeconds: 100 };
  // Paused for a minute in the guess box: 140 s since Start, 90 s on the clock. In time.
  assert.equal(finishedOnClock({ ...base, activeMs: 90_000, wallMs: 140_000 }), true);
  // Over the clock even without pauses.
  assert.equal(finishedOnClock({ ...base, activeMs: 120_000, wallMs: 125_000 }), false);
  // A made-up tiny time is ignored: the wall clock decides (and it is too long).
  assert.equal(finishedOnClock({ ...base, activeMs: 100, wallMs: 200_000 }), false);
  // A claimed time longer than the wall clock is impossible: the wall clock decides.
  assert.equal(finishedOnClock({ ...base, activeMs: 99_000, wallMs: 30_000 }), true);
  // The song ended on the client: never in time.
  assert.equal(finishedOnClock({ ...base, claimed: false, activeMs: 10_000, wallMs: 10_000 }), false);
});

void test('an untimed round that shows the answer closes the ranked round for that knot', async () => {
  const layout = knot.scrambled.map((p) => ({ ...p }));
  // frank plays untimed first and names it: ranked is closed for him on this knot.
  F.as('frank');
  const calm = await post<StartResponse>('/api/attempt/start', { knotId: knot.id, mode: 'calm' });
  assert.equal(calm.json.mode, 'calm');
  const g = await post<{ result: string }>('/api/guess', { startToken: calm.json.startToken, text: knot.answer, layout });
  assert.equal(g.json.result, 'correct');
  const ranked = await post<StartResponse>('/api/attempt/start', { knotId: knot.id, mode: 'ranked' });
  assert.equal(ranked.json.mode, 'calm', 'no ranked round after seeing the answer');
  const init = await get<InitResponse>('/api/init');
  assert.equal(init.json.attempt?.seen, true, 'the start card knows');
  // gina only looked at the tangle untimed, without naming it: her ranked round is still open.
  F.as('gina');
  await post<StartResponse>('/api/attempt/start', { knotId: knot.id, mode: 'calm' });
  const hers = await post<StartResponse>('/api/attempt/start', { knotId: knot.id, mode: 'ranked' });
  assert.equal(hers.json.mode, 'ranked');
});

void test('coming back to a ranked round keeps its hearts, its guess and its clock', async () => {
  F.as('hank');
  const first = await post<StartResponse>('/api/attempt/start', { knotId: knot.id, mode: 'ranked' });
  const token = first.json.startToken;
  const free = knot.home.map((_, i) => i).filter((i) => !knot.anchors.includes(i));
  const layout = knot.scrambled.map((p) => ({ ...p }));
  await post('/api/guess', { startToken: token, text: 'potato', layout });
  layout[free[0]!] = { ...knot.home[free[0]!]! };
  await post('/api/attempt/move-batch', { startToken: token, layout, movesSoFar: 1 });
  await new Promise((r) => setTimeout(r, 400));
  layout[free[1]!] = { ...knot.home[free[1]!]! };
  await post('/api/attempt/move-batch', { startToken: token, layout, movesSoFar: 2 });
  const right = await post<{ result: string }>('/api/guess', { startToken: token, text: knot.answer, layout });
  assert.equal(right.json.result, 'correct');
  // The post is reopened: the same round comes back as it was.
  const again = await post<StartResponse>('/api/attempt/start', { knotId: knot.id, mode: 'ranked' });
  assert.equal(again.json.startToken, token, 'same round');
  assert.equal(again.json.mode, 'ranked');
  assert.equal(again.json.hearts, 2, 'the wrong guess still counts');
  assert.ok(again.json.calledAtP !== null && again.json.calledAtP !== undefined, 'the call is remembered');
  assert.ok((again.json.clockMs ?? 0) >= 350, `the clock carries on (${again.json.clockMs} ms)`);
});

void test('leaderboards: everyone, friends after a challenge, all time', async () => {
  F.as('bob');
  const everyone = await get<LeaderboardResponse>(`/api/leaderboard/${knot.id}?scope=everyone&period=today`);
  assert.equal(everyone.status, 200);
  assert.ok(everyone.json.entries.some((e) => e.username === 'bob' && e.isMe));
  F.as('dave');
  const acc = await post('/api/challenge/accept', { from: 'bob' });
  assert.equal(acc.status, 200);
  const friends = await get<LeaderboardResponse>(`/api/leaderboard/${knot.id}?scope=friends&period=today`);
  assert.ok(friends.json.entries.some((e) => e.username === 'bob'), 'challenge made them friends');
  const all = await get<LeaderboardResponse>(`/api/leaderboard/${knot.id}?scope=everyone&period=all`);
  assert.equal(all.status, 200);
});

void test('share: a spoiler-free card picture, one comment per player, never a mention', async () => {
  F.as('bob');
  const card = await get<{ dataUrl: string }>(`/api/share-card/${knot.id}`);
  assert.equal(card.status, 200);
  assert.match(card.json.dataUrl, /^data:image\/png;base64,/);
  const png = Buffer.from(card.json.dataUrl.split(',')[1]!, 'base64');
  assert.equal(png.readUInt32BE(16), 1080, 'card is 1080 wide');
  // With a picture, as the player.
  const uploadsBefore = F.uploads.length;
  const r = await post<{ ok: boolean; text: string; withImage: boolean }>('/api/share', { knotId: knot.id, image: true });
  assert.equal(r.status, 200);
  assert.equal(r.json.withImage, true);
  assert.ok(!r.json.text.toLowerCase().includes(knot.answer), 'no spoiler in the text');
  const c1 = F.comments.at(-1)!;
  assert.equal(c1.runAs, 'USER');
  assert.equal(c1.id, postId);
  assert.ok(c1.image, 'picture attached');
  const twice = await post<{ already: boolean }>('/api/share', { knotId: knot.id, image: true });
  assert.equal(twice.json.already, true);
  assert.equal(F.comments.length, 1, 'only once per knot');
  // Save image: uploaded once, then reused.
  const up1 = await post<{ url: string }>(`/api/share-card/${knot.id}/upload`, {});
  const up2 = await post<{ url: string }>(`/api/share-card/${knot.id}/upload`, {});
  assert.equal(up1.json.url, up2.json.url);
  assert.equal(F.uploads.length - uploadsBefore, 1, 'one upload per player and knot (shared by comment and save)');
  // Images not allowed in comments: text with a link to the card. Reddit refuses the player too: the app posts it, no u/ mention.
  F.as('carol');
  await playRound({ guessAt: 0.8 });
  F.refuseImageComments = true;
  F.refuseUserComment = true;
  const r2 = await post<{ withImage: boolean }>('/api/share', { knotId: knot.id, image: true });
  F.refuseImageComments = false;
  F.refuseUserComment = false;
  assert.equal(r2.json.withImage, false);
  const c2 = F.comments.at(-1)!;
  assert.equal(c2.runAs, 'APP');
  assert.match(c2.text, /^carol shared:/);
  assert.match(c2.text, /\[Result card\]\(https:/);
  assert.ok(!F.comments.some((c) => /u\/(bob|carol)/.test(c.text)), 'no username mentions');
  // Not solved yet: no card.
  F.as('nobody_yet');
  assert.equal((await get(`/api/share-card/${knot.id}`)).status, 409);
});

void test('wrong-guess wall and one vote per player', async () => {
  F.as('bob');
  const wall = await get<WallResponse>(`/api/wall/${knot.id}`);
  assert.equal(wall.status, 200);
  assert.ok(wall.json.entries.some((e) => e.guess === 'potato'));
  const v = await post<WallResponse>('/api/wall/vote', { knotId: knot.id, guess: 'potato' });
  assert.equal(v.json.votedFor, 'potato');
  const v2 = await post('/api/wall/vote', { knotId: knot.id, guess: 'potato' });
  assert.ok(v2.status === 200 || v2.status === 409);
});

void test('calendar and the streak sky show the solved day as a constellation', async () => {
  F.as('bob');
  const a = await get<ArchiveResponse>('/api/archive');
  assert.equal(a.status, 200);
  const today = a.json.days.find((d) => d.knotId === knot.id);
  assert.equal(today?.status, 'solved');
  assert.ok(today?.constellation && today.constellation.stars.length === knot.home.length);
  assert.equal(a.json.streak, 1);
});

void test('reminders, joining and presence', async () => {
  F.as('bob');
  const on = await post<{ on: boolean }>('/api/notifications', { on: true });
  assert.equal(on.json.on, true);
  const sub = await post('/api/subscribe', {});
  assert.equal(sub.status, 200);
  assert.ok(F.subscribed.includes('bob'));
  const pres = await post<{ playing: number }>('/api/presence', { knotId: knot.id });
  assert.equal(pres.status, 200);
  assert.ok(pres.json.playing >= 1);
  // dave opted in but has not played: he gets the reminder; bob already solved today: he does not.
  F.as('dave');
  await post('/api/notifications', { on: true });
  const push = await post('/internal/scheduler/daily-reminder');
  assert.equal(push.status, 200);
  assert.deepEqual(F.pushes.at(-1)?.ids, ['t2_dave']);
});

void test('makers and moderators: a drawing goes from the maker to a community post', async () => {
  // A little house: a square wall with a roof and a door, as a maker would draw it.
  const P = (x: number, y: number) => ({ x: x / 100, y: y / 100 });
  const home = [P(50, 18), P(76, 42), P(76, 78), P(58, 78), P(58, 60), P(42, 60), P(42, 78), P(24, 78), P(24, 42)];
  const draft = {
    home,
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 0], [8, 1]],
    answer: 'teapot test',
    aliases: [],
    close: [],
    mood: 'dawn',
    motion: 'float',
  };
  F.as('erin');
  const denied = await post('/api/maker/submit', { draft, selfSolveMoves: 10 });
  assert.equal(denied.status, 403, 'not a maker yet');
  F.as('mod_alice');
  const add = await post('/api/mod/makers', { username: 'erin', add: true });
  assert.equal(add.status, 200);
  F.as('erin');
  const sent = await post<{ id: string }>('/api/maker/submit', { draft, selfSolveMoves: 10 });
  assert.equal(sent.status, 200, JSON.stringify(sent.json));
  F.as('mod_alice');
  const q = await get<{ pending: { id: string }[] }>('/api/mod/queue');
  assert.equal(q.json.pending.length, 1);
  const postsBefore = F.posts.length;
  const ok = await post<{ ok: boolean; knotId: string }>('/api/mod/decide', { id: q.json.pending[0]!.id, action: 'approve', answer: 'teapot test' });
  assert.equal(ok.status, 200, JSON.stringify(ok.json));
  assert.equal(F.posts.length, postsBefore + 1, 'community post created');
  assert.ok(F.messages.some((m) => m.to === 'erin'), 'maker told');
  assert.ok(!F.posts.at(-1)!.title.includes('u/'), 'the community post names the maker without pinging');
  // Two moderators approving the same drawing at the same moment publish it once.
  F.as('erin');
  const second = await post<{ id: string }>('/api/maker/submit', { draft: { ...draft, answer: 'cottage test' }, selfSolveMoves: 10 });
  assert.equal(second.status, 200);
  F.as('mod_alice');
  const before = F.posts.length;
  const both = await Promise.all([
    post('/api/mod/decide', { id: second.json.id, action: 'approve' }),
    post('/api/mod/decide', { id: second.json.id, action: 'approve' }),
  ]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  assert.equal(F.posts.length, before + 1, 'one post, not two');
  const community = await get<{ knots: { knotId: string }[] }>('/api/community?sort=new');
  assert.ok(community.json.knots.some((k) => k.knotId === ok.json.knotId), 'listed in Community');
  const stats = await post('/internal/scheduler/refresh-stats');
  assert.equal(stats.status, 200);
});

void test('the install trigger and unknown endpoints', async () => {
  const t = await post('/internal/triggers/on-app-install');
  assert.ok(t.status === 200, `install trigger ${t.status}`);
  assert.equal((await get('/api/nope')).status, 404);
  // Judges play what players play: there is no library and no pass code.
  F.as('mod_alice');
  assert.equal((await get('/api/library')).status, 404);
  assert.equal((await post('/api/judge', { code: 'ANY-CODE' })).status, 404);
});

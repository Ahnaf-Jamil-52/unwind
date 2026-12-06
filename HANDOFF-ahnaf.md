# Handoff for Ahnaf: make UNWIND live, end to end

Owner: Ahnaf (backend, identity, game mechanics). Written by Shawki on 2026-12-06.
Deadline: Tue Dec 8 2026, 6:00 pm PT (Dec 9, 08:00 Bangladesh). Aim to be live on the test subreddit by Monday night so Ashfaq can test and record.

The client is finished. Every screen and feature works today against a local mock server. Your job is to replace that mock with the real Devvit server, host it, and make every feature work end to end on Reddit.

---

## 1. Where everything is

| What | Where |
|---|---|
| All request and response types (the contract) | `src/shared/api.ts` |
| Geometry (crossings, progress) | `src/shared/geometry.ts` |
| Knot maker rules, generator, polish, word bank | `src/shared/maker.ts` (server must reuse these) |
| Reference behaviour for every endpoint | `src/client/net/mock.ts` (port this logic to the server) |
| Client calls (exact paths and methods) | `src/client/net/api.ts` |
| The 11 daily seed knots and the tutorial house | `src/client/content/knots.ts` (move or copy to the server) |
| Scrambler | `scrambleKnot` in `src/client/net/mock.ts` |
| Game rules and decisions | `plan.md` sections 4 (design), 7 (architecture), 16 (decision log) |
| Current server stub | `src/server/` (Hono; `routes/api.ts` returns 501) |
| Devvit config | `devvit.json` |

Run the client against the mock: `npm run dev:ui`, open `http://127.0.0.1:5173/game.html`. Useful URL switches: `?knot=1..11`, `?reset=1`, `?tutorial=1|0`, `?guest=1`, `?maker=0`, `?mod=0`, `?flair=1`.

Important: production builds no longer fall back to the mock. If `/api/init` fails on Reddit the player sees "Could not load today's knot", so the server must be solid.

---

## 2. Definition of done (check every line on Reddit, phone and desktop)

- [ ] A daily post appears at 00:00 UTC by itself (scheduler), with the inline splash and a share image
- [ ] Opening the post: opening scene, tap, start card for today's knot (real data)
- [ ] First-time users get the tutorial (Purl, spotlight tour, house knot); `tutorialDone` is saved
- [ ] Ranked round: peek on first grab, warmth, lock within 0.075, rescue ring, cascade, solve when every pin is home
- [ ] Guessing: correct, close, wrong (3 hearts), points by progress
- [ ] Solve: reveal, result pages (Score, Details, Crowd), real percentile, histogram, heat replay, top wrong guess
- [ ] One ranked attempt per user per day; leaving and coming back resumes; calm replay works
- [ ] Leaderboards: Everyone, Community, Friends; Today and All time; Reddit avatars
- [ ] Share: post a spoiler-free comment as the user; Challenge a friend deep link opens the challenge card
- [ ] Wrong-guess wall with one upvote per day
- [ ] Calendar of past knots, streak sky constellations, community knots browser
- [ ] Daily reminder opt in and out; one push a day (copy approved by Devvit admins)
- [ ] Join button subscribes the user; streak flair at 3, 7, 30
- [ ] Live "playing now" count
- [ ] Knot maker (approved makers only): polish, test, submit to the queue
- [ ] Moderator tools (mods only): review queue, play-test, approve (creates a community post), reject with reason, makers list
- [ ] Logged-out visitors can play untimed; nothing is saved
- [ ] No console errors; every endpoint returns within about 300 ms

---

## 3. Setup

1. `npm install`, `npm run login` (devvit login), create or use the test subreddit (public, required for share images).
2. `npm run dev` runs `devvit playtest` against the subreddit.
3. Keep `npm run test:types` and `npm run lint` clean; `npm run deploy` runs both and uploads.
4. Commit only from your own GitHub account, to your own branch, then PR to `main` (plan.md rule 8). No AI attribution in commits.

### devvit.json changes
- `permissions`: enable Redis, scheduler, realtime, notifications and media upload, plus Reddit API with user actions `SUBMIT_COMMENT` and `SUBSCRIBE_TO_SUBREDDIT`, and set user flair. Check the exact keys in the current Devvit docs.
- Optional AI polish: `permissions.http.domains` with `api.openai.com` or `generativelanguage.googleapis.com` (the only allowed AI providers). Reddit admins review this, usually in 1 to 2 business days. Store the API key as a secret setting. The game works without it (built-in fallback).
- `scheduler`: jobs `daily-post` (00:00 UTC), `finalize-day` (00:05 UTC), `refresh-stats` (every minute or two), `daily-reminder` (choose a local-friendly time).
- `menu`: keep "Post today's knot" (mods), remove the template "Example form" item and its form and route.
- `triggers`: `onAppInstall` should seed the daily queue and the makers list.

---

## 4. Endpoints (all JSON; types live in `src/shared/api.ts`)

Identity: read the user from the Devvit context on every request. `username` null means logged out. Mod checks use the subreddit moderator list. Never trust anything the client sends about who it is.

| Method and path | Request | Response | Notes |
|---|---|---|---|
| GET `/api/init` | (none) | `InitResponse` | Today's knot for this post. Also `?date=YYYY-MM-DD` (past knot, `isToday: false`, no future dates) and `?knotId=` (community knot, `source: 'community'`). Fill `user` (username, streak, tutorialDone, isMember, notifications, canMake, isMod), `community`, `attempt`, `tomorrow` (creator, startsAt, silhouette), `todaySolvers`, `playingNow`. Never include homes or the answer. |
| POST `/api/attempt/start` | `StartRequest` | `StartResponse` | Creates the attempt and start token. One ranked attempt per user per day; calm is unlimited. 3 hearts. |
| POST `/api/attempt/peek` | `PeekRequest` | `PeekResponse` | Home of one pin. Record every peeked pin in the attempt. |
| POST `/api/attempt/move-batch` | `MoveBatchRequest` | `MoveBatchResponse` | Save the layout snapshot. `homes` = pins within 0.075 of home plus cascades (repeat until stable). `imprint` always null. Add drag positions to the heat grid. |
| POST `/api/guess` | `GuessRequest` | `GuessResponse` | Matching rules in plan 4.7 (aliases, near misses, Damerau-Levenshtein 1 for 5+ letters, profanity filter). Wrong guesses go to the wall. |
| POST `/api/attempt/solve` | `SolveRequest` | `SolveResponse` | Reject unless every pin is within 0.075 of home. Score per plan 4.6. Fill rank, percentile, `crowdAvgGuessP`, `guessHistogram` (10 bins), `crowdHeat` (size and frames), `topWrongGuess`, `streak`, `newFlair`, `reveal`. Update streak, leaderboards, stats, sky. |
| POST `/api/share` | `{ knotId }` | `ShareResponse` | Spoiler-free comment posted as the user (format in plan 4.15). |
| GET `/api/leaderboard/:knotId?scope=&period=` | | `LeaderboardResponse` | Scopes everyone, community, friends. `avatarUrl` from `reddit.getSnoovatarUrl` (undefined becomes null). |
| POST `/api/friends` | `FriendRequest` | `FriendResponse` | Add or remove a friend. |
| POST `/api/challenge/accept` | `AcceptChallengeRequest` | `FriendResponse` | Makes both players friends. The challenge itself rides in the share deep link (client uses `showShareSheet` and `getShareData`). |
| GET `/api/wall/:knotId` | | `WallResponse` | Only after the user finished today's knot. |
| POST `/api/wall/vote` | `WallVoteRequest` | `WallResponse` | One vote per user per day. |
| GET `/api/archive` | | `ArchiveResponse` | Every published day up to today with status and score; `constellation` (home and outline edges) only for days the user solved; `streak`. |
| GET `/api/community?sort=top|new` | | `CommunityResponse` | Approved community knots; blurred `silhouette` only. |
| POST `/api/notifications` | `NotificationsRequest` | `NotificationsResponse` | `notifications.optInCurrentUser()` or `optOutCurrentUser()`. |
| POST `/api/subscribe` | `{}` | `SubscribeResponse` | `reddit.subscribeToCurrentSubreddit()`. |
| POST `/api/presence` | `{ knotId }` | `PresenceMessage` | Heartbeat every 20 s; count users seen in the last 60 s; broadcast `{ type: 'presence', playing }` on realtime channel `presence_{knotId}`. |
| POST `/api/maker/refine` | `RefineRequest` | `RefineResponse` | Approved makers only. See section 7. |
| POST `/api/maker/submit` | `SubmitKnotRequest` | `SubmitKnotResponse` | Approved makers only. Re-run `validateDraft`; store as pending. |
| GET `/api/mod/queue` | | `ModQueueResponse` | Mods only. |
| POST `/api/mod/decide` | `ModDecisionRequest` | `ModDecisionResponse` | Mods only. Approve: apply edited words, `buildKnot`, save the knot, create its community post as the app, tell the maker. Reject: tell the maker with the reason. |
| GET and POST `/api/mod/makers` | `MakerRequest` | `MakersResponse` | Mods only. Sets who has `canMake`. |

---

## 5. Data (Redis)

Use the keys in plan 7.4, plus:

| Key | Type | Content |
|---|---|---|
| `peeks:{knotId}:{userId}` | set | pin ids peeked this attempt |
| `presence:{knotId}` | sorted set | userId by last heartbeat time |
| `makers` | hash | username to approvedAt and approved knot count |
| `pending:{id}` | string (JSON) | `PendingKnot` |
| `pending` | sorted set | pending ids by submitted time |
| `community` | sorted set | approved community knotIds by upvotes, plus a by-date set for New |
| `friends:{userId}` | set | friend usernames |
| `notify:optin` | set | user ids (or use `notifications.listOptedInUsers`) |

---

## 6. Game rules the server owns

- Mechanics: plan 4.5c. LOCK radius 0.075 (`LOCK` in `src/client/game/engine.ts`). Solved means every pin within LOCK of home.
- Scramble: `scrambleKnot` (crossings band 34 to 52, tutorial 3 to 6). No movable pin may start within 0.14 of its home. Anchors start at home.
- Scoring progress: p = max(share of movable pins at home, 0.5 x share of movable pins peeked). Guess points `round(600 * (1 - p) ^ 1.2)`. The rest of scoring: plan 4.6.
- Streak: consecutive solved daily knots; past and community knots never change it. Flair at 3, 7, 30 with `reddit.setUserFlair`.
- Anti-cheat: rate-limit move-batch and peek; reject solves faster than humanly possible; never send all homes.

---

## 7. Knot maker polish (`/api/maker/refine`)

1. Optional: call the model (OpenAI or Gemini) with the answer, dots and threads; ask for JSON with the same dots in the same order (moved to better resemble the object), 3 to 8 other answers, 3 to 6 near misses.
2. Pass the dots through `acceptPolish`. On any failure, timeout or missing key, use `tidyDrawing` and `suggestWords`.
3. Profanity-filter the words. Return `source: 'model'` or `'builtin'`.

---

## 8. Daily content

- `daily-post`: pick today's knot (seed queue first, community picks on Sundays), scramble, save, `submitCustomPost` with the splash, upload the share image with `media.upload` (a spoiler-free tangle picture), pin the post.
- `finalize-day`: freeze yesterday's stats (histogram bins, heat grid frames, top wrong guesses).
- `daily-reminder`: one push to opted-in users ("Knot No. N is ready"). Submit the copy for admin approval now; limit 2 per user per day.

---

## 9. Testing before you hand to Ashfaq

- Play every line of section 2 on a phone (Reddit app) and on desktop (browser).
- Two accounts: check friends, challenges, leaderboards, one-attempt rule, wall voting.
- A mod account and a maker account: submit a knot, approve it, find it in Community, play it.
- Logged out: play untimed, nothing saved.
- Midnight UTC: the new post appears and yesterday moves into the calendar.
- Verify the avatar image domain loads inside the Reddit webview (the client falls back to initials).

---

## 10. Go live

1. `npm run deploy` (types, lint, upload), install on the public test subreddit.
2. Run "Post today's knot" once by hand, then let the scheduler take over.
3. Seed activity: teammates play several days, a few community knots approved, so judges see a living game.
4. `npm run launch` to publish when everything in section 2 is checked.

Questions about the client: ask Shawki. Everything the client expects is typed in `src/shared/api.ts`; if you need a contract change, change it there and tell Shawki so the client follows.

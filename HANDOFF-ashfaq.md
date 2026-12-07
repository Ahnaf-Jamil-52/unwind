# Handoff for Ashfaq: test, seed and finalize UNWIND

Owner: Ashfaq (integration, QA, subreddit, video). Written by Ahnaf on 2026-12-06.
Deadline: Tue Dec 8 2026, 6:00 pm PT (Dec 9, 08:00 Bangladesh). Code freeze Tue 12:00 pm PT.

The server is done (branch `m1/server-live`, PR to `main`). Every endpoint in `HANDOFF-ahnaf.md` section 4 is real, backed by Redis, and the scheduler posts a new knot every day. Your job: break it on real devices, seed the subreddit so judges see a living game, and ship the submission.

---

## 1. Links

| What | Where |
|---|---|
| Test subreddit | r/UnwindGame (must stay public, under 200 members). Devvit also made r/unwindit_dev for `npm run dev` playtests |
| App listing | https://developers.reddit.com/apps/unwindit |
| Today's post | open r/UnwindGame, it is pinned |
| Local client preview (mock, no server) | `npm run dev:ui` then http://127.0.0.1:5173/game.html |
| Server logs | `npx devvit logs r/UnwindGame` |

## 2. How the live game works (what to expect)

- **Daily post**: 00:00 UTC (6:00 am Bangladesh) the scheduler creates "Knot No. N", pins it and unpins yesterday's. 00:05 UTC a safety-net job does it again if midnight failed. Mods can force it any time with the subreddit menu item **Post today's knot** (safe to press twice, it never makes two posts).
- **Knot order**: one picture a day from the 157 drawings (`ALL_KNOTS` in `src/shared/library.ts`: the 11 hand-made seeds, then 146 library drawings). On Sundays the top-scoring approved community knot is featured instead, if one is waiting.
- **Rooms**: each knot has its own room (backdrop, fabric, hoop, thread and pin colours), the same for everyone that day. Eleven rooms in `src/client/theme/rooms.ts`.
- **Knot library and judges' pass**: mods always see a library icon in the top bar and a **Knot library** button in Settings. Judges unlock the same with a pass code: a mod sets it in Moderator tools > **Judges**, and it goes in the Devpost submission. Library rounds are unranked practice: no leaderboard, no streak, played locally, ticked on that device.
- **One ranked attempt per user per knot**. Leaving mid-round and pressing Start again resumes the same attempt (same hearts, guess and peeks; the board itself restarts). After solving, Start becomes an untimed replay.
- **Streak**: only daily knots solved on their own UTC day count (5 minutes of grace after midnight). Past and community knots never change it. Flair at 3, 7, 30.
- **Logged out**: untimed only, nothing saved.
- **Tutorial**: runs locally in the client. The server marks it done when the player first starts a real round.
- **Knot maker**: mods can always make knots. Mods add makers in Moderator tools > Makers. Approving a knot creates a community post and messages the maker; rejecting messages them the reason.
- **Share comment**: posted as the player. If Reddit refuses the user action, it is posted by the app as `u/name: ...`. Tell me which one you see.
- **Reminder push**: 15:00 UTC to opted-in players ("Knot No. N is ready"). Push copy may need Devvit admin approval; if pushes never arrive, that is why.
- **Knot maker polish** uses the built-in tidy and word bank (no outside model: that needs an admin-approved domain).

## 3. Test checklist (phone in the Reddit app AND desktop browser)

Use at least three accounts: a moderator (A), a normal player (B), and a logged-out browser window (C). Tick each line and note device and result.

### Daily loop
- [ ] Pinned post shows the inline splash (tangle, Knot No., date, Play)
- [ ] Play opens the game; opening scene; start card shows today's knot, creator, "playing now"
- [ ] First visit: Purl tutorial (house knot) runs and does not come back on the next visit
- [ ] Clock: shows the full time until the first pin touch; pauses while Guess or Settings is open and while the app is in the background
- [ ] Closed parts of the picture fill with colour when all their pins are sewn ("2 of 5 parts filled")
- [ ] Share sheet: Challenge a friend and Share result open Reddit's share sheet (phone: native share, desktop: copied link); Post as a comment adds a comment under your name
- [ ] Your sky: no flicker on phone or desktop
- [ ] Logo readable in every room (cream on walnut, cork, cutting mat, denim, night, velvet)
- [ ] Ranked round: warmth on first grab (anywhere on the board), pin lifts above the finger on phones, pins lock when dropped close, gold hint after 3 misses, cascades, top counter shows pins sewn (e.g. 3/10), solve when all pins are home
- [ ] Rooms: tomorrow's knot is in a different room; text and buttons stay readable in dark rooms (cutting mat, denim, night, velvet)
- [ ] Guess: wrong costs a heart, a near miss is free once, correct shows "Called it at X%" with points; 3 wrong locks guessing but solving still works
- [ ] Let the song run out, then finish: in-time points are 0
- [ ] Result card: Score, Details (histogram), Crowd (heat replay, top wrong guess)
- [ ] Leave mid-round, reopen the post, Start: resumes with the same hearts
- [ ] Second device, same account: cannot get a second ranked score
- [ ] After solving: start card says "You scored N today", Play again untimed works

### Social
- [ ] Leaderboard: Everyone / Community / Friends, Today / All time; avatars load (initials if not)
- [ ] Add B as a friend from A's leaderboard; B appears under Friends
- [ ] Community tab shows players who pressed Join
- [ ] Share posts the spoiler-free comment (format: `Unwind #N | called it at 31% | birdie | 812 pts`), only once per knot
- [ ] Challenge a friend: share sheet opens; the link opens the challenge card for B; after B starts, A and B are friends
- [ ] Wrong-guess wall: guesses from both accounts appear with counts; one vote per account
- [ ] Join button subscribes and disappears
- [ ] Daily reminder toggle on and off sticks after reopening
- [ ] "Playing now" goes to 2 with A and B both on the post

### Calendar and community
- [ ] Calendar shows every published day; solved days filled, played ringed; opening a past day plays it; streak unchanged
- [ ] Streak sky shows a constellation per solved day
- [ ] Community browser lists approved knots (Top and New); opening one plays it

### Knot library and judges
- [ ] A (mod): library icon in the top bar; library opens with 157 drawings, shelves, Not played / Played, Show pictures
- [ ] A: play a library drawing; result card shows the answer; Next drawing goes on to an unplayed one; the tile is ticked afterwards
- [ ] A: Moderator tools > Judges: set a code (4 to 32 letters, digits, dashes)
- [ ] B (not a mod): no library icon; Settings shows "Judging the hackathon?"; a wrong code says so; the right code opens the library
- [ ] B: B's daily ranked attempt and streak are unchanged by library rounds
- [ ] C (logged out): no pass field, no library

### Maker and mod
- [ ] A (mod) adds B as a maker in Moderator tools > Makers
- [ ] B: draw, Polish, test-solve, submit; queue position shown
- [ ] A: queue shows it; play-test; edit words; approve: a community post appears, B gets a message
- [ ] Submit another and reject it with a reason: B gets the message
- [ ] A non-maker does not see the knot maker

### Logged out (C)
- [ ] Splash and game load; only untimed play; no score saved; no errors

### Midnight UTC (6:00 am Bangladesh)
- [ ] New post appears and is pinned, yesterday unpinned, yesterday moves into the calendar
- [ ] Streak carries over for an account that solved both days

### Quality
- [ ] No console errors (desktop devtools)
- [ ] Every screen fits without scrolling on a small phone
- [ ] Sound toggle works; everything is readable without sound

If something fails: note account, device, time (UTC) and what you pressed, and run `npx devvit logs r/UnwindGame` to grab the server error. Send it to me.

## 4. Seeding before judging (Mon and Tue)

- [ ] Everyone on the team plays every daily from today, ranked, with real guesses (wrong ones fill the wall)
- [ ] Add two or three makers; get at least 3 community knots approved so Community and the Sunday pick have content
- [ ] Join the subreddit from each account so the Community leaderboard has rows
- [ ] Keep the subreddit public and under 200 members; set a banner, description and rules (PG, be kind)
- [ ] Optional: install https://developers.reddit.com/apps/devvit-dev-bot so admins can join

## 5. Submission (Devpost)

- [ ] App listing link: https://developers.reddit.com/apps/unwindit
- [ ] Judges' pass code (set in Moderator tools > Judges) written in the submission, with one line: "Open Settings in the game, enter the code, then tap the library icon to play every drawing"
- [ ] Demo post link: today's pinned post on r/UnwindGame (public)
- [ ] README.md in the repo root describes the game and how to play (done; update if anything changes)
- [ ] Video under 60 s (script: plan.md section 14), public on YouTube
- [ ] Do NOT run `devvit publish` / `npm run launch` (the hackathon asks us not to publish)
- [ ] Optional: developer feedback survey (Feedback award)

## 6. Commands

```bash
npm install
npm run deploy                         # types, lint, upload a new version
npm run test:unit                      # checks every drawing in the library
npx devvit install r/UnwindGame       # install or update the latest uploaded version
npx devvit logs r/UnwindGame          # live server logs
npm run dev                            # playtest: auto-reinstalls on save, streams logs
```

Code: server routes in `src/server/routes/api.ts`, scheduler in `src/server/routes/scheduler.ts`, storage and rules in `src/server/core/`. Contract types in `src/shared/api.ts`.

Questions about the server: ask Ahnaf. About the client: ask Shawki.

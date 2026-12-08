# Handoff for Ashfaq: test, seed and finalize UNWIND

Owner: Ashfaq (integration, QA, subreddit, video). Written by Ahnaf on 2026-12-06.
Deadline: Tue Dec 8 2026, 6:00 pm PT (Dec 9, 08:00 Bangladesh). Code freeze Tue 12:00 pm PT.

The server is done (branch `m1/server-live`, PR to `main`). Every endpoint in `HANDOFF-ahnaf.md` section 4 is real, backed by Redis, and the scheduler posts a new knot every day. Your job: break it on real devices and ship the submission.

> **Read this first.** The game lives on **r/Unwindit**. Reddit's rule 2 forbids spam and content manipulation, and one person running several accounts that join, comment and vote in a new community looks exactly like that. Follow section 0 without exception.

## 0. Reddit safety rules (no exceptions)

- **One person, one account.** Never create or switch to extra accounts to test, join, comment, vote, share or fill a leaderboard. Multi-player features are tested with teammates, each on their own account and their own device.
- **Never ask anyone to upvote**, and never vote on our own posts from several accounts.
- **Do not advertise the subreddit around Reddit** (no repeated links in other communities, no crossposting the daily post). One honest post in the hackathon's own channels is enough.
- **Do not mass-invite** people to the subreddit. Keep it public and under 200 members.
- **Never invent activity**: no fake players, fake usernames, or seeded scores on the live subreddit. (The local preview uses made-up data; it never touches Reddit.)
- The app itself only acts when a player asks: one daily post, a comment only when the player taps Post, reminders only to players who opted in (and not to anyone who already solved), no username mentions in anything the app writes.
- For many-player checks (leaderboard with dozens of rows, friends, wall votes, challenges), use `npm run test:unit` (the whole server against a simulated Reddit with many players) and the local preview (`npm run dev:ui`).

---

## 1. Links

| What | Where |
|---|---|
| Test subreddit | r/Unwindit (must stay public, under 200 members). Devvit also made r/unwindit_dev for `npm run dev` playtests |
| App listing | https://developers.reddit.com/apps/unwindit |
| Today's post | open r/Unwindit, it is pinned |
| Local client preview (mock, no server) | `npm run dev:ui` then http://127.0.0.1:5173/game.html |
| Server logs | `npx devvit logs r/Unwindit` |

## 2. How the live game works (what to expect)

- **Daily post**: 00:00 UTC (6:00 am Bangladesh) the scheduler creates "Knot No. N", pins it and unpins yesterday's. 00:05 UTC a safety-net job does it again if midnight failed. Mods can force it any time with the subreddit menu item **Post today's knot** (safe to press twice, it never makes two posts).
- **Knot order**: one picture a day from the 11 hand-made drawings (`SEED_KNOTS` in `src/shared/knots.ts`), in order. On Sundays the top-scoring approved community knot is featured instead, if one is waiting.
- **Look**: one fixed blue look (`src/client/theme/tokens.ts`); colours never change between knots.
- **Judges**: no special access. They play exactly what players see: today's knot, and past days from the calendar.
- **One ranked attempt per user per knot**. Leaving mid-round and pressing Start again resumes the same attempt (same hearts, guess and peeks; the board itself restarts). After solving, Start becomes an untimed replay.
- **Streak**: only daily knots solved on their own UTC day count (5 minutes of grace after midnight). Past and community knots never change it. Flair at 3, 7, 30.
- **Logged out**: untimed only, nothing saved.
- **Tutorial**: runs locally in the client. The server marks it done when the player first starts a real round.
- **Knot maker**: mods can always make knots. Mods add makers in Moderator tools > Makers. Approving a knot creates a community post and messages the maker; rejecting messages them the reason.
- **Share**: the share sheet shows a spoiler-free result card picture (drawn by the server: the starting tangle, score, when you called it, moves). **Post to the comments** posts it once per player per knot, as the player; if Reddit refuses the user action, the app posts it as `name shared: ...` (no u/ mention). If the subreddit does not allow pictures in comments, the comment is text with a link to the picture. **Save image** opens the picture on i.redd.it to save or send anywhere. **Share link** and **Challenge** open Reddit's share sheet.
- **Pictures in comments**: on for r/Unwindit (Mod Tools > General settings > Posts and comments > Media in comments: Images), so result cards show inline.
- **Reminder push**: 15:00 UTC to opted-in players who have not solved today's knot yet ("Knot No. N is ready"). Push copy may need Devvit admin approval; if pushes never arrive, that is why.
- **Knot maker polish** uses the built-in tidy and word bank (no outside model: that needs an admin-approved domain).

## 3. Test checklist (phone in the Reddit app AND desktop browser)

Roles: A is a moderator (one teammate's own account), B is a different teammate on their own account and device, C is a logged-out browser window. **Never play A and B from the same person or device** (see section 0). Tick each line and note device and result.

### Daily loop
- [ ] Pinned post shows the inline splash (tangle, Knot No., date, Play)
- [ ] Play opens the game; opening scene; start card shows today's knot, creator, "playing now"
- [ ] First visit: Purl tutorial (house knot) runs and does not come back on the next visit
- [ ] Clock: shows the full time until the first pin touch; pauses while Guess or Settings is open and while the app is in the background
- [ ] Closed parts of the picture fill with colour when all their pins are sewn ("2 of 5 parts filled")
- [ ] Share sheet: Challenge a friend and Share result open Reddit's share sheet (phone: native share, desktop: copied link); Post as a comment adds a comment under your name
- [ ] Your sky: no flicker on phone or desktop
- [ ] Ranked round: warmth on first grab (anywhere on the board), pin lifts above the finger on phones, pins lock when dropped close, gold hint after 3 misses, cascades, top counter shows pins sewn (e.g. 3/10), solve when all pins are home
- [ ] Guess: wrong costs a heart and lowers "Worth up to" by a quarter, a near miss is free once, correct shows "Called it at X%" with points; 3 wrong locks guessing but solving still works
- [ ] Details tab: Moves shows par as the fewest possible moves plus 2; a quick finish scores more In time than a last second one
- [ ] Let the song run out, then finish: in-time points are 0
- [ ] Result card: Score, Details (histogram), Crowd (heat replay, top wrong guess)
- [ ] Leave mid-round, reopen the post, Start: resumes with the same hearts
- [ ] Second device, same account: cannot get a second ranked score
- [ ] After solving: start card says "You scored N today", Play again untimed works

### Social
- [ ] Leaderboard: Everyone / Friends, Today / All time; avatars load (initials if not); your own row is pinned at the bottom when you are off the page; empty boards say so
- [ ] Add B as a friend from A's leaderboard; B appears under Friends
- [ ] Share sheet shows the result card picture (no answer, no solved drawing)
- [ ] Post to the comments: the comment has the card picture and `Unwind #N | called it at 31% | birdie | 812 pts`, only once per knot
- [ ] Save image opens the card on i.redd.it; it can be saved on a phone (long press)
- [ ] Challenge a friend: share sheet opens; the link opens the challenge card for B; after B starts, A and B are friends
- [ ] Wrong-guess wall: guesses from A and B (two teammates) appear with counts; one vote per player
- [ ] Join button subscribes and disappears
- [ ] Daily reminder toggle on and off sticks after reopening
- [ ] "Playing now" goes to 2 with A and B both on the post

### Calendar and community
- [ ] Calendar shows every published day; solved days filled, played ringed; opening a past day plays it; streak unchanged
- [ ] Streak sky shows a constellation per solved day
- [ ] Community browser lists approved knots (Top and New); opening one plays it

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

If something fails: note account, device, time (UTC) and what you pressed, and run `npx devvit logs r/Unwindit` to grab the server error. Send it to me.

## 4. Before judging (Mon and Tue)

- [ ] Each teammate plays the daily on their own account, as they normally would (no extra accounts, no coordinated voting)
- [ ] Teammates who want to can become makers and submit a real drawing or two for the Community tab
- [ ] Keep the subreddit public and under 200 members; set a banner, a description that says it is the home of the Unwind daily puzzle game (a Reddit Developer Platform hackathon entry), and rules (PG, be kind, no spam)
- [ ] Optional: install https://developers.reddit.com/apps/devvit-dev-bot so admins can join

## 5. Submission (Devpost)

- [ ] App listing link: https://developers.reddit.com/apps/unwindit
- [ ] Demo post link: today's pinned post on r/Unwindit (public)
- [ ] README.md in the repo root describes the game and how to play (done; update if anything changes)
- [ ] Video under 60 s (script: plan.md section 14), public on YouTube
- [ ] Do NOT run `devvit publish` / `npm run launch` (the hackathon asks us not to publish)
- [ ] Optional: developer feedback survey (Feedback award)

## 6. Commands

```bash
npm install
npm run deploy                         # types, lint, upload a new version
npm run test:unit                      # every drawing, and the whole server against a simulated Reddit
npx devvit install r/Unwindit         # install or update the latest uploaded version
npx devvit logs r/Unwindit            # live server logs
npm run dev                            # playtest: auto-reinstalls on save, streams logs
```

Code: server routes in `src/server/routes/api.ts`, scheduler in `src/server/routes/scheduler.ts`, storage and rules in `src/server/core/`. Contract types in `src/shared/api.ts`.

Questions about the server: ask Ahnaf. About the client: ask Shawki.

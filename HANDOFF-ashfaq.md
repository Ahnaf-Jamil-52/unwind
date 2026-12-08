# Handoff for Ashfaq: the video and the submission

Owner: Ashfaq (demo video, Devpost submission, final checks). Written by Ahnaf, last updated 2026-12-08.

**Deadline: Wed 9 Dec 2026, 02:00 UTC** (Tue 8 Dec 6:00 pm PT, Wed 9 Dec 08:00 Bangladesh). Aim to submit by **01:00 UTC** (07:00 Bangladesh) for an hour of buffer.

**Status: the game is complete and live.** Version 0.0.12 runs on r/Unwindit. Every feature below works on Reddit, on phones and on desktop. PR #14 (the full game) is merged into `main`. The last addition, a live score under the pin counter, is in its own PR (`m1/live-score` into `main`) for Shawki to merge; it is already live. 23 automated tests cover the server end to end, every drawing and the scoring. Nothing in the code needs to change for the submission. Your job is the video, the Devpost form and the final checks.

---

## 0. Reddit safety rules (read first, no exceptions)

Reddit removes communities for spam and content manipulation (Reddit rule 2). A new subreddit where one person runs several accounts that join, comment and vote looks exactly like that. So:

- **One person, one account.** Never create or switch to extra accounts to test, join, comment, vote, share or fill a leaderboard.
- **Never ask anyone to upvote**, and never vote on our own posts from more than one account.
- **Do not advertise the subreddit around Reddit**: no repeated links in other communities, no crossposting the daily post. Linking it in the hackathon's own channels is fine.
- **Do not mass-invite people.** Keep r/Unwindit public and under 200 members.
- **Never invent activity**: no fake players, made-up usernames or seeded scores on the live subreddit.
- **Never record the local preview for the video.** `npm run dev:ui` shows sample players and numbers that are not real. Record only r/Unwindit.

The app itself already plays fair:
- It makes one daily post.
- It comments only when a player taps Post.
- It sends reminders only to players who opted in, and not to anyone who has already solved the day's knot.
- Nothing it writes mentions a username, so nobody is pinged.

---

## 1. Links

| What | Where |
|---|---|
| Test subreddit (public, under 200 members) | https://www.reddit.com/r/Unwindit |
| Today's post | Open r/Unwindit: it is pinned at the top ("Community highlights" on the web, the pinned row in the app), titled "Knot No. N: untangle the threads, name the picture" |
| App listing | https://developers.reddit.com/apps/unwindit |
| Repository | https://github.com/ahammadshawki8/unwind (README is the game's full description) |
| Hackathon | https://redditgameofday2026.devpost.com/ |
| Server logs | `npx devvit logs r/Unwindit` (needs `npx devvit login` once) |

---

## 2. Unwind in 30 seconds (use this wording anywhere)

**Tagline:** Every knot hides a little wonder.

**One line:** A daily Reddit puzzle: drag the pins until each thread finds its home, name the hidden picture as early as you dare, and watch the finished embroidery come alive.

**Pitch:** Every day r/Unwindit gets one knot: a tangle of blue thread on a linen hoop. Every pin has one true home. Pick one up and a warm halo and a note that slides into tune tell you how close you are. As you sew pins home, closed parts of the picture fill with satin, so the drawing paints itself. Guess it early for more points. Finish before the song ends. The finished embroidery peels off the hoop and comes alive. Then share a spoiler-free result card in the comments, compare scores on the leaderboard, and come back tomorrow for a new knot.

---

## 3. How to play (for captions and the Devpost story)

1. Open today's pinned post and tap **Play**.
2. Every pin has one home. Pick a pin up: the halo pulses warmer and the note slides into tune as you get close. On phones the pin lifts above your finger.
3. Drop a pin near its home and it is sewn in place. An end pin (one thread) glides home by itself once its neighbour is sewn. Miss three times and a gold hint shows where one pin belongs.
4. When every pin around a closed part (a cat's ear, a sail) is sewn, that part fills with satin. The picture paints itself as you go.
5. Know it? Tap **Guess**. The earlier you call it, the more points. Three guesses; a near miss is free once.
6. Finish before the song ends. The clock starts at your first touch and pauses while a menu is open.
7. The finished embroidery comes alive. Your result card shows your score, how the crowd guessed, a replay of where everyone dragged, and the funniest wrong guesses.

**Scoring (up to 1000):**

| Part | Rule | Max |
|---|---|---|
| Guess | 600 at the very start, falling as the picture appears; each wrong guess takes a quarter off | 600 |
| In time | 150 for beating the clock, plus up to 100 for the time left | 250 |
| Moves | Par is the fewest possible moves plus 2. A perfect round is an eagle worth 100 | 100 |
| On the beat | Last pin dropped on a beat of the music | 50 |

**Live score (ranked rounds):** a small "N PTS" line under the pin counter at the top shows your points so far.
- It starts at 0 and climbs with every pin you sew.
- A correct guess adds its points at once (the same number as the "Called it at 36%! +262" toast). A wrong guess does not change it.
- A wasted drag (a drop that does not sew) dips it a little, because every extra move costs.
- If the clock runs out, the in time part drops away; the rest stays.
- On the last pin it equals your final score before the on the beat bonus. During the reveal it settles on the final score (50 higher if you hit the beat), the same total the result card counts up to.
- Untimed rounds and the tutorial show no score.

**Rules players ask about:**
- **One ranked round per knot**: the first one you Start. Play again untimed any time.
- **Seeing the answer untimed closes the ranked round.** If you see the answer in an untimed round (by naming it or finishing), that knot stays untimed for you.
- **Leaving mid-round is safe.** Come back and the round picks up where it was: same hearts, same guess, same clock.
- **Logged out**, you can play untimed; nothing is saved.

---

## 4. What is in the game (and where to find it)

| Feature | Where |
|---|---|
| Feed card | The pinned post in the feed: the day's tangle (never the answer), Knot No., date, Play |
| Tutorial with Purl the mascot | First visit, or Settings > Replay how to play |
| Start card | Knot No., date, maker, live "N playing now", Daily reminder switch |
| The round | Warmth halo, notes, sewing, shapes filling with satin, pins-sewn counter with the live score under it, clock, three guesses |
| The reveal | Last pin: the picture completes, the embroidery peels off and comes alive (whale swims, bird flies) |
| Result card | Tabs: Score (count-up, rank line), Details (score breakdown, when the crowd called it), Crowd (heat replay, top wrong guess) |
| Share | Result card > Share: a spoiler-free picture card. **Post to the comments** (the picture goes in a comment, once per player per knot), **Challenge**, **Save image**, **Share link** |
| Leaderboard | Top bar chart icon: Everyone and Friends, Today and All time, Reddit avatars, your row pinned |
| Wrong-guess wall | Result card > Crowd > See the wall: the crowd's wrong guesses, one vote per player |
| Calendar | Top bar calendar icon: Past knots (play any day), Your sky (a constellation per solved knot), Community knots |
| Streak and flair | Solve daily knots on their day; flair at 3, 7 and 30 days |
| Join and reminder | "Join r/Unwindit for tomorrow's knot" on the result card; Daily reminder switch on the start card |
| Knot maker | Settings > Make a knot (moderators and approved makers): draw, the game tidies it and suggests answer words, test-solve, submit |
| Moderator tools | Settings > Moderator tools: review queue (play-test, edit words, approve or reject) and approved makers. Approving makes a community post and messages the maker |
| Daily post | 00:00 UTC (06:00 Bangladesh), pinned, yesterday unpinned. Subreddit menu > "Post today's knot" makes sure it exists (never doubles) |

---

## 5. The demo video (under 60 seconds, public on YouTube)

### Before you record
- **Record only on r/Unwindit**, on your own account. Never the local preview.
- **Plan around one ranked round per knot.** Your hero take is today's knot, played ranked, in one go. For retakes, play past knots from the calendar (each can be played ranked once). Do not warm up on the hero knot untimed: seeing the answer closes its ranked round.
- **Phone:** turn on Do Not Disturb, full brightness, sound on. iPhone: Control Center > Screen Recording (long press, microphone off). Android: the built-in screen recorder with device audio.
- **Desktop:** a clean browser window, 1920x1080, zoom 100%, bookmarks bar hidden. Record with OBS or QuickTime with system audio.
- **Usernames on screen:** the leaderboard and comments show teammates' usernames. Ask them first, or crop to your own row.

### Shot list (about 58 seconds)

| Time | Shot | Caption |
|---|---|---|
| 0 to 5 s | Cold open on the reveal: the last pin sews in, the picture fills with satin, the embroidery peels off and comes alive | UNWIND |
| 5 to 12 s | Reddit app: scroll to r/Unwindit, the pinned post's tangle card, tap Play, the start card | A new knot every day on r/Unwindit |
| 12 to 24 s | Drag pins: the warm halo, a pin sewing in, a part filling with satin, the counter and the live score under it climbing | Every pin has one home. Follow the warmth. |
| 24 to 31 s | Open Guess, type the answer: "Called it at 36%! +262", and the live score jumps by the same amount | Name the picture early for more points |
| 31 to 40 s | Finish, the reveal, the result card counts up; swipe to Details (In time, Moves: eagle) | Beat the song. Beat par. |
| 40 to 49 s | Share: the picture card, Post to the comments, then the comment with the picture in the thread; open the leaderboard | Share a spoiler-free card. Climb the board. |
| 49 to 55 s | Calendar: Your sky constellations; Community knots; a quick look at Make a knot | Streaks, a sky of solved knots, knots drawn by the community |
| 55 to 58 s | End card: logo, "A new knot every day", r/Unwindit | r/Unwindit |

**Editing:**
- Use the game's own music and sounds, and add burned-in captions.
- Keep it under 60 seconds.
- Export at 1080p. Vertical phone footage can sit centred on a soft blue background in a 16:9 frame.

**Upload:** YouTube, visibility **Public**. Title: "Unwind: a daily knot puzzle on Reddit". In the description: one line from section 2, plus the r/Unwindit link.

---

## 6. Devpost submission

### Form fields

| Field | Value |
|---|---|
| Project name | Unwind |
| Tagline | Every knot hides a little wonder. |
| App listing | https://developers.reddit.com/apps/unwindit |
| Demo post | The link to today's pinned post on r/Unwindit (open the post and copy its URL) |
| Test subreddit | https://www.reddit.com/r/Unwindit |
| Video | Your public YouTube link |
| Repository | https://github.com/ahammadshawki8/unwind |
| Built with | Devvit Web, React, TypeScript, Hono, Redis, Vite, Canvas 2D, Web Audio |
| Category | Best Daily Game |

### Story draft (edit freely; keep it free of em dashes and emojis)

**Inspiration.** We wanted a daily ritual that feels handmade and calm, the opposite of a glowing arcade screen: thread, linen and a hoop. Untangling is satisfying on its own. Hiding a picture inside the tangle turns it into a guessing game you can talk about in the comments.

**What it does.** Every day r/Unwindit gets one knot. You drag pins home, guided by warmth and music, and the picture paints itself as closed parts fill with satin. Name it early for more points, finish before the song ends, and watch the embroidery come alive. Then:
- share a spoiler-free result card in the comments;
- climb the leaderboard with your friends;
- keep a streak that lights a constellation for every solved knot;
- play any past day from the calendar.

Approved makers draw their own knots, which become community posts after moderator review.

**How we built it.** Devvit Web with a React client and a Hono server.
- **Server:** Redis keeps knots, rounds, leaderboards, streaks and the wrong-guess wall. Answers and pin homes never reach the client before a solve. The server measures progress, checks the clock and keeps one ranked score per player per knot.
- **Board and sound:** Canvas 2D draws the board, and the music is synthesized live with Web Audio.
- **Daily jobs:** the scheduler posts and pins the knot at midnight UTC and sends opt-in reminders.
- **Share card:** the server draws it as a PNG from the stored round, so it never shows the answer.

**Challenges.** Making the picture appear at a fair pace: too early and the guess is free, too late and it is just a tangle. We settled on satin fills for closed parts, local tangles that keep each pin near its home, and a scoring curve that rewards nerve. Fairness took care too: a clock that pauses in menus, rounds that survive a reload, and par worked out from each drawing.

**Accomplishments.** It works with one player or a thousand. Every screen fits a small phone without scrolling, and the whole server runs end to end in our tests against a simulated Reddit.

**What we learned.** Small touches carry a daily game: a note sliding into tune, a part filling with satin, a result card you want to share.

**What is next.** More hand-made drawings, weekly community picks, and themed weeks.

### Gallery images (capture on r/Unwindit, at least 5)
1. The feed card in the Reddit app
2. Mid-round: pins sewing, a part filled with satin, the live score under the counter
3. The reveal moment
4. The result card (Score tab)
5. The share card picture (Save image gives you the PNG)
6. The leaderboard
7. Your sky in the calendar

### Also
- Each teammate can fill in the Devvit feedback survey (a separate individual award).
- **Do not run `devvit publish` or `npm run launch`.** The hackathon asks for an installed app on a test subreddit, not a published one.

---

## 7. Final checks before you submit

- [ ] r/Unwindit is public and under 200 members, with a description that says it is the home of the Unwind daily puzzle (a Reddit Developer Platform hackathon entry), a banner, and short rules (be kind, no spam)
- [ ] Today's knot is pinned (if not: subreddit menu > Post today's knot)
- [ ] The post opens and plays on a phone and on desktop, with the live score under the pin counter in a ranked round
- [ ] Share > Post to the comments shows the picture in the comment
- [ ] The leaderboard shows real players only
- [ ] The app listing page opens and shows the README
- [ ] `npx devvit logs r/Unwindit --since=1h` shows no errors
- [ ] The video is public and under 60 seconds
- [ ] Every Devpost field is filled; submitted with time to spare

The next daily post goes up at 00:00 UTC on 9 Dec, before the deadline. Use its link in the submission if you submit after it appears (the old post keeps working either way).

---

## 8. Quick test pass (15 minutes, your own account)

- [ ] Feed card shows the tangle; Play opens the game
- [ ] Start, sew a few pins, guess (try one wrong guess first: "Worth up to" drops by a quarter)
- [ ] Live score under the counter: starts at 0, rises with each sewn pin, stays put on the wrong guess, jumps by the toast's "+N" on the right guess
- [ ] During the reveal the score under the counter settles on the final score; the result card counts up to the same total, and Details shows Guess equal to the toast's "+N"
- [ ] Finish: reveal, result card, Details shows the breakdown, Crowd shows the replay or "You are among the first"
- [ ] Share: the card picture, Post to the comments (posts once), Save image opens the picture
- [ ] Leaderboard: your row is there; Friends and All time work
- [ ] Calendar: past knots open; Your sky shows your star
- [ ] Reopen the post: the start card says "You scored N today"; Play again untimed works
- [ ] Settings: sound, music, reduce motion, Replay how to play
- [ ] Logged-out browser window: the game loads and plays untimed

---

## 9. If something goes wrong

| Problem | What to do |
|---|---|
| No post today | Subreddit menu (the three dots on r/Unwindit) > Post today's knot. It never makes a second post |
| The game shows "Could not load" | Reload the post. Check `npx devvit logs r/Unwindit` |
| "Saving your round" after the last pin | The game keeps retrying on its own. If it says it could not save, close and reopen the post: the round resumes |
| The share comment has a link instead of a picture | Mod Tools > General settings > Posts and comments > Media in comments: Images must be on |
| Reminders do not arrive | Push copy can need Reddit admin approval; nothing to fix in the game |
| Anything else | Note the time (UTC), device, account and what you pressed, grab the logs, and send them to Ahnaf |

---

## 10. Commands

```bash
npm install
npm run test:unit                 # every drawing, and the whole server against a simulated Reddit
npm run deploy                    # types, lint, upload a new version (only if a fix is needed)
npx devvit install r/Unwindit    # install the latest uploaded version
npx devvit logs r/Unwindit       # live server logs
npm run dev:ui                    # local preview with sample data (never record it)
```

Questions about the server: Ahnaf. About the client and art: Shawki.

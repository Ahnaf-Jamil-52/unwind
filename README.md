# UNWIND

Every knot hides a little wonder.

A daily puzzle on Reddit: drag the pins until each thread finds its home, guess the hidden picture as early as you dare, and watch the knot stitch itself into a drawing made by a fellow redditor while its threads play the day's melody.

Built with Devvit Web for Reddit's Game of the Day Hackathon 2026.

## How to play

1. Open today's knot post and tap **Play**.
2. Every pin has one true home. Pick one up: the halo pulses faster and warmer, anywhere on the board, and the note slides into tune as you get close. On phones the pin lifts above your finger so you can see it.
3. Drop a pin near its home and it is sewn in place. A pin whose neighbours are all sewn glides home by itself. Miss three times and a gold hint shows where one pin belongs. The counter at the top shows pins sewn.
4. When every pin around a closed part of the picture is sewn (a cat's ear, a sail), that part fills with satin. The picture paints itself as you go, so you can read it long before the end.
5. Know what the picture is? Tap **Guess**. The earlier you call it, the more points (up to 600). You have three hearts; a near miss is free once.
6. Finish before the clock runs out for the in-time bonus, beat par for move points, and release the last pin on the beat for a perfect cadence. The clock is 45 seconds plus 5 per pin (75 to 140 s). It starts at your first touch, not at Start, and pauses while the guess box or settings are open or the app is in the background.
7. The finished embroidery comes alive. Your result card shows your score, how the crowd guessed, a heat replay of where everyone dragged, and the funniest wrong guesses.

One ranked attempt per day. Play again untimed as often as you like. Logged-out visitors can play untimed; nothing is saved.

### Scoring (max 1000)

| Part | Rule | Max |
|---|---|---|
| Guess | `600 x (1 - p)^1.2`, where p is your progress when you call it | 600 |
| In time | Solved before the clock runs out (time on the clock, pauses excluded) | 250 |
| Moves | 50 at par, +15 per move under, -10 per move over | 100 |
| On the beat | Last pin released within 120 ms of a beat | 50 |

Progress p is the larger of the share of pins sewn home and half the share of pin homes you have peeked, so reading every home early never pays.

### Tangles

Each pin starts 0.17 to 0.33 board widths from its home, in a random direction, nudged until the crossings land in the day's band. The tangle keeps the drawing's rough mass (a tall rocket makes a tall tangle) but never its outline, and no pin has to cross the whole hoop.

### Look

One calm blue look on every day: a soft blue backdrop, a cream linen disc, blue threads and pins, and the blue logo. Nothing changes colour from knot to knot.

## Community features

- **Daily post**: a new knot at 00:00 UTC, pinned, with a spoiler-free tangle preview.
- **Streaks and flair**: solve daily knots in a row; flair at 3, 7 and 30 days. Every solved knot becomes a constellation in your streak sky.
- **Leaderboards**: everyone or friends; today or all time, with Reddit avatars. Ties go to the earlier call, then fewer moves. Your own row stays pinned when you are off the page.
- **Share and challenge**: a spoiler-free result card picture (the starting tangle, your score, when you called it, your moves, stitched in a cross-stitch alphabet). Post it to the comments, save it from Reddit's image host, share the post link, or send a friend a challenge link. The card is drawn on the server from your stored round (`src/shared/resultCard.ts`), never uploaded by the client.
- **Wrong-guess wall**: the crowd's best wrong guesses, one upvote per player.
- **Calendar**: replay any past knot (streak stays safe).
- **Knot maker**: approved makers draw their own knot, the game tidies it and fills the answer words, and moderators review it. Approved knots become community posts, and the best ones are featured on Sundays.
- **Daily reminder**: opt in for one push a day.
- **Live presence**: see how many people are unwinding right now.

## Playing fair on Reddit

The app only acts when a player asks, and never invents activity:

- One daily post (scheduler at 00:00 UTC; a safety net and the mod menu never make a second one).
- A comment only when a player taps **Post to the comments**: once per player per knot, as the player. If Reddit refuses the user action, the app posts it naming the player without a u/ mention, so nobody is pinged.
- Reminders only to players who opted in, and not to anyone who already solved today's knot.
- The 11 drawings are credited to Unwind, not to made-up usernames. Community knots credit their real maker.
- Test with one account per person. Multi-player flows are covered by `npm run test:unit` against a simulated Reddit.

## Moderators and judges

- Menu item **Post today's knot** (subreddit menu) makes sure today's post exists. The scheduler normally does this at 00:00 UTC.
- In the game: **Moderator tools** open the review queue (play-test, edit words, approve or reject), the list of approved knot makers, and the **Judges** tab.
- **Knot library**: the 11 hand-made drawings (whale, bird, cat, sailboat, rocket, fish, tree, umbrella, mushroom, key, crown) on five shelves. Players get one ranked knot a day, in that order. Moderators, and judges who enter the pass code, can play any drawing at any time as an unranked practice round (no leaderboard, no streak). Played drawings are ticked on that device.
- **Judges' pass**: a moderator sets a code in Moderator tools > Judges. A judge opens Settings, types the code under "Judging the hackathon?", and the library opens for their account. Wrong codes are limited to 8 an hour. The library answers are only ever sent to moderators and pass holders.

## Development

Requirements: Node 24.

```bash
npm install
npm run dev:ui      # client only, against the local mock: http://127.0.0.1:5173/game.html
npm run login       # devvit login
npm run dev         # devvit playtest on your test subreddit
npm run test:types  # TypeScript project build
npm run test:unit   # drawings, and the whole server end to end against an in-memory Devvit
npm run lint
npm run deploy      # types, lint, devvit upload
```

Preview URL switches (mock only): `?knot=1..11`, `?reset=1`, `?tutorial=1|0`, `?guest=1`, `?maker=0`, `?mod=0`, `?flair=1`, `?library=open`, `?library=0` (no library; the preview pass code is `JUDGE-2026`), `?lib=N` (play library drawing N).

### Layout

| Path | What |
|---|---|
| `src/client` | React client: board renderer, game engine, audio, screens |
| `src/server` | Hono server on Devvit: API routes, scheduler jobs, Redis storage |
| `src/shared` | Shared by both: API types, geometry, seed knots, the drawing library, scrambler, knot maker rules |
| `devvit.json` | Devvit config: entrypoints, permissions, scheduler, menu, triggers |

### Server data (Redis)

| Key | Content |
|---|---|
| `knot:{id}` | Full knot (answer and homes never leave the server before a solve) |
| `daily:{date}`, `days` | The knot of each UTC day, and the published days |
| `session:{token}` | One round: hearts, peeks, guess, last layout |
| `attempt:{knotId}:{user}` | The player's attempt and score for a knot |
| `lb:{knotId}`, `lb:all` | Leaderboards (today and all time) |
| `stats:{knotId}`, `heat:{knotId}` | Crowd guess histogram and drag heat grid |
| `wrong:{knotId}`, `wrongvotes:{knotId}` | Wrong-guess wall |
| `user:{name}`, `friends:{name}`, `members`, `makers` | Players, friends, joined members, approved makers |
| `pending`, `pending:{id}`, `community:top`, `community:new` | Knot maker queue and community knots |
| `judge:code`, `judges`, `judgetries:{name}` | Judges' pass code, pass holders, wrong tries this hour |

## Credits

Made by Shawki, Ashfaq and Ahnaf. Third-party assets are listed in `ASSETS.md`.

License: BSD-3-Clause.

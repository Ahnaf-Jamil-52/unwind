# UNWIND

Every knot hides a little wonder.

A daily puzzle on Reddit: drag the pins until each thread finds its home, guess the hidden picture as early as you dare, and watch the knot stitch itself into a drawing made by a fellow redditor while its threads play the day's melody.

Built with Devvit Web for Reddit's Game of the Day Hackathon 2026.

## How to play

1. Open today's knot post and tap **Play**.
2. Every pin has one true home. Pick one up: the halo grows warmer and the note slides into tune as you get close.
3. Drop a pin near its home and it is sewn in place. A pin whose neighbours are all sewn glides home by itself.
4. Know what the picture is? Tap **Guess**. The earlier you call it, the more points (up to 600). You have three hearts; a near miss is free once.
5. Finish before the song ends for the in-time bonus, beat par for move points, and release the last pin on the beat for a perfect cadence.
6. The finished embroidery comes alive. Your result card shows your score, how the crowd guessed, a heat replay of where everyone dragged, and the funniest wrong guesses.

One ranked attempt per day. Play again untimed as often as you like. Logged-out visitors can play untimed; nothing is saved.

### Scoring (max 1000)

| Part | Rule | Max |
|---|---|---|
| Guess | `600 x (1 - p)^1.2`, where p is your progress when you call it | 600 |
| In time | Solved before the song ends | 250 |
| Moves | 50 at par, +15 per move under, -10 per move over | 100 |
| On the beat | Last pin released within 120 ms of a beat | 50 |

Progress p is the larger of the share of pins sewn home and half the share of pin homes you have peeked, so reading every home early never pays.

## Community features

- **Daily post**: a new knot at 00:00 UTC, pinned, with a spoiler-free tangle preview.
- **Streaks and flair**: solve daily knots in a row; flair at 3, 7 and 30 days. Every solved knot becomes a constellation in your streak sky.
- **Leaderboards**: everyone, this community, or friends; today or all time, with Reddit avatars.
- **Share and challenge**: post a spoiler-free result comment, or send a friend a challenge link.
- **Wrong-guess wall**: the crowd's best wrong guesses, one upvote per player.
- **Calendar**: replay any past knot (streak stays safe).
- **Knot maker**: approved makers draw their own knot, the game tidies it and fills the answer words, and moderators review it. Approved knots become community posts, and the best ones are featured on Sundays.
- **Daily reminder**: opt in for one push a day.
- **Live presence**: see how many people are unwinding right now.

## Moderators

- Menu item **Post today's knot** (subreddit menu) makes sure today's post exists. The scheduler normally does this at 00:00 UTC.
- In the game: **Moderator tools** open the review queue (play-test, edit words, approve or reject) and the list of approved knot makers.

## Development

Requirements: Node 24.

```bash
npm install
npm run dev:ui      # client only, against the local mock: http://127.0.0.1:5173/game.html
npm run login       # devvit login
npm run dev         # devvit playtest on your test subreddit
npm run test:types  # TypeScript project build
npm run lint
npm run deploy      # types, lint, devvit upload
```

Preview URL switches (mock only): `?knot=1..11`, `?reset=1`, `?tutorial=1|0`, `?guest=1`, `?maker=0`, `?mod=0`, `?flair=1`.

### Layout

| Path | What |
|---|---|
| `src/client` | React client: board renderer, game engine, audio, screens |
| `src/server` | Hono server on Devvit: API routes, scheduler jobs, Redis storage |
| `src/shared` | Shared by both: API types, geometry, seed knots, scrambler, knot maker rules |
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

## Credits

Made by Shawki, Ashfaq and Ahnaf. Third-party assets are listed in `ASSETS.md`.

License: BSD-3-Clause.

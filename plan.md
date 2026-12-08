# UNWIND: Project Plan and Persistent Memory

This file is the single source of truth for the project. Any new session, teammate, or handover starts by reading this file from top to bottom. Keep it current.

---

## 0. Rules (read first, always follow)

1. Do not use long em dashes or en dashes anywhere (code, comments, UI copy, docs, commit messages, Devpost text). Use a plain hyphen, a comma, a colon, or rewrite the sentence.
2. Do not use emojis anywhere (code, UI, docs, commits, Devpost text, share cards). This includes emoji-looking icons: no glossy hearts, stars, sparkles or faces drawn as SVG. Use plain geometric marks (dots, lines, rings) or text.
3. All commits and pushes are made only from a team member's own personal GitHub account. No commit may list any automated agent as author, co-author, or contributor, and no `Co-Authored-By` trailers for tools. No bot accounts.
4. Do not mention AI tools or coding assistants anywhere in the repo, the app, the README, the Devpost story, or the video.
5. This file is the project memory. At the end of every working session, add an entry to the Progress Log (section 17) and tick the finished checkboxes. If you change a design decision, record it in the Decision Log (section 16).
6. Only use assets we own or that are CC0 or have a licence that permits it. Record every third-party asset in `ASSETS.md` with its source and licence. Prefer procedural audio and hand-made art.
7. No secrets, tokens, or `.env` files in the repo.
8. Never push directly to `main`. Work on `m1/<topic>`, `m2/<topic>`, `m3/<topic>` branches and merge through a pull request reviewed by one other member.
9. Nothing placeholder ships. No lorem ipsum, unstyled default buttons, debug text, or console noise in the submitted build.
10. All gameplay time is UTC. A "day" runs from 00:00 UTC to 23:59:59 UTC.
11. Follow the Devvit Rules and Reddit content policy. Everything is PG.
12. The test subreddit stays public and under 200 members.
13. Copy is US English, short, warm, and lowercase-friendly. No walls of text in the game.
14. When a task is blocked, write the blocker in the Progress Log with the owner's name instead of silently working around it.

---

## 1. How to use this file

- New session: read sections 0 to 3, then section 17 (Progress Log, newest at the bottom), then your member's task list in section 12.
- Before starting a task, put your initials and the date next to it, like `[ ] (AH 12-06) Build scrambler`.
- When done, tick it: `[x]`.
- Interfaces between members are defined in section 9 (Contracts). Do not change a contract without telling the other members and updating section 9.

---

## 2. Project snapshot

| Field | Value |
|---|---|
| Name | UNWIND |
| Tagline (LOCKED) | Every knot hides a little wonder. |
| Elevator pitch (LOCKED) | Can you see what's hiding in the tangle? UNWIND turns tangled strings into a picture puzzle. Move the dots, clear the crossings, and discover what's hidden underneath. |
| One-liner (for README and Devpost intro) | A daily puzzle on Reddit: drag the dots until no strings cross, guess the hidden picture as early as you dare, and watch the knot stitch itself into a drawing made by a fellow redditor while its strings play the day's melody. |
| Visual style (LOCKED) | Textile and yarn craft: yarn threads, pin heads, linen and denim fabric, embroidery reveal (section 5) |
| Hackathon | Reddit's Game of the Day Hackathon 2026, https://redditgameofday2026.devpost.com/ |
| Target prize | Best Daily Game, 1st place ($15,000). Nothing less. |
| Deadline | Tue 8 Dec 2026, 6:00 pm PT = Wed 9 Dec 2026, 02:00 UTC = Wed 9 Dec 2026, 08:00 Bangladesh time |
| Internal code freeze | Tue 8 Dec 2026, 12:00 pm PT (20:00 UTC). After this only bug fixes and submission work. |
| Platform | Reddit Devvit Web, Interactive Posts |
| Repo | https://github.com/ahammadshawki8/unwind (public, created 2026-12-05, empty until the template scaffold is pushed) |
| Devvit app name | TBD (try `unwind-knots`, fallback `unwindknots`) |
| Test subreddit | TBD (try r/UnwindKnots), public, under 200 members |
| Research report | `research_report.md` in this folder |

### Team

| Member | Role | Owns |
|---|---|---|
| M1 Shawki | Frontend, UI, art direction, animation, audio, then submission docs | `src/client/**` (except geometry engine), audio engine, visual identity, README, Devpost story, media |
| M2 Ashfaq | Integration and finalizing, QA and testing, playtest calibration, demo video | Test plans, device matrix, bug triage, performance, subreddit setup and seeding, video edit |
| M3 Ahnaf | Backend, identity ("login"), and game mechanics | `src/server/**`, `src/shared/**` (geometry, scoring, knot format), Redis, scheduler, realtime, anti-cheat |

Note on "login": Devvit apps have no separate login. The player is already signed in to Reddit, and the server reads `context.userId` and the username from the Devvit context. Logged-out viewers can see the splash and must be prompted to sign in to play ranked.

---

## 3. Hackathon requirements and how we meet them

Judging: four equally weighted criteria. Delightful UX breaks ties, so it matters most.

| Criterion | Official wording (short) | How UNWIND wins it |
|---|---|---|
| Delightful UX | Exciting layouts and themes, easy and fun to uncover | Tactile drag, strings that hum, the reveal, under 5 seconds to understand |
| Polish | As close to publishable as possible, Devvit Rules compliant | Launch-quality art and audio, light and dark mode, phone and desktop, no rough edges |
| Reddity | Community-minded, own identity, brings a community together | Knots drawn by redditors, live lanterns, crowd guess stats, wrong-guess wall, flair, comments |
| Daily Content | Recurring content, challenges, intrigue | One shared Daily Knot, hidden picture, streak sky, tomorrow teaser, endless community knots |

Required submission items:
- [ ] App listing link `developers.reddit.com/apps/<app-name>`
- [ ] Detailed `README.md` in the repo root (what it is, how to play, features)
- [ ] Public test subreddit (under 200 members) and a link to a post running the game
- [ ] Text description on Devpost
- [ ] Demo video under 1 minute, public on YouTube
- [ ] Public repo link (optional but we include it)
- [ ] Devvit feedback survey (separate individual $200 prize, each member can submit)

Things Reddit said lower scores: obvious AI look, on-the-nose Reddit theming (no Snoo, karma, or subreddit-as-topic), common ideas, games not running on Reddit. Things they said stand out: fast onboarding with contextual hints, clear visual identity, calibrated daily difficulty, a focused start screen (name, date, stats), one clear end card with a next step.

---

## 4. Game design

### 4.1 The core idea in one breath
Every day there is one knot: a tangle of glowing dots joined by strings. Drag dots so no two strings cross. The knot is secretly a line drawing made by a redditor. As parts come free, they drift back toward their true shape, so the picture slowly emerges. Guess what it is as early as you dare. When the last crossing clears, the drawing snaps into place, the ink floods in, and the strings play the day's melody.

### 4.2 Core loop (one session, 2 to 4 minutes)
1. Open the Daily Knot post in the feed. The inline splash shows the knot's tangled silhouette, the date, the knot number, "tied by u/name", and your streak.
2. Tap Play. The game opens in expanded mode. Audio starts on this tap.
3. Ranked attempt begins. The day's song starts (about 90 seconds).
4. Drag dots. Crossing strings glow warm red and buzz softly. Free strings cool to the day's colour and ring in tune.
5. Free dots drift toward home, and the picture emerges.
6. At any time, tap Guess and type what you think the picture is. Correct guess: big moment, points based on how early. Wrong guess: lose one of three hearts.
7. Clear the last crossing. The reveal plays (about 4 seconds).
8. Result card: score breakdown, "Called it at 31%", moves vs par, crowd comparison, streak sky update, share and comment buttons, tomorrow teaser.
9. After the ranked attempt: Calm replay (no timer, no score), browse community knots, or tie your own.

### 4.3 Modes
| Mode | Timer | Ranked | Notes |
|---|---|---|---|
| Daily (ranked) | Song timer, about 90 s | Yes, one attempt per user per day | The main event. Leaving mid-attempt continues the clock (server start token). |
| Calm | None | No | Any time after the ranked attempt, and for archive and community knots. Ambient loop instead of the song. |
| Community knot | Optional | Separate per-post leaderboard | Every user-made knot is its own post. |
| Tutorial | None | No | First launch only. A 6-dot knot that teaches drag, crossings, emergence, and guessing in 20 seconds with contextual hints, not text walls. |

### 4.4 Rules and definitions
- A knot is a graph: N dots (nodes) and M strings (straight segments between dots). N is 8 to 30 for daily knots (target 14 to 24). The home layout (the drawing) has zero crossings.
- Crossing: two strings that do not share a dot and whose segments intersect. Strings sharing a dot never count.
- Untangle progress p = 1 - (current crossings / starting crossings), clamped to 0..1, shown as a percentage. This is the number in "Called it at 31%".
- **For guess scoring (revised 2026-12-05):** use `max(crossing progress, share of pins settled home)`, computed on the server. Crossing progress alone can be gamed: untangle the region that shows the picture, re-tangle elsewhere to push crossings back up, then guess "early" for full points. The mock in `src/client/net/mock.ts` already does this.
- A move = one drag that ends with the dot at least 8 px (in board units) from where it started.
- A dot is free when none of its strings are crossed.
- Solved = zero crossings.

### 4.5 Emergence (the key mechanic that makes the picture appear)
- When a dot is free, it begins a gentle drift toward its home position (ease-out over about 1.2 s, speed scaled by distance).
- Each drift step is validated: if moving the dot one step closer would create a crossing, it stops and waits. So emergence never fights the player.
- The player can still grab any dot, including a drifting one. Grabbing cancels the drift for that dot until it is released and free again.
- Strings of settled dots (within 2% of home) thicken slightly and take on the knot's ink colour. This is the visible "picture forming" cue.
- Home positions are not sent to the client up front (anti-cheat, section 7.8). The server returns home coordinates for dots as they become free.

### 4.5b How the picture reveals itself (REVISED 2026-12-05, replaces the "free pins drift home" idea as the main reveal)
Problem found in playtest: an untangle puzzle has many valid solutions, so "no crossings" never forced the knot into the drawing and guessing was nearly impossible. Four layers now make the picture emerge through each move:
1. **Anchor pins.** 1 to 3 pins start sewn at their true place (cross-stitch mark, cannot be grabbed). They fix scale, position and orientation. Tapping one shows a hint toast. Knot data: `anchors: number[]`. Pick pins far apart at the drawing's extremes (for the whale: nose and tail tip).
2. **The fabric remembers (imprint).** A blurred silhouette of the drawing's filled regions appears at its true position and sharpens in 5 levels. The server sends only the earned level, with polygons simplified (Visvalingam) more at low levels, so the picture cannot be read early. Reveal metric = max(crossings cleared, pins placed home x 1.35). Level thresholds 3, 14, 28, 44, 60 percent. Type: `Imprint` in `src/shared/api.ts`.
3. **Pins click into place.** When a pin rests within 0.08 of its true place, the server returns its home and the client snaps it in (coral ring, chime, haptic). It always snaps: the drawing's layout has no crossings, so its true place is never wrong. Placing pins home is therefore also untangling, and progress snowballs (flow).
4. **Outline vs basting threads.** `edgeKinds` marks each thread. Outline threads are the picture and become ink stitches. Basting threads are structure (they add difficulty); they are thinner and lighter in play, faint tacking when settled, and pulled out at the reveal. The living patch only shows outline threads.
Progress shown in the HUD and used for guess scoring = max(crossings cleared, share of movable pins placed home).

Rules for knot authors (editor and seed knots): an iconic silhouette with at least one filled region; outline threads trace the picture; basting threads only inside regions; the editor auto-picks anchors (the two pins farthest apart) and lets the author mark threads as outline or basting.

### 4.5c Find each thread's home (REVISED 2026-12-06, replaces the silhouette imprint in 4.5b)
Why: the silhouette gave the picture away too early, and a knot could be untangled into any crossing-free layout that did not look like the drawing.
- Every pin has one true home. There is no silhouette; the picture appears only as pins are sewn in (an edge whose two pins are both home becomes the stitched outline).
- Warmth: the first time a pin is picked up, the client asks `POST /api/attempt/peek { startToken, id }` for its home. While dragging, a halo around the pin grows and brightens as it nears home and the harp note slides into tune; very close it pulses and chimes.
- Lock: a pin dropped within LOCK = 0.075 of home is pulled in and sewn; sewn pins never move again. The knot is solved when every pin is sewn, so the finished picture always matches the drawing.
- Rescue: after 3 drops of the same pin without sewing it, its target ring flashes for about 2 seconds (stops players getting stuck and quitting).
- Cascade: a pin whose neighbours are all sewn glides home by itself (keeps the ending flowing).
- The scrambler never starts a movable pin within 0.14 of its home (it would sew itself in before the player touches it).
- Scoring progress p = max(share of movable pins sewn, 0.5 x share of movable pins peeked). Peeking every home to read the picture early never earns an early-guess bonus.
- Server (Ahnaf): `move-batch` returns in `homes` the pins within LOCK of home plus cascades (repeat until stable); `imprint` is always null; record peeks per attempt; reject a solve unless every pin is within LOCK of home. Reference behaviour: `src/client/net/mock.ts`.
- Psychology: clear goal and instant feedback (warmth), real skill and risk (guess before the picture is complete), competence (satisfying lock), rescue for strugglers, and a smooth ending (cascade) because people remember the end of an experience most.

### 4.6 Scoring (ranked only, max 1000)
| Part | Formula | Max |
|---|---|---|
| Guess | Correct guess at progress p: `round(600 * (1 - p) ^ 1.2 * (1 - 0.25 * wrong guesses))`. Guess at p = 1 (after solving) gives 0 points but still records "named it". | 600 |
| Untangle | 150 if solved before the song ends plus up to 100 for the share of the clock left, else 0 (you can still finish to see the reveal) | 250 |
| Par | Moves vs par: +25 per move under par, -10 per move over par, clamped to 0..100 with 50 at exactly par | 100 |
| On-beat finish | Final move released within 120 ms of a beat of the song | 50 |

- Hearts: 3 per ranked attempt. Each wrong guess costs one. At 0 hearts, guessing locks, but you can still solve.
- Golf labels for moves vs par: Eagle (-2 or better), Birdie (-1), Par (0), Bogey (+1), Double Bogey (+2 or worse).
- Ties on the daily leaderboard are broken by lower guess progress, then fewer moves, then earlier finish time.
- The guess component dominates by design: nerve and recognition are the stream-friendly moment.
- Live score (2026-12-08): a small score under the pins-sewn counter in ranked rounds. A correct guess adds its points at once; in time and moves are earned pin by pin, valued as if the round ended now (time used, moves plus the fewest still needed). On the last pin it equals the final score before the on the beat bonus, and through the reveal it settles on the server's final score, which is the one that counts. Hidden in untimed, tutorial and test rounds.

### 4.7 Guessing
- A Guess button is always visible during ranked play. It opens a single text field with an on-screen keyboard. The board stays visible behind it, dimmed slightly. The timer keeps running.
- Matching (server side): lowercase, trim, strip leading articles (a, an, the), strip punctuation, singularise simple plurals, then exact match against the knot's answer and alias list, then Damerau-Levenshtein distance 1 for words of 5 or more letters.
- Each knot has 1 answer and 3 to 10 aliases (for example answer "whale", aliases "orca", "humpback", "blue whale"). Creators must provide at least 2 aliases.
- Near miss (distance 2, or a known "close" word in the alias list marked close): "so close" feedback, no heart lost, once per attempt.
- Wrong guesses are stored (normalised, profanity-filtered) for the wrong-guess wall.

### 4.8 Par
- Par is the fewest moves that can solve the drawing plus 2 (src/shared/scoring.ts). Every pin the player moves needs one drag, except end pins that glide home once their neighbour is sewn. So a perfect round is an eagle, one extra drag a birdie, two extra par. Worked out from the drawing at scoring time, so knots stored earlier use it too. (Revised 2026-12-08: par had been 75% of the pins, below a perfect round on 9 of the 11 drawings.)
- Ashfaq tunes par from playtests (section 13).

### 4.9 Difficulty calibration
- Inputs: N, M, starting crossings C0, solver moves, playtest median time.
- Target daily band: C0 between 18 and 60, median solve time 60 to 80 s, so the 90 s song is tight but fair.
- Weekly rhythm: Monday easiest, Saturday hardest, Sunday is a community pick.
- Scrambler (section 7.6) retries seeds until C0 lands in the band for that weekday.

### 4.10 Streak sky (retention)
- Every daily knot you solve becomes a small constellation (its home layout drawn as stars and faint lines) placed in your personal night sky.
- Streak counter with gentle loss rules: missing one day breaks the streak, but you get one "lantern" freeze per week, earned by solving 5 dailies that week.
- Seven consecutive days complete a "week constellation" frame. Milestones (7, 30, 100) unlock user flair if the subreddit enables it.

### 4.11 Crowd layer (collective joy)
- Live counter and lanterns: "1,204 redditors unwound together tonight". A small lantern rises on the board for each solve, live, via the realtime channel.
- After your result: "Reddit called it at 47% on average. You beat 82%." Histogram of guess progress in 10% bins.
- Untangle heatmap replay: a 6-second time-lapse of where the crowd dragged dots (aggregated, not individual).
- Wrong-guess wall: the most common or funniest wrong guesses of the day, shown only after you finish. You can upvote one per day. Mods can hide entries.

### 4.12 Tie a Knot (community editor)
- Tap to place dots, drag from dot to dot to tie a string. Strings cannot cross (invalid strings shake and fade). Undo and redo. Snap-to-grid toggle. Mirror toggle for symmetric drawings.
- Limits: 8 to 30 dots, connected graph, no crossings, minimum edge length.
- Fields: answer, 2 to 10 aliases, mood (dawn, rain, night, ember, tide), optional title.
- The creator must solve their own knot once (scrambled) before publishing. This guarantees it is solvable and gives a first par sample.
- Publish creates a new custom post authored by the user (`submitCustomPost` with `runAs: 'USER'`). Its splash shows the tangled silhouette and "tied by u/name".
- Each community knot has its own leaderboard. Highly upvoted community knots enter the Daily queue (section 7.5). Creators see "solved by 312 redditors" on their knot.

### 4.12b Polish step in the knot maker (added 2026-12-06)
Makers draw and say what it is; they never type other answers or near misses. After naming, the Polish step tidies the drawing (animated before and after) and fills both word lists.
- Server (Ahnaf): `POST /api/maker/refine`. Optional model call: Devvit allows only OpenAI (`api.openai.com`) and Gemini (`generativelanguage.googleapis.com`); add the domain under `permissions.http.domains` in devvit.json (admin review, 1 to 2 business days) and store the API key as a secret setting. Ask the model for JSON: the same number of dots in the same order (moved so the drawing better resembles the named object), 3 to 8 other answers, 3 to 6 near misses. Pass the dots through `acceptPolish` (same dots, inside the circle, no crossing, small moves only); on any failure or timeout use `tidyDrawing` and `suggestWords` from `src/shared/maker.ts`. Profanity-filter the words.
- The built-in path (centre and fill, mirror symmetry, straighten near-level threads, curated word bank) already works in the preview and is the fallback if the model domain is not approved in time.
- Disclosure: if a model is used, say so honestly in the Devpost "built with" section (team decision pending).

### 4.13 Daily content pipeline
Order of priority for each new day:
1. A pinned hand-made knot from the seed set, if one is scheduled for that date.
2. Sunday: the top-voted community knot of the week, if it meets quality checks.
3. The next knot in the seed queue.
4. Fallback generator: a procedurally built knot (Delaunay-based planar graph shaped into a recognizable silhouette from the shape library), so the game never runs dry.

Seed set target: 30 hand-made knots before submission (simple, instantly recognizable line drawings: whale, bicycle, house, cat, tree, key, sailboat, umbrella, teapot, lighthouse, guitar, fish, rocket, bird, crown, anchor, snail, mushroom, hot air balloon, moon and star, camera, lamp, castle, butterfly, cup, bridge, cactus, owl, kite, turtle).

### 4.14 Onboarding (first launch)
- No instruction screen. A 6-dot knot appears with one pulsing hint: a ghost hand dragging one dot. The first crossing clears with a chime.
- Second hint appears only when needed: "free dots find their way home".
- Third hint: the Guess button glows when progress passes 30% for the first time: "know what it is? guess early for more points".
- Tutorial finishes with a mini reveal (a small house) and a one-line card: "a new knot every day. see you tomorrow."
- Skippable, and never shown again after completion.

### 4.15 End state (result card)
One card only, containing:
- The revealed drawing with "tied by u/name".
- Score with a short animated count-up and the breakdown (Guess, Untangle, Par, On-beat).
- Headline badge: "Called it at 31%", golf label, and "Perfect cadence" if on-beat.
- Crowd line: "you beat 82% of today's unwinders".
- Streak sky preview with the new constellation sliding in.
- Buttons: Share result (posts a spoiler-free comment as the user), Wrong-guess wall, Calm replay, Tie a knot, Join subreddit (if not a member).
- Tomorrow teaser: blurred silhouette of tomorrow's knot and its creator, plus a countdown.

Share comment format (no emojis): `Unwind #42 | called it at 31% | birdie | perfect cadence | 812 pts`

### 4.16 Edge cases
- Logged out: splash and Calm demo only, with a prompt to sign in for ranked play.
- Leaves mid-attempt: the attempt continues on the server clock. Returning resumes the layout from the last saved snapshot (autosave every move).
- Two devices: the server start token makes the ranked attempt unique per user per day.
- Day rollover mid-attempt: the attempt belongs to the day it started. Grace period of 5 minutes past midnight.
- Empty subreddit (judges): every feature still works with one player. Crowd stats fall back to "you are among the first unwinders today" and show yesterday's stats. Seeded play by teammates fills real data before judging.
- Audio blocked or muted: every audio cue has a matching visual cue. A small sound toggle is always visible.

### 4.17 Accessibility
- Crossing state uses colour plus pattern (crossed strings become dashed and pulse), so it is readable for colour-blind players. A high-contrast palette toggle.
- `prefers-reduced-motion`: drift is instant, lanterns are static, reveal is a crossfade.
- Touch targets at least 44 px. Dots grow under the finger. Pinch-zoom and two-finger pan on phones.
- Desktop keyboard: Tab cycles dots, arrow keys nudge, Enter opens Guess.
- Text contrast meets WCAG AA in both themes.

---

## 5. Art direction (owner: Shawki)

### 5.1 Identity (LOCKED 2026-12-05: textile and yarn craft, modern chrome, no wooden hoop: the board is a frameless circular fabric disc)
- Style: handmade textile craft. Strings are soft yarn threads, dots are sewing pins with round heads (or buttons), the board is woven fabric, and the hidden picture is revealed as embroidery stitching itself in.
- Why: the theme (knots, unwinding) becomes the art; fabric and wool read as calm and cozy; it looks handmade, the opposite of the generic glowing look judges associate with AI-made games; it stays 2D, so it is fast on phones.
- Mood: a quiet, cozy ritual. Soft natural light on fabric by day, deep indigo denim by night. Calm, tactile, never loud.
- Not Reddit-themed. No Snoo, no orange-red brand look. Not neon, not pixel art, not 3D.
- Reference feelings (do not copy any art): the warmth of a sewing basket, a cross-stitch hoop, a knitted scarf.

### 5.2 Materials
- Board: woven fabric texture (cream linen in light theme, indigo denim in dark theme), seamless tile, subtle, with a soft vignette as if lit by a lamp. Optional embroidery hoop frame around the board on the splash and reveal.
- Thread (free string): a rope sprite with a fine twisted-fibre texture, soft drop shadow on the fabric (threads sit slightly above the cloth), slight slack.
- Thread (crossed string): the same thread looks tense and frayed, tinted warm red, with a dashed stitch pattern for colour-blind readability, and a faint tremble.
- Settled thread: as both ends reach home, the thread becomes a neat running stitch line (dashed, sewn into the fabric), which is the "picture forming" cue.
- Dot: a sewing pin head (glossy round bead with a highlight) seen from above. Grabbing lifts it (bigger shadow, slight scale up). Settled pins sink flush.
- Reveal fill: satin-stitch embroidery fills (directional stitch texture) in the mood's thread colours.
- UI surfaces: felt and paper labels, stitched borders on cards, buttons like fabric tags with a stitched outline. Keep them clean and legible, texture stays subtle.

### 5.3 Palette (LOCKED 2026-12-05: four brand colours, see `BRAND` and `SCENES` in `src/client/theme/tokens.ts`)

**Ink #1B2238, Teal #1F8A8A, Coral #F25A3C, Cream #FFF4E4.** Everything on screen uses one of these or a tint or shade of one. Light theme: teal backdrop, cream disc, coral actions. Dark theme: ink backdrop, ink disc, coral actions. The mood text below is superseded for colour.


The off-white look was too flat. Each mood now sets a full colourful scene: a gingham tablecloth gradient behind the hoop, a pastel-tinted fabric, a box of 6 vivid floss colours and 4 pin colours. **Free threads show their floss colour; crossed threads are dull grey and dashed, with a small fibre knot at each crossing point.** Colour literally returns to the knot as you unwind it. The table below is the original structural palette, still used for cards and text.

| Token | Dark theme (indigo denim) | Light theme (cream linen) | Use |
|---|---|---|---|
| bg-fabric | #1E2A44 | #EFE6D6 | Fabric base colour under the texture |
| bg-shade | #141C30 | #E2D6C1 | Vignette and shadow tint |
| thread-free | per mood | per mood | Free threads |
| thread-crossed | #E8735F | #C4472F | Crossed threads (plus dashed stitch) |
| pin-head | #F3E7D3 | #3A3F55 | Pin heads |
| stitch | #F3E7D3 | #2B2F42 | Settled running stitches and reveal outline |
| text-primary | #F3EDE3 | #2A2622 | Text |
| text-muted | #B9B2A6 | #6E655A | Secondary text (must pass AA on its surface) |
| accent | #F0B95B | #B4691A | Highlights, lanterns, primary button |
| felt-card | #26324F | #F8F2E7 | Cards and panels |

Moods (one per knot, sets thread colours, a lighting tint, and the musical key):
| Mood | Thread colours | Key and feel |
|---|---|---|
| dawn | honey gold, peach | C major, warm and bright |
| rain | pale blue, slate | F Lydian, soft and floating |
| night | lavender, silver | A minor, slow and gentle |
| ember | coral, rust | D Dorian, cosy |
| tide | sea green, teal | G Mixolydian, rolling |

### 5.4 Typography and brand (LOCKED 2026-12-05)
- Display: **Fredoka** (rounded, chunky, soft like yarn) for the wordmark, titles and numbers. Body: **Nunito**. Both OFL, self-hosted via Fontsource, recorded in `ASSETS.md`.
- Wordmark: lowercase `unwind` in Fredoka, the dot of the i is a glossy pin head.
- Brand mark: a single thread tied in one soft loop that runs out straight to a pin (`src/client/ui/Brand.tsx`). The idea in one glyph: a tangle becoming a line.
- Numbers use tabular figures.

### 5.5 Motion principles
- Everything eases. No linear tweens. Standard curves: `easeOutCubic` for UI, a spring (stiffness 170, damping 20) for pins, `easeInOutSine` for drift.
- Pin grab: lifts (scale 1.2, larger soft shadow). Release: drops with a small bounce and a faint fabric dimple.
- Threads: verlet ropes with slight slack and gentle sway. Crossed threads tremble and look taut. As a thread frees, it relaxes, then straightens over 300 ms.
- Ambient life: a few drifting lint or dust motes in the lamp light, a slow light breathing on the fabric (8 s cycle).
- Target 60 fps on mid-range Android phones. Hard budget: 6 ms per frame for game logic and render.

### 5.6 Reveal choreography (about 4 seconds, the wow moment)
1. 0.0 s: last crossing clears. Time slows (the music swells).
2. 0.2 s: all pins glide home with a staggered spring (center out).
3. 1.2 s: threads pull taut and turn into a running-stitch outline, stitch by stitch, as if sewn by an invisible needle.
4. 2.0 s: satin-stitch embroidery fills the shapes in the mood's thread colours, region by region.
5. 2.8 s: the answer word stitches itself in below, and "tied by u/name" appears like a sewn label.
6. 3.4 s: lanterns (small floating paper lanterns) rise. The result card slides up like a fabric tag.

### 5.7 Screens to design
Inline splash, expanded Daily board, Guess sheet, Reveal, Result card, Streak sky, Wrong-guess wall, Crowd stats panel, Community knots browser, Tie a Knot editor, Tutorial, Settings (sound, contrast, reduced motion), Logged-out state, Error and offline state.

---

## 6. Audio design (owner: Shawki)

### 6.1 Principles
- Sound is part of the mechanic: the knot is an instrument that gets more in tune as you untangle it.
- Fully procedural with the Web Audio API. No licensed music. Every knot sounds slightly different.
- Calm by default. Nothing harsh. Master limiter on the output.

### 6.2 Instruments
- Harp string: Karplus-Strong pluck. Pre-render a bank of plucks per mood at load time with `OfflineAudioContext` (avoids AudioWorklet issues in webviews), then play buffers.
- Pad: two detuned sine or triangle oscillators per chord tone, slow attack, through a low-pass filter.
- Reverb: `ConvolverNode` with a generated impulse response (exponentially decaying noise, 2.5 s).
- Bell (for chimes and lanterns): FM synthesis, short.

### 6.3 Mapping
- Each string has a pitch from the knot's scale, chosen by its length (longer string, lower note), quantised to the mood's scale.
- Dragging a dot plucks its strings, rate-limited to one pluck per string per 120 ms.
- Crossed strings are detuned by 25 to 40 cents and pass through a soft chorus, giving a gentle shimmer of tension, never ugly.
- When a string frees, it glides into tune over 200 ms, with a soft ring.
- Progress drives the mix: the pad gains more chord tones as p rises (1 tone at 0%, the full chord at 100%).

### 6.4 The song (ranked timer)
- Each knot has a 4-phrase melody of about 90 s at 64 to 80 BPM, generated from a seed and the mood's scale with simple rules (stepwise motion, phrase endings on chord tones, final cadence to the tonic).
- The melody is played softly by the bell, while the strings and pad respond to the player.
- Beat grid is exposed to the game for the on-beat finish bonus.
- Last 10 seconds: a subtle heartbeat pulse in the bass and a slowly rising filter. No ticking clock sounds.
- On solve: the full melody plays once more on the harp strings, in tempo with the reveal. On time out: a soft descending harp glissando and the knot slackens. It is gentle, not punishing.

### 6.5 Sound effects list
Dot grab, dot release, string free (per pitch), crossing created, guess open, guess correct (rising arpeggio), guess wrong (soft low pluck), near miss, heart lost, last 10 seconds pulse, reveal swell, lantern rise, score count tick, streak milestone, UI tap, editor dot placed, editor string tied, editor invalid string.

### 6.6 Technical rules
- Create and resume the `AudioContext` only on the Play tap (user gesture). Handle iOS unlock.
- Master gain, music gain, and effects gain. Settings toggle persists in local storage.
- Total audio CPU under 10% on mid-range phones. Cap polyphony at 24 voices.

---

## 7. Architecture (owner: Ahnaf for server and shared, Shawki for client)

### 7.1 Stack
| Layer | Choice | Why |
|---|---|---|
| Platform | Devvit Web (Interactive Posts, inline plus expanded mode) | Required |
| Language | TypeScript everywhere, strict mode | Shared types between client and server |
| Build | Vite (from the official Devvit Web template) | Fast, template default |
| Client UI shell | React (template default) with CSS modules | Screens, sheets, cards |
| Game renderer | Canvas 2D, hand-drawn at runtime (decided 2026-12-05) | Tiny bundle, no WebGL quirks in Reddit webviews, plenty fast for about 30 threads and 25 pins |
| Audio | Custom Web Audio engine (no Tone.js, keeps bundle small) | Control and size |
| Server | Devvit Web server (template default, Express or Hono) | Required |
| Storage | Devvit Redis (strings, hashes, sorted sets) | Leaderboards, state |
| Jobs | Devvit Scheduler (cron in `devvit.json`) | Daily post, finalize stats |
| Live | Devvit Realtime (`connectRealtime` on client, send from server) | Lanterns and counter |
| Reddit APIs | `submitCustomPost`, `submitComment` (`runAs: 'USER'` where the user acts), flair, post data | Native integration |

Bundle budget: inline splash path under 150 KB gzipped. PixiJS and the audio engine load lazily when entering expanded mode.

### 7.2 Folder structure
```
unwind/
  devvit.json
  package.json
  README.md
  ASSETS.md
  plan.md
  research_report.md
  src/
    client/
      main.tsx               app entry, routing between screens
      screens/               Splash, Board, Guess, Reveal, Result, Sky, Wall, Editor, Tutorial, Settings
      game/                  Pixi scene, dot and string views, drift animation, input
      audio/                 engine, harp bank, pad, song player, sfx
      theme/                 tokens, moods, fonts
      net/                   typed API client, realtime hook
      state/                 client store
    server/
      index.ts               routes
      routes/                daily, attempt, guess, solve, stats, knots, editor, share, wall
      jobs/                  daily-post, finalize-day, refresh-stats
      services/              knots, attempts, scoring, guesses, flair, realtime
      redis/                 key builders, typed helpers
    shared/
      geometry/              segment intersection, crossing counter, planarity check
      knot/                  knot format, validation, scrambler, greedy solver, par
      scoring/               score formulas, golf labels
      guess/                 normaliser, matcher
      types.ts               API contracts
  content/
    seeds/                   hand-made knots as JSON
    shapes/                  shape library for the fallback generator
  tools/
    knot-editor-cli/         validate, scramble, compute par for seed knots
  tests/
```

### 7.3 Data model: Knot JSON
```ts
type Knot = {
  id: string;                 // "k_2026-12-09" for daily, "c_<postId>" for community
  number?: number;            // daily number, e.g. 42
  answer: string;             // server only until solved or guessed
  aliases: string[];          // server only
  close?: string[];           // near-miss words, server only
  mood: 'dawn' | 'rain' | 'night' | 'ember' | 'tide';
  creator: { username: string; userId?: string };
  home: { id: number; x: number; y: number }[];   // normalised 0..1, server only, revealed per dot
  edges: [number, number][];
  scrambled: { id: number; x: number; y: number }[]; // starting layout sent to client
  startCrossings: number;
  par: number;
  seed: number;               // drives melody generation
  bpm: number;
  createdAt: string;
};
```

### 7.4 Redis keys
| Key | Type | Content |
|---|---|---|
| `knot:{knotId}` | string (JSON) | Full knot |
| `daily:{yyyy-mm-dd}` | string | knotId for that day |
| `daily:queue` | list | Upcoming seed knotIds |
| `attempt:{knotId}:{userId}` | hash | startToken, startedAt, layout snapshot, moves, hearts, guessP, solvedAt, score |
| `lb:{knotId}` | sorted set | userId by sort score (encodes score and tie-breakers) |
| `stats:{knotId}` | hash | solves, guessHist bins, avgGuessP, timeouts |
| `wrong:{knotId}` | sorted set | normalised wrong guess by count |
| `wrongvotes:{knotId}` | sorted set | wrong guess by votes |
| `voted:{knotId}:{userId}` | string | which wrong guess they voted for |
| `user:{userId}` | hash | streak, best streak, last day played, freezes, tutorialDone, settings |
| `sky:{userId}` | list | knotIds solved (for streak sky) |
| `heat:{knotId}` | hash | coarse grid cell to drag count |
| `community:week:{isoWeek}` | sorted set | community knotId by upvotes snapshot |

### 7.5 Scheduler jobs (`devvit.json`)
| Task | Cron (UTC) | Endpoint | Does |
|---|---|---|---|
| daily-post | `0 0 * * *` | `/internal/cron/daily-post` | Pick today's knot (section 4.13), create the Daily Knot post with splash, pin it, set `daily:{date}` |
| finalize-day | `5 0 * * *` | `/internal/cron/finalize-day` | Freeze yesterday's stats, update streaks for missed users lazily, refresh flair milestones |
| refresh-stats | `*/10 * * * *` | `/internal/cron/refresh-stats` | Recompute averages and histograms, snapshot community upvotes |

Also a moderator menu action "Post today's knot now" for manual recovery.

### 7.6 Scrambler and solver (shared, Ahnaf)
- Scramble: place dots on a circle in a random permutation (classic maximum-tangle start), then apply small jitter. Retry seeds until `startCrossings` is in the weekday band (section 4.9) and no dot sits exactly on a string.
- Greedy solver: moves the dot whose relocation home removes the most crossings, ties by lowest id. Returns move count, used for par.
- Planarity validator: checks the home layout for zero crossings, connectivity, N and M limits, minimum edge length, and minimum angle between strings at a dot.

### 7.7 Crossing counter (shared, Ahnaf)
- Proper segment intersection test with orientation predicates and an epsilon, skipping pairs that share a dot.
- Naive O(M^2) is fine for M up to about 60 (under 2,000 pairs). Incremental update: when one dot moves, only recheck its strings against all others (O(deg x M)).
- Same code runs on client (live feedback) and server (verification).

### 7.8 Anti-cheat and integrity
- Client never receives `answer`, `aliases`, or `home` up front.
- `POST /api/attempt/start` issues a start token and server timestamp. One ranked attempt per user per knot.
- `POST /api/attempt/move-batch` (every 2 s or on dot free): client sends the current layout. Server recomputes crossings and returns `home` coordinates only for dots that are free in that layout. This powers emergence while keeping the picture hidden.
- `POST /api/guess` includes the current layout. The server computes p itself from the layout, so the client cannot lie about progress.
- `POST /api/attempt/solve` includes the final layout and the move log. The server checks zero crossings, move count against the log, and elapsed time against server time. Implausible values (for example under 3 s) are rejected.
- Rate limits per user on guess and move-batch.

### 7.9 API endpoints (client to server)
| Method and path | Body | Returns |
|---|---|---|
| `GET /api/init` | none | user (username, streak, tutorialDone, settings), today's knot public data (scrambled, edges, mood, creator, number, par, bpm, seed), attempt state if any, tomorrow teaser |
| `POST /api/attempt/start` | `{ knotId, mode }` | `{ startToken, serverTime }` |
| `POST /api/attempt/move-batch` | `{ startToken, layout, movesSoFar }` | `{ crossings, p, homes: {id,x,y}[] }` (homes = sewn pins and cascades, see 4.5c) |
| `POST /api/attempt/peek` | `{ startToken, id }` | `{ id, x, y }` (records the peek for scoring, see 4.5c) |
| `POST /api/guess` | `{ startToken, text, layout }` | `{ result: 'correct' or 'wrong' or 'close', p, points?, heartsLeft, answer? }` |
| `POST /api/attempt/solve` | `{ startToken, layout, moveLog, releaseBeatOffsetMs }` | `{ score breakdown, rank, percentile, answer, home, streak, sky }` |
| `GET /api/stats/:knotId` | none | crowd stats, histogram, heat grid, solve count |
| `GET /api/wall/:knotId` | none | `WallResponse` (only after the user finished); `SolveResponse` also carries `topWrongGuess`, `guessHistogram`, and init `tomorrow.silhouette` |
| `POST /api/wall/vote` | `{ knotId, guess }` | `WallResponse` (one vote per user per day) |
| `POST /api/share` | `{ knotId }` | posts the spoiler-free comment as the user |
| `GET /api/leaderboard/:knotId` | none | top 50 plus the user's rank |
| `POST /api/challenge/accept` | `{ from }` | `FriendResponse`; makes the two players friends both ways |
| `POST /api/notifications` | `{ on }` | `{ on }`; calls `notifications.optInCurrentUser()` or `optOutCurrentUser()` |
| `POST /api/subscribe` | `{}` | `{ member }`; calls `reddit.subscribeToCurrentSubreddit()` |
| `POST /api/presence` | `{ knotId }` | `PresenceMessage`; heartbeat, counts players seen in the last 60 s, broadcasts on `presence_{knotId}` |
| `GET /api/archive` | none | `ArchiveResponse`: every published day up to today (date, knotId, number, creator, accent, status, score, and a constellation for solved days) plus the streak. Never the answer for unsolved days |
| `GET /api/init?date=YYYY-MM-DD` | none | `InitResponse` for that day's knot with `isToday: false`; future dates rejected |
| `POST /api/maker/submit` | `{ draft, selfSolveMoves }` | `{ id, status: 'pending', queuePosition }`; approved makers only; re-run `validateDraft` and `buildKnot` from `src/shared/maker.ts`; queue for mods |
| `POST /api/maker/refine` | `{ answer, home, edges }` | `{ home, aliases, close, source }`: polish the drawing and fill the answer words (see 4.12b) |
| `GET /api/mod/queue` | none | `ModQueueResponse` (mods only) |
| `POST /api/mod/decide` | `{ id, action, answer?, aliases?, close?, reason? }` | `ModDecisionResponse`; approve builds the knot, posts it as a community knot, notifies the maker (mods only) |
| `GET/POST /api/mod/makers` | `{ username, add }` | `MakersResponse` (mods only); sets who has `user.canMake` |
| `GET /api/sky` | none | the user's constellations |
| `POST /api/editor/validate` | `{ home, edges }` | errors or ok with startCrossings and par estimate |
| `POST /api/editor/publish` | `{ knot fields, selfSolveProof }` | creates the community post as the user, returns post URL |
| `GET /api/community` | `?sort=top or new` | `CommunityResponse` (knotId, creator, solvers, upvotes, status, postedAt, silhouette; never the answer) |
| `GET /api/init?knotId=...` | none | `InitResponse` for a community knot with `source: 'community'` |

### 7.10 Realtime
- Channel per knot: `knot_{knotId}` (no colon characters allowed in channel names).
- Server sends `{ type: 'solve', count }` on each solve, and `{ type: 'stats', avgGuessP }` every refresh.
- Client throttles lantern spawns to 3 per second.

### 7.10b Invites, reminders, community (approved 2026-12-05)
- Challenge a friend: the client calls `showShareSheet({ title, text, data })` with `ChallengeData` (under 1024 chars). The recipient's client reads it with `getShareData()`, validates it (untrusted), shows "u/x challenged you, beat N" and a head-to-head line on the result. On start the client calls `/api/challenge/accept`.
- Share preview image: when the scheduler creates the daily post, upload a spoiler-free tangle image with `media.upload` and pass `shareImageUrl` to `reddit.submitCustomPost`. Must be on i.redd.it and only works on a public subreddit.
- Logged-out visitors: `/api/init` returns `user.username: null`; they play untimed only, nothing is saved, and the start card asks them to sign in to save a score.
- Daily reminder: opt-in switch on the start card. Scheduler sends one push a day ("Knot No. N is ready") to `listOptedInUsers()`, plus at most one "u/x beat your score" for friends. Limit is 2 per user per day; every wording must be approved by Devvit admins first (submit early, it is a beta).
- Join: `user.isMember` in init; result card shows "Join r/... for tomorrow's knot" until joined.
- Streak flair: on solve, if the streak reaches 3, 7 or 30, call `reddit.setUserFlair` and return `newFlair` in `SolveResponse` (shown on the result card).
- Live presence: `playingNow` in init, then the heartbeat plus realtime channel above.
- Leaderboard avatars: fill `LeaderEntry.avatarUrl` from `reddit.getSnoovatarUrl(username)` (undefined becomes null; the client falls back to initials). Check that the webview allows loading the avatar image domain.

### 7.10c Calendar of past knots (approved 2026-12-05)
- Calendar icon in the top bar before starting and after finishing (hidden during play). Month grid: solved days filled with that knot's colour, started days ringed, unplayed days plain, today outlined. Tap a day for its number, date, creator and your status, then Play or Replay. The knot loads in place, with its own theme and music.
- Rules: past knots can be played timed or untimed and go on that knot's own leaderboard, but never change the streak, flair or daily reminders. Challenges from shared links apply to today's knot only.
- Server: knots by date in Redis (`knot:by-date:{YYYY-MM-DD}`), attempts keyed by knot id so status per day is a lookup.

### 7.11 Permissions in `devvit.json`
Redis, scheduler, realtime, notifications, media, Reddit API (submit posts and comments, flair), user actions (`SUBMIT_COMMENT`, `SUBSCRIBE_TO_SUBREDDIT`, submit post as user). Request only what is needed.

### 7.12 Settings (subreddit, for mods)
Enable flair milestones (default on), enable wrong-guess wall (default on), daily post time offset (default 00:00 UTC), allow community knots into the Daily queue (default on).

---

## 8. Content production (owner: Shawki for art, Ahnaf for tooling, Ashfaq for QA)
- [ ] Build 30 seed knots in the in-game editor or the CLI, each with answer, aliases, mood.
- [ ] Each seed passes the validator, gets par from the solver, and is playtested by at least 2 members.
- [ ] Order the first 14 days in the queue by the weekday difficulty curve.
- [ ] Shape library for the fallback generator (at least 20 silhouettes).

---

## 9. Contracts between members
- `src/shared/types.ts` is owned by Ahnaf. Shawki consumes it. Any change is announced in the team chat and noted in the Progress Log.
- `src/shared/geometry` exposes: `countCrossings(nodes, edges)`, `crossingPairs(nodes, edges)`, `isFree(nodeId, nodes, edges)`, `moveAndUpdate(state, nodeId, x, y)`.
- `src/shared/knot` exposes: `validateKnot`, `scramble(home, edges, seed, band)`, `greedySolve`, `computePar`.
- `src/shared/scoring` exposes: `scoreAttempt(input)`, `golfLabel(moves, par)`.
- Client audio engine exposes events the game calls: `onGrab`, `onRelease`, `onStringFree(stringId)`, `onCrossingCreated`, `onProgress(p)`, `onGuessResult(kind)`, `onSolve()`, `onTimeout()`, and `getBeatGrid()`.
- Mock server: Ahnaf provides a local mock of all endpoints (fixtures) on day 1 so Shawki is never blocked.

---

## 10. Quality bar (Definition of Done for any feature)
- Works on: Reddit iOS app, Reddit Android app, desktop Chrome, desktop Safari or Firefox. Inline and expanded mode.
- Looks right in light and dark mode.
- 60 fps on a mid-range Android phone during play. No layout shift. Fits the viewport with no scroll.
- Every action has visual and audio feedback. No dead taps.
- No console errors. Handles network failure with a friendly retry.
- Copy follows the rules (no em dashes, no emojis, short, warm).
- Reviewed by one other member.

---

## 11. Milestones
| Tier | Goal | Target (UTC) |
|---|---|---|
| T0 | Repo, template, app uploaded, playtest subreddit live, mock server | 5 Dec end of day |
| T1 | Core playable: drag, crossings, emergence, solve, basic reveal, harp plucks | 6 Dec midday |
| T2 | Daily loop end to end: server attempts, guessing, scoring, result card, scheduler post | 6 Dec end of day |
| T3 | Top-tier visuals and audio: full art direction, song, reveal choreography | 7 Dec midday |
| T4 | Community and crowd: editor, community posts, lanterns, stats, wall, streak sky, flair | 7 Dec end of day |
| T5 | Hardening: device matrix, performance, calibration, 30 seed knots, bug bash | 8 Dec 20:00 UTC (code freeze) |
| T6 | Submission: README, Devpost story, media, video, final checks, submit | 9 Dec 01:00 UTC (1 hour buffer before the deadline) |

---

## 12. Task lists by tier and member

### T0 Setup
**M1 Shawki**
- [x] Create the public GitHub repo from the Devvit Web template (React) (collaborators still to add)
- [x] Set up the folder structure in section 7.2, lint and format config, TypeScript strict
- [x] Choose and self-host fonts, create `ASSETS.md`
- [x] Create theme tokens and mood definitions (section 5.2)

**M2 Ashfaq**
- [ ] Create the test subreddit (public), install the app, configure flair and rules
- [ ] Set up the playtest group (all 3 members plus 3 to 5 friends) and a bug tracker (GitHub Issues with labels: bug, polish, blocker)
- [ ] Write the device test matrix document (section 13.2)

**M3 Ahnaf**
- [ ] Register the Devvit app name, first upload, confirm `devvit playtest` works
- [ ] Write `src/shared/types.ts` with all API contracts (section 7.9)
- [ ] Ship the mock server with fixtures for every endpoint
- [ ] Redis key helpers (section 7.4)

### T1 Core playable
**M1 Shawki**
- [x] Board scene (Canvas 2D): hoop, fabric, threads, pins rendered from a knot fixture, responsive to viewport
- [x] Input: drag with pointer events, touch and mouse, pin lifts under finger
- [x] Pinch-zoom and two-finger pan on phones (1x to 2.5x, one-finger pan while zoomed, double-tap reset, Ctrl+wheel on desktop, resets at the reveal)
- [x] Live crossing visuals using the shared crossing counter (crossed threads dull and dashed with knot markers, free threads vivid)
- [x] Emergence drift animation driven by `homes` from move-batch (with validation from shared geometry)
- [x] Reveal: pins glide home and pop away, satin-stitch fill, answer and sewn label, lanterns
- [x] Audio engine v1: AudioContext unlock, Karplus-Strong harp bank, pluck on drag, detune on crossed strings

**M2 Ashfaq**
- [ ] Integrate client with mock server, then with real server as endpoints land
- [ ] First playtest of core feel, write a feel report (drag weight, drift speed, readability)
- [ ] Set up a performance capture routine (Chrome DevTools on an Android device)

**M3 Ahnaf**
- [ ] Geometry: segment intersection, crossing counter, incremental update, `isFree`
- [ ] Unit tests for geometry (collinear, shared endpoints, touching, near-parallel)
- [ ] Knot validator, scrambler with weekday bands, greedy solver, par
- [ ] CLI tool: validate, scramble, compute par for seed knot JSON files

### T2 Daily loop end to end
**M1 Shawki**
- [x] Splash screen (inline): tangle, date, number, creator, streak, Play button that opens expanded mode
- [x] Guess sheet UI with keyboard, hearts, correct, wrong, and near-miss feedback
- [x] Song timer UI (a thread around the hoop) and the last 10 seconds pulse
- [x] Result card v1 with score breakdown and buttons
- [x] Tutorial flow (section 4.14): Purl introduces herself as the guide, a spotlight tour of the knot, crossings, progress, Guess and Settings, then the house knot with ghost touch and coach lines; closing card; skippable, shown once

**M2 Ashfaq**
- [ ] End-to-end test: start, move, guess, solve, result, on a phone and desktop
- [ ] Verify one-attempt-per-day, resume after leaving, day rollover grace
- [ ] Logged-out and error state checks

**M3 Ahnaf**
- [ ] Identity: read user from Devvit context on every request, handle logged-out
- [ ] Endpoints: init, attempt start, move-batch (with per-dot home reveal), guess, solve
- [ ] Guess normaliser and matcher with aliases, near miss, and profanity filter
- [ ] Scoring service (section 4.6) and leaderboard sort-score encoding with tie-breakers
- [ ] Scheduler: daily-post with splash and pinning, finalize-day, refresh-stats
- [ ] Moderator menu action "Post today's knot now"
- [ ] Streak logic with weekly freeze

### T3 Top-tier visuals and audio
**M1 Shawki**
- [x] Full art pass on every screen, five knots with their own palettes (light only: dark mode dropped)
- [x] Rope threads: each thread middle is a damped verlet mass, so threads lag, swing and settle behind a moving pin; free threads hang slack, crossed threads pull taut and tremble (off under reduced motion)
- [x] Ambient life: breathing lamp light on the fabric (8 s), drifting dust motes, pin squash on drop, glow when a pin is sewn
- [x] Reveal choreography (section 5.6): pins home, stitch-in outline, satin fill with needle glint, living 3D patch (replaces lanterns and watercolour)
- [x] Song generator (seeded melody per mood) and beat grid
- [x] Pad that fills with chord tones as progress rises, reverb, master limiter
- [x] Full sound effects list (section 6.5): added sheet swish, heart lost, score tick, streak milestone, Purl boop (lantern dropped; editor sounds wait for the knot maker)
- [x] Reduced-motion variant: Settings sheet (Music, Reduce motion, Replay how to play), saved on the device. High contrast dropped (Shawki, 2026-12-06)

**M2 Ashfaq**
- [ ] Polish review: list every rough edge (spacing, timing, sound balance) with screenshots
- [ ] Audio checks on iOS and Android Reddit apps (unlock, latency, mute switch)
- [ ] Frame-time profiling on a mid-range phone, report hotspots

**M3 Ahnaf**
- [ ] On-beat finish verification on the server (beat grid from seed and bpm)
- [ ] Generate and store the melody seed and bpm per knot
- [ ] Realtime channel: send solve and stats events

### T4 Community and crowd
**M1 Shawki**
- [x] Dropped: lanterns (replaced by the live player count)
- [x] Crowd panel: "See details" holds the points breakdown and a chart of when Reddit called it (your band highlighted, average marked)
- [x] Heatmap time-lapse replay: looping 6 s crowd heat disc in result details (aggregated; `SolveResponse.crowdHeat`)
- [x] Wrong-guess wall with one upvote per day, your own guesses tagged, teaser on the result card
- [x] Streak sky: "Your sky" tab in the calendar sheet with streak, this week, and a twinkling constellation per solved knot (weekly freeze and milestones are server work)
- [x] Knot maker for approved members (`user.canMake`): Purl-guided studio. Draw (tap to place dots, drag to tie threads, crossing and too-short threads refused with a shake, undo, clear), Details (answer, other answers, near misses, music mood, motion), Test (solve your own knot in the real game), Send (moderator queue). Structure threads, anchors and reveal regions are generated by `src/shared/maker.ts`
- [x] Moderator tools (`user.isMod`, from Settings): knot queue with drawing, maker and self-solve moves; play-test, edit answer and word lists, approve or reject with a reason; makers list with add and remove
- [x] Community knots browser: Community tab in the calendar sheet (Top and New), maker, solves and upvotes per knot, blurred silhouette only, Play or Replay loads it in place
- [x] Share sheet (spoiler-free card, post as comment, copy result and link)
- [x] Tomorrow teaser: blurred silhouette of tomorrow's knot, its creator and the countdown

**M1 Shawki, added during the build (done)**
- [x] Opening scene on every visit (brand mark, wordmark, tagline), tap unlocks audio
- [x] Lo-fi music bed in the knot's key and tempo, thins in play, ducks for the finale
- [x] Leaderboards: Everyone, Community, Friends; Today and All time; Reddit avatars; aligned scores
- [x] Line icon set (no emojis); buttons never wrap
- [x] Challenge a friend (share sheet deep link, head-to-head result), logged-out play, daily reminder switch, Join button, streak flair note, live player count
- [x] Calendar of past knots
- [x] Purl, the mascot: simple animated SVG yarn creature (oval head, yarn antenna with pom-pom, scarf in the knot's colour), seven moods; in the tutorial coach bubble and on the start, tutorial and result cards
- [x] Background music raised about 5 dB after playtest feedback
- [x] Responsive layout on phone, tablet and desktop with an automated overlap and wrap check (`tests/ui/layout-matrix.pw.js`)

**M2 Ashfaq**
- [ ] Seed the test subreddit: each playtester plays dailies and publishes at least 2 community knots
- [ ] Test the editor for invalid shapes, huge shapes, and duplicate submissions
- [ ] Test realtime under several simultaneous players

**M3 Ahnaf**
- [ ] Stats aggregation, histogram bins, heat grid accumulation
- [ ] Wrong-guess storage, voting, mod hide
- [ ] Editor validate and publish endpoints (community post as the user, own leaderboard)
- [ ] Weekly community pick into the Daily queue
- [ ] Share endpoint (spoiler-free comment as the user)
- [ ] Flair milestones (respecting subreddit settings)
- [ ] Fallback knot generator from the shape library

### T5 Hardening and calibration
**M1 Shawki**
- [ ] Fix all polish issues from Ashfaq's review
- [x] Bundle size check: inline post loads about 101 KB gzipped (splash 0.9 KB, shared chunk 91.7 KB, CSS 7.8 KB), under the 150 KB target; fonts load in parallel
- [x] Final copy pass: no dashes or emojis, tutorial and toasts match the 4.5c rules, tab icon matches the blue one-colour logo
- [x] Seed knots: 11 daily drawings (whale, bird, cat, sailboat, rocket, fish, tree, umbrella, mushroom, key, crown), all verified crossing-free
- [x] Dropped: more seed knots (11 plus the knot maker is enough, Shawki 2026-12-06)

**M2 Ashfaq**
- [ ] Full device matrix pass (section 13.2), log results
- [ ] Difficulty calibration: median solve time per seed knot, adjust par and bands
- [ ] Bug bash with the playtest group, triage, verify fixes
- [ ] Load test: 50 simulated solves in a minute
- [ ] Confirm the scheduler posts correctly across at least one real midnight UTC

**M3 Ahnaf**
- [ ] Anti-cheat checks and rate limits, reject implausible solves
- [ ] Error handling and retries on every endpoint
- [ ] Redis data cleanup policy (TTL on attempts older than 30 days)
- [ ] Final upload of the release build, install on the test subreddit

### T6 Submission
**M1 Shawki**
- [ ] `README.md` in the repo root: what UNWIND is, how to play, features, modes, scoring, community knots, tech overview, how to run locally
- [ ] Devpost story (follow `devpostStoryRule.md` in Desktop), every section of the form, sources section
- [ ] Posters for key ideas (how to play, the reveal, the crowd layer, architecture) in the brand style, plus GIFs and screenshots
- [ ] Gallery images for Devpost (at least 5)
- [ ] Each member submits the Devvit feedback survey

**M2 Ashfaq**
- [ ] Record gameplay footage (phone and desktop, both themes, with sound)
- [ ] Edit the demo video under 60 seconds (script in section 14), captions, upload to YouTube as public
- [ ] Final submission checklist (section 3) verified item by item
- [ ] Submit on Devpost with at least 1 hour of buffer

**M3 Ahnaf**
- [ ] Make sure the app listing page is complete (name, description, icon, screenshots)
- [ ] Make sure the test subreddit is public, has today's knot pinned, several community knots, and real activity
- [ ] Freeze the production data so judges see a healthy state

---

## 13. Testing plan (owner: Ashfaq)

### 13.1 Test types
- Unit: geometry, validator, scrambler, solver, scoring, guess matcher (Ahnaf writes, Ashfaq reviews coverage).
- Integration: API flows against a playtest install.
- Manual: the full session on real devices, every screen, both themes, sound on and off.
- Playtests: at least 3 rounds with people who have never seen the game. Record time to first move, time to understand guessing, solve time, and quotes.

### 13.2 Device matrix
| Device | App or browser | Inline | Expanded | Audio | Result |
|---|---|---|---|---|---|
| iPhone (recent iOS) | Reddit app | | | | |
| Mid-range Android | Reddit app | | | | |
| Android | Chrome mobile web | | | | |
| Windows | Chrome desktop | | | | |
| macOS | Safari desktop | | | | |
| Any | Firefox desktop | | | | |

### 13.3 Must-pass scenarios
- First launch tutorial completes in under 30 seconds.
- Ranked attempt: correct guess at about 30%, solve before song ends, result card correct.
- Three wrong guesses lock guessing, solve still possible.
- Time out, then finish, then reveal plays, untangle points are 0.
- Leave and return mid-attempt resumes.
- Second device cannot start a second ranked attempt.
- Logged out sees splash and Calm demo.
- Editor rejects crossing strings and fewer than 8 dots, publish creates a post.
- Midnight UTC creates the new Daily Knot post.

---

## 14. Demo video script (under 60 seconds, owner: Ashfaq, copy by Shawki)
| Time | Shot |
|---|---|
| 0 to 6 s | Cold open on the wow: the last crossing clears, strings sing, the knot snaps into a whale, ink floods in. Title card "UNWIND". |
| 6 to 16 s | The feed: tap the Daily Knot post, drag dots, crossing strings glow red, free strings ring and drift home. |
| 16 to 26 s | The picture emerges, the player guesses "whale" at 31%, big moment, "called it at 31%". |
| 26 to 34 s | Song timer and the on-beat finish, result card with birdie and crowd line "you beat 82%". |
| 34 to 44 s | Community: lanterns rising live, the wrong-guess wall, the streak sky. |
| 44 to 54 s | Tie a Knot: draw a bicycle, publish, it becomes a post that others solve. |
| 54 to 60 s | "a new knot every day" and the subreddit name. |

---

## 15. Risks and mitigations
| Risk | Mitigation | Owner |
|---|---|---|
| Emergence feels unfair (picture too obvious too early, or never visible) | Tune drift and settle thresholds with playtests, cap emergence until 25% progress | Ahnaf, Ashfaq |
| Audio latency or unlock issues in the Reddit iOS webview | Pre-rendered buffers, unlock on Play tap, every cue also visual | Shawki |
| Performance on low-end Android | Pixi with capped particles, quality tiers that auto-downgrade bloom | Shawki, Ashfaq |
| Fiddly on small screens | Max about 24 dots daily, enlarge-under-finger, pinch-zoom | Shawki |
| Cold start in the test subreddit | Seeded play and community knots, graceful single-player crowd copy | Ashfaq |
| Scheduler fails at midnight | Mod menu "Post today's knot now", alert check by Ashfaq | Ahnaf |
| Seen as "just an untangle game" | Lead every surface with the reveal and the guess race | Shawki |
| Last-minute submission problems | Code freeze 6 hours before the deadline, submit 1 hour early | Ashfaq |

---

## 16. Decision log
| Date (UTC) | Decision | Why |
|---|---|---|
| 2026-12-05 | NICHE (rarity-scored answers) dropped | Would read as a Krillion clone at first glance |
| 2026-12-05 | Untangle concept chosen, with hidden redditor drawings | No daily, Reddit, or hidden-picture version found in prior art |
| 2026-12-05 | Renamed to UNWIND, strings are harp strings, procedural audio | Melatonin-level calm and feel, no licensing risk |
| 2026-12-05 | v2: guess-the-picture-early is the scoring core, song timer ranked mode plus Calm mode | Virality recipe: tension, play-along, brag, risk and reward |
| 2026-12-05 | Home positions revealed per free dot by the server | Keeps the picture secret, prevents cheating |
| 2026-12-05 | Visual style locked: textile and yarn craft (yarn threads, pins, linen and denim, embroidery reveal) | Theme becomes the art, soothing, distinctive, handmade look, fast 2D on phones. Rejected: pixel art (jagged strings), 3D (depth confusion, heavy), neon (not soothing, reads as AI-made), flat minimal (cold) |
| 2026-12-05 | Tagline "Every knot hides a little wonder." and the elevator pitch locked | Chosen by Shawki |
| 2026-12-05 | Renderer is Canvas 2D instead of PixiJS | Smaller bundle (the whole game JS is about 90 KB gzipped with React), no WebGL issues, fast enough |
| 2026-12-05 | Colourful mood scenes; crossed threads dull grey, free threads vivid | Shawki found the off-white look flat. Colour returning as you unwind is a reward and stays colour-blind readable (dashes, knot markers) |
| 2026-12-05 | Fredoka plus Nunito, new wordmark and brand mark | Cooler, more game-like identity |
| 2026-12-05 | Intro: the start card sits under the hoop, the tangle stays visible as a teaser in calm floss colours | The tangle is the hook, never hide it |
| 2026-12-05 | Modern UI chrome: living gradient backdrop with film grain, frosted glass cards and HUD, glowing pill buttons; the hoop, yarn and pins stay crafted. Replaces gingham, felt cards and stitched outlines | Shawki found the textile chrome dated and boring |
| 2026-12-05 | Living patch: after the reveal the embroidery peels off as a 3D patch and swims, flies or floats around the screen, turns toward its direction, tap to flip. `motion` and `facing` added to `KnotReveal` | Works for any user-made drawing (no per-knot 3D model needed); a peak-end moment made for clips and streams |
| 2026-12-05 | Feedback motion: tension wave across the threads when play starts, colour bloom with glow when a thread is freed, Guess button pulse after 25 percent | Juice on the moments that matter |
| 2026-12-05 | Brand palette locked to 4 colours: Ink #1B2238, Teal #1F8A8A, Coral #F25A3C, Cream #FFF4E4 (plus tints and shades). Mood no longer changes colours, only the music key. Reveal floss maps onto the palette | Shawki: too many colours, pick 3 to 4 and stick to them |
| 2026-12-05 | Board is a frameless circular fabric disc (no wooden hoop), song timer is a coral ring around it | Shawki liked the circle, not the wood |
| 2026-12-05 | Picture reveal reworked: anchor pins, earned imprint, snap into place, outline vs basting threads (section 4.5b) | Playtest: shapes did not match the drawing and guessing was too hard |
| 2026-12-05 | Minimal UI: flat cream (or ink) surfaces, coral only on the primary action, no gradients, glows, glass, badges or pulsing. Result card = meta line, one big score, one summary line, one comparison line, breakdown behind a tap, Share and Play again | Shawki: the previous UI looked AI-made and crowded. Supersedes the glass decision above |
| 2026-12-05 | Dark mode dropped: one light look only, no theme toggle | Shawki: not wanted |
| 2026-12-05 | Five seed knots, each with its own scene (backdrop gradient): Whale (ocean), Bird (sky), Cat (terracotta), Sailboat (sunset), Rocket (night). UI stays brand colours; primary buttons on the backdrop are cream so they read on every scene; the timer ring is cream, coral only in the last 10 s | Personal identity per knot without breaking the 4-colour brand |
| 2026-12-05 | Responsive layout: start card, play controls and result live in an in-flow panel (below the board in portrait, beside it in landscape at 720 px wide or more). Only the guess dialog and toasts overlay. Compact rules below 700 px and 460 px tall. Checked by `tests/ui/layout-matrix.pw.js` on 6 sizes | No card may cover the board or another card |
| 2026-12-05 | Answer moves off the disc into the panel during the reveal; the creator credit is in the result card | Labels overlapped the drawings and spilled off the circular edge |
| 2026-12-05 | Per-knot identity: each knot has a `KnotPalette` (backdrop, accent for pins, buttons, timer and guess dots, two thread colours). Constant brand anchors: ink, cream, the logo. Backdrops kept light, matching the whale | Shawki: pins and UI should change per challenge like the background; dark backdrops looked heavy. Supersedes the strict 4-colour rule for knot-specific elements |
| 2026-12-05 | New brand mark: a coil of thread unwinding into a straight line that ends in a pin (geometric spiral, reads at 16 px); wordmark unchanged (pin dots the i, in the knot accent) | Shawki asked for a better logo |
| 2026-12-05 | Reveal choreography: shine sweep, threads twang, pins pulled out one by one, outline stitches itself in, satin fill with a needle glint; lanterns removed | Shawki asked for a much better reveal |
| 2026-12-05 | 3D living patch: perspective strip projection, visible edge thickness, orientation lighting, peel-off entry, steering motion with hard limits inside the board area; per-character motion (swim, fly, soar, float) with bubbles, air streaks, exhaust or sparkles | Extra effort on the moving 3D object, as requested |
| 2026-12-05 | Colour theory rule for knot palettes: 60-30-10. 60 percent backdrop in one hue family (light to mid), 30 percent neutral cream (disc, cards), 10 percent accent in a neighbouring (analogous) hue at a much deeper value. No full-strength complementary pairs at similar value (the old sky blue plus amber vibrated). Whale keeps its muted teal and coral, which differ strongly in value. Accents must pass 4.5:1 against their text colour | Shawki: colours did not go well together |
| 2026-12-05 | Opening scene on every visit: a tangled thread spins, untangles with sparks and coils into the brand mark, the pin drops with a bounce, ring and bloom, then the wordmark, tagline and "Tap anywhere to begin". Pure brand colours. The tap unlocks audio and starts the music | Shawki asked for a beautiful starting scene; the tap doubles as the browser's required audio gesture |
| 2026-12-05 | Procedural music bed in the knot's key and tempo: soft kick, swung brushed hats, warm bass, gentle chord stabs. Thins to drums and bass during play, ducks for the finale, locks to the song timer's beat | Soothing background beats that sit under the harp melodies |
| 2026-12-05 | Share sheet: spoiler-free card (score, a thread from tangled to straight with a pin where you called it, moves), "Post as a comment" (posts as the player), Copy result, Copy link | Reddit-native sharing that never spoils the picture |
| 2026-12-05 | Leaderboard sheet: Everyone, Community (this subreddit), Friends; Today and All time. Friends are players you add from the board (Reddit does not appear to expose friend lists to apps; Ahnaf to confirm). Your row is highlighted and pinned if outside the top list | Shawki asked for global, community and friends boards |
| 2026-12-05 | Approved Devvit features: Challenge a friend (share sheet deep link, auto friends), share preview image, logged-out play, opt-in daily reminder, Join community button, streak flair, live presence. Rejected for now: private messages from the app (spammy), paid cosmetics (review cost, no judging value). Spec in 7.10b | Shawki asked how players can invite friends; these use Reddit's own share, notification and community tools |
| 2026-12-05 | Buttons never wrap onto two lines. Each button uses an icon or text, not both by default: text for actions, icon-only for compact toolbar buttons (with aria-label), small icons only on meta labels. The layout matrix fails on any wrapped button | Shawki: no double-line buttons, and icon plus text everywhere is too much |
| 2026-12-05 | Calendar of past knots, reachable before starting and after finishing; past plays never change the streak (spec 7.10c) | Shawki asked to pick past knots from a calendar; missed days become content instead of a lost streak |
| 2026-12-05 | Knot maker form plus stitch editor approved for approved community members (on hold until the calendar ships) | Shawki approved; daily content made by the community is the most Reddity feature |
| 2026-12-06 | One brand palette for every knot (per-knot palettes dropped): soft blues only, with ink and white as neutrals. Backdrop #DCE9F5 to #A9C6E2, cream #FFF9F1 cards and fabric, threads sky #5E9BD1 and haze #8DB4DE, deep calm blue #2D6A9F for actions, pins and the logo. No greens, no warm accents. The logo is a single colour | Shawki: recognisable everywhere, soothing, no contrasting pairs, blues only, a slightly darker backdrop |
| 2026-12-06 | Mechanics: find each thread's home (section 4.5c) replaces the silhouette | Shawki: the silhouette revealed too much and untangling could end in shapes unlike the drawing |
| 2026-12-06 | Result card split into three swipeable pages (Score, Details, Crowd) with Share, Leaderboard and the tomorrow line pinned below; fixed height so the board keeps room for the living patch | Shawki: the result card was too crowded and the floating animation and Purl needed space |
| 2026-12-06 | Knot maker shipped for approved makers: draw, details, self-solve test, send to the mod queue; the generator (structure threads, anchors, regions) is shared with the server | Shawki approved the knot maker; community-made daily content is the most Reddity feature |
| 2026-12-06 | Tutorial: Purl introduces herself as the guide and gives a spotlight tour of the screen before the first move | Shawki: the avatar should be the teacher, with focus highlighting of each part |
| 2026-12-06 | Knot maker: makers only draw and name; a Polish step tidies the drawing and fills other answers and near misses automatically (model if available, built-in tidy and word bank otherwise) | Shawki: user drawings are imperfect, and makers should not fill the word lists |
| 2026-12-06 | Dropped: a camera "Hands mode" (pinch to move pins with hand tracking) | Devvit has no camera permission; the Reddit apps' web views and the desktop frame are Reddit's code, so getUserMedia would be refused; client requests are locked to the app domain. Not workable on Reddit, and off-Reddit play does not count |
| 2026-12-06 | Sound on or off lives in Settings (with Music); the separate speaker button was removed; Settings is reachable during play | Shawki: one place for sound |
| 2026-12-06 | Mascot Purl: wide oval head with a curly yarn antenna and gold pom-pom (a nod to Reddit, not a copy of Snoo, which is a Reddit trademark), little body, oval eyes, knitted scarf in the knot's accent, gold yarn ball. No blush, no extra body parts. Animated in CSS (breathing, blinking, ear wiggle, scarf sway, mood moves); still under reduced motion | Shawki asked for a simple, cute, animated avatar like the reference sheet; a human chibi and a busier version were rejected |
| 2026-12-07 | Rooms: each knot is stitched in its own room (11 rooms: backdrop, fabric texture, hoop, thread and pin colours), the same for everyone that day. Logo, buttons and UI stay brand blue. Supersedes the blues-only rule for the board and backdrop | Ahnaf (owner): the same blue scene every day felt flat; rooms should feel like real sewing pads |
| 2026-12-07 | Knot library of 157 drawings; the daily queue walks it one per day. Moderators and judges (pass code set in Moderator tools) can play any drawing as an unranked practice round. Players still get one ranked knot a day | Ahnaf: judges need to play many drawings without that changing the daily game |
| 2026-12-07 | Knot library, judges' pass and practice rounds removed: judges play exactly what players see. | Ahnaf: no judges' code, no extra library view; keep the original |
| 2026-12-07 | Playing fair on Reddit: the game lives on r/Unwindit; seed drawings credited to Unwind instead of made-up usernames; app comments and posts never mention users; reminders skip players who already solved; testing is one account per person, with multi-player flows covered by the simulated Reddit in `npm run test:unit` | Reddit's rules on spam and content manipulation (rule 2): an app and its testers must never look like coordinated or invented activity |
| 2026-12-07 | Share as a picture: a 1080 px result card drawn on the server (no client uploads), posted with the comment or opened on i.redd.it to save. Leaderboard: Everyone and Friends (Reddit does not tell apps who is subscribed, so the Community tab was unreliable), 50 rows, empty states | Ahnaf: share as an image, a leaderboard that works nicely |
| 2026-12-08 | Scoring tuned without UI changes: par is the fewest possible moves plus 2 (it was below a perfect round on 9 of 11 drawings); each wrong guess takes 25% off the guess points; in time is 150 plus up to 100 for clock left. Max stays 1000 | Ahnaf: fix par, slight scoring changes, no UI changes |
| 2026-12-08 | Live score under the pins-sewn counter in ranked rounds, worked out with the same rules as the server (liveScore in src/shared/scoring.ts). It updates when a pin is sewn, a drag misses, a guess lands or the clock runs out, not on every clock tick, so it never drains while you think | Ahnaf: a small live score under the counter that updates as players guess and untangle |
| 2026-12-07 | Rooms and the 146 extra library drawings removed: back to the one blue look and the 11 hand-made drawings. Gameplay changes stay (local tangles, shape fills, clock, touch lift, judges' library, Reddit sharing) | Ahnaf: keep the original bluish UI with no colour changes, and only the original drawings |
| 2026-12-07 | Closed parts of the drawing fill with satin as soon as all their pins are sewn (regions sent as pin ids only). Local tangles: each pin starts 0.17 to 0.33 from home instead of on a shared ring. Clock 45 s + 5 s per pin, from the first touch, paused in menus; the server accepts the client's clock time only within the wall clock and the moves | Ahnaf: every tangle looked the same, guessing early was not humanly possible, pins travelled too far, one timer for every size |
| 2026-12-07 | Two-tone logo: brand blue, or reversed cream where blue misses 3:1 on the room backdrop; oak and cork deepened so one of the two always passes | Ahnaf: the logo lost contrast on some rooms |
| 2026-12-07 | Sharing only through Reddit: comment on the post, or Reddit's share sheet (Challenge, Share result). No clipboard copying | Clipboard access is unreliable in Reddit's web view; the preview copied a fake link |
| 2026-12-07 | Guidance: warmth works anywhere on the board (no dead zone), the pin lifts above the finger on touch, a free pin wins a grab over a sewn neighbour, no pin starts on top of another, HUD counts pins sewn instead of crossings | Headless playtests: a bot got stuck on far pins, fingers hid the pin, crossings went up while sewing |

---

## 17. Progress log
Add newest entries at the bottom. Format: `YYYY-MM-DD HH:MM UTC | name | what was done | next | blockers`.

- 2026-12-05 | Shawki (with research help) | Researched the hackathon rules, judging, six past Reddit hackathons and their winners, trends (Krillion, Melatonin, streamer virality). Killed NICHE, Jenga, crowd-guess, chart-drawing, collaborative puzzle, and split-clue ideas after prior-art checks. Locked UNWIND v2. Wrote this plan. | Next: T0 setup for all members. | Blockers: none.
- 2026-12-05 | Shawki | Made a concept prototype canvas (playable whale knot plus three-stage visual). Created the public repo https://github.com/ahammadshawki8/unwind (empty). | Next: scaffold the Devvit Web template into the repo, add Ashfaq and Ahnaf as collaborators. | Blockers: need Ashfaq's and Ahnaf's GitHub usernames.
- 2026-12-05 | Shawki | Locked the visual style (textile and yarn craft), the tagline, and the elevator pitch. Rewrote section 5 (materials, palette, typography, motion, embroidery reveal). | Next: scaffold the Devvit Web template; update the concept prototype to the textile style if useful. | Blockers: same as above.
- 2026-12-05 | Shawki | Client foundation on branch `m1/client-foundation`: Devvit React template scaffold (Tailwind removed), `npm run dev:ui` standalone preview with a full mock server (`src/client/net/mock.ts`), Canvas 2D board renderer (hoop, linen weave, yarn threads, pins, stitches, satin reveal, lanterns, fibre puffs), game engine (drag, crossings, emergence, reveal timeline), Web Audio engine (harp plucks, pad, song timer with beat grid, sfx), screens (splash, start card, HUD, guess sheet, toast, result card), colourful mood scenes, Fredoka plus Nunito, brand mark and wordmark, `docs/ui-design.md` (references and game-feel principles). Drafted `src/shared/geometry.ts` and `src/shared/api.ts` so the UI could be built: Ahnaf to take ownership. Scripted playthrough in a browser passes (39 crossings, guess, solve, reveal, result). Typecheck, lint (0 errors) and build pass. | Next (Shawki): tutorial, pinch-zoom, reduced-motion pass, wrong-guess wall, streak sky, editor UI, real-device audio check. Next (Ahnaf): real endpoints matching `src/shared/api.ts`, then delete the template API stub. | Blockers: Ashfaq's and Ahnaf's GitHub usernames for collaborator access.
- 2026-12-05 | Shawki | Polish pass on `m1/client-foundation`: colourful mood scenes, Fredoka plus Nunito, brand mark and wordmark (pin dots the i), favicon, modern glass UI, stable board size across phases, sliding start card, centred crossing count, compact result card with stat cells, camera pull-back on the result, living 3D patch after the reveal (`src/client/game/patch.ts`, `src/client/ui/LivingPatch.tsx`), thread colour transitions, side lanterns, scoring progress fix in the mock. Clean scripted run: 0 console errors, calm replay works. | Next (Shawki): tutorial, pinch-zoom, wrong-guess wall, streak sky, editor UI, real-device audio and performance check. Ahnaf: `motion` and `facing` in `KnotReveal`, progress rule in section 4.4. | Blockers: same.
- 2026-12-05 | Shawki | Reveal rework (section 4.5b) built in the client and mock: anchors, imprint with 5 earned levels, snap into place, outline vs basting threads, unified progress, outline-only living patch. Playtest with rough human-like drops: silhouette after move 1, readable whale around 33 percent, clean whale at the end. Brand palette locked to 4 colours, frameless circular board. | Next (Ahnaf, high priority): server side of 4.5b (imprint levels and simplification, snap homes within 0.08, anchors and edgeKinds in knot data), plus the progress rule in 4.4. | Blockers: same.
- 2026-12-05 | Shawki | Opening scene, music bed, colour-theory palettes, share sheet and leaderboard (UI plus mock). Pushed branch `m1/client-foundation`. | Next (Ahnaf): `GET /api/leaderboard/:knotId?scope=everyone|community|friends&period=today|all` returning `LeaderboardResponse`, `POST /api/friends` returning `FriendResponse` (types in `src/shared/api.ts`; reference behaviour in `src/client/net/mock.ts`), and `POST /api/share` posting the spoiler-free line as a comment by the user. | Blockers: same.

- 2026-12-05 | Shawki | Icons pass (line icons, no emojis), leaderboard scores aligned with fixed columns, Reddit avatars with initials fallback, buttons never wrap. Client and mock for Challenge a friend, logged-out play, daily reminder switch, Join button, streak flair note, live presence. | Next (Ahnaf): endpoints in 7.10b and the table in 7.9, share image in the daily post job, push copy submitted for approval. | Blockers: same.
- 2026-12-05 | Shawki | Calendar of past knots (UI plus mock with 14 days of history). | Next (Shawki): knot maker form and stitch editor. Next (Ahnaf): `/api/archive` and `/api/init?date=` (7.9, 7.10c). | Blockers: same.
- 2026-12-06 | Shawki | Client complete: new mechanics (4.5c), blue palette, Purl mascot and spotlight tutorial, knot maker with polish, moderator tools, community browser, calendar and sky, crowd replay, rope threads, ambient life, 11 knots. Full UI pass on 6 sizes (no scrolling, 132 screens). Production builds no longer fall back to the mock. Handoff written: `HANDOFF-ahnaf.md`. | Next (Ahnaf): everything in HANDOFF-ahnaf.md, live on the test subreddit by Monday night. Next (Shawki): README and Devpost story. | Blockers: server endpoints.
- 2026-12-07 | Ahnaf | Live Devvit server on r/Unwindit: every endpoint, scheduler jobs, install trigger, Redis storage; smoother play on phone and desktop (board-wide warmth, touch lift, uncrowded starts, pins-sewn counter, wider board on phones); shapes fill as you sew; a fair clock that starts at the first touch and pauses in menus; share as a server-drawn picture; leaderboards with Everyone and Friends. | Next (Ashfaq): the checklist in HANDOFF-ashfaq.md. | Blockers: none.
- 2026-12-08 | Ahnaf | Scoring: par is reachable (fewest moves plus 2), wrong guesses cost, time left counts. Final edge-case pass: the last save retries instead of leaving a solved board stuck, a reopened ranked round keeps its hearts, guess and clock, seeing the answer untimed closes the ranked round, no u/ mentions anywhere the app writes, one approval per drawing, and the release build carries none of the preview's sample players. 21 server and drawing tests. Handoff for the video and submission: HANDOFF-ashfaq.md. | Next (Ashfaq): video and submission. Next (Shawki): review and merge the PR. | Blockers: none.
- 2026-12-08 | Ahnaf | PR #14 merged. Live score under the pins-sewn counter in ranked rounds: rises as pins are sewn, jumps by the guess points on a correct guess, dips a little on a wasted drag, loses the in time part when the clock runs out, and lands on the final score before the on the beat bonus. 23 tests. Version 0.0.12 on r/Unwindit; HANDOFF-ashfaq.md updated. | Next (Shawki): merge PR #15 (live score). Next (Ashfaq): video and submission. | Blockers: none.

---

## 18. Open questions
- Final Devvit app name and subreddit name availability (Ahnaf, Ashfaq).
- Final display font choice (Shawki).
- Flair permissions: confirm the app can set user flair in the test subreddit as configured (Ahnaf).
- Does `submitCustomPost` with `runAs: 'USER'` show the user as the post author in all clients? Verify on day 1 (Ahnaf).

---

## 19. Glossary
- Knot: one puzzle, a graph of dots and strings.
- Dot: a node you can drag.
- String: a straight edge between two dots.
- Crossing: two strings that intersect without sharing a dot.
- Free dot: a dot with no crossed strings.
- Home: a dot's position in the original drawing.
- Emergence: free dots drifting home so the picture appears.
- Progress (p): share of starting crossings removed.
- Par: target move count from the solver.
- Daily Knot: the one shared ranked knot of the day.
- Calm mode: untimed, unranked play.
- Streak sky: personal collection of solved knots as constellations.
- Lanterns: live visual for other players' solves.

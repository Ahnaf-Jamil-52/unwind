# Reddit's Game of the Day Hackathon 2026: Research and Idea Report

Goal: **1st place, Best Daily Game ($15,000).** Second place is not a target.
Researched on 5 Dec 2026, from the live Devpost pages (read in a real browser), six past Reddit hackathon galleries and web sources.

---

## 0. Revision (5 Dec): NICHE dropped, as it would read as a Krillion clone

Feedback: judges would recognise NICHE as Krillion at a glance. I agree: the first impression is a Krillion clone, however different the details are. I checked new candidates against prior art again:

| Candidate | Result | Why |
|---|---|---|
| "Draw where the chart goes next" + crowd average | Dropped | Extraplot (a daily web game) already does it, and there's a Reddit `trendline` repo, probably entered in this hackathon |
| Predict the crowd / crowd stats | Dropped | HiveMind, Consensus, Predictably Wrong and Frontpage Prophet already exist on Devvit |
| Shared Jenga (everyone pulls from one tower) | Dropped | One Tower (even uses "pulls"), One More Thing, Tile Tower and Stonefall already exist on Devvit |
| Collaborative shared-progress puzzle | Dropped | Mystery Versal, Piece Together, BlockJam, Pixel Together |
| Six Witnesses (split clues) | Weakened | **Thread of Clues** already splits clue fragments across players on Devvit |
| **Untangle a knot that hides a redditor's drawing** | **New pick** | Untangle (planarity) puzzles exist as standalone mobile apps, but I found **no daily version, no Reddit version, and no version where solving reveals a picture drawn by a player** |

### NEW RECOMMENDATION: **UNKNOT** (working title), "Every knot is hiding something."
**In 5 seconds:** drag the dots until no strings cross. When the last crossing clears, the strings pull tight and the dots glide into place: **the knot was a drawing made by a redditor** (a turtle, a bicycle, a skyline). This follows BridgeDit's recipe: a familiar, tactile genre, done with craft, plus a fresh twist that makes it Reddit-native.

- **Daily loop:** one Daily Knot, credited "tied by u/___". A live crossing counter; crossing strings glow red and settle once they're clear. Timer and move count.
  - **Guess the picture** before you finish for bonus points; the half-untangled shape is a teaser.
  - **The reveal** is the wow moment. The result card shows time, moves, streak, a spoiler-safe "Post my result" comment, and a subscribe prompt.
- **Community (Reddity):**
  - **Tie a Knot:** draw a picture with dots and strings. The editor keeps it crossing-free. The game scrambles it automatically and rates its difficulty, then posts it to the subreddit as its own playable post.
  - Upvoted knots get promoted to future Daily Knots by the Scheduler, credited to their creator.
  - Creator flair, solve counts, and yesterday's champion gets a "featured knot" slot.
- **The crowd layer:** after solving, a replay of how everyone untangled it (a heatmap of node drags), solve percentage, and a moves leaderboard. Fewest moves is a fair, skill-based ranking.
- **The Melatonin lesson** applied to craft: cues instead of UI. Strings hum and glow, crossings pulse, and the solve feels physical.
- **Daily content never runs out:** seeded handmade knots, then community knots, then a generator fallback (planar graphs from Delaunay subsets) so the Scheduler never runs dry.
- **Engineering core:**
  - Live crossing detection at 60 fps (a sweep-line or segment grid).
  - A scrambler that maximises crossings while keeping a hidden solution, plus a difficulty estimator.
  - A **morph from the player's solved layout to the creator's drawing** (Procrustes alignment plus spring animation).
  - An editor that enforces planarity, and server-side checks that a submitted solve really has zero crossings and a plausible time.
  - Realtime solve feed, Redis sorted sets, and Scheduler for daily posts and promotions.
- **Scores:** UX 9 · Polish 8.5 · Reddity 8.5 · Daily 9 → **8.75, PASS**.
- **Risks:**
  - "Untangle is an old genre" → the picture reveal and redditor-made knots are the identity, and the first frame of the video shows the reveal.
  - Fiddly on phones → at most about 24 nodes per daily knot, 44 px touch targets, and pinch-zoom.
  - Few community knots in the test subreddit → seed it with 10-15 handmade knots tied by friends.
- **Pitch (under 200 characters):** *Untangle today's knot so no strings cross, and watch it snap into a hidden drawing made by a fellow redditor. Then tie your own knot for the community.*

### Upgrade (5 Dec): a Krillion-grade daily hook plus Melatonin-grade sound and animation → renamed **UNWIND**
*"Unwind"* has two meanings: untangling, and relaxing. **Untangle today's knot, and hear it turn into a song.**

**Sound is the mechanic (the Melatonin lesson: action and audio are one):**
- **Every string is a harp string.** Dragging a dot plucks its strings, and each string's pitch comes from its length.
- **Crossed strings sound dissonant**, a soft detuned shimmer. **Freed strings settle into the day's chord**, so the knot literally gets more in tune as you untangle it.
- **The last crossing clears → the whole chord resolves into the day's melody**, while the drawing reveals itself. That moment is the clip and the video opener.
- Each day's knot has its own **key and mood**: dawn (major, warm), rain (Lydian, soft), night (minor, slow).
- **Audio is fully procedural (Web Audio API):** plucked strings (Karplus-Strong), pads and reverb. So **no licensing risk**, and every knot sounds different. Optionally, a CC0 ambient bed, only if its licence is verified.
- Sound starts on the first tap (feeds are muted). The game is fully readable with sound off, since the visual cues match the audio cues.

**Animation polish budget:**
- Verlet rope strings with slack that **tighten** as they come free.
- A hand-tuned dusk palette, soft bloom, drifting dust particles, and squash on dot grab.
- The reveal: the strings re-draw as ink lines, the colour floods in, and the creator's name fades in.
- Easing curves tuned by hand, 60 fps on mid-range phones, `prefers-reduced-motion` respected.
- Light and dark mode both designed (Tower Race's splash broke in light mode).

**The daily hook (what makes Krillion sticky, rebuilt for this mechanic):**
| Krillion hook | UNWIND version |
|---|---|
| Same prompts for everyone, reset daily | **One Daily Knot for everyone, resets at 00:00 UTC.** One ranked attempt, then unlimited relaxed replays |
| A score you can compare instantly | **Moves against par** (golf-style: "Birdie, 11 moves, par 12") plus time |
| The rarity surprise ("only a few said that") | **The par-beater surprise:** "Only 4% unwound it in 9 moves." It works because every solved layout is different |
| Curiosity | **What's the picture?** You can't see it until you solve it. Guessing it early earns a bonus, and comments are spoiler-tagged |
| Shareable result | A **spoiler-free song card**: your solve as a short melody glyph and moves line, posted as a comment in one tap |
| Return reason | **Streak sky:** every drawing you solve becomes a constellation in your personal night sky. Seven days completes a week constellation (flair). The result card **teases tomorrow's knot** (creator name plus a blurred silhouette) |
| Archive | Past knots stay playable in relaxed mode; only the daily attempt is ranked |

**The collective layer:** a live "tonight, 1,204 redditors unwound together" counter, with a lantern for each solver floating up the post, and a heatmap replay of how the crowd untangled it. Community knots from the **Tie a Knot** editor become future Daily Knots, each with its own melody.

**Scores, updated:** UX 9.5 (sound and feel) · Polish 8.5 · Reddity 8.5 · Daily 9.5 (curiosity, par, streak sky, teaser) → **9.0, PASS**.

### Re-check (5 Dec): what streamers actually play daily, and why
**Evidence (the confirmed parts):**
- Krillion spread through streamers (Ludwig, Nov 2026).
- GeoGuessr became a streaming genre through Rainbolt.
- A Twitch streamer (Squeex) popularised a daily puzzle that chains Wordle, chess and GeoGuessr.
- Skribbl.io had a streamer-driven comeback in Jan 2026 (blog source, weak).
- NPR (Sep 2026) recommended MapTap, Catfishing, TimeGuessr, The Loop and Clues by Sam.
- A community directory lists **about 810 daily web games**, so the genre is saturated, and a generic daily puzzle disappears into it.
- I found no hard data on streamer daily routines. The recipe below is my analysis of the games that did spread.

**The virality recipe (what Wordle, Krillion, GeoGuessr and Framed have in common):**
1. **Rules in 5 seconds**, and **one shared puzzle a day**, so everyone has the same thing to talk about.
2. **Chat can play along**: viewers shout answers or backseat ("it's a cat!", "wrong continent!").
3. **A rising-tension reveal**: information arrives gradually, and there's a moment where it clicks or fails.
4. **Personality and expression**: the player's knowledge, wit or nerve shows (Krillion's absurd answers, GeoGuessr's flexes).
5. **Risk against reward**: guess early for glory, or play safe. Failures are funny, which makes good clips.
6. **A screenshot-able, spoiler-free brag** ("guessed it at 31%").
7. **Short (2-5 min)**, so it works as a stream-opener segment.

**UNWIND v1 against the recipe:** points 1, 6 and 7 yes; 2 partial (backseating only); 3 partial; 4 no; 5 no. **It's beautiful but too passive to spread on its own.** It needed a dramatic hook, so I added one:

### UNWIND v2: the guess-the-picture race is now the scoring core
- **As you untangle, the hidden drawing slowly emerges** (the strings start to suggest a shape). **Guess what it is at any moment.** The earlier your correct guess, the higher your score ("Called it at 31% untangled"). A wrong guess costs a heart (3 per day). This is the Krillion-style hook (open answer, nerve, a brag) **without** rarity scoring, and the Framed / blurred-image tension streamers love. It makes chat shout "IT'S A WHALE!".
- **Song timer (ranked mode):** the day's melody plays once, about 90 s. Untangle before it ends, and resolving the last crossing **on the final chord** gives a "Perfect Cadence" bonus. Running out of time makes the knot snap with a sad trombone-like harp glissando, which makes a good clip. **Calm mode** (no timer, unranked) keeps the relaxing promise.
- **Shareable brag card:** "Unwind #42 · Called it at 31% · Birdie · Perfect Cadence". It's spoiler-free.
- Everything from the upgrade above stays: harp-string audio, ink reveal, streak sky, tomorrow teaser, Tie a Knot editor.
- **Crowd moment:** "Reddit called it at 47% on average; you beat 82%." Plus the funniest wrong guesses of the day (community-voted, shown after you play). The wrong-guess wall is the Krillion "absurd answers" fun, made safe.

| Finalist | Judge avg | Virality (out of 7) | Biggest risk | Verdict |
|---|---|---|---|---|
| **UNWIND v2** | **9.0** | **6/7** | Getting the reveal timing to feel fair | **Lock this** |
| Nightcap (Melatonin-style rhythm, daily) | 7.9 | 5/7 | Reddity weak; webview audio latency | No |
| Fandom "-dle" engine per subreddit (Loldle-style) | 8.0 | 6/7 | About 810 dles exist, so it's seen as "another -dle"; generic visuals | No |
| Daily quip duels (Jackbox-style) | 8.0 | 6/7 | Sketchy Solutions already won this lane; Reddit comments already do it | No |
| Six Witnesses | 8.5 | 4/7 | Thread of Clues overlap; cold start | No |

The sections below are the original research (hackathon rules, winners' recipe, trends). The NICHE section is kept for reference.

---

## 1. The hackathon (facts, quoted from the official pages)

| Item | Detail |
|---|---|
| Deadline | **Tue 8 Dec 2026, 6:00 pm PT** (= Wed 9 Dec, 8:00 am Bangladesh time) |
| Judging | 9-16 Dec; winners around 17 Dec |
| Registrants | **4,293**, the largest Reddit hackathon so far (previous editions had 1.9k-3.1k) |
| Build | A daily game on **Devvit Web**, using **Interactive Posts** |
| Theme line | "Build a game … that inspires **collective joy every day**." |
| Prizes | **Best Daily Game $15k (1 winner)**, Best Ported Daily Game $6k (you must own the original IP), 10 × $1k Honorable Mentions, 6 × $500 Devvit Helpers, 5 × $200 Feedback |
| Prize stacking | "A project can only win one (1) prize." Feedback and Helper prizes go to individuals, not projects. |
| Video | Optional, **under 1 minute**. "Judges are not required to watch beyond one minute." |
| Required | App link (developers.reddit.com/apps/…), a **detailed README.md** in the repo root, a **public test subreddit with fewer than 200 members** and a link to a post running the game, and a text description |
| Judging | Stage 1 is pass/fail (fits the theme, uses Devvit). Stage 2 has **4 equally weighted criteria**: **Delightful UX · Polish · Reddity · Daily Content** |
| Tie-break | The first criterion decides ties, so **Delightful UX** is effectively the most important. |

### Things that disqualify you or quietly cost points (quoted)
- "You simply **cannot place** in this hackathon if your game isn't running on Reddit."
- "Projects that have won any of Reddit's previous Hackathons are not eligible."
- "Judges … may choose to judge based solely on the text description, images, and video." **They mostly play the post, though, so the post itself is the pitch.**
- **AI slop:** "it shouldn't be obvious the moment we open your app. Fit the UI in the viewport, give your app a unique identity, make it accessible."
- **On-the-nose Reddit theming** (karma, Snoo, subreddits as the topic) is "not a hack."
- **Common ideas score lower:** "space shooters, **clone apps of popular games**, simple platformers, collaborative storytelling apps, and **trivia apps**."
- What Reddit says makes a game stand out: fast onboarding with contextual hints, a clear visual identity, calibrated daily difficulty, a focused start screen (name, date, stats), and **one clear result card** with a next step (streak, comment, subscribe).

---

## 2. Previous editions and their winners

| Hackathon | 1st / category winners |
|---|---|
| Games & Puzzles (Dec 2024) | **Pixel Together** (multiplayer pixel puzzle, inspired by r/Place), **Emoji Charades** (user-made emoji clues), **Daily Dungeon** (the subreddit is one D&D hero, and the top comment decides each move), 575 (UGC haiku) |
| Fun & Games, Devvit Web (Sep 2025) | **Hexaword** (Best Daily Challenge: an original hex-syllable puzzle, with a solver that generated 30M layouts), **Oneline** (Best UGC: draw a word in one stroke, others guess) |
| Reddit × Kiro Community Games (Oct 2025) | **Tower Race** (asynchronous play that *feels* live: you race the poster's ghost, and winning a tower lets you make your own) |
| **Daily Games (Feb 2026), the closest match to this year** | **BridgeDit!** (Best Daily Game: a 3D bridge-building physics puzzle in three.js, with a level builder, cost and time leaderboards, earthquakes and mobile support); also SerpenTiles, Sneakle, krawlings |
| Games with a Hook (Jul 2026) | **Sketchy Solutions** (people post absurd problems and the community draws inventions to solve them), Reddictionary, TinTen (UGC rhythm), Cattack! |

### The winning recipe
1. **One core mechanic you understand in 5 seconds**, and either fresh (Hexaword, Oneline) or a known genre done with high craft (BridgeDit).
2. **The community is part of the game loop**, not decoration: user-made levels or prompts (BridgeDit, Emoji Charades, Oneline, Sketchy), crowd decisions (Daily Dungeon, Pixel Together) or async ghosts (Tower Race).
3. **Daily content that does not depend on the developer alone:** generators (Hexaword) or a UGC pipeline (BridgeDit: "embrace user-generated content").
4. **Visible craft:** animations, a strong visual identity, and phones as well as desktop. BridgeDit's 3D look was its showcase.
5. **Writeups are short and plain.** No winner relied on its story, and several had no video. **Judges score the playable post.** The edge comes from polish, not from the pitch.
6. Common failure points they warned about: light versus dark mode (Tower Race's splash screen broke in light mode), feed load time, and mobile scrolling.

### What changed this year
- **There is only one main prize** (no category prizes), so the entry must lead on all four criteria at once.
- The theme now says **"collective joy"**. A game that only gives individuals a high score is a weaker fit.
- The field is the largest so far (4.3k registrants), and AI-built entries are explicitly called out.
- Devvit now has **realtime channels**, **expanded mode with custom titles** (Devvit 0.15), Scheduler, Redis sorted sets, and comments and flair through the API.

---

## 3. What's trending right now (Dec 2026)

- **Krillion** (krillion.io) is the breakout daily game of late 2026. Every day everyone gets the same 7 open-ended prompts, with about 25 seconds each, and **rarer valid answers score more**. Streamers such as Ludwig made it go viral. Its **autocorrect and validity system was exploited** (Ludwig set a top score blindfolded, and the "James method" spread), and the creator has said the autocorrect is "getting way out of hand." One article claims about 6M daily players and "the biggest viral phenomenon since Wordle" (**unverified**, single source). Sources: Dexerto, MobileSyrup, beebom, ukrmedia.
- **Clues by Sam**, a daily deduction puzzle, reportedly passed 50k daily players by early 2026 (Wikipedia, **unverified**).
- **Melatonin** (Half Asleep, 2022) is a rhythm game where **animation and sound cues replace the note highway**, and every level is a new dream metaphor. It has 4.2k Steam reviews, rated Very Positive. It's a good model for *feel*, but rhythm is a weaker fit for this rubric (see the iteration log).
- **What other Devvit entrants have built:** HiveMind ("guess what others will guess", a Keynesian beauty contest, not a winner), Rattle Off (list as many answers as you can), Thread Detective (clues in the comments), r/edact (guess the subreddit). **No Devvit game I found scores answers by how rare they are within your own community.**

---

## 4. Three ideas (each passes the bar)

### Idea 1 RECOMMENDED: **NICHE**, "Say what nobody else will."
**Hook:** Reddit is where every niche lives. NICHE is a daily game where **your community is the scoreboard**: the rarer your valid answer is *in this subreddit*, the more it scores.

**Problem and opportunity (with numbers):** Rarity-scored answers are the most viral daily mechanic of 2026 (Krillion; streamer-driven, reportedly millions of daily players, unverified). Krillion has two weaknesses that Reddit can fix: rarity is **global and anonymous**, and **validity is judged by an exploitable autocorrect**. Reddit adds communities and voting.

**What's new compared with Krillion** (honest: the rarity-scoring idea itself is not new; it comes from the TV show *Pointless* and Krillion):
1. **Rarity per community:** "Name a fruit" in r/Cooking and in r/gaming has different obvious answers. You see both "rarity in r/<this sub>" and "rarity across all of Reddit".
2. **Scores settle live:** your score is provisional and **settles at midnight UTC** as the crowd answers. The next day opens with the reveal "your 'kohlrabi' stayed 1-of-3", which brings players back daily.
3. **A community jury instead of autocorrect:** answers outside the canonical list go to *The Jury*, a 10-second swipe minigame where other players vote valid or invalid. This fixes the exploit Krillion became known for.
4. **Copying cancels itself out:** if you read the comments and copy someone's rare answer, it stops being rare. That makes the comment thread safe to use as a showcase.
5. **Community-made prompts:** players submit prompts, the jury rates them, and the winner becomes tomorrow's "Community Pick" prompt, credited to its author.

**Product:**
- Daily "Dig": 5 prompts, 15 seconds each, one answer each, playable inline in the feed and expanded on tap.
- **The Long Tail reveal (the wow moment):** after each answer, every answer anyone gave pours in as tiles and forms a long-tail histogram. Yours drops in and lights up. Common answers pile up on the left; yours sits alone on the right.
- Result card: score, streak, a **"Post my rarest answer"** button (posts a comment as the player, after they consent), and a subscribe prompt.
- Flair: niche level, plus a weekly "Deepest Cut" title.
- Leaderboards: daily, weekly, and subreddit against subreddit.
- A mod panel: prompt queue, category packs, and jury thresholds.

**Engineering core (more than an AI wrapper):**
- An answer **canonicalizer**: normalization, lemmatization, an alias table, Damerau-Levenshtein and phonetic (Double Metaphone) matching, with protection against the "James" exploit.
- A **rarity model that solves the cold start**: a Bayesian blend of a popularity prior (word-frequency and Wikipedia-pageview priors per category) with live counts from this subreddit. It gives fair scores to the first player and to a judge playing in a 5-member test subreddit.
- **Jury consensus** with reliability weighting for each voter (Dawid-Skene style), so trolls lose influence.
- Redis sorted sets for live distributions, Scheduler for midnight settlement and the daily post, and **realtime** so the histogram grows while you watch.
- Prompt-pack tooling: one script builds about 90 days of prompts with canonical answer lists.

**Fit with the 4 criteria:**
| Criterion | Score | Why |
|---|---|---|
| Delightful UX | 9 | Understood in 3 seconds; the Long Tail reveal is a satisfying, shareable moment |
| Polish | 8.5 | Built from text and data visuals, so it can be finished to launch quality |
| Reddity | 9.5 | The community *is* the score; per-sub rarity, jury, user prompts, comments, flair |
| Daily Content | 9 | New prompts every day, community picks, live settling, a daily reveal |
| **Average** | **9.0** | **PASS** (lowest score 8.5) |

**Weaknesses and mitigations:**
- *"Krillion clone" perception* (the biggest risk) → a completely different identity (no ocean or depth theme, no tier names, no 7×25 s format), community features at the front, and the first line of the writeup states the difference: "rarity measured by your own community, judged by your community."
- *"Trivia apps" are on Reddit's common list* → it isn't trivia, because there is no single right answer, and the copy says so.
- *A tiny test subreddit* → the Bayesian prior makes scores meaningful from the first play. Seed the subreddit with a few days of real play from friends.
- *Fairness of free-text answers* → canonicalizer, jury, and a visible "pending jury" state.

**Under-1-minute video:** 0-8 s: type "kohlrabi", the histogram floods in and yours glows alone ("1 of 3!"). 8-25 s: the same prompt in two subreddits gives different long tails. 25-38 s: the jury swipe and a prompt submission. 38-50 s: the next day's settle reveal, streak and flair. 50-58 s: the comment thread showing rarest answers, and the logo.

**Rubric checklist:** recipe yes · Devvit used deeply (realtime, Scheduler, Redis, comments, flair, expanded mode) yes · novel part yes (community-relative rarity plus jury) · impact and collective joy yes · 30-second clarity yes · demoable yes · engineering core yes · research-backed yes (trend sources) · theme fit yes. Prize fit: Best Daily Game yes; Ported no, which is fine because one project can win only one prize.

---

### Idea 2: **SIX WITNESSES**, a daily mystery nobody can solve alone
**Hook:** Every day there's a small whodunit. Each redditor is a witness holding **one clue only you can see**. Tap *Testify* and your clue posts to the thread. The comments section *is* the investigation.

- **What's new:** asymmetric clues split across players. The puzzle generator guarantees that **no single player can solve it alone**, but about 4-6 clues together solve it uniquely. Each player gets a **personal final question** ("Where was Mira at 9pm?"), so posting the answer doesn't spoil it for others. An optional twist: one witness a day is secretly unreliable.
- **What isn't new:** logic-grid deduction (Clues by Sam, Murdle), and clues in the comments (Thread Detective, which didn't place).
- **Engineering core:** a constraint/SAT generator with checks for uniqueness and for the k-of-n split; signed clue comments so that forged clues show as "unverified"; deterministic clue assignment for each user.
- **Scores:** UX 8 (logic grids can intimidate, so use an illustrated board), Polish 8, Reddity 10, Daily 9 → **8.75, PASS (narrowly on UX)**.
- **Biggest risk:** **cold start for judges**, since a test subreddit with fewer than 200 members won't have many testimonies. Mitigation: an *Interrogate* button unlocks extra clues at a score cost, so it can be solved solo. Seed the subreddit with real testimonies from friends.

---

### Idea 3: **NIGHTCAP**, a 45-second rhythm dream to end your day (inspired by Melatonin, as your friend suggested)
**Hook:** One tiny rhythm dream a day, with no note highway. You read the beat from the animation. After you play, **every redditor's taps replay as fireflies** pulsing together: "r/sub was 87% in sync tonight."
- **What's new:** a daily handmade rhythm vignette with a *collective chorus replay* (the asynchronous feels shared, as in Tower Race), plus a cue-block editor so the community can make dreams.
- **What isn't new:** cue-based rhythm (Melatonin) and UGC rhythm on Devvit (TinTen won "user contributions" in July 2026).
- **Scores:** UX 9, Polish 7.5 (webview audio latency, muted feeds, iOS audio unlock), Reddity 7 (the community part is mostly visual), Daily 8 (each day needs authored music and art) → **7.9, FAIL (just under the bar)**.
- It's kept here because you asked about it. It has the highest wow, but it's the weakest on Reddity and daily content, and those carry 50% of the score.

---

## 5. Iteration log (ideas that were dropped)
| Idea | Why it was dropped |
|---|---|
| Krillion-style trivia, straight | A clone of a popular game, and trivia is on Reddit's "common" list |
| Guess what the crowd guessed | HiveMind (2026) already did it and didn't place |
| Clues in a comment-thread mystery | Thread Detective (Daily Games 2026), no placement. Idea 2 is the stronger version of it |
| Guess-the-subreddit | r/edact already exists, and it's "on-the-nose Reddit theming" |
| Collaborative pixel or mural puzzle | Too close to Pixel Together (1st, 2024) and r/Place |
| Daily physics builder | BridgeDit won it; any version would look derivative |
| Daily seeded roguelite run | Common (several 2026 repos); seeded runs are not Reddity on their own |
| Giant hidden-object scene | Needs daily illustrated art, so it risks AI-slop art or too much art work |
| Drawing or guessing games | Oneline, Sketchy Solutions and Pixelary already cover it |
| A pure Melatonin-style rhythm game | Became Idea 3; it fails the bar on Reddity |

## 6. Comparison
| | NICHE | Six Witnesses | Nightcap |
|---|---|---|---|
| Average | **9.0** | 8.75 | 7.9 |
| Lowest criterion | 8.5 | 8 | 7 |
| Chance at 1st | **Highest** | Medium | Low-medium |
| Demo strength | Strong (Long Tail reveal) | Medium (needs a thread) | Very strong |
| Build risk | Low-medium | Medium (generator) | High (audio) |
| Biggest risk | Seen as a Krillion clone | Cold start | Reddity / audio |

## 7. Recommendation
**Build NICHE.** It is the only idea where **all four criteria are 8.5 or higher**, it understands itself in 3 seconds (Delightful UX is the tie-breaker), and it puts "collective" *inside the scoring*. It also rides the biggest daily-game trend of the moment while fixing that game's two public flaws: global anonymous rarity and an exploitable validity check. Spend the polish budget on the Long Tail reveal animation and on onboarding. That polish is what separates 1st from an honorable mention.

**Elevator pitch (under 200 characters):**
> NICHE: a daily game where the rarest answer wins, and rarity is decided by *your* subreddit. Say what nobody else will, let the crowd judge it, and see where you land on the long tail.

## 8. Submission checklist (from the rules and the winners' mistakes)
- Public test subreddit with fewer than 200 members, a daily post made automatically by Scheduler, and seeded play
- README.md in the repo root (how to play, features)
- App link; a video under 60 seconds with the wow moment in the first 8 seconds
- Light and dark mode, phone and desktop, fast first render in the feed, fits the viewport with no scrolling
- Accessible contrast, colour-blind-safe histogram, no generic unstyled components
- Submit the Devvit feedback form (a separate $200 individual prize)

## Sources
- Hackathon overview: https://redditgameofday2026.devpost.com/ · Rules: https://redditgameofday2026.devpost.com/rules
- Past galleries: https://redditdailygames2026.devpost.com/project-gallery · https://redditgameswithahook.devpost.com/project-gallery · https://communitygames2025.devpost.com/project-gallery · https://redditfunandgames.devpost.com/project-gallery · https://redditgamesandpuzzles.devpost.com/project-gallery
- Winners: https://devpost.com/software/bridgedit-cosy-bridge-building · https://devpost.com/software/hexaword · https://devpost.com/software/oneline-nr4l1c · https://devpost.com/software/tower-race · https://devpost.com/software/sketchy-solutions · https://devpost.com/software/daily-dungeon · https://devpost.com/software/emoji-charades · https://devpost.com/software/pixel-together · https://devpost.com/software/krawlings · https://devpost.com/software/serpentiles · https://devpost.com/software/tinten · https://devpost.com/software/reddictionary · https://devpost.com/software/cattack
- Prior art: https://devpost.com/software/hivemind-7jn65q · https://devpost.com/software/thread-detective-3vntxq · https://devpost.com/software/r-edact · https://devpost.com/software/rattle-off
- Krillion: https://www.dexerto.com/twitch/krillion-creator-considers-scrapping-autocorrect-as-ludwig-gets-best-score-blindfolded-3431914/ · https://mobilesyrup.com/2026/11/30/trivia-game-krillion-dive-deep-rare-answers · https://beebom.com/puzzle/krillion/ · https://ukrmedia.news/en/lifestyle/virusna-hra-krillion-pidkoriuye-merezhu/ (6M DAU claim, unverified)
- Clues by Sam: https://en.wikipedia.org/wiki/Clues_By_Sam
- Melatonin: https://store.steampowered.com/app/1585220/Melatonin · https://www.gamesradar.com/have-you-tried-finding-your-rhythm-across-dreamy-levels-in-melatonin
- Devvit docs (realtime, expanded mode, leaderboards): https://developers.reddit.com/docs/capabilities/realtime/overview · https://developers.reddit.com/docs/capabilities/server/launch_screen_and_entry_points/view_modes_entry_points · https://developers.reddit.com/docs/guides/faq

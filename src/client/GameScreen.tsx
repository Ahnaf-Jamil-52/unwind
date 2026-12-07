import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { navigateTo, showShareSheet } from '@devvit/web/client';
import type { ChallengeData, InitResponse, SolveResponse } from '../shared/api';
import { audio } from './audio/engine';
import { KnotGame, type GameEvent } from './game/engine';
import type { DrawState } from './game/renderer';
import type { UnwindApi } from './net/api';
import { applyTheme, BRAND, preferredTheme, prefersReducedMotion, THEMES, type ThemeName } from './theme/tokens';
import { Board } from './ui/Board';
import { Lockup } from './ui/Brand';
import { LivingPatch, type Anchor, type Bounds } from './ui/LivingPatch';
import { BoardIcon, CalendarIcon, ClockIcon, GuessDot, LibraryIcon, PinIcon, SettingsIcon } from './ui/icons';
import { SettingsSheet } from './ui/settings';
import { Mascot } from './ui/Mascot';
import { WallSheet } from './ui/wall';
import { CalendarSheet } from './ui/calendar';
import { CoachLine, GhostTouch, Spotlight, TOUR, TutorialDone, TutorialStart } from './ui/Coach';
import { countCrossings, type Pt } from '../shared/geometry';
import { levelOf } from './ui/library';
import { SHELVES, type Shelf } from '../shared/shelves';
import { LeaderboardSheet, ShareSheet } from './ui/social';
import { byName, withArticle } from './ui/format';
import { GuessSheet, ResultCard, StartCard, Toast, type ToastMsg } from './ui/panels';

type Phase = 'intro' | 'play' | 'reveal' | 'result';
type Mode = 'ranked' | 'calm';

const vibrate = (ms: number) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // not supported
  }
};

const shortDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

type GameScreenProps = {
  api: UnwindApi;
  init: InitResponse;
  challenge: ChallengeData | null;
  /** Swap in the knot of another day (from the calendar). Resolves false if it failed. */
  onOpenDay: (date: string) => Promise<boolean>;
  /** Swap in a community knot. Resolves false if it failed. */
  onOpenCommunity?: ((knotId: string) => Promise<boolean>) | undefined;
  /** First-launch tutorial round: home layout (known locally for the house) and the exit. */
  tutorial?: { home: Pt[]; onDone: () => void } | undefined;
  /** Knot maker test round: the maker untangles their own drawing once before sending it. */
  makerTest?: { onDone: (moves: number) => void; onExit: () => void; forMod?: boolean } | undefined;
  /** Open the knot maker (approved makers only). */
  onMake?: (() => void) | undefined;
  /** Open the moderator tools (moderators only). */
  onModerate?: (() => void) | undefined;
  /** Start the tutorial again (from Settings). */
  onTutorial?: (() => void) | undefined;
  /** Open the knot library (moderators and judges). */
  onLibrary?: (() => void) | undefined;
  /** A library practice round: unranked, played locally, with a way on to the next drawing. */
  practice?:
    | {
        number: number;
        shelf: Shelf;
        onExit: () => void;
        onNext: () => void;
        onSolved: (r: { moves: number; score: number | null }) => void;
      }
    | undefined;
  /** Settings: unlock the library with the judges' pass code. Resolves the message to show. */
  onJudgeCode?: ((code: string) => Promise<{ ok: boolean; message: string }>) | undefined;
};

export const GameScreen = ({ api, init, challenge, onOpenDay, onOpenCommunity, tutorial, onTutorial, makerTest, onMake, onModerate, onLibrary, practice, onJudgeCode }: GameScreenProps) => {
  // Guided rounds (tutorial, maker test, library practice) hide the daily extras.
  const guided = !!tutorial || !!makerTest || !!practice;
  const knot = init.knot;
  const practiceRef = useRef(practice);
  useEffect(() => {
    practiceRef.current = practice;
  });
  const themeName: ThemeName = preferredTheme();
  const theme = THEMES[themeName];
  const [game, setGame] = useState(() => new KnotGame(knot));
  const [phase, setPhase] = useState<Phase>('intro');
  const [mode, setMode] = useState<Mode>('ranked');
  const [busy, setBusy] = useState(false);
  const [hud, setHud] = useState({ crossings: game.crossings, progress: game.progress, timeLeft: knot.songSeconds });
  const [bump, setBump] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [guessOpen, setGuessOpen] = useState(false);
  const [guessBusy, setGuessBusy] = useState(false);
  const [calledAt, setCalledAt] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const [solve, setSolve] = useState<SolveResponse | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [shared, setShared] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [playingNow, setPlayingNow] = useState(init.playingNow);
  const [reminder, setReminder] = useState(init.user.notifications);
  const [isMember, setIsMember] = useState(init.user.isMember);
  const [boardOpen, setBoardOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [wallOpen, setWallOpen] = useState(false);
  const [opening, setOpening] = useState(false);
  const [songOver, setSongOver] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [patchOn, setPatchOn] = useState(false);
  // Tutorial coaching: 0 = show a drag, 1 = explain snapping, 2 = point at Guess.
  const [coach, setCoach] = useState(0);
  /** One gentle nudge per round when the picture is 30% uncovered (outside the tutorial, which has its own). */
  const [nudge, setNudge] = useState(false);
  const nudged = useRef(false);
  /** A short line when a part of the picture fills in (the first one, then every other). */
  const [shapeNote, setShapeNote] = useState<string | null>(null);
  // Tutorial tour: Purl walks through the screen before the first move.
  const [tourStep, setTourStep] = useState(0);
  const [grabbed, setGrabbed] = useState(false);
  const tokenRef = useRef('');
  const songOverRef = useRef(false);
  /**
   * The round clock (revised 2026-12-07): it starts at the first pin touch, not at Start, and pauses
   * while the guess box or settings are open or the app is hidden. The song timer follows it.
   */
  const clock = useRef<{ started: number | null; pausedSince: number | null; pausedTotal: number }>({ started: null, pausedSince: null, pausedTotal: 0 });
  const songPending = useRef(false);
  const [clockOn, setClockOn] = useState(false);
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden);
  const phaseRef = useRef<Phase>('intro');
  const modeRef = useRef<Mode>('ranked');
  const sentVersion = useRef(-1);
  const inFlight = useRef(false);
  const lastPluck = useRef(0);
  useEffect(() => {
    phaseRef.current = phase;
    modeRef.current = mode;
  }, [phase, mode]);

  useEffect(() => applyTheme(theme, knot.mood), [theme, knot.mood]);
  // Live presence: how many people have this knot open right now.
  useEffect(() => api.watchPresence(knot.id, setPlayingNow), [api, knot.id]);
  useEffect(() => {
    game.setReducedMotion(prefersReducedMotion());
  }, [game]);

  // Local preview only: expose the game for scripted playtests.
  useEffect(() => {
    if (api.isMock) {
      const w = window as unknown as { __unwindGame?: KnotGame; __unwindAudio?: typeof audio };
      w.__unwindGame = game;
      w.__unwindAudio = audio;
    }
  }, [api, game]);

  const say = useCallback((text: string, kind: ToastMsg['kind'] = 'info') => setToast({ id: Date.now(), text, kind }), []);

  // Sync free-pin homes with the server (or mock) while playing.
  const syncLayout = useCallback(async () => {
    if (inFlight.current || phaseRef.current !== 'play' || !tokenRef.current) return;
    if (sentVersion.current === game.layoutVersion) return;
    inFlight.current = true;
    const version = game.layoutVersion;
    try {
      const res = await api.moveBatch({ startToken: tokenRef.current, layout: game.layout(), movesSoFar: game.moves });
      game.applyHomes(res.homes, true);
      sentVersion.current = version;
    } catch {
      // keep playing, retry on the next tick
    } finally {
      inFlight.current = false;
    }
  }, [api, game]);

  useEffect(() => {
    if (phase !== 'play') return;
    const id = setInterval(() => void syncLayout(), 450);
    return () => clearInterval(id);
  }, [phase, syncLayout]);

  /** Ms on the clock: since the first touch, minus paused time. */
  const clockMs = useCallback((): number => {
    const c = clock.current;
    if (c.started === null) return 0;
    const now = performance.now();
    return now - c.started - c.pausedTotal - (c.pausedSince !== null ? now - c.pausedSince : 0);
  }, []);

  const endSong = useCallback(() => {
    if (songOverRef.current) return;
    songOverRef.current = true;
    setSongOver(true);
    audio.stopSong();
    audio.timeout();
    say('Time is up. Keep going, the picture still waits.');
  }, [say]);

  /** First touch of a ranked round: the clock and the song begin. */
  const beginClock = useCallback(() => {
    if (!songPending.current) return;
    songPending.current = false;
    clock.current = { started: performance.now(), pausedSince: null, pausedTotal: 0 };
    setClockOn(true);
    audio.startSong(knot.seed, knot.bpm, knot.songSeconds, endSong);
  }, [knot.seed, knot.bpm, knot.songSeconds, endSong]);

  // The app going to the background pauses the clock too.
  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const paused = phase === 'play' && clockOn && !songOver && (guessOpen || settingsOpen || hidden);
  useEffect(() => {
    const c = clock.current;
    if (c.started === null) return;
    const now = performance.now();
    if (paused && c.pausedSince === null) {
      c.pausedSince = now;
      audio.pauseSong();
    } else if (!paused && c.pausedSince !== null) {
      c.pausedTotal += now - c.pausedSince;
      c.pausedSince = null;
      audio.resumeSong();
    }
  }, [paused]);

  // HUD clock. Runs on the round clock, so it also ends a round when the song cannot play.
  useEffect(() => {
    if (phase !== 'play') return;
    const id = setInterval(() => {
      const left = Math.max(0, knot.songSeconds - clockMs() / 1000);
      if (modeRef.current === 'ranked' && clock.current.started !== null && left <= 0) endSong();
      setHud((h) => ({ ...h, timeLeft: left }));
    }, 250);
    return () => clearInterval(id);
  }, [phase, knot.songSeconds, clockMs, endSong]);

  const finish = useCallback(async () => {
    if (phaseRef.current !== 'play') return;
    phaseRef.current = 'reveal';
    setGuessOpen(false);
    const beat = audio.beatOffsetMs();
    audio.stopSong();
    try {
      const res = await api.solve({
        startToken: tokenRef.current,
        layout: game.layout(),
        moveLog: game.moveLog,
        moves: game.moves,
        finishedInTime: modeRef.current === 'ranked' && !songOverRef.current,
        releaseBeatOffsetMs: modeRef.current === 'ranked' && !songOverRef.current ? beat : null,
        activeMs: Math.round(clockMs()),
      });
      game.startReveal(res.reveal);
      audio.finale();
      audio.duckMusic(0.35);
      setTimeout(() => {
        audio.setMusicSparse(false);
        audio.duckMusic(1, 2);
      }, 4200);
      vibrate(30);
      setSolve(res);
      practiceRef.current?.onSolved({ moves: game.moves, score: res.score?.total ?? null });
      setPhase('reveal');
      setTimeout(() => setShowAnswer(true), game.reducedMotion ? 400 : 2900);
      if (!game.reducedMotion) {
        // The finished embroidery peels off and comes alive.
        setTimeout(() => {
          game.setLifted(performance.now());
          setPatchOn(true);
          audio.correct();
        }, 3500);
      }
      setTimeout(() => setPhase('result'), game.reducedMotion ? 900 : 6400);
    } catch {
      phaseRef.current = 'play';
      say('Could not reach the server. Try one more move.', 'bad');
    }
  }, [api, game, say]);

  // Game events drive sound, haptics and the HUD.
  useEffect(() => {
    const pluckEdges = (id: number, volume: number) => {
      game.edges.forEach(([a, b], i) => {
        if (a !== id && b !== id) return;
        const pa = game.nodes[a]!;
        const pb = game.nodes[b]!;
        const len = Math.hypot(pa.x - pb.x, pa.y - pb.y);
        audio.pluck(audio.degreeForLength(len), {
          volume,
          pan: (pa.x + pb.x - 1) * 0.9,
          // Crossed threads shimmer out of tune; the dragged pin's threads slide into tune as it nears home.
          detuneCents: game.crossing.crossedEdges.has(i) ? 38 : id === game.drag && game.homes[id] ? (1 - game.warmth) * 32 : 0,
        });
      });
    };
    return game.on((e: GameEvent) => {
      switch (e.type) {
        case 'grab':
          beginClock();
          setGrabbed(true);
          vibrate(6);
          pluckEdges(e.id, 0.28);
          break;
        case 'drag': {
          const now = performance.now();
          if (now - lastPluck.current > 140) {
            lastPluck.current = now;
            pluckEdges(e.id, 0.14);
          }
          break;
        }
        case 'peek':
          // First grab of this pin: fetch its home so the warmth guide can work.
          void api
            .peek({ startToken: tokenRef.current, id: e.id })
            .then((h) => game.applyHomes([h]))
            .catch(() => undefined);
          break;
        case 'hot':
          audio.chime();
          vibrate(4);
          break;
        case 'hint':
          // No words: the pin and its home light up gold together, with a friendly chime.
          audio.chime();
          vibrate(6);
          break;
        case 'release':
          audio.thump(95, 0.07);
          void syncLayout();
          break;
        case 'cleared':
          audio.pluck(7 + Math.floor(Math.random() * 3), { volume: 0.42, pan: (e.at.x - 0.5) * 1.6 });
          audio.setProgress(game.progress);
          setHud((h) => ({ ...h, crossings: e.count, progress: game.progress }));
          setBump((b) => b + 1);
          break;
        case 'created':
          audio.pluck(2, { volume: 0.3, detuneCents: 40, pan: (e.at.x - 0.5) * 1.6 });
          audio.setProgress(game.progress);
          setHud((h) => ({ ...h, crossings: e.count, progress: game.progress }));
          break;
        case 'settled':
          setHud((h) => ({ ...h, progress: game.progress }));
          if (e.snapped) setCoach((c) => Math.max(c, 1));
          if (game.progress >= 0.3) setCoach((c) => Math.max(c, 2));
          if (game.progress >= 0.3 && !nudged.current) {
            nudged.current = true;
            setNudge(true);
            setTimeout(() => setNudge(false), 5000);
          }
          audio.setProgress(game.progress);
          if (e.snapped) {
            audio.chime();
            audio.thump(120, 0.08);
            vibrate(8);
          } else audio.chime();
          break;
        case 'locked':
          audio.tap(0.12);
          say('That one is sewn in place.');
          break;
        case 'shape': {
          // A closed part of the picture is complete and fills with satin.
          [0, 2, 4].forEach((d, i) => setTimeout(() => audio.pluck(5 + d, { volume: 0.32 }), i * 90));
          vibrate(12);
          const line =
            e.filled === 1
              ? 'A part of the picture filled in. What could it be?'
              : e.filled === e.total
                ? 'Every part is filled. Last pins!'
                : `${e.filled} of ${e.total} parts filled.`;
          setShapeNote(line);
          setTimeout(() => setShapeNote((n) => (n === line ? null : n)), 4200);
          break;
        }
        case 'solved':
          setHud((h) => ({ ...h, crossings: 0, progress: 1 }));
          void finish();
          break;
      }
    });
  }, [game, finish, syncLayout, say, api, beginClock]);

  const start = async (m: Mode) => {
    if (busy) return;
    setBusy(true);
    audio.unlock(knot.mood);
    audio.tap(0.2);
    try {
      const fresh = phase === 'intro' && m === mode && game.phase === 'intro' ? game : new KnotGame(knot);
      fresh.setReducedMotion(prefersReducedMotion());
      const res = await api.start({ knotId: knot.id, mode: m });
      if (challenge && init.user.username && challenge.from !== init.user.username) void api.acceptChallenge({ from: challenge.from }).catch(() => undefined);
      tokenRef.current = res.startToken;
      nudged.current = false;
      setNudge(false);
      songOverRef.current = false;
      setSongOver(false);
      audio.stopSong();
      clock.current = { started: null, pausedSince: null, pausedTotal: 0 };
      setClockOn(false);
      songPending.current = m === 'ranked';
      sentVersion.current = -1;
      setHearts(res.hearts);
      setCalledAt(null);
      setSolve(null);
      setShowAnswer(false);
      setShared(false);
      setPatchOn(false);
      setMode(m);
      modeRef.current = m;
      if (fresh !== game) setGame(fresh);
      fresh.begin();
      setHud({ crossings: fresh.crossings, progress: fresh.progress, timeLeft: knot.songSeconds });
      audio.startPad();
      audio.setProgress(fresh.progress);
      audio.startMusic(knot.mood, knot.bpm);
      audio.setMusicSparse(true);
      phaseRef.current = 'play';
      if (phase === 'intro') {
        setLeaving(true);
        setTimeout(() => setLeaving(false), 420);
      }
      setPhase('play');
    } catch {
      say('Could not start. Check your connection.', 'bad');
    } finally {
      setBusy(false);
    }
  };

  const submitGuess = async (text: string) => {
    setGuessBusy(true);
    try {
      const res = await api.guess({ startToken: tokenRef.current, text, layout: game.layout() });
      setHearts(res.heartsLeft);
      if (res.result === 'correct') {
        setCalledAt(res.p);
        setGuessOpen(false);
        audio.correct();
        vibrate(20);
        game.addFx({ kind: 'confetti', at: { x: 0.5, y: 0.9 }, born: performance.now(), seed: Math.random() * 999 });
        say(
          modeRef.current === 'ranked'
            ? `Called it at ${Math.round(res.p * 100)}%! +${res.points}`
            : `Yes, ${withArticle(res.answer ?? 'it')}. Now set it free.`,
          'good',
        );
      } else if (res.result === 'close') {
        audio.close();
        say('So close. Think bigger.', 'info');
      } else if (res.result === 'wrong') {
        audio.wrong();
        audio.heartLost();
        vibrate(12);
        say(res.heartsLeft > 0 ? `Not quite. ${res.heartsLeft} left.` : 'Out of guesses. You can still unwind it.', 'bad');
        if (res.heartsLeft <= 0) setGuessOpen(false);
      } else {
        setGuessOpen(false);
      }
    } catch {
      say('That guess did not reach the server. Try again.', 'bad');
    } finally {
      setGuessBusy(false);
    }
  };

  const toggleReminder = async (on: boolean) => {
    audio.tap();
    setReminder(on);
    try {
      const res = await api.setNotifications({ on });
      setReminder(res.on);
      say(res.on ? 'Daily reminder on' : 'Daily reminder off', 'info');
    } catch {
      setReminder(!on);
      say('Could not change the reminder', 'bad');
    }
  };

  const join = async () => {
    audio.tap();
    try {
      await api.subscribe();
      setIsMember(true);
      say(`Joined r/${init.community}`, 'good');
    } catch {
      say('Could not join right now', 'bad');
    }
  };

  /** Reddit's share sheet with a deep link that carries the challenge. */
  const challengeFriend = async () => {
    if (!solve?.score) return;
    audio.tap();
    const data: ChallengeData = {
      type: 'challenge',
      from: init.user.username ?? 'a friend',
      score: solve.score.total,
      calledAtP: solve.score.calledAtP,
      knotId: knot.id,
    };
    const text = `${solve.score.calledAtP !== null ? `I called it at ${Math.round(solve.score.calledAtP * 100)}%` : 'I unwound it'} for ${solve.score.total} points. Can you beat me?`;
    if (api.isMock) {
      // The preview has no Reddit post to link to. Test the challenge card with ?challenge= instead.
      say('Preview: on Reddit this opens the share sheet with a challenge link to this post', 'info');
      return;
    }
    try {
      await showShareSheet({ title: `Unwind No. ${knot.number}`, text, data: JSON.stringify(data) });
    } catch {
      say('Could not open sharing', 'bad');
    }
  };

  /** Reddit's share sheet: the spoiler-free result and a link to this post. */
  const shareResult = async (line: string) => {
    audio.tap();
    if (api.isMock) {
      say('Preview: on Reddit this opens the share sheet with your result', 'info');
      return;
    }
    try {
      await showShareSheet({ title: `Unwind No. ${knot.number}`, text: line });
    } catch {
      say('Could not open sharing', 'bad');
    }
  };

  /** Post the spoiler-free result as a comment by the player, with the result card picture. */
  const postShare = async (): Promise<boolean> => {
    audio.tap();
    try {
      if (api.isMock) {
        await new Promise((r) => setTimeout(r, 300));
        say('Preview only: on Reddit this posts your comment with the picture', 'info');
      } else {
        const r = await api.share({ knotId: knot.id, image: true });
        say(r.already ? 'Already in the comments' : r.withImage ? 'Posted to the comments' : 'Posted to the comments with a link to your card', 'good');
      }
      setShared(true);
      return true;
    } catch {
      say('Could not post right now', 'bad');
      return false;
    }
  };

  /** Open the result card from Reddit's image host, where it can be saved or sent anywhere. */
  const saveCard = async () => {
    audio.tap();
    if (api.isMock) {
      say('Preview: on Reddit this opens your card picture to save', 'info');
      return;
    }
    try {
      const { url } = await api.uploadShareCard(knot.id);
      navigateTo(url);
    } catch {
      say('Could not make the picture right now', 'bad');
    }
  };

  const drawState = useCallback((): DrawState => {
    const ranked = modeRef.current === 'ranked';
    const playing = phaseRef.current === 'play';
    if (!ranked || !playing || songOverRef.current) return { timerFrac: null, timerUrgent: false, beatPhase: 0 };
    // Before the first touch the ring is full and still.
    const dur = knot.songSeconds;
    const left = Math.max(0, dur - clockMs() / 1000);
    return { timerFrac: left / dur, timerUrgent: left < 10, beatPhase: audio.ready && clock.current.started !== null ? audio.beatPhase() : 0 };
  }, [knot.songSeconds, clockMs]);

  const patchAnchor = useCallback((): Anchor | null => {
    const c = document.querySelector<HTMLCanvasElement>('.board canvas');
    if (!c) return null;
    const r = c.getBoundingClientRect();
    const S = r.width;
    const span = S * 0.88;
    return { left: r.left + S / 2 - span / 2, top: r.top + S / 2 - span / 2, span };
  }, []);

  const patchBounds = useCallback((): Bounds => {
    // The patch roams the board area only, so it never covers the panel.
    const r = document.querySelector('.board-wrap')?.getBoundingClientRect();
    if (!r) return { left: 12, top: 60, right: window.innerWidth - 12, bottom: window.innerHeight - 24 };
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  }, []);

  const outlineEdges = useMemo(() => game.edges.filter((_, i) => game.edgeKinds[i] !== 'basting'), [game]);

  // The goal is every pin sewn home, so the HUD counts sewn pins (crossings rise and fall on the way).
  const movable = Math.max(1, knot.scrambled.length - knot.anchors.length);
  const sewnCount = Math.round(hud.progress * movable);
  const ranked = mode === 'ranked';
  const canGuess = phase === 'play' && calledAt === null && hearts > 0;

  const showStart = phase === 'intro' || leaving;
  // The one dot whose move home clears the most crossings: the ghost touch demonstrates it.
  const demo = useMemo(() => {
    if (!tutorial || phase !== 'play') return null;
    const now = game.layout();
    const base = countCrossings(now, game.edges);
    let best: { id: number; gain: number } | null = null;
    now.forEach((_, id) => {
      if (knot.anchors.includes(id)) return;
      const moved = now.map((p, i) => (i === id ? tutorial.home[id]! : p));
      const gain = base - countCrossings(moved, game.edges);
      if (!best || gain > best.gain) best = { id, gain };
    });
    const pick = best as { id: number; gain: number } | null;
    return pick ? { from: now[pick.id]!, to: tutorial.home[pick.id]! } : null;
  }, [tutorial, phase, game, knot.anchors]);
  const coachText = !tutorial
    ? null
    : calledAt !== null
      ? 'Now sew in the last dots to reveal it.'
      : coach === 0
        ? 'Drag a dot. It glows brighter as it nears its home.'
        : coach === 1
          ? 'Drop it close and it sews in. The picture grows stitch by stitch.'
          : 'Know what it is? Guess early for more points.';
  const hint = canGuess && hud.progress >= 0.3;

  return (
    <>
      <div className="table" />
      <div className="grain" />
      <main className={`stage is-${phase}`}>
        <header className="topbar">
          <div className="topbar-left fade-swap" key={phase === 'intro' ? 'brand' : 'knot'}>
            {tutorial && phase !== 'intro' ? (
              <div className="knot-no">
                <small>Tutorial</small>
                <strong>How to play</strong>
              </div>
            ) : practice && phase !== 'intro' ? (
              <div className="knot-no">
                <small>Library</small>
                <strong>No. {practice.number}</strong>
              </div>
            ) : makerTest && phase !== 'intro' ? (
              <div className="knot-no">
                <small>Testing</small>
                <strong>Your knot</strong>
              </div>
            ) : phase === 'intro' ? (
              <Lockup size={26} color="var(--accent)" />
            ) : (
              <div className="knot-no">
                <small>{init.source === 'community' ? 'Community' : mode === 'calm' ? 'Calm' : init.isToday ? 'Daily' : shortDate(knot.date)}</small>
                <strong>{init.source === 'community' ? byName(knot.creator) : `No. ${knot.number}`}</strong>
              </div>
            )}
          </div>
          <div className="topbar-center">
            {phase === 'play' && (
              <span key={bump} className={`pill fade-swap ${bump ? 'is-bump' : ''} ${sewnCount === movable ? 'is-done' : ''}`} aria-label={`${sewnCount} of ${movable} pins sewn, ${hud.crossings} crossings left`}>
                <PinIcon /> {sewnCount}
                <small>/{movable}</small>
              </span>
            )}
          </div>
          <div className="topbar-right">
            {phase === 'play' && ranked ? (
              <span className="hearts fade-swap" aria-label={`${hearts} of 3 guesses left`}>
                {[0, 1, 2].map((i) => (
                  <span key={i} className={`heart ${i >= hearts ? 'is-lost' : ''}`}>
                    <GuessDot size={12} used={i >= hearts} />
                  </span>
                ))}
              </span>
            ) : null}
            {makerTest && phase !== 'reveal' && (
              <button className="btn is-text is-on-bg" onClick={() => (audio.tap(), makerTest.onExit())}>
                Back
              </button>
            )}
            {practice && phase !== 'reveal' && (
              <button className="btn is-text is-on-bg" onClick={() => (audio.tap(), practice.onExit())}>
                Library
              </button>
            )}
            {!guided && onLibrary && init.user.library && phase !== 'play' && phase !== 'reveal' && (
              <button className="icon-btn fade-swap" onClick={() => (audio.swish(), onLibrary())} aria-label="Knot library">
                <LibraryIcon />
              </button>
            )}
            {tutorial && phase === 'play' && (
              <button className="btn is-text is-on-bg" onClick={() => (audio.tap(), tutorial.onDone())}>
                Skip
              </button>
            )}
            {!guided && phase !== 'play' && phase !== 'reveal' && (
              <button className="icon-btn fade-swap" onClick={() => (audio.swish(), setCalendarOpen(true))} aria-label="Past knots">
                <CalendarIcon />
              </button>
            )}
            {!guided && phase !== 'play' && phase !== 'reveal' && (
              <button className="icon-btn fade-swap" onClick={() => (audio.swish(), setBoardOpen(true))} aria-label="Leaderboard">
                <BoardIcon />
              </button>
            )}
            {phase !== 'reveal' && (
              <button className="icon-btn" onClick={() => (audio.swish(), setSettingsOpen(true))} aria-label="Settings">
                <SettingsIcon />
              </button>
            )}
          </div>
        </header>

        <Board
          game={game}
          theme={theme}
          mood={knot.mood}
          interactive={phase === 'play'}
          drawState={drawState}
          label={`Knot number ${knot.number}: ${hud.crossings} crossings left. Drag the pins so no threads cross.`}
        >
        </Board>

        <section className="panel" aria-live="polite">
          {showStart && tutorial && (
            <TutorialStart busy={busy} leaving={leaving} onBegin={() => void start('calm')} onSkip={() => (audio.tap(), tutorial.onDone())} />
          )}
          {showStart && makerTest && (
            <div className={`surface start-card ${leaving ? 'is-leaving' : ''}`} role="region" aria-labelledby="mk-test-title">
              <div className="tut-hello">
                <Mascot mood="wink" size={96} yarn />
                <div>
                  <p className="meta">{makerTest.forMod ? 'Moderator review' : 'Knot maker'}</p>
                  <h1 className="title" id="mk-test-title">
                    {makerTest.forMod ? 'Play-test' : 'Test your knot'}
                  </h1>
                </div>
              </div>
              <p className="body">
                {makerTest.forMod ? 'Untangle it to check it is fair, readable and fun.' : 'Untangle it once yourself. That proves it can be solved before anyone else plays it.'}
              </p>
              <button className="btn is-primary is-wide" disabled={busy} onClick={() => void start('calm')}>
                Start the test
              </button>
            </div>
          )}
          {showStart && practice && (
            <div className={`surface start-card ${leaving ? 'is-leaving' : ''}`} role="region" aria-labelledby="lib-start-title">
              <p className="meta">
                <span>{SHELVES.find((x) => x.id === practice.shelf)?.label ?? 'Library'}</span>
                <span>{levelOf({ home: knot.scrambled, anchors: knot.anchors })}</span>
              </p>
              <div className="card-head">
                <h1 className="title" id="lib-start-title">
                  Library No. {practice.number}
                </h1>
                <Mascot mood="think" size={64} />
              </div>
              <p className="body">A practice round. Guess early for more points. Nothing goes on the leaderboard.</p>
              <button className="btn is-primary is-wide" disabled={busy} onClick={() => void start('ranked')}>
                Start
              </button>
              <button className="btn is-text" disabled={busy} onClick={() => void start('calm')}>
                Play without a timer
              </button>
            </div>
          )}
          {showStart && !guided && (
            <StartCard
              init={init}
              onStart={(m) => void start(m)}
              busy={busy}
              leaving={leaving}
              challenge={challenge}
              playingNow={playingNow}
              reminder={reminder}
              onReminder={(on) => void toggleReminder(on)}
            />
          )}
          {phase === 'reveal' && showAnswer && solve && (
            <div className="reveal-title">
              <p className="answer">{withArticle(solve.reveal.answer)}</p>
            </div>
          )}
          {phase === 'result' && solve && tutorial && <TutorialDone answer={withArticle(solve.reveal.answer)} onDone={tutorial.onDone} />}
          {phase === 'result' && solve && makerTest && (
            <div className="surface result" role="dialog" aria-labelledby="mk-done">
              <div className="card-head">
                <h2 className="title" id="mk-done">
                  It works!
                </h2>
                <Mascot mood="cheer" size={96} yarn />
              </div>
              <p className="body">
                {makerTest.forMod ? `Solved in ${game.moves} moves. Head back to approve or reject it.` : `You untangled your own knot in ${game.moves} moves. It is fair and ready to send.`}
              </p>
              <div className="actions is-single">
                <button className="btn is-primary is-wide" onClick={() => makerTest.onDone(game.moves)}>
                  {makerTest.forMod ? 'Back to the review' : 'Back to the maker'}
                </button>
              </div>
            </div>
          )}
          {phase === 'result' && solve && practice && (
            <div className="surface result" role="dialog" aria-labelledby="lib-done">
              <div className="card-head">
                <div>
                  <p className="meta">Library No. {practice.number}</p>
                  <h2 className="title" id="lib-done">
                    {withArticle(solve.reveal.answer)}
                  </h2>
                </div>
                <Mascot mood="cheer" size={88} yarn />
              </div>
              <p className="body">
                {solve.score
                  ? `${solve.score.total} points. ${solve.score.calledAtP !== null ? `Called it at ${Math.round(solve.score.calledAtP * 100)}%` : 'No guess'}, ${game.moves} moves.`
                  : `Unwound in ${game.moves} moves.`}
              </p>
              <div className="actions">
                <button className="btn is-primary" onClick={() => (audio.swish(), practice.onNext())}>
                  Next drawing
                </button>
                <button className="btn is-secondary" onClick={() => (audio.tap(), practice.onExit())}>
                  Library
                </button>
              </div>
              <button className="btn is-text is-inline-meta" onClick={() => void start('calm')}>
                Play it again
              </button>
            </div>
          )}
          {phase === 'result' && solve && !guided && (
            <ResultCard
              init={init}
              solve={solve}
              shared={shared}
              onShare={() => (audio.swish(), setShareOpen(true))}
              onBoard={() => (audio.swish(), setBoardOpen(true))}
              onCalm={() => void start('calm')}
              challenge={challenge}
              isMember={isMember}
              onJoin={() => void join()}
              onWall={() => (audio.swish(), setWallOpen(true))}
            />
          )}
          {phase === 'play' && !leaving && (
            <div className="play-controls">
              {/* A fixed slot: lines come and go without moving the board under the player's finger. */}
              <div className="coach-slot">
                {coachText && (!tutorial || tourStep >= TOUR.length) && <CoachLine text={coachText} size={52} mood={calledAt !== null ? 'wink' : coach === 0 ? 'idle' : coach === 1 ? 'wow' : 'think'} />}
                {!coachText && !guided && ranked && !clockOn && <CoachLine text="Take a look. The clock starts when you touch a pin." size={52} mood="idle" />}
                {!coachText && shapeNote && <CoachLine text={shapeNote} size={52} mood="wow" />}
                {!coachText && !shapeNote && !guided && nudge && canGuess && <CoachLine text="Know what it is? Guess early for more points." size={52} mood="think" />}
              </div>
              <div className="progress-line" aria-hidden="true">
                <span>{Math.round(hud.progress * 100)}% unwound</span>
                <span className="progress-track">
                  <span className="progress-fill" style={{ width: `${hud.progress * 100}%` }} />
                </span>
                {ranked && !songOver && (
                  <span className={`time with-icon ${paused ? 'is-paused' : ''}`}>
                    <ClockIcon size={14} />
                    {clockOn ? `${Math.ceil(hud.timeLeft)}s` : `${knot.songSeconds}s`}
                  </span>
                )}
              </div>
              {canGuess ? (
                <button className={`btn is-primary is-guess ${hint ? 'is-hint' : ''} ${tutorial && coach >= 2 ? 'is-coached' : ''}`} onClick={() => (audio.swish(), setGuessOpen(true))}>
                  Guess
                </button>
              ) : (
                <p className="hint">{calledAt !== null ? `Called it at ${Math.round(calledAt * 100)}%. Now finish it.` : 'No guesses left. Finish it to see.'}</p>
              )}
            </div>
          )}
        </section>
      </main>

      {demo && coach === 0 && !grabbed && tourStep >= TOUR.length && <GhostTouch from={demo.from} to={demo.to} />}
      {tutorial && phase === 'play' && !leaving && tourStep < TOUR.length && (
        <Spotlight step={TOUR[tourStep]!} index={tourStep} total={TOUR.length} onNext={() => setTourStep((s) => s + 1)} pinAt={knot.anchors[0] !== undefined ? knot.scrambled[knot.anchors[0]]! : null} />
      )}
      {patchOn && solve && (
        <LivingPatch reveal={solve.reveal} edges={outlineEdges} theme={theme} accent={BRAND.ocean} anchor={patchAnchor} bounds={patchBounds} onTap={() => audio.chime()} />
      )}
      {guessOpen && (
        <GuessSheet
          hearts={hearts}
          progress={hud.progress}
          ranked={ranked}
          busy={guessBusy}
          onSubmit={(t) => void submitGuess(t)}
          onClose={() => setGuessOpen(false)}
        />
      )}
      {shareOpen && solve?.score && (
        <ShareSheet api={api} init={init} score={solve.score} isMock={api.isMock} onPost={postShare} onChallenge={() => void challengeFriend()} onShareResult={(line) => void shareResult(line)} onSaveImage={saveCard} onClose={() => setShareOpen(false)} />
      )}
      {boardOpen && <LeaderboardSheet api={api} init={init} onClose={() => setBoardOpen(false)} />}
      {calendarOpen && (
        <CalendarSheet
          api={api}
          current={knot.date}
          busy={opening}
          onClose={() => setCalendarOpen(false)}
          onPickCommunity={(knotId) => {
            if (!onOpenCommunity) return;
            audio.tap();
            setOpening(true);
            void onOpenCommunity(knotId).then((ok) => {
              if (!ok) {
                setOpening(false);
                say('Could not open that knot', 'bad');
              }
            });
          }}
          onPick={(date) => {
            audio.tap();
            setOpening(true);
            void onOpenDay(date).then((ok) => {
              // On success this screen is replaced; on failure stay here and say so.
              if (!ok) {
                setOpening(false);
                say('Could not open that knot', 'bad');
              }
            });
          }}
        />
      )}
      {wallOpen && <WallSheet api={api} knotId={knot.id} onClose={() => setWallOpen(false)} />}
      {settingsOpen && (
        <SettingsSheet
          onClose={() => setSettingsOpen(false)}
          onChange={(p) => {
            audio.tap();
            audio.setMusicOn(p.music);
            game.setReducedMotion(prefersReducedMotion());
          }}
          onModerate={
            guided || !onModerate || !init.user.isMod
              ? undefined
              : () => {
                  setSettingsOpen(false);
                  onModerate();
                }
          }
          onMake={
            guided || !onMake || !init.user.canMake
              ? undefined
              : () => {
                  setSettingsOpen(false);
                  onMake();
                }
          }
          onTutorial={
            guided || !onTutorial
              ? undefined
              : () => {
                  setSettingsOpen(false);
                  onTutorial();
                }
          }
          onLibrary={
            guided || !onLibrary || !init.user.library
              ? undefined
              : () => {
                  setSettingsOpen(false);
                  onLibrary();
                }
          }
          onJudgeCode={guided || !init.user.username || init.user.library ? undefined : onJudgeCode}
        />
      )}
      <Toast toast={toast} />
    </>
  );
};

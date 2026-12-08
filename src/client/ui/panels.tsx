import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ChallengeData, InitResponse, SolveResponse } from '../../shared/api';
import { GUESSES, guessPoints } from '../../shared/scoring';
import { byName, formatDate, pct, withArticle } from './format';
import { Mascot, type MascotMood } from './Mascot';
import { audio } from '../audio/engine';
import { CrowdReplay } from './CrowdReplay';
import { BellIcon, CalendarIcon, CloseIcon, GuessDot, UserIcon } from './icons';
import { prefersReducedMotion } from '../theme/tokens';


// ---------- Small shared pieces ----------

/** Live "N playing now" with a softly pulsing dot. */
export const LiveCount = ({ n }: { n: number }) => (
  <span className="live">
    <span className="live-dot" aria-hidden="true" />
    {n.toLocaleString('en-US')} playing now
  </span>
);

/**
 * The running score under the pin count in a ranked round. It rolls to each new value and brightens
 * briefly when it rises.
 */
export const LiveScore = ({ value, final = false }: { value: number; final?: boolean }) => {
  const [shown, setShown] = useState(value);
  const at = useRef(value);
  // Each rise replays the glow (the key below restarts it).
  const [prev, setPrev] = useState(value);
  const [rises, setRises] = useState(0);
  if (value !== prev) {
    setPrev(value);
    if (value > prev) setRises((r) => r + 1);
  }
  useEffect(() => {
    const from = at.current;
    if (from === value) return;
    const ms = prefersReducedMotion() ? 0 : 520;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = ms ? Math.min(1, (now - t0) / ms) : 1;
      const v = Math.round(from + (value - from) * (1 - Math.pow(1 - k, 3)));
      at.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <span key={rises} className={`live-score ${rises ? 'is-up' : ''}`} aria-label={final ? `${value} points` : `${value} points so far`}>
      <b>{shown.toLocaleString('en-US')}</b> pts
    </span>
  );
};

/** Accessible on/off switch with a short label. */
export const Toggle = ({ on, label, onChange, icon }: { on: boolean; label: string; onChange: (on: boolean) => void; icon?: ReactNode }) => (
  <button className={`toggle ${on ? 'is-on' : ''}`} role="switch" aria-checked={on} onClick={() => onChange(!on)}>
    {icon}
    <span>{label}</span>
    <span className="toggle-track" aria-hidden="true">
      <span className="toggle-knob" />
    </span>
  </button>
);

/** Purl reacts to the round: an early call is a celebration, a lost challenge makes her think. */
const resultMood = (solve: SolveResponse, challenge: ChallengeData | null): MascotMood => {
  const s = solve.score;
  if (!s) return 'happy';
  if (challenge && s.total < challenge.score) return 'think';
  if (s.calledAtP !== null && s.calledAtP <= 0.35) return 'cheer';
  if (s.calledAtP !== null) return 'happy';
  return 'wink';
};

// ---------- Start card ----------

type StartCardProps = {
  init: InitResponse;
  onStart: (mode: 'ranked' | 'calm') => void;
  busy: boolean;
  leaving?: boolean;
  challenge: ChallengeData | null;
  playingNow: number;
  reminder: boolean;
  onReminder: (on: boolean) => void;
};

export const StartCard = ({ init, onStart, busy, leaving = false, challenge, playingNow, reminder, onReminder }: StartCardProps) => {
  const { knot, attempt, user } = init;
  const guest = !user.username;
  const done = attempt?.solved && attempt.mode === 'ranked';
  // The answer was shown in an untimed round: this knot is no longer ranked for this player.
  const seenUntimed = !done && Boolean(attempt?.seen || (attempt?.mode === 'calm' && attempt.solved));
  return (
    <div className={`surface start-card ${leaving ? 'is-leaving' : ''}`} role="region" aria-labelledby="start-title">
      {challenge && (
        <p className="challenge">
          <span className="lb-avatar is-small" aria-hidden="true">
            {challenge.from.charAt(0).toUpperCase()}
          </span>
          <span>
            <b>u/{challenge.from}</b> challenged you. Beat <b>{challenge.score}</b>.
          </span>
        </p>
      )}
      <p className="meta">
        <span className="with-icon">
          <CalendarIcon size={15} /> {formatDate(knot.date)}
        </span>
        <span className="with-icon">
          <UserIcon size={15} /> {byName(knot.creator)}
        </span>
        <LiveCount n={playingNow} />
      </p>
      <div className="card-head">
        <h1 className="title" id="start-title">
          {init.source === 'community' ? 'Community knot' : `Knot No. ${knot.number}`}
        </h1>
        <Mascot mood={done ? 'sleepy' : challenge ? 'wow' : guest ? 'wink' : 'idle'} size={64} />
      </div>
      {guest ? (
        <>
          <p className="body">Untangle the threads and find the hidden picture. Sign in to Reddit to save your score and streak.</p>
          <button className="btn is-primary is-wide" disabled={busy} onClick={() => onStart('calm')}>
            Play
          </button>
        </>
      ) : done && attempt?.score ? (
        <>
          <p className="body">You scored {attempt.score.total} {init.isToday ? 'today' : 'on this knot'}.</p>
          <button className="btn is-primary is-wide" disabled={busy} onClick={() => onStart('calm')}>
            Play again, untimed
          </button>
        </>
      ) : seenUntimed ? (
        <>
          <p className="body">You have seen this picture in an untimed round, so it is not ranked for you. Play it again any time.</p>
          <button className="btn is-primary is-wide" disabled={busy} onClick={() => onStart('calm')}>
            Play again, untimed
          </button>
        </>
      ) : (
        <>
          <p className="body">
            {init.source === 'community'
              ? `Drawn by ${byName(knot.creator)}. Guess early for more points. Your streak stays safe.`
              : init.isToday
                ? 'Untangle the threads. Guess the picture early for more points.'
                : 'A past knot. Guess early for more points. Your streak stays safe.'}
          </p>
          <button className="btn is-primary is-wide" disabled={busy} onClick={() => onStart('ranked')}>
            Start
          </button>
          <button className="btn is-text" disabled={busy} onClick={() => onStart('calm')}>
            Play without a timer
          </button>
        </>
      )}
      {!guest && <Toggle on={reminder} label="Daily reminder" onChange={onReminder} icon={<BellIcon size={16} />} />}
    </div>
  );
};

// ---------- Guess sheet ----------

type GuessSheetProps = {
  hearts: number;
  progress: number;
  ranked: boolean;
  busy: boolean;
  onSubmit: (text: string) => void;
  onClose: () => void;
};

export const GuessSheet = ({ hearts, progress, ranked, busy, onSubmit, onClose }: GuessSheetProps) => {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(t);
  }, []);
  const potential = guessPoints(progress, GUESSES - hearts);
  const submit = () => {
    const v = text.trim();
    if (v && !busy) onSubmit(v);
  };
  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="surface sheet is-guess" role="dialog" aria-labelledby="guess-title">
        <button className="icon-btn sheet-close" aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </button>
        <h2 id="guess-title">What is it?</h2>
        <p className="body is-muted">{ranked ? `Worth up to ${potential} points right now.` : 'Just for fun.'}</p>
        <form
          className="sheet-row"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label htmlFor="guess" className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
            Your guess
          </label>
          <input
            id="guess"
            ref={inputRef}
            className="guess-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
            }}
            placeholder="a lighthouse? a cat?"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={40}
            enterKeyHint="go"
          />
          <button className="btn is-primary" type="submit" disabled={busy || !text.trim()}>
            Guess
          </button>
        </form>
        <div className="sheet-meta">
          <span>{pct(progress)} unwound</span>
          <span className="hearts" aria-label={`${hearts} of 3 guesses left`}>
            {[0, 1, 2].map((i) => (
              <GuessDot key={i} size={12} used={i >= hearts} />
            ))}
          </span>
        </div>
      </div>
    </>
  );
};

// ---------- Result card ----------

const useCountUp = (target: number, ms = 1100, delay = 250): number => {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now() + delay;
    const tick = (now: number) => {
      const k = Math.max(0, Math.min(1, (now - t0) / ms));
      setV(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, delay]);
  return v;
};

/** When today's players called it, in 10% bands. Your band is highlighted; a tick marks the average. */
const CrowdChart = ({ hist, you, avg }: { hist: number[]; you: number | null; avg: number | null }) => {
  const max = Math.max(...hist, 0.01);
  const yours = you === null ? -1 : Math.min(9, Math.floor(you * 10));
  return (
    <figure className="crowd" aria-label={`When Reddit called it${avg !== null ? `, average ${pct(avg)}` : ''}${you !== null ? `, you at ${pct(you)}` : ''}`}>
      <figcaption>
        <span>When Reddit called it</span>
        {avg !== null && <span className="crowd-avg-label">Average {pct(avg)}</span>}
      </figcaption>
      <div className="crowd-bars" aria-hidden="true">
        {hist.map((h, i) => (
          <span key={i} className={i === yours ? 'is-you' : ''} style={{ height: `${Math.max(6, (h / max) * 100)}%`, animationDelay: `${i * 40}ms` }} />
        ))}
        {avg !== null && <i className="crowd-avg" style={{ left: `${avg * 100}%` }} />}
      </div>
      <div className="crowd-axis" aria-hidden="true">
        <span>Early</span>
        {yours >= 0 && (
          <span className="crowd-you" style={{ left: `${(yours + 0.5) * 10}%` }}>
            You
          </span>
        )}
        <span>Late</span>
      </div>
    </figure>
  );
};

/** Tomorrow's knot as a few soft blurred blobs: a promise, never a spoiler. */
export const Silhouette = ({ shapes }: { shapes: { x: number; y: number }[][] }) => (
  <svg className="silhouette" width="30" height="30" viewBox="0 0 1 1" aria-hidden="true">
    <circle cx="0.5" cy="0.5" r="0.5" className="silhouette-disc" />
    {shapes.map((pts, i) => (
      <polygon key={i} points={pts.map((p) => `${p.x},${p.y}`).join(' ')} />
    ))}
  </svg>
);

const useCountdown = (iso: string): string => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const ms = Math.max(0, new Date(iso).getTime() - now);
  const h = Math.floor(ms / 3.6e6);
  const m = Math.floor((ms % 3.6e6) / 6e4);
  const s = Math.floor((ms % 6e4) / 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

type ResultCardProps = {
  init: InitResponse;
  solve: SolveResponse;
  onShare: () => void;
  onCalm: () => void;
  onBoard: () => void;
  shared: boolean;
  challenge: ChallengeData | null;
  isMember: boolean;
  onJoin: () => void;
  onWall: () => void;
};

export const ResultCard = ({ init, solve, onShare, onCalm, onBoard, shared, challenge, isMember, onJoin, onWall }: ResultCardProps) => {
  const score = solve.score;
  const total = useCountUp(score?.total ?? 0);
  // A soft tick as the score climbs, at most every 45 ms.
  const lastTick = useRef(0);
  useEffect(() => {
    if (!score || total <= 0 || total >= score.total) return;
    const now = performance.now();
    if (now - lastTick.current < 45) return;
    lastTick.current = now;
    audio.tick(total / score.total);
  }, [total, score]);
  useEffect(() => {
    if (!solve.newFlair) return;
    const id = window.setTimeout(() => audio.milestone(), 1500);
    return () => window.clearTimeout(id);
  }, [solve.newFlair]);
  const countdown = useCountdown(init.tomorrow.startsAt);
  const summary = score
    ? [score.calledAtP !== null ? `Called it at ${pct(score.calledAtP)}` : 'No guess', `${score.moves} moves`].join('  /  ')
    : 'Untimed, no score';
  // Three short pages instead of one long card: Score, Details (scored rounds only), Crowd.
  const pages = [
    { key: 'score', label: 'Score' },
    ...(score ? [{ key: 'details', label: 'Details' }] : []),
    { key: 'crowd', label: 'Crowd' },
  ];
  const [page, setPage] = useState(0);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const goTo = (i: number) => {
    if (i < 0 || i >= pages.length || i === page) return;
    audio.tap(0.12);
    setPage(i);
  };
  // The pages sit on top of each other (no scrolling); a horizontal swipe changes page.
  const onSwipeStart = (e: { clientX: number; clientY: number }) => (swipe.current = { x: e.clientX, y: e.clientY });
  const onSwipeEnd = (e: { clientX: number; clientY: number }) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(e.clientY - s.y) * 1.5) goTo(page + (dx < 0 ? 1 : -1));
  };
  return (
    <div className="surface result" role="dialog" aria-labelledby="result-title">
      <div className="result-tabs" role="tablist" aria-label="Result">
        {pages.map((pg, i) => (
          <button key={pg.key} role="tab" aria-selected={page === i} className={page === i ? 'is-on' : ''} onClick={() => goTo(i)}>
            {pg.label}
          </button>
        ))}
      </div>
      <div className="result-pages" onPointerDown={onSwipeStart} onPointerUp={onSwipeEnd}>
        <section className={`result-page ${page === 0 ? 'is-on' : ''}`} aria-label="Score" aria-hidden={page !== 0}>
          <p className="meta">
            Knot No. {init.knot.number} <span aria-hidden="true">/</span> {withArticle(solve.reveal.answer)} <span aria-hidden="true">/</span> by {byName(init.knot.creator)}
          </p>
          <div className="card-head">
            {score ? (
              <h2 className="score" id="result-title" aria-label={`${score.total} points`}>
                {total}
                <span>points</span>
              </h2>
            ) : (
              <h2 className="title" id="result-title">
                {withArticle(solve.reveal.answer)}
              </h2>
            )}
            <Mascot mood={resultMood(solve, challenge)} size={84} yarn />
          </div>
          <p className="body">{summary}</p>
          {challenge && score ? (
            <p className={`h2h ${score.total >= challenge.score ? 'is-win' : ''}`}>
              {score.total >= challenge.score
                ? `You beat u/${challenge.from} by ${score.total - challenge.score}.`
                : `u/${challenge.from} wins by ${challenge.score - score.total}. Rematch tomorrow?`}
            </p>
          ) : (
            solve.percentile !== null && solve.percentile > 0 && <p className="body is-muted">Better than {pct(solve.percentile)} of today's players.</p>
          )}
          {solve.newFlair && <p className="flair">New flair: {solve.newFlair}</p>}
        </section>
        {score && (
          <section className={`result-page ${page === 1 ? 'is-on' : ''}`} aria-label="Details" aria-hidden={page !== 1}>
            <p className="page-title">How you scored</p>
            <dl className="breakdown">
              <div>
                <dt>Guess</dt>
                <dd>{score.guess}</dd>
              </div>
              <div>
                <dt>In time</dt>
                <dd>{score.untangle}</dd>
              </div>
              <div>
                <dt>Moves (par {score.parMoves})</dt>
                <dd>{score.par}</dd>
              </div>
              <div>
                <dt>On the beat</dt>
                <dd>{score.onBeat}</dd>
              </div>
            </dl>
            {/* Only once someone has called it: an empty chart says nothing. */}
            {solve.guessHistogram.length === 10 && solve.guessHistogram.some((h) => h > 0) && <CrowdChart hist={solve.guessHistogram} you={score.calledAtP} avg={solve.crowdAvgGuessP} />}
          </section>
        )}
        <section className={`result-page ${page === pages.length - 1 ? 'is-on' : ''}`} aria-label="Crowd" aria-hidden={page !== pages.length - 1}>
          <p className="page-title">Today's crowd</p>
          {solve.crowdHeat && page === pages.length - 1 && <CrowdReplay heat={solve.crowdHeat} px={108} />}
          {!solve.crowdHeat && !solve.topWrongGuess && (
            <p className="body is-muted">You are among the first to unwind this knot. The crowd fills in here as more people play.</p>
          )}
          {solve.topWrongGuess && (
            <button className="wall-teaser" onClick={onWall}>
              <span className="wall-teaser-text">
                <small>Top wrong guess</small>
                <b>"{solve.topWrongGuess.guess}"</b>
              </span>
              <span className="wall-teaser-go">See the wall</span>
            </button>
          )}
        </section>
      </div>

      <div className="actions">
        {score && (
          <button className="btn is-primary" onClick={onShare}>
            {shared ? 'Shared' : 'Share'}
          </button>
        )}
        <button className="btn is-secondary" onClick={onBoard}>
          Leaderboard
        </button>
      </div>
      {!isMember && init.user.username && (
        <button className="btn is-text join" onClick={onJoin}>
          Join r/{init.community} for tomorrow's knot
        </button>
      )}
      <p className="meta is-center">
        <span className="with-icon tomorrow">
          <Silhouette shapes={init.tomorrow.silhouette} />
          Tomorrow by {byName(init.tomorrow.creator)} in {countdown}
        </span>
        <button className="btn is-text is-inline-meta" onClick={onCalm}>
          Play again, untimed
        </button>
      </p>
    </div>
  );
};

// ---------- Toast ----------

export type ToastMsg = { id: number; text: string; kind: 'good' | 'bad' | 'info' };

export const Toast = ({ toast }: { toast: ToastMsg | null }) =>
  toast ? (
    <div key={toast.id} className={`toast ${toast.kind === 'good' ? 'is-good' : toast.kind === 'bad' ? 'is-bad' : ''}`} role="status" aria-live="polite">
      {toast.text}
    </div>
  ) : null;

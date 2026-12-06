import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ChallengeData, InitResponse, SolveResponse } from '../../shared/api';
import { formatDate, pct, withArticle } from './format';
import { Mascot, type MascotMood } from './Mascot';
import { audio } from '../audio/engine';
import { BellIcon, CalendarIcon, ClockIcon, CloseIcon, GuessDot, UserIcon } from './icons';


// ---------- Small shared pieces ----------

/** Live "N playing now" with a softly pulsing dot. */
export const LiveCount = ({ n }: { n: number }) => (
  <span className="live">
    <span className="live-dot" aria-hidden="true" />
    {n.toLocaleString('en-US')} playing now
  </span>
);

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
          <UserIcon size={15} /> u/{knot.creator}
        </span>
        <LiveCount n={playingNow} />
      </p>
      <div className="card-head">
        <h1 className="title" id="start-title">
          Knot No. {knot.number}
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
      ) : (
        <>
          <p className="body">
            {init.isToday ? 'Untangle the threads. Guess the picture early for more points.' : 'A past knot. Guess early for more points. Your streak stays safe.'}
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
  const potential = Math.round(600 * Math.pow(1 - progress, 1.2));
  const submit = () => {
    const v = text.trim();
    if (v && !busy) onSubmit(v);
  };
  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="surface sheet" role="dialog" aria-labelledby="guess-title">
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
};

export const ResultCard = ({ init, solve, onShare, onCalm, onBoard, shared, challenge, isMember, onJoin }: ResultCardProps) => {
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
  const [open, setOpen] = useState(false);
  const summary = score
    ? [score.calledAtP !== null ? `Called it at ${pct(score.calledAtP)}` : 'No guess', `${score.moves} moves`].join('  /  ')
    : 'Untimed, no score';
  return (
    <div className="surface result" role="dialog" aria-labelledby="result-title">
      <p className="meta">
        Knot No. {init.knot.number} <span aria-hidden="true">/</span> {withArticle(solve.reveal.answer)} <span aria-hidden="true">/</span> by u/{init.knot.creator}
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
        <Mascot mood={resultMood(solve, challenge)} size={72} yarn />
      </div>
      <p className="body">{summary}</p>
      {challenge && score ? (
        <p className={`h2h ${score.total >= challenge.score ? 'is-win' : ''}`}>
          {score.total >= challenge.score
            ? `You beat u/${challenge.from} by ${score.total - challenge.score}.`
            : `u/${challenge.from} wins by ${challenge.score - score.total}. Rematch tomorrow?`}
        </p>
      ) : (
        solve.percentile !== null && <p className="body is-muted">Better than {pct(solve.percentile)} of today's players.</p>
      )}
      {solve.newFlair && <p className="flair">New flair: {solve.newFlair}</p>}

      {score && (
        <>
          <button className="btn is-text is-start" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Hide breakdown' : 'See breakdown'}
          </button>
          {open && (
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
          )}
        </>
      )}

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
        <span className="with-icon">
          <ClockIcon size={15} /> Next knot in {countdown}
        </span>
        <span aria-hidden="true">/</span>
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

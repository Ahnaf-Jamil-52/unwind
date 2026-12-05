import { useEffect, useRef, useState } from 'react';
import type { InitResponse, SolveResponse } from '../../shared/api';
import { formatDate, pct, withArticle } from './format';
import { BoardIcon, CalendarIcon, ClockIcon, CloseIcon, GuessDot, PlayIcon, RefreshIcon, ShareIcon, UserIcon } from './icons';


// ---------- Start card ----------

type StartCardProps = {
  init: InitResponse;
  onStart: (mode: 'ranked' | 'calm') => void;
  busy: boolean;
  leaving?: boolean;
};

export const StartCard = ({ init, onStart, busy, leaving = false }: StartCardProps) => {
  const { knot, attempt } = init;
  const done = attempt?.solved && attempt.mode === 'ranked';
  return (
    <div className={`surface start-card ${leaving ? 'is-leaving' : ''}`} role="region" aria-labelledby="start-title">
      <p className="meta">
        <span className="with-icon">
          <CalendarIcon size={15} /> {formatDate(knot.date)}
        </span>
        <span className="with-icon">
          <UserIcon size={15} /> u/{knot.creator}
        </span>
      </p>
      <h1 className="title" id="start-title">
        Knot No. {knot.number}
      </h1>
      {done && attempt?.score ? (
        <>
          <p className="body">You scored {attempt.score.total} today.</p>
          <button className="btn is-primary is-wide" disabled={busy} onClick={() => onStart('calm')}>
            <RefreshIcon />
            Play again, untimed
          </button>
        </>
      ) : (
        <>
          <p className="body">Untangle the threads. Guess the picture early for more points.</p>
          <button className="btn is-primary is-wide" disabled={busy} onClick={() => onStart('ranked')}>
            <PlayIcon />
            Start
          </button>
          <button className="btn is-text" disabled={busy} onClick={() => onStart('calm')}>
            <ClockIcon size={16} />
            Play without a timer
          </button>
        </>
      )}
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
};

export const ResultCard = ({ init, solve, onShare, onCalm, onBoard, shared }: ResultCardProps) => {
  const score = solve.score;
  const total = useCountUp(score?.total ?? 0);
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
      <p className="body">{summary}</p>
      {solve.percentile !== null && <p className="body is-muted">Better than {pct(solve.percentile)} of today's players.</p>}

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
            <ShareIcon size={18} />
            {shared ? 'Shared' : 'Share'}
          </button>
        )}
        <button className="btn is-secondary" onClick={onBoard}>
          <BoardIcon size={18} />
          Leaderboard
        </button>
      </div>
      <p className="meta is-center">
        <span className="with-icon">
          <ClockIcon size={15} /> Next knot in {countdown}
        </span>
        <span aria-hidden="true">/</span>
        <button className="btn is-text is-inline-meta" onClick={onCalm}>
          <RefreshIcon size={15} />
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

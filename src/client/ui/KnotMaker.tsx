// Knot maker: an approved community member draws a picture as dots and threads, names it,
// solves it once to prove it is fair, and sends it to the moderators. Purl guides each step.
// Rules and the generator live in src/shared/maker.ts so the server validates the same way.

import { useMemo, useRef, useState, type PointerEvent } from 'react';
import type { Mood, RefineRequest, RefineResponse } from '../../shared/api';
import type { Edge, Pt } from '../../shared/geometry';
import {
  MAKER_LIMITS,
  buildKnot,
  detailProblems,
  drawingProblems,
  threadCrosses,
  threadGrazesDot,
  type BuiltKnot,
  type KnotDraft,
  type KnotMotion,
} from '../../shared/maker';
import { audio } from '../audio/engine';
import { CloseIcon } from './icons';
import { Mascot, type MascotMood } from './Mascot';

type Step = 'draw' | 'details' | 'polish' | 'test' | 'sent';
const STEPS: { key: Step; label: string }[] = [
  { key: 'draw', label: 'Draw' },
  { key: 'details', label: 'Details' },
  { key: 'polish', label: 'Polish' },
  { key: 'test', label: 'Test' },
  { key: 'sent', label: 'Send' },
];
const MOODS: { key: Mood; label: string }[] = [
  { key: 'dawn', label: 'Morning' },
  { key: 'rain', label: 'Rain' },
  { key: 'tide', label: 'Tide' },
  { key: 'ember', label: 'Ember' },
  { key: 'night', label: 'Night' },
];
const MOTIONS: { key: KnotMotion; label: string }[] = [
  { key: 'swim', label: 'Swims' },
  { key: 'fly', label: 'Flies' },
  { key: 'float', label: 'Floats' },
  { key: 'soar', label: 'Soars' },
];

type Props = {
  hidden: boolean;
  /** Moves of the maker's own successful test solve, or null if not yet solved. */
  solvedMoves: number | null;
  onClose: () => void;
  onTest: (knot: BuiltKnot) => void;
  onSubmit: (
    draft: KnotDraft,
    moves: number
  ) => Promise<{ queuePosition: number } | null>;
  /** Polish the drawing and fill in the answer words (server: model or built-in). */
  onPolish: (req: RefineRequest) => Promise<RefineResponse | null>;
};

export const KnotMaker = ({
  hidden,
  solvedMoves,
  onClose,
  onTest,
  onSubmit,
  onPolish,
}: Props) => {
  const [step, setStep] = useState<Step>('draw');
  const [home, setHome] = useState<Pt[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [history, setHistory] = useState<('dot' | 'edge')[]>([]);
  const [tie, setTie] = useState<{
    from: number;
    to: Pt;
    target: number;
    bad: string | null;
  } | null>(null);
  const [shake, setShake] = useState<{ a: Pt; b: Pt; at: number } | null>(null);
  const [warn, setWarn] = useState<string | null>(null);
  const [clearArmed, setClearArmed] = useState(false);
  const [answer, setAnswer] = useState('');
  const [mood, setMood] = useState<Mood>('dawn');
  const [motion, setMotion] = useState<KnotMotion>('float');
  const [sending, setSending] = useState(false);
  const [queue, setQueue] = useState<number | null>(null);
  // Polish: the tidied layout and the words filled in for the maker (they never type them).
  const [polished, setPolished] = useState<RefineResponse | null>(null);
  const [polishing, setPolishing] = useState(false);
  const [morph, setMorph] = useState(1);
  const svgRef = useRef<SVGSVGElement>(null);

  const problems = useMemo(() => drawingProblems(home, edges), [home, edges]);
  const draft: KnotDraft = {
    home: polished?.home ?? home,
    edges,
    answer: answer.trim().toLowerCase(),
    aliases: polished?.aliases ?? [],
    close: polished?.close ?? [],
    mood,
    motion,
  };
  const detailIssues = detailProblems(draft);
  const stepIndex = STEPS.findIndex((s) => s.key === step);

  const runPolish = async () => {
    audio.swish();
    setStep('polish');
    setPolishing(true);
    setPolished(null);
    const res = await onPolish({
      answer: answer.trim().toLowerCase(),
      home,
      edges,
    });
    setPolishing(false);
    if (!res)
      return setWarn(
        'Could not polish right now. Your drawing is kept as it is.'
      );
    setPolished(res);
    audio.chime();
    // Morph from the maker's drawing to the polished one.
    const t0 = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 1100);
      setMorph(1 - Math.pow(1 - k, 3));
      if (k < 1) requestAnimationFrame(tick);
    };
    setMorph(0);
    requestAnimationFrame(tick);
  };

  // ---- drawing ----
  const toBoard = (e: PointerEvent<SVGSVGElement>): Pt => {
    const r = svgRef.current!.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) / r.width,
      y: (e.clientY - r.top) / r.height,
    };
  };
  /** Board units for a size in CSS px, so finger targets stay at least that big on any screen. */
  const px = (n: number) =>
    n / Math.max(1, svgRef.current?.getBoundingClientRect().width ?? 300);
  const nearest = (p: Pt, within: number) => {
    let best = -1;
    let bd = within;
    home.forEach((q, i) => {
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  };
  const tieProblem = (a: number, b: number): string | null => {
    if (a === b) return null;
    if (edges.some(([c, d]) => (c === a && d === b) || (c === b && d === a)))
      return 'Those two are already tied.';
    if (
      Math.hypot(home[a]!.x - home[b]!.x, home[a]!.y - home[b]!.y) <
      MAKER_LIMITS.minThread
    )
      return 'That thread is too short.';
    if (threadCrosses(home, edges, a, b))
      return 'That thread would cross another.';
    if (threadGrazesDot(home, a, b))
      return 'That thread runs over another dot.';
    return null;
  };
  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    const p = toBoard(e);
    setClearArmed(false);
    const hit = nearest(p, Math.max(0.045, px(24)));
    if (hit >= 0) {
      svgRef.current!.setPointerCapture(e.pointerId);
      setTie({ from: hit, to: p, target: -1, bad: null });
      audio.tap(0.12);
      return;
    }
    const fromCentre = Math.hypot(p.x - 0.5, p.y - 0.5);
    if (fromCentre > MAKER_LIMITS.radius)
      return setWarn('Keep dots inside the dashed circle.');
    if (home.length >= MAKER_LIMITS.maxDots)
      return setWarn(
        `That is the most dots a knot can have (${MAKER_LIMITS.maxDots}).`
      );
    if (nearest(p, MAKER_LIMITS.minDotGap) >= 0)
      return setWarn('Too close to another dot.');
    setHome((h) => [...h, p]);
    setHistory((h) => [...h, 'dot']);
    setWarn(null);
    audio.pluck(4 + (home.length % 5), { volume: 0.3 });
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!tie) return;
    const p = toBoard(e);
    const target = nearest(p, Math.max(0.05, px(26)));
    setTie({
      ...tie,
      to: p,
      target: target === tie.from ? -1 : target,
      bad:
        target >= 0 && target !== tie.from
          ? tieProblem(tie.from, target)
          : null,
    });
  };
  const onUp = () => {
    if (!tie) return;
    const { from, target, bad } = tie;
    setTie(null);
    if (target < 0) return;
    if (bad) {
      setShake({ a: home[from]!, b: home[target]!, at: Date.now() });
      setWarn(bad);
      audio.wrong();
      window.setTimeout(() => setShake(null), 450);
      return;
    }
    setEdges((es) => [...es, [from, target]]);
    setHistory((h) => [...h, 'edge']);
    setWarn(null);
    audio.chime();
  };
  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    audio.tap(0.14);
    setHistory((h) => h.slice(0, -1));
    if (last === 'edge') setEdges((es) => es.slice(0, -1));
    else setHome((h) => h.slice(0, -1));
    setWarn(null);
  };
  const clear = () => {
    if (!clearArmed) {
      setClearArmed(true);
      return;
    }
    setHome([]);
    setEdges([]);
    setHistory([]);
    setClearArmed(false);
    setWarn(null);
  };

  // ---- Purl's guidance ----
  const coach: { text: string; mood: MascotMood } =
    step === 'draw'
      ? warn
        ? { text: warn, mood: 'think' }
        : home.length === 0
          ? {
              text: 'Tap the fabric to place dots where your picture has corners.',
              mood: 'happy',
            }
          : edges.length === 0
            ? {
                text: 'Now drag from one dot to another to tie a thread.',
                mood: 'idle',
              }
            : problems.length
              ? { text: problems[0]!, mood: 'idle' }
              : {
                  text: 'Lovely! When it looks right, tell me what it is.',
                  mood: 'cheer',
                }
      : step === 'details'
        ? {
            text: 'What did you draw? I will tidy it and think of the other words people might guess.',
            mood: 'think',
          }
        : step === 'polish'
          ? polishing
            ? { text: 'Let me tidy that up for you...', mood: 'think' }
            : {
                text: 'All neat! I also filled in other answers and close guesses.',
                mood: 'cheer',
              }
          : step === 'test'
            ? solvedMoves !== null
              ? {
                  text: `You solved it in ${solvedMoves} moves. It is fair! Send it to the moderators?`,
                  mood: 'cheer',
                }
              : {
                  text: 'Untangle your own knot once. That proves it can be solved.',
                  mood: 'wink',
                }
            : { text: 'Sent! The moderators will take a look.', mood: 'cheer' };

  const send = async () => {
    if (solvedMoves === null || sending) return;
    setSending(true);
    const res = await onSubmit(draft, solvedMoves);
    setSending(false);
    if (res) {
      setQueue(res.queuePosition);
      setStep('sent');
      audio.milestone();
    }
  };

  const drawing = (small = false, pts: Pt[] = home) => (
    <>
      <circle cx="0.5" cy="0.5" r="0.48" className="mk-fabric" />
      {!small && (
        <circle
          cx="0.5"
          cy="0.5"
          r={MAKER_LIMITS.radius}
          className="mk-limit"
        />
      )}
      {edges.map(([a, b], i) => (
        <line
          key={i}
          x1={pts[a]!.x}
          y1={pts[a]!.y}
          x2={pts[b]!.x}
          y2={pts[b]!.y}
          className="mk-thread"
        />
      ))}
      {pts.map((p, i) => (
        <g key={i}>
          <circle
            cx={p.x}
            cy={p.y}
            r={small ? 0.026 : 0.022}
            className={`mk-dot ${tie && (tie.from === i || tie.target === i) ? 'is-active' : ''}`}
          />
          <circle
            cx={p.x - 0.007}
            cy={p.y - 0.007}
            r={0.006}
            fill="rgba(255,255,255,0.7)"
          />
        </g>
      ))}
    </>
  );

  return (
    <div
      className="maker"
      hidden={hidden}
      role="dialog"
      aria-label="Knot maker"
    >
      <header className="maker-head">
        <div>
          <small>Knot maker</small>
          <strong>{STEPS[stepIndex]?.label}</strong>
        </div>
        <div className="maker-steps" aria-hidden="true">
          {STEPS.map((s, i) => (
            <i
              key={s.key}
              className={
                i === stepIndex ? 'is-on' : i < stepIndex ? 'is-done' : ''
              }
            />
          ))}
        </div>
        <button
          className="icon-btn"
          aria-label="Close the knot maker"
          onClick={onClose}
        >
          <CloseIcon />
        </button>
      </header>

      <div className="coach-row maker-coach" role="status">
        <Mascot mood={coach.mood} size={76} />
        <p key={coach.text} className="coach-bubble fade-swap">
          {coach.text}
        </p>
      </div>

      {step === 'draw' && (
        <section className="maker-body is-draw">
          <svg
            ref={svgRef}
            className="mk-board"
            viewBox="0 0 1 1"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={() => setTie(null)}
            role="img"
            aria-label={`Drawing: ${home.length} dots, ${edges.length} threads`}
          >
            {drawing()}
            {tie && (
              <line
                x1={home[tie.from]!.x}
                y1={home[tie.from]!.y}
                x2={tie.to.x}
                y2={tie.to.y}
                className={`mk-tie ${tie.bad ? 'is-bad' : ''}`}
              />
            )}
            {shake && (
              <line
                key={shake.at}
                x1={shake.a.x}
                y1={shake.a.y}
                x2={shake.b.x}
                y2={shake.b.y}
                className="mk-tie is-bad is-shake"
              />
            )}
          </svg>
          <div className="maker-side">
            <div className="maker-tools">
              <span className="maker-count">
                {home.length} dots <span aria-hidden="true">/</span>{' '}
                {edges.length} threads
              </span>
              <button
                className="btn is-secondary"
                onClick={undo}
                disabled={history.length === 0}
              >
                Undo
              </button>
              <button
                className="btn is-text"
                onClick={clear}
                disabled={home.length === 0}
              >
                {clearArmed ? 'Tap to clear' : 'Clear'}
              </button>
            </div>
            <button
              className="btn is-primary is-wide"
              disabled={problems.length > 0}
              onClick={() => (audio.swish(), setStep('details'))}
            >
              Next
            </button>
          </div>
        </section>
      )}

      {step === 'details' && (
        <section className="maker-body maker-form">
          <svg className="mk-thumb" viewBox="0 0 1 1" aria-hidden="true">
            {drawing(true)}
          </svg>
          <label className="field">
            <span>What is it?</span>
            <input
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="a teapot"
              maxLength={24}
              autoComplete="off"
            />
          </label>
          <div className="field">
            <span>Music mood</span>
            <div className="chips">
              {MOODS.map((m) => (
                <button
                  key={m.key}
                  className={mood === m.key ? 'is-on' : ''}
                  onClick={() => setMood(m.key)}
                  aria-pressed={mood === m.key}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <span>After the reveal it</span>
            <div className="chips">
              {MOTIONS.map((m) => (
                <button
                  key={m.key}
                  className={motion === m.key ? 'is-on' : ''}
                  onClick={() => setMotion(m.key)}
                  aria-pressed={motion === m.key}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          {detailIssues.length > 0 && answer.length > 0 && (
            <p className="maker-issue">{detailIssues[0]}</p>
          )}
          <div className="actions">
            <button
              className="btn is-secondary"
              onClick={() => setStep('draw')}
            >
              Back
            </button>
            <button
              className="btn is-primary"
              disabled={detailIssues.length > 0}
              onClick={() => void runPolish()}
            >
              Next
            </button>
          </div>
        </section>
      )}

      {step === 'polish' && (
        <section className="maker-body is-polish">
          <svg
            className="mk-thumb is-large"
            viewBox="0 0 1 1"
            aria-hidden="true"
          >
            {drawing(
              true,
              polished
                ? home.map((p, i) => ({
                    x: p.x + (polished.home[i]!.x - p.x) * morph,
                    y: p.y + (polished.home[i]!.y - p.y) * morph,
                  }))
                : home
            )}
          </svg>
          {polishing && <p className="maker-summary">Tidying your drawing</p>}
          {polished && (
            <div className="maker-words">
              <div>
                <small>People can also answer</small>
                <div className="chips is-static">
                  {polished.aliases.length ? (
                    polished.aliases.map((w) => <span key={w}>{w}</span>)
                  ) : (
                    <span>{draft.answer}</span>
                  )}
                </div>
              </div>
              {polished.close.length > 0 && (
                <div>
                  <small>Close guesses (shown as so close)</small>
                  <div className="chips is-static">
                    {polished.close.map((w) => (
                      <span key={w}>{w}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="actions">
            <button
              className="btn is-secondary"
              onClick={() => (setPolished(null), setStep('draw'))}
            >
              Edit drawing
            </button>
            <button
              className="btn is-primary"
              disabled={!polished}
              onClick={() => (audio.swish(), setStep('test'))}
            >
              Looks good
            </button>
          </div>
        </section>
      )}

      {step === 'test' && (
        <section className="maker-body">
          <svg
            className="mk-thumb is-large"
            viewBox="0 0 1 1"
            aria-hidden="true"
          >
            {drawing(true)}
          </svg>
          <p className="maker-summary">
            <b>{draft.answer}</b> <span aria-hidden="true">/</span>{' '}
            {home.length} dots <span aria-hidden="true">/</span>{' '}
            {MOODS.find((m) => m.key === mood)?.label}
          </p>
          <div className="actions">
            <button
              className={`btn ${solvedMoves === null ? 'is-primary' : 'is-secondary'}`}
              onClick={() => onTest(buildKnot(draft))}
            >
              {solvedMoves === null ? 'Test my knot' : 'Test again'}
            </button>
            <button
              className="btn is-primary"
              disabled={solvedMoves === null || sending}
              onClick={() => void send()}
            >
              {sending ? 'Sending' : 'Send it'}
            </button>
          </div>
          <button className="btn is-text" onClick={() => setStep('polish')}>
            Back
          </button>
        </section>
      )}

      {step === 'sent' && (
        <section className="maker-body maker-sent">
          <svg
            className="mk-thumb is-large"
            viewBox="0 0 1 1"
            aria-hidden="true"
          >
            {drawing(true)}
          </svg>
          <p className="body">
            Your <b>{draft.answer}</b> is in the moderators' queue
            {queue ? ` (number ${queue})` : ''}. If they approve it, it joins
            the daily knots with your name on it.
          </p>
          <button className="btn is-primary is-wide" onClick={onClose}>
            Done
          </button>
        </section>
      )}
    </div>
  );
};

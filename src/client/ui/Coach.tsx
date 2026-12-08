// First-launch coaching: a ghost touch that shows one drag, and the cards around the tutorial round.

import { useEffect, useState, type CSSProperties } from 'react';
import { audio } from '../audio/engine';
import type { Pt } from '../../shared/geometry';
import { Mascot, type MascotMood } from './Mascot';

/** Board coordinates (0..1) to screen pixels, matching the renderer's fabric disc. */
const toScreen = (r: DOMRect, p: Pt) => {
  const fr = r.width * 0.44;
  return { x: r.left + r.width / 2 + (p.x - 0.5) * 2 * fr, y: r.top + r.height / 2 + (p.y - 0.5) * 2 * fr };
};

/** A soft fingertip that presses a dot, drags it home and lifts, on a loop. Decorative. */
export const GhostTouch = ({ from, to }: { from: Pt; to: Pt }) => {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    const read = () => {
      const c = document.querySelector('.board canvas');
      if (c) setRect(c.getBoundingClientRect());
    };
    const raf = requestAnimationFrame(read);
    const late = window.setTimeout(read, 600); // after the board settles into its final size
    window.addEventListener('resize', read);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(late);
      window.removeEventListener('resize', read);
    };
  }, []);
  if (!rect) return null;
  const a = toScreen(rect, from);
  const b = toScreen(rect, to);
  const style = { '--x0': `${a.x}px`, '--y0': `${a.y}px`, '--x1': `${b.x}px`, '--y1': `${b.y}px` } as CSSProperties;
  return <div className="ghost-touch" style={style} aria-hidden="true" />;
};

type TutorialStartProps = { onBegin: () => void; onSkip: () => void; busy: boolean; leaving: boolean };

export const TutorialStart = ({ onBegin, onSkip, busy, leaving }: TutorialStartProps) => (
  <div className={`surface start-card ${leaving ? 'is-leaving' : ''}`} role="region" aria-labelledby="tut-title">
    <div className="tut-hello">
      <Mascot mood="happy" size={112} yarn label="Purl, your guide" />
      <div>
        <p className="meta">How to play</p>
        <h1 className="title" id="tut-title">
          Hi, I'm Purl!
        </h1>
      </div>
    </div>
    <p className="body">I'll be your guide. Let me show you around, it takes about 30 seconds.</p>
    <button className="btn is-primary is-wide" disabled={busy} onClick={onBegin}>
      Show me
    </button>
    <button className="btn is-text" onClick={onSkip}>
      Skip
    </button>
  </div>
);

export const TutorialDone = ({ answer, onDone }: { answer: string; onDone: () => void }) => (
  <div className="surface result" role="dialog" aria-labelledby="tut-done">
    <p className="meta">You found {answer}</p>
    <div className="card-head">
      <h2 className="title" id="tut-done">
        That is the game.
      </h2>
      <Mascot mood="cheer" size={96} yarn />
    </div>
    <p className="body">A new knot every day. Guess the picture early for more points, and finish before the song ends.</p>
    <div className="actions is-single">
      <button className="btn is-primary is-wide" onClick={onDone}>
        Play today's knot
      </button>
    </div>
  </div>
);

/** Purl says the coach line in a speech bubble; her face follows the step. */
export const CoachLine = ({ text, mood, size = 72 }: { text: string; mood: MascotMood; size?: number }) => (
  <div className="coach-row" role="status">
    <Mascot mood={mood} size={size} />
    <p key={text} className="coach-bubble fade-swap">
      {text}
    </p>
  </div>
);

// ---------- Spotlight tour ----------

export type TourStep = { target: string; text: string; mood: MascotMood };

/** The guided tour Purl gives before the first move: one part of the screen at a time. */
export const TOUR: TourStep[] = [
  { target: '.board', text: 'This is the knot. A picture is hiding somewhere in these tangled threads.', mood: 'happy' },
  { target: 'pin', text: 'Pins with a little cross are sewn in place. They never move, and the picture grows from them.', mood: 'think' },
  { target: '.topbar-center .pill', text: 'This counts the crossings. It drops as you untangle.', mood: 'idle' },
  { target: '.progress-line', text: 'This shows how much of the picture you have uncovered.', mood: 'think' },
  { target: '.btn.is-guess', text: 'Think you know it? Guess early for more points. You get three tries.', mood: 'wink' },
  { target: '[aria-label="Settings"]', text: 'Sound, music and this tour live in Settings.', mood: 'idle' },
  { target: '.board', text: 'Your turn! Drag a dot. It glows brighter as it nears its home.', mood: 'cheer' },
];

type Box = { x: number; y: number; w: number; h: number };

/**
 * Dims everything except one part of the screen, with a soft ring that glides from target to
 * target, and Purl explaining it in a speech bubble placed above or below. Tap anywhere for next.
 */
export const Spotlight = ({ step, index, total, onNext, pinAt = null }: { step: TourStep; index: number; total: number; onNext: () => void; pinAt?: Pt | null }) => {
  const [box, setBox] = useState<Box | null>(null);
  const [vw, setVw] = useState(() => window.innerWidth);
  const [vh, setVh] = useState(() => window.innerHeight);
  useEffect(() => {
    const read = () => {
      setVw(window.innerWidth);
      setVh(window.innerHeight);
      if (step.target === 'pin') {
        // A sewn pin on the canvas: ring just that pin.
        const c = document.querySelector('.board canvas');
        if (!c || !pinAt) return setBox(null);
        const p = toScreen(c.getBoundingClientRect(), pinAt);
        return setBox({ x: p.x - 26, y: p.y - 26, w: 52, h: 52 });
      }
      const el = document.querySelector(step.target);
      if (!el) return setBox(null);
      const r = el.getBoundingClientRect();
      const round = step.target === '.board';
      const pad = round ? 6 : 10;
      setBox({ x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 });
    };
    const raf = requestAnimationFrame(read);
    window.addEventListener('resize', read);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', read);
    };
  }, [step.target, pinAt]);

  const last = index === total - 1;
  const next = () => {
    audio.tap(0.14);
    onNext();
  };
  const round = step.target === '.board' || step.target === 'pin' || step.target.startsWith('[aria-label');
  const below = box ? box.y + box.h / 2 < vh * 0.5 : true;
  const bubbleW = Math.min(360, vw - 32);
  const bubbleStyle: CSSProperties = box
    ? {
        width: bubbleW,
        left: Math.max(16, Math.min(vw - bubbleW - 16, box.x + box.w / 2 - bubbleW / 2)),
        ...(below ? { top: Math.min(vh - 190, box.y + box.h + 14) } : { bottom: Math.min(vh - 190, vh - box.y + 14) }),
      }
    : { width: bubbleW, left: (vw - bubbleW) / 2, top: vh * 0.3 };
  return (
    <div className="tour" role="dialog" aria-label={`Tour, step ${index + 1} of ${total}`} onClick={next}>
      {box && (
        <div
          className={`tour-hole ${round ? 'is-round' : ''}`}
          style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
          aria-hidden="true"
        />
      )}
      <div className={`tour-bubble ${below ? 'is-below' : 'is-above'}`} style={bubbleStyle} key={index}>
        <Mascot mood={step.mood} size={88} />
        <div className="tour-text">
          <p>{step.text}</p>
          <div className="tour-foot">
            <span className="tour-dots" aria-hidden="true">
              {Array.from({ length: total }, (_, i) => (
                <i key={i} className={i === index ? 'is-on' : ''} />
              ))}
            </span>
            <button
              className="btn is-primary tour-next"
              onClick={(e) => {
                e.stopPropagation();
                next();
              }}
            >
              {last ? "Let's go" : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

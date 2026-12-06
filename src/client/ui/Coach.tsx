// First-launch coaching: a ghost touch that shows one drag, and the cards around the tutorial round.

import { useEffect, useState, type CSSProperties } from 'react';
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
    <p className="meta">Hi, I'm Purl. Welcome to Unwind</p>
    <div className="card-head">
      <h1 className="title" id="tut-title">
        How to play
      </h1>
      <Mascot mood="happy" size={76} yarn />
    </div>
    <p className="body">Untangle the threads to find the picture hiding inside. It takes about 30 seconds.</p>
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
      <Mascot mood="cheer" size={76} yarn />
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
export const CoachLine = ({ text, mood }: { text: string; mood: MascotMood }) => (
  <div className="coach-row" role="status">
    <Mascot mood={mood} size={60} />
    <p key={text} className="coach-bubble fade-swap">
      {text}
    </p>
  </div>
);

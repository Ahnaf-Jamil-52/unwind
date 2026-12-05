import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { Mood } from '../../shared/api';
import type { KnotGame } from '../game/engine';
import { BoardRenderer, type DrawState } from '../game/renderer';
import type { Theme } from '../theme/tokens';

type BoardProps = {
  game: KnotGame;
  theme: Theme;
  mood: Mood;
  interactive: boolean;
  drawState: () => DrawState;
  /** Optional cap on the board size in CSS px. */
  maxSize?: number;
  children?: ReactNode;
  label: string;
  className?: string | undefined;
};

const HIT_RADIUS_CSS = 30;

export const Board = ({ game, theme, mood, interactive, drawState, maxSize, children, label, className }: BoardProps) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<BoardRenderer | null>(null);
  const drawStateRef = useRef(drawState);
  const interactiveRef = useRef(interactive);
  const [size, setSize] = useState(0);
  const sizeRef = useRef(0);
  const [grabbing, setGrabbing] = useState(false);
  useLayoutEffect(() => {
    sizeRef.current = size;
    drawStateRef.current = drawState;
    interactiveRef.current = interactive;
  });

  // Fit the largest square into the available space.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      const s = Math.floor(Math.min(width, height, maxSize ?? Infinity));
      setSize(Math.max(120, s));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [maxSize]);

  // Renderer and frame loop.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const r = new BoardRenderer(canvas, theme, mood, game.knot.palette);
    rendererRef.current = r;
    if (sizeRef.current) r.resize(sizeRef.current);
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      game.update(now - last, now);
      last = now;
      r.draw(game, now, drawStateRef.current());
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // The renderer lives as long as the game and mood.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, mood]);

  useEffect(() => {
    rendererRef.current?.setTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (size) rendererRef.current?.resize(size);
  }, [size]);

  const local = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return rendererRef.current!.toBoard(e.clientX - rect.left, e.clientY - rect.top);
  };

  const onDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!interactiveRef.current || !rendererRef.current) return;
    const p = local(e);
    if (game.pointerDown(p, rendererRef.current.cssToBoard(HIT_RADIUS_CSS))) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setGrabbing(true);
      e.preventDefault();
    }
  };
  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!rendererRef.current) return;
    const p = local(e);
    if (game.drag >= 0) {
      game.pointerMove(p);
      e.preventDefault();
    } else if (interactiveRef.current && e.pointerType === 'mouse') {
      game.setHover(game.hitTest(p, rendererRef.current.cssToBoard(HIT_RADIUS_CSS)));
    }
  };
  const onUp = () => {
    if (game.drag >= 0) game.pointerUp();
    setGrabbing(false);
  };

  return (
    <div className={`board-wrap ${className ?? ''}`} ref={wrapRef}>
      <div className="board" style={{ width: size, height: size }}>
        <canvas
          ref={canvasRef}
          className={grabbing ? 'is-grabbing' : undefined}
          role="img"
          aria-label={label}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onPointerLeave={() => game.setHover(-1)}
        />
        {children}
      </div>
    </div>
  );
};

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode, type WheelEvent } from 'react';
import type { KnotGame } from '../game/engine';
import { BoardRenderer, type DrawState } from '../game/renderer';
import type { Room } from '../theme/rooms';
import type { Theme } from '../theme/tokens';

type BoardProps = {
  game: KnotGame;
  theme: Theme;
  /** The knot's room: fabric, hoop, thread and pin colours. */
  room: Room;
  interactive: boolean;
  drawState: () => DrawState;
  /** Optional cap on the board size in CSS px. */
  maxSize?: number;
  children?: ReactNode;
  label: string;
  className?: string | undefined;
};

/** Grab radius on screen: generous for fingers, tighter for a mouse so neighbours are not grabbed by mistake. */
const HIT_RADIUS_CSS = { touch: 32, mouse: 22 } as const;
/** On touch the dragged pin floats this far above the finger, so the finger never hides it or its glow. */
const TOUCH_LIFT_CSS = 46;
const MAX_ZOOM = 2.5;

/** Board zoom: screen = translate(tx, ty) + s * local (CSS px, origin at the board's top left). */
type View = { s: number; tx: number; ty: number };

export const Board = ({ game, theme, room, interactive, drawState, maxSize, children, label, className }: BoardProps) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<BoardRenderer | null>(null);
  const drawStateRef = useRef(drawState);
  const interactiveRef = useRef(interactive);
  const [size, setSize] = useState(0);
  const sizeRef = useRef(0);
  const [grabbing, setGrabbing] = useState(false);
  // Pinch-zoom and pan live in refs and are written straight to the canvas style (no re-render per frame).
  const view = useRef<View>({ s: 1, tx: 0, ty: 0 });
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ kind: 'pinch' | 'pan'; view: View; mid: { x: number; y: number }; dist: number } | null>(null);
  const lastTap = useRef(0);
  const boardRef = useRef<HTMLDivElement>(null);

  const applyView = (v: View) => {
    const size = sizeRef.current;
    const s = Math.min(MAX_ZOOM, Math.max(1, v.s));
    // Keep the board covering its square: no empty edges while zoomed.
    const tx = Math.min(0, Math.max(size * (1 - s), v.tx));
    const ty = Math.min(0, Math.max(size * (1 - s), v.ty));
    view.current = { s, tx, ty };
    const c = canvasRef.current;
    if (c) c.style.transform = s === 1 ? '' : `translate(${tx}px, ${ty}px) scale(${s})`;
    boardRef.current?.classList.toggle('is-zoomed', s > 1.001);
  };
  /** Client point to the board's own (untransformed) CSS pixel space. */
  const boardPoint = (clientX: number, clientY: number) => {
    const r = boardRef.current!.getBoundingClientRect();
    return { x: clientX - r.left, y: clientY - r.top };
  };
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
    const r = new BoardRenderer(canvas, theme, room);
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
    // The renderer lives as long as the game; theme and room changes are pushed into it below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game]);

  useEffect(() => {
    rendererRef.current?.setTheme(theme);
  }, [theme]);

  useEffect(() => {
    rendererRef.current?.setRoom(room);
  }, [room]);

  useEffect(() => {
    if (size) rendererRef.current?.resize(size);
  }, [size]);

  // Zoom resets when play ends (the reveal wants the whole picture) and when the board resizes.
  useEffect(() => {
    if (!interactive) applyView({ s: 1, tx: 0, ty: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive, size]);

  // The canvas rect includes the zoom, so dividing by its scale gives unzoomed canvas pixels.
  const local = (e: { clientX: number; clientY: number; currentTarget: HTMLCanvasElement }) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const k = sizeRef.current / rect.width;
    return rendererRef.current!.toBoard((e.clientX - rect.left) * k, (e.clientY - rect.top) * k);
  };
  /** Hit radius stays the same size on screen at any zoom. */
  const hitRadius = (pointerType = 'touch') =>
    rendererRef.current!.cssToBoard((pointerType === 'mouse' ? HIT_RADIUS_CSS.mouse : HIT_RADIUS_CSS.touch) / view.current.s);

  const startGesture = (kind: 'pinch' | 'pan') => {
    const pts = [...touches.current.values()];
    const mid = pts.length >= 2 ? { x: (pts[0]!.x + pts[1]!.x) / 2, y: (pts[0]!.y + pts[1]!.y) / 2 } : pts[0]!;
    const dist = pts.length >= 2 ? Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y) : 1;
    gesture.current = { kind, view: { ...view.current }, mid, dist: Math.max(dist, 1) };
  };

  const onDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!interactiveRef.current || !rendererRef.current) return;
    touches.current.set(e.pointerId, boardPoint(e.clientX, e.clientY));
    e.currentTarget.setPointerCapture(e.pointerId);
    // A second finger turns any drag into a pinch.
    if (touches.current.size >= 2) {
      if (game.drag >= 0) game.pointerUp();
      setGrabbing(false);
      startGesture('pinch');
      e.preventDefault();
      return;
    }
    const p = local(e);
    const lift = e.pointerType === 'touch' ? rendererRef.current.cssToBoard(TOUCH_LIFT_CSS / view.current.s) : 0;
    if (game.pointerDown(p, hitRadius(e.pointerType), lift)) {
      setGrabbing(true);
      e.preventDefault();
      return;
    }
    // Empty fabric: double-tap resets the zoom; one finger pans while zoomed.
    const now = performance.now();
    if (now - lastTap.current < 300 && view.current.s > 1) applyView({ s: 1, tx: 0, ty: 0 });
    lastTap.current = now;
    if (view.current.s > 1) startGesture('pan');
  };
  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!rendererRef.current) return;
    if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, boardPoint(e.clientX, e.clientY));
    const g = gesture.current;
    if (g) {
      const pts = [...touches.current.values()];
      if (g.kind === 'pinch' && pts.length >= 2) {
        const mid = { x: (pts[0]!.x + pts[1]!.x) / 2, y: (pts[0]!.y + pts[1]!.y) / 2 };
        const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
        const s = Math.min(MAX_ZOOM, Math.max(1, g.view.s * (dist / g.dist)));
        // Keep the point under the fingers' midpoint fixed, and follow it as it moves.
        const qx = (g.mid.x - g.view.tx) / g.view.s;
        const qy = (g.mid.y - g.view.ty) / g.view.s;
        applyView({ s, tx: mid.x - s * qx, ty: mid.y - s * qy });
      } else if (g.kind === 'pan' && pts[0]) {
        applyView({ s: g.view.s, tx: g.view.tx + pts[0].x - g.mid.x, ty: g.view.ty + pts[0].y - g.mid.y });
      }
      e.preventDefault();
      return;
    }
    const p = local(e);
    if (game.drag >= 0) {
      game.pointerMove(p);
      e.preventDefault();
    } else if (interactiveRef.current && e.pointerType === 'mouse') {
      game.setHover(game.hitTest(p, hitRadius('mouse')));
    }
  };
  const onUp = (e: PointerEvent<HTMLCanvasElement>) => {
    touches.current.delete(e.pointerId);
    if (gesture.current) {
      // Lifting one finger of a pinch continues as a pan; lifting the last ends it.
      if (touches.current.size === 1 && view.current.s > 1) startGesture('pan');
      else if (touches.current.size === 0) gesture.current = null;
      return;
    }
    if (game.drag >= 0) game.pointerUp();
    setGrabbing(false);
  };
  /** Desktop: Ctrl or trackpad pinch (wheel with ctrlKey) zooms around the cursor. */
  const onWheel = (e: WheelEvent<HTMLCanvasElement>) => {
    if (!interactiveRef.current || !e.ctrlKey) return;
    const m = boardPoint(e.clientX, e.clientY);
    const v = view.current;
    const s = Math.min(MAX_ZOOM, Math.max(1, v.s * Math.exp(-e.deltaY * 0.01)));
    const qx = (m.x - v.tx) / v.s;
    const qy = (m.y - v.ty) / v.s;
    applyView({ s, tx: m.x - s * qx, ty: m.y - s * qy });
  };

  return (
    <div className={`board-wrap ${className ?? ''}`} ref={wrapRef}>
      <div className="board" ref={boardRef} style={{ width: size, height: size }}>
        <canvas
          ref={canvasRef}
          className={grabbing ? 'is-grabbing' : undefined}
          role="img"
          aria-label={label}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onWheel={onWheel}
          onPointerLeave={() => game.setHover(-1)}
        />
        {children}
      </div>
    </div>
  );
};

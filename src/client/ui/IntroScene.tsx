// Opening scene, shown on every visit.
// Three blue threads (deep, sky, haze) draw themselves in and tangle over soft drifting light. The
// companions loosen and float away while the ocean thread pulls tight and coils into the logo,
// shedding glowing dust; the pin drops with a squash and two ripples; the wordmark comes into
// focus letter by letter; the tagline follows; then "Tap anywhere to begin". That tap also unlocks
// audio (browsers require a gesture), starts the music, and lifts the scene away.

import { useEffect, useRef, useState } from 'react';
import { MARK_PIN, markPoints } from './Brand';

type Props = {
  /** True once today's knot has loaded, so the tap can lead straight into the game. */
  ready: boolean;
  onBegin: () => void;
  reducedMotion: boolean;
};

const N = 160;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const easeInOut = (k: number) => {
  const t = clamp(k, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
const easeOutBack = (k: number) => {
  const t = clamp(k, 0, 1);
  const c1 = 1.5;
  return 1 + (c1 + 1) * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

/** Resample a polyline to n evenly spaced points. */
const resample = (pts: { x: number; y: number }[], n: number) => {
  const d = [0];
  for (let i = 1; i < pts.length; i++) d.push(d[i - 1]! + Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y));
  const total = d[d.length - 1]!;
  const out: { x: number; y: number }[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const target = (i / (n - 1)) * total;
    while (j < d.length - 2 && d[j + 1]! < target) j++;
    const k = (target - d[j]!) / Math.max(1e-6, d[j + 1]! - d[j]!);
    out.push({ x: pts[j]!.x + (pts[j + 1]!.x - pts[j]!.x) * k, y: pts[j]!.y + (pts[j + 1]!.y - pts[j]!.y) * k });
  }
  return out;
};

export const IntroScene = ({ ready, onBegin, reducedMotion }: Props) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState(reducedMotion ? 3 : 0); // 1 wordmark, 2 tagline, 3 prompt
  const [leaving, setLeaving] = useState(false);
  const readyRef = useRef(ready);
  const leaveAt = useRef<number | null>(null);
  useEffect(() => {
    readyRef.current = ready;
  });

  useEffect(() => {
    if (reducedMotion) return;
    const timers = [setTimeout(() => setStage(1), 2150), setTimeout(() => setStage(2), 2750), setTimeout(() => setStage(3), 3350)];
    return () => timers.forEach(clearTimeout);
  }, [reducedMotion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d')!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0;
    let H = 0;
    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    const target = resample(markPoints(80, 16), N);
    // One palette of blues: the deep blue thread becomes the logo; sky and haze keep it company, then float away.
    const OCEAN = '#2D6A9F';
    const SKY = '#5E9BD1';
    const HAZE = '#8DB4DE';
    const threads = [
      { color: OCEAN, phase: 0, main: true, out: { x: 0, y: 0 } },
      { color: SKY, phase: 2.1, main: false, out: { x: -1, y: -0.55 } },
      { color: HAZE, phase: 4.2, main: false, out: { x: 1, y: 0.6 } },
    ];
    // A loose, living tangle for each thread: summed sines, slowly turning.
    const tangleAt = (i: number, t: number, phase: number) => {
      const u = (i / N) * Math.PI * 2;
      const w = t * 0.55 + phase;
      return {
        x: Math.sin(u * 2 + phase) * 0.5 + Math.sin(u * 5 + w) * 0.27 + Math.sin(u * 9 - w * 1.3) * 0.1,
        y: Math.cos(u * 3 + phase * 1.7) * 0.46 + Math.cos(u * 6 - w) * 0.25 + Math.sin(u * 10 + w * 0.8) * 0.1,
      };
    };
    // Soft out-of-focus light drifting behind everything, for depth.
    const bokeh = Array.from({ length: 10 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 40 + Math.random() * 110,
      s: 0.3 + Math.random() * 0.7,
      // Always lighter than the backdrop, so the bokeh reads as light, never as smudges.
      c: i % 2 === 0 ? '255,255,255' : '232,242,252',
    }));
    const dust: { x: number; y: number; vx: number; vy: number; born: number; c: string; r: number }[] = [];
    const t0 = performance.now();
    let raf = 0;

    const smooth = (pts: { x: number; y: number }[], count: number, dx = 0, dy = 0) => {
      if (count < 2) return;
      g.beginPath();
      g.moveTo(pts[0]!.x + dx, pts[0]!.y + dy);
      for (let i = 1; i < count - 1; i++) {
        const mx = (pts[i]!.x + pts[i + 1]!.x) / 2;
        const my = (pts[i]!.y + pts[i + 1]!.y) / 2;
        g.quadraticCurveTo(pts[i]!.x + dx, pts[i]!.y + dy, mx + dx, my + dy);
      }
      g.lineTo(pts[count - 1]!.x + dx, pts[count - 1]!.y + dy);
      g.stroke();
    };
    /** A yarn strand: soft cast shadow, the colour, then a twisted ply highlight. */
    const strand = (pts: { x: number; y: number }[], count: number, color: string, lw: number, alpha: number) => {
      if (alpha <= 0.01) return;
      g.save();
      g.globalAlpha = alpha;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.lineWidth = lw;
      g.shadowColor = 'rgba(27, 34, 56, 0.22)';
      g.shadowBlur = lw * 1.4;
      g.shadowOffsetY = lw * 0.45;
      g.strokeStyle = color;
      smooth(pts, count);
      g.shadowColor = 'transparent';
      g.lineWidth = lw * 0.3;
      g.setLineDash([lw * 0.55, lw * 0.85]);
      g.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      smooth(pts, count, -lw * 0.12, -lw * 0.14);
      g.restore();
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const t = reducedMotion ? 10 : (now - t0) / 1000;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const cx = W / 2;
      const cy = H * 0.4;

      // Depth: a gentle light in the middle and slow bokeh.
      const glow = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.6);
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, W, H);
      bokeh.forEach((b) => {
        const x = ((b.x + Math.sin(t * 0.05 * b.s + b.r) * 0.04) % 1) * W;
        const y = ((b.y - t * 0.008 * b.s + 1) % 1) * H;
        const rg = g.createRadialGradient(x, y, 0, x, y, b.r);
        rg.addColorStop(0, `rgba(${b.c}, 0.34)`);
        rg.addColorStop(1, `rgba(${b.c}, 0)`);
        g.fillStyle = rg;
        g.beginPath();
        g.arc(x, y, b.r, 0, Math.PI * 2);
        g.fill();
      });

      const leaveK = leaveAt.current === null ? 0 : clamp((now - leaveAt.current) / 650, 0, 1);
      const size = Math.min(W, H) * (W > H ? 0.26 : 0.42);
      const ox = cx - size / 2 + size * 0.02;
      const oy = cy - size / 2;
      const span = Math.min(W, H) * 0.3;
      const spin = t * 0.5;
      // Act 1: threads draw themselves in. Act 2: companions float away, the ocean thread coils into the mark.
      const drawIn = easeInOut(t / 1.0);
      const breathe = t > 2.6 ? 1 + Math.sin((t - 2.6) * 1.6) * 0.012 : 1;

      g.save();
      if (leaveK > 0) {
        g.translate(cx, cy);
        g.scale(1 + leaveK * 0.25, 1 + leaveK * 0.25);
        g.translate(-cx, -cy);
        g.globalAlpha = 1 - leaveK;
      }
      let mainPts: { x: number; y: number }[] = [];
      threads.forEach((th, ti) => {
        const pts: { x: number; y: number }[] = [];
        const away = th.main ? 0 : easeInOut((t - 1.0 - ti * 0.12) / 0.9);
        for (let i = 0; i < N; i++) {
          const tg = tangleAt(i, t, th.phase);
          const rx = tg.x * Math.cos(spin + ti) - tg.y * Math.sin(spin + ti);
          const ry = tg.x * Math.sin(spin + ti) + tg.y * Math.cos(spin + ti);
          const loosen = 1 + away * 0.9;
          let x = cx + rx * span * loosen + th.out.x * away * span * 1.1;
          let y = cy + ry * span * loosen + th.out.y * away * span * 1.1;
          if (th.main) {
            const to = { x: ox + (target[i]!.x / 48) * size, y: oy + (target[i]!.y / 48) * size };
            // Pulled straight from the tail end inward, so it reads like a thread being drawn tight.
            const delay = 1.0 + ((N - 1 - i) / N) * 0.6;
            const k = easeInOut((t - delay) / 0.8);
            x = x + (to.x - x) * k;
            y = y + (to.y - y) * k;
            x = cx + (x - cx) * breathe;
            y = cy + (y - cy) * breathe;
          }
          pts.push({ x, y });
        }
        if (th.main) mainPts = pts;
        const settle = th.main ? clamp((t - 1.6) / 0.5, 0, 1) : 0;
        const lw = Math.max(3, size * (th.main ? 0.05 + 0.025 * settle : 0.042));
        strand(pts, Math.max(2, Math.floor(drawIn * N)), th.color, lw, th.main ? 1 : 1 - away);
      });

      // Soft glowing dust lifts off while the knot lets go.
      if (!reducedMotion && t > 1.0 && t < 2.0 && mainPts.length && Math.random() < 0.55) {
        const p = mainPts[Math.floor(Math.random() * N)]!;
        dust.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 30, born: t, c: Math.random() < 0.5 ? SKY : HAZE, r: 2.5 + Math.random() * 2.5 });
      }
      for (let i = dust.length - 1; i >= 0; i--) {
        const d = dust[i]!;
        const age = t - d.born;
        if (age > 1.6) {
          dust.splice(i, 1);
          continue;
        }
        const k = age / 1.6;
        g.save();
        g.globalAlpha = Math.sin(k * Math.PI) * 0.85;
        g.fillStyle = d.c;
        g.shadowColor = d.c;
        g.shadowBlur = 10;
        g.beginPath();
        g.arc(d.x + d.vx * age, d.y + d.vy * age, d.r * (1 - k * 0.4), 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // The pin drops onto the thread's end: squash on landing, two soft ripples.
      const pinK = clamp((t - 1.85) / 0.55, 0, 1);
      if (pinK > 0) {
        const px = cx + (ox + (MARK_PIN.x / 48) * size - cx) * breathe;
        const py = cy + (oy + (MARK_PIN.y / 48) * size - cy) * breathe;
        const r = (MARK_PIN.r / 48) * size * 1.05;
        const drop = (1 - easeOutBack(pinK)) * -size * 0.55;
        const land = clamp((t - 2.25) / 0.25, 0, 1);
        const squash = land > 0 && land < 1 ? 1 - Math.sin(land * Math.PI) * 0.18 : 1;
        [0, 0.22].forEach((delay) => {
          const ringK = clamp((t - 2.25 - delay) / 0.9, 0, 1);
          if (ringK <= 0 || ringK >= 1) return;
          g.strokeStyle = OCEAN;
          g.globalAlpha = (1 - ringK) * 0.55 * (1 - leaveK);
          g.lineWidth = 2;
          g.beginPath();
          g.arc(px, py, r + easeInOut(ringK) * size * 0.42, 0, Math.PI * 2);
          g.stroke();
        });
        g.globalAlpha = 1 - leaveK;
        g.save();
        g.translate(px, py + drop);
        g.scale(1 / squash, squash);
        g.shadowColor = 'rgba(27, 34, 56, 0.25)';
        g.shadowBlur = r * 1.2;
        g.shadowOffsetY = r * 0.5;
        g.fillStyle = OCEAN;
        g.beginPath();
        g.arc(0, 0, r, 0, Math.PI * 2);
        g.fill();
        g.shadowColor = 'transparent';
        g.fillStyle = 'rgba(255, 255, 255, 0.55)';
        g.beginPath();
        g.arc(-r * 0.34, -r * 0.34, r * 0.28, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      g.restore();
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [reducedMotion]);

  const begin = () => {
    if (leaving || !readyRef.current) return;
    setLeaving(true);
    leaveAt.current = performance.now();
    onBegin();
  };

  const letters = 'unwind'.split('');
  return (
    <div className={`intro ${leaving ? 'is-leaving' : ''}`} onPointerDown={begin} role="dialog" aria-label="unwind. Every knot hides a little wonder. Tap anywhere to begin.">
      <canvas ref={canvasRef} className="intro-canvas" aria-hidden="true" />
      <div className="intro-text">
        <h1 className="intro-word" aria-hidden="true">
          {letters.map((ch, i) =>
            ch === 'i' ? (
              <span key={i} className={`intro-i ${stage >= 1 ? 'is-in' : ''}`} style={{ transitionDelay: `${i * 55}ms` }}>
                {'ı'}
                <span className="intro-pin" />
              </span>
            ) : (
              <span key={i} className={stage >= 1 ? 'is-in' : ''} style={{ transitionDelay: `${i * 55}ms` }}>
                {ch}
              </span>
            ),
          )}
        </h1>
        <p className={`intro-tag ${stage >= 2 ? 'is-in' : ''}`}>Every knot hides a little wonder.</p>
        <button className={`intro-begin ${stage >= 3 && ready ? 'is-in' : ''}`} onClick={begin} tabIndex={stage >= 3 ? 0 : -1}>
          Tap anywhere to begin
        </button>
      </div>
    </div>
  );
};

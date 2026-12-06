// Opening scene, shown on every visit.
// A single tangled thread breathes in the middle of the screen, then untangles and coils itself
// into the brand mark; the pin drops onto its end with a bounce and a ring; the wordmark rises
// letter by letter; the tagline follows; then "Tap anywhere to begin". That tap also unlocks
// audio (browsers require a gesture), starts the music, and lifts the scene away.

import { useEffect, useRef, useState } from 'react';
import { MARK_PIN, markPoints } from './Brand';

type Props = {
  /** True once today's knot has loaded, so the tap can lead straight into the game. */
  ready: boolean;
  onBegin: () => void;
  reducedMotion: boolean;
};

const N = 140;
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
    const timers = [setTimeout(() => setStage(1), 1900), setTimeout(() => setStage(2), 2500), setTimeout(() => setStage(3), 3100)];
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
    const seed = Math.random() * 10;
    // A tangle: a smooth closed scribble from summed sines, wandering around the centre.
    const tangleAt = (i: number, t: number) => {
      const u = (i / N) * Math.PI * 2;
      const wob = t * 0.6;
      const x = Math.sin(u * 3 + seed) * 0.55 + Math.sin(u * 7 + seed * 2 + wob) * 0.3 + Math.sin(u * 13 + wob * 1.7) * 0.12;
      const y = Math.cos(u * 4 + seed * 3) * 0.5 + Math.cos(u * 9 + seed + wob * 1.3) * 0.32 + Math.sin(u * 11 + wob) * 0.12;
      return { x, y };
    };
    type Fibre = { x: number; y: number; r: number; a: number; s: number; v: number };
    const fibres: Fibre[] = Array.from({ length: 22 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 10 + Math.random() * 18,
      a: Math.random() * Math.PI * 2,
      s: 0.2 + Math.random() * 0.5,
      v: (Math.random() - 0.5) * 0.4,
    }));
    // Brand colours, constant across knots.
    // Brand palette on the light mist backdrop: an ocean thread and pin, sky-blue sparks.
    const cream = '#2C7A86';
    const accent = '#5FA8C8';
    const sparks: { x: number; y: number; vx: number; vy: number; born: number }[] = [];
    const t0 = performance.now();
    let raf = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const t = reducedMotion ? 10 : (now - t0) / 1000;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);

      // Drifting loose fibres in the background.
      fibres.forEach((f) => {
        const fx = ((f.x + t * 0.01 * f.s) % 1) * W;
        const fy = ((f.y - t * 0.006 * f.s + 1) % 1) * H;
        const ang = f.a + t * f.v;
        g.strokeStyle = cream;
        g.globalAlpha = 0.12;
        g.lineWidth = 1.6;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(fx - Math.cos(ang) * f.r, fy - Math.sin(ang) * f.r);
        g.quadraticCurveTo(fx + Math.sin(ang) * f.r * 0.5, fy - Math.cos(ang) * f.r * 0.5, fx + Math.cos(ang) * f.r, fy + Math.sin(ang) * f.r);
        g.stroke();
      });
      g.globalAlpha = 1;

      // Exit: the mark spins up and the scene lifts away.
      const leaveK = leaveAt.current === null ? 0 : clamp((now - leaveAt.current) / 650, 0, 1);

      const size = Math.min(W, H) * (W > H ? 0.26 : 0.42) * (1 + leaveK * 0.4);
      const ox = W / 2 - size / 2 + size * 0.02;
      const oy = H * 0.42 - size / 2;
      const span = Math.min(W, H) * 0.34;
      const pts: { x: number; y: number }[] = [];
      const spin = t * 0.9;
      const pulse = 1 + Math.sin(t * 7) * 0.05 * clamp(1 - t / 1.2, 0, 1);
      for (let i = 0; i < N; i++) {
        const tg = tangleAt(i, t);
        const rx = (tg.x * Math.cos(spin) - tg.y * Math.sin(spin)) * pulse;
        const ry = (tg.x * Math.sin(spin) + tg.y * Math.cos(spin)) * pulse;
        const from = { x: W / 2 + rx * span, y: H * 0.42 + ry * span };
        const to = { x: ox + (target[i]!.x / 48) * size, y: oy + (target[i]!.y / 48) * size };
        // Untangle from the tail end inward, so it reads like the thread being pulled straight.
        const delay = 0.55 + ((N - 1 - i) / N) * 0.55;
        const k = easeInOut((t - delay) / 0.85);
        pts.push({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
      }
      const settle = clamp((t - 1.6) / 0.4, 0, 1);
      // Tension release: sparks fly off the thread while it pulls straight.
      if (t > 0.6 && t < 1.7 && Math.random() < 0.9) {
        const p = pts[Math.floor(Math.random() * N)]!;
        sparks.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 220, vy: (Math.random() - 0.5) * 220, born: t });
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i]!;
        const age = t - sp.born;
        if (age > 0.7) {
          sparks.splice(i, 1);
          continue;
        }
        const k = age / 0.7;
        g.fillStyle = i % 3 === 0 ? accent : cream;
        g.globalAlpha = (1 - k) * 0.9;
        g.beginPath();
        g.arc(sp.x + sp.vx * age, sp.y + sp.vy * age + 60 * age * age, 2.6 * (1 - k * 0.6), 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      // A soft bloom of light behind the mark when the pin lands.
      const flash = clamp((t - 1.95) / 1.1, 0, 1);
      if (flash > 0 && flash < 1) {
        const cx = ox + size / 2;
        const cy = oy + size / 2;
        const rad = size * (0.6 + flash * 1.4);
        const bloom = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
        bloom.addColorStop(0, `rgba(255,244,228,${0.35 * (1 - flash)})`);
        bloom.addColorStop(1, 'rgba(255,244,228,0)');
        g.fillStyle = bloom;
        g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      }
      g.save();
      if (leaveK > 0) {
        g.translate(W / 2, H * 0.42);
        g.rotate(-leaveK * 0.6);
        g.translate(-W / 2, -H * 0.42);
        g.globalAlpha = 1 - leaveK;
      }
      // Thread: soft shadow, then the strand itself.
      const line = (dx: number, dy: number) => {
        g.beginPath();
        g.moveTo(pts[0]!.x + dx, pts[0]!.y + dy);
        for (let i = 1; i < N - 1; i++) {
          const mx = (pts[i]!.x + pts[i + 1]!.x) / 2;
          const my = (pts[i]!.y + pts[i + 1]!.y) / 2;
          g.quadraticCurveTo(pts[i]!.x + dx, pts[i]!.y + dy, mx + dx, my + dy);
        }
        g.lineTo(pts[N - 1]!.x + dx, pts[N - 1]!.y + dy);
        g.stroke();
      };
      const lw = Math.max(3, size * 0.075 * (0.6 + 0.4 * settle));
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.lineWidth = lw;
      g.strokeStyle = 'rgba(0,0,0,0.16)';
      line(2, 4);
      g.strokeStyle = cream;
      line(0, 0);
      // Ply highlight.
      g.lineWidth = lw * 0.32;
      g.setLineDash([lw * 0.6, lw * 0.9]);
      g.strokeStyle = 'rgba(255,255,255,0.55)';
      line(-lw * 0.12, -lw * 0.12);
      g.setLineDash([]);

      // The pin drops onto the end with a bounce and a ring.
      const pinK = clamp((t - 1.55) / 0.5, 0, 1);
      if (pinK > 0) {
        const px = ox + (MARK_PIN.x / 48) * size;
        const py = oy + (MARK_PIN.y / 48) * size;
        const drop = (1 - easeOutBack(pinK)) * -size * 0.5;
        const r = (MARK_PIN.r / 48) * size;
        g.fillStyle = 'rgba(0,0,0,0.18)';
        g.beginPath();
        g.ellipse(px + 2, py + 4, r * (0.6 + 0.4 * pinK), r * 0.5 * (0.6 + 0.4 * pinK), 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = accent;
        g.beginPath();
        g.arc(px, py + drop, r, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.6)';
        g.beginPath();
        g.arc(px - r * 0.35, py + drop - r * 0.35, r * 0.3, 0, Math.PI * 2);
        g.fill();
        const ringK = clamp((t - 1.95) / 0.7, 0, 1);
        if (ringK > 0 && ringK < 1) {
          g.strokeStyle = accent;
          g.globalAlpha = (1 - ringK) * (1 - leaveK);
          g.lineWidth = 2.5;
          g.beginPath();
          g.arc(px, py, r + ringK * size * 0.35, 0, Math.PI * 2);
          g.stroke();
          g.globalAlpha = 1 - leaveK;
        }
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

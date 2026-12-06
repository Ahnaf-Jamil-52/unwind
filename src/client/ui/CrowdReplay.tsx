// Crowd heatmap replay: a looping time-lapse of where today's players dragged pins.
// Aggregated data only. Drawn on a small fabric disc in the brand blues.

import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../theme/tokens';

type Props = { heat: { size: number; frames: number[][] }; px?: number };

const LOOP_S = 6;

export const CrowdReplay = ({ heat, px = 168 }: Props) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || heat.frames.length === 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = px * dpr;
    canvas.height = px * dpr;
    const g = canvas.getContext('2d')!;
    const still = prefersReducedMotion();
    const t0 = performance.now();
    let raf = 0;
    const n = heat.size;
    const frame = (now: number) => {
      if (!still) raf = requestAnimationFrame(frame);
      const S = px * dpr;
      const c = S / 2;
      const R = S * 0.46;
      // Position in the loop: play the frames over 5 s, hold the picture for 1 s.
      // The first animation frame can be stamped a touch before t0, so clamp into [0, 1].
      const loop = still ? 1 : Math.max(0, Math.min(1, ((Math.max(0, now - t0) / 1000) % LOOP_S) / (LOOP_S - 1)));
      const fpos = loop * (heat.frames.length - 1);
      const fa = Math.floor(fpos);
      const fb = Math.min(heat.frames.length - 1, fa + 1);
      const k = fpos - fa;
      g.clearRect(0, 0, S, S);
      g.fillStyle = '#FFF9F1';
      g.beginPath();
      g.arc(c, c, R, 0, Math.PI * 2);
      g.fill();
      g.save();
      g.beginPath();
      g.arc(c, c, R, 0, Math.PI * 2);
      g.clip();
      g.globalCompositeOperation = 'multiply';
      const cell = (R * 2) / n;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const v = heat.frames[fa]![y * n + x]! * (1 - k) + heat.frames[fb]![y * n + x]! * k;
          if (v < 0.04) continue;
          // Board coords 0..1 map onto the disc like the game board (fabric spans 0.88 of it).
          const bx = c + ((x + 0.5) / n - 0.5) * R * 2 * 0.98;
          const by = c + ((y + 0.5) / n - 0.5) * R * 2 * 0.98;
          const r = cell * 1.6;
          const grd = g.createRadialGradient(bx, by, 0, bx, by, r);
          grd.addColorStop(0, `rgba(45, 106, 159, ${0.55 * v})`);
          grd.addColorStop(1, 'rgba(94, 155, 209, 0)');
          g.fillStyle = grd;
          g.fillRect(bx - r, by - r, r * 2, r * 2);
        }
      g.restore();
      // Progress thread around the disc.
      g.strokeStyle = 'rgba(45, 106, 159, 0.5)';
      g.lineWidth = 2 * dpr;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(c, c, R + 4 * dpr, -Math.PI / 2, -Math.PI / 2 + loop * Math.PI * 2);
      g.stroke();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [heat, px]);
  return (
    <figure className="replay">
      <canvas ref={ref} style={{ width: px, height: px }} aria-hidden="true" />
      <figcaption>Where Reddit dragged, from tangle to picture</figcaption>
    </figure>
  );
};

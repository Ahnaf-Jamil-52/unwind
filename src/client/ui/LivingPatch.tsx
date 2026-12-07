// The finished embroidery peels off the fabric as a thick 3D patch and comes alive.
//
// Rendering: the patch is drawn as vertical strips projected with real perspective, so turning
// around its vertical axis (yaw) foreshortens it like a card in 3D. Its edge is drawn underneath
// and shifted by the turn, so you see the patch's thickness. A light from the top left shades it
// as it turns. A soft shadow falls on the scene below and drifts with height.
//
// Motion: steering behaviour (wander plus seek with acceleration limits), so it moves like a
// creature rather than on rails. Each knot has a character:
//  swim  - body wave from head to tail, banks into turns, blows bubbles
//  fly   - glides and flaps (pitch pulse), banks, leaves air streaks
//  soar  - points along its velocity, barrel-rolls, exhaust trail
//  float - drifts slowly and turns all the way round so you see both sides
// Tap it to make it flip. Pointer events never block the UI.

import { useEffect, useRef } from 'react';
import type { KnotReveal } from '../../shared/api';
import type { Edge } from '../../shared/geometry';
import { buildPatch } from '../game/patch';
import type { Room } from '../theme/rooms';

export type Anchor = { left: number; top: number; span: number };
export type Bounds = { left: number; top: number; right: number; bottom: number };

type Props = {
  reveal: KnotReveal;
  edges: Edge[];
  /** The knot's room: the patch is embroidered in its floss. */
  room: Room;
  accent: string;
  anchor: () => Anchor | null;
  bounds: () => Bounds;
  onTap?: () => void;
};

type Particle = { x: number; y: number; vx: number; vy: number; r: number; born: number; life: number; kind: 'bubble' | 'streak' | 'spark' | 'smoke' };

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ease = (k: number) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
const smooth = (k: number) => {
  const t = clamp(k, 0, 1);
  return t * t * (3 - 2 * t);
};

const STRIPS = 96;

/** A horizontally mirrored copy, used when the patch faces the other way so each strip reads correctly. */
const mirrored = (src: HTMLCanvasElement): HTMLCanvasElement => {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext('2d')!;
  g.translate(src.width, 0);
  g.scale(-1, 1);
  g.drawImage(src, 0, 0);
  return c;
};

export const LivingPatch = ({ reveal, edges, room, accent, anchor, bounds, onTap }: Props) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onTapRef = useRef(onTap);
  useEffect(() => {
    onTapRef.current = onTap;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const a = anchor();
    if (!canvas || !a) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const patch = buildPatch(reveal, edges, room, a.span, dpr);
    const g = canvas.getContext('2d')!;
    const motion = reveal.motion ?? 'float';
    const nativeLeft = (reveal.facing ?? 'left') === 'left';
    const frontM = mirrored(patch.canvas);
    const depthM = mirrored(patch.depth);
    const pose = document.createElement('canvas');
    const pg = pose.getContext('2d')!;

    const resize = () => {
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    // Start exactly over the drawing on the board.
    const start = {
      x: a.left + (patch.originX + patch.width / patch.ppu / 2) * a.span,
      y: a.top + (patch.originY + patch.height / patch.ppu / 2) * a.span,
    };
    const pos = { ...start };
    const vel = { x: 0, y: 0 };
    let yaw = 0;
    let yawVel = 0;
    let roll = 0;
    let spinAt = -1e9;
    let scale = 1;
    let lastNow = performance.now();
    const t0 = lastNow;
    const seed = Math.random() * 100;
    const parts: Particle[] = [];
    let lastEmit = 0;
    let raf = 0;
    let hitBox = { x: 0, y: 0, w: 0, h: 0 };

    const speedFor = { swim: 120, fly: 165, soar: 190, float: 46 }[motion];

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      const t = (now - t0) / 1000;
      const b = bounds();
      const bw = Math.max(80, b.right - b.left);
      const bh = Math.max(80, b.bottom - b.top);
      const fit = clamp(Math.min((bw * 0.5) / patch.width, (bh * 0.55) / patch.height), 0.35, 1.0);

      // Phases: peel (0 to 0.7 s), rise (0.7 to 1.4 s), then roam.
      const peel = smooth(t / 0.7);
      const rise = ease((t - 0.7) / 0.7);
      const roamK = smooth((t - 1.1) / 1.2);

      // ---- steering ----
      const w = patch.width * scale;
      const h = patch.height * scale;
      const marginX = Math.min(bw / 2 - 4, w * 0.45 + 12);
      const marginY = Math.min(bh / 2 - 4, h * 0.45 + 12);
      const wanderX = Math.sin(t * 0.31 + seed) * 0.6 + Math.sin(t * 0.67 + seed * 2) * 0.4;
      const wanderY = Math.sin(t * 0.43 + seed * 3) * 0.6 + Math.sin(t * 0.91 + seed) * 0.4;
      const target = {
        x: b.left + marginX + ((wanderX + 1) / 2) * Math.max(0, bw - marginX * 2),
        y: b.top + marginY + ((wanderY + 1) / 2) * Math.max(0, bh - marginY * 2),
      };
      if (roamK > 0) {
        const dx = target.x - pos.x;
        const dy = target.y - pos.y;
        const d = Math.hypot(dx, dy) || 1;
        const desired = Math.min(speedFor, d * 1.6);
        const steerX = (dx / d) * desired - vel.x;
        const steerY = (dy / d) * desired - vel.y;
        const maxForce = speedFor * 1.4 * dt;
        const sm = Math.hypot(steerX, steerY) || 1;
        const f = Math.min(1, maxForce / sm);
        vel.x += steerX * f * roamK;
        vel.y += steerY * f * roamK;
        // Soft walls keep it inside the board area.
        if (pos.x < b.left + marginX) vel.x += (b.left + marginX - pos.x) * 4 * dt;
        if (pos.x > b.right - marginX) vel.x -= (pos.x - (b.right - marginX)) * 4 * dt;
        if (pos.y < b.top + marginY) vel.y += (b.top + marginY - pos.y) * 4 * dt;
        if (pos.y > b.bottom - marginY) vel.y -= (pos.y - (b.bottom - marginY)) * 4 * dt;
      }
      pos.x += vel.x * dt;
      pos.y += vel.y * dt + (1 - roamK) * (rise * -8 * dt);
      // Hard limits: once roaming, the patch never leaves the board area (it must not cover the panel).
      if (roamK > 0) {
        const hw = (patch.width * scale) / 2;
        const hh = (patch.height * scale) / 2;
        const minX = b.left + hw;
        const maxX = b.right - hw;
        const minY = b.top + hh;
        const maxY = b.bottom - hh;
        const clampedX = minX < maxX ? clamp(pos.x, minX, maxX) : (b.left + b.right) / 2;
        const clampedY = minY < maxY ? clamp(pos.y, minY, maxY) : (b.top + b.bottom) / 2;
        const k = roamK;
        if (clampedX !== pos.x) vel.x *= 0.5;
        if (clampedY !== pos.y) vel.y *= 0.5;
        pos.x += (clampedX - pos.x) * k;
        pos.y += (clampedY - pos.y) * k;
      }
      scale += ((1 + rise * 0.1) * (1 - roamK) + fit * roamK - scale) * Math.min(1, dt * 3);
      const speed = Math.hypot(vel.x, vel.y);

      // ---- orientation ----
      const tapSpin = now - spinAt < 1000 ? ease((now - spinAt) / 1000) * Math.PI * 2 : 0;
      let pitch = 1;
      if (motion === 'float') {
        yaw = Math.sin(t * 0.7 + seed) * 1.15 * roamK;
        roll = Math.sin(t * 1.1) * 0.06 * roamK;
      } else if (motion === 'soar') {
        // Point the nose (drawn pointing up) along the velocity, and barrel-roll a little.
        const target = speed > 20 ? Math.atan2(vel.y, vel.x) + Math.PI / 2 : 0;
        let diff = target - roll;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        roll += diff * Math.min(1, dt * 4) * roamK;
        yaw = Math.sin(t * 1.6) * 0.75 * roamK;
      } else {
        // Swim and fly face their direction of travel with a spring-damped 3D turn.
        if (Math.abs(vel.x) > 18) {
          const wantRight = vel.x > 0;
          const mirror = nativeLeft ? wantRight : !wantRight;
          const targetYaw = mirror ? Math.PI : 0;
          yawVel += ((targetYaw - yaw) * 26 - yawVel * 8) * dt;
        }
        yaw += yawVel * dt;
        const bank = clamp(vel.y * 0.0035, -0.35, 0.35) * (Math.cos(yaw) >= 0 ? 1 : -1);
        roll += (bank - roll) * Math.min(1, dt * 5);
        if (motion === 'fly') pitch = 1 - 0.16 * Math.abs(Math.sin(t * 7.5)) * roamK;
      }
      const yawAll = yaw + tapSpin;
      const cosY = Math.cos(yawAll);
      const sinY = Math.sin(yawAll);

      // ---- render the patch into the pose canvas ----
      const diag = Math.ceil(Math.hypot(w, h) * 1.25 * dpr) + 8;
      if (pose.width !== diag) {
        pose.width = diag;
        pose.height = diag;
      }
      pg.setTransform(1, 0, 0, 1, 0, 0);
      pg.clearRect(0, 0, diag, diag);
      pg.setTransform(dpr, 0, 0, dpr, diag / 2, diag / 2);
      pg.rotate(roll);
      const focal = Math.max(w, h) * 3.2;
      const thickness = Math.max(3, w * 0.035);
      const back = cosY < 0;
      const src = back ? frontM : patch.canvas;
      const sw = src.width / STRIPS;
      const drawLayer = (img: HTMLCanvasElement, offX: number, offY: number) => {
        for (let i = 0; i < STRIPS; i++) {
          // Strip i of the image being drawn. When facing away we draw the mirrored image,
          // so strip i covers original positions 1 - u1 .. 1 - u0.
          const m0 = i / STRIPS;
          const m1 = (i + 1) / STRIPS;
          const u0 = back ? 1 - m0 : m0;
          const u1 = back ? 1 - m1 : m1;
          const x0 = (u0 - 0.5) * w;
          const x1 = (u1 - 0.5) * w;
          const k0 = focal / (focal + x0 * sinY);
          const k1 = focal / (focal + x1 * sinY);
          const sx0 = x0 * cosY * k0;
          const sx1 = x1 * cosY * k1;
          const k = (k0 + k1) / 2;
          // Head-to-tail position along the body for the swim wave and the peel.
          const uh = nativeLeft ? (u0 + u1) / 2 : 1 - (u0 + u1) / 2;
          let yo = 0;
          let hs = h * k * pitch;
          if (motion === 'swim' && roamK > 0) {
            const amp = h * 0.05 * clamp(speed / speedFor, 0.35, 1) * roamK;
            yo += amp * Math.sin(t * 7 - uh * 5.5) * Math.pow(uh, 1.3);
          }
          // Peel: the head lifts first and curls slightly.
          const lift = clamp(peel * 1.35 - uh * 0.6, 0, 1) * (1 - rise);
          yo -= lift * h * 0.07;
          hs *= 1 - lift * 0.1;
          const dx = Math.min(sx0, sx1);
          const dw = Math.abs(sx1 - sx0) + 0.7;
          pg.drawImage(img, i * sw, 0, sw + 0.5, img.height, dx + offX, -hs / 2 + yo + offY, dw, hs);
        }
      };
      // Edge first (shows thickness), then the front face.
      drawLayer(back ? depthM : patch.depth, -sinY * thickness, thickness * 0.55);
      drawLayer(src, 0, 0);
      // Light from the top left: brighter when facing it, darker when turned away.
      pg.globalCompositeOperation = 'source-atop';
      const facing = Math.abs(cosY);
      const lg = pg.createLinearGradient(-w * 0.6, -h * 0.6, w * 0.6, h * 0.6);
      lg.addColorStop(0, `rgba(255,255,255,${0.22 * facing})`);
      lg.addColorStop(0.55, 'rgba(255,255,255,0)');
      lg.addColorStop(1, `rgba(20,10,0,${0.1 + 0.25 * (1 - facing)})`);
      pg.fillStyle = lg;
      pg.fillRect(-diag, -diag, diag * 2, diag * 2);
      pg.globalCompositeOperation = 'source-over';

      // ---- composite onto the overlay ----
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const height = 6 + rise * 22 + roamK * 18 + Math.sin(t * 1.8) * 4 * roamK;
      const bob = (motion === 'float' ? Math.sin(t * 1.5) * 5 : Math.sin(t * 2.3) * 3) * roamK;
      const px = pos.x;
      const py = pos.y + bob;
      const size = diag / dpr;

      // Particles behind the patch.
      const emitEvery = motion === 'soar' ? 0.035 : motion === 'swim' ? 0.55 : motion === 'fly' ? 0.12 : 0.4;
      if (roamK > 0.3 && t - lastEmit > emitEvery) {
        lastEmit = t;
        if (motion === 'swim') {
          const hx = (patch.head.x / patch.width - 0.5) * w * cosY;
          parts.push({ x: px + hx, y: py + (patch.head.y / patch.height - 0.5) * h, vx: (Math.random() - 0.5) * 10, vy: -40, r: 3 + Math.random() * 4, born: t, life: 2.2, kind: 'bubble' });
        } else if (motion === 'soar') {
          const tx = (patch.tail.x / patch.width - 0.5) * w;
          const ty = (patch.tail.y / patch.height - 0.5) * h;
          const ex = px + tx * Math.cos(roll) - ty * Math.sin(roll);
          const ey = py + tx * Math.sin(roll) + ty * Math.cos(roll);
          parts.push({ x: ex, y: ey, vx: -vel.x * 0.35 + (Math.random() - 0.5) * 30, vy: -vel.y * 0.35 + (Math.random() - 0.5) * 30, r: 3 + Math.random() * 4, born: t, life: 0.9, kind: 'smoke' });
        } else if (motion === 'fly') {
          parts.push({ x: px - Math.sign(vel.x || 1) * w * 0.45, y: py + (Math.random() - 0.5) * h * 0.4, vx: -vel.x * 0.25, vy: 0, r: 10 + Math.random() * 14, born: t, life: 0.7, kind: 'streak' });
        } else {
          parts.push({ x: px + (Math.random() - 0.5) * w, y: py + (Math.random() - 0.5) * h, vx: 0, vy: -12, r: 1.5 + Math.random() * 2, born: t, life: 1.6, kind: 'spark' });
        }
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]!;
        const age = t - p.born;
        if (age > p.life) {
          parts.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const k = age / p.life;
        g.globalAlpha = (1 - k) * 0.85;
        if (p.kind === 'bubble') {
          g.strokeStyle = 'rgba(255,255,255,0.9)';
          g.lineWidth = 1.5;
          g.beginPath();
          g.arc(p.x + Math.sin(age * 4 + p.r) * 5, p.y, p.r * (1 + k * 0.4), 0, Math.PI * 2);
          g.stroke();
        } else if (p.kind === 'smoke') {
          g.fillStyle = k < 0.25 ? accent : 'rgba(255,244,228,0.9)';
          g.beginPath();
          g.arc(p.x, p.y, p.r * (1 + k * 1.6), 0, Math.PI * 2);
          g.fill();
        } else if (p.kind === 'streak') {
          g.strokeStyle = 'rgba(255,255,255,0.75)';
          g.lineWidth = 2;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(p.x, p.y);
          g.lineTo(p.x - Math.sign(p.vx || -1) * p.r, p.y);
          g.stroke();
        } else {
          g.fillStyle = 'rgba(255,244,228,0.95)';
          g.beginPath();
          g.arc(p.x, p.y, p.r * (1 - k * 0.5), 0, Math.PI * 2);
          g.fill();
        }
      }
      g.globalAlpha = 1;

      // Shadow: the patch silhouette, darkened and blurred, offset by height.
      g.save();
      g.globalAlpha = 0.18 + 0.1 * (1 - rise);
      g.filter = `brightness(0) blur(${6 + height * 0.25}px)`;
      g.drawImage(pose, px - size / 2 + height * 0.35, py - size / 2 + height * 0.9, size, size);
      g.restore();
      g.drawImage(pose, px - size / 2, py - size / 2, size, size);
      hitBox = { x: px - w / 2, y: py - h / 2, w, h };
    };
    raf = requestAnimationFrame(frame);

    // Tap the patch to make it flip (on the window, so it never blocks buttons).
    const onDown = (e: PointerEvent) => {
      const s = hitBox;
      if (e.clientX >= s.x && e.clientX <= s.x + s.w && e.clientY >= s.y && e.clientY <= s.y + s.h) {
        spinAt = performance.now();
        const tt = (performance.now() - t0) / 1000;
        for (let i = 0; i < 10; i++) {
          parts.push({ x: e.clientX, y: e.clientY, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 80, r: 2 + Math.random() * 3, born: tt, life: 0.9, kind: 'spark' });
        }
        onTapRef.current?.();
      }
    };
    window.addEventListener('pointerdown', onDown);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', onDown);
    };
    // Built once per reveal; anchor and bounds are read live.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal, edges, room]);

  return <canvas ref={canvasRef} className="living-patch" aria-hidden="true" />;
};

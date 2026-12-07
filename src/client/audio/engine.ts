// UNWIND audio engine. Everything is synthesised with the Web Audio API: no audio files,
// no licensing risk, and every knot sounds a little different.
//  - Harp plucks: Karplus-Strong strings rendered into buffers at unlock time.
//  - Pad: soft chord that gains tones as the knot untangles.
//  - Song: a seeded bell melody that doubles as the ranked timer, with a beat grid.

import type { Mood } from '../../shared/api';

const SCALES: Record<Mood, number[]> = {
  dawn: [130.81, 146.83, 164.81, 196.0, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0],
  rain: [174.61, 196.0, 220.0, 261.63, 329.63, 349.23, 392.0, 440.0, 523.25, 659.25],
  night: [110.0, 130.81, 146.83, 164.81, 196.0, 220.0, 261.63, 293.66, 329.63, 392.0],
  ember: [146.83, 164.81, 196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88],
  tide: [98.0, 110.0, 123.47, 146.83, 164.81, 196.0, 220.0, 246.94, 293.66, 329.63],
};

/** Chord tone indices (into the scale) for the four pad voices. */
const PAD_TONES = [0, 2, 3, 5];

type SongNote = { beat: number; degree: number; len: number };

const mulberry32 = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const RHYTHMS: number[][] = [
  [0, 2, 4, 6, 8, 10, 12],
  [0, 3, 4, 6, 8, 11, 12],
  [0, 2, 3, 4, 8, 10, 12],
  [0, 4, 6, 8, 9, 10, 12],
];

/** A gentle 4-bar-phrase melody: stepwise motion, phrase ends on chord tones, final cadence on the tonic. */
export const composeSong = (seed: number, totalBeats: number): SongNote[] => {
  const r = mulberry32(seed);
  const notes: SongNote[] = [];
  let deg = 5;
  const phrases = Math.floor(totalBeats / 16);
  for (let ph = 0; ph < phrases; ph++) {
    const rhythm = RHYTHMS[Math.floor(r() * RHYTHMS.length)]!;
    rhythm.forEach((b, i) => {
      const last = i === rhythm.length - 1;
      if (last) deg = ph === phrases - 1 ? 5 : [5, 7, 3][Math.floor(r() * 3)]!;
      else deg = Math.max(2, Math.min(9, deg + [-2, -1, -1, 1, 1, 2, 0][Math.floor(r() * 7)]!));
      notes.push({ beat: ph * 16 + b, degree: deg, len: last ? 4 : 2 });
    });
  }
  return notes;
};

/** Background music level (was 0.32; raised about 5 dB after playtest feedback that it was too quiet). */
const MUSIC_LEVEL = 0.56;

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private pluckBus!: GainNode;
  private reverbIn!: GainNode;
  private plucks = new Map<number, { buffer: AudioBuffer; rate: number }>();
  private mood: Mood = 'dawn';
  private voices = 0;
  private padVoices: GainNode[] = [];
  private padOut: GainNode | null = null;
  private songTimer: number | null = null;
  private songStart = 0;
  private beatDur = 0.8;
  private songNotes: SongNote[] = [];
  private songCursor = 0;
  private songBeats = 0;
  private songEndCb: (() => void) | null = null;
  private heartbeatFrom = Infinity;
  // Music bed
  private musicBus: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStart = 0;
  private musicBpm = 72;
  private musicStep = 0;
  private musicSparse = false;
  private noise: AudioBuffer | null = null;
  private nextHeartbeat = 0;
  muted = typeof localStorage !== 'undefined' && localStorage.getItem('unwind-muted') === '1';

  get ready(): boolean {
    return this.ctx !== null;
  }

  /** Must be called from a user gesture (tap or click). */
  unlock(mood: Mood): void {
    this.mood = mood;
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC({ latencyHint: 'interactive' });
      this.ctx = ctx;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.knee.value = 8;
      limiter.ratio.value = 6;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.2;
      limiter.connect(ctx.destination);
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(limiter);

      const reverb = ctx.createConvolver();
      reverb.buffer = this.makeImpulse(2.8);
      const wet = ctx.createGain();
      wet.gain.value = 0.32;
      this.reverbIn = ctx.createGain();
      this.reverbIn.connect(reverb);
      reverb.connect(wet);
      wet.connect(this.master);

      const tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 5200;
      this.pluckBus = ctx.createGain();
      this.pluckBus.gain.value = 0.55;
      this.pluckBus.connect(tone);
      tone.connect(this.master);
      tone.connect(this.reverbIn);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.prepareScale();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    localStorage.setItem('unwind-muted', m ? '1' : '0');
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
  }

  private makeImpulse(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        lp = lp * 0.6 + (Math.random() * 2 - 1) * 0.4;
        d[i] = lp * Math.pow(1 - i / len, 3.2);
      }
    }
    return buf;
  }

  /** Karplus-Strong plucked string, rendered once per pitch. */
  private renderPluck(freq: number): { buffer: AudioBuffer; rate: number } {
    const ctx = this.ctx!;
    const sr = ctx.sampleRate;
    const period = Math.max(2, Math.round(sr / freq));
    const actual = sr / period;
    const dur = 2.6;
    const len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);
    const ring = new Float32Array(period);
    let prev = 0;
    for (let i = 0; i < period; i++) {
      const n = Math.random() * 2 - 1;
      prev = prev * 0.45 + n * 0.55;
      ring[i] = prev;
    }
    const decay = Math.pow(0.0008, 1 / (actual * dur));
    let idx = 0;
    for (let i = 0; i < len; i++) {
      const a = ring[idx]!;
      const b = ring[(idx + 1) % period]!;
      ring[idx] = (a * 0.5 + b * 0.5) * decay;
      const attack = i < 90 ? i / 90 : 1;
      out[i] = a * attack;
      idx = (idx + 1) % period;
    }
    return { buffer: buf, rate: freq / actual };
  }

  private prepareScale(): void {
    for (const f of SCALES[this.mood]) {
      const key = Math.round(f * 2 * 100);
      if (!this.plucks.has(key)) this.plucks.set(key, this.renderPluck(f * 2));
    }
  }

  /** Map a thread length (0..1 of the hoop) to a scale degree: longer thread, lower note. */
  degreeForLength(len: number): number {
    return Math.max(0, Math.min(9, Math.round((1 - Math.min(len, 0.8) / 0.8) * 9)));
  }

  pluck(degree: number, opts: { detuneCents?: number; volume?: number; pan?: number; when?: number } = {}): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    if (this.voices > 22) return;
    const f = SCALES[this.mood][Math.max(0, Math.min(9, degree))]! * 2;
    const p = this.plucks.get(Math.round(f * 100));
    if (!p) return;
    const t = opts.when ?? ctx.currentTime;
    const playOne = (cents: number, vol: number) => {
      const src = ctx.createBufferSource();
      src.buffer = p.buffer;
      src.playbackRate.value = p.rate * Math.pow(2, cents / 1200);
      const g = ctx.createGain();
      g.gain.value = vol;
      const pan = ctx.createStereoPanner();
      pan.pan.value = Math.max(-1, Math.min(1, opts.pan ?? 0));
      src.connect(g).connect(pan).connect(this.pluckBus);
      this.voices++;
      src.onended = () => {
        this.voices--;
        src.disconnect();
      };
      src.start(t);
    };
    const vol = opts.volume ?? 0.5;
    const det = opts.detuneCents ?? 0;
    playOne(det, vol);
    if (det !== 0) playOne(-det * 0.6, vol * 0.55);
  }

  /** FM bell, used for the song melody and chimes. */
  bell(freq: number, opts: { when?: number; volume?: number; decay?: number } = {}): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const t = opts.when ?? ctx.currentTime;
    const decay = opts.decay ?? 2.4;
    const car = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const amp = ctx.createGain();
    car.frequency.value = freq;
    mod.frequency.value = freq * 3.51;
    modGain.gain.setValueAtTime(freq * 1.4, t);
    modGain.gain.exponentialRampToValueAtTime(freq * 0.05, t + decay * 0.6);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(opts.volume ?? 0.12, t + 0.006);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    mod.connect(modGain).connect(car.frequency);
    car.connect(amp);
    amp.connect(this.master);
    amp.connect(this.reverbIn);
    car.start(t);
    mod.start(t);
    car.stop(t + decay + 0.05);
    mod.stop(t + decay + 0.05);
  }

  /** Short soft click for UI taps. */
  tap(volume = 0.18): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.03);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.value = volume;
    src.connect(bp).connect(g).connect(this.master);
    src.start(t);
  }

  /** Low soft thump for pin drops and heartbeats. */
  thump(freq = 70, volume = 0.25, when?: number): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const t = when ?? ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(freq * 1.6, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.08);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.3);
  }

  chime(): void {
    const s = SCALES[this.mood];
    this.bell(s[7]! * 2, { volume: 0.07, decay: 1.6 });
  }

  correct(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = SCALES[this.mood];
    [5, 7, 8, 9].forEach((d, i) => this.bell(s[d]! * 2, { when: ctx.currentTime + i * 0.09, volume: 0.1, decay: 1.8 }));
  }

  wrong(): void {
    this.pluck(0, { detuneCents: 45, volume: 0.6 });
    this.thump(55, 0.18);
  }

  /** A guess heart lost: two soft falling bell notes. */
  heartLost(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = SCALES[this.mood];
    this.bell(s[4]! * 2, { when: ctx.currentTime + 0.12, volume: 0.06, decay: 1.2 });
    this.bell(s[2]! * 2, { when: ctx.currentTime + 0.27, volume: 0.05, decay: 1.6 });
  }

  /** Soft paper swish as a sheet slides up (Guess, Share, Leaderboard, Calendar, Settings). */
  swish(volume = 0.09): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const t = ctx.currentTime;
    const dur = 0.24;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const k = i / len;
      d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * k) * (1 - k * 0.4);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(700, t);
    bp.frequency.exponentialRampToValueAtTime(2600, t + dur);
    const g = ctx.createGain();
    g.gain.value = volume;
    src.connect(bp).connect(g).connect(this.master);
    src.start(t);
  }

  /** Score count-up tick: a tiny wood click that rises in pitch as the total climbs (p 0..1). */
  tick(p: number): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = 880 + p * 880;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.035, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.06);
  }

  /** Streak milestone: a quick rising sparkle, then a held high bell. */
  milestone(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = SCALES[this.mood];
    [5, 6, 7, 8, 9].forEach((d, i) => this.bell(s[d]! * 2, { when: ctx.currentTime + i * 0.06, volume: 0.06, decay: 1 }));
    this.bell(s[9]! * 4, { when: ctx.currentTime + 0.38, volume: 0.05, decay: 3 });
  }

  /** Tapping Purl: a little two-note squeak. */
  boop(): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const t = ctx.currentTime;
    [0, 0.09].forEach((dt, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(i ? 760 : 560, t + dt);
      o.frequency.exponentialRampToValueAtTime(i ? 1240 : 980, t + dt + 0.08);
      g.gain.setValueAtTime(0.0001, t + dt);
      g.gain.exponentialRampToValueAtTime(0.11, t + dt + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.12);
      o.connect(g).connect(this.master);
      o.start(t + dt);
      o.stop(t + dt + 0.14);
    });
  }

  close(): void {
    this.pluck(4, { detuneCents: 20, volume: 0.45 });
  }

  // ---------- Pad ----------

  startPad(): void {
    const ctx = this.ctx;
    if (!ctx || this.padOut) return;
    const s = SCALES[this.mood];
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.4;
    this.padOut = ctx.createGain();
    this.padOut.gain.value = 0.0001;
    this.padOut.gain.setTargetAtTime(0.12, ctx.currentTime, 1.2);
    filter.connect(this.padOut);
    this.padOut.connect(this.master);
    this.padOut.connect(this.reverbIn);
    this.padVoices = PAD_TONES.map((deg, i) => {
      const v = ctx.createGain();
      v.gain.value = i === 0 ? 0.3 : 0;
      [-6, 6].forEach((cents) => {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = s[deg]!;
        o.detune.value = cents;
        o.connect(v);
        o.start();
      });
      v.connect(filter);
      return v;
    });
  }

  setProgress(p: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.padVoices.forEach((v, i) => {
      const on = i === 0 || p >= i / PAD_TONES.length;
      v.gain.setTargetAtTime(on ? 0.3 : 0, ctx.currentTime, 0.6);
    });
  }

  stopPad(fade = 1.5): void {
    const ctx = this.ctx;
    if (!ctx || !this.padOut) return;
    const out = this.padOut;
    out.gain.setTargetAtTime(0.0001, ctx.currentTime, fade / 3);
    setTimeout(() => out.disconnect(), fade * 1000 + 200);
    this.padOut = null;
    this.padVoices = [];
  }

  // ---------- Song timer ----------

  startSong(seed: number, bpm: number, seconds: number, onEnd: () => void): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.stopSong();
    this.songBpm = bpm;
    this.pausedAt = null;
    this.beatDur = 60 / bpm;
    this.songBeats = Math.floor(seconds / this.beatDur);
    this.songNotes = composeSong(seed, this.songBeats);
    this.songCursor = 0;
    this.songStart = ctx.currentTime + 0.25;
    this.songEndCb = onEnd;
    this.heartbeatFrom = this.songStart + seconds - 10;
    this.syncMusic(this.songStart, bpm);
    this.nextHeartbeat = this.heartbeatFrom;
    const tick = () => {
      const now = ctx.currentTime;
      const horizon = now + 0.2;
      const s = SCALES[this.mood];
      while (this.songCursor < this.songNotes.length) {
        const n = this.songNotes[this.songCursor]!;
        const t = this.songStart + n.beat * this.beatDur;
        if (t > horizon) break;
        if (t >= now - 0.05) this.bell(s[n.degree]! * 2, { when: Math.max(t, now), volume: 0.055, decay: 2.2 + n.len * 0.3 });
        this.songCursor++;
      }
      while (this.nextHeartbeat < horizon && this.nextHeartbeat < this.songStart + this.songBeats * this.beatDur) {
        if (this.nextHeartbeat >= now - 0.05) this.thump(52, 0.22, Math.max(this.nextHeartbeat, now));
        this.nextHeartbeat += this.beatDur;
      }
      if (now >= this.songStart + this.songBeats * this.beatDur) {
        const cb = this.songEndCb;
        this.stopSong();
        cb?.();
      }
    };
    this.songTick = tick;
    this.songTimer = window.setInterval(tick, 30);
  }

  stopSong(): void {
    if (this.songTimer !== null) window.clearInterval(this.songTimer);
    this.songTimer = null;
    this.songTick = null;
    this.songEndCb = null;
    this.pausedAt = null;
  }

  private songTick: (() => void) | null = null;
  private songBpm = 72;
  private pausedAt: number | null = null;

  /** Stop the clock (a menu is open or the app is hidden). The song picks up where it left off. */
  pauseSong(): void {
    if (!this.ctx || this.songTimer === null || this.pausedAt !== null) return;
    window.clearInterval(this.songTimer);
    this.songTimer = null;
    this.pausedAt = this.ctx.currentTime;
  }

  resumeSong(): void {
    const ctx = this.ctx;
    if (!ctx || this.pausedAt === null || !this.songTick) return;
    const gap = ctx.currentTime - this.pausedAt;
    this.pausedAt = null;
    this.songStart += gap;
    this.heartbeatFrom += gap;
    this.nextHeartbeat += gap;
    this.syncMusic(this.songStart, this.songBpm);
    this.songTimer = window.setInterval(this.songTick, 30);
  }

  get songPaused(): boolean {
    return this.pausedAt !== null;
  }

  /** Seconds elapsed in the song (negative before it starts), frozen while paused. */
  songElapsed(): number {
    if (!this.ctx) return 0;
    return (this.pausedAt ?? this.ctx.currentTime) - this.songStart;
  }

  songDuration(): number {
    return this.songBeats * this.beatDur;
  }

  /** Signed distance in ms from the nearest beat, or null if no song is running. */
  beatOffsetMs(): number | null {
    if (!this.ctx || this.songTimer === null || this.pausedAt !== null) return null;
    const e = this.ctx.currentTime - this.songStart;
    const nearest = Math.round(e / this.beatDur) * this.beatDur;
    return (e - nearest) * 1000;
  }

  /** 0..1 phase within the current beat, for visual pulses. */
  beatPhase(): number {
    if (!this.ctx || this.songTimer === null) return 0;
    const e = (this.ctx.currentTime - this.songStart) / this.beatDur;
    return e - Math.floor(e);
  }

  // ---------- Finales ----------

  finale(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.stopSong();
    const t0 = ctx.currentTime + 0.05;
    const s = SCALES[this.mood];
    const up = [0, 2, 4, 5, 7, 9, 8, 7, 5];
    up.forEach((d, i) => this.pluck(d, { when: t0 + i * 0.13, volume: 0.55, pan: (i / up.length) * 1.2 - 0.6 }));
    [5, 7, 9].forEach((d, i) => this.bell(s[d]! * 2, { when: t0 + 1.3 + i * 0.32, volume: 0.09, decay: 3.2 }));
    this.bell(s[5]! * 4, { when: t0 + 2.4, volume: 0.06, decay: 4 });
    this.stopPad(3);
  }

  timeout(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t0 = ctx.currentTime;
    [9, 8, 7, 6, 5, 4, 3, 2, 1, 0].forEach((d, i) => this.pluck(d, { when: t0 + i * 0.06, volume: 0.35, detuneCents: i > 6 ? 18 : 0 }));
  }

  // ---------- Music bed ----------
  // A soft lo-fi groove in the knot's key and tempo: kick, brushed hats with a little swing,
  // a warm bass line and gentle chord stabs. During play it thins to drums and bass so the
  // harp plucks and the untangling pad stay in front. It locks to the song timer's beat.

  private noiseBuffer(): AudioBuffer {
    if (!this.noise) {
      const ctx = this.ctx!;
      const len = ctx.sampleRate;
      const b = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
    }
    return this.noise;
  }

  private kick(t: number, vol: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    o.connect(g).connect(this.musicBus!);
    o.start(t);
    o.stop(t + 0.4);
  }

  private hat(t: number, vol: number, len = 0.05): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer();
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(hp).connect(g).connect(this.musicBus!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + len + 0.02);
  }

  private brush(t: number, vol: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2200;
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    src.connect(bp).connect(g).connect(this.musicBus!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + 0.25);
  }

  private bass(t: number, freq: number, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.setTargetAtTime(0.0001, t + dur * 0.7, dur * 0.25);
    o.connect(lp).connect(g).connect(this.musicBus!);
    o.start(t);
    o.stop(t + dur + 0.3);
  }

  private keys(t: number, freqs: number[], dur: number, vol: number): void {
    const ctx = this.ctx!;
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o.type = 'sine';
      o2.type = 'triangle';
      o.frequency.value = f;
      o2.frequency.value = f * 2;
      o2.detune.value = 4;
      const g = ctx.createGain();
      const g2 = ctx.createGain();
      g2.gain.value = 0.18;
      const at = t + i * 0.025;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(vol, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(g);
      o2.connect(g2).connect(g);
      g.connect(this.musicBus!);
      g.connect(this.reverbIn);
      o.start(at);
      o2.start(at);
      o.stop(at + dur + 0.05);
      o2.stop(at + dur + 0.05);
    });
  }

  /** Start (or keep) the music bed. Safe to call repeatedly. */
  startMusic(mood: Mood, bpm: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    // Already playing: re-anchor the grid so a new tempo continues from now without a jump.
    if (this.musicTimer !== null && bpm !== this.musicBpm) {
      this.musicStart = ctx.currentTime + 0.05 - this.musicStep * (60 / bpm / 4);
    }
    this.mood = mood;
    this.musicBpm = bpm;
    if (!this.musicBus) {
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.0001;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 6000;
      this.musicBus.connect(lp).connect(this.master);
    }
    this.musicBus.gain.setTargetAtTime(this.musicOn ? MUSIC_LEVEL * this.musicLevel : 0.0001, ctx.currentTime, 1.2);
    if (this.musicTimer !== null) return;
    this.musicStart = ctx.currentTime + 0.1;
    this.musicStep = 0;
    const step = () => 60 / this.musicBpm / 4; // sixteenth notes
    const tick = () => {
      const now = ctx.currentTime;
      const horizon = now + 0.25;
      const s16 = step();
      for (;;) {
        // Light swing on the off sixteenths.
        const swing = this.musicStep % 2 === 1 ? s16 * 0.16 : 0;
        const t = this.musicStart + this.musicStep * s16 + swing;
        if (t > horizon) break;
        if (t >= now - 0.02 && !this.muted) this.playStep(this.musicStep, Math.max(t, now), s16);
        this.musicStep++;
      }
    };
    this.musicTimer = window.setInterval(tick, 40);
  }

  private playStep(n: number, t: number, s16: number): void {
    const sc = SCALES[this.mood];
    const inBar = n % 16;
    const bar = Math.floor(n / 16) % 4;
    // Chord roots per bar (scale degrees): a calm I, vi, IV, V shape inside the pentatonic set.
    const roots = [0, 4, 3, 2];
    const root = roots[bar]!;
    const sparse = this.musicSparse;
    if (inBar === 0 || inBar === 10) this.kick(t, inBar === 0 ? 0.42 : 0.26);
    if (inBar === 4 || inBar === 12) this.brush(t, 0.07);
    if (inBar % 2 === 0) this.hat(t, inBar % 4 === 2 ? 0.035 : 0.02);
    if (inBar === 0) this.bass(t, sc[root]! / 2, s16 * 7, 0.2);
    if (inBar === 8) this.bass(t, sc[(root + 2) % sc.length]! / 2, s16 * 5, 0.14);
    if (!sparse && (inBar === 0 || inBar === 6)) {
      const chord = [sc[root]!, sc[(root + 2) % sc.length]!, sc[(root + 4) % sc.length]!].map((f) => f * 2);
      this.keys(t, chord, s16 * (inBar === 0 ? 5 : 3), inBar === 0 ? 0.05 : 0.03);
    }
  }

  /** During play the bed thins to drums and bass, so the untangling sounds stay in front. */
  setMusicSparse(sparse: boolean): void {
    this.musicSparse = sparse;
  }

  /** Re-align the groove to a new downbeat (the song timer's start). */
  syncMusic(at: number, bpm: number): void {
    if (this.musicTimer === null || !this.ctx) return;
    this.musicBpm = bpm;
    const s16 = 60 / bpm / 4;
    const steps = Math.max(0, Math.ceil((this.ctx.currentTime + 0.1 - at) / s16));
    this.musicStart = at;
    this.musicStep = Math.ceil(steps / 16) * 16;
  }

  duckMusic(level: number, seconds = 0.6): void {
    this.musicLevel = level;
    if (!this.ctx || !this.musicBus) return;
    this.musicBus.gain.setTargetAtTime(Math.max(0.0001, MUSIC_LEVEL * level * (this.musicOn ? 1 : 0)), this.ctx.currentTime, seconds / 3);
  }

  /** The Music setting: the bed fades out but game sounds and the song timer stay. */
  musicOn = true;
  private musicLevel = 1;
  setMusicOn(on: boolean): void {
    this.musicOn = on;
    this.duckMusic(this.musicLevel, 0.9);
  }

  lantern(): void {
    const s = SCALES[this.mood];
    this.bell(s[8 + Math.floor(Math.random() * 2)]! * 2, { volume: 0.03, decay: 1.4 });
  }
}

export const audio = new AudioEngine();

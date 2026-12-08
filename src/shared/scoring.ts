// Scoring rules shared by the server (the real score), the guess box ("Worth up to N points") and the
// local preview. A ranked round has four parts and tops out at 1000: guess 600, in time 250, moves
// 100, on the beat 50. Revised 2026-12-08: par is reachable, wrong guesses cost, time left counts.

import type { SeedKnot } from './knots';

/** Guesses per round (hearts). */
export const GUESSES = 3;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Each wrong guess takes this share off the guess points (a "close" answer is free). */
export const WRONG_GUESS_COST = 0.25;

/**
 * Guess points: 600 when called at the very start, falling as the picture appears (progress p from 0
 * to 1), less a quarter for each wrong guess before it. Three blind stabs are no longer free.
 */
export const guessPoints = (p: number, wrongGuesses = 0): number =>
  Math.round(600 * Math.pow(1 - clamp01(p), 1.2) * Math.max(0, 1 - WRONG_GUESS_COST * wrongGuesses));

type Shape = Pick<SeedKnot, 'home' | 'edges' | 'anchors'>;

/**
 * The fewest drags that can solve a drawing: every pin the player moves needs one, except end pins
 * (one thread) that glide home once their neighbour is sewn. Two end pins joined only to each other
 * still need one drag between them.
 */
export const fewestMoves = (k: Shape): number => {
  const free = k.home.map((_, i) => i).filter((i) => !k.anchors.includes(i));
  const degree = (i: number) => k.edges.filter(([a, b]) => a === i || b === i).length;
  const ends = new Set(free.filter((i) => degree(i) === 1));
  const endPairs = k.edges.filter(([a, b]) => ends.has(a) && ends.has(b)).length;
  return free.length - ends.size + endPairs;
};

/**
 * Par: two moves of slack over a perfect round, so every golf label can be reached (perfect is an
 * eagle). Before this, par was 75% of the pins, which on 9 of the 11 drawings was below what a
 * perfect round needs.
 */
export const parFor = (k: Shape): number => fewestMoves(k) + 2;

/** Moves points: 50 at par, 25 more per move under it (a perfect round gets 100), 10 less per move over. */
export const parPoints = (moves: number, par: number): number => {
  const d = par - moves;
  return Math.max(0, Math.min(100, 50 + (d > 0 ? d * 25 : d * 10)));
};

/**
 * In time: 150 for beating the clock, plus up to 100 for the share of it left, so a quick finish
 * beats a last second one. A late finish gets nothing here (the other parts still count).
 */
export const inTimePoints = (inTime: boolean, usedMs: number, songSeconds: number): number => {
  if (!inTime) return 0;
  const left = clamp01(1 - usedMs / Math.max(1, songSeconds * 1000));
  return 150 + Math.round(100 * left);
};

type Edges = readonly (readonly [number, number])[];

/**
 * Drags still needed once some pins are sewn (anchors count as sewn). The same rule as fewestMoves:
 * end pins glide home after their neighbour, except two end pins joined only to each other.
 */
export const movesLeft = (edges: Edges, sewn: readonly boolean[]): number => {
  const degree = sewn.map(() => 0);
  edges.forEach(([a, b]) => {
    degree[a] = (degree[a] ?? 0) + 1;
    degree[b] = (degree[b] ?? 0) + 1;
  });
  const open = sewn.flatMap((s, i) => (s ? [] : [i]));
  const ends = new Set(open.filter((i) => degree[i] === 1));
  const endPairs = edges.filter(([a, b]) => ends.has(a) && ends.has(b)).length;
  return open.length - ends.size + endPairs;
};

export type LiveRound = {
  /** Share of movable pins sewn, 0 to 1. */
  progress: number;
  moves: number;
  /** Fewest drags still needed (movesLeft). */
  movesLeft: number;
  par: number;
  calledAtP: number | null;
  wrongGuesses: number;
  /** Still inside the song. */
  inTime: boolean;
  usedMs: number;
  songSeconds: number;
};

/**
 * The score shown during a ranked round. A correct guess counts in full at once. The clock and moves
 * parts are earned pin by pin, valued as if the round ended now at this pace (the moves so far plus
 * the fewest still needed). On the last pin it equals the final score before the on the beat bonus.
 */
export const liveScore = (r: LiveRound): number => {
  const guess = r.calledAtP === null ? 0 : guessPoints(r.calledAtP, r.wrongGuesses);
  const rest = inTimePoints(r.inTime, r.usedMs, r.songSeconds) + parPoints(r.moves + r.movesLeft, r.par);
  return guess + Math.round(clamp01(r.progress) * rest);
};

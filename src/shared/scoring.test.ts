/// <reference types="node" />
// The scoring rules. Run with `npm run test:unit`.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SEED_KNOTS } from './knots';
import { fewestMoves, guessPoints, inTimePoints, liveScore, movesLeft, parFor, parPoints, type LiveRound } from './scoring';

void test('par can be beaten on every drawing: a perfect round is an eagle worth 100', () => {
  for (const k of SEED_KNOTS) {
    const best = fewestMoves(k);
    const par = parFor(k);
    assert.equal(par - best, 2, `${k.answer}: par is two over a perfect round`);
    assert.equal(parPoints(best, par), 100, `${k.answer}: perfect round`);
    assert.equal(parPoints(best + 1, par), 75, `${k.answer}: birdie`);
    assert.equal(parPoints(par, par), 50, `${k.answer}: par`);
    assert.equal(parPoints(par + 1, par), 40, `${k.answer}: bogey`);
    assert.equal(parPoints(par + 5, par), 0, `${k.answer}: far over`);
  }
  // End pins glide home by themselves: the whale has two, the crown none.
  const by = (a: string) => SEED_KNOTS.find((k) => k.answer === a)!;
  assert.equal(fewestMoves(by('whale')), 16);
  assert.equal(fewestMoves(by('crown')), 7);
});

void test('guess points fall as the picture appears, and each wrong guess takes a quarter off', () => {
  assert.equal(guessPoints(0), 600);
  assert.equal(guessPoints(0.3), 391);
  assert.equal(guessPoints(1), 0);
  assert.equal(guessPoints(0, 1), 450);
  assert.equal(guessPoints(0, 2), 300);
  assert.ok(guessPoints(0.3, 1) < guessPoints(0.3));
});

void test('in time: 150 for beating the clock, up to 100 more for the time left', () => {
  assert.equal(inTimePoints(false, 10_000, 100), 0);
  assert.equal(inTimePoints(true, 0, 100), 250);
  assert.equal(inTimePoints(true, 50_000, 100), 200);
  assert.equal(inTimePoints(true, 100_000, 100), 150);
  // The 3 s of network slack past the clock still counts as in time, with nothing left.
  assert.equal(inTimePoints(true, 102_000, 100), 150);
  assert.ok(inTimePoints(true, 30_000, 100) > inTimePoints(true, 60_000, 100), 'quicker is better');
});

void test('moves left: nothing sewn needs a perfect round, everything sewn needs none', () => {
  for (const k of SEED_KNOTS) {
    const anchorsOnly = k.home.map((_, i) => k.anchors.includes(i));
    assert.equal(movesLeft(k.edges, anchorsOnly), fewestMoves(k), `${k.answer}: start`);
    assert.equal(movesLeft(k.edges, k.home.map(() => true)), 0, `${k.answer}: done`);
  }
  // Sewing the centre lets its three end pins glide. A lone pair of end pins needs one drag, then the other glides.
  const star: [number, number][] = [[0, 1], [0, 2], [0, 3], [4, 5]];
  assert.equal(movesLeft(star, [false, false, false, false, false, false]), 2);
  assert.equal(movesLeft(star, [true, false, false, false, false, false]), 1);
  assert.equal(movesLeft(star, [true, true, true, true, false, false]), 1);
  assert.equal(movesLeft(star, [true, true, true, true, true, false]), 0);
});

void test('the live score starts at zero, grows pin by pin and lands on the final score', () => {
  const round = (over: Partial<LiveRound>): LiveRound => ({
    progress: 0, moves: 0, movesLeft: 12, par: 14, calledAtP: null, wrongGuesses: 0, inTime: true, usedMs: 0, songSeconds: 80, ...over,
  });
  assert.equal(liveScore(round({})), 0, 'nothing sewn, nothing guessed');
  // Half the pins sewn in six perfect moves, 20 s in: half of (in time + a perfect moves part).
  const half = liveScore(round({ progress: 0.5, moves: 6, movesLeft: 6, usedMs: 20_000 }));
  assert.equal(half, Math.round(0.5 * (inTimePoints(true, 20_000, 80) + 100)));
  assert.ok(liveScore(round({ progress: 0.6, moves: 7, movesLeft: 5, usedMs: 22_000 })) > half, 'sewing a pin raises it');
  assert.ok(liveScore(round({ progress: 0.5, moves: 7, movesLeft: 6, usedMs: 22_000 })) < half, 'a wasted drag costs');
  // A correct guess counts in full at once, less a quarter per wrong guess before it.
  assert.equal(liveScore(round({ calledAtP: 0.3 })), guessPoints(0.3));
  assert.equal(liveScore(round({ calledAtP: 0.3, wrongGuesses: 1 })), guessPoints(0.3, 1));
  // Out of time: the clock part is gone, the rest stays.
  assert.equal(liveScore(round({ progress: 0.5, moves: 6, movesLeft: 6, inTime: false })), 50);
  // The last pin: guess + in time + moves, the final score before the on the beat bonus.
  const last = round({ progress: 1, moves: 15, movesLeft: 0, calledAtP: 0.4, wrongGuesses: 1, usedMs: 61_000 });
  assert.equal(liveScore(last), guessPoints(0.4, 1) + inTimePoints(true, 61_000, 80) + parPoints(15, 14));
});

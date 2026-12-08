/// <reference types="node" />
// The scoring rules. Run with `npm run test:unit`.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SEED_KNOTS } from './knots';
import { fewestMoves, guessPoints, inTimePoints, parFor, parPoints } from './scoring';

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

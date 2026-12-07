/// <reference types="node" />
// Every drawing in the daily queue and the knot library must be playable and fair.
// Run with `npm run test:unit`.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countCrossings, LOCK } from './geometry';
import { ALL_KNOTS, LIBRARY } from './library';
import { SEED_KNOTS } from './knots';
import { drawingProblems, MAKER_LIMITS } from './maker';
import { scrambleKnot } from './scramble';

const outlineOf = (k: (typeof ALL_KNOTS)[number]) => k.edges.filter((_, i) => k.edgeKinds[i] === 'outline');

void test('the library has lots of drawings on every shelf', () => {
  assert.ok(LIBRARY.length >= 120, `only ${LIBRARY.length} drawings`);
  const shelves = new Set(LIBRARY.map((k) => k.shelf));
  assert.ok(shelves.size >= 8, `only ${shelves.size} shelves`);
});

void test('ids, numbers and answers are unique', () => {
  const ids = new Set(ALL_KNOTS.map((k) => k.id));
  assert.equal(ids.size, ALL_KNOTS.length, 'duplicate id');
  const answers = new Set(ALL_KNOTS.map((k) => k.answer));
  assert.equal(answers.size, ALL_KNOTS.length, 'duplicate answer');
  ALL_KNOTS.forEach((k, i) => assert.equal(k.number, i + 1, `${k.id} is numbered ${k.number}`));
});

void test('every library drawing passes the knot maker rules', () => {
  for (const k of LIBRARY) {
    const problems = drawingProblems(k.home, outlineOf(k));
    assert.deepEqual(problems, [], `${k.answer}: ${problems.join(' ')}`);
  }
});

/** Hand-made seed knots may use the whole board (pins are clamped at 0.455); library drawings keep to the maker's disc. */
const SEED_IDS = new Set(SEED_KNOTS.map((k) => k.id));

void test('every drawing sits inside the playable disc, untangled', () => {
  for (const k of ALL_KNOTS) {
    const limit = SEED_IDS.has(k.id) ? 0.455 : MAKER_LIMITS.radius + 0.005;
    for (const p of k.home) {
      const r = Math.hypot(p.x - 0.5, p.y - 0.5);
      assert.ok(r <= limit, `${k.answer} reaches ${r.toFixed(3)} from the centre`);
    }
    assert.equal(countCrossings(k.home, k.edges), 0, `${k.answer} crosses itself when solved`);
  }
});

void test('answers are accepted and anchors are set', () => {
  for (const k of ALL_KNOTS) {
    assert.ok(k.aliases.includes(k.answer), `${k.answer} is not among its own aliases`);
    assert.ok(k.anchors.length >= 1 && k.anchors.length <= 3, `${k.answer} has ${k.anchors.length} anchors`);
    // A drawing with a closed loop has an area to embroider; an open line (a question mark) may not.
    const closed = outlineOf(k).length >= k.home.length;
    if (closed) assert.ok(k.regions.length >= 1, `${k.answer} has a loop but no regions to fill`);
  }
});

void test('every drawing scrambles into a fair tangle', () => {
  for (const k of ALL_KNOTS) {
    const s = scrambleKnot(k, k.seed, [20, 28]);
    const crossings = countCrossings(s, k.edges);
    assert.ok(crossings >= 6, `${k.answer} starts with only ${crossings} crossings`);
    k.home.forEach((h, i) => {
      if (k.anchors.includes(i)) return;
      const p = s[i]!;
      assert.ok(Math.hypot(p.x - h.x, p.y - h.y) > LOCK, `${k.answer}: pin ${i} starts already home`);
    });
  }
});

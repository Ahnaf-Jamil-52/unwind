/// <reference types="node" />
// Every room keeps the logo and the text on its backdrop readable. Run with `npm run test:unit`.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrast, logoFor, ROOMS } from './rooms';

void test('the logo reaches 3:1 on every room backdrop', () => {
  for (const r of ROOMS) {
    const logo = logoFor(r);
    const worst = Math.min(contrast(logo, r.bgTop), contrast(logo, r.bgBottom));
    assert.ok(worst >= 3, `${r.id}: logo ${logo} only reaches ${worst.toFixed(2)}`);
  }
});

void test('text on the backdrop reaches 3:1 (large, bold HUD text)', () => {
  for (const r of ROOMS) {
    const solid = r.onBg.startsWith('#') ? r.onBg : null;
    if (!solid) continue;
    const worst = Math.min(contrast(solid, r.bgTop), contrast(solid, r.bgBottom));
    assert.ok(worst >= 3, `${r.id}: text ${solid} only reaches ${worst.toFixed(2)}`);
  }
});

void test('room ids are unique', () => {
  assert.equal(new Set(ROOMS.map((r) => r.id)).size, ROOMS.length);
});

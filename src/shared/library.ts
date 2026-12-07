// The knot library: every hand-made drawing, in daily order, with its shelf. Moderators and judges
// can play any of them as a practice round (GET /api/library); the daily queue walks the same list.
// tests: src/shared/library.test.ts checks every drawing.

import { SEED_KNOTS, type SeedKnot } from './knots';
import type { Shelf } from './shelves';

export type { Shelf };

export type LibraryKnot = SeedKnot & { shelf: Shelf };

const SEED_SHELF: Record<string, Shelf> = {
  k_whale: 'sea',
  k_bird: 'animals',
  k_cat: 'animals',
  k_sailboat: 'sea',
  k_rocket: 'travel',
  k_fish: 'sea',
  k_tree: 'outdoors',
  k_umbrella: 'things',
  k_mushroom: 'outdoors',
  k_key: 'things',
  k_crown: 'things',
};

/** The whole collection in daily order, numbered 1..N for the library. */
export const ALL_KNOTS: LibraryKnot[] = SEED_KNOTS.map((k, i) => ({ ...k, shelf: SEED_SHELF[k.id] ?? 'things', number: i + 1 }));

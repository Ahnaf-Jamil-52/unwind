// Library shelves (kept apart from the drawings so the client can list them without the answers).

export type Shelf = 'animals' | 'sea' | 'outdoors' | 'travel' | 'things';

export const SHELVES: { id: Shelf; label: string }[] = [
  { id: 'animals', label: 'Animals' },
  { id: 'sea', label: 'Sea' },
  { id: 'outdoors', label: 'Outdoors' },
  { id: 'travel', label: 'Travel' },
  { id: 'things', label: 'Things' },
];

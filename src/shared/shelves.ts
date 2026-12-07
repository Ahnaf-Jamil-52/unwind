// Library shelves (kept apart from the drawings so the client can list them without the answers).

export type Shelf = 'animals' | 'sea' | 'food' | 'home' | 'outdoors' | 'travel' | 'things' | 'sewing';

export const SHELVES: { id: Shelf; label: string }[] = [
  { id: 'animals', label: 'Animals' },
  { id: 'sea', label: 'Sea' },
  { id: 'food', label: 'Food' },
  { id: 'home', label: 'Home' },
  { id: 'outdoors', label: 'Outdoors' },
  { id: 'travel', label: 'Travel' },
  { id: 'things', label: 'Things' },
  { id: 'sewing', label: 'Sewing box' },
];

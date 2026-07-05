import type { ItemDef } from '../types';

// Data-driven item registry. `B` items are equippable/active (used with the B
// button); `passive` items enable an ability (glove → lift heavy rocks with A).
export const ITEMS: Record<string, ItemDef> = {
  bombs: { id: 'bombs', name: 'Bombs', icon: 'item-bombs', slot: 'B' },
  hookshot: { id: 'hookshot', name: 'Hookshot', icon: 'item-hookshot', slot: 'B' },
  glove: { id: 'glove', name: 'Power Glove', icon: 'item-glove', slot: 'passive' },
};

export const B_ITEMS = Object.values(ITEMS)
  .filter((i) => i.slot === 'B')
  .map((i) => i.id);

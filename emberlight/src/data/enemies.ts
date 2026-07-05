import type { EnemyDef } from '../types';

// Data-driven enemy defs. Sprites reference generated placeholder textures until
// CC0 art lands at M6.
export const ENEMIES: Record<string, EnemyDef> = {
  crawler: {
    id: 'crawler',
    sprite: 'enemy-crawler',
    hp: 2,
    damage: 1,
    speed: 42,
    ai: 'chase',
    drops: [{ item: 'heart', chance: 0.5 }],
  },
};

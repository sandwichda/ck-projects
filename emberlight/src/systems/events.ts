import Phaser from 'phaser';
import { ITEMS, B_ITEMS } from '../data/items';

// Cross-scene game event bus + live stats snapshot. GameScene mutates; UIScene
// reads on create then listens. The full GameState serialisation arrives in M5;
// this holds the live in-memory subset.
export const EV = {
  HP: 'hp',
  PLAYER_DIED: 'player-died',
  ENEMY_KILLED: 'enemy-killed',
  RUPEES: 'rupees',
  KEYS: 'keys',
  ITEMS: 'items',
  TOAST: 'toast',
} as const;

export const gameEvents = new Phaser.Events.EventEmitter();

export interface Stats {
  hp: number;
  maxHp: number;
  rupees: number;
  keys: Record<string, number>;
  ammo: Record<string, number>; // consumable counts (bombs, arrows, …)
  items: string[];
  equippedB: string | null;
}

export const stats: Stats = {
  hp: 6,
  maxHp: 6,
  rupees: 0,
  keys: {},
  ammo: {},
  items: [],
  equippedB: null,
};

export function setHp(hp: number, maxHp: number): void {
  stats.hp = Phaser.Math.Clamp(hp, 0, maxHp);
  stats.maxHp = maxHp;
  gameEvents.emit(EV.HP, stats.hp, stats.maxHp);
}

export function addRupees(n: number): void {
  stats.rupees = Math.max(0, stats.rupees + n);
  gameEvents.emit(EV.RUPEES, stats.rupees);
}

export function addKey(dungeon: string, n: number): void {
  stats.keys[dungeon] = Math.max(0, (stats.keys[dungeon] ?? 0) + n);
  gameEvents.emit(EV.KEYS, dungeon, stats.keys[dungeon]);
}

export function useKey(dungeon: string): boolean {
  if ((stats.keys[dungeon] ?? 0) <= 0) return false;
  stats.keys[dungeon]--;
  gameEvents.emit(EV.KEYS, dungeon, stats.keys[dungeon]);
  return true;
}

export function addItem(id: string): void {
  if (!stats.items.includes(id)) {
    stats.items.push(id);
    // Auto-equip the first B-slot item obtained.
    if (!stats.equippedB && ITEMS[id]?.slot === 'B') stats.equippedB = id;
    gameEvents.emit(EV.ITEMS, [...stats.items]);
  }
  // Bombs come with a starter supply.
  if (id === 'bombs') addAmmo('bombs', 8);
}

export function hasItem(id: string): boolean {
  return stats.items.includes(id);
}

export function equipB(id: string): void {
  if (ITEMS[id]?.slot === 'B' && stats.items.includes(id)) {
    stats.equippedB = id;
    gameEvents.emit(EV.ITEMS, [...stats.items]);
  }
}

/** Cycle the equipped B item among owned B-slot items. */
export function cycleB(): void {
  const owned = B_ITEMS.filter((id) => stats.items.includes(id));
  if (owned.length === 0) return;
  const i = stats.equippedB ? owned.indexOf(stats.equippedB) : -1;
  stats.equippedB = owned[(i + 1) % owned.length];
  gameEvents.emit(EV.ITEMS, [...stats.items]);
}

export function addAmmo(kind: string, n: number): void {
  stats.ammo[kind] = Math.max(0, (stats.ammo[kind] ?? 0) + n);
  gameEvents.emit(EV.ITEMS, [...stats.items]);
}

export function useAmmo(kind: string): boolean {
  if ((stats.ammo[kind] ?? 0) <= 0) return false;
  stats.ammo[kind]--;
  gameEvents.emit(EV.ITEMS, [...stats.items]);
  return true;
}

/** Restore all stats from a loaded save and refresh the HUD. */
export function applyStats(s: {
  hp: number;
  maxHp: number;
  rupees: number;
  keys: Record<string, number>;
  ammo: Record<string, number>;
  items: string[];
  equippedB: string | null;
}): void {
  stats.hp = s.hp;
  stats.maxHp = s.maxHp;
  stats.rupees = s.rupees;
  stats.keys = { ...s.keys };
  stats.ammo = { ...s.ammo };
  stats.items = [...s.items];
  stats.equippedB = s.equippedB;
  gameEvents.emit(EV.HP, stats.hp, stats.maxHp);
  gameEvents.emit(EV.RUPEES, stats.rupees);
  gameEvents.emit(EV.ITEMS, [...stats.items]);
}

export function resetStats(): void {
  stats.hp = 6;
  stats.maxHp = 6;
  stats.rupees = 0;
  stats.keys = {};
  stats.ammo = {};
  stats.items = [];
  stats.equippedB = null;
}

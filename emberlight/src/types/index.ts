import type Phaser from 'phaser';

export type Dir = 'up' | 'down' | 'left' | 'right';

export interface Damageable {
  hp: number;
  maxHp: number;
  invulnerable: boolean;
  takeDamage(amount: number, knockback: Phaser.Math.Vector2): void;
}

export interface UseContext {
  scene: Phaser.Scene;
}

export interface ItemDef {
  id: string; // 'bombs', 'glove', 'hookshot', 'bow'
  name: string;
  icon: string; // atlas frame key
  slot: 'passive' | 'B'; // B = equippable active item
  onUse?: (ctx: UseContext) => void;
}

export interface EnemyDef {
  id: string;
  sprite: string;
  hp: number;
  damage: number;
  speed: number;
  ai: 'wander' | 'chase' | 'shooter' | 'boss';
  drops?: { item: string; chance: number }[];
}

export interface DialogueNode {
  id: string;
  lines: string[];
  next?: string; // chain nodes
  setFlag?: string; // e.g. 'talked_to_elder'
}

export interface MapTransition {
  trigger: string; // object name in Tiled
  toMap: string;
  toSpawn: string;
  requiresItem?: string;
}

export interface MapDef {
  id: string;
  tiledKey: string;
  tileset: string;
  music?: string;
  transitions: MapTransition[];
}

// Services the world (GameScene) exposes to interactable objects, so objects stay
// decoupled from the scene's internals.
export interface WorldContext {
  scene: Phaser.Scene;
  giveRupees(n: number): void;
  giveKey(dungeon: string, n: number): void;
  useKey(dungeon: string): boolean;
  giveItem(id: string): void;
  hasItem(id: string): boolean;
  openDialogue(nodeId: string): void;
  toast(text: string): void;
  changeMap(toMap: string, toSpawn: string): void;
}

export interface Interactable extends Phaser.GameObjects.Components.Transform {
  /** Handle an A-press from the player. Return true if the action was consumed. */
  onInteract(ctx: WorldContext): boolean;
}

export interface ChestContents {
  rupees?: number;
  key?: string; // dungeon id
  item?: string; // item id
  label?: string;
}

export interface GameState {
  currentMap: string;
  spawn: string;
  hp: number; // half-hearts (6 = 3 hearts)
  maxHp: number;
  rupees: number;
  keys: Record<string, number>; // keys per-dungeon
  items: string[];
  equippedB: string | null;
  flags: Record<string, boolean>; // chests/switches/bosses/story beats
  version: number; // save-schema migration guard
}

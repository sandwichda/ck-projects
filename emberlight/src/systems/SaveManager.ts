import { openDB, type IDBPDatabase } from 'idb';

// Persistent save via IndexedDB. A single slot holds the full serialised
// GameState. `version` guards future schema migrations.
export const SAVE_VERSION = 1;

export interface SaveData {
  version: number;
  currentMap: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  rupees: number;
  keys: Record<string, number>;
  ammo: Record<string, number>;
  items: string[];
  equippedB: string | null;
  flags: Record<string, boolean>;
}

const DB_NAME = 'emberlight';
const STORE = 'save';
const SLOT = 'slot0';

let dbPromise: Promise<IDBPDatabase> | null = null;
function db(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 1, {
      upgrade(d) {
        d.createObjectStore(STORE);
      },
    });
  }
  return dbPromise;
}

export async function saveGame(data: SaveData): Promise<void> {
  const d = await db();
  await d.put(STORE, data, SLOT);
}

export async function loadGame(): Promise<SaveData | null> {
  const d = await db();
  const data = (await d.get(STORE, SLOT)) as SaveData | undefined;
  if (!data || data.version !== SAVE_VERSION) return data ?? null;
  return data;
}

export async function hasSave(): Promise<boolean> {
  return (await loadGame()) !== null;
}

export async function clearSave(): Promise<void> {
  const d = await db();
  await d.delete(STORE, SLOT);
}

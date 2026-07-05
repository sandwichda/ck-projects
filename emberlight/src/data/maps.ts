// Map registry: id -> loaded Tiled key. Transitions, spawns, and interactables
// are authored in each map's Tiled object layers (data-driven), so this stays
// minimal. `roomlock` is read from the map's own properties at load time.
export interface MapInfo {
  id: string;
  tiledKey: string;
  music?: string;
}

export const MAPS: Record<string, MapInfo> = {
  village: { id: 'village', tiledKey: 'map-village' },
  overworld: { id: 'overworld', tiledKey: 'map-overworld' },
  grove: { id: 'grove', tiledKey: 'map-grove' },
  cave: { id: 'cave', tiledKey: 'map-cave' },
  // M1 sandbox map, still loadable via #game=test.
  test: { id: 'test', tiledKey: 'test-map' },
};

export const START_MAP = 'village';
export const START_SPAWN = 'start';

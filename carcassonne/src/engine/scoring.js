// Scoring: completed-feature values, majority rule, and end-game partials.
// Every score produces a structured event for the transparency UI:
// { kind, players (winners), points, tiles, meeplesReturned, detail }

import { TILE_TYPES } from './tiles.js';
import { key, unkey } from './board.js';
import { featureSet, fkey, monasteryComplete, monasteryNeighbourCount } from './features.js';

export function featurePoints(set, complete) {
  const n = set.tiles.size;
  if (set.type === 'road') return n;
  if (set.type === 'city') {
    return complete ? 2 * n + 2 * set.pennants : n + set.pennants;
  }
  return 0;
}

// Majority holders among the meeples on a feature (ties all score).
export function majority(meeples) {
  const counts = {};
  for (const m of meeples) counts[m.player] = (counts[m.player] || 0) + 1;
  const max = Math.max(...Object.values(counts));
  return Object.keys(counts).filter(p => counts[p] === max).map(Number);
}

function roadCityEvent(set, complete) {
  const winners = majority(set.meeples);
  return {
    kind: set.type,
    complete,
    players: winners,
    points: featurePoints(set, complete),
    tiles: [...set.tiles],
    meeplesReturned: set.meeples,
    detail: {
      tileCount: set.tiles.size,
      pennants: set.pennants,
      contested: new Set(set.meeples.map(m => m.player)).size > 1,
    },
  };
}

// Score events triggered by the tile just placed at (x, y):
// - road/city features touching it that are now complete AND hold meeples
// - monasteries (with meeples) in the 3×3 neighbourhood now surrounded
export function scorePlacement(board, x, y) {
  const events = [];
  const tile = board[key(x, y)];
  const t = TILE_TYPES[tile.typeId];
  const seenFeatures = new Set();
  for (let fi = 0; fi < t.features.length; fi++) {
    const type = t.features[fi].type;
    if (type !== 'road' && type !== 'city') continue;
    const set = featureSet(board, x, y, fi);
    const rootKey = set.nodes.map(n => fkey(n.x, n.y, n.fi)).sort()[0];
    if (seenFeatures.has(rootKey)) continue;
    seenFeatures.add(rootKey);
    if (set.complete && set.meeples.length) events.push(roadCityEvent(set, true));
  }
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const k = key(x + dx, y + dy);
      const nb = board[k];
      if (!nb || !nb.meeple) continue;
      const feat = TILE_TYPES[nb.typeId].features[nb.meeple.fi];
      if (feat.type !== 'monastery') continue;
      if (!monasteryComplete(board, x + dx, y + dy)) continue;
      events.push({
        kind: 'monastery', complete: true,
        players: [nb.meeple.player], points: 9,
        tiles: [k],
        meeplesReturned: [{ x: x + dx, y: y + dy, fi: nb.meeple.fi, player: nb.meeple.player }],
        detail: { tileCount: 9 },
      });
    }
  }
  return events;
}

// End of game: score every meeple still on the board, each feature once.
export function scoreEndGame(board) {
  const events = [];
  const seenFeatures = new Set();
  for (const k of Object.keys(board)) {
    const tile = board[k];
    if (!tile.meeple) continue;
    const [x, y] = unkey(k);
    const feat = TILE_TYPES[tile.typeId].features[tile.meeple.fi];
    if (feat.type === 'monastery') {
      const n = monasteryNeighbourCount(board, x, y);
      events.push({
        kind: 'monastery', complete: false,
        players: [tile.meeple.player], points: 1 + n,
        tiles: [k],
        meeplesReturned: [{ x, y, fi: tile.meeple.fi, player: tile.meeple.player }],
        detail: { tileCount: 1 + n },
      });
      continue;
    }
    const set = featureSet(board, x, y, tile.meeple.fi);
    const rootKey = set.nodes.map(n => fkey(n.x, n.y, n.fi)).sort()[0];
    if (seenFeatures.has(rootKey)) continue;
    seenFeatures.add(rootKey);
    events.push(roadCityEvent(set, false));
  }
  return events;
}

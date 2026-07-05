// Feature graph queries. Features are identified by (x, y, fi) where fi is
// the index into the tile type's feature list. Connected road/city features
// are discovered by BFS across matching touching edges — the board is tiny
// (≤84 tiles) so on-demand traversal keeps the state trivially serialisable.

import { TILE_TYPES, featureEdges, OPP, DX, DY } from './tiles.js';
import { key } from './board.js';

export const fkey = (x, y, fi) => `${x},${y}:${fi}`;

// The feature on the neighbouring tile that touches (x,y) at direction d,
// matching the given type. Returns {x, y, fi} or null.
function featureAcross(board, x, y, d, type) {
  const nx = x + DX[d], ny = y + DY[d];
  const nb = board[key(nx, ny)];
  if (!nb) return null;
  const back = OPP(d);
  const t = TILE_TYPES[nb.typeId];
  for (let fi = 0; fi < t.features.length; fi++) {
    if (t.features[fi].type !== type) continue;
    if (featureEdges(nb.typeId, nb.rot, fi).includes(back)) return { x: nx, y: ny, fi };
  }
  return null;
}

// BFS the connected feature containing (x, y, fi).
// Returns { type, nodes, tiles, openEdges, pennants, meeples, complete }.
// meeples: [{x, y, fi, player}]
export function featureSet(board, x, y, fi) {
  const start = board[key(x, y)];
  const type = TILE_TYPES[start.typeId].features[fi].type;
  const seen = new Set([fkey(x, y, fi)]);
  const queue = [{ x, y, fi }];
  const nodes = [], tiles = new Set(), meeples = [];
  let openEdges = 0, pennants = 0;
  while (queue.length) {
    const n = queue.pop();
    nodes.push(n);
    tiles.add(key(n.x, n.y));
    const tile = board[key(n.x, n.y)];
    const feat = TILE_TYPES[tile.typeId].features[n.fi];
    if (feat.pennant) pennants++;
    if (tile.meeple && tile.meeple.fi === n.fi) {
      meeples.push({ x: n.x, y: n.y, fi: n.fi, player: tile.meeple.player });
    }
    for (const d of featureEdges(tile.typeId, tile.rot, n.fi)) {
      const across = featureAcross(board, n.x, n.y, d, type);
      if (!across) { openEdges++; continue; }
      const k = fkey(across.x, across.y, across.fi);
      if (!seen.has(k)) { seen.add(k); queue.push(across); }
    }
  }
  return { type, nodes, tiles, openEdges, pennants, meeples, complete: openEdges === 0 };
}

// Monastery completion: tile plus all 8 neighbours present.
export function monasteryNeighbourCount(board, x, y) {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (board[key(x + dx, y + dy)]) n++;
    }
  }
  return n;
}

export function monasteryComplete(board, x, y) {
  return monasteryNeighbourCount(board, x, y) === 8;
}

// Legal meeple spots on the tile at (x, y): feature indices the current
// player could claim. Rivers are never claimable; roads/cities only if the
// merged feature is unoccupied; monastery only if this tile has no meeple.
export function legalMeepleSpots(board, x, y) {
  const tile = board[key(x, y)];
  const t = TILE_TYPES[tile.typeId];
  const spots = [];
  for (let fi = 0; fi < t.features.length; fi++) {
    const f = t.features[fi];
    if (f.type === 'river') continue;
    if (f.type === 'monastery') {
      if (!tile.meeple) spots.push(fi);
      continue;
    }
    if (featureSet(board, x, y, fi).meeples.length === 0) spots.push(fi);
  }
  return spots;
}

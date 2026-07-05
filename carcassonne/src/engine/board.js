// Board: sparse grid of placed tiles + placement legality (incl. river rules).
// A board is a plain object { "x,y": {typeId, rot, seed, meeple?} } so game
// state serialises to JSON directly. meeple = {fi, player}.

import { TILE_TYPES, edgeAt, OPP, DX, DY } from './tiles.js';

export const key = (x, y) => `${x},${y}`;
export const unkey = k => k.split(',').map(Number);

export function neighbors(board, x, y) {
  const out = [];
  for (let d = 0; d < 4; d++) {
    const t = board[key(x + DX[d], y + DY[d])];
    out.push(t || null);
  }
  return out;
}

// Frontier: empty cells adjacent to at least one placed tile.
export function frontierCells(board) {
  const seen = new Set();
  const cells = [];
  for (const k of Object.keys(board)) {
    const [x, y] = unkey(k);
    for (let d = 0; d < 4; d++) {
      const nx = x + DX[d], ny = y + DY[d];
      const nk = key(nx, ny);
      if (!board[nk] && !seen.has(nk)) {
        seen.add(nk);
        cells.push([nx, ny]);
      }
    }
  }
  return cells;
}

// Do all touching edges match if typeId/rot were placed at x,y?
export function edgesMatch(board, x, y, typeId, rot) {
  let touches = 0;
  for (let d = 0; d < 4; d++) {
    const nb = board[key(x + DX[d], y + DY[d])];
    if (!nb) continue;
    touches++;
    if (edgeAt(typeId, rot, d) !== edgeAt(nb.typeId, nb.rot, OPP(d))) return false;
  }
  return touches > 0;
}

// riverState: { x, y, dir, lastTurn } — the open river end: the next river
// tile goes in the cell at (x+DX[dir], y+DY[dir]) with a river edge facing
// back. lastTurn ∈ {-1, 0, +1}; an immediate U-turn (same-sign turn twice in
// a row) is illegal.
export function riverTurn(riverState, x, y, typeId, rot) {
  const din = riverState.dir; // direction the river flows into the new tile
  const backEdge = OPP(din);
  const t = TILE_TYPES[typeId];
  const riverFeature = t.features.find(f => f.type === 'river');
  const dirs = riverFeature.edges.map(e => (e + rot) % 4);
  if (!dirs.includes(backEdge)) return null; // doesn't connect to the river
  if (dirs.length === 1) return { turn: 0, out: null }; // lake
  const out = dirs.find(d => d !== backEdge);
  if (out === din) return { turn: 0, out };
  // +1 = clockwise bend, -1 = anticlockwise
  const turn = (out === (din + 1) % 4) ? 1 : -1;
  return { turn, out };
}

// All legal placements of typeId given the board and (optional) river state.
export function legalPlacements(board, typeId, riverState) {
  const out = [];
  const isRiver = !!TILE_TYPES[typeId].river;
  if (isRiver && riverState) {
    const x = riverState.x + DX[riverState.dir];
    const y = riverState.y + DY[riverState.dir];
    for (let rot = 0; rot < 4; rot++) {
      if (!edgesMatch(board, x, y, typeId, rot)) continue;
      const rt = riverTurn(riverState, x, y, typeId, rot);
      if (!rt) continue;
      if (rt.turn !== 0 && rt.turn === riverState.lastTurn) continue; // U-turn
      out.push({ x, y, rot });
    }
    return out;
  }
  for (const [x, y] of frontierCells(board)) {
    for (let rot = 0; rot < 4; rot++) {
      if (edgesMatch(board, x, y, typeId, rot)) out.push({ x, y, rot });
    }
  }
  return out;
}

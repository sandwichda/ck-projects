// Tile definitions: base game C1 (72 tiles, types A–X) + River I (12 tiles).
// Edges are [N, E, S, W]; codes: c=city, r=road, f=field, v=river.
// Features carry the edges they touch (base orientation). Roads at a junction
// (or ending at a cloister/river) are separate single-edge features.

export const N = 0, E = 1, S = 2, W = 3;
export const OPP = d => (d + 2) % 4;
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];

const city = (edges, pennant = false) => ({ type: 'city', edges, pennant });
const road = (...edges) => ({ type: 'road', edges });
const river = (...edges) => ({ type: 'river', edges });
const monastery = () => ({ type: 'monastery', edges: [] });

export const TILE_TYPES = {
  // --- base game ---
  A: { count: 2, edges: 'ffrf', features: [monastery(), road(S)] },
  B: { count: 4, edges: 'ffff', features: [monastery()] },
  C: { count: 1, edges: 'cccc', features: [city([N, E, S, W], true)] },
  D: { count: 4, edges: 'crfr', features: [city([N]), road(E, W)] },
  E: { count: 5, edges: 'cfff', features: [city([N])] },
  F: { count: 2, edges: 'fcfc', features: [city([E, W], true)] },
  G: { count: 1, edges: 'cfcf', features: [city([N, S])] },
  H: { count: 3, edges: 'cfcf', features: [city([N]), city([S])] },
  I: { count: 2, edges: 'ccff', features: [city([N]), city([E])] },
  J: { count: 3, edges: 'crrf', features: [city([N]), road(E, S)] },
  K: { count: 3, edges: 'cfrr', features: [city([N]), road(S, W)] },
  L: { count: 3, edges: 'crrr', features: [city([N]), road(E), road(S), road(W)] },
  M: { count: 2, edges: 'cffc', features: [city([N, W], true)] },
  N: { count: 3, edges: 'cffc', features: [city([N, W])] },
  O: { count: 2, edges: 'crrc', features: [city([N, W], true), road(E, S)] },
  P: { count: 3, edges: 'crrc', features: [city([N, W]), road(E, S)] },
  Q: { count: 1, edges: 'ccfc', features: [city([N, E, W], true)] },
  R: { count: 3, edges: 'ccfc', features: [city([N, E, W])] },
  S: { count: 2, edges: 'ccrc', features: [city([N, E, W], true), road(S)] },
  T: { count: 1, edges: 'ccrc', features: [city([N, E, W]), road(S)] },
  U: { count: 8, edges: 'rfrf', features: [road(N, S)] },
  V: { count: 9, edges: 'ffrr', features: [road(S, W)] },
  W: { count: 4, edges: 'frrr', features: [road(E), road(S), road(W)] },
  X: { count: 1, edges: 'rrrr', features: [road(N), road(E), road(S), road(W)] },
  // --- River I (official distribution) ---
  R_SPRING: { count: 1, edges: 'ffvf', features: [river(S)], river: true, spring: true },
  R_LAKE:   { count: 1, edges: 'ffvf', features: [river(S)], river: true, lake: true },
  R_CCSS:   { count: 1, edges: 'ccvv', features: [city([N, E]), river(S, W)], river: true },
  R_CSCS:   { count: 1, edges: 'cvcv', features: [city([N]), city([S]), river(E, W)], river: true },
  R_CSRS:   { count: 1, edges: 'cvrv', features: [city([N]), road(S), river(E, W)], river: true },
  R_FFSS:   { count: 2, edges: 'ffvv', features: [river(S, W)], river: true },
  R_FSFS:   { count: 2, edges: 'fvfv', features: [river(E, W)], river: true },
  R_FSRS:   { count: 1, edges: 'fvrv', features: [monastery(), road(S), river(E, W)], river: true },
  R_RRSS:   { count: 1, edges: 'rrvv', features: [road(N, E), river(S, W)], river: true },
  R_RSRS:   { count: 1, edges: 'rvrv', features: [road(N, S), river(E, W)], river: true },
};

// Mulberry32 seedable PRNG
export function rng(seed) {
  let a = seed | 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(arr, rand) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// River deck: spring is pre-placed, 10 middles shuffled, lake drawn last.
// Main deck: all 72 base tiles shuffled (start tile is just a normal tile
// when playing with the river).
export function buildDecks(seed) {
  const rand = rng(seed);
  const riverMiddle = [], main = [];
  for (const [id, t] of Object.entries(TILE_TYPES)) {
    for (let i = 0; i < t.count; i++) {
      if (t.spring || t.lake) continue;
      (t.river ? riverMiddle : main).push(id);
    }
  }
  return {
    riverDeck: [...shuffled(riverMiddle, rand), 'R_LAKE'],
    mainDeck: shuffled(main, rand),
  };
}

// Edge code of a placed tile (rot = quarter-turns clockwise) at direction d.
export function edgeAt(typeId, rot, d) {
  return TILE_TYPES[typeId].edges[(d - rot + 4) % 4];
}

// Directions a feature's edges point at after rotation.
export function featureEdges(typeId, rot, fi) {
  return TILE_TYPES[typeId].features[fi].edges.map(e => (e + rot) % 4);
}

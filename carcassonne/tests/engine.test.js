import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TILE_TYPES, buildDecks, edgeAt, N, E, S, W } from '../src/engine/tiles.js';
import { legalPlacements, edgesMatch, riverTurn, key } from '../src/engine/board.js';
import { featureSet, legalMeepleSpots, monasteryComplete } from '../src/engine/features.js';
import { featurePoints, majority, scorePlacement, scoreEndGame } from '../src/engine/scoring.js';
import { Game } from '../src/engine/game.js';

// ---------- tiles & deck ----------

test('base deck has 72 tiles, river deck 10 middles + lake', () => {
  const { riverDeck, mainDeck } = buildDecks(42);
  assert.equal(mainDeck.length, 72);
  assert.equal(riverDeck.length, 11);
  assert.equal(riverDeck[riverDeck.length - 1], 'R_LAKE');
  assert.ok(!riverDeck.includes('R_SPRING'));
});

test('deck shuffle is seed-reproducible', () => {
  assert.deepEqual(buildDecks(7), buildDecks(7));
  assert.notDeepEqual(buildDecks(7).mainDeck, buildDecks(8).mainDeck);
});

test('every feature edge is consistent with the tile edge codes', () => {
  const want = { city: 'c', road: 'r', river: 'v' };
  for (const [id, t] of Object.entries(TILE_TYPES)) {
    for (const f of t.features) {
      for (const e of f.edges) {
        assert.equal(t.edges[e], want[f.type], `${id} feature ${f.type} edge ${e}`);
      }
    }
  }
});

test('rotation: D tile (city N, road E-W) rotated 1 has city E', () => {
  assert.equal(edgeAt('D', 0, N), 'c');
  assert.equal(edgeAt('D', 1, E), 'c');
  assert.equal(edgeAt('D', 1, N), 'r');
  assert.equal(edgeAt('D', 2, S), 'c');
});

// ---------- placement legality ----------

function boardOf(tiles) {
  const b = {};
  for (const [x, y, typeId, rot] of tiles) b[key(x, y)] = { typeId, rot, seed: 0 };
  return b;
}

test('edge matching: city cap must face city edge', () => {
  const b = boardOf([[0, 0, 'E', 0]]); // city N
  // E tile above, rotated so its city faces S (rot 2) → matches
  assert.ok(edgesMatch(b, 0, -1, 'E', 2));
  // unrotated E above has field S vs city N → no match
  assert.ok(!edgesMatch(b, 0, -1, 'E', 0));
});

test('legalPlacements finds all slots and rotations for a road tile', () => {
  const b = boardOf([[0, 0, 'U', 0]]); // road N-S, fields E/W
  const slots = legalPlacements(b, 'U');
  // above needs a road on its S edge (rot 0 or 2); beside needs field on W
  assert.ok(slots.some(s => s.x === 0 && s.y === -1 && s.rot === 0));
  assert.ok(slots.some(s => s.x === 1 && s.y === 0 && s.rot === 0));
  assert.ok(!slots.some(s => s.x === 1 && s.y === 0 && s.rot === 1));
});

test('river: U-turn (two same-direction curves) is illegal', () => {
  // spring at 0,0 flowing S; curve tile R_FFSS placed below.
  const b = boardOf([[0, 0, 'R_SPRING', 0]]);
  const rs = { x: 0, y: 0, dir: S, lastTurn: 0 };
  const slots = legalPlacements(b, 'R_FFSS', rs);
  // R_FFSS has river S,W. Entering from N (flowing S): needs river edge at N.
  // rot 1 → river W,N (bend to W); rot 2 → river N,E (bend to E)
  assert.deepEqual(new Set(slots.map(s => s.rot)), new Set([1, 2]));
  // take rot 2: out = E, turn anticlockwise (S→E is -1)
  const rt = riverTurn(rs, 0, 1, 'R_FFSS', 2);
  assert.equal(rt.out, E);
  b['0,1'] = { typeId: 'R_FFSS', rot: 2, seed: 0 };
  const rs2 = { x: 0, y: 1, dir: E, lastTurn: rt.turn };
  // next curve turning the same way (E→N, same sign) must be excluded
  const slots2 = legalPlacements(b, 'R_FFSS', rs2);
  for (const s of slots2) {
    const rt2 = riverTurn(rs2, s.x, s.y, 'R_FFSS', s.rot);
    assert.notEqual(rt2.turn, rt.turn, 'U-turn slipped through');
  }
  assert.ok(slots2.length >= 1); // opposite-direction curve still legal
});

test('river tiles only placeable at the open end', () => {
  const b = boardOf([[0, 0, 'R_SPRING', 0]]);
  const rs = { x: 0, y: 0, dir: S, lastTurn: 0 };
  const slots = legalPlacements(b, 'R_FSFS', rs);
  assert.ok(slots.every(s => s.x === 0 && s.y === 1));
});

// ---------- feature graph ----------

test('road across three tiles merges into one feature and completes', () => {
  // 2×2 closed road loop from four V curves (base road S-W):
  // rot3 → E-S (top-left), rot0 → S-W (top-right),
  // rot2 → N-E (bottom-left), rot1 → W-N (bottom-right)
  const b = boardOf([
    [0, 0, 'V', 3],
    [1, 0, 'V', 0],
    [1, 1, 'V', 1],
    [0, 1, 'V', 2],
  ]);
  const set = featureSet(b, 0, 0, 0);
  assert.equal(set.type, 'road');
  assert.equal(set.tiles.size, 4);
  assert.ok(set.complete);
});

test('city: two caps + tube form one city; H tile keeps cities separate', () => {
  // E(rot2, city S) on top, G tube (city N,S) middle, E(rot0, city N) bottom
  const b = boardOf([
    [0, 0, 'E', 2],
    [0, 1, 'G', 0],
    [0, 2, 'E', 0],
  ]);
  const set = featureSet(b, 0, 1, 0);
  assert.equal(set.tiles.size, 3);
  assert.ok(set.complete);
  // H has two separate city features
  const bh = boardOf([[0, 0, 'H', 0]]);
  const s0 = featureSet(bh, 0, 0, 0);
  const s1 = featureSet(bh, 0, 0, 1);
  assert.equal(s0.nodes.length, 1);
  assert.equal(s1.nodes.length, 1);
});

test('monastery completion needs all 8 neighbours', () => {
  const tiles = [[0, 0, 'B', 0]];
  const around = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  for (const [dx, dy] of around.slice(0, 7)) tiles.push([dx, dy, 'B', 0]);
  let b = boardOf(tiles);
  assert.ok(!monasteryComplete(b, 0, 0));
  tiles.push([1, 1, 'B', 0]);
  b = boardOf(tiles);
  assert.ok(monasteryComplete(b, 0, 0));
});

test('meeple legality: occupied merged feature blocks placement', () => {
  const b = boardOf([[0, 0, 'U', 0], [0, 1, 'U', 0]]);
  b['0,0'].meeple = { fi: 0, player: 0 };
  // road on 0,1 merges with occupied road on 0,0 → not placeable
  assert.ok(!legalMeepleSpots(b, 0, 1).includes(0));
  // but a separate road elsewhere is fine
  const b2 = boardOf([[0, 0, 'U', 0], [1, 0, 'U', 0]]);
  b2['0,0'].meeple = { fi: 0, player: 0 };
  assert.ok(legalMeepleSpots(b2, 1, 0).includes(0));
});

// ---------- scoring ----------

test('completed city scores 2/tile + 2/pennant; incomplete 1+1', () => {
  const b = boardOf([[0, 0, 'F', 1], [0, 1, 'E', 0]]); // F rot1: city N-S w/ pennant
  const set = featureSet(b, 0, 1, 0);
  assert.equal(set.tiles.size, 2);
  assert.ok(!set.complete); // F top edge still open
  assert.equal(featurePoints(set, false), 3); // 2 tiles + 1 pennant
  const b2 = boardOf([[0, 0, 'E', 2], [0, 1, 'F', 1], [0, 2, 'E', 0]]);
  const set2 = featureSet(b2, 0, 1, 0);
  assert.ok(set2.complete);
  assert.equal(featurePoints(set2, true), 8); // 3 tiles ×2 + pennant ×2
});

test('majority: most meeples score, ties share', () => {
  assert.deepEqual(majority([{ player: 0 }, { player: 1 }, { player: 0 }]), [0]);
  assert.deepEqual(new Set(majority([{ player: 0 }, { player: 1 }])), new Set([0, 1]));
});

test('scorePlacement: closing an occupied road emits an event and returns meeple', () => {
  // U road N-S at 0,0 with meeple; close both ends with A tiles (road stub S / N)
  const b = boardOf([[0, 0, 'U', 0], [0, 1, 'A', 0]]); // A rot0: road S... need road N
  // A edges 'ffrf' road S. Below tile needs road N → rot 2.
  b['0,1'] = { typeId: 'A', rot: 2, seed: 0 };
  b['0,0'].meeple = { fi: 0, player: 1 };
  b['0,-1'] = { typeId: 'A', rot: 0, seed: 0 }; // road S faces down onto 0,0 N
  const events = scorePlacement(b, 0, -1);
  assert.equal(events.length, 1);
  assert.equal(events[0].kind, 'road');
  assert.equal(events[0].points, 3);
  assert.deepEqual(events[0].players, [1]);
  assert.equal(events[0].meeplesReturned.length, 1);
});

test('end-game scoring: incomplete road and monastery partials', () => {
  const b = boardOf([[0, 0, 'U', 0], [0, 1, 'B', 0]]);
  b['0,0'].meeple = { fi: 0, player: 0 };
  b['0,1'].meeple = { fi: 0, player: 2 };
  const events = scoreEndGame(b);
  const road = events.find(e => e.kind === 'road');
  const mon = events.find(e => e.kind === 'monastery');
  assert.equal(road.points, 1);
  assert.equal(mon.points, 1 + 1); // itself + 1 neighbour
  assert.deepEqual(mon.players, [2]);
});

// ---------- full game ----------

test('seeded autoplay runs to completion without errors', () => {
  const players = [{ name: 'A', color: 'red' }, { name: 'B', color: 'blue' }];
  const game = new Game(players, 1);
  const rand = (() => { let x = 123; return () => (x = (x * 48271) % 2147483647) / 2147483647; })();
  let guard = 0;
  while (!game.finished && guard++ < 300) {
    const t = game.beginTurn();
    if (t === null) break;
    const slots = game.legalSlots();
    assert.ok(slots.length > 0, `drawn ${t} had no slots but was not burned`);
    const s = slots[Math.floor(rand() * slots.length)];
    game.placeTile(s.x, s.y, s.rot);
    const spots = game.meepleSpots();
    if (spots.length && rand() < 0.5) game.placeMeeple(spots[Math.floor(rand() * spots.length)]);
    game.endTurn();
  }
  assert.ok(game.finished, 'game did not finish');
  const st = game.state;
  // all 84 tiles either placed or burned
  assert.equal(Object.keys(st.board).length + st.burned.length, 84);
  // meeples all accounted for
  const onBoard = Object.values(st.board).filter(t => t.meeple).length;
  assert.equal(st.meeples[0] + st.meeples[1] + onBoard, 14);
  // scores are non-negative integers and someone scored
  assert.ok(st.scores.every(x => Number.isInteger(x) && x >= 0));
  assert.ok(st.scores[0] + st.scores[1] > 0);
  // serialisation round-trip
  const clone = new Game(JSON.parse(JSON.stringify(st)));
  assert.deepEqual(clone.ranking(), game.ranking());
});

test('undo restores board, meeples and river state', () => {
  const game = new Game([{ name: 'A' }, { name: 'B' }], 5);
  game.beginTurn();
  const before = JSON.stringify({ b: game.state.board, r: game.state.riverState, m: game.state.meeples });
  const s = game.legalSlots()[0];
  game.placeTile(s.x, s.y, s.rot);
  const spots = game.meepleSpots();
  if (spots.length) game.placeMeeple(spots[0]);
  game.undo();
  const after = JSON.stringify({ b: game.state.board, r: game.state.riverState, m: game.state.meeples });
  assert.equal(before, after);
  // can place again after undo
  game.placeTile(s.x, s.y, s.rot);
  game.endTurn();
  assert.equal(game.state.current, 1);
});

test('house rule: returned meeple can be re-placed on the same tile', () => {
  const game = new Game([{ name: 'A' }, { name: 'B' }], 1, { replaceMeeples: true });
  const s = game.state;
  // hand-craft: U road N-S at 0,0; A (rot 2, road N) below closes the south end
  s.board = {
    '0,0': { typeId: 'U', rot: 0, seed: 1 },
    '0,1': { typeId: 'A', rot: 2, seed: 2 },
  };
  s.riverState = null;
  s.riverDeck = [];
  s.phase = 'main';
  s.mainDeck = ['A', 'B', 'B'];
  game.beginTurn(); // draws A
  game.placeTile(0, -1, 0); // road S meets U's north end → 3-tile road complete
  game.placeMeeple(1); // meeple on the road just before it scores
  const events = game.endTurn();
  assert.equal(events.length, 1);
  assert.equal(events[0].points, 3);
  // scored + returned → bonus window stays open, turn not advanced
  assert.equal(s.turn.bonus, true);
  assert.equal(s.current, 0);
  assert.equal(s.meeples[0], 7);
  const spots = game.bonusSpots();
  assert.ok(spots.includes(0), 'monastery should be a bonus spot');
  assert.ok(!spots.includes(1), 'completed road must not be a bonus spot');
  game.placeBonus(0);
  assert.deepEqual(s.board['0,-1'].meeple, { fi: 0, player: 0 });
  assert.equal(s.meeples[0], 6);
  assert.equal(s.current, 1);
});

test('without the house rule, endTurn advances even when a meeple returns', () => {
  const game = new Game([{ name: 'A' }, { name: 'B' }], 1);
  const s = game.state;
  s.board = {
    '0,0': { typeId: 'U', rot: 0, seed: 1 },
    '0,1': { typeId: 'A', rot: 2, seed: 2 },
  };
  s.riverState = null;
  s.riverDeck = [];
  s.phase = 'main';
  s.mainDeck = ['A', 'B', 'B'];
  game.beginTurn();
  game.placeTile(0, -1, 0);
  game.placeMeeple(1);
  game.endTurn();
  assert.equal(s.turn, null);
  assert.equal(s.current, 1);
  assert.equal(s.meeples[0], 7);
});

test('river phase precedes main phase; lake closes the river', () => {
  const game = new Game([{ name: 'A' }, { name: 'B' }], 9);
  const rand = (() => { let x = 7; return () => (x = (x * 48271) % 2147483647) / 2147483647; })();
  let riverTiles = 0;
  while (game.state.riverDeck.length || (game.state.drawn && TILE_TYPES[game.state.drawn].river)) {
    const t = game.beginTurn();
    if (TILE_TYPES[t].river) riverTiles++;
    const slots = game.legalSlots();
    assert.ok(slots.length > 0, `river tile ${t} unplaceable`);
    const s = slots[Math.floor(rand() * slots.length)];
    game.placeTile(s.x, s.y, s.rot);
    game.endTurn();
  }
  assert.equal(riverTiles, 11);
  assert.equal(game.state.riverState, null);
  assert.equal(game.state.phase, 'main');
});

// Game state machine. Pure data + methods; the whole state is JSON-safe so
// autosave is just JSON.stringify(game.state).
//
// Turn flow: beginTurn (draw, burning unplaceable tiles)
//   → placeTile / placeMeeple / undo (any number of times)
//   → endTurn (locks, resolves scoring, advances player)
//   → UI shows pass screen → beginTurn ...

import { TILE_TYPES, buildDecks, S } from './tiles.js';
import { key, legalPlacements, riverTurn } from './board.js';
import { legalMeepleSpots, featureSet, monasteryComplete } from './features.js';
import { scorePlacement, scoreEndGame } from './scoring.js';

export const MEEPLES_PER_PLAYER = 7;

export class Game {
  constructor(playersOrState, seed, config = {}) {
    if (playersOrState && playersOrState.board) {
      this.state = playersOrState; // resume from serialised state
      return;
    }
    const players = playersOrState;
    const { riverDeck, mainDeck } = buildDecks(seed);
    this.state = {
      seed,
      config, // { replaceMeeples: bool } — house rule: re-place returned meeples
      players,
      scores: players.map(() => 0),
      meeples: players.map(() => MEEPLES_PER_PLAYER),
      board: { '0,0': { typeId: 'R_SPRING', rot: 0, seed: 0 } },
      riverState: { x: 0, y: 0, dir: S, lastTurn: 0 },
      riverDeck,
      mainDeck,
      phase: 'river',
      current: 0,
      turnNo: 0,
      drawn: null,
      turn: null,       // { placed: {x,y,rot}|null, meeple: fi|null }
      snapshot: null,   // JSON string for in-turn undo
      log: [],
      burned: [],
      tileSeq: 1,
    };
  }

  // --- turn lifecycle ---

  beginTurn() {
    const s = this.state;
    if (s.phase === 'ended' || s.drawn) return s.drawn;
    for (;;) {
      const deck = s.riverDeck.length ? s.riverDeck : s.mainDeck;
      if (!deck.length) { this.finish(); return null; }
      const typeId = deck.shift();
      if (this.legalSlots(typeId).length) {
        s.drawn = typeId;
        s.turn = { placed: null, meeple: null };
        s.snapshot = JSON.stringify({ board: s.board, riverState: s.riverState, meeples: s.meeples });
        return typeId;
      }
      s.burned.push(typeId);
    }
  }

  legalSlots(typeId = this.state.drawn) {
    const s = this.state;
    return legalPlacements(s.board, typeId, s.riverState);
  }

  placeTile(x, y, rot) {
    const s = this.state;
    if (!s.drawn || s.turn.placed) throw new Error('no tile to place');
    if (!this.legalSlots().some(p => p.x === x && p.y === y && p.rot === rot)) {
      throw new Error('illegal placement');
    }
    if (TILE_TYPES[s.drawn].river && s.riverState) {
      const rt = riverTurn(s.riverState, x, y, s.drawn, rot);
      // lake (out === null) closes the river; otherwise the open end moves on
      s.riverState = rt.out === null ? null : { x, y, dir: rt.out, lastTurn: rt.turn };
    }
    s.board[key(x, y)] = { typeId: s.drawn, rot, seed: s.tileSeq++ };
    s.turn.placed = { x, y, rot };
  }

  meepleSpots() {
    const s = this.state;
    if (!s.turn || !s.turn.placed || s.meeples[s.current] === 0) return [];
    return legalMeepleSpots(s.board, s.turn.placed.x, s.turn.placed.y);
  }

  placeMeeple(fi) {
    const s = this.state;
    if (!s.turn || !s.turn.placed) throw new Error('place a tile first');
    if (s.turn.meeple !== null) throw new Error('meeple already placed');
    if (!this.meepleSpots().includes(fi)) throw new Error('illegal meeple spot');
    const t = s.board[key(s.turn.placed.x, s.turn.placed.y)];
    t.meeple = { fi, player: s.current };
    s.meeples[s.current]--;
    s.turn.meeple = fi;
  }

  // Undo everything done this turn (tile + meeple); drawn tile stays.
  undo() {
    const s = this.state;
    if (!s.turn) return;
    const snap = JSON.parse(s.snapshot);
    s.board = snap.board;
    s.riverState = snap.riverState;
    s.meeples = snap.meeples;
    s.turn = { placed: null, meeple: null };
  }

  // Locks the turn and resolves scoring. Normally advances to the next
  // player; under the re-place house rule, if scoring just returned one of
  // the current player's meeples and the placed tile still has claimable
  // incomplete features, the turn stays open in a bonus-meeple window
  // (turn.bonus) until placeBonus()/skipBonus().
  // Returns the score events for UI animation.
  endTurn() {
    const s = this.state;
    if (!s.turn || !s.turn.placed) throw new Error('place a tile first');
    if (s.turn.bonus) throw new Error('bonus window open');
    const events = scorePlacement(s.board, s.turn.placed.x, s.turn.placed.y);
    this.applyEvents(events, s.turn.placed);
    const mine = events.some(ev => ev.meeplesReturned.some(m => m.player === s.current));
    if (s.config && s.config.replaceMeeples && mine && s.meeples[s.current] > 0
        && this.bonusSpots().length) {
      s.turn.bonus = true;
      s.snapshot = null;
      return events;
    }
    this.advanceTurn();
    return events;
  }

  // claimable features on the placed tile, excluding anything already
  // complete (a re-placed meeple must have future scoring potential)
  bonusSpots() {
    const s = this.state;
    const { x, y } = s.turn.placed;
    const tile = s.board[key(x, y)];
    return legalMeepleSpots(s.board, x, y).filter(fi => {
      const f = TILE_TYPES[tile.typeId].features[fi];
      if (f.type === 'monastery') return !monasteryComplete(s.board, x, y);
      return !featureSet(s.board, x, y, fi).complete;
    });
  }

  placeBonus(fi) {
    const s = this.state;
    if (!s.turn || !s.turn.bonus) throw new Error('no bonus window');
    if (!this.bonusSpots().includes(fi)) throw new Error('illegal bonus spot');
    const t = s.board[key(s.turn.placed.x, s.turn.placed.y)];
    t.meeple = { fi, player: s.current };
    s.meeples[s.current]--;
    this.advanceTurn();
  }

  skipBonus() {
    if (!this.state.turn || !this.state.turn.bonus) throw new Error('no bonus window');
    this.advanceTurn();
  }

  advanceTurn() {
    const s = this.state;
    s.turnNo++;
    s.drawn = null;
    s.turn = null;
    s.snapshot = null;
    s.current = (s.current + 1) % s.players.length;
    if (!s.riverDeck.length && !s.mainDeck.length) this.finish();
    else if (!s.riverDeck.length) s.phase = 'main';
  }

  applyEvents(events, placedAt) {
    const s = this.state;
    for (const ev of events) {
      for (const p of ev.players) s.scores[p] += ev.points;
      for (const m of ev.meeplesReturned) {
        const t = s.board[key(m.x, m.y)];
        if (t.meeple && t.meeple.fi === m.fi) {
          delete t.meeple;
          s.meeples[m.player]++;
        }
      }
      s.log.push({ turnNo: s.turnNo, player: s.current, placedAt, ev });
    }
  }

  finish() {
    const s = this.state;
    if (s.phase === 'ended') return;
    const events = scoreEndGame(s.board);
    for (const ev of events) {
      for (const p of ev.players) s.scores[p] += ev.points;
      s.log.push({ turnNo: s.turnNo, player: null, endGame: true, ev });
    }
    s.phase = 'ended';
    s.drawn = null;
    s.turn = null;
  }

  get finished() { return this.state.phase === 'ended'; }

  ranking() {
    const s = this.state;
    return s.players
      .map((p, i) => ({ ...p, index: i, score: s.scores[i] }))
      .sort((a, b) => b.score - a.score);
  }
}

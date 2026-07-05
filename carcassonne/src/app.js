// App orchestration: wires the engine to the views, owns the turn UI state
// machine, autosave, and the dev/query hooks used for automated testing.
//
// Dev hooks: ?gallery=1 | ?players=A,B&seed=3&autoplay=20[&meeple=1|&pass=1]

import { Game } from './engine/game.js';
import { TILE_TYPES, rng } from './engine/tiles.js';
import { unkey } from './engine/board.js';
import { tileArtClipped } from './ui/art.js';

const SAVE_KEY = 'carc_save';

const App = {
  game: null,
  view: null,
  mode: 'idle', // place | placed | meeple | done
  slotCell: null,
  slotRots: [],
  rotIndex: 0,

  boot() {
    const q = new URLSearchParams(location.search);
    if (q.get('nofx')) {
      const st = document.createElement('style');
      st.textContent = '* { animation: none !important; transition: none !important; } .cloud, .bird { display: none; }';
      document.head.appendChild(st);
    }
    if (q.get('gallery')) return this.renderGallery();
    this.view = new BoardView(document.getElementById('board'), {
      onSlotTap: (x, y) => this.onSlotTap(x, y),
      onPreviewTap: () => this.cycleRotation(),
      onSpotTap: fi => this.onSpotTap(fi),
    });
    this.bindChrome();
    if (q.get('players')) {
      const players = q.get('players').split(',').map((name, i) => ({ name, color: COLOR_ORDER[i] }));
      this.startGame(players, +(q.get('seed') || 1), { replaceMeeples: !!q.get('replace') });
      const auto = +(q.get('autoplay') || 0);
      if (auto) this.autoplay(auto, +(q.get('seed') || 1));
      if (q.get('meeple')) this.devJumpToMeeple();
      if (q.get('pass')) this.devJumpToPass();
      if (q.get('log')) ScoreLog.show(this.game.state, e => this.jumpToEvent(e));
      return;
    }
    const saved = this.loadSave();
    Setup.init(
      (players, config) => this.startGame(players, (Math.random() * 1e9) | 0, config),
      () => this.resumeGame(saved),
      saved,
    );
  },

  bindChrome() {
    const q = (s) => document.querySelector(s);
    q('#btn-menu').onclick = () => {
      q('#menu-sound').textContent = Sound.muted ? 'Sound: off' : 'Sound: on';
      Modal.show('modal-menu');
    };
    q('#btn-log').onclick = () => ScoreLog.show(this.game.state, e => this.jumpToEvent(e));
    q('#btn-recenter').onclick = () => { this.fitBoard(); Sound.tap(); };
    q('#menu-log').onclick = () => ScoreLog.show(this.game.state, e => this.jumpToEvent(e));
    q('#menu-stats').onclick = () => Stats.show();
    q('#menu-sound').onclick = e => {
      const muted = Sound.toggleMute();
      e.target.textContent = muted ? 'Sound: off' : 'Sound: on';
    };
    q('#menu-abandon').onclick = () => {
      if (confirm('Abandon this game? The save will be deleted.')) {
        localStorage.removeItem(SAVE_KEY);
        Modal.hide();
        location.href = location.pathname;
      }
    };
    q('#menu-close').onclick = () => Modal.hide();
    q('#modal-backdrop').addEventListener('click', e => {
      if (e.target.id === 'modal-backdrop') Modal.hide();
    });
    document.querySelectorAll('.modal-x').forEach(b => b.onclick = () => Modal.hide());
  },

  // ---------- game lifecycle ----------

  startGame(players, seed, config = {}) {
    this.game = new Game(players, seed, config);
    showScreen('screen-game');
    this.view.render(this.game.state);
    this.fitBoard();
    this.beginTurn();
  },

  resumeGame(savedState) {
    this.game = new Game(savedState);
    const t = this.game.state.turn;
    if (t && t.bonus) {
      // turn already locked & scored — resume straight into the bonus window
      showScreen('screen-game');
      this.view.render(this.game.state);
      this.fitBoard();
      Hud.render(this.game.state);
      this.enterBonusMode();
      return;
    }
    if (t && t.placed) this.game.undo();
    showScreen('screen-game');
    this.view.render(this.game.state);
    this.fitBoard();
    if (this.game.state.drawn) this.enterPlaceMode();
    else Pass.show(this.game.state, () => { Sound.pass(); this.beginTurn(); });
    Hud.render(this.game.state);
  },

  save() {
    if (this.game && !this.game.finished) {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.game.state));
    }
  },
  loadSave() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; }
  },

  beginTurn() {
    const burnedBefore = this.game.state.burned.length;
    const drawn = this.game.beginTurn();
    const burned = this.game.state.burned.length - burnedBefore;
    if (burned) toast(`${burned} tile${burned > 1 ? 's' : ''} had no legal spot and ${burned > 1 ? 'were' : 'was'} discarded`);
    if (drawn === null || this.game.finished) return this.finishGame();
    this.save();
    Hud.render(this.game.state);
    this.enterPlaceMode();
  },

  enterPlaceMode() {
    this.mode = 'place';
    const s = this.game.state;
    const slots = this.game.legalSlots();
    this.view.clearSpots();
    this.view.showSlots(slots);
    const cells = Object.keys(s.board).map(unkey).concat(slots.map(p => [p.x, p.y]));
    this.view.fitCells(cells);
    this.renderTray();
  },

  fitBoard() {
    this.view.fitCells(Object.keys(this.game.state.board).map(unkey));
  },

  // ---------- placement ----------

  onSlotTap(x, y) {
    if (this.mode !== 'place' && this.mode !== 'placed') return;
    if (this.mode === 'placed') this.game.undo();
    const rots = this.game.legalSlots().filter(p => p.x === x && p.y === y).map(p => p.rot);
    if (!rots.length) return;
    this.slotCell = [x, y];
    this.slotRots = rots;
    this.rotIndex = 0;
    this.game.placeTile(x, y, rots[0]);
    this.mode = 'placed';
    Sound.place();
    this.paintPlacement();
  },

  cycleRotation() {
    if (this.mode !== 'placed' || this.slotRots.length < 2) return;
    this.rotIndex = (this.rotIndex + 1) % this.slotRots.length;
    const [x, y] = this.slotCell;
    this.game.undo();
    this.game.placeTile(x, y, this.slotRots[this.rotIndex]);
    Sound.rotate();
    this.paintPlacement();
  },

  paintPlacement() {
    const s = this.game.state;
    this.view.render(s);
    this.view.showSlots(this.game.legalSlots(), { dim: true });
    this.view.showPreview(...this.slotCell, this.slotRots.length > 1);
    this.renderTray();
  },

  confirmPlacement() {
    if (this.mode !== 'placed') return;
    Sound.confirm();
    this.view.clearSlots();
    const spots = this.game.meepleSpots();
    if (!spots.length) {
      this.mode = 'done';
      this.renderTray();
      return;
    }
    this.mode = 'meeple';
    const { x, y, rot } = this.game.state.turn.placed;
    const tile = this.game.state.board[`${x},${y}`];
    this.view.showMeepleSpots(x, y, rot, tile.typeId, spots,
      this.game.state.players[this.game.state.current].color);
    this.renderTray();
  },

  onSpotTap(fi) {
    if (this.mode === 'bonus') {
      this.game.placeBonus(fi);
      Sound.meeple();
      this.view.clearSpots();
      this.view.render(this.game.state);
      Hud.render(this.game.state);
      this.proceedAfterTurn();
      return;
    }
    if (this.mode !== 'meeple') return;
    this.game.placeMeeple(fi);
    Sound.meeple();
    this.view.clearSpots();
    this.view.render(this.game.state);
    Hud.render(this.game.state);
    this.mode = 'done';
    this.renderTray();
  },

  skipMeeple() {
    if (this.mode !== 'meeple') return;
    Sound.tap();
    this.view.clearSpots();
    this.mode = 'done';
    this.renderTray();
  },

  undoTurn() {
    this.game.undo();
    Sound.undo();
    this.view.render(this.game.state);
    Hud.render(this.game.state);
    this.enterPlaceMode();
  },

  endTurn() {
    if (this.mode !== 'done') return;
    const state = this.game.state;
    const events = this.game.endTurn();
    this.save();
    this.view.render(state);
    Hud.render(state);
    let delay = 250;
    for (const ev of events) {
      const colors = ev.players.map(p => state.players[p].color);
      setTimeout(() => {
        this.view.floatScore(ev.tiles, ev.points, colors);
        Sound.score(ev.points);
        Hud.render(state);
      }, delay);
      delay += 850;
    }
    this.mode = 'idle';
    this.renderTray();
    setTimeout(() => {
      if (state.turn && state.turn.bonus) this.enterBonusMode();
      else this.proceedAfterTurn();
    }, events.length ? delay + 500 : 350);
  },

  enterBonusMode() {
    this.mode = 'bonus';
    const s = this.game.state;
    const { x, y, rot } = s.turn.placed;
    const tile = s.board[`${x},${y}`];
    this.view.showMeepleSpots(x, y, rot, tile.typeId, this.game.bonusSpots(),
      s.players[s.current].color);
    this.renderTray();
  },

  skipBonus() {
    if (this.mode !== 'bonus') return;
    Sound.tap();
    this.game.skipBonus();
    this.view.clearSpots();
    this.proceedAfterTurn();
  },

  proceedAfterTurn() {
    this.save();
    this.mode = 'idle';
    this.renderTray();
    if (this.game.finished) this.finishGame();
    else Pass.show(this.game.state, () => { Sound.pass(); showScreen('screen-game'); this.beginTurn(); });
  },

  finishGame() {
    localStorage.removeItem(SAVE_KEY);
    Stats.record(this.game.state);
    const entries = this.game.state.log.filter(e => e.endGame);
    const q = new URLSearchParams(location.search);
    if (entries.length && !q.get('nofinal')) this.runFinalCount(entries);
    else this.showEndScreen();
  },

  showEndScreen() {
    document.getElementById('screen-game').classList.remove('final-mode');
    document.getElementById('final-overlay').style.display = 'none';
    Sound.fanfare();
    EndScreen.show(this.game.state, {
      onAgain: () => this.startGame(this.game.state.players, (Math.random() * 1e9) | 0,
        this.game.state.config || {}),
      onNew: () => location.href = location.pathname,
    });
  },

  // the count-up ceremony: walk each leftover feature, tap to reveal its
  // points, running totals tick upward. Board stays pannable throughout.
  runFinalCount(entries) {
    const s = this.game.state;
    showScreen('screen-game');
    this.mode = 'idle';
    this.renderTray();
    this.view.clearSlots();
    this.view.clearSpots();
    document.getElementById('screen-game').classList.add('final-mode');
    const ov = document.getElementById('final-overlay');
    ov.style.display = 'block';
    // count each player's leftovers together, like around the table
    const sorted = entries.slice().sort((a, b) => (a.ev.players[0] ?? 0) - (b.ev.players[0] ?? 0));
    const disp = s.scores.slice();
    for (const en of sorted) for (const p of en.ev.players) disp[p] -= en.ev.points;
    document.getElementById('final-chips').innerHTML = s.players.map((p, i) => `
      <span class="final-chip" style="--pc:${PLAYER_COLORS[p.color]}">${meepleIcon(p.color, 14)}
        ${esc(p.name)} <b id="fs-${i}">${disp[i]}</b></span>`).join('');
    document.getElementById('final-caption').textContent =
      `Final scoring — ${sorted.length} leftover${sorted.length > 1 ? 's' : ''} on the board`;
    const tickUp = (pi, from, to) => {
      const el2 = document.getElementById('fs-' + pi);
      const t0 = performance.now(), dur = 550;
      const anim = t => {
        const k = Math.min(1, (t - t0) / dur);
        el2.textContent = Math.round(from + (to - from) * k);
        if (k < 1) requestAnimationFrame(anim);
      };
      requestAnimationFrame(anim);
    };
    // one step per leftover feature, then one total-announcement per player
    const steps = sorted.map(en => () => {
      const who = en.ev.players.map(p => s.players[p].name).join(' & ');
      document.getElementById('final-caption').textContent =
        `${who} — ${describeEvent(en.ev).replace(' end of game —', ',')} · +${en.ev.points}`;
      this.view.fitCells(en.ev.tiles.map(unkey), 1.6);
      setTimeout(() => {
        const colors = en.ev.players.map(p => s.players[p].color);
        this.view.floatScore(en.ev.tiles, en.ev.points, colors.length ? colors : ['black']);
        Sound.score(en.ev.points);
        for (const p of en.ev.players) { tickUp(p, disp[p], disp[p] + en.ev.points); disp[p] += en.ev.points; }
      }, 380);
    });
    s.players.forEach((p, pi) => steps.push(() => {
      if (pi === 0) this.fitBoard();
      document.getElementById('final-caption').textContent =
        `${p.name} — all counted: ${disp[pi]} points`;
      document.getElementById('fs-' + pi).closest('.final-chip').classList.add('done');
      Sound.confirm();
    }));
    let i = 0;
    const bw = document.getElementById('boardwrap');
    const cleanup = () => bw.removeEventListener('click', onTap);
    const step = () => {
      if (i >= steps.length) { cleanup(); this.showEndScreen(); return; }
      steps[i++]();
    };
    const onTap = e => {
      if (e.target.id === 'btn-recenter') return;
      if (!this.view.moved) step();
    };
    bw.addEventListener('click', onTap);
    document.getElementById('btn-final-skip').onclick = e => {
      e.stopPropagation();
      cleanup();
      this.showEndScreen();
    };
    step();
  },

  jumpToEvent(entry) {
    showScreen('screen-game');
    const cells = entry.ev.tiles.map(unkey);
    this.view.fitCells(cells, 1.4);
    const colors = entry.ev.players.map(p => this.game.state.players[p].color);
    setTimeout(() => this.view.floatScore(entry.ev.tiles, entry.ev.points, colors.length ? colors : ['black']), 380);
  },

  // ---------- tray ----------

  renderTray() {
    const s = this.game.state;
    const tileBox = document.querySelector('#tray-tile');
    const placedTile = s.turn && s.turn.placed ? s.board[`${s.turn.placed.x},${s.turn.placed.y}`] : null;
    if (s.drawn || placedTile) {
      const typeId = s.drawn || placedTile.typeId;
      const rot = ['placed', 'meeple', 'done', 'bonus'].includes(this.mode) && s.turn && s.turn.placed
        ? s.turn.placed.rot : 0;
      tileBox.innerHTML = `<svg viewBox="0 0 200 200">
        <g transform="rotate(${rot * 90},100,100)">${tileArtClipped(typeId, 0, 'tray')}</g>
        <rect x="1" y="1" width="198" height="198" rx="6" fill="none" stroke="#3e3626" stroke-width="3"/></svg>`;
    } else {
      tileBox.innerHTML = '';
    }
    const hint = document.querySelector('#tray-hint');
    const btns = document.querySelector('#tray-buttons');
    const b = (id, label, cls = '') => `<button id="${id}" class="tray-btn ${cls}">${label}</button>`;
    if (this.mode === 'place') {
      hint.textContent = 'Tap a glowing space';
      btns.innerHTML = '';
    } else if (this.mode === 'placed') {
      hint.textContent = this.slotRots.length > 1 ? 'Tap the tile to rotate' : 'Only one orientation fits';
      btns.innerHTML = b('bt-rotate', '↻', 'ghost') + b('bt-confirm', 'Confirm ✓', 'primary');
      document.querySelector('#bt-rotate').onclick = () => this.cycleRotation();
      document.querySelector('#bt-confirm').onclick = () => this.confirmPlacement();
    } else if (this.mode === 'meeple') {
      hint.textContent = 'Place a meeple, or skip';
      btns.innerHTML = b('bt-undo', '⟲', 'ghost') + b('bt-skip', 'No meeple', 'primary');
      document.querySelector('#bt-undo').onclick = () => this.undoTurn();
      document.querySelector('#bt-skip').onclick = () => this.skipMeeple();
    } else if (this.mode === 'done') {
      hint.textContent = '';
      btns.innerHTML = b('bt-undo', '⟲', 'ghost') + b('bt-end', 'End turn', 'primary');
      document.querySelector('#bt-undo').onclick = () => this.undoTurn();
      document.querySelector('#bt-end').onclick = () => this.endTurn();
    } else if (this.mode === 'bonus') {
      hint.textContent = 'Meeple returned — place it again?';
      btns.innerHTML = b('bt-bonus-skip', 'Done', 'primary');
      document.querySelector('#bt-bonus-skip').onclick = () => this.skipBonus();
    } else {
      hint.textContent = '';
      btns.innerHTML = '';
    }
  },

  // ---------- dev hooks ----------

  autoplay(turns, seed) {
    this.view.clearSlots();
    this.view.clearSpots();
    const rand = rng(seed * 31 + 7);
    for (let i = 0; i < turns && !this.game.finished; i++) {
      const t = this.game.state.drawn || this.game.beginTurn();
      if (t === null) break;
      const slots = this.game.legalSlots();
      const pick = slots[Math.floor(rand() * slots.length)];
      this.game.placeTile(pick.x, pick.y, pick.rot);
      const spots = this.game.meepleSpots();
      if (spots.length && rand() < 0.45) this.game.placeMeeple(spots[Math.floor(rand() * spots.length)]);
      this.game.endTurn();
      if (this.game.state.turn && this.game.state.turn.bonus) {
        const bs = this.game.bonusSpots();
        if (bs.length && rand() < 0.5) this.game.placeBonus(bs[Math.floor(rand() * bs.length)]);
        else this.game.skipBonus();
      }
    }
    this.mode = 'idle';
    this.view.render(this.game.state);
    Hud.render(this.game.state);
    if (this.game.finished) return this.finishGame();
    this.beginTurn();
  },

  devJumpToMeeple() {
    const slots = this.game.legalSlots();
    this.onSlotTap(slots[0].x, slots[0].y);
    this.confirmPlacement();
  },

  devJumpToPass() {
    const slots = this.game.legalSlots();
    this.onSlotTap(slots[0].x, slots[0].y);
    this.confirmPlacement();
    if (this.mode === 'meeple') this.skipMeeple();
    this.endTurn();
    if (this.game.state.turn && this.game.state.turn.bonus) this.game.skipBonus();
  },

  // ---------- gallery (dev) ----------

  renderGallery() {
    document.body.innerHTML = `<div id="gallery"></div>`;
    const g = document.getElementById('gallery');
    g.innerHTML = Object.keys(TILE_TYPES).map((id, i) => `
      <figure><svg viewBox="0 0 200 200">${tileArtClipped(id, i * 17 + 3, 'g' + i)}
        <rect x="1" y="1" width="198" height="198" rx="8" fill="none" stroke="#3e3626" stroke-width="2"/></svg>
      <figcaption>${id}${TILE_TYPES[id].count > 1 ? ' ×' + TILE_TYPES[id].count : ''}</figcaption></figure>`).join('');
  },
};

window.addEventListener('DOMContentLoaded', () => App.boot());

// DOM screens & widgets: setup, HUD, pass screen, score log, end screen,
// stats, toasts. All rendering into the static skeleton in index.html.

// (globals from board-view.js after bundling: PLAYER_COLORS, COLOR_ORDER,
//  MEEPLE_PATH; from engine: TILE_TYPES)

const $ = sel => document.querySelector(sel);

function esc(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function meepleIcon(color, size = 18) {
  return `<svg viewBox="-18 -19 36 38" width="${size}" height="${size}" style="vertical-align:-3px">
    <path d="${MEEPLE_PATH}" fill="${PLAYER_COLORS[color]}" stroke="#241c14" stroke-width="1.6"/></svg>`;
}

// remaining meeples as a row of filled / outline meeple symbols
function meepleRow(color, remaining, size = 13) {
  let s = '';
  for (let i = 0; i < 7; i++) {
    const filled = i < remaining;
    s += `<svg viewBox="-19 -20 38 40" width="${size}" height="${size + 1}">
      <path d="${MEEPLE_PATH}" fill="${filled ? PLAYER_COLORS[color] : 'none'}"
        stroke="${filled ? '#241c14' : 'rgba(242,234,216,.42)'}" stroke-width="${filled ? 1.6 : 2.2}"/></svg>`;
  }
  return `<span class="meeple-row">${s}</span>`;
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
}

function toast(msg, ms = 2600) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 400);
}

// ---------- setup ----------

const Setup = {
  rows: [],
  init(onStart, onResume, savedState) {
    const history = Stats.load();
    const lastNames = history.length ? history[history.length - 1].players.map(p => p.name) : [];
    this.rows = [];
    const wrap = $('#setup-players');
    wrap.innerHTML = '';
    const defaultCount = Math.min(5, Math.max(2, lastNames.length || 2));
    for (let i = 0; i < 5; i++) {
      const row = document.createElement('div');
      row.className = 'player-row';
      row.innerHTML = `
        <button class="color-dot" data-i="${i}" aria-label="colour"></button>
        <input type="text" maxlength="14" placeholder="Player ${i + 1}" value="${esc(lastNames[i] || '')}">
        <button class="row-toggle" data-i="${i}">${i < defaultCount ? '−' : '+'}</button>`;
      wrap.appendChild(row);
      const state = { active: i < defaultCount, color: COLOR_ORDER[i] };
      this.rows.push({ row, state });
      row.querySelector('.color-dot').addEventListener('click', () => {
        const used = this.rows.filter(r => r !== this.rows[i] && r.state.active).map(r => r.state.color);
        let idx = COLOR_ORDER.indexOf(state.color);
        for (let n = 0; n < 5; n++) {
          idx = (idx + 1) % 5;
          if (!used.includes(COLOR_ORDER[idx])) break;
        }
        state.color = COLOR_ORDER[idx];
        this.paint();
      });
      row.querySelector('.row-toggle').addEventListener('click', () => {
        const activeCount = this.rows.filter(r => r.state.active).length;
        if (state.active && activeCount <= 2) { toast('Need at least 2 players'); return; }
        if (!state.active && activeCount >= 5) return;
        state.active = !state.active;
        if (state.active) {
          const used = this.rows.filter(r => r !== this.rows[i] && r.state.active).map(r => r.state.color);
          state.color = COLOR_ORDER.find(c => !used.includes(c)) || state.color;
        }
        this.paint();
      });
    }
    this.paint();
    const optReplace = $('#opt-replace');
    optReplace.checked = localStorage.getItem('carc_opt_replace') === '1';
    $('#btn-start').onclick = () => {
      const players = this.rows.filter(r => r.state.active).map((r, idx) => ({
        name: r.row.querySelector('input').value.trim() || `Player ${idx + 1}`,
        color: r.state.color,
      }));
      localStorage.setItem('carc_opt_replace', optReplace.checked ? '1' : '0');
      onStart(players, { replaceMeeples: optReplace.checked });
    };
    const resumeBox = $('#resume-box');
    if (savedState && savedState.phase !== 'ended') {
      resumeBox.style.display = '';
      $('#resume-desc').textContent =
        savedState.players.map(p => p.name).join(' · ') +
        ` — turn ${savedState.turnNo + 1}, ${savedState.riverDeck.length + savedState.mainDeck.length} tiles left`;
      $('#btn-resume').onclick = onResume;
    } else {
      resumeBox.style.display = 'none';
    }
    $('#btn-stats').onclick = () => Stats.show();
    showScreen('screen-setup');
  },
  paint() {
    for (const { row, state } of this.rows) {
      row.classList.toggle('inactive', !state.active);
      const dot = row.querySelector('.color-dot');
      dot.style.background = PLAYER_COLORS[state.color];
      row.querySelector('.row-toggle').textContent = state.active ? '−' : '+';
    }
  },
};

// ---------- HUD ----------

const Hud = {
  // only the player to play is shown; everyone else lives in the Scores panel
  render(state) {
    const i = state.current;
    const p = state.players[i];
    $('#hud-chips').innerHTML = `
      <div class="chip now" style="--pc:${PLAYER_COLORS[p.color]}">
        <div class="chip-line1">
          <span class="chip-name">${esc(p.name)}</span>
          <span class="chip-turn">to play</span>
          <span class="chip-score">${state.scores[i]}</span>
        </div>
        ${meepleRow(p.color, state.meeples[i])}
      </div>`;
    $('#deck-count').textContent = state.riverDeck.length + state.mainDeck.length;
  },
};

// ---------- score log ----------

function describeEvent(ev, complete = ev.complete) {
  const what = ev.kind === 'city' ? 'City' : ev.kind === 'road' ? 'Road' : 'Monastery';
  let why;
  if (ev.kind === 'monastery') {
    why = complete ? 'completed (9 tiles)' : `end of game — ${ev.detail.tileCount} tiles`;
  } else {
    const bits = [`${ev.detail.tileCount} tile${ev.detail.tileCount > 1 ? 's' : ''}`];
    if (ev.detail.pennants) bits.push(`${ev.detail.pennants} pennant${ev.detail.pennants > 1 ? 's' : ''}`);
    if (ev.detail.contested) bits.push(ev.players.length > 1 ? 'tied majority' : 'won majority');
    why = (complete ? 'completed — ' : 'end of game — ') + bits.join(', ');
  }
  return `${what} ${why}`;
}

const ScoreLog = {
  show(state, onJump) {
    // everyone's standing first, then the event log
    $('#log-standings').innerHTML = state.players.map((p, i) => `
      <div class="standing ${i === state.current && state.phase !== 'ended' ? 'now' : ''}" style="--pc:${PLAYER_COLORS[p.color]}">
        ${meepleIcon(p.color, 20)}
        <div class="standing-mid">
          <span class="standing-name">${esc(p.name)}${i === state.current && state.phase !== 'ended' ? ' <small>· to play</small>' : ''}</span>
          ${meepleRow(p.color, state.meeples[i], 14)}
        </div>
        <span class="standing-score">${state.scores[i]}</span>
      </div>`).join('');
    const list = $('#log-list');
    if (!state.log.length) {
      list.innerHTML = '<p class="muted">Nothing scored yet.</p>';
    } else {
      list.innerHTML = state.log.slice().reverse().map((entry, ri) => {
        const idx = state.log.length - 1 - ri;
        const names = entry.ev.players.map(p =>
          `<b style="color:${PLAYER_COLORS[state.players[p].color]}">${esc(state.players[p].name)}</b>`).join(' & ');
        return `<button class="log-entry" data-i="${idx}">
          <span class="log-pts">+${entry.ev.points}</span>
          <span>${names}<br><small>${describeEvent(entry.ev)}</small></span>
        </button>`;
      }).join('');
      list.querySelectorAll('.log-entry').forEach(b =>
        b.addEventListener('click', () => { Modal.hide(); onJump(state.log[+b.dataset.i]); }));
    }
    Modal.show('modal-log');
  },
};

// ---------- pass screen ----------

const Pass = {
  show(state, onReady) {
    const p = state.players[state.current];
    $('#pass-card').style.setProperty('--pc', PLAYER_COLORS[p.color]);
    $('#pass-meeple').innerHTML = meepleIcon(p.color, 64);
    $('#pass-name').textContent = p.name;
    $('#pass-scores').innerHTML = state.players.map((q, i) =>
      `<span class="pass-score${i === state.current ? ' me' : ''}" style="--pc:${PLAYER_COLORS[q.color]}">${esc(q.name)} ${state.scores[i]}</span>`).join('');
    $('#btn-pass-ready').onclick = onReady;
    showScreen('screen-pass');
  },
};

// ---------- end screen ----------

const EndScreen = {
  show(state, { onAgain, onNew }) {
    const ranking = state.players
      .map((p, i) => ({ ...p, i, score: state.scores[i] }))
      .sort((a, b) => b.score - a.score);
    const cat = state.players.map(() => ({ road: 0, city: 0, monastery: 0 }));
    for (const entry of state.log) {
      for (const p of entry.ev.players) cat[p][entry.ev.kind] += entry.ev.points;
    }
    $('#end-podium').innerHTML = `${meepleIcon(ranking[0].color, 72)}
      <div class="end-winner">${esc(ranking[0].name)} wins!</div>
      <div class="end-winpts">${ranking[0].score} points</div>`;
    $('#end-table').innerHTML = `
      <tr><th></th><th>Roads</th><th>Cities</th><th>Monasteries</th><th>Total</th></tr>` +
      ranking.map(r => `<tr>
        <td>${meepleIcon(r.color, 15)} ${esc(r.name)}</td>
        <td>${cat[r.i].road}</td><td>${cat[r.i].city}</td><td>${cat[r.i].monastery}</td>
        <td><b>${r.score}</b></td></tr>`).join('');
    $('#btn-again').onclick = onAgain;
    $('#btn-new').onclick = onNew;
    showScreen('screen-end');
  },
};

// ---------- stats ----------

const Stats = {
  load() {
    try { return JSON.parse(localStorage.getItem('carc_history') || '[]'); }
    catch { return []; }
  },
  record(state) {
    const history = this.load();
    const ranking = state.players
      .map((p, i) => ({ name: p.name, score: state.scores[i] }))
      .sort((a, b) => b.score - a.score);
    history.push({ date: new Date().toISOString().slice(0, 10), players: ranking, winner: ranking[0].name });
    localStorage.setItem('carc_history', JSON.stringify(history.slice(-200)));
  },
  show() {
    const history = this.load();
    const el2 = $('#stats-body');
    if (!history.length) {
      el2.innerHTML = '<p class="muted">No games recorded yet.</p>';
    } else {
      const wins = {}, best = {};
      for (const g of history) {
        wins[g.winner] = (wins[g.winner] || 0) + 1;
        for (const p of g.players) best[p.name] = Math.max(best[p.name] || 0, p.score);
      }
      const names = Object.keys(best).sort((a, b) => (wins[b] || 0) - (wins[a] || 0));
      el2.innerHTML = `<p>${history.length} game${history.length > 1 ? 's' : ''} played</p>
        <table class="stats-table"><tr><th></th><th>Wins</th><th>Best</th></tr>
        ${names.map(n => `<tr><td>${esc(n)}</td><td>${wins[n] || 0}</td><td>${best[n]}</td></tr>`).join('')}
        </table>
        <h3>Recent</h3>
        ${history.slice(-8).reverse().map(g =>
          `<div class="recent-game"><small>${g.date}</small> ${g.players.map(p => `${esc(p.name)} ${p.score}`).join(' · ')}</div>`).join('')}`;
    }
    Modal.show('modal-stats');
  },
};

// ---------- modals ----------

const Modal = {
  show(id) {
    $('#modal-backdrop').classList.add('active');
    document.querySelectorAll('.modal').forEach(m => m.classList.toggle('active', m.id === id));
  },
  hide() {
    $('#modal-backdrop').classList.remove('active');
    document.querySelectorAll('.modal').forEach(m => m.classList.remove('active'));
  },
};

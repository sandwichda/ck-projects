// SVG board view: pan/zoom/pinch camera, tile rendering, slot + meeple-spot
// overlays, score float effects. Pure view — game mutations happen via the
// handler callbacks the app wires in.

import { TILE_TYPES } from '../engine/tiles.js';
import { key, unkey } from '../engine/board.js';
import { tileArt, tileArtClipped, meepleSpot, TILE_PX } from './art.js';
import { rng } from '../engine/tiles.js';

const PLAYER_COLORS = {
  red: '#c0392b', blue: '#2e6da4', yellow: '#e0b52c', green: '#4a8c3f', black: '#3f3a37',
};
const COLOR_ORDER = ['red', 'blue', 'yellow', 'green', 'black'];

const MEEPLE_PATH = 'M0,-16 C4.5,-16 8,-12.6 8,-8.6 C8,-6.2 6.8,-4.4 5.2,-3.2 C10,-1.8 14,1.6 16,5.6 C17,7.8 15.6,9.6 13.2,9.6 L8.4,9.6 C9.6,12.4 10.4,14.4 10.8,16 C11.2,17.6 10,18.4 8.6,18.4 L2.4,18.4 C1.2,15.6 0.6,13.8 0,12.2 C-0.6,13.8 -1.2,15.6 -2.4,18.4 L-8.6,18.4 C-10,18.4 -11.2,17.6 -10.8,16 C-10.4,14.4 -9.6,12.4 -8.4,9.6 L-13.2,9.6 C-15.6,9.6 -17,7.8 -16,5.6 C-14,1.6 -10,-1.8 -5.2,-3.2 C-6.8,-4.4 -8,-6.2 -8,-8.6 C-8,-12.6 -4.5,-16 0,-16 Z';

function meepleSVG(color, x, y, scale = 1) {
  return `<g transform="translate(${x},${y}) scale(${scale})">
    <ellipse cx="0" cy="16" rx="13" ry="3.5" fill="rgba(0,0,0,.25)"/>
    <path d="${MEEPLE_PATH}" fill="${PLAYER_COLORS[color]}" stroke="#241c14" stroke-width="1.6" stroke-linejoin="round"/>
  </g>`;
}

// rotate a base-orientation tile point by rot quarter-turns CW around centre
function rotPoint(x, y, rot) {
  for (let i = 0; i < rot; i++) [x, y] = [TILE_PX - y, x];
  return [x, y];
}

const SVG_NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs = {}, html = '') {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (html) e.innerHTML = html;
  return e;
}

class BoardView {
  constructor(svg, handlers) {
    this.svg = svg;
    this.handlers = handlers;
    this.cam = el('g', { id: 'cam' });
    this.groundLayer = el('g');   // washed countryside under everything
    this.shadowLayer = el('g');   // tile slab shadows — occluded by neighbours
    this.tilesLayer = el('g');
    this.ambientLayer = el('g');  // cloud shadows + birds drifting over the map
    this.slotsLayer = el('g');
    this.spotsLayer = el('g');
    this.fxLayer = el('g');
    this.cam.append(this.groundLayer, this.shadowLayer, this.tilesLayer, this.ambientLayer,
      this.slotsLayer, this.spotsLayer, this.fxLayer);
    svg.appendChild(this.cam);
    this.buildCountryside();
    this.buildAmbient();
    this.tileEls = new Map();
    this.shadowEls = new Map();
    this.tx = 0; this.ty = 0; this.k = 0.6;
    this.pointers = new Map();
    this.moved = false;
    this.bindPointer();
    this.applyCam(false);
  }

  // ---------- camera ----------
  applyCam(animate = true) {
    this.cam.style.transition = animate ? 'transform .35s ease' : 'none';
    this.cam.style.transform = `translate(${this.tx}px,${this.ty}px) scale(${this.k})`;
  }

  viewSize() {
    const r = this.svg.getBoundingClientRect();
    return [r.width, r.height];
  }

  fitCells(cells, pad = 0.55) {
    if (!cells.length) return;
    const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
    const x0 = (Math.min(...xs) - pad) * TILE_PX, x1 = (Math.max(...xs) + 1 + pad) * TILE_PX;
    const y0 = (Math.min(...ys) - pad) * TILE_PX, y1 = (Math.max(...ys) + 1 + pad) * TILE_PX;
    const [w, h] = this.viewSize();
    this.k = Math.min(2.2, Math.min(w / (x1 - x0), h / (y1 - y0)));
    this.tx = (w - (x0 + x1) * this.k) / 2;
    this.ty = (h - (y0 + y1) * this.k) / 2;
    this.applyCam();
  }

  bindPointer() {
    const svg = this.svg;
    svg.style.touchAction = 'none';
    svg.addEventListener('pointerdown', e => {
      svg.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 1) this.moved = false;
    });
    svg.addEventListener('pointermove', e => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const pts = [...this.pointers.values()];
      if (this.pointers.size === 1) {
        const dx = e.clientX - p.x, dy = e.clientY - p.y;
        if (Math.abs(dx) + Math.abs(dy) > 6) this.moved = true;
        if (this.moved) {
          this.tx += dx; this.ty += dy;
          p.x = e.clientX; p.y = e.clientY;
          this.applyCam(false);
        }
      } else if (this.pointers.size === 2) {
        this.moved = true;
        const other = pts.find(q => q !== p);
        const d0 = Math.hypot(p.x - other.x, p.y - other.y);
        p.x = e.clientX; p.y = e.clientY;
        const d1 = Math.hypot(p.x - other.x, p.y - other.y);
        if (d0 > 0) {
          const f = Math.max(0.25, Math.min(3.2, this.k * (d1 / d0))) / this.k;
          const mx = (p.x + other.x) / 2, my = (p.y + other.y) / 2;
          const rect = this.svg.getBoundingClientRect();
          const cx = mx - rect.left, cy = my - rect.top;
          this.tx = cx - (cx - this.tx) * f;
          this.ty = cy - (cy - this.ty) * f;
          this.k *= f;
          this.applyCam(false);
        }
      }
    });
    const up = e => { this.pointers.delete(e.pointerId); };
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
    svg.addEventListener('wheel', e => {
      e.preventDefault();
      const f = Math.max(0.25, Math.min(3.2, this.k * (e.deltaY < 0 ? 1.15 : 0.87))) / this.k;
      const rect = this.svg.getBoundingClientRect();
      const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
      this.tx = cx - (cx - this.tx) * f;
      this.ty = cy - (cy - this.ty) * f;
      this.k *= f;
      this.applyCam(false);
    }, { passive: false });
  }

  tap(handler) {
    return e => { if (!this.moved) { e.stopPropagation(); handler(e); } };
  }

  // ---------- rendering ----------

  tileGroup(k, tile) {
    const [x, y] = unkey(k);
    const g = el('g', { class: 'tile', transform: `translate(${x * TILE_PX},${y * TILE_PX})` });
    // bevel strokes fake slab thickness: light top-left, dark bottom-right
    const uid = k.replace(/,/g, '_').replace(/-/g, 'm');
    g.innerHTML =
      `<g transform="rotate(${tile.rot * 90},100,100)">${tileArtClipped(tile.typeId, tile.seed, uid)}</g>` +
      `<path d="M2.5,197 L2.5,2.5 L197,2.5" fill="none" stroke="rgba(255,246,220,.30)" stroke-width="3"/>` +
      `<path d="M3,197.5 L197.5,197.5 L197.5,3" fill="none" stroke="rgba(20,12,4,.34)" stroke-width="3"/>` +
      `<rect x="0.5" y="0.5" width="199" height="199" fill="none" stroke="#3e3626" stroke-width="1.6"/>` +
      `<g class="meeple-slot"></g>`;
    return g;
  }

  // soft slab shadow cast onto the table; neighbours drawn later occlude it,
  // so joined tiles read as one raised block
  shadowRect(k) {
    const [x, y] = unkey(k);
    const g = el('g', { class: 'tile-shadow' });
    g.innerHTML =
      `<rect x="${x * TILE_PX + 9}" y="${y * TILE_PX + 13}" width="198" height="198" rx="12" fill="rgba(0,0,0,.20)"/>` +
      `<rect x="${x * TILE_PX + 5}" y="${y * TILE_PX + 8}" width="199" height="199" rx="10" fill="rgba(0,0,0,.30)"/>`;
    return g;
  }

  // muted aerial patchwork of fields, hedgerows and copses — washed out so the
  // saturated tiles pop. Lives inside the camera, so it pans with the board.
  buildCountryside() {
    const r = rng(20260704);
    const cols = ['#7c8163', '#767c5f', '#82855f', '#6f7659', '#7d7f66', '#787e57',
      '#858a68', '#747a62', '#8a8465', '#847e60', '#79825e'];
    const EXT = 3000, C = 340;
    let s = `<rect x="${-EXT}" y="${-EXT}" width="${EXT * 2}" height="${EXT * 2}" fill="#777d61"/>`;
    const j = () => ((r() * 90 - 45) | 0);
    for (let gy = -9; gy < 9; gy++) {
      for (let gx = -9; gx < 9; gx++) {
        const x = gx * C, y = gy * C;
        s += `<polygon points="${x + j()},${y + j()} ${x + C + j()},${y + j()} ${x + C + j()},${y + C + j()} ${x + j()},${y + C + j()}" fill="${cols[(r() * cols.length) | 0]}" opacity="0.9"/>`;
      }
    }
    for (let i = 0; i < 170; i++) {
      const x = (r() * EXT * 2 - EXT) | 0, y = (r() * EXT * 2 - EXT) | 0;
      if (r() < 0.5) {
        s += `<circle cx="${x}" cy="${y}" r="${(4 + r() * 6).toFixed(0)}" fill="#5f6a4b" opacity="0.5"/>`;
        s += `<circle cx="${x + 11}" cy="${y + 5}" r="${(3 + r() * 5).toFixed(0)}" fill="#66714f" opacity="0.5"/>`;
      } else {
        s += `<path d="M${x},${y} q${(r() * 180 - 90) | 0},${(r() * 70 - 35) | 0} ${(r() * 300 - 150) | 0},${(r() * 50 - 25) | 0}" stroke="#6a7052" stroke-width="3.5" fill="none" opacity="0.55"/>`;
      }
    }
    this.groundLayer.innerHTML = s;
  }

  buildAmbient() {
    if (!this.svg.querySelector('defs')) {
      const d = el('defs', {},
        `<radialGradient id="cloudG"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".7" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>`);
      this.svg.insertBefore(d, this.cam);
    }
    const bird = `<path d="M-9,0 Q-4.5,-6 0,0 Q4.5,-6 9,0" fill="none" stroke="rgba(24,16,8,.55)" stroke-width="2.6" stroke-linecap="round"/>`;
    this.ambientLayer.innerHTML =
      `<ellipse class="cloud c1" cx="0" cy="0" rx="520" ry="300" fill="url(#cloudG)"/>` +
      `<ellipse class="cloud c2" cx="0" cy="0" rx="380" ry="230" fill="url(#cloudG)"/>` +
      `<g class="bird b1">${bird}</g>` +
      `<g class="bird b2" transform="scale(.8)">${bird}</g>` +
      `<g class="bird b3" transform="scale(1.2)">${bird}</g>`;
  }

  renderMeeple(g, tile, players) {
    const holder = g.querySelector('.meeple-slot');
    if (!tile.meeple) { holder.innerHTML = ''; return; }
    const [sx, sy] = rotPoint(...meepleSpot(tile.typeId, tile.meeple.fi), tile.rot);
    holder.innerHTML = meepleSVG(players[tile.meeple.player].color, sx, sy, 1.15);
  }

  render(state) {
    const seen = new Set();
    for (const [k, tile] of Object.entries(state.board)) {
      seen.add(k);
      let g = this.tileEls.get(k);
      if (!g) {
        g = this.tileGroup(k, tile);
        g.classList.add('pop');
        this.tilesLayer.appendChild(g);
        this.tileEls.set(k, g);
        const sh = this.shadowRect(k);
        this.shadowLayer.appendChild(sh);
        this.shadowEls.set(k, sh);
      } else if (g.dataset.rot !== String(tile.rot)) {
        const fresh = this.tileGroup(k, tile);
        g.replaceWith(fresh);
        g = fresh;
        this.tileEls.set(k, g);
      }
      g.dataset.rot = String(tile.rot);
      this.renderMeeple(g, tile, state.players);
    }
    for (const [k, g] of [...this.tileEls]) {
      if (!seen.has(k)) {
        g.remove(); this.tileEls.delete(k);
        const sh = this.shadowEls.get(k);
        if (sh) { sh.remove(); this.shadowEls.delete(k); }
      }
    }
  }

  showSlots(slots, { dim = false } = {}) {
    this.slotsLayer.innerHTML = '';
    const cells = new Map();
    for (const s of slots) {
      const ck = key(s.x, s.y);
      if (!cells.has(ck)) cells.set(ck, s);
    }
    for (const [, s] of cells) {
      const r = el('rect', {
        x: s.x * TILE_PX + 7, y: s.y * TILE_PX + 7, width: 186, height: 186, rx: 14,
        class: `slot${dim ? ' dim' : ''}`,
      });
      r.addEventListener('click', this.tap(() => this.handlers.onSlotTap(s.x, s.y)));
      this.slotsLayer.appendChild(r);
    }
  }

  clearSlots() { this.slotsLayer.innerHTML = ''; }

  // pulsing outline + rotate hint on the tentatively placed tile
  showPreview(x, y, canRotate) {
    this.clearPreviewOnly();
    const g = el('g', { class: 'preview-marker', transform: `translate(${x * TILE_PX},${y * TILE_PX})` });
    g.innerHTML = `<rect x="3" y="3" width="194" height="194" rx="10" class="preview-ring"/>` +
      (canRotate ? `<g class="rot-hint" transform="translate(170,30)">
        <circle r="17" fill="rgba(28,22,16,.72)"/>
        <path d="M-7,-2 a8,8 0 1 1 2.5,7" fill="none" stroke="#f3ead6" stroke-width="2.6"/>
        <path d="M-9,-8 l2,7 6,-3 Z" fill="#f3ead6"/></g>` : '');
    g.addEventListener('click', this.tap(() => this.handlers.onPreviewTap()));
    this.slotsLayer.appendChild(g);
  }

  clearPreviewOnly() {
    this.slotsLayer.querySelectorAll('.preview-marker').forEach(n => n.remove());
  }

  showMeepleSpots(x, y, rot, typeId, fis, color) {
    this.spotsLayer.innerHTML = '';
    for (const fi of fis) {
      const [sx, sy] = rotPoint(...meepleSpot(typeId, fi), rot);
      const g = el('g', {
        class: 'spot',
        transform: `translate(${x * TILE_PX + sx},${y * TILE_PX + sy})`,
      });
      g.innerHTML = `<circle r="26" class="spot-ring"/>` + meepleSVG(color, 0, 0, 0.95);
      g.querySelector('path').setAttribute('opacity', '0.85');
      g.addEventListener('click', this.tap(() => this.handlers.onSpotTap(fi)));
      this.spotsLayer.appendChild(g);
    }
  }

  clearSpots() { this.spotsLayer.innerHTML = ''; }

  // ---------- fx ----------
  // colors: one colour name or an array — shared features float once per winner
  floatScore(tileKeys, points, colors) {
    const list = Array.isArray(colors) ? colors : [colors];
    const cells = tileKeys.map(unkey);
    const cx = (cells.reduce((a, c) => a + c[0], 0) / cells.length + 0.5) * TILE_PX;
    const cy = (cells.reduce((a, c) => a + c[1], 0) / cells.length + 0.5) * TILE_PX;
    for (const [x, y] of cells) {
      const f = el('rect', {
        x: x * TILE_PX + 2, y: y * TILE_PX + 2, width: 196, height: 196, rx: 8, class: 'flash',
      });
      this.fxLayer.appendChild(f);
      setTimeout(() => f.remove(), 1600);
    }
    list.forEach((color, i) => {
      const t = el('text', {
        x: cx + (i - (list.length - 1) / 2) * 145, y: cy,
        class: 'score-float', fill: PLAYER_COLORS[color] || '#fff',
      });
      t.textContent = `+${points}`;
      this.fxLayer.appendChild(t);
      setTimeout(() => t.remove(), 1900);
    });
    return [cx, cy];
  }

  panToCell(x, y) {
    const [w, h] = this.viewSize();
    this.tx = w / 2 - (x + 0.5) * TILE_PX * this.k;
    this.ty = h / 2 - (y + 0.5) * TILE_PX * this.k;
    this.applyCam();
  }
}

// Faithful-style SVG tile art. tileArt(typeId, seed) returns inner SVG
// markup for a 200×200 tile in base orientation; the board view rotates the
// whole group. Feature art is fixed per type (like the printed tiles); only
// the grass texture varies with the per-instance seed.
//
// meepleSpot(typeId, fi) gives the tap-target position for a feature
// (base orientation; rotates with the tile).

import { rng } from '../engine/tiles.js';

export const TILE_PX = 200;

// ---------- palette ----------
const P = {
  grass: '#79a03d', blotch: '#628a2e', speckA: '#a9c45f', speckB: '#4e7527', tuft: '#587f2c',
  road: '#d6caa0', roadEdge: '#6a5b3d', roadDash: '#a89467',
  city: '#c8a15f', wallDark: '#5d4123', wall: '#6d4d2a', wallHi: '#8a6538',
  houseWall: '#e8d5a4', roof: '#a3492a', roofEdge: '#6d2f1a', win: '#4a3418',
  shield: '#2f5f9e', shieldEdge: '#1d3c66', shieldHi: '#e9eef5',
  monWall: '#ecdcb4', monRoof: '#b0432e', monRoofEdge: '#7c2c1c', monLine: '#6b5636',
  cross: '#4a3a20', tree: '#4c6f28', treeEdge: '#38541c', yard: '#d9cb9d',
  river: '#4d84b8', riverEdge: '#2e5d8c', riverHi: '#9cc3e2', reed: '#3c6423',
};

// ---------- primitives ----------

function grass(seed) {
  const r = rng(seed * 7919 + 13);
  let s = `<rect width="200" height="200" fill="${P.grass}"/>`;
  for (let i = 0; i < 10; i++) {
    s += `<ellipse cx="${(r() * 200) | 0}" cy="${(r() * 200) | 0}" rx="${(14 + r() * 26) | 0}" ry="${(8 + r() * 16) | 0}" fill="${P.blotch}" opacity="0.3"/>`;
  }
  for (let i = 0; i < 80; i++) {
    s += `<circle cx="${(r() * 200) | 0}" cy="${(r() * 200) | 0}" r="${(0.7 + r() * 1.1).toFixed(1)}" fill="${r() > 0.5 ? P.speckA : P.speckB}" opacity="0.55"/>`;
  }
  for (let i = 0; i < 12; i++) {
    const x = (r() * 192) | 0, y = (8 + r() * 188) | 0;
    s += `<path d="M${x},${y} q2,-5 4,0 M${x + 3},${y} q2,-6 4,0" stroke="${P.tuft}" stroke-width="1.1" fill="none" opacity="0.6"/>`;
  }
  return s;
}

function roadStroke(d, { cap = 'butt' } = {}) {
  return `<path d="${d}" transform="translate(0,3.5)" fill="none" stroke="rgba(58,40,16,.28)" stroke-width="28" stroke-linecap="${cap}"/>
          <path d="${d}" fill="none" stroke="${P.roadEdge}" stroke-width="26" stroke-linecap="${cap}"/>
          <path d="${d}" fill="none" stroke="${P.road}" stroke-width="21" stroke-linecap="${cap}"/>`;
}
// road junctions are villages: roads END here, so make it look like a place
const plaza = () =>
  `<circle cx="100" cy="104" r="19" fill="rgba(58,40,16,.28)"/>
   <circle cx="100" cy="100" r="18" fill="${P.roadEdge}"/><circle cx="100" cy="100" r="15" fill="${P.road}"/>
   ${house(73, 127, -12, 0.9)}${house(128, 125, 10, 0.9)}
   <circle cx="100" cy="100" r="2.6" fill="${P.roadEdge}"/>`;

function riverStroke(d, { cap = 'butt' } = {}) {
  return `<path d="${d}" fill="none" stroke="${P.riverEdge}" stroke-width="36" stroke-linecap="${cap}"/>
          <path d="${d}" fill="none" stroke="${P.river}" stroke-width="30" stroke-linecap="${cap}"/>`;
}
function riverHighlights(pts) {
  return pts.map(([x, y], i) =>
    `<path d="M${x - 6},${y} q6,4 12,0" stroke="${P.riverHi}" stroke-width="2.2" fill="none" class="riv-hi" style="animation-delay:${(i * 0.9).toFixed(1)}s"/>`).join('');
}
function reeds(x, y) {
  return `<path d="M${x},${y} q3,-8 5,0 M${x + 5},${y + 3} q3,-9 5,0" stroke="${P.reed}" stroke-width="1.8" fill="none"/>`;
}

function house(cx, cy, tilt, s = 1) {
  return `<g transform="translate(${cx},${cy}) rotate(${tilt}) scale(${s})">
    <ellipse cx="2.5" cy="11.5" rx="12" ry="4" fill="rgba(62,42,14,.35)"/>
    <rect x="-9" y="-2" width="18" height="13" fill="${P.houseWall}" stroke="${P.wall}" stroke-width="1.2"/>
    <polygon points="-11,-2 11,-2 0,-12" fill="${P.roof}" stroke="${P.roofEdge}" stroke-width="1.2"/>
    <rect x="-2.5" y="3" width="5" height="6" fill="${P.win}"/></g>`;
}

function shield(cx, cy) {
  return `<g transform="translate(${cx},${cy})">
    <path d="M0,-12 l11,0 0,12 q0,7 -11,11 q-11,-4 -11,-11 l0,-12 Z" fill="${P.shield}" stroke="${P.shieldEdge}" stroke-width="1.6"/>
    <path d="M-8,-2 q8,7 16,0" stroke="${P.shieldHi}" stroke-width="3" fill="none"/></g>`;
}

// wall band with crenellation along a path
function wall(d) {
  return `<path d="${d}" fill="none" stroke="${P.wallDark}" stroke-width="15" stroke-dasharray="7 9" opacity="0.95"/>
          <path d="${d}" fill="none" stroke="${P.wall}" stroke-width="9"/>
          <path d="${d}" fill="none" stroke="${P.wallHi}" stroke-width="3"/>`;
}

function monasteryArt(cx, cy, s = 1) {
  return `<g transform="translate(${cx},${cy}) scale(${s})">
    <ellipse cx="0" cy="8" rx="52" ry="38" fill="${P.yard}" opacity="0.5"/>
    <path d="M-28,-10 L28,-10 L36,32 L-20,32 Z" fill="rgba(58,38,12,.32)"/>
    <rect x="-28" y="-10" width="56" height="38" fill="${P.monWall}" stroke="${P.monLine}" stroke-width="1.8"/>
    <polygon points="-34,-10 34,-10 0,-34" fill="${P.monRoof}" stroke="${P.monRoofEdge}" stroke-width="1.8"/>
    <rect x="-8" y="-46" width="16" height="22" fill="${P.monWall}" stroke="${P.monLine}" stroke-width="1.8"/>
    <polygon points="-12,-46 12,-46 0,-60" fill="${P.monRoof}" stroke="${P.monRoofEdge}" stroke-width="1.8"/>
    <path d="M0,-62 l0,-9 M-4.5,-67 l9,0" stroke="${P.cross}" stroke-width="2.4"/>
    <g transform="translate(20,-16)">
      <circle class="puff" style="animation-delay:0s" r="3.2" cx="0" cy="0"/>
      <circle class="puff" style="animation-delay:1.4s" r="2.6" cx="1" cy="0"/>
      <circle class="puff" style="animation-delay:2.8s" r="2.2" cx="-1" cy="0"/>
    </g>
    <rect x="-20" y="0" width="7" height="10" fill="${P.cross}"/>
    <rect x="13" y="0" width="7" height="10" fill="${P.cross}"/>
    <path d="M-4,28 l0,-12 a4,4 0 0 1 8,0 l0,12 Z" fill="${P.cross}"/></g>`;
}

const tree = (x, y, r) =>
  `<ellipse cx="${x + 4}" cy="${y + 5}" rx="${r}" ry="${r * 0.5}" fill="rgba(50,36,12,.32)"/>
   <circle cx="${x}" cy="${y}" r="${r}" fill="${P.tree}" stroke="${P.treeEdge}" stroke-width="1.4"/>
   <circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${(r * 0.45).toFixed(1)}" fill="#5c7f34" opacity="0.8"/>`;

// ---------- city shapes ----------
// fill = closed region, stroke = wall line(s), houses/shield in base coords
const CITY_SHAPES = {
  capN: {
    fill: 'M0,0 C46,74 154,74 200,0 Z',
    strokes: ['M0,0 C46,74 154,74 200,0'],
    houses: [[52, 16, -8], [100, 26, 0], [148, 16, 8]],
    shield: [100, 20],
    pop: [0, 8],
  },
  capS: {
    fill: 'M0,200 C46,126 154,126 200,200 Z',
    strokes: ['M0,200 C46,126 154,126 200,200'],
    houses: [[52, 184, 8], [100, 176, 0], [148, 184, -8]],
    shield: [100, 182],
    pop: [0, -8],
  },
  capE: {
    fill: 'M200,0 C126,46 126,154 200,200 Z',
    strokes: ['M200,0 C126,46 126,154 200,200'],
    houses: [[184, 52, 8], [176, 100, 0], [184, 148, -8]],
    shield: [180, 100],
    pop: [-8, 0],
  },
  cornerNW: {
    fill: 'M200,0 C110,60 60,110 0,200 L0,0 Z',
    strokes: ['M200,0 C110,60 60,110 0,200'],
    houses: [[38, 38, -22], [92, 24, -6], [24, 92, -40]],
    shield: [52, 52],
    pop: [6, 6],
  },
  cornerNE: {
    fill: 'M0,0 C90,60 140,110 200,200 L200,0 Z',
    strokes: ['M0,0 C90,60 140,110 200,200'],
    houses: [[162, 38, 22], [108, 24, 6], [176, 92, 40]],
    shield: [148, 52],
    pop: [-6, 6],
  },
  tubeEW: {
    fill: 'M0,0 C55,73 145,73 200,0 L200,200 C145,127 55,127 0,200 Z',
    strokes: ['M0,0 C55,73 145,73 200,0', 'M0,200 C55,127 145,127 200,200'],
    houses: [[58, 96, -4], [104, 88, 4], [148, 98, -4]],
    shield: [100, 116],
    pop: [0, 7],
  },
  threeNEW: {
    fill: 'M0,200 C60,128 140,128 200,200 L200,0 L0,0 Z',
    strokes: ['M0,200 C60,128 140,128 200,200'],
    houses: [[50, 44, -10], [100, 64, 0], [150, 44, 10], [32, 104, -18], [168, 104, 18]],
    shield: [100, 28],
    pop: [0, 8],
  },
  full: {
    fill: 'M0,0 H200 V200 H0 Z',
    strokes: [], // wall ring drawn as rect below
    ring: true,
    houses: [[56, 60, -8], [144, 60, 8], [100, 96, 0], [60, 140, 6], [140, 140, -6]],
    shield: [100, 172],
  },
};

function cityArt(shapeName, pennant) {
  const sh = CITY_SHAPES[shapeName];
  let s = '';
  // raised-plateau edge: dark copy of the city region offset outward
  if (sh.pop) s += `<path d="${sh.fill}" transform="translate(${sh.pop[0]},${sh.pop[1]})" fill="rgba(52,34,10,.38)"/>`;
  s += `<path d="${sh.fill}" fill="${P.city}"/>`;
  for (const h of sh.houses) s += house(...h);
  for (const d of sh.strokes) s += wall(d);
  if (sh.ring) {
    for (const [w, extra] of [[15, ` stroke-dasharray="7 9" opacity="0.95"`], [9, ''], [3, '']]) {
      const col = w === 15 ? P.wallDark : w === 9 ? P.wall : P.wallHi;
      s += `<rect x="14" y="14" width="172" height="172" rx="24" fill="none" stroke="${col}" stroke-width="${w}"${extra}/>`;
    }
  }
  if (pennant) s += shield(...sh.shield);
  return s;
}

// ---------- road & river path library (base orientation) ----------
const RD = {
  straightNS: 'M100,0 C95,40 106,70 99,100 C93,130 105,160 100,200',
  straightEW: 'M0,100 C40,95 70,106 99,99 C130,93 160,105 200,100',
  curveSW: 'M100,200 C97,162 88,132 62,114 C42,101 20,102 0,100',
  curveES: 'M200,100 C160,103 130,112 114,138 C102,158 101,178 100,200',
  curveEScorner: 'M200,100 C172,106 144,120 126,142 C112,160 103,178 100,200',
  stubE: 'M200,100 C172,98 140,102 108,100',
  stubS: 'M100,200 C102,172 98,140 100,108',
  stubW: 'M0,100 C28,102 60,98 92,100',
  stubN: 'M100,0 C98,28 102,60 100,92',
  stubSCloister: 'M100,200 C98,186 102,172 100,158',
  stubSGate: 'M100,200 C102,182 98,162 100,142',
  stubSRiver: 'M100,200 C98,176 102,150 100,124',
  stubSMon: 'M100,200 C102,190 99,182 100,174',
  curveNE: 'M100,0 C103,34 112,58 134,74 C158,90 180,96 200,100',
};
const RV = {
  ew: 'M0,100 C40,94 70,108 100,98 C130,90 165,106 200,100',
  sw: 'M100,200 C96,165 86,135 62,116 C42,102 20,104 0,100',
  spring: 'M100,200 C97,182 102,166 100,150',
  lake: 'M100,200 C98,188 101,178 100,168',
};

const dash = (x, y) => `<path d="M${x},${y} l${(x % 2) ? 1 : -1},6" stroke="${P.roadDash}" stroke-width="2" opacity="0.8"/>`;
const roadDashesNS = [[100, 20], [99, 60], [100, 105], [101, 145], [100, 178]].map(p => dash(...p)).join('');
const roadDashesEW = `<path d="M20,99 l6,1 M60,102 l6,-1 M100,98 l6,1 M140,101 l6,0 M176,100 l6,1" stroke="${P.roadDash}" stroke-width="2" opacity="0.8"/>`;

// ---------- per-type art specs ----------
// draw order: grass → pre (river unless bridge) → roads → city → monastery → decor
const ART = {
  A: { roads: [RD.stubSCloister], mon: [100, 112, 1], trees: [[34, 44, 10], [166, 50, 9]], spots: { 0: [100, 108], 1: [100, 182] } },
  B: { mon: [100, 108, 1], trees: [[32, 162, 11], [168, 42, 10], [162, 168, 9]], spots: { 0: [100, 104] } },
  C: { cities: [['full', true]], spots: { 0: [100, 100] } },
  D: { cities: [['capN', false]], roads: [RD.straightEW], dashes: 'ew', spots: { 0: [100, 22], 1: [100, 100] } },
  E: { cities: [['capN', false]], trees: [[40, 150, 10], [160, 156, 9]], spots: { 0: [100, 22] } },
  F: { cities: [['tubeEW', true]], spots: { 0: [100, 100] } },
  G: { cities: [['tubeNS', false]], spots: { 0: [100, 100] } },
  H: { cities: [['capN', false], ['capS', false]], spots: { 0: [100, 22], 1: [100, 178] } },
  I: { cities: [['capN', false], ['capE', false]], sepNE: true, spots: { 0: [70, 18], 1: [182, 130] } },
  J: { cities: [['capN', false]], roads: [RD.curveES], spots: { 0: [100, 22], 1: [116, 146] } },
  K: { cities: [['capN', false]], roads: ['M0,100 C40,103 70,112 86,138 C98,158 99,178 100,200'], spots: { 0: [100, 22], 1: [84, 146] } },
  L: { cities: [['capN', false]], roads: [RD.stubE, RD.stubS, RD.stubW], plaza: true, spots: { 0: [100, 22], 1: [162, 100], 2: [100, 162], 3: [38, 100] } },
  M: { cities: [['cornerNW', true]], spots: { 0: [52, 52] } },
  N: { cities: [['cornerNW', false]], spots: { 0: [52, 52] } },
  O: { cities: [['cornerNW', true]], roads: [RD.curveEScorner], spots: { 0: [52, 52], 1: [130, 152] } },
  P: { cities: [['cornerNW', false]], roads: [RD.curveEScorner], spots: { 0: [52, 52], 1: [130, 152] } },
  Q: { cities: [['threeNEW', true]], spots: { 0: [100, 68] } },
  R: { cities: [['threeNEW', false]], spots: { 0: [100, 68] } },
  S: { cities: [['threeNEW', true]], roads: [RD.stubSGate], gate: true, spots: { 0: [100, 68], 1: [100, 178] } },
  T: { cities: [['threeNEW', false]], roads: [RD.stubSGate], gate: true, spots: { 0: [100, 68], 1: [100, 178] } },
  U: { roads: [RD.straightNS], dashes: 'ns', trees: [[40, 44, 9], [162, 152, 10]], spots: { 0: [100, 100] } },
  V: { roads: [RD.curveSW], trees: [[156, 48, 10]], spots: { 0: [62, 116] } },
  W: { roads: [RD.stubE, RD.stubS, RD.stubW], plaza: true, spots: { 0: [162, 100], 1: [100, 162], 2: [38, 100] } },
  X: { roads: [RD.stubN, RD.stubE, RD.stubS, RD.stubW], plaza: true, spots: { 0: [100, 38], 1: [162, 100], 2: [100, 162], 3: [38, 100] } },
  R_SPRING: { riverArt: 'spring', spots: {} },
  R_LAKE: { riverArt: 'lake', spots: {} },
  R_CCSS: { cities: [['cornerNE', false]], riverArt: 'sw', spots: { 0: [148, 50] } },
  R_CSCS: { cities: [['capN', false], ['capS', false]], riverArt: 'ew', spots: { 0: [100, 22], 1: [100, 178] } },
  R_CSRS: { cities: [['capN', false]], riverArt: 'ew', roads: [RD.stubSRiver], pier: true, spots: { 0: [100, 22], 1: [100, 172] } },
  R_FFSS: { riverArt: 'sw', reeds: [[130, 62], [148, 148]], spots: {} },
  R_FSFS: { riverArt: 'ew', reeds: [[36, 62], [150, 146]], spots: {} },
  R_FSRS: { riverArt: 'ew', roads: [RD.stubSMon], mon: [100, 146, 0.72], spots: { 0: [100, 144], 1: [100, 188] } },
  R_RRSS: { riverArt: 'sw', roads: [RD.curveNE], spots: { 0: [138, 72] } },
  R_RSRS: { riverArt: 'ew', roads: [RD.straightNS], bridge: true, spots: { 0: [100, 44] } },
};

// tubeNS derived from tubeEW by symmetry
CITY_SHAPES.tubeNS = {
  fill: 'M0,0 C73,55 73,145 0,200 L200,200 C127,145 127,55 200,0 Z',
  strokes: ['M0,0 C73,55 73,145 0,200', 'M200,0 C127,55 127,145 200,200'],
  houses: [[96, 58, 4], [88, 104, -4], [98, 148, 4]],
  shield: [100, 116],
  pop: [7, 0],
};

export function meepleSpot(typeId, fi) {
  const s = ART[typeId].spots[fi];
  return s || [100, 100];
}

// tile art clipped to the tile square — feature pop-out shadows overflow the
// 200×200 box, so every rendered tile needs its own clip. uid must be unique
// in the document.
export function tileArtClipped(typeId, seed, uid) {
  return `<clipPath id="tc${uid}"><rect width="${TILE_PX}" height="${TILE_PX}"/></clipPath>` +
    `<g clip-path="url(#tc${uid})">${tileArt(typeId, seed)}</g>`;
}

export function tileArt(typeId, seed) {
  const a = ART[typeId];
  let s = grass(seed);

  const riverBits = a.riverArt ? (() => {
    if (a.riverArt === 'spring') {
      return riverStroke(RV.spring) +
        `<ellipse cx="100" cy="140" rx="27" ry="21" fill="${P.riverEdge}"/>
         <ellipse cx="100" cy="140" rx="23" ry="17" fill="${P.river}"/>` +
        riverHighlights([[92, 136], [106, 144]]) + reeds(66, 136);
    }
    if (a.riverArt === 'lake') {
      return riverStroke(RV.lake) +
        `<ellipse cx="100" cy="112" rx="54" ry="46" fill="${P.riverEdge}"/>
         <ellipse cx="100" cy="112" rx="50" ry="42" fill="${P.river}"/>` +
        riverHighlights([[80, 96], [112, 120], [92, 136]]) + reeds(160, 84);
    }
    const d = a.riverArt === 'ew' ? RV.ew : RV.sw;
    const hi = a.riverArt === 'ew' ? [[52, 99], [104, 96], [152, 101]] : [[92, 158], [70, 120], [26, 102]];
    return riverStroke(d) + riverHighlights(hi);
  })() : '';

  // bridge tiles draw the river first so the road crosses on top
  if (a.riverArt && a.bridge) s += riverBits;

  if (a.roads) for (const d of a.roads) s += roadStroke(d);
  if (a.plaza) s += plaza();
  if (a.dashes === 'ns') s += roadDashesNS;
  if (a.dashes === 'ew') s += roadDashesEW;

  if (a.bridge) {
    s += `<rect x="83" y="80" width="34" height="40" fill="${P.road}"/>
          <path d="M84,80 l0,40 M116,80 l0,40" stroke="${P.roadEdge}" stroke-width="5"/>
          <path d="M84,80 l0,40 M116,80 l0,40" stroke="${P.wallHi}" stroke-width="2"/>`;
  }
  if (a.riverArt && !a.bridge) s += riverBits;

  if (a.pier) {
    s += `<path d="M88,122 l24,0" stroke="${P.roadEdge}" stroke-width="5"/>
          <path d="M90,122 l0,6 M100,122 l0,7 M110,122 l0,6" stroke="${P.roadEdge}" stroke-width="3"/>`;
  }

  if (a.cities) {
    for (const [shape, pennant] of a.cities) s += cityArt(shape, pennant);
    // tile I: grass channel through the NE corner so the two adjacent caps
    // read as separate cities rather than one wrap-around wall
    if (a.sepNE) s += `<path d="M209,-9 L146,54" stroke="${P.grass}" stroke-width="10" fill="none"/>`;
  }
  if (a.gate) {
    s += `<path d="M90,140 a10,11 0 0 1 20,0 Z" fill="${P.wallDark}"/>`;
  }
  if (a.mon) s += monasteryArt(...a.mon);
  if (a.trees) for (const t of a.trees) s += tree(...t);
  if (a.reeds) for (const [x, y] of a.reeds) s += reeds(x, y);
  return s;
}

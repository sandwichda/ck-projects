import Phaser from 'phaser';
import type { Dir } from '../types';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';

// Art direction: warm 16-bit palette + chunky 1px dark outlines + shading, tuned
// for small-screen (phone) legibility. All art is generated procedurally here so
// the build stays offline/self-contained; a CC0 pack can replace any texture key
// later without touching game logic.
const PAL = {
  out: 0x20161e, // warm near-black outline
  grass: 0x5c8f4a, grassB: 0x497a3b, grassHi: 0x74a659,
  tuft: 0x3f6f38, tuftB: 0x2f5730,
  wall: 0x6e6786, wallTop: 0x8f88a6, wallSh: 0x453f5e, mortar: 0x2c2740,
  path: 0xb7965d, pathB: 0x9c7c48, pathHi: 0xc9a970,
  skin: 0xf0c193, hat: 0x2f8a4e, hatB: 0x236b3c, tunic: 0x3aa15b, tunicB: 0x2c7b45,
  boot: 0x5a3f26,
  enemy: 0xc0463a, enemyB: 0x8f2f2a, enemyEye: 0xffe08a,
  chestBody: 0x7a5228, chestLid: 0x9a6b34, chestTrim: 0xe6c15c, chestDark: 0x53370f,
  sign: 0x9a6b3a, signB: 0x6a4622,
  npc: 0x5aa9d0, npcB: 0x3a7fa0,
  pot: 0xcaa06a, potB: 0x9c7742,
  block: 0x8f85a0, blockB: 0x5f566f,
  swUp: 0x5f5878, swDn: 0x8ad0a0,
  door: 0x3a2f52, doorSh: 0x241c34, locked: 0xc79a3a, lockedB: 0x8a6a20,
  rock: 0x514a63, rockB: 0x33304a,
  anchor: 0xc7b06a,
  bomb: 0x2a2730, bombHi: 0x4a4658, fuse: 0xe8a13a, spark: 0xffe08a,
  heart: 0xe8434e, heartB: 0xb8323a, heartHi: 0xffa0a6, heartEmpty: 0x4a2b32,
};

type Part = { x: number; y: number; w: number; h: number; c: number };

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  preload(): void {
    this.drawLoadingBar();
    const maps: Record<string, string> = {
      'test-map': 'assets/maps/test.json',
      'map-village': 'assets/maps/village.json',
      'map-overworld': 'assets/maps/overworld.json',
      'map-grove': 'assets/maps/grove.json',
      'map-cave': 'assets/maps/cave.json',
    };
    // When maps are embedded (single-file offline build), read them from the
    // global instead of fetching — lets the game run straight off `file://`.
    const embedded = (window as unknown as { __EMBER_MAPS?: Record<string, object> }).__EMBER_MAPS;
    for (const [key, url] of Object.entries(maps)) {
      if (embedded && embedded[key]) {
        this.cache.tilemap.add(key, { format: Phaser.Tilemaps.Formats.TILED_JSON, data: embedded[key] });
      } else {
        this.load.tilemapTiledJSON(key, url);
      }
    }
  }

  create(): void {
    this.generateTileset();
    this.generatePlayerFrames();
    this.generateCombatArt();
    this.generateObjectArt();
    this.generateItemArt();
    this.generateMisc();
    this.scene.start('Title');
  }

  // ---- helpers -----------------------------------------------------------

  /** Draw an outlined sprite (outlines first, expanded; fills on top) into a texture. */
  private spriteTex(key: string, w: number, h: number, parts: Part[], o = 1): void {
    const g = this.add.graphics();
    if (o > 0) {
      g.fillStyle(PAL.out, 1);
      for (const p of parts) g.fillRect(p.x - o, p.y - o, p.w + 2 * o, p.h + 2 * o);
    }
    for (const p of parts) {
      g.fillStyle(p.c, 1);
      g.fillRect(p.x, p.y, p.w, p.h);
    }
    g.generateTexture(key, w, h);
    g.destroy();
  }

  private drawLoadingBar(): void {
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const barW = 160;
    const barH = 10;
    const box = this.add.graphics();
    const bar = this.add.graphics();
    box.fillStyle(0x2a2038, 1);
    box.fillRect(cx - barW / 2, cy - barH / 2, barW, barH);
    const label = this.add
      .text(cx, cy - 18, 'EMBERLIGHT', { fontFamily: 'monospace', fontSize: '16px', color: '#e8a13a' })
      .setOrigin(0.5);
    this.load.on('progress', (p: number) => {
      bar.clear();
      bar.fillStyle(0xe8a13a, 1);
      bar.fillRect(cx - barW / 2 + 1, cy - barH / 2 + 1, (barW - 2) * p, barH - 2);
    });
    this.load.on('complete', () => {
      box.destroy();
      bar.destroy();
      label.destroy();
    });
  }

  // ---- tiles: gid 1 grass, 2 wall, 3 tuft-grass, 4 path -----------------

  private generateTileset(): void {
    const g = this.add.graphics();
    const cell = (i: number) => i * 16;

    // gid1 — grass (the dominant ground)
    let x = cell(0);
    g.fillStyle(PAL.grass, 1); g.fillRect(x, 0, 16, 16);
    g.fillStyle(PAL.grassHi, 1); g.fillRect(x, 0, 16, 1);
    g.fillStyle(PAL.grassB, 1);
    for (const [bx, by] of [[3, 4], [10, 3], [6, 9], [12, 11], [2, 12]]) {
      g.fillRect(x + bx, by, 1, 2); g.fillRect(x + bx + 1, by + 1, 1, 1);
    }

    // gid2 — stone wall (3D top, dark base, mortar)
    x = cell(1);
    g.fillStyle(PAL.wall, 1); g.fillRect(x, 0, 16, 16);
    g.fillStyle(PAL.wallTop, 1); g.fillRect(x, 0, 16, 4);
    g.fillStyle(PAL.wallSh, 1); g.fillRect(x, 13, 16, 3);
    g.fillStyle(PAL.mortar, 1);
    g.fillRect(x, 8, 16, 1); g.fillRect(x + 8, 4, 1, 4); g.fillRect(x + 4, 9, 1, 4); g.fillRect(x + 12, 9, 1, 4);

    // gid3 — tuft / tall grass
    x = cell(2);
    g.fillStyle(PAL.tuft, 1); g.fillRect(x, 0, 16, 16);
    g.fillStyle(PAL.tuftB, 1);
    for (let i = 0; i < 16; i += 3) { g.fillRect(x + i, 6, 1, 6); g.fillRect(x + i + 1, 9, 1, 4); }

    // gid4 — dirt path
    x = cell(3);
    g.fillStyle(PAL.path, 1); g.fillRect(x, 0, 16, 16);
    g.fillStyle(PAL.pathHi, 1); g.fillRect(x, 0, 16, 1);
    g.fillStyle(PAL.pathB, 1);
    for (const [bx, by] of [[3, 5], [9, 3], [12, 9], [5, 11], [7, 8]]) g.fillRect(x + bx, by, 2, 1);

    g.generateTexture('tileset', 64, 16);
    g.destroy();
  }

  // ---- hero: 4 dirs x 2 walk frames -------------------------------------

  private generatePlayerFrames(): void {
    const dirs: Dir[] = ['down', 'up', 'left', 'right'];
    for (const d of dirs) for (let f = 0; f < 2; f++) {
      this.spriteTex(`player-${d}-${f}`, 16, 16, this.heroParts(d, f));
    }
  }

  private heroParts(dir: Dir, frame: number): Part[] {
    const P = PAL;
    const legLeft: Part = frame === 0 ? { x: 5, y: 12, w: 2, h: 3, c: P.tunicB } : { x: 5, y: 12, w: 2, h: 2, c: P.tunicB };
    const legRight: Part = frame === 0 ? { x: 9, y: 12, w: 2, h: 2, c: P.tunicB } : { x: 9, y: 12, w: 2, h: 3, c: P.tunicB };
    const bootL: Part = { x: legLeft.x, y: legLeft.y + legLeft.h - 1, w: 2, h: 1, c: P.boot };
    const bootR: Part = { x: legRight.x, y: legRight.y + legRight.h - 1, w: 2, h: 1, c: P.boot };

    const base: Part[] = [
      { x: 4, y: 1, w: 8, h: 3, c: P.hat },
      { x: 4, y: 3, w: 8, h: 1, c: P.hatB },
      { x: 3, y: 8, w: 1, h: 3, c: P.skin }, // arms
      { x: 12, y: 8, w: 1, h: 3, c: P.skin },
      { x: 4, y: 7, w: 8, h: 5, c: P.tunic },
      { x: 10, y: 7, w: 2, h: 5, c: P.tunicB }, // body shade
      { x: 4, y: 10, w: 8, h: 1, c: P.boot }, // belt
      legLeft, legRight, bootL, bootR,
    ];

    if (dir === 'up') {
      base.push({ x: 5, y: 4, w: 6, h: 3, c: P.hatB }); // back of head
    } else {
      base.push({ x: 5, y: 4, w: 6, h: 3, c: P.skin }); // face
      if (dir === 'down') base.push({ x: 6, y: 5, w: 1, h: 1, c: P.out }, { x: 9, y: 5, w: 1, h: 1, c: P.out });
      if (dir === 'left') base.push({ x: 6, y: 5, w: 1, h: 1, c: P.out });
      if (dir === 'right') base.push({ x: 9, y: 5, w: 1, h: 1, c: P.out });
    }
    return base;
  }

  // ---- combat art: enemy + hearts ---------------------------------------

  private generateCombatArt(): void {
    const P = PAL;
    // Crawler: a hostile plant-bulb (fits the grove). Bulb body + eyes + spots.
    this.spriteTex('enemy-crawler', 16, 16, [
      { x: 6, y: 3, w: 4, h: 2, c: P.enemyB },
      { x: 4, y: 5, w: 8, h: 8, c: P.enemy },
      { x: 4, y: 11, w: 8, h: 2, c: P.enemyB },
      { x: 5, y: 8, w: 1, h: 1, c: P.enemyB }, { x: 10, y: 9, w: 1, h: 1, c: P.enemyB },
      { x: 6, y: 7, w: 1, h: 2, c: P.enemyEye }, { x: 9, y: 7, w: 1, h: 2, c: P.enemyEye },
    ]);

    // Hearts (with outline + highlight for phone legibility).
    const P7 = [
      [0, 1, 1, 0, 0, 1, 1, 0, 0],
      [1, 1, 1, 1, 0, 1, 1, 1, 0],
      [1, 1, 1, 1, 1, 1, 1, 1, 0],
      [1, 1, 1, 1, 1, 1, 1, 1, 0],
      [0, 1, 1, 1, 1, 1, 1, 0, 0],
      [0, 0, 1, 1, 1, 1, 0, 0, 0],
      [0, 0, 0, 1, 1, 0, 0, 0, 0],
    ];
    const heart = (key: string, left: number, right: number): void => {
      const g = this.add.graphics();
      // outline
      g.fillStyle(P.out, 1);
      for (let r = 0; r < P7.length; r++) for (let k = 0; k < 9; k++) if (P7[r][k]) g.fillRect(k, r + 1, 1, 1);
      for (let r = 0; r < P7.length; r++) for (let k = 0; k < 9; k++) {
        if (!P7[r][k]) continue;
        g.fillStyle(k < 4 ? left : right, 1);
        g.fillRect(k, r, 1, 1);
      }
      // highlight glint (only on filled sides)
      if (left === P.heart) { g.fillStyle(P.heartHi, 1); g.fillRect(1, 1, 1, 1); }
      g.generateTexture(key, 9, 9);
      g.destroy();
    };
    heart('heart-full', P.heart, P.heart);
    heart('heart-half', P.heart, P.heartEmpty);
    heart('heart-empty', P.heartEmpty, P.heartEmpty);
    heart('pickup-heart', P.heart, P.heart);
  }

  // ---- world objects -----------------------------------------------------

  private generateObjectArt(): void {
    const P = PAL;

    // Chests
    this.spriteTex('chest-closed', 16, 16, [
      { x: 3, y: 6, w: 10, h: 8, c: P.chestBody },
      { x: 3, y: 3, w: 10, h: 4, c: P.chestLid },
      { x: 3, y: 7, w: 10, h: 1, c: P.chestDark },
      { x: 3, y: 6, w: 10, h: 1, c: P.chestTrim },
      { x: 7, y: 6, w: 2, h: 4, c: P.chestTrim },
    ]);
    this.spriteTex('chest-open', 16, 16, [
      { x: 3, y: 7, w: 10, h: 7, c: P.chestBody },
      { x: 3, y: 2, w: 10, h: 3, c: P.chestLid }, // raised lid
      { x: 4, y: 8, w: 8, h: 4, c: P.chestDark }, // dark interior
      { x: 7, y: 3, w: 2, h: 2, c: P.chestTrim },
    ]);

    this.spriteTex('sign', 14, 14, [
      { x: 6, y: 8, w: 2, h: 5, c: P.signB },
      { x: 2, y: 2, w: 10, h: 7, c: P.sign },
      { x: 3, y: 4, w: 8, h: 1, c: P.signB },
      { x: 3, y: 6, w: 6, h: 1, c: P.signB },
    ]);

    // NPC villager
    this.spriteTex('npc', 14, 15, [
      { x: 3, y: 1, w: 8, h: 3, c: P.npcB },
      { x: 4, y: 4, w: 6, h: 3, c: P.skin },
      { x: 5, y: 5, w: 1, h: 1, c: P.out }, { x: 8, y: 5, w: 1, h: 1, c: P.out },
      { x: 3, y: 7, w: 8, h: 7, c: P.npc },
      { x: 8, y: 7, w: 3, h: 7, c: P.npcB },
    ]);

    this.spriteTex('pot', 14, 14, [
      { x: 4, y: 2, w: 6, h: 2, c: P.potB },
      { x: 2, y: 4, w: 10, h: 8, c: P.pot },
      { x: 2, y: 10, w: 10, h: 2, c: P.potB },
      { x: 4, y: 5, w: 2, h: 3, c: P.chestTrim },
    ]);

    this.spriteTex('block', 16, 16, [
      { x: 1, y: 1, w: 14, h: 14, c: P.block },
      { x: 1, y: 11, w: 14, h: 4, c: P.blockB },
      { x: 3, y: 3, w: 3, h: 3, c: P.wallTop },
    ]);

    this.spriteTex('switch-up', 12, 12, [
      { x: 1, y: 1, w: 10, h: 10, c: P.swUp },
      { x: 3, y: 3, w: 6, h: 6, c: P.blockB },
    ]);
    this.spriteTex('switch-down', 12, 12, [
      { x: 1, y: 3, w: 10, h: 7, c: P.swDn },
      { x: 3, y: 5, w: 6, h: 4, c: P.hatB },
    ]);

    this.spriteTex('door', 16, 16, [
      { x: 1, y: 0, w: 14, h: 16, c: P.door },
      { x: 3, y: 2, w: 10, h: 12, c: P.doorSh },
      { x: 7, y: 7, w: 2, h: 2, c: P.chestTrim },
    ]);
    this.spriteTex('door-locked', 16, 16, [
      { x: 1, y: 0, w: 14, h: 16, c: P.locked },
      { x: 3, y: 2, w: 10, h: 12, c: P.lockedB },
      { x: 6, y: 6, w: 4, h: 5, c: P.chestDark }, // keyhole plate
      { x: 7, y: 7, w: 2, h: 3, c: P.chestTrim },
    ]);
    this.spriteTex('door-open', 16, 16, [{ x: 1, y: 0, w: 3, h: 16, c: P.doorSh }, { x: 12, y: 0, w: 3, h: 16, c: P.doorSh }]);

    // Pickups
    this.spriteTex('pickup-rupee', 10, 12, [
      { x: 3, y: 0, w: 4, h: 1, c: 0x2aa85a },
      { x: 2, y: 1, w: 6, h: 6, c: 0x35c76a },
      { x: 3, y: 7, w: 4, h: 3, c: 0x2aa85a },
      { x: 4, y: 2, w: 1, h: 3, c: 0x8fffc0 },
    ]);
    this.spriteTex('pickup-key', 10, 12, [
      { x: 2, y: 1, w: 4, h: 4, c: P.chestTrim },
      { x: 3, y: 5, w: 2, h: 5, c: P.chestTrim },
      { x: 5, y: 8, w: 3, h: 2, c: P.chestTrim },
      { x: 3, y: 2, w: 1, h: 1, c: P.chestDark },
    ]);

    // Tree (16x16 footprint; canopy overhangs upward).
    this.spriteTex('tree', 16, 16, [
      { x: 6, y: 11, w: 4, h: 4, c: P.signB }, // trunk
      { x: 3, y: 2, w: 10, h: 8, c: 0x2f6b3f },
      { x: 1, y: 5, w: 14, h: 4, c: 0x2f6b3f },
      { x: 4, y: 3, w: 6, h: 3, c: 0x3f8a4c }, // highlight
      { x: 4, y: 9, w: 8, h: 2, c: 0x1f4a2c }, // shade
    ]);

    // House (32x32 solid building with roof, door, windows).
    const h = this.add.graphics();
    h.fillStyle(P.out, 1); h.fillRect(2, 9, 28, 22);
    h.fillStyle(0xb98a5a, 1); h.fillRect(3, 10, 26, 20); // wall
    h.fillStyle(0x9a6b3a, 1); h.fillRect(3, 26, 26, 4); // base shade
    // roof
    h.fillStyle(P.out, 1); h.fillTriangle(0, 11, 16, 0, 32, 11);
    h.fillStyle(0x8a4a3a, 1); h.fillTriangle(2, 10, 16, 2, 30, 10);
    h.fillStyle(0xa85a48, 1); h.fillTriangle(4, 9, 16, 3, 16, 9);
    // door
    h.fillStyle(P.out, 1); h.fillRect(13, 18, 6, 12);
    h.fillStyle(0x5a3d1f, 1); h.fillRect(14, 19, 4, 11);
    h.fillStyle(P.chestTrim, 1); h.fillRect(17, 24, 1, 1);
    // windows
    h.fillStyle(P.out, 1); h.fillRect(6, 14, 5, 5); h.fillRect(21, 14, 5, 5);
    h.fillStyle(0x8fd0e0, 1); h.fillRect(7, 15, 3, 3); h.fillRect(22, 15, 3, 3);
    h.generateTexture('house', 32, 32);
    h.destroy();
  }

  // ---- item objects + inventory icons -----------------------------------

  private generateItemArt(): void {
    const P = PAL;

    this.spriteTex('bomb', 13, 15, [
      { x: 7, y: 1, w: 1, h: 3, c: P.fuse },
      { x: 8, y: 0, w: 2, h: 2, c: P.spark },
      { x: 2, y: 4, w: 9, h: 9, c: P.bomb },
      { x: 3, y: 5, w: 2, h: 2, c: P.bombHi },
    ]);

    this.spriteTex('rock', 16, 16, [
      { x: 2, y: 3, w: 12, h: 11, c: P.rock },
      { x: 2, y: 11, w: 12, h: 3, c: P.rockB },
      { x: 4, y: 5, w: 3, h: 2, c: P.wallSh },
      { x: 9, y: 8, w: 3, h: 2, c: P.rockB },
    ]);

    // Cracked wall: matches the stone wall but with a jagged fissure.
    const cw = this.add.graphics();
    cw.fillStyle(P.wall, 1); cw.fillRect(0, 0, 16, 16);
    cw.fillStyle(P.wallTop, 1); cw.fillRect(0, 0, 16, 3);
    cw.fillStyle(P.wallSh, 1); cw.fillRect(0, 13, 16, 3);
    cw.fillStyle(P.out, 1);
    for (const [x, y, w, h] of [[8, 0, 1, 4], [7, 4, 1, 3], [9, 6, 1, 3], [7, 9, 1, 4], [8, 13, 1, 3]]) cw.fillRect(x, y, w, h);
    cw.generateTexture('cracked-wall', 16, 16);
    cw.destroy();

    this.spriteTex('anchor', 9, 9, [
      { x: 3, y: 0, w: 2, h: 8, c: P.anchor },
      { x: 1, y: 5, w: 6, h: 1, c: P.anchor },
      { x: 1, y: 5, w: 1, h: 2, c: P.anchor },
      { x: 6, y: 5, w: 1, h: 2, c: P.anchor },
      { x: 2, y: 0, w: 4, h: 2, c: P.anchor },
    ]);

    // Save-point shrine: pedestal + flame.
    this.spriteTex('savepoint', 16, 16, [
      { x: 3, y: 12, w: 10, h: 3, c: P.block },
      { x: 5, y: 9, w: 6, h: 3, c: P.blockB },
      { x: 6, y: 3, w: 4, h: 7, c: P.fuse },
      { x: 7, y: 5, w: 2, h: 4, c: P.spark },
      { x: 7, y: 2, w: 2, h: 2, c: P.spark },
    ]);

    // Inventory icons (16x16, outlined).
    this.spriteTex('item-bombs', 16, 16, [
      { x: 9, y: 2, w: 1, h: 3, c: P.fuse }, { x: 10, y: 1, w: 2, h: 2, c: P.spark },
      { x: 4, y: 5, w: 9, h: 9, c: P.bomb }, { x: 5, y: 6, w: 2, h: 2, c: P.bombHi },
    ]);
    this.spriteTex('item-hookshot', 16, 16, [
      { x: 2, y: 7, w: 8, h: 2, c: 0xcfc6b0 },
      { x: 9, y: 5, w: 2, h: 6, c: 0x8a8478 },
      { x: 11, y: 4, w: 2, h: 3, c: 0x8a8478 }, { x: 11, y: 9, w: 2, h: 3, c: 0x8a8478 },
    ]);
    this.spriteTex('item-glove', 16, 16, [
      { x: 4, y: 7, w: 8, h: 7, c: 0xd8894a },
      { x: 5, y: 3, w: 2, h: 5, c: 0xd8894a }, { x: 8, y: 2, w: 2, h: 6, c: 0xd8894a }, { x: 11, y: 4, w: 2, h: 4, c: 0xd8894a },
      { x: 4, y: 11, w: 8, h: 1, c: 0xb56a30 },
    ]);
  }

  private generateMisc(): void {
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 4, 4);
    g.generateTexture('px-white', 4, 4);
    g.destroy();
  }
}

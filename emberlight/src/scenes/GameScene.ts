import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { Enemy } from '../entities/Enemy';
import { Combat } from '../systems/Combat';
import { Interaction } from '../systems/Interaction';
import { KeyboardControls } from '../input/KeyboardControls';
import {
  gameEvents,
  EV,
  setHp,
  stats,
  addRupees,
  addKey,
  useKey,
  addItem,
  hasItem,
  equipB,
  applyStats,
} from '../systems/events';
import { getFlag, allFlags, loadFlags } from '../systems/Flags';
import { saveGame, type SaveData, SAVE_VERSION } from '../systems/SaveManager';
import { isDev } from '../dev';
import { MAPS, START_MAP, START_SPAWN } from '../data/maps';
import { GAME_WIDTH, GAME_HEIGHT, TILE } from '../config';
import { input, ACTION } from '../input/InputState';
import { Items } from '../systems/Items';
import { Rock } from '../entities/objects/Rock';
import { CrackedWall } from '../entities/objects/CrackedWall';
import { Anchor } from '../entities/objects/Anchor';
import type { WorldContext, Interactable } from '../types';
import { Chest } from '../entities/objects/Chest';
import { Sign } from '../entities/objects/Sign';
import { Pot } from '../entities/objects/Pot';
import { PushBlock } from '../entities/objects/PushBlock';
import { Switch } from '../entities/objects/Switch';
import { Door } from '../entities/objects/Door';
import { LockedDoor } from '../entities/objects/LockedDoor';
import { ENEMIES } from '../data/enemies';

const ROOM_W = GAME_WIDTH;
const ROOM_H = GAME_HEIGHT;

type TiledProps = Record<string, string | number | boolean>;

// GameScene: the active world. Loads maps (with their Tiled object layers),
// builds interactables, wires switches→doors, handles map transitions, and runs
// combat + interaction. Runs in parallel with UIScene.
export class GameScene extends Phaser.Scene {
  private player!: Player;
  private keyboard!: KeyboardControls;
  private combat!: Combat;
  private interaction!: Interaction;

  private enemies!: Phaser.Physics.Arcade.Group;
  private pickups!: Phaser.Physics.Arcade.Group;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private blocks!: Phaser.Physics.Arcade.Group;

  private worldLayer!: Phaser.Tilemaps.TilemapLayer;
  private tilemap?: Phaser.Tilemaps.Tilemap;
  private interactables: Interactable[] = [];
  private switches: Switch[] = [];
  private bombables: CrackedWall[] = [];
  private anchors: Anchor[] = [];
  private doors = new Map<string, Door>();
  private worldColliders: Phaser.Physics.Arcade.Collider[] = [];

  private currentMap = START_MAP;
  private roomlock = false;
  private roomIndex = { x: -1, y: -1 };
  private transitioning = false;
  private ctx!: WorldContext;
  private pushTimer = 0;
  private pushId = '';
  private pushLatched = false;

  constructor() {
    super('Game');
  }

  create(data: { load?: SaveData }): void {
    this.enemies = this.physics.add.group({ runChildUpdate: true });
    this.pickups = this.physics.add.group();
    this.solids = this.physics.add.staticGroup();
    this.blocks = this.physics.add.group();

    this.player = new Player(this, 0, 0);
    this.combat = new Combat(this, this.player, this.enemies);
    this.ctx = this.makeContext();
    this.interaction = new Interaction(
      this,
      this.player,
      this.combat,
      this.ctx,
      () => this.interactables,
      this.enemies,
      () => this.worldLayer,
    );
    new Items(this, this.player, this.ctx, () => this.bombables, () => this.anchors, this.enemies);

    // Menu button (or Enter) opens the inventory and pauses the world.
    input.on(ACTION.MENU, this.openInventory, this);
    this.events.once('shutdown', () => input.off(ACTION.MENU, this.openInventory, this));

    // Persistent overlaps/colliders that reference groups (not the map layer).
    this.physics.add.overlap(this.player, this.pickups, (_p, item) =>
      this.collectPickup(item as Phaser.Physics.Arcade.Image),
    );
    this.physics.add.collider(this.player, this.solids);
    this.physics.add.collider(this.player, this.blocks);
    this.physics.add.collider(this.blocks, this.solids);

    this.keyboard = new KeyboardControls(this);

    if (isDev()) this.exposeDevHook();

    gameEvents.on(EV.ENEMY_KILLED, this.onEnemyKilled, this);
    this.events.once('player-dead', () => {
      this.time.delayedCall(400, () => {
        this.scene.stop('UI');
        this.scene.start('GameOver');
      });
    });
    this.events.once('shutdown', () => gameEvents.off(EV.ENEMY_KILLED, this.onEnemyKilled, this));

    // Autosave when the tab is hidden (app backgrounded) — captures exact state.
    const onHide = (): void => {
      if (document.visibilityState === 'hidden' && !this.player.isDead()) this.autosave();
    };
    document.addEventListener('visibilitychange', onHide);
    this.events.once('shutdown', () => document.removeEventListener('visibilitychange', onHide));

    if (data?.load) {
      // Continue: restore stats + flags, then load the saved map at the saved
      // exact position.
      applyStats(data.load);
      loadFlags(data.load.flags);
      this.player.hp = data.load.hp;
      this.player.maxHp = data.load.maxHp;
      this.loadMap(data.load.currentMap, '', { x: data.load.x, y: data.load.y });
    } else {
      // New game / dev sandbox.
      const startMap = location.hash.includes('test') ? 'test' : START_MAP;
      const startSpawn = startMap === 'test' ? 'start' : START_SPAWN;
      this.loadMap(startMap, startSpawn);
    }

    if (!this.scene.isActive('UI')) this.scene.launch('UI');
  }

  // ---- map loading -------------------------------------------------------

  private loadMap(mapId: string, spawnName: string, posOverride?: { x: number; y: number }): void {
    this.clearWorld();
    this.currentMap = mapId;

    const info = MAPS[mapId];
    const map = this.make.tilemap({ key: info.tiledKey });
    this.tilemap = map;
    const tiles = map.addTilesetImage('tiles', 'tileset');
    if (!tiles) throw new Error('tileset failed');
    const layer = map.createLayer('world', tiles, 0, 0);
    if (!layer) throw new Error('world layer missing');
    layer.setCollisionByProperty({ collides: true });
    this.worldLayer = layer;

    this.roomlock = this.readMapBool(map, 'roomlock');

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    this.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels);

    // World colliders (recreated per map since the layer is rebuilt).
    this.worldColliders.push(this.physics.add.collider(this.player, layer));
    this.worldColliders.push(this.physics.add.collider(this.enemies, layer));
    this.worldColliders.push(this.physics.add.collider(this.blocks, layer));

    this.buildObjects(map);

    if (posOverride) {
      this.player.setPosition(posOverride.x, posOverride.y);
    } else {
      const spawn = this.findSpawn(map, spawnName);
      this.player.setPosition(spawn.x, spawn.y);
    }

    this.setupCamera();
  }

  // ---- saving -------------------------------------------------------------

  private buildSave(): SaveData {
    return {
      version: SAVE_VERSION,
      currentMap: this.currentMap,
      x: Math.round(this.player.x),
      y: Math.round(this.player.y),
      hp: stats.hp,
      maxHp: stats.maxHp,
      rupees: stats.rupees,
      keys: { ...stats.keys },
      ammo: { ...stats.ammo },
      items: [...stats.items],
      equippedB: stats.equippedB,
      flags: allFlags(),
    };
  }

  autosave(): void {
    void saveGame(this.buildSave());
  }

  private clearWorld(): void {
    for (const c of this.worldColliders) c.destroy();
    this.worldColliders = [];
    this.enemies.clear(true, true);
    this.pickups.clear(true, true);
    this.solids.clear(true, true);
    this.blocks.clear(true, true);
    for (const a of this.anchors) a.destroy();
    this.interactables = [];
    this.switches = [];
    this.bombables = [];
    this.anchors = [];
    this.doors.clear();
    this.interaction?.dropCarried();
    this.worldLayer?.destroy();
    this.tilemap?.destroy();
  }

  private buildObjects(map: Phaser.Tilemaps.Tilemap): void {
    const layer = map.getObjectLayer('objects');
    if (!layer) return;
    for (const o of layer.objects) {
      const p = this.props(o);
      const cx = (o.x ?? 0) + (o.width ?? 16) / 2;
      const cy = (o.y ?? 0) + (o.height ?? 16) / 2;
      this.spawnObject(o.type ?? '', cx, cy, p, o);
    }
    // Wire switches to their doors.
    for (const sw of this.switches) {
      const door = this.doors.get(sw.targetDoor);
      if (door) sw.setListener((pressed) => door.setOpen(pressed));
    }
  }

  private spawnObject(kind: string, x: number, y: number, p: TiledProps, o: Phaser.Types.Tilemaps.TiledObject): void {
    switch (kind) {
      case 'chest': {
        const c = new Chest(this, x, y, String(p.flag), {
          rupees: p.rupees as number | undefined,
          key: p.key as string | undefined,
          item: p.item as string | undefined,
          label: p.label as string | undefined,
        });
        this.solids.add(c);
        this.interactables.push(c);
        break;
      }
      case 'sign':
      case 'npc': {
        const tex = (p.texture as string) ?? (kind === 'npc' ? 'npc' : 'sign');
        const s = new Sign(this, x, y, String(p.dialogue), tex);
        this.solids.add(s);
        this.interactables.push(s);
        break;
      }
      case 'pot': {
        const pot = new Pot(this, x, y);
        this.solids.add(pot);
        this.interactables.push(pot);
        break;
      }
      case 'block': {
        const b = new PushBlock(this, x, y);
        this.blocks.add(b);
        break;
      }
      case 'switch': {
        const sw = new Switch(this, x, y, String(p.door));
        this.switches.push(sw);
        break;
      }
      case 'door': {
        const d = new Door(this, x, y, String(p.id), p.flag as string | undefined);
        this.solids.add(d);
        this.doors.set(d.doorId, d);
        break;
      }
      case 'lockeddoor': {
        const d = new LockedDoor(this, x, y, String(p.dungeon), String(p.flag));
        this.solids.add(d);
        this.interactables.push(d);
        break;
      }
      case 'rock': {
        const rock = new Rock(this, x, y);
        this.solids.add(rock);
        this.interactables.push(rock);
        break;
      }
      case 'crackedwall': {
        const w = new CrackedWall(this, x, y, String(p.flag));
        if (w.active) this.solids.add(w);
        this.bombables.push(w);
        break;
      }
      case 'anchor': {
        this.anchors.push(new Anchor(this, x, y));
        break;
      }
      case 'tree':
      case 'house': {
        // Solid decoration.
        const img = this.solids.create(x, y, kind) as Phaser.Physics.Arcade.Image;
        img.setDepth(kind === 'house' ? 6 : 7);
        (img.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
        break;
      }
      case 'savepoint': {
        // A shrine that full-heals and saves on touch.
        const shrine = this.add.image(x, y, 'savepoint').setDepth(4);
        const zone = this.add.zone(x, y, 16, 16);
        this.physics.add.existing(zone, true);
        this.worldColliders.push(
          this.physics.add.overlap(this.player, zone, () => {
            // Throttle so standing on the shrine doesn't re-save every frame.
            if (this.time.now < (shrine.getData('cd') ?? 0)) return;
            shrine.setData('cd', this.time.now + 4000);
            setHp(this.player.maxHp, this.player.maxHp);
            this.player.hp = stats.hp;
            this.autosave();
            this.toast('Saved. Fully healed.');
            shrine.setTint(0xffe0a0);
            this.time.delayedCall(1500, () => shrine.clearTint());
          }),
        );
        break;
      }
      case 'transition': {
        this.makeTransition(x, y, o.width ?? 16, o.height ?? 16, String(p.toMap), String(p.toSpawn), p.requiresItem as string | undefined);
        break;
      }
    }
  }

  private makeTransition(x: number, y: number, w: number, h: number, toMap: string, toSpawn: string, requiresItem?: string): void {
    const zone = this.add.zone(x, y, w, h);
    this.physics.add.existing(zone, true);
    const overlap = this.physics.add.overlap(this.player, zone, () => {
      if (this.transitioning) return;
      if (requiresItem && !hasItem(requiresItem)) {
        this.toast(`You need the ${requiresItem}.`);
        return;
      }
      this.changeMap(toMap, toSpawn);
    });
    this.worldColliders.push(overlap);
  }

  // ---- world context (services for interactable objects) -----------------

  private makeContext(): WorldContext {
    return {
      scene: this,
      giveRupees: (n) => addRupees(n),
      giveKey: (d, n) => addKey(d, n),
      useKey: (d) => useKey(d),
      giveItem: (id) => addItem(id),
      hasItem: (id) => hasItem(id),
      openDialogue: (nodeId) => this.openDialogue(nodeId),
      toast: (t) => this.toast(t),
      changeMap: (m, s) => this.changeMap(m, s),
    };
  }

  private openDialogue(nodeId: string): void {
    this.scene.launch('Dialogue', { nodeId });
    this.scene.pause();
  }

  private openInventory(): void {
    if (this.scene.isActive('Dialogue') || this.scene.isActive('Inventory')) return;
    this.scene.launch('Inventory');
    this.scene.pause();
  }

  changeMap(toMap: string, toSpawn: string): void {
    if (this.transitioning) return;
    this.transitioning = true;
    const cam = this.cameras.main;
    cam.fadeOut(180, 0, 0, 0);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.loadMap(toMap, toSpawn);
      this.autosave(); // autosave on every map transition
      cam.fadeIn(180, 0, 0, 0);
      this.time.delayedCall(220, () => (this.transitioning = false));
    });
  }

  private toast(text: string): void {
    const t = this.add
      .text(GAME_WIDTH / 2, 26, text, {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#e8d9b5',
        backgroundColor: '#120a1eaa',
        padding: { x: 4, y: 2 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(1800);
    this.tweens.add({ targets: t, alpha: 0, delay: 1100, duration: 500, onComplete: () => t.destroy() });
  }

  // ---- camera ------------------------------------------------------------

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setRoundPixels(true);
    if (this.roomlock) {
      cam.stopFollow();
      this.roomIndex = { x: -1, y: -1 };
      this.updateRoomCamera(true);
    } else {
      cam.startFollow(this.player, true, 0.15, 0.15);
    }
  }

  private updateRoomCamera(snap = false): void {
    const rx = Math.floor(this.player.x / ROOM_W);
    const ry = Math.floor(this.player.y / ROOM_H);
    if (rx === this.roomIndex.x && ry === this.roomIndex.y) return;
    this.roomIndex = { x: rx, y: ry };
    const cam = this.cameras.main;
    const bx = Phaser.Math.Clamp(rx * ROOM_W, 0, Math.max(0, this.tilemap!.widthInPixels - ROOM_W));
    const by = Phaser.Math.Clamp(ry * ROOM_H, 0, Math.max(0, this.tilemap!.heightInPixels - ROOM_H));
    if (snap) cam.setScroll(bx, by);
    else this.tweens.add({ targets: cam, scrollX: bx, scrollY: by, duration: 220, ease: 'Sine.easeInOut' });
  }

  // ---- pickups / enemies -------------------------------------------------

  private onEnemyKilled(info: { x: number; y: number; def: { drops?: { item: string; chance: number }[] } }): void {
    const drop = info.def.drops?.[0];
    if (drop && drop.item === 'heart' && Math.random() < drop.chance) {
      const heart = this.pickups.create(info.x, info.y, 'pickup-heart') as Phaser.Physics.Arcade.Image;
      heart.setDepth(8);
      (heart.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    }
  }

  private collectPickup(item: Phaser.Physics.Arcade.Image): void {
    switch (item.texture.key) {
      case 'pickup-heart':
        setHp(Math.min(this.player.maxHp, this.player.hp + 2), this.player.maxHp);
        this.player.hp = stats.hp;
        break;
      case 'pickup-rupee':
        addRupees(1);
        break;
    }
    item.destroy();
  }

  // ---- tiled helpers -----------------------------------------------------

  private props(o: Phaser.Types.Tilemaps.TiledObject): TiledProps {
    const out: TiledProps = {};
    const arr = o.properties as { name: string; value: string | number | boolean }[] | undefined;
    if (arr) for (const p of arr) out[p.name] = p.value;
    return out;
  }

  private readMapBool(map: Phaser.Tilemaps.Tilemap, name: string): boolean {
    // Phaser may expose map properties as an array of {name,value} or as a plain
    // object, depending on the source — handle both.
    const props = map.properties as unknown;
    if (Array.isArray(props)) {
      return props.some((p: { name: string; value: unknown }) => p.name === name && p.value === true);
    }
    if (props && typeof props === 'object') {
      return (props as Record<string, unknown>)[name] === true;
    }
    return false;
  }

  private findSpawn(map: Phaser.Tilemaps.Tilemap, name: string): { x: number; y: number } {
    const layer = map.getObjectLayer('spawns');
    const obj = layer?.objects.find((o) => o.name === name);
    if (obj && obj.x !== undefined && obj.y !== undefined) {
      return { x: obj.x + (obj.width ?? 16) / 2, y: obj.y + (obj.height ?? 16) / 2 };
    }
    return { x: map.widthInPixels / 2, y: map.heightInPixels / 2 };
  }

  // ---- loop --------------------------------------------------------------

  update(_time: number, delta: number): void {
    this.keyboard.update();
    this.combat.update();
    this.interaction.update();
    this.updatePush(delta);

    // Switch press detection: pressed while a block rests on it.
    for (const sw of this.switches) {
      let pressed = false;
      this.physics.overlap(sw, this.blocks, () => (pressed = true));
      sw.setPressed(pressed);
    }

    if (this.roomlock) this.updateRoomCamera();
  }

  // Grid push: a sustained push in a cardinal direction steps an adjacent block
  // one tile into free space.
  private updatePush(delta: number): void {
    if (this.blocks.countActive(true) === 0) return;
    const mx = input.moveX;
    const my = input.moveY;
    let dx = 0;
    let dy = 0;
    if (Math.abs(mx) > Math.abs(my)) dx = Math.sign(mx);
    else if (my !== 0) dy = Math.sign(my);
    if (dx === 0 && dy === 0) {
      this.pushTimer = 0;
      this.pushId = '';
      this.pushLatched = false; // released — allow the next push
      return;
    }
    if (this.pushLatched) return; // one tile per press

    const tx = this.player.x + dx * TILE;
    const ty = this.player.y + dy * TILE;
    const block = this.blocks.getChildren().find((b) => {
      const bb = b as PushBlock;
      return !bb.moving && Math.abs(bb.x - tx) < 11 && Math.abs(bb.y - ty) < 11;
    }) as PushBlock | undefined;

    if (!block) {
      this.pushTimer = 0;
      this.pushId = '';
      return;
    }

    const id = `${block.x},${block.y},${dx},${dy}`;
    if (id !== this.pushId) {
      this.pushId = id;
      this.pushTimer = 0;
    }
    this.pushTimer += delta;
    if (this.pushTimer >= 160) {
      this.pushTimer = 0;
      this.pushId = '';
      this.pushLatched = true;
      this.moveBlock(block, dx, dy);
    }
  }

  private moveBlock(block: PushBlock, dx: number, dy: number): void {
    if (block.moving) return;
    const nx = block.x + dx * TILE;
    const ny = block.y + dy * TILE;
    // Destination must be inside the map, non-solid, and free of other blocks.
    const tile = this.worldLayer.getTileAtWorldXY(nx, ny);
    if (!tile || tile.collides) return;
    for (const other of this.blocks.getChildren()) {
      if (other !== block && Math.abs((other as PushBlock).x - nx) < 8 && Math.abs((other as PushBlock).y - ny) < 8) return;
    }
    block.moving = true;
    this.tweens.add({
      targets: block,
      x: nx,
      y: ny,
      duration: 110,
      onUpdate: () => (block.body as Phaser.Physics.Arcade.Body).reset(block.x, block.y),
      onComplete: () => {
        (block.body as Phaser.Physics.Arcade.Body).reset(nx, ny);
        block.moving = false;
      },
    });
  }

  private spawnEnemy(x: number, y: number): void {
    const enemy = new Enemy(this, x, y, ENEMIES.crawler, this.player);
    this.enemies.add(enemy);
  }

  private exposeDevHook(): void {
    (window as unknown as { __ember: unknown }).__ember = {
      scene: this,
      getPlayer: () => this.player,
      getStats: () => ({ ...stats }),
      enemyCount: () => this.enemies.countActive(true),
      enemies: () =>
        this.enemies.getChildren().map((e) => {
          const en = e as Enemy;
          return { x: Math.round(en.x), y: Math.round(en.y), hp: en.hp };
        }),
      currentMap: () => this.currentMap,
      camScroll: () => ({ x: Math.round(this.cameras.main.scrollX), y: Math.round(this.cameras.main.scrollY) }),
      doorOpen: (id: string) => this.doors.get(id)?.isOpen() ?? false,
      spawnEnemy: (x: number, y: number) => this.spawnEnemy(x, y),
      interactableCount: () => this.interactables.length,
      setPos: (x: number, y: number) => this.player.setPosition(x, y),
      flag: (id: string) => getFlag(id),
      dialogueActive: () => this.scene.isActive('Dialogue'),
      inventoryActive: () => this.scene.isActive('Inventory'),
      give: (id: string) => addItem(id),
      equip: (id: string) => equipB(id),
      carrying: () => this.interaction.isCarrying(),
      wallCount: () => this.bombables.filter((w) => w.active).length,
      anchorCount: () => this.anchors.length,
      goto: (m: string, s: string) => this.changeMap(m, s),
      save: () => saveGame(this.buildSave()),
      currentPos: () => ({ x: Math.round(this.player.x), y: Math.round(this.player.y) }),
    };
  }
}

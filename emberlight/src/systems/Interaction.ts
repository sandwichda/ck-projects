import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { Enemy } from '../entities/Enemy';
import { Pot } from '../entities/objects/Pot';
import { Combat } from './Combat';
import { input, ACTION } from '../input/InputState';
import type { Interactable, WorldContext } from '../types';

const REACH = 20;
const THROW_SPEED = 165;

// Context action: an A-press near an interactable (in the facing direction) does
// the contextual thing — read a sign, open a chest, lift a pot. Carrying a pot,
// A throws it. Otherwise A swings the sword.
export class Interaction {
  private scene: Phaser.Scene;
  private player: Player;
  private combat: Combat;
  private ctx: WorldContext;
  private getInteractables: () => Interactable[];
  private enemies: Phaser.Physics.Arcade.Group;
  private getSolids: () => Phaser.Tilemaps.TilemapLayer;
  private carried: Pot | null = null;

  constructor(
    scene: Phaser.Scene,
    player: Player,
    combat: Combat,
    ctx: WorldContext,
    getInteractables: () => Interactable[],
    enemies: Phaser.Physics.Arcade.Group,
    getSolids: () => Phaser.Tilemaps.TilemapLayer,
  ) {
    this.scene = scene;
    this.player = player;
    this.combat = combat;
    this.ctx = ctx;
    this.getInteractables = getInteractables;
    this.enemies = enemies;
    this.getSolids = getSolids;

    input.on(ACTION.ATTACK, this.onAction, this);
    scene.events.once('shutdown', () => input.off(ACTION.ATTACK, this.onAction, this));
  }

  dropCarried(): void {
    this.carried = null;
  }

  isCarrying(): boolean {
    return this.carried !== null;
  }

  private onAction(): void {
    if (this.player.isDead()) return;
    // Ignore world actions while a modal scene (dialogue / inventory) is open.
    if (this.scene.scene.isActive('Dialogue') || this.scene.scene.isActive('Inventory')) return;
    if (this.carried) {
      this.throwPot();
      return;
    }
    const obj = this.probe();
    if (obj) {
      if (obj.onInteract(this.ctx)) return;
      if (obj instanceof Pot) {
        if (obj.canLift(this.ctx)) this.lift(obj);
        else this.ctx.toast('Too heavy to lift.');
        return;
      }
    }
    this.combat.swing();
  }

  private probe(): Interactable | null {
    const f = this.player.facingVector();
    let best: Interactable | null = null;
    let bestDist = REACH;
    for (const it of this.getInteractables()) {
      const dx = it.x - this.player.x;
      const dy = it.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > bestDist) continue;
      // Must be roughly in the facing direction.
      if ((dx * f.x + dy * f.y) / (dist || 1) < 0.3) continue;
      best = it;
      bestDist = dist;
    }
    return best;
  }

  private lift(pot: Pot): void {
    this.carried = pot;
    pot.held = true;
    (pot.body as Phaser.Physics.Arcade.Body).enable = false;
    pot.setDepth(20);
  }

  private throwPot(): void {
    const pot = this.carried;
    if (!pot) return;
    this.carried = null;
    pot.held = false;
    const v = this.player.facingVector();
    pot.setPosition(this.player.x + v.x * 10, this.player.y + v.y * 10);
    const body = pot.body as Phaser.Physics.Arcade.Body;
    body.enable = true;
    body.setImmovable(false);
    pot.setDepth(7);
    pot.setVelocity(v.x * THROW_SPEED, v.y * THROW_SPEED);

    const col = this.scene.physics.add.collider(pot, this.getSolids(), () => pot.break());
    const ov = this.scene.physics.add.overlap(pot, this.enemies, (_p, e) => {
      (e as Enemy).takeDamage(1, v.clone().scale(150));
      pot.break();
    });
    pot.once('destroy', () => {
      col.destroy();
      ov.destroy();
    });
    this.scene.time.delayedCall(1200, () => {
      if (pot.active) pot.break();
    });
  }

  update(): void {
    if (this.carried) this.carried.setPosition(this.player.x, this.player.y - 11);
  }
}

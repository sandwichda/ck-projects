import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { Enemy } from '../entities/Enemy';

const SWING_MS = 160;
const SWING_COOLDOWN = 260;
const SWORD_KNOCKBACK = 150;
const CONTACT_KNOCKBACK = 130;

// Combat: turns an ATTACK press into a short-lived sword hitbox in the player's
// facing direction, applies damage + knockback + i-frames to overlapped enemies,
// and handles enemy-contact damage to the player. Body-toggling one persistent
// hitbox avoids re-registering overlaps each swing.
export class Combat {
  private scene: Phaser.Scene;
  private player: Player;
  private sword: Phaser.GameObjects.Rectangle;
  private swordBody: Phaser.Physics.Arcade.Body;
  private swinging = false;
  private lastSwing = -9999;

  constructor(scene: Phaser.Scene, player: Player, enemies: Phaser.Physics.Arcade.Group) {
    this.scene = scene;
    this.player = player;

    this.sword = scene.add.rectangle(0, 0, 14, 10, 0xffffff, 0.5).setDepth(11).setVisible(false);
    scene.physics.add.existing(this.sword);
    this.swordBody = this.sword.body as Phaser.Physics.Arcade.Body;
    this.swordBody.setAllowGravity(false);
    this.swordBody.enable = false;

    scene.physics.add.overlap(this.sword, enemies, (_s, e) => this.onSwordHit(e as Enemy));
    scene.physics.add.overlap(player, enemies, (_p, e) => this.onContact(e as Enemy));
  }

  // Called by the Interaction system when an A-press isn't consumed by a nearby
  // interactable.
  swing(): void {
    if (this.player.isDead()) return;
    const now = this.scene.time.now;
    if (this.swinging || now - this.lastSwing < SWING_COOLDOWN) return;
    this.swinging = true;
    this.lastSwing = now;

    this.positionSword();
    this.sword.setVisible(true);
    this.swordBody.enable = true;
    // Keep the hitbox glued to the player for the swing duration.
    this.scene.time.delayedCall(SWING_MS, () => {
      this.swinging = false;
      this.sword.setVisible(false);
      this.swordBody.enable = false;
    });
  }

  private positionSword(): void {
    const v = this.player.facingVector();
    const reach = 12;
    this.sword.setPosition(this.player.x + v.x * reach, this.player.y + v.y * reach);
    // Orient the hitbox along the swing axis.
    if (v.x !== 0) this.sword.setSize(14, 12);
    else this.sword.setSize(12, 14);
    this.swordBody.setSize(this.sword.width, this.sword.height);
    this.swordBody.reset(this.sword.x, this.sword.y);
  }

  private onSwordHit(enemy: Enemy): void {
    if (enemy.invulnerable) return;
    const v = new Phaser.Math.Vector2(enemy.x - this.player.x, enemy.y - this.player.y).normalize();
    enemy.takeDamage(1, v.scale(SWORD_KNOCKBACK));
  }

  private onContact(enemy: Enemy): void {
    if (this.player.invulnerable || this.player.isDead()) return;
    const v = new Phaser.Math.Vector2(this.player.x - enemy.x, this.player.y - enemy.y).normalize();
    this.player.takeDamage(enemy.def.damage, v.scale(CONTACT_KNOCKBACK));
  }

  /** Keep the sword tracking the player during an active swing. */
  update(): void {
    if (this.swinging) this.positionSword();
  }
}

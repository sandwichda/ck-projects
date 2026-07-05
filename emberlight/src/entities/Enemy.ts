import Phaser from 'phaser';
import type { Damageable, EnemyDef } from '../types';
import { gameEvents, EV } from '../systems/events';

const IFRAME_MS = 220;
const KNOCKBACK_DECAY = 0.8;

// Enemy: Damageable actor with a small AI. M2 ships the `chase` behaviour;
// `wander`/`shooter`/`boss` are stubbed for later milestones.
export class Enemy extends Phaser.Physics.Arcade.Sprite implements Damageable {
  hp: number;
  maxHp: number;
  invulnerable = false;
  readonly def: EnemyDef;
  private target: Phaser.GameObjects.Components.Transform;
  private knockback = new Phaser.Math.Vector2();

  constructor(scene: Phaser.Scene, x: number, y: number, def: EnemyDef, target: Phaser.GameObjects.Components.Transform) {
    super(scene, x, y, def.sprite);
    this.def = def;
    this.hp = def.hp;
    this.maxHp = def.hp;
    this.target = target;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setSize(11, 11);
    this.setCollideWorldBounds(true);
    this.setDepth(9);
  }

  takeDamage(amount: number, knockback: Phaser.Math.Vector2): void {
    if (this.invulnerable) return;
    this.hp -= amount;
    this.knockback.copy(knockback);

    if (this.hp <= 0) {
      this.die();
      return;
    }

    this.invulnerable = true;
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(IFRAME_MS, () => {
      this.clearTint();
      this.invulnerable = false;
    });
  }

  private die(): void {
    const x = this.x;
    const y = this.y;
    const scene = this.scene;
    // Death poof.
    const poof = scene.add.circle(x, y, 6, 0xffffff, 0.9).setDepth(20);
    scene.tweens.add({
      targets: poof,
      scale: 2,
      alpha: 0,
      duration: 220,
      onComplete: () => poof.destroy(),
    });
    gameEvents.emit(EV.ENEMY_KILLED, { x, y, def: this.def });
    this.destroy();
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);

    if (this.knockback.lengthSq() > 4) {
      this.setVelocity(this.knockback.x, this.knockback.y);
      this.knockback.scale(KNOCKBACK_DECAY);
      return;
    }
    this.knockback.set(0, 0);

    if (this.def.ai === 'chase') {
      const dx = this.target.x - this.x;
      const dy = this.target.y - this.y;
      const len = Math.hypot(dx, dy) || 1;
      this.setVelocity((dx / len) * this.def.speed, (dy / len) * this.def.speed);
    }
  }
}

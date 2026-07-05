import Phaser from 'phaser';
import type { Dir, Damageable } from '../types';
import { input } from '../input/InputState';
import { setHp, stats } from '../systems/events';

const SPEED = 72; // px/s
const KNOCKBACK_DECAY = 0.82; // per-frame velocity multiplier while knocked back
const IFRAME_MS = 1000;

// The player: 8-dir movement, 4-dir facing, plus combat state (hp in half-hearts,
// invulnerability window, knockback). Implements Damageable so Combat can treat
// player and enemies uniformly.
export class Player extends Phaser.Physics.Arcade.Sprite implements Damageable {
  facing: Dir = 'down';
  hp = 6;
  maxHp = 6;
  invulnerable = false;
  frozen = false; // movement suspended (e.g. during a hookshot pull)
  private knockback = new Phaser.Math.Vector2();
  private dead = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'player-down-0');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setSize(10, 9);
    this.setOffset(3, 6);
    this.setCollideWorldBounds(true);
    this.setDepth(10);
    Player.ensureAnims(scene);

    this.hp = stats.hp;
    this.maxHp = stats.maxHp;
    setHp(this.hp, this.maxHp);
  }

  static ensureAnims(scene: Phaser.Scene): void {
    const dirs: Dir[] = ['down', 'up', 'left', 'right'];
    for (const d of dirs) {
      const key = `walk-${d}`;
      if (scene.anims.exists(key)) continue;
      scene.anims.create({
        key,
        frames: [{ key: `player-${d}-0` }, { key: `player-${d}-1` }],
        frameRate: 8,
        repeat: -1,
      });
    }
  }

  /** Unit vector pointing in the current facing direction. */
  facingVector(): Phaser.Math.Vector2 {
    switch (this.facing) {
      case 'up':
        return new Phaser.Math.Vector2(0, -1);
      case 'down':
        return new Phaser.Math.Vector2(0, 1);
      case 'left':
        return new Phaser.Math.Vector2(-1, 0);
      default:
        return new Phaser.Math.Vector2(1, 0);
    }
  }

  takeDamage(amount: number, knockback: Phaser.Math.Vector2): void {
    if (this.invulnerable || this.dead) return;
    this.hp = Math.max(0, this.hp - amount);
    setHp(this.hp, this.maxHp);
    this.knockback.copy(knockback);

    if (this.hp <= 0) {
      this.die();
      return;
    }

    // Invulnerability + flash.
    this.invulnerable = true;
    this.scene.tweens.add({
      targets: this,
      alpha: 0.25,
      duration: 80,
      yoyo: true,
      repeat: Math.floor(IFRAME_MS / 160),
      onComplete: () => {
        this.setAlpha(1);
        this.invulnerable = false;
      },
    });
  }

  private die(): void {
    this.dead = true;
    this.setVelocity(0, 0);
    this.scene.events.emit('player-dead');
  }

  isDead(): boolean {
    return this.dead;
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.dead) {
      this.setVelocity(0, 0);
      return;
    }
    if (this.frozen) {
      this.setVelocity(0, 0);
      return;
    }

    // Knockback overrides input control briefly, then decays.
    if (this.knockback.lengthSq() > 4) {
      this.setVelocity(this.knockback.x, this.knockback.y);
      this.knockback.scale(KNOCKBACK_DECAY);
      return;
    }
    this.knockback.set(0, 0);

    let vx = input.moveX;
    let vy = input.moveY;
    const len = Math.hypot(vx, vy);
    if (len > 0) {
      vx /= len;
      vy /= len;
      this.setVelocity(vx * SPEED, vy * SPEED);
      if (Math.abs(vx) > Math.abs(vy)) this.facing = vx < 0 ? 'left' : 'right';
      else this.facing = vy < 0 ? 'up' : 'down';
      this.anims.play(`walk-${this.facing}`, true);
    } else {
      this.setVelocity(0, 0);
      this.anims.stop();
      this.setTexture(`player-${this.facing}-0`);
    }
  }
}

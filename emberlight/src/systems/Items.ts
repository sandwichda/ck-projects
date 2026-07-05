import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { Enemy } from '../entities/Enemy';
import { Bomb } from '../entities/objects/Bomb';
import { CrackedWall } from '../entities/objects/CrackedWall';
import { Anchor } from '../entities/objects/Anchor';
import { input, ACTION } from '../input/InputState';
import { stats, useAmmo } from '../systems/events';
import type { WorldContext } from '../types';

const BLAST_RADIUS = 26;
const HOOK_RANGE = 112; // px
const HOOK_SPEED = 260; // px/s pull

// Item use: the B button triggers the equipped active item. Bombs place a timed
// explosive (destroys cracked walls, damages enemies); the hookshot latches to
// an aligned anchor and pulls the player across a gap. The glove is passive
// (enables lifting rocks via A — handled in Interaction).
export class Items {
  constructor(
    private scene: Phaser.Scene,
    private player: Player,
    private ctx: WorldContext,
    private getBombables: () => CrackedWall[],
    private getAnchors: () => Anchor[],
    private enemies: Phaser.Physics.Arcade.Group,
  ) {
    input.on(ACTION.ITEM, this.onUse, this);
    scene.events.once('shutdown', () => input.off(ACTION.ITEM, this.onUse, this));
  }

  private onUse(): void {
    if (this.player.isDead() || this.player.frozen) return;
    if (this.scene.scene.isActive('Dialogue') || this.scene.scene.isActive('Inventory')) return;
    switch (stats.equippedB) {
      case 'bombs':
        this.placeBomb();
        break;
      case 'hookshot':
        this.fireHookshot();
        break;
    }
  }

  private placeBomb(): void {
    if (!useAmmo('bombs')) {
      this.ctx.toast('Out of bombs.');
      return;
    }
    new Bomb(this.scene, this.player.x, this.player.y, (x, y) => this.explode(x, y));
  }

  private explode(x: number, y: number): void {
    for (const wall of this.getBombables()) {
      if (wall.active && Phaser.Math.Distance.Between(x, y, wall.x, wall.y) <= BLAST_RADIUS) wall.blast();
    }
    for (const e of this.enemies.getChildren()) {
      const en = e as Enemy;
      if (Phaser.Math.Distance.Between(x, y, en.x, en.y) <= BLAST_RADIUS) {
        const v = new Phaser.Math.Vector2(en.x - x, en.y - y).normalize().scale(160);
        en.takeDamage(2, v);
      }
    }
  }

  private fireHookshot(): void {
    if (this.player.frozen) return;
    const f = this.player.facingVector();
    // Nearest aligned anchor in the facing direction, within range.
    let best: Anchor | null = null;
    let bestDist = HOOK_RANGE;
    for (const a of this.getAnchors()) {
      const dx = a.x - this.player.x;
      const dy = a.y - this.player.y;
      const along = dx * f.x + dy * f.y; // distance in facing direction
      const perp = Math.abs(dx * -f.y + dy * f.x); // perpendicular offset
      if (along <= 4 || perp > 8) continue;
      if (along > bestDist) continue;
      best = a;
      bestDist = along;
    }
    if (!best) {
      this.ctx.toast('Nothing to grab.');
      return;
    }
    this.pullTo(best.x, best.y, bestDist);
  }

  private pullTo(tx: number, ty: number, dist: number): void {
    const player = this.player;
    player.frozen = true;
    const body = player.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    body.enable = false; // pass over the gap
    // Visual line.
    const line = this.scene.add
      .line(0, 0, player.x, player.y, tx, ty, 0xcfc6b0, 1)
      .setOrigin(0, 0)
      .setLineWidth(1)
      .setDepth(15);
    this.scene.tweens.add({
      targets: player,
      x: tx,
      y: ty,
      duration: Math.max(120, (dist / HOOK_SPEED) * 1000),
      ease: 'Sine.easeIn',
      onComplete: () => {
        line.destroy();
        body.enable = true;
        body.reset(tx, ty);
        player.frozen = false;
      },
    });
  }
}

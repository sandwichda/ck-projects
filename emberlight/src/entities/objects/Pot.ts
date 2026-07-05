import Phaser from 'phaser';
import type { Interactable, WorldContext } from '../../types';

// A liftable, throwable pot. Lifting/throwing is orchestrated by the Interaction
// system (which special-cases Pot); the pot itself just carries a solid body and
// a break effect.
export class Pot extends Phaser.Physics.Arcade.Image implements Interactable {
  readonly liftable = true;
  held = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'pot');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setImmovable(true);
    body.setAllowGravity(false);
    this.setDepth(7);
  }

  // Lifting is handled by Interaction; a direct A-press with nothing else to do
  // is treated as "not consumed" so lifting can take over there.
  onInteract(_ctx: WorldContext): boolean {
    return false;
  }

  /** Whether the player can currently lift this. Overridden by heavy Rocks. */
  canLift(_ctx: WorldContext): boolean {
    return true;
  }

  break(): void {
    const poof = this.scene.add.circle(this.x, this.y, 5, 0xcaa06a, 0.9).setDepth(20);
    this.scene.tweens.add({ targets: poof, scale: 2, alpha: 0, duration: 200, onComplete: () => poof.destroy() });
    this.destroy();
  }
}

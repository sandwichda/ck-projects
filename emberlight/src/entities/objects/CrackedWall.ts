import Phaser from 'phaser';
import { getFlag, setFlag } from '../../systems/Flags';

// A cracked wall — a solid barrier destroyed by a nearby bomb blast, opening a
// path. Persists via a flag so it stays open after leaving/returning.
export class CrackedWall extends Phaser.Physics.Arcade.Image {
  private destroyedAlready: boolean;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private flagId: string,
  ) {
    super(scene, x, y, 'cracked-wall');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setImmovable(true);
    body.setAllowGravity(false);
    body.moves = false;
    this.setDepth(5);
    this.destroyedAlready = getFlag(flagId);
    if (this.destroyedAlready) this.destroy();
  }

  blast(): void {
    setFlag(this.flagId);
    const poof = this.scene.add.circle(this.x, this.y, 8, 0xffd08a, 0.9).setDepth(20);
    this.scene.tweens.add({ targets: poof, scale: 2.5, alpha: 0, duration: 250, onComplete: () => poof.destroy() });
    this.destroy();
  }
}

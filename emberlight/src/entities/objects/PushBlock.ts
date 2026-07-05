import Phaser from 'phaser';

// A grid-snapped pushable block. It's an immovable body (the player can't shove
// it around freely); GameScene detects a sustained push and steps it exactly one
// tile at a time into free space, so it can seat cleanly on a switch.
export class PushBlock extends Phaser.Physics.Arcade.Image {
  moving = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'block');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setImmovable(true);
    // Never integrated by physics — it only moves via GameScene's grid tween
    // (body.reset). This makes it a solid obstacle the player can't shove freely.
    body.moves = false;
    this.setDepth(6);
  }
}

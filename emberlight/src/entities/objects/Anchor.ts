import Phaser from 'phaser';

// A hookshot anchor point. The hookshot latches to the nearest aligned anchor in
// the facing direction and pulls the player to it (across gaps).
export class Anchor extends Phaser.Physics.Arcade.Image {
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'anchor');
    scene.add.existing(this);
    this.setDepth(5);
  }
}

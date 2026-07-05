import Phaser from 'phaser';

// A placed bomb: blinks briefly, then explodes and invokes onExplode with its
// position so the Items system can apply blast effects.
export class Bomb extends Phaser.Physics.Arcade.Image {
  constructor(scene: Phaser.Scene, x: number, y: number, onExplode: (x: number, y: number) => void) {
    super(scene, x, y, 'bomb');
    scene.add.existing(this);
    this.setDepth(7);
    scene.tweens.add({ targets: this, scaleX: 1.25, scaleY: 1.25, duration: 180, yoyo: true, repeat: 6 });
    scene.time.delayedCall(1300, () => {
      const ex = this.x;
      const ey = this.y;
      const flash = scene.add.circle(ex, ey, 10, 0xffe0a0, 0.95).setDepth(21);
      scene.tweens.add({ targets: flash, scale: 3, alpha: 0, duration: 260, onComplete: () => flash.destroy() });
      onExplode(ex, ey);
      this.destroy();
    });
  }
}

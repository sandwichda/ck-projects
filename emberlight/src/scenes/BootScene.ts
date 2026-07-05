import Phaser from 'phaser';

// Boot: minimal early setup, then hand off to Preload. Kept separate so heavy
// asset loading (Preload) has its own scene with a progress bar.
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    // Crisp scaling for the pixel-art bar rendered in Preload.
    this.scene.start('Preload');
  }
}

import Phaser from 'phaser';
import { gameEvents, EV, stats } from '../systems/events';

const HEART_W = 9;
const GAP = 1;
const X0 = 6;
const Y0 = 6;

// Heart HUD, drawn in the UIScene. hp is in half-hearts (2 = one full heart).
// Reads the live snapshot on create, then re-renders on every HP change.
export class HeartsHUD {
  private scene: Phaser.Scene;
  private icons: Phaser.GameObjects.Image[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.render(stats.hp, stats.maxHp);
    gameEvents.on(EV.HP, this.render, this);
    scene.events.once('shutdown', () => gameEvents.off(EV.HP, this.render, this));
  }

  private render(hp: number, maxHp: number): void {
    const hearts = Math.ceil(maxHp / 2);
    // Grow the icon pool if maxHp increased.
    while (this.icons.length < hearts) {
      const i = this.icons.length;
      const img = this.scene.add
        .image(X0 + i * (HEART_W + GAP), Y0, 'heart-full')
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(1500);
      this.icons.push(img);
    }
    for (let i = 0; i < this.icons.length; i++) {
      const icon = this.icons[i];
      if (i >= hearts) {
        icon.setVisible(false);
        continue;
      }
      icon.setVisible(true);
      const heartHp = hp - i * 2; // 2, 1, or <=0
      if (heartHp >= 2) icon.setTexture('heart-full');
      else if (heartHp === 1) icon.setTexture('heart-half');
      else icon.setTexture('heart-empty');
    }
  }
}

import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';
import { gameEvents, EV, stats } from '../systems/events';
import { ITEMS } from '../data/items';

// B-item HUD slot (top-right, left of the menu button): shows the equipped active
// item and its ammo count. Re-renders on any item/ammo change.
export class ItemHUD {
  private icon: Phaser.GameObjects.Image;
  private count: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    const x = GAME_WIDTH - 40;
    const y = 16;
    scene.add
      .rectangle(x, y, 20, 20, 0x120a1e, 0.6)
      .setStrokeStyle(1, 0x4a4356)
      .setScrollFactor(0)
      .setDepth(1500);
    this.icon = scene.add.image(x, y, 'item-bombs').setScrollFactor(0).setDepth(1501).setVisible(false);
    this.count = scene.add
      .text(x + 8, y + 8, '', { fontFamily: 'monospace', fontSize: '8px', color: '#ffffff' })
      .setOrigin(1, 1)
      .setScrollFactor(0)
      .setDepth(1502);
    this.render();
    gameEvents.on(EV.ITEMS, this.render, this);
    scene.events.once('shutdown', () => gameEvents.off(EV.ITEMS, this.render, this));
  }

  private render(): void {
    const id = stats.equippedB;
    if (!id) {
      this.icon.setVisible(false);
      this.count.setText('');
      return;
    }
    const def = ITEMS[id];
    this.icon.setTexture(def?.icon ?? 'item-bombs').setVisible(true);
    const ammo = stats.ammo[id];
    this.count.setText(ammo !== undefined ? String(ammo) : '');
  }
}

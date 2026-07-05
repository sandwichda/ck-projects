import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import { ITEMS } from '../data/items';
import { stats, equipB } from '../systems/events';

// InventoryScene: a modal grid of owned items. Tapping a B-slot item equips it;
// menu/tap-outside closes and resumes the world.
export class InventoryScene extends Phaser.Scene {
  constructor() {
    super('Inventory');
  }

  create(): void {
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0a0612, 0.82).setOrigin(0, 0);
    this.add
      .text(GAME_WIDTH / 2, 22, 'ITEMS', { fontFamily: 'monospace', fontSize: '14px', color: '#e8a13a' })
      .setOrigin(0.5);

    const owned = stats.items;
    if (owned.length === 0) {
      this.add
        .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'No items yet', {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#c9b78f',
        })
        .setOrigin(0.5);
    }

    const cols = 5;
    const cell = 34;
    const x0 = GAME_WIDTH / 2 - ((Math.min(cols, owned.length) - 1) * cell) / 2;
    const y0 = 56;
    owned.forEach((id, i) => {
      const def = ITEMS[id];
      const cx = x0 + (i % cols) * cell;
      const cy = y0 + Math.floor(i / cols) * cell;
      const frame = this.add
        .rectangle(cx, cy, 28, 28, 0x2a2038, 1)
        .setStrokeStyle(2, id === stats.equippedB ? 0xe8a13a : 0x4a4356);
      this.add.image(cx, cy, def?.icon ?? 'item-bombs');
      this.add
        .text(cx, cy + 18, def?.name ?? id, { fontFamily: 'monospace', fontSize: '7px', color: '#c9b78f' })
        .setOrigin(0.5);
      if (def?.slot === 'B') {
        frame.setInteractive({ useHandCursor: true });
        frame.on('pointerdown', () => {
          equipB(id);
          this.scene.restart();
        });
      }
    });

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 12, 'MENU / tap to close', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#8a8478',
      })
      .setOrigin(0.5);

    // Close on the menu key or a tap on the dimmed backdrop.
    this.time.delayedCall(140, () => {
      this.input.keyboard?.on('keydown-ENTER', this.close, this);
      this.input.keyboard?.on('keydown-ESC', this.close, this);
      this.input.on('pointerdown', (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
        if (over.length === 0) this.close();
      });
    });
  }

  private close(): void {
    this.scene.stop();
    this.scene.resume('Game');
  }
}

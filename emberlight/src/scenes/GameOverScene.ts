import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import { resetStats } from '../systems/events';
import { resetFlags } from '../systems/Flags';
import { loadGame } from '../systems/SaveManager';

// GameOver: shown when hp hits 0. No permadeath — Continue reloads the last save;
// if there's no save, it starts a fresh game.
export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create(): void {
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.7).setOrigin(0, 0);
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 14, 'GAME OVER', {
        fontFamily: 'monospace',
        fontSize: '24px',
        color: '#e23b3b',
      })
      .setOrigin(0.5);
    const prompt = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 18, 'TAP TO CONTINUE', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.25, duration: 600, yoyo: true, repeat: -1 });

    const retry = async (): Promise<void> => {
      const save = await loadGame();
      if (save) {
        this.scene.start('Game', { load: save });
      } else {
        resetStats();
        resetFlags();
        this.scene.start('Game');
      }
    };
    this.input.once('pointerdown', () => void retry());
    this.input.keyboard?.once('keydown', () => void retry());
  }
}

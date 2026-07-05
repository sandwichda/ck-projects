import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';
import { loadGame, type SaveData } from '../systems/SaveManager';
import { resetStats } from '../systems/events';
import { resetFlags } from '../systems/Flags';
import { isDev } from '../dev';

// Title: game name + New Game / Continue. Continue appears only when a save
// exists and resumes the exact saved state.
export class TitleScene extends Phaser.Scene {
  private save: SaveData | null = null;
  private options: { label: string; action: () => void }[] = [];
  private index = 0;
  private texts: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('Title');
  }

  async create(): Promise<void> {
    // Dev deep-links skip the title entirely.
    if (location.hash.includes('game') || location.hash.includes('autotest')) {
      this.scene.start('Game');
      return;
    }

    const cx = GAME_WIDTH / 2;
    this.add
      .text(cx, 44, 'EMBERLIGHT', {
        fontFamily: 'monospace',
        fontSize: '32px',
        color: '#e8a13a',
        stroke: '#3a1e0a',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    this.add
      .text(cx, 80, 'Restore the guardian flame', { fontFamily: 'monospace', fontSize: '10px', color: '#c9b78f' })
      .setOrigin(0.5);

    this.save = await loadGame();

    this.options = [];
    if (this.save) {
      this.options.push({ label: 'Continue', action: () => this.continueGame() });
    }
    this.options.push({ label: 'New Game', action: () => this.newGame() });

    this.options.forEach((opt, i) => {
      const t = this.add
        .text(cx, 116 + i * 20, opt.label, { fontFamily: 'monospace', fontSize: '13px', color: '#ffffff' })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      t.on('pointerover', () => this.select(i));
      t.on('pointerdown', () => opt.action());
      this.texts.push(t);
    });
    this.select(0);

    const kb = this.input.keyboard;
    kb?.on('keydown-UP', () => this.select(this.index - 1));
    kb?.on('keydown-DOWN', () => this.select(this.index + 1));
    kb?.on('keydown-W', () => this.select(this.index - 1));
    kb?.on('keydown-S', () => this.select(this.index + 1));
    kb?.on('keydown-ENTER', () => this.options[this.index]?.action());
    kb?.on('keydown-Z', () => this.options[this.index]?.action());

    // Deterministic hook for headless tests.
    if (isDev()) {
      (window as unknown as { __title: unknown }).__title = {
        hasSave: () => this.save !== null,
        continueGame: () => this.continueGame(),
        newGame: () => this.newGame(),
      };
    }
  }

  private select(i: number): void {
    this.index = Phaser.Math.Wrap(i, 0, this.options.length);
    this.texts.forEach((t, j) => t.setColor(j === this.index ? '#e8a13a' : '#ffffff'));
  }

  private continueGame(): void {
    if (!this.save) return;
    this.scene.start('Game', { load: this.save });
  }

  private newGame(): void {
    resetStats();
    resetFlags();
    this.scene.start('Game');
  }
}

import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import { DIALOGUE } from '../data/dialogue';
import { setFlag } from '../systems/Flags';

// DialogueScene: a modal text box. Pauses GameScene input while active; advances
// on A / tap, closes after the last line and resumes the world.
export class DialogueScene extends Phaser.Scene {
  private lines: string[] = [];
  private index = 0;
  private textObj!: Phaser.GameObjects.Text;

  constructor() {
    super('Dialogue');
  }

  create(data: { nodeId: string }): void {
    const node = DIALOGUE[data.nodeId];
    this.lines = node ? node.lines : ['...'];
    this.index = 0;
    if (node?.setFlag) setFlag(node.setFlag);

    const boxH = 46;
    const y = GAME_HEIGHT - boxH - 4;
    this.add.rectangle(4, y, GAME_WIDTH - 8, boxH, 0x120a1e, 0.92).setOrigin(0, 0).setStrokeStyle(2, 0xe8a13a, 0.8);
    this.textObj = this.add.text(12, y + 8, '', {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: '#e8d9b5',
      wordWrap: { width: GAME_WIDTH - 24 },
    });
    const hint = this.add
      .text(GAME_WIDTH - 12, y + boxH - 12, '▶', { fontFamily: 'monospace', fontSize: '9px', color: '#e8a13a' })
      .setOrigin(1, 0.5);
    this.tweens.add({ targets: hint, alpha: 0.3, duration: 500, yoyo: true, repeat: -1 });

    this.showLine();

    // This scene owns its own input (GameScene is paused, so its keyboard is
    // dead). Debounce so the opening A-press doesn't immediately skip a line.
    this.time.delayedCall(140, () => {
      this.input.on('pointerdown', this.advance, this);
      this.input.keyboard?.on('keydown-Z', this.advance, this);
      this.input.keyboard?.on('keydown-ENTER', this.advance, this);
      this.input.keyboard?.on('keydown-SPACE', this.advance, this);
    });
  }

  private showLine(): void {
    this.textObj.setText(this.lines[this.index] ?? '');
  }

  private advance(): void {
    this.index++;
    if (this.index >= this.lines.length) {
      this.scene.stop();
      this.scene.resume('Game');
      return;
    }
    this.showLine();
  }
}

import Phaser from 'phaser';
import { input, ACTION } from './InputState';

// Desktop dev parity: WASD/arrows move, Z attack (A), X item (B), Enter menu.
// Polled from GameScene.update via update(); action keys fire edge events.
export class KeyboardControls {
  private keys: Record<string, Phaser.Input.Keyboard.Key>;

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (!kb) {
      this.keys = {};
      return;
    }
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = kb.addKeys({
      up: K.W,
      down: K.S,
      left: K.A,
      right: K.D,
      up2: K.UP,
      down2: K.DOWN,
      left2: K.LEFT,
      right2: K.RIGHT,
      attack: K.Z,
      item: K.X,
      menu: K.ENTER,
    }) as Record<string, Phaser.Input.Keyboard.Key>;

    this.keys.attack?.on('down', () => input.press(ACTION.ATTACK));
    this.keys.item?.on('down', () => input.press(ACTION.ITEM));
    this.keys.menu?.on('down', () => input.press(ACTION.MENU));
  }

  update(): void {
    const k = this.keys;
    if (!k.up) return;
    let x = 0;
    let y = 0;
    if (k.left.isDown || k.left2.isDown) x -= 1;
    if (k.right.isDown || k.right2.isDown) x += 1;
    if (k.up.isDown || k.up2.isDown) y -= 1;
    if (k.down.isDown || k.down2.isDown) y += 1;
    input.setKeyboardMove(x, y);
  }
}

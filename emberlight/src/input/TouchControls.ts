import Phaser from 'phaser';
import { input, ACTION } from './InputState';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';

// On-screen touch controls, drawn in the UIScene overlay.
// Left half: a FLOATING d-pad that spawns wherever the left thumb first lands,
// so hand position is forgiving. Right side: A (attack) / B (item) / menu.
// Multi-touch aware — each pointer is tracked independently by id.

const DPAD_RADIUS = 26; // max thumb travel
const DPAD_KNOB = 11;
const DEADZONE = 6;

interface Btn {
  cx: number;
  cy: number;
  r: number; // visible radius
  hit: number; // padded hit radius (~1.4x)
  action: (typeof ACTION)[keyof typeof ACTION];
  label: string;
  color: number;
  gfx?: Phaser.GameObjects.Arc;
  text?: Phaser.GameObjects.Text;
}

export class TouchControls {
  private scene: Phaser.Scene;
  private dpadPointer = -1;
  private dpadOrigin = new Phaser.Math.Vector2();
  private base: Phaser.GameObjects.Arc;
  private knob: Phaser.GameObjects.Arc;
  private buttons: Btn[];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    // Floating d-pad graphics (hidden until touched).
    this.base = scene.add
      .circle(0, 0, DPAD_RADIUS, 0xffffff, 0.12)
      .setStrokeStyle(2, 0xffffff, 0.25)
      .setVisible(false)
      .setScrollFactor(0)
      .setDepth(1000);
    this.knob = scene.add
      .circle(0, 0, DPAD_KNOB, 0xffffff, 0.35)
      .setVisible(false)
      .setScrollFactor(0)
      .setDepth(1001);

    this.buttons = [
      { cx: GAME_WIDTH - 34, cy: GAME_HEIGHT - 34, r: 18, hit: 25, action: ACTION.ATTACK, label: 'A', color: 0xe8a13a },
      { cx: GAME_WIDTH - 70, cy: GAME_HEIGHT - 56, r: 14, hit: 20, action: ACTION.ITEM, label: 'B', color: 0x4fc3f7 },
      { cx: GAME_WIDTH - 16, cy: 16, r: 11, hit: 16, action: ACTION.MENU, label: '≡', color: 0xc9b78f },
    ];

    for (const b of this.buttons) {
      b.gfx = scene.add
        .circle(b.cx, b.cy, b.r, b.color, 0.28)
        .setStrokeStyle(2, b.color, 0.7)
        .setScrollFactor(0)
        .setDepth(1000);
      b.text = scene.add
        .text(b.cx, b.cy, b.label, { fontFamily: 'monospace', fontSize: '13px', color: '#ffffff' })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(1001);
    }

    scene.input.on('pointerdown', this.onDown, this);
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onUp, this);
    scene.input.on('pointerupoutside', this.onUp, this);
  }

  private hitButton(x: number, y: number): Btn | undefined {
    return this.buttons.find((b) => Phaser.Math.Distance.Between(x, y, b.cx, b.cy) <= b.hit);
  }

  private onDown(p: Phaser.Input.Pointer): void {
    const btn = this.hitButton(p.x, p.y);
    if (btn) {
      input.press(btn.action);
      this.flash(btn);
      return;
    }
    // Otherwise, start the floating d-pad (left half only).
    if (p.x < GAME_WIDTH * 0.55 && this.dpadPointer === -1) {
      this.dpadPointer = p.id;
      this.dpadOrigin.set(p.x, p.y);
      this.base.setPosition(p.x, p.y).setVisible(true);
      this.knob.setPosition(p.x, p.y).setVisible(true);
    }
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (p.id !== this.dpadPointer) return;
    const dx = p.x - this.dpadOrigin.x;
    const dy = p.y - this.dpadOrigin.y;
    const dist = Math.min(Math.hypot(dx, dy), DPAD_RADIUS);
    const ang = Math.atan2(dy, dx);
    this.knob.setPosition(
      this.dpadOrigin.x + Math.cos(ang) * dist,
      this.dpadOrigin.y + Math.sin(ang) * dist,
    );
    if (dist < DEADZONE) {
      input.setTouchMove(0, 0);
    } else {
      input.setTouchMove(Math.cos(ang), Math.sin(ang));
    }
  }

  private onUp(p: Phaser.Input.Pointer): void {
    if (p.id !== this.dpadPointer) return;
    this.dpadPointer = -1;
    this.base.setVisible(false);
    this.knob.setVisible(false);
    input.setTouchMove(0, 0);
  }

  private flash(b: Btn): void {
    if (!b.gfx) return;
    b.gfx.setFillStyle(b.color, 0.6);
    this.scene.time.delayedCall(90, () => b.gfx?.setFillStyle(b.color, 0.28));
  }
}

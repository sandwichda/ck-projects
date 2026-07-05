import Phaser from 'phaser';

// A floor switch. Pressed while a PushBlock (or the player) rests on it. Reports
// press-state transitions via a callback so GameScene can drive matching doors.
export class Switch extends Phaser.Physics.Arcade.Image {
  readonly targetDoor: string;
  private pressed = false;
  private onChange?: (pressed: boolean) => void;

  constructor(scene: Phaser.Scene, x: number, y: number, targetDoor: string) {
    super(scene, x, y, 'switch-up');
    this.targetDoor = targetDoor;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setImmovable(true);
    body.setAllowGravity(false);
    this.setDepth(4); // under actors so blocks sit "on" it
  }

  setListener(cb: (pressed: boolean) => void): void {
    this.onChange = cb;
  }

  /** Called each frame with whether anything is resting on the switch. */
  setPressed(value: boolean): void {
    if (this.pressed === value) return;
    this.pressed = value;
    this.setTexture(value ? 'switch-down' : 'switch-up');
    this.onChange?.(value);
  }

  isPressed(): boolean {
    return this.pressed;
  }
}

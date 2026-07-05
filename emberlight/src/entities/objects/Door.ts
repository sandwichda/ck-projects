import Phaser from 'phaser';
import { getFlag, setFlag } from '../../systems/Flags';

// A door/barrier controlled by a switch or key. Solid while shut; opening removes
// its collision and hides it. Optional flagId persists a permanently-opened door.
export class Door extends Phaser.Physics.Arcade.Image {
  readonly doorId: string;
  private open = false;
  private flagId?: string;

  constructor(scene: Phaser.Scene, x: number, y: number, doorId: string, flagId?: string) {
    super(scene, x, y, 'door');
    this.doorId = doorId;
    this.flagId = flagId;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setImmovable(true);
    body.setAllowGravity(false);
    this.setDepth(6);
    if (flagId && getFlag(flagId)) this.setOpen(true, false);
  }

  isOpen(): boolean {
    return this.open;
  }

  setOpen(value: boolean, persist = true): void {
    if (this.open === value) return;
    this.open = value;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.enable = !value;
    this.setVisible(!value);
    if (value && persist && this.flagId) setFlag(this.flagId);
  }
}

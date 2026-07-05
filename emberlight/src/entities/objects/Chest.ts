import Phaser from 'phaser';
import type { Interactable, WorldContext, ChestContents } from '../../types';
import { getFlag, setFlag } from '../../systems/Flags';

// A chest. Opened state persists via a flag, so it stays open after leaving and
// returning to the map (and across saves in M5).
export class Chest extends Phaser.Physics.Arcade.Image implements Interactable {
  private opened: boolean;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private flagId: string,
    private contents: ChestContents,
  ) {
    super(scene, x, y, getFlag(flagId) ? 'chest-open' : 'chest-closed');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setImmovable(true);
    body.setAllowGravity(false);
    this.setDepth(6);
    this.opened = getFlag(flagId);
  }

  onInteract(ctx: WorldContext): boolean {
    if (this.opened) return true;
    this.opened = true;
    setFlag(this.flagId);
    this.setTexture('chest-open');
    const c = this.contents;
    if (c.rupees) ctx.giveRupees(c.rupees);
    if (c.key) ctx.giveKey(c.key, 1);
    if (c.item) ctx.giveItem(c.item);
    ctx.toast(c.label ?? 'You found something!');
    return true;
  }
}

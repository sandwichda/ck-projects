import Phaser from 'phaser';
import type { Interactable, WorldContext } from '../../types';
import { getFlag, setFlag } from '../../systems/Flags';

// A locked door — consumes one small key from its dungeon pool on interact, then
// opens permanently (flag-persisted).
export class LockedDoor extends Phaser.Physics.Arcade.Image implements Interactable {
  private opened: boolean;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private dungeon: string,
    private flagId: string,
  ) {
    super(scene, x, y, getFlag(flagId) ? 'door-open' : 'door-locked');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setImmovable(true);
    body.setAllowGravity(false);
    this.setDepth(6);
    this.opened = getFlag(flagId);
    if (this.opened) body.enable = false;
  }

  onInteract(ctx: WorldContext): boolean {
    if (this.opened) return true;
    if (ctx.useKey(this.dungeon)) {
      this.opened = true;
      setFlag(this.flagId);
      this.setTexture('door-open');
      (this.body as Phaser.Physics.Arcade.Body).enable = false;
      ctx.toast('The door unlocks.');
    } else {
      ctx.toast('It’s locked. You need a key.');
    }
    return true;
  }
}

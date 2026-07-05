import Phaser from 'phaser';
import type { Interactable, WorldContext } from '../../types';

// A readable sign / NPC. On interact, opens the DialogueScene with a node id.
export class Sign extends Phaser.Physics.Arcade.Image implements Interactable {
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private dialogueId: string,
    texture = 'sign',
  ) {
    super(scene, x, y, texture);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setImmovable(true);
    body.setAllowGravity(false);
    this.setDepth(6);
  }

  onInteract(ctx: WorldContext): boolean {
    ctx.openDialogue(this.dialogueId);
    return true;
  }
}

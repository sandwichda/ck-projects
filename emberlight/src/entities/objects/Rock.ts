import Phaser from 'phaser';
import type { WorldContext } from '../../types';
import { Pot } from './Pot';

// A heavy dark rock. Same lift/throw mechanics as a Pot, but only liftable once
// the player has the Power Glove — gating paths behind that item.
export class Rock extends Pot {
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);
    this.setTexture('rock');
  }

  override canLift(ctx: WorldContext): boolean {
    return ctx.hasItem('glove');
  }
}

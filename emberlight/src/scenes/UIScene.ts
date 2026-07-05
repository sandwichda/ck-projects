import Phaser from 'phaser';
import { TouchControls } from '../input/TouchControls';
import { HeartsHUD } from '../ui/HeartsHUD';
import { ItemHUD } from '../ui/ItemHUD';

// UIScene: HUD (hearts) + on-screen touch controls, overlaid on GameScene. Own
// scene so it never scrolls with the world and stays decoupled.
export class UIScene extends Phaser.Scene {
  constructor() {
    super('UI');
  }

  create(): void {
    new TouchControls(this);
    new HeartsHUD(this);
    new ItemHUD(this);
  }
}

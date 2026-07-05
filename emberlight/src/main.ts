import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { PreloadScene } from './scenes/PreloadScene';
import { TitleScene } from './scenes/TitleScene';
import { GameScene } from './scenes/GameScene';
import { UIScene } from './scenes/UIScene';
import { GameOverScene } from './scenes/GameOverScene';
import { DialogueScene } from './scenes/DialogueScene';
import { InventoryScene } from './scenes/InventoryScene';
import { GAME_WIDTH, GAME_HEIGHT } from './config';
import { isDev } from './dev';

// Render constants live in ./config to avoid a main<->scene import cycle.
export { GAME_WIDTH, GAME_HEIGHT, TILE } from './config';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#1a1226',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  input: {
    activePointers: 3, // multi-touch: move + attack + item simultaneously
  },
  scene: [
    BootScene,
    PreloadScene,
    TitleScene,
    GameScene,
    UIScene,
    GameOverScene,
    DialogueScene,
    InventoryScene,
  ],
};

const game = new Phaser.Game(config);

// Dev hook for headless test driving.
if (isDev()) {
  (window as unknown as { __game: Phaser.Game }).__game = game;
}

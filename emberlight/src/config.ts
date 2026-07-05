// Core render constants. Kept in their own module (not main.ts) so scenes can
// import them at module-load time without creating a cycle with main.ts, which
// constructs the Phaser.Game and imports every scene.
export const GAME_WIDTH = 320;
export const GAME_HEIGHT = 180;
export const TILE = 16;

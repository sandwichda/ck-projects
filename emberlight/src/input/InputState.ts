import Phaser from 'phaser';

// Shared input bus. GameScene (world) and UIScene (touch controls) run in
// parallel, so both feed this single bus and the Player reads from it — no
// direct coupling between scenes.
//
// Movement is a continuous vector; touch takes priority over keyboard when
// active. Action buttons (attack/item/menu) are emitted as edge events.
export const ACTION = {
  ATTACK: 'attack',
  ITEM: 'item',
  MENU: 'menu',
} as const;

export type ActionName = (typeof ACTION)[keyof typeof ACTION];

class InputBus extends Phaser.Events.EventEmitter {
  private touch = { x: 0, y: 0, active: false };
  private kb = { x: 0, y: 0 };

  setTouchMove(x: number, y: number): void {
    this.touch.x = x;
    this.touch.y = y;
    this.touch.active = x !== 0 || y !== 0;
  }

  setKeyboardMove(x: number, y: number): void {
    this.kb.x = x;
    this.kb.y = y;
  }

  get moveX(): number {
    return this.touch.active ? this.touch.x : this.kb.x;
  }

  get moveY(): number {
    return this.touch.active ? this.touch.y : this.kb.y;
  }

  press(action: ActionName): void {
    this.emit(action);
  }
}

export const input = new InputBus();

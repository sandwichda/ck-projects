import type { DialogueNode } from '../types';

// Data-driven dialogue. Nodes can chain via `next` and set a flag when shown.
export const DIALOGUE: Record<string, DialogueNode> = {
  // --- village ---
  elder: {
    id: 'elder',
    lines: [
      'The Emberlight is failing, child.',
      'Three shrines lie corrupted — grove, quarry, lakeside.',
      'Restore them, and face what waits in the fortress.',
      'Start with the grove, to the west. Go safely.',
    ],
    setFlag: 'talked_to_elder',
  },
  shop: {
    id: 'shop',
    lines: ['Wares? Ha — I’ve nothing left to sell.', 'The corruption took my stock. Restore the shrines!'],
  },
  sign_village: {
    id: 'sign_village',
    lines: ['~ EMBERVALE ~', 'South gate: the overworld.'],
  },

  // --- overworld signposts (branch gates) ---
  sign_grove: {
    id: 'sign_grove',
    lines: ['The Grove Shrine lies west.', 'Beware roots that stir in the dark.'],
  },
  sign_quarry: {
    id: 'sign_quarry',
    lines: ['The Quarry road is blocked by cracked stone.', 'Something with a blast could open it...'],
  },
  sign_lakeside: {
    id: 'sign_lakeside',
    lines: ['Heavy dark rocks bar the lakeside path.', 'You’d need real strength to shift them.'],
  },
  sign_fortress: {
    id: 'sign_fortress',
    lines: ['The Ember Fortress lies beyond this chasm.', 'No bridge — you’d have to reach across.'],
  },

  // --- misc / dungeon ---
  sign_hint: {
    id: 'sign_hint',
    lines: ['Push the block onto the plate', 'to open the way.'],
  },
};

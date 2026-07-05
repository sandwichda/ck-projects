# Emberlight

A top-down action-adventure (Zelda-*like*) built to run **offline on a phone** as an installable PWA. Phaser 3 + TypeScript (strict) + Vite.

> Original work. No Nintendo IP — all names original, all art original or CC0.

**Art direction (decided):** phone-only, so a blend — warm Storybook 16-bit palette + shading
(earthy adventure feel) delivered with Cozy Chunky's thick dark outlines + bold contrast for
small-screen legibility. Geometric/Game Boy directions discarded. CC0 assets sourced at M6.

## Dev

```bash
npm install
npm run dev            # desktop browser (keyboard: WASD + Z/X/Enter)
npm run dev -- --host  # open the printed LAN URL on your phone (same wifi)
npm run build && npm run preview
```

## Controls

- **Desktop:** WASD/arrows move · `Z` attack (A) · `X` item (B) · `Enter` menu
- **Mobile:** floating d-pad (left thumb) · A/B buttons (right) · menu (top-right)

## Milestones

- [x] **M0** — Scaffold, PWA, Boot→Preload→Title, landscape lock, offline
- [x] **M1** — Movement, map, camera, touch controls
- [x] **M2** — Combat core (sword, enemy, hearts, i-frames, GameOver)
- [x] **M3** — Interactions & transitions (chest+persist, pot, grid block+switch, locked door+key, dialogue, map transitions, room-lock camera)
- [x] **M4** — Inventory & items (Bombs→cracked wall, Glove→rock gate, Hookshot→gap, equip-to-B, HUD)
- [x] **M5** — Save/load (IndexedDB, autosave on transition + save-point + tab-hide, Continue, flag persistence)
- [ ] M6 — CC0 art + Village + overworld + Dungeon 1 + Thornmaw boss
- [ ] M7 — Dungeons 2 & 3 (+ stretch fortress)
- [ ] M8 — Polish & ship

Headless milestone checks (with `npm run preview` up): `node scripts/drive-mN.mjs` (M1–M5).

See `emberlight-build-plan.md` for the full spec.

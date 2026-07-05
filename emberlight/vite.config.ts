import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Emberlight is a fully-offline PWA: every asset + all game code is precached
// on first visit so the game runs in airplane mode thereafter.
export default defineConfig({
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png', 'assets/**/*'],
      manifest: {
        name: 'Emberlight',
        short_name: 'Emberlight',
        description: 'A top-down action-adventure. Restore the guardian flame.',
        theme_color: '#1a1226',
        background_color: '#1a1226',
        display: 'fullscreen',
        orientation: 'landscape',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Precache everything Vite emits, plus static game assets.
        globPatterns: ['**/*.{js,css,html,png,json,webmanifest,mp3,ogg,wav}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
    }),
  ],
  server: {
    host: true,
  },
});

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { LibraryProvider } from './context/LibraryContext';
import { PlayerProvider } from './player/PlayerContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LibraryProvider>
      <PlayerProvider>
        <App />
      </PlayerProvider>
    </LibraryProvider>
  </StrictMode>,
);

// PWA: register the service worker in production builds only — in dev it would
// fight Vite's module server and serve stale shells.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('SW registration failed', err);
    });
  });
}

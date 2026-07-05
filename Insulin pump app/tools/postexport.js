// Patches dist/index.html after `expo export -p web` so the PWA install
// metadata and service-worker registration survive every rebuild. Manifest +
// icon themselves are bundled from public/ automatically — only the <head>
// additions need re-stamping.

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const indexPath = path.join(ROOT, 'dist', 'index.html');

if (!fs.existsSync(indexPath)) {
  console.error('[postexport] dist/index.html not found — run `expo export -p web` first.');
  process.exit(1);
}

const pwaTags = `<link rel="manifest" href="/manifest.json">
<link rel="icon" type="image/svg+xml" href="/icon.svg">
<link rel="apple-touch-icon" href="/icon.svg">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Infusion">
<meta name="mobile-web-app-capable" content="yes">
<script>
  if ('serviceWorker' in navigator) {
    // Auto-reload when a new SW takes over an already-open PWA, so users don't
    // have to force-close + reopen on every deploy. Only set up the listener
    // when a controller already exists — first install fires controllerchange
    // too, and we don't want to reload on initial visit.
    if (navigator.serviceWorker.controller) {
      var refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });
    }
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/service-worker.js').catch(function () {});
    });
  }
</script>`;

let html = fs.readFileSync(indexPath, 'utf8');

const hasManifest = html.includes('rel="manifest"');
const hasReload = html.includes('controllerchange');

if (hasManifest && hasReload) {
  console.log('[postexport] PWA tags + auto-reload registration already present — skipping.');
  process.exit(0);
}

if (hasManifest) {
  // Older build had PWA tags but missing or outdated SW registration —
  // strip the whole block (manifest link through the closing </script>) and
  // re-stamp the current version.
  html = html.replace(
    /<link rel="manifest"[\s\S]*?<\/script>/,
    '',
  );
}

html = html.replace('</head>', `${pwaTags}\n</head>`);
fs.writeFileSync(indexPath, html);
console.log('[postexport] Injected PWA tags + SW registration (with auto-reload) into dist/index.html');

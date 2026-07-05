// Produce a single self-contained emberlight.html that runs offline from file://
// (or anywhere). Inlines the built JS bundle and embeds the Tiled maps so no
// fetch is needed. Run after `npm run build`.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

// 1) Find the built JS bundle.
const assetsDir = join(dist, 'assets');
const jsFile = readdirSync(assetsDir).find((f) => f.startsWith('index-') && f.endsWith('.js'));
if (!jsFile) throw new Error('built JS bundle not found — run `npm run build` first');
const js = readFileSync(join(assetsDir, jsFile), 'utf8');

// 2) Embed the maps.
const mapsDir = join(root, 'public', 'assets', 'maps');
const mapKeys = {
  'test-map': 'test.json',
  'map-village': 'village.json',
  'map-overworld': 'overworld.json',
  'map-grove': 'grove.json',
  'map-cave': 'cave.json',
};
const maps = {};
for (const [key, file] of Object.entries(mapKeys)) {
  maps[key] = JSON.parse(readFileSync(join(mapsDir, file), 'utf8'));
}

// 3) Pull the page CSS out of the built index.html (keeps the rotate prompt etc).
const builtHtml = readFileSync(join(dist, 'index.html'), 'utf8');
const styleMatch = builtHtml.match(/<style>[\s\S]*?<\/style>/);
const style = styleMatch ? styleMatch[0] : '';

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<meta name="theme-color" content="#1a1226" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="mobile-web-app-capable" content="yes" />
<title>Emberlight</title>
${style}
</head>
<body>
<div id="game"></div>
<div id="rotate"><div class="glyph">📱</div><div>Rotate your device to landscape</div></div>
<script>window.__EMBER_MAPS = ${JSON.stringify(maps)};</script>
<script type="module">
${js}
</script>
</body>
</html>
`;

const out = join(root, 'emberlight.html');
writeFileSync(out, html);
const kb = (html.length / 1024).toFixed(0);
console.log(`wrote ${out} (${kb} KB) — open directly in a browser, offline.`);

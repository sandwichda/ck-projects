// Headless verification for M5: play, save, fully reload the page, Continue from
// the title, and confirm exact state restored (map, position, hp, rupees, items,
// opened-chest flag). Also confirms re-opening the chest doesn't re-award.
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = process.env.URL || 'http://localhost:4320';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=960,540'],
});
const page = await browser.newPage();
const E = (fn, ...a) => page.evaluate(fn, ...a);

// ---- Play a fresh game and save ----
await page.goto(`${BASE}/#game`, { waitUntil: 'networkidle0' });
await page.waitForFunction('window.__ember && window.__ember.getPlayer()', { timeout: 8000 });

// Wipe any prior save so this is a clean new game.
await E(() => new Promise((res) => {
  const req = indexedDB.deleteDatabase('emberlight');
  req.onsuccess = req.onerror = req.onblocked = () => res(true);
}));

// Open a chest (rupees + persistent flag).
await E((x, y) => window.__ember.setPos(x, y), 120, 88);
await page.keyboard.down('ArrowUp'); await sleep(70); await page.keyboard.up('ArrowUp'); await sleep(60);
await page.keyboard.press('KeyZ');
await sleep(150);

// Acquire an item, move to a distinctive exact position.
await E(() => window.__ember.give('bombs'));
await E((x, y) => window.__ember.setPos(x, y), 152, 104);
await sleep(120);

const saved = await E(() => ({
  map: window.__ember.currentMap(),
  pos: window.__ember.currentPos(),
  stats: window.__ember.getStats(),
  chestFlag: window.__ember.flag('chest_ow_1'),
}));

// Persist to IndexedDB and wait for the write.
await E(() => window.__ember.save());
await sleep(300);

// ---- Full reload: go to the real title (no #hash) ----
await page.goto(`${BASE}/`, { waitUntil: 'networkidle0' });
await page.waitForFunction('window.__title', { timeout: 8000 });
const hasSave = await E(() => window.__title.hasSave());
await E(() => window.__title.continueGame());
await page.waitForFunction('window.__ember && window.__ember.getPlayer()', { timeout: 8000 });
await sleep(200);

const loaded = await E(() => ({
  map: window.__ember.currentMap(),
  pos: window.__ember.currentPos(),
  stats: window.__ember.getStats(),
  chestFlag: window.__ember.flag('chest_ow_1'),
}));

// Re-open the (already-opened) chest — should NOT re-award rupees.
await E((x, y) => window.__ember.setPos(x, y), 120, 88);
await page.keyboard.down('ArrowUp'); await sleep(70); await page.keyboard.up('ArrowUp'); await sleep(60);
await page.keyboard.press('KeyZ');
await sleep(150);
const rupeesAfterReopen = await E(() => window.__ember.getStats().rupees);

const R = {
  saved: { map: saved.map, pos: saved.pos, rupees: saved.stats.rupees, items: saved.stats.items, chestFlag: saved.chestFlag },
  hasSave,
  loaded: { map: loaded.map, pos: loaded.pos, rupees: loaded.stats.rupees, items: loaded.stats.items, chestFlag: loaded.chestFlag, ammo: loaded.stats.ammo },
  rupeesAfterReopen,
};
console.log(JSON.stringify(R, null, 2));

const pass =
  hasSave === true &&
  loaded.map === 'overworld' &&
  loaded.pos.x === saved.pos.x &&
  loaded.pos.y === saved.pos.y &&
  loaded.stats.rupees === 5 &&
  loaded.stats.items.includes('bombs') &&
  (loaded.stats.ammo.bombs ?? 0) === 8 &&
  loaded.chestFlag === true &&
  rupeesAfterReopen === 5;
console.log(pass ? 'M5 DRIVE: PASS' : 'M5 DRIVE: FAIL');
await browser.close();
process.exit(pass ? 0 : 1);

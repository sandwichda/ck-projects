// Headless verification for M4: inventory open/close, bombs destroy a cracked
// wall, the glove gates lifting a heavy rock, and the hookshot pulls the player
// across a gap to an anchor.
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
await page.goto(`${BASE}/#game`, { waitUntil: 'networkidle0' });
await page.waitForFunction('window.__ember && window.__ember.getPlayer()', { timeout: 8000 });

const E = (fn, ...a) => page.evaluate(fn, ...a);
const setPos = (x, y) => E((x, y) => window.__ember.setPos(x, y), x, y);
const give = (id) => E((id) => window.__ember.give(id), id);
const equip = (id) => E((id) => window.__ember.equip(id), id);
const currentMap = () => E(() => window.__ember.currentMap());
const goto = (m, s) => E((m, s) => window.__ember.goto(m, s), m, s);
const wallCount = () => E(() => window.__ember.wallCount());
const carrying = () => E(() => window.__ember.carrying());
const invActive = () => E(() => window.__ember.inventoryActive());
const px = () => E(() => Math.round(window.__ember.getPlayer().x));
const tap = async (key, ms = 70) => {
  await page.keyboard.down(key);
  await sleep(ms);
  await page.keyboard.up(key);
  await sleep(60);
};
const waitMap = async (name, ms = 2500) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    if ((await currentMap()) === name) return true;
    await sleep(80);
  }
  return false;
};

const R = {};

// 1) Inventory open/close.
await give('bombs');
await tap('Enter');
await sleep(250);
R.invOpened = await invActive();
await tap('Escape');
await sleep(250);
R.invClosed = !(await invActive());

// Move to the cave for the gated obstacles.
R.reachedCave = (await goto('cave', 'start'), await waitMap('cave'));

// 2) Bombs destroy the cracked wall.
R.wallBefore = await wallCount();
await equip('bombs');
await setPos(120, 88);
await sleep(80);
await page.keyboard.press('KeyX'); // B action = place bomb
await sleep(1800); // fuse + blast
R.wallAfter = await wallCount();

// 3) Glove gates lifting the rock.
await setPos(216, 88);
await tap('ArrowRight');
await page.keyboard.press('KeyZ'); // try to lift without glove
await sleep(150);
R.liftedWithoutGlove = await carrying();
await give('glove');
await setPos(216, 88);
await tap('ArrowRight');
await page.keyboard.press('KeyZ'); // lift with glove
await sleep(150);
R.liftedWithGlove = await carrying();
await page.keyboard.press('KeyZ'); // throw it away to clear carry
await sleep(200);

// 4) Hookshot pulls across the gap to the anchor.
await give('hookshot');
await equip('hookshot');
await setPos(312, 88);
await tap('ArrowRight');
R.xBeforeHook = await px();
await page.keyboard.press('KeyX'); // fire hookshot
await sleep(700);
R.xAfterHook = await px();

console.log(JSON.stringify(R, null, 2));
const pass =
  R.invOpened &&
  R.invClosed &&
  R.reachedCave &&
  R.wallBefore === 1 &&
  R.wallAfter === 0 &&
  R.liftedWithoutGlove === false &&
  R.liftedWithGlove === true &&
  R.xAfterHook - R.xBeforeHook > 40 &&
  R.xAfterHook >= 368;
console.log(pass ? 'M4 DRIVE: PASS' : 'M4 DRIVE: FAIL');
await browser.close();
process.exit(pass ? 0 : 1);

// Headless verification for M3: chest (open + persist across map reload), sign
// dialogue, block+switch opening a door, locked door + key, map transition, and
// room-lock camera. Uses the dev setPos hook for deterministic positioning.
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

const E = (fn, ...args) => page.evaluate(fn, ...args);
const setPos = (x, y) => E((x, y) => window.__ember.setPos(x, y), x, y);
const stats = () => E(() => window.__ember.getStats());
const currentMap = () => E(() => window.__ember.currentMap());
const camScroll = () => E(() => window.__ember.camScroll());
const doorOpen = (id) => E((id) => window.__ember.doorOpen(id), id);
const flag = (id) => E((id) => window.__ember.flag(id), id);
const dialogueActive = () => E(() => window.__ember.dialogueActive());
const tap = async (key, ms = 70) => {
  await page.keyboard.down(key);
  await sleep(ms);
  await page.keyboard.up(key);
  await sleep(60);
};
const faceUpZ = async () => {
  await tap('ArrowUp');
  await page.keyboard.press('KeyZ');
  await sleep(150);
};
const waitMap = async (name, ms = 2000) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    if ((await currentMap()) === name) return true;
    await sleep(80);
  }
  return false;
};

const R = {};

// 1) Sign dialogue.
await setPos(88, 88);
await faceUpZ();
R.dialogueOpened = await dialogueActive();
await sleep(200); // clear the open debounce
await page.keyboard.press('KeyZ'); // advance
await sleep(250);
await page.keyboard.press('KeyZ'); // advance -> close (2 lines)
await sleep(250);
R.dialogueClosed = !(await dialogueActive());

// 2) Chest open (rupees +5).
await setPos(120, 88);
await faceUpZ();
R.rupeesAfterChest = (await stats()).rupees;
await faceUpZ(); // re-open should NOT add again
R.rupeesNoDouble = (await stats()).rupees;

// 3) Locked door + key: open key chest then the locked door.
await setPos(120, 136);
await faceUpZ();
R.keysGrove = (await stats()).keys.grove ?? 0;
await setPos(264, 136);
await faceUpZ();
R.lockedOpened = await flag('lock_ow_1');

// 4) Block + switch -> door d1 opens (grid push one tile onto the switch).
await setPos(200, 88);
await sleep(80);
await page.keyboard.down('ArrowDown');
await sleep(500); // ~one push step (160ms hold + 110ms slide)
await page.keyboard.up('ArrowDown');
await sleep(300);
R.doorD1Open = await doorOpen('d1');

// 5) Map transition overworld -> grove (step onto the transition zone).
await setPos(456, 152);
R.reachedGrove = await waitMap('grove');

// 6) Room-lock camera in grove: room 0 -> room 1 pans camera.
await setPos(40, 88);
await sleep(400);
R.groveRoom0Scroll = (await camScroll()).x;
await setPos(360, 88);
await sleep(600);
R.groveRoom1Scroll = (await camScroll()).x;

// 7) Chest persistence: go back to overworld, re-open chest -> rupees unchanged.
await setPos(40, 136); // grove transition back to overworld
await waitMap('overworld');
await setPos(120, 88);
await faceUpZ();
R.rupeesAfterReload = (await stats()).rupees;

console.log(JSON.stringify(R, null, 2));
const pass =
  R.dialogueOpened &&
  R.dialogueClosed &&
  R.rupeesAfterChest === 5 &&
  R.rupeesNoDouble === 5 &&
  R.keysGrove === 1 &&
  R.lockedOpened === true &&
  R.doorD1Open === true &&
  R.reachedGrove === true &&
  R.groveRoom0Scroll === 0 &&
  R.groveRoom1Scroll === 320 &&
  R.rupeesAfterReload === 5;
console.log(pass ? 'M3 DRIVE: PASS' : 'M3 DRIVE: FAIL');
await browser.close();
process.exit(pass ? 0 : 1);

// Headless verification for M6b: new game starts in the village, elder dialogue
// works, and the hub connects village -> overworld -> grove with the branch gates
// (quarry cracked wall, fortress anchor) present in the overworld.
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
const map = () => E(() => window.__ember.currentMap());
const flag = (id) => E((id) => window.__ember.flag(id), id);
const dlg = () => E(() => window.__ember.dialogueActive());
const wallCount = () => E(() => window.__ember.wallCount());
const anchorCount = () => E(() => window.__ember.anchorCount());
const waitMap = async (name, ms = 2500) => {
  const t = Date.now();
  while (Date.now() - t < ms) { if ((await map()) === name) return true; await sleep(80); }
  return false;
};

const R = {};
R.startMap = await map();

// Elder dialogue in the village.
await setPos(184, 120);
await page.keyboard.down('ArrowUp'); await sleep(70); await page.keyboard.up('ArrowUp'); await sleep(60);
await page.keyboard.press('KeyZ');
await sleep(200);
R.elderDialogue = await dlg();
R.talkedFlag = await flag('talked_to_elder');
// Advance only while the box is open, so we don't re-trigger it on the elder.
for (let i = 0; i < 8 && (await dlg()); i++) { await page.keyboard.press('KeyZ'); await sleep(180); }

// Village -> overworld (south gate).
await setPos(208, 248);
R.reachedOverworld = await waitMap('overworld');
R.overworldWalls = await wallCount();     // quarry cracked wall
R.overworldAnchors = await anchorCount();  // fortress anchor

// Overworld -> grove (west doorway).
await setPos(72, 168);
R.reachedGrove = await waitMap('grove');

console.log(JSON.stringify(R, null, 2));
const pass =
  R.startMap === 'village' &&
  R.elderDialogue === true &&
  R.talkedFlag === true &&
  R.reachedOverworld === true &&
  R.overworldWalls === 1 &&
  R.overworldAnchors === 1 &&
  R.reachedGrove === true;
console.log(pass ? 'M6b DRIVE: PASS' : 'M6b DRIVE: FAIL');
await browser.close();
process.exit(pass ? 0 : 1);

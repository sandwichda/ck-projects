// Headless verification for M1: real-time key driving via puppeteer-core + system
// Chrome. Confirms movement, 4-dir facing, and wall collision.
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = process.env.URL || 'http://localhost:4320/#game';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=960,540'],
});
const page = await browser.newPage();
await page.goto(URL, { waitUntil: 'networkidle0' });

// Wait for the dev hook + player to exist.
await page.waitForFunction('window.__ember && window.__ember.getPlayer()', { timeout: 8000 });
const state = () =>
  page.evaluate(() => {
    const p = window.__ember.getPlayer();
    const b = p.body;
    return { x: Math.round(p.x), y: Math.round(p.y), facing: p.facing, blockedRight: b.blocked.right };
  });

const hold = async (key, ms) => {
  await page.keyboard.down(key);
  await sleep(ms);
  await page.keyboard.up(key);
  await sleep(120);
};

const start = await state();

// 1) Move down into open floor (vertical movement).
await hold('ArrowDown', 1200);
const afterDown = await state();

// 2) Move right into the interior wall (col 11); sample blocked WHILE pressing.
await page.keyboard.down('ArrowRight');
await sleep(2800);
const blockedWhilePressing = (await state()).blockedRight;
await page.keyboard.up('ArrowRight');
await sleep(120);
const afterRight = { ...(await state()), blockedRight: blockedWhilePressing };

// 3) Face each direction.
await hold('ArrowUp', 200);
const up = (await state()).facing;
await hold('ArrowDown', 200);
const down = (await state()).facing;
await hold('ArrowLeft', 200);
const left = (await state()).facing;

const movedDown = afterDown.y - start.y;
const movedRight = afterRight.x - afterDown.x;
const results = {
  start,
  afterDown,
  afterRight,
  movedDownPx: movedDown,
  movedRightPx: movedRight,
  facing: { up, down, left, right: afterRight.facing },
};

const pass =
  movedDown > 40 &&
  movedRight > 40 &&
  afterRight.blockedRight === true &&
  afterRight.x < 176 && // stopped before the col-11 wall (x=176)
  up === 'up' &&
  down === 'down' &&
  left === 'left' &&
  afterRight.facing === 'right';

console.log(JSON.stringify(results, null, 2));
console.log(pass ? 'M1 DRIVE: PASS' : 'M1 DRIVE: FAIL');
await browser.close();
process.exit(pass ? 0 : 1);

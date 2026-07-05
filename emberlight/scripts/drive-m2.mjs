// Headless verification for M2: sword kills an enemy, player takes contact damage,
// i-frames space out consecutive hits, and hp=0 triggers GameOver.
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = process.env.URL || 'http://localhost:4320';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=960,540'],
});

async function newGame() {
  const page = await browser.newPage();
  await page.goto(`${BASE}/#game`, { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.__ember && window.__ember.getPlayer()', { timeout: 8000 });
  return page;
}

const snap = (page) =>
  page.evaluate(() => {
    const gameover = window.__game.scene.isActive('GameOver');
    // __ember is stale once GameScene stops — guard every access.
    try {
      const pl = window.__ember.getPlayer();
      return {
        p: { x: Math.round(pl.x), y: Math.round(pl.y), facing: pl.facing },
        hp: window.__ember.getStats().hp,
        enemies: window.__ember.enemies(),
        count: window.__ember.enemyCount(),
        gameover,
      };
    } catch {
      return { p: { x: 0, y: 0, facing: 'down' }, hp: 0, enemies: [], count: 0, gameover };
    }
  });

const dirKey = (p, e) => {
  const dx = e.x - p.x;
  const dy = e.y - p.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'ArrowLeft' : 'ArrowRight';
  return dy < 0 ? 'ArrowUp' : 'ArrowDown';
};

// ---- Run 1: kill + damage + i-frames ----
const p1 = await newGame();
const startCount = (await snap(p1)).count;
const hpEvents = []; // {t, hp}
let lastHp = (await snap(p1)).hp;
const t0 = Date.now();

for (let i = 0; i < 40; i++) {
  const s = await snap(p1);
  if (s.gameover) break;
  if (s.enemies.length > 0) {
    // Face & step toward the nearest enemy, then swing.
    const nearest = s.enemies.reduce((a, b) =>
      Math.hypot(b.x - s.p.x, b.y - s.p.y) < Math.hypot(a.x - s.p.x, a.y - s.p.y) ? b : a,
    );
    const key = dirKey(s.p, nearest);
    await p1.keyboard.down(key);
    await sleep(90);
    await p1.keyboard.up(key);
    await p1.keyboard.press('KeyZ');
  }
  const s2 = await snap(p1);
  if (s2.hp < lastHp) {
    hpEvents.push({ t: Date.now() - t0, hp: s2.hp });
    lastHp = s2.hp;
  }
  if (s2.count === 0) break;
  await sleep(120);
}
const afterKill = await snap(p1);
const killedSome = afterKill.count < startCount;
const tookDamage = hpEvents.length > 0;
// i-frames: consecutive damage events must be spaced (IFRAME_MS = 1000ms).
let iframesOk = true;
for (let i = 1; i < hpEvents.length; i++) {
  if (hpEvents[i].t - hpEvents[i - 1].t < 500) iframesOk = false;
}
await p1.close();

// ---- Run 2: death -> GameOver ----
const p2 = await newGame();
let gameover = false;
for (let i = 0; i < 120; i++) {
  const s = await snap(p2);
  if (s.gameover) {
    gameover = true;
    break;
  }
  // Don't attack; drift into enemies to keep taking hits.
  await p2.keyboard.down('ArrowRight');
  await sleep(150);
  await p2.keyboard.up('ArrowRight');
  await sleep(150);
}
await p2.close();

const results = { startCount, afterKillCount: afterKill.count, hpEvents, killedSome, tookDamage, iframesOk, gameover };
console.log(JSON.stringify(results, null, 2));
const pass = killedSome && tookDamage && iframesOk && gameover;
console.log(pass ? 'M2 DRIVE: PASS' : 'M2 DRIVE: FAIL');
await browser.close();
process.exit(pass ? 0 : 1);

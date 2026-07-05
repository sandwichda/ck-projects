// One-off A/B: score the SAME candidate pool with Gemini thinking off vs on.
// Usage: node ab_thinking.js   (from functions/, after npm run build)
// Reads GEMINI_API_KEY from .env. Settles RESUME.md Pending: thinking quality cost.

const fs = require('fs');
const path = require('path');

for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
}

const { searchEpisodes } = require('./lib/podcastIndexClient');
const { scoreCandidates } = require('./lib/scoringService');

const PLACE = 'Carcassonne';
const EXPANSIONS = ['Aude', 'Languedoc', 'Cathar']; // mirror discover.ts override

function combine(r, q) { return 0.7 * r + 0.3 * q; }

function rank(scores) {
  return [...scores].sort((a, b) => combine(b.relevance, b.qualitySignal) - combine(a.relevance, a.qualitySignal));
}

async function main() {
  const queries = [PLACE, ...EXPANSIONS];
  const perQuery = Math.ceil(30 / queries.length);
  const batches = await Promise.all(queries.map((q) => searchEpisodes(q, { max: perQuery })));
  const seen = new Set();
  const candidates = [];
  for (const e of batches.flat()) {
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    candidates.push(e);
  }
  const pool = candidates.slice(0, 30);
  const byId = new Map(pool.map((c) => [c.id, c]));
  console.log(`pool: ${pool.length} candidates (identical for both arms)\n`);

  delete process.env.GEMINI_THINKING;
  let t0 = Date.now();
  const off = await scoreCandidates(PLACE, pool);
  const offMs = Date.now() - t0;

  process.env.GEMINI_THINKING = 'on';
  t0 = Date.now();
  const on = await scoreCandidates(PLACE, pool);
  const onMs = Date.now() - t0;

  const offRank = rank(off);
  const onRank = rank(on);
  const onPos = new Map(onRank.map((s, i) => [s.episodeId, i + 1]));
  const onById = new Map(on.map((s) => [s.episodeId, s]));

  console.log(`latency: off=${(offMs / 1000).toFixed(1)}s  on=${(onMs / 1000).toFixed(1)}s\n`);
  console.log('rank(off) | rank(on) | off r/q  | on r/q   | title');
  console.log('----------|----------|----------|----------|------');
  offRank.forEach((s, i) => {
    const ep = byId.get(s.episodeId);
    const o = onById.get(s.episodeId);
    const onR = onPos.get(s.episodeId) ?? '?';
    const oTxt = o ? `${o.relevance.toFixed(1)}/${o.qualitySignal.toFixed(1)}` : '  ?  ';
    console.log(
      `${String(i + 1).padStart(9)} | ${String(onR).padStart(8)} | ${s.relevance.toFixed(1)}/${s.qualitySignal.toFixed(1)}  | ${oTxt.padEnd(8)} | ${ep.title.slice(0, 55)}`,
    );
  });

  // Simple agreement metrics on the top 10.
  const top10off = new Set(offRank.slice(0, 10).map((s) => s.episodeId));
  const top10on = new Set(onRank.slice(0, 10).map((s) => s.episodeId));
  const overlap = [...top10off].filter((id) => top10on.has(id)).length;
  let maxShift = 0;
  offRank.forEach((s, i) => {
    const j = onPos.get(s.episodeId);
    if (j) maxShift = Math.max(maxShift, Math.abs(j - (i + 1)));
  });
  console.log(`\ntop-10 overlap: ${overlap}/10   max rank shift: ${maxShift}`);
}

main().catch((e) => { console.error(e); process.exit(1); });

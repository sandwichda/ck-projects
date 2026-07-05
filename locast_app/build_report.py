"""Build a self-contained HTML report from report_data/*.json discover outputs.

Usage:  python build_report.py
Output: report.html (open directly in a browser, no server needed)

The report embeds all result data inline and lets you switch the score blend
live (current additive vs multiplicative vs gated) to compare rankings —
written to support the Phase 0 blend-tuning decision.
"""

import json
from pathlib import Path

HERE = Path(__file__).parent
DATA = HERE / "report_data"

# Expansion terms actually used per run (from emulator logs; Carcassonne is the
# hardcoded override in discover.ts).
EXPANSIONS = {
    "Carcassonne": ["Aude", "Languedoc", "Cathar"],
    "Wellington": ["Wellington New Zealand", "Te Whanganui-a-Tara", "Wellington Wairarapa", "Beehive Parliament"],
    "Toulouse": ["Toulouse France", "Occitanie", "Airbus", "Catharism"],
    "Argyle": ["Argyle Scotland", "Argyll and Bute", "Loch Fyne", "Inveraray Castle"],
}

NOTES = {
    "Carcassonne": "Reference place (hardcoded expansions). Check: French episodes at relevance 0, Sleep Cove quality 0.2 — but note where the sleep story ranks under each blend.",
    "Wellington": "First generalisation test. Pre-expansion this pool was 25/29 Flop House movie reviews (host surname match). LLM expansion fixed it.",
    "Toulouse": "Second generalisation test, MVP journey origin. Pool thins out after the top handful — Cathar/conspiracy tail.",
    "Argyle": "Sparse/ambiguous-place probe. Gemini disambiguated to Argyll, Scotland — but the pool mixes Argyle TX (church sermons) and Argyle NY (brewery) episodes, all scoring high relevance to 'their' Argyle. Ambiguous places need user/geocode disambiguation upstream (Phase 1).",
}

places = {}
for f in sorted(DATA.glob("*.json")):
    d = json.loads(f.read_text(encoding="utf-8"))["result"]
    places[d["place"]] = d

order = [p for p in ["Carcassonne", "Wellington", "Toulouse", "Argyle"] if p in places]
payload = {
    "order": order,
    "places": places,
    "expansions": EXPANSIONS,
    "notes": NOTES,
}

html = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Locast — Phase 0 scoring report</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,500&family=Karla:wght@400;600&display=swap" rel="stylesheet">
<style>
  :root { --bg:#f8f1e1; --card:#fdfaf2; --ink:#463a2d; --dim:#6e5d4b; --line:#e3d2af;
          --rel:#506548; --qual:#ab5f3f; --comb:#8d6a1f; --bad:#a8462e; }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--ink);
         font:15px/1.5 "Karla", "Segoe UI", system-ui, sans-serif;
         background-image:
           radial-gradient(ellipse 800px 500px at 15% -5%, #fffdf6cc, transparent),
           radial-gradient(ellipse 700px 450px at 110% 15%, #ece0c455, transparent);
         background-attachment: fixed; }
  header { padding:20px 28px 0; }
  h1 { margin:0 0 4px; font-size:30px; font-family:"Cormorant Garamond", Georgia, serif;
       color:#3e4f38; font-weight:700; }
  .sub { color:var(--dim); font-size:13px; }
  #search { display:flex; gap:8px; align-items:center; margin:14px 0 2px; flex-wrap:wrap; }
  #search input { flex:1; min-width:240px; max-width:420px; background:var(--card);
    border:1px solid #d2bb8d; border-radius:20px; padding:8px 16px; color:var(--ink);
    font:inherit; outline:none; }
  #search input:focus { border-color:#66805a; box-shadow:0 0 0 3px #cdd9bd66; }
  #search button { background:#66805a; color:#fdfaf2; border:none; border-radius:20px;
    padding:8px 20px; font:inherit; font-weight:600; cursor:pointer; }
  #search button:hover { background:#506548; }
  #search button:disabled { opacity:.5; cursor:default; }
  #status { font-size:13px; color:var(--dim); font-style:italic; }
  #status.err { color:var(--bad); font-style:normal; }
  nav { display:flex; gap:8px; padding:16px 28px; flex-wrap:wrap; position:sticky; top:0;
        background:var(--bg); z-index:2; border-bottom:1px solid var(--line); align-items:center; }
  nav button { background:var(--card); color:var(--ink); border:1px solid var(--line);
        padding:7px 16px; border-radius:18px; cursor:pointer; font-size:14px; font-family:inherit; }
  nav button.active { border-color:#66805a; color:#3e4f38; background:#e6ecdd; font-weight:600; }
  .blend { margin-left:auto; display:flex; gap:6px; align-items:center; color:var(--dim); font-size:13px; }
  .blend button { padding:5px 12px; font-size:13px; }
  main { padding:18px 28px 60px; max-width:980px; }
  .note { background:var(--card); border:1px solid var(--line); border-left:3px solid var(--comb);
          padding:10px 14px; border-radius:8px; color:var(--dim); font-size:13.5px; margin-bottom:14px; }
  .meta { color:var(--dim); font-size:13px; margin-bottom:14px; }
  .meta b { color:var(--ink); font-weight:600; }
  .chip { display:inline-block; background:var(--card); border:1px solid var(--line);
          border-radius:12px; padding:1px 10px; margin:0 3px 3px 0; font-size:12.5px; }
  .card { background:var(--card); border:1px solid var(--line); border-radius:14px;
          padding:12px 16px; margin-bottom:10px; box-shadow:0 2px 10px rgba(110,93,75,.08); }
  .card.culled { opacity:.45; }
  .row1 { display:flex; gap:10px; align-items:baseline; }
  .rank { color:#ab5f3f; font-weight:700; min-width:2.2em; font-variant-numeric:tabular-nums;
          font-family:"Cormorant Garamond", Georgia, serif; font-size:19px; }
  .title { font-weight:600; font-family:"Cormorant Garamond", Georgia, serif; font-size:18.5px; }
  .show { color:var(--dim); font-size:13px; }
  .scores { display:flex; gap:14px; font-size:12.5px; margin:6px 0 2px; color:var(--dim);
            font-variant-numeric:tabular-nums; flex-wrap:wrap; }
  .scores .r { color:var(--rel); } .scores .q { color:var(--qual); } .scores .c { color:var(--comb); }
  .scores .lowq { color:var(--bad); font-weight:600; }
  .just { color:var(--dim); font-size:13.5px; margin:4px 0 8px; }
  audio { width:100%; height:32px; }
  .culltag { color:var(--bad); font-size:12px; font-weight:600; margin-left:8px; }
  .moved { font-size:11.5px; color:var(--dim); margin-left:6px; }
  .moved.up { color:var(--qual); } .moved.down { color:var(--bad); }
</style>
</head>
<body>
<header>
  <h1>Locast — Phase 0 scoring report</h1>
  <div class="sub">Generated 2026-06-13 · gemini-2.5-flash, thinking off · iTunes Search + LLM place expansion ·
  blend switcher re-ranks live (Δ shows movement vs the current additive blend)</div>
  <form id="search">
    <input id="placeInput" type="text" placeholder="try any place — e.g. Queenstown, Kyoto, Ashburton…" maxlength="120">
    <button id="searchBtn" type="submit">Discover</button>
    <span id="status"></span>
  </form>
</header>
<nav id="tabs"></nav>
<main id="main"></main>
<script>
const DATA = __PAYLOAD__;

const BLENDS = {
  additive:  { label: "0.7r + 0.3q (current)", fn: (r,q) => 0.7*r + 0.3*q, cull: () => false },
  multiplicative: { label: "r^0.7 × q^0.3", fn: (r,q) => Math.pow(r,0.7)*Math.pow(q,0.3), cull: () => false },
  gated:     { label: "gate: both ≥ 0.7", fn: (r,q) => 0.7*r + 0.3*q, cull: (r,q) => r < 0.7 || q < 0.7 },
};
let activePlace = DATA.order[0];
let activeBlend = "additive";

function fmtDur(s) {
  if (!s) return "?";
  const m = Math.round(s/60);
  return m >= 60 ? `${Math.floor(m/60)}h${String(m%60).padStart(2,"0")}` : `${m} min`;
}

function render() {
  const tabs = document.getElementById("tabs");
  tabs.innerHTML = "";
  for (const p of DATA.order) {
    const b = document.createElement("button");
    b.textContent = `${p} (${DATA.places[p].candidatesConsidered})`;
    b.className = p === activePlace ? "active" : "";
    b.onclick = () => { activePlace = p; render(); };
    tabs.appendChild(b);
  }
  const blendBox = document.createElement("div");
  blendBox.className = "blend";
  blendBox.append("blend:");
  for (const [k, v] of Object.entries(BLENDS)) {
    const b = document.createElement("button");
    b.textContent = v.label;
    b.className = k === activeBlend ? "active" : "";
    b.onclick = () => { activeBlend = k; render(); };
    blendBox.appendChild(b);
  }
  tabs.appendChild(blendBox);

  const d = DATA.places[activePlace];
  const blend = BLENDS[activeBlend];

  // Baseline (current additive) ranking for movement deltas.
  const base = [...d.results].map(e => ({ id: e.episodeId, s: 0.7*e.relevance + 0.3*e.qualitySignal }))
    .sort((a,b) => b.s - a.s).map(e => e.id);

  const scored = d.results.map(e => ({
    ...e,
    blendScore: blend.fn(e.relevance, e.qualitySignal),
    culled: blend.cull(e.relevance, e.qualitySignal),
  }));
  scored.sort((a,b) => (a.culled - b.culled) || (b.blendScore - a.blendScore));

  const main = document.getElementById("main");
  main.innerHTML = "";
  const note = document.createElement("div");
  note.className = "note";
  note.textContent = DATA.notes[activePlace] || "";
  main.appendChild(note);

  const meta = document.createElement("div");
  meta.className = "meta";
  const terms = d.expansionTerms || DATA.expansions[activePlace] || [];
  meta.innerHTML = `<b>${d.candidatesConsidered}</b> candidates scored · expansion terms: ` +
    terms.map(t => `<span class="chip">${t}</span>`).join("");
  main.appendChild(meta);

  let rank = 0;
  for (const e of scored) {
    const card = document.createElement("div");
    card.className = "card" + (e.culled ? " culled" : "");
    rank += e.culled ? 0 : 1;
    const baseRank = base.indexOf(e.episodeId) + 1;
    let moved = "";
    if (!e.culled && activeBlend !== "additive") {
      const delta = baseRank - rank;
      if (delta !== 0) moved = `<span class="moved ${delta>0?"up":"down"}">${delta>0?"▲":"▼"}${Math.abs(delta)} vs current</span>`;
    }
    const lowQ = e.qualitySignal <= 0.3 ? "lowq" : "q";
    card.innerHTML = `
      <div class="row1">
        <span class="rank">${e.culled ? "—" : rank + "."}</span>
        <span class="title">${e.title}</span>
        ${e.culled ? '<span class="culltag">CULLED BY GATE</span>' : ""}${moved}
      </div>
      <div class="show">${e.showName} · ${fmtDur(e.durationSeconds)} · ${e.language || "?"}</div>
      <div class="scores">
        <span class="r">relevance ${e.relevance.toFixed(2)}</span>
        <span class="${lowQ}">quality ${e.qualitySignal.toFixed(2)}</span>
        <span class="c">blend ${e.blendScore.toFixed(2)}</span>
      </div>
      <div class="just">${e.justification}</div>
      ${e.audioUrl ? `<audio controls preload="none" src="${e.audioUrl}"></audio>` : ""}`;
    main.appendChild(card);
  }
}
render();

// Live search against the local Functions emulator (must be running:
// `firebase emulators:start --only functions` in the project root).
const EMULATOR_URL = "http://127.0.0.1:5001/locast-e3f87/us-central1/discover";
document.getElementById("search").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = document.getElementById("placeInput");
  const btn = document.getElementById("searchBtn");
  const status = document.getElementById("status");
  const place = input.value.trim();
  if (!place) return;
  input.disabled = btn.disabled = true;
  status.className = "";
  status.textContent = "foraging… usually 15–35 s";
  try {
    const res = await fetch(EMULATOR_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: { place } }),
    });
    const body = await res.json();
    if (!res.ok || body.error) {
      const msg = body.error?.message || `HTTP ${res.status}`;
      throw new Error(msg === "INTERNAL"
        ? "INTERNAL — likely a Gemini free-tier blip (auto-retries already happened); try once more"
        : msg);
    }
    const d = body.result;
    DATA.places[d.place] = d;
    if (!DATA.order.includes(d.place)) DATA.order.push(d.place);
    if (!DATA.notes[d.place]) DATA.notes[d.place] = "Live result from the local emulator — not part of the saved snapshot.";
    activePlace = d.place;
    status.textContent = "";
    input.value = "";
    render();
  } catch (err) {
    status.className = "err";
    status.textContent = "✗ " + err.message +
      (err instanceof TypeError ? " — is the Functions emulator running?" : "");
  } finally {
    input.disabled = btn.disabled = false;
  }
});
</script>
</body>
</html>
"""

out = HERE / "report.html"
out.write_text(html.replace("__PAYLOAD__", json.dumps(payload, ensure_ascii=False)), encoding="utf-8")
print(f"wrote {out} ({out.stat().st_size // 1024} KB, {len(places)} places)")

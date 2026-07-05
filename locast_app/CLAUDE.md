# CLAUDE.md — Locast

## Project overview

**Locast** is a podcast discovery + journey playlist PWA. Two core features:

1. **Discover deck** — swipeable Tinder-style deck of ~10 podcast episodes about a chosen location (or auto-detected current location with variable radius).
2. **Journey playlist** — given origin + destination, build an ordered playlist of episodes about the destination (primarily) and the broader region, sized to overshoot the journey duration by 50%+.

Built for personal use first, with architecture choices that allow commercial scaling.

---

## Phase 0: thin-slice (START HERE)

Before building any of the full architecture below, build the smallest possible end-to-end version to validate the core relevance pipeline. **Do not implement the swipe deck, journey playlist, offline download, IndexedDB cache, auth, or telemetry until Phase 0 produces good results.**

### Phase 0 goals

- One Cloud Function: `discover(place)` that returns 10 ranked podcast episodes about `place`.
- One React page: input box → button → plain list of results (title, show name, scores, one-sentence justification, native `<audio>` play button).
- Run for `Carcassonne` and visually judge: are these episodes actually good? If yes, proceed to Phase 1. If no, iterate on scoring prompt and candidate query until they are.

### Phase 0 implementation

1. **Firebase project** with Functions, Firestore, Hosting.
2. **`discover` Cloud Function** (Node + TypeScript — chosen for cleaner SDK ergonomics and single-language stack with the frontend):
   - Take `place` string as input.
   - Query iTunes Search for ~30 candidate episodes mentioning the place, plus expansion terms. Expansions are generated per-place by a small Gemini call (`expandPlace` in `scoringService`) — country suffix, region, landmarks/alternate names — because bare ambiguous place names return garbage pools (see RESUME.md Gotcha #13). Carcassonne keeps a hardcoded override (Aude, Languedoc, Cathar) so scoring-prompt iteration stays deterministic.
   - Send all 30 to Gemini 2.5 Flash in a single call. The two-stage pre-filter is unnecessary at this scale — Flash's free tier handles 30 candidates trivially, and a single call gives us raw judgments to tune the prompt against.
   - Use Gemini's native `responseSchema` to enforce a JSON array with `relevance` (0–1), `quality_signal` (0–1), and a one-sentence `justification` per candidate. No prompt-level "return JSON, no prose" hedging needed.
   - Return top 10 by combined score, with all fields.
   - Firestore caching deferred — during Phase 0 we want every call to re-score so prompt changes show up immediately. Add caching once the prompt is stable.
3. **React + Vite + TypeScript + Tailwind page**: input box, button, results list. No styling effort beyond legibility. No swipe, no audio download, no playlist.
4. **Manually inspect** the Carcassonne results. Iterate the scoring prompt until the top 10 feel right. This iteration loop is the most important work in the whole project.

### Phase 0 explicitly does not include

- Swipe deck UI
- Journey playlist endpoint
- IndexedDB caching or offline downloads
- MediaSession / background audio
- Geolocation / radius search
- Skip telemetry
- Place hierarchy fallback
- Cheap pre-filter stage (deferred — see "Future option" under Relevance pipeline)

---

## Tech stack

- **Frontend**: React + Vite + TypeScript + Tailwind, deployed as a PWA via Firebase Hosting. Wrap with Capacitor for Android/iOS app store distribution post-MVP.
- **Backend**: Firebase Cloud Functions (Node + TypeScript). Owns the LLM pipeline.
- **Database**: Firestore for shared score cache and cached podcast-catalogue data.
- **Client storage**: IndexedDB for episode metadata cache and downloaded audio blobs (from Phase 1 onward).
- **Audio**: HTML5 `<audio>` + MediaSession API for background playback, lock-screen controls, notification actions. Stream from original RSS enclosure URL, or play from IndexedDB blob if downloaded.
- **Podcast data source**: Apple iTunes Search API (`https://itunes.apple.com/search?term=…&entity=podcastEpisode`). Free, no auth, no signup. Soft rate limit ~20 req/min. Chosen over Podcast Index because PI's `/search/byterm` returns *feeds* (whole podcasts), not episodes — wrong shape for "find episodes about a place." iTunes does episode-level free-text search natively.
- **LLM**: Google Gemini via AI Studio (`gemini-2.5-flash`). Chosen over Anthropic Claude because Locast is a personal project and the user's Claude access is owned by their employer. Flash's free tier (~15 RPM, ~1500 req/day) is generous for personal-use scale, and native `responseSchema` enforcement gives guaranteed-shape JSON output. A cheap pre-filter stage (e.g. a quick Flash-Lite or local pass) is documented as a future option if we hit free-tier ceilings, run into commercial-scale traffic, or migrate providers — but it's deferred until that pressure exists.
- **Maps / geocoding**: start with Nominatim (OSM) for personal-use volume; Mapbox if needed later.

### Why Firebase and not FastAPI + Postgres

Firebase gets us to a working pipeline much faster: Functions, Firestore, Hosting, and auth in one place with no infra setup. Trade-offs are vendor lock-in and surprise pricing at scale, but neither matters for validation. If Locast proves out and traffic justifies it, migrating Functions → FastAPI containers and Firestore → Postgres is annoying but not catastrophic. The scoring logic is just functions and stays portable as long as it's isolated in its own module.

### Why Gemini and not Anthropic Claude

Locast is a personal project. The user's Anthropic API access is owned by Lumen (their employer), so using those credentials for personal code is inappropriate. Gemini AI Studio's free tier is generous enough that personal-use iteration costs nothing, and Flash's quality on relevance/quality classification tasks is competitive with Sonnet. If we ever want to A/B against Claude, or commercial scale changes the calculus, the swap is a single-file change inside `scoringService` — the whole point of the module is to be the only place that knows which LLM provider we use.

---

## Architecture (Phase 1+)

### Relevance pipeline

For any location query (single point with radius, or journey origin/destination):

1. **Candidate generation** (wide net, recall > precision)
   - Query iTunes Search for episodes mentioning the place name plus expanded geographic terms (nearby towns, region, country, well-known descriptors — e.g. Carcassonne → Aude, Languedoc, Cathar country). Expansions come from a small Gemini call per place (already built in Phase 0); Phase 1 may additionally derive them from the place hierarchy and should cache them in Firestore alongside scores.
   - Disambiguation matters as much as breadth: the place name with its country appended is the single most valuable query for ambiguous names (Wellington alone matched a podcast host's surname and returned zero NZ content).
   - Cast a deliberately wide net. Strict filtering happens downstream.

2. **Scoring** (Gemini 2.5 Flash)
   - Score each candidate on two axes, returning JSON enforced by Gemini's `responseSchema`:
     - `relevance` (0–1): is this episode substantively *about* the place, not just mentioning it?
     - `quality_signal` (0–1): does the description, length, and show context suggest production quality?
   - Both axes must clear threshold (~0.7) to land in the deck.
   - Include a one-sentence justification per candidate.

3. **Cache** the result in Firestore keyed by `(place_normalized, episode_id, model_version)`. Place→episode rankings are universal across users and don't change — shared caching is the primary cost-control mechanism. (Phase 0 skips this so prompt-tuning iterations show up immediately.)

#### Future option: cheap pre-filter stage

If we ever migrate off Gemini Flash, hit free-tier ceilings, or commercial-scale traffic changes the cost calculus, insert a cheap pre-filter ahead of strict scoring:
- Knock out obvious junk: off-topic, low-effort descriptions, wrong language (unless user permits).
- Keep candidates that pass a basic relevance + quality smell test.
- Implementations: a fast/cheap model (Flash-Lite, Haiku, etc.), simple heuristics on description length/keyword presence, or a small local classifier.

Not needed today. Documented so it isn't reinvented from scratch later.

### Playlist building (journey feature)

- Inputs: origin, destination, estimated duration (minutes).
- Run candidate generation primarily for destination, secondarily for broader region/country.
- Score and filter as above.
- Sort: destination-relevance descending. No knapsack solving.
- Fill: take ranked episodes in order until total duration ≥ `journey_duration × 1.5`. Stop.
- Order in playlist: destination-heavy at front (fresh attention), broader region/country toward end (background-listening tier).
- **No per-waypoint timing in v1.** Destination focus only.

### Fallback for sparse pools

Strict relevance + small places can produce an empty deck. Handle gracefully:

- Climb the geographic hierarchy: place → district → region → country.
- Auto-widen radius if no results at the requested radius.
- Be honest in the UI: "No episodes about Ashburton specifically — here are 10 about Canterbury."

---

## Data model (Firestore collections)

- `places/{placeId}` — normalized place record with hierarchy (town, district, region, country) and lat/lng.
- `shows/{showId}` — cached podcast/show metadata from the catalogue (iTunes `collectionId` for now).
- `episodes/{episodeId}` — cached episode data: title, description, duration_seconds, audio_url, show_id, published_at, language.
- `scores/{placeId}_{episodeId}` — `{relevance, quality_signal, justification, scored_at, model_version}`. Composite document ID for cheap lookups.
- `episodePlaceTags/{episodeId}_{placeId}` — optional secondary records tagging episodes by scope (town / region / country / topic-with-place-mention) to support the fallback hierarchy.
- `users/{userId}` — minimal for v1 (anonymous device ID is fine).
- `skipEvents/{eventId}` — `{userId, episodeId, placeContext, positionSeconds, skippedAt}`.

---

## Cloud Functions (v1)

- `discover` — input `{place}` or `{lat, lng, radiusKm}` → 10 ranked episodes.
- `journey` — input `{from, to, durationMinutes}` → ordered playlist.
- `logSkip` — input `{episodeId, placeContext, positionSeconds}` → write to `skipEvents`.
- `getEpisode` — input `{episodeId}` → full episode metadata including stream URL.

HTTPS callable functions are fine. No need for full REST semantics in v1.

---

## Conventions

- TypeScript strict mode everywhere — frontend and Cloud Functions. No `any` without a comment justifying it. Zod for I/O shapes at the function boundary.
- All LLM calls go through a single `scoringService` module — never scattered across handlers. Makes model and provider swaps a single-point change. Today that's Gemini; tomorrow it could be anything.
- All podcast-catalogue calls go through a single client module (currently `podcastIndexClient.ts` despite the misleading name — content is iTunes Search; rename pending) with rate limiting and response caching.
- Cache aggressively (from Phase 1 onward). Default pattern: "check Firestore → return if present → otherwise compute, store, return." Only re-score on explicit invalidation (model version bump, manual override).
- Log every LLM call: input, output, model, token counts, latency. Cost transparency is critical for moving toward commercial scale.
- Model strings live in config / environment, not in handlers. Pin the current Gemini model via env var (`GEMINI_MODEL=gemini-2.5-flash`) so model swaps don't require code changes.
- Keep the scoring logic free of Firebase-specific imports — pure functions taking inputs and returning outputs, called from the Function handler. Preserves portability if we later migrate off Firebase.

---

## Do NOT

- Do not call the LLM (Gemini today, anything else tomorrow) from the client. Ever. The pipeline lives in Cloud Functions, both to keep API keys secret and to let scoring caching work across users.
- Do not re-host, transcode, or modify podcast audio. Play the original RSS enclosure URL. Offline download = caching the original file unmodified in IndexedDB. Anything else risks ToS issues.
- Do not build smart-sequencing / waypoint-timing in v1. Destination-focused playlist only.
- Do not implement social features, sharing, or user accounts beyond anonymous skip telemetry in v1.
- Do not over-engineer the swipe deck. A standard touch/drag library is fine. Product value is in the ranking, not the swipe animation.
- Do not skip Phase 0. Building UI before validating that the scoring produces good top-10 results means rebuilding the UI when the scoring shape changes.

---

## v1 scope (MVP, after Phase 0)

- Location discovery deck (10 episodes for a chosen place).
- Journey playlist (Toulouse → Carcassonne as MVP test journey).
- Offline download of episodes within a built playlist.
- Background audio with MediaSession.
- Skip event logging (no UI for it yet — pure data collection).

## Out of scope (v2+)

- Per-waypoint timed sequencing ("this Limoux episode plays at the 45-min mark").
- Smart route suggestions optimized for podcast availability.
- Native app store distribution (Capacitor wrap).
- User accounts with subscriptions / library beyond anonymous skip telemetry.
- Social / sharing features.
- Non-English podcast support — out of scope for v1, but keep `language` on the episode model so v2 can opt in.

---

## MVP test

**Journey**: Toulouse → Carcassonne (~1 hour drive, southern France).

Success criteria:

- Discover deck for Carcassonne returns 10 episodes, all strictly about Carcassonne, Cathar country, the Aude, or Languedoc with a clear connection to the destination.
- Journey playlist totals ≥ 90 minutes (1 hr × 1.5), destination-weighted, with a couple of regional-context episodes mixed in toward the end.
- All episodes playable offline after download.
- Skip behaviour during the real drive is logged correctly.

---

## External services

- **Apple iTunes Search API**: https://itunes.apple.com/search — free, no auth, no signup, episode-level free-text search via `entity=podcastEpisode`.
- **Google AI Studio (Gemini)**: https://aistudio.google.com/apikey — free tier covers personal use. Model pinned in env config (`GEMINI_MODEL`); do not hardcode model strings in handlers. Use a personal Google account, not the Lumen one.
- **Nominatim (OSM)**: geocoding + journey duration. Free but rate-limited and requires a real User-Agent. Upgrade to Mapbox if personal-use volume justifies the cost.

---

## Open questions to resolve during build

- Exact scoring prompt wording for `relevance` + `quality_signal`. Iterate against real Carcassonne results in Phase 0 until the top 10 feel right.
- Strict relevance threshold tuning. Start at 0.7, adjust based on MVP test pool size.
- Score blend weighting. Currently `0.7 × relevance + 0.3 × quality_signal` in `discover.ts`. Known failure (2026-06-13): an additive blend can't bury high-relevance junk — a sleep story at rel 0.9 / q 0.2 still ranks #6. Candidate fixes: the "both axes ≥ 0.7" gate, a multiplicative blend, or a quality hard floor.
- Whether to surface the LLM's justification text on the swipe card or hide it. UX call to make once there's something to swipe.
- Whether Gemini Flash holds up at v1 traffic, or whether we need to migrate to a paid Gemini Pro tier / a different provider for commercial scale.
- How to handle fringe / paranormal / woo-woo shows (Psychic Teachers, "did the Cathars guard the Holy Grail?", etc.). They're topic-adjacent and can be entertaining, but aren't informational. Options: penalise via quality_signal, surface them in a separate "entertainment" lane, or accept them as-is. **Revisit during Phase 0 iteration** — flagged by user 2026-05-17.
- How to disambiguate ambiguous place names (Argyle → Scotland? Texas? New York?). The LLM expansion picks one interpretation but the scorer accepts episodes about any of them. Phase 1 answer is likely geocode-first via Nominatim, feeding place + country into both expansion and scoring.
- Whether to filter by `language` upstream (data-source / heuristic) or downstream (LLM prompt). Currently downstream — prompt instructs Gemini to set relevance to 0 for non-English content. Works for now but moves cost; revisit if language detection becomes a hot path.

**Resolved:**
- Cloud Functions runtime: **Node + TypeScript** (resolved during Phase 0 scaffolding — single-language stack with the frontend, cleaner SDK ergonomics, Zod for I/O).
- LLM provider: **Gemini 2.5 Flash** via Google AI Studio free tier (resolved during Phase 0 scaffolding — Lumen-owned Anthropic access is inappropriate for a personal project; Flash's quality on classification is competitive with Sonnet).
- Podcast catalogue: **Apple iTunes Search API** (resolved during Phase 0 — Podcast Index's `/search/byterm` returns feeds not episodes, wrong shape for our use case; iTunes does episode-level free-text search natively, no auth, no signup).
- Gemini thinking mode: **off** (`thinkingBudget: 0`; resolved 2026-06-13 by A/B on an identical 28-candidate pool — 3.4× faster, top-10 overlap 9/10, meaningful top-7 identical; `GEMINI_THINKING=on` env var re-enables for future re-tests).

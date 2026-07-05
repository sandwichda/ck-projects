# Locast — resume notes (Phase 0, updated 2026-06-13)

Read `CLAUDE.md` for the product/architecture spec. This file is the **current build state**, the **gotchas we already hit**, and the **iteration backlog**. Aim: a new chat can pick up cold and continue without re-discovering anything.

---

## Status

Phase 0 end-to-end pipeline works **and generalises beyond Carcassonne**:

1. A small Gemini call (`expandPlace` in `scoringService.ts`) generates 3–4 disambiguating search terms for any place (country suffix, region, landmarks/alternate names). Carcassonne keeps a hardcoded override so prompt iteration stays deterministic.
2. iTunes Search returns ~30 candidates across the bare term + expansion queries.
3. Gemini 2.5 Flash scores each on `relevance` + `quality_signal` with a one-sentence justification (single call, thinking off, `responseSchema`-enforced JSON, retry-with-backoff on transient 503/429).
4. Sorted by combined score (`0.7 × relevance + 0.3 × quality_signal`), rendered as a list with native `<audio>` players.

**Verified 2026-06-13** against `Carcassonne` (English-only rule ✓, sleep-aid penalty ✓) and `Wellington` (LLM expansion rescued an unusable candidate pool — see Gotcha #13). End-to-end latency ~13–17 s including the expansion call. The previous session's `internal` error was diagnosed: Gemini free-tier 503 "high demand" transient (Gotcha #11), now auto-retried.

**DEPLOYED LIVE** at https://locast-e3f87.web.app (Blaze plan, key rotated). First-deploy IAM walls fixed — see Gotcha #12.

## v1 UI built (2026-06-13) — the app is no longer Phase-0 thin-slice

The frontend was restructured from a single `App.tsx` into a proper component tree. **This is now a real podcast app**, beyond the original Phase-0 spec. Built at CK's request after the relevance engine was validated + deployed.

Architecture (all under `web/src/`):
- `context/LibraryContext.tsx` — persisted *data* (localStorage): recent searches (max 5), playlists, playback progress, episode-metadata cache, derived `continueListening`. `lib/storage.ts` = namespaced localStorage helpers.
- `player/PlayerContext.tsx` — global audio engine: one `<audio>` element, queue + auto-advance, resume-position, playback speed, sleep timer, MediaSession (lock-screen/car controls). **Two contexts on purpose**: `usePlayer()` (track/queue/playing — changes rarely) vs `usePlayerClock()` (position/duration — ticks 4×/s) so big card lists don't re-render every tick. Reads/writes progress through the Library.
- `components/` — `EpisodeCard` (play/add/expandable-desc/progress bar), `MiniPlayer` (collapsed bar + expanded full player w/ scrubber, skip ±15/30, speed, sleep, up-next), `AddToPlaylistSheet` (bottom sheet, toggle in/out, create inline), `BottomNav` (Discover/Playlists tabs).
- `views/` — `DiscoverView` (search + recent chips + continue-listening shelf + results), `PlaylistsView` (list + detail w/ play-all/remove/delete).
- `App.tsx` = flex-col shell (content / mini-player / bottom nav). `main.tsx` wraps `LibraryProvider > PlayerProvider > App`.

Features delivered: recent searches, manual playlists + add-any-episode, persistent mini-player + queue + auto-advance, MediaSession background/lock-screen audio, resume playback position, playback speed (1–2×), sleep timer (15/30/45), continue-listening shelf, expandable descriptions.

**v1.1 additions (2026-06-13, second pass):**
- **Client-side results cache** (`LibraryContext`: `getCachedResult`/`setCachedResult`, key = normalized place, 14-day TTL, 30-entry cap, localStorage `resultsCache`). DiscoverView checks it before calling `discover` — so recent-search chips and repeat searches return **instantly + free** (no Gemini call). Was the fix for "clicking a saved search just re-runs it." A **↻ Refresh** button (shown under every result, labelled "cached result · Refresh" on a cache hit) forces a fresh run + re-cache.
- **Swipe deck** (`components/SwipeDeck.tsx`) — hand-rolled drag physics (pointer events + CSS transform/rotate, no gesture dependency). **Right = add to queue, Left = skip, Tap = details.** Buttons mirror the gestures for non-touch. Deck/list **toggle** at the top of results (deck is default; list kept for score-scanning). `player.enqueue(ep)` (new) appends to the queue, or starts playback if idle.
- **EpisodeDetailSheet** (`components/EpisodeDetailSheet.tsx`) — opened by tapping a deck card; full untruncated description + Play now / Add to queue / ＋ Playlist.

Cost note (asked 2026-06-13): measured ~7.7k input + ~2.25k output tokens/search ≈ **$0.008/search** on Gemini 2.5 Flash paid rates (~120 searches/$). The cache drops repeat searches to $0. Free-tier vs paid depends on whether the AI-Studio key's project has billing enabled — see chat. Functions/Hosting stay within GCP always-free tiers.

**NOTE — diverges from CLAUDE.md spec**: original spec described a swipe deck + auto-generated *journey* playlist (origin→destination). CK chose manual user-curated playlists + a list UI instead. The `journey` function and swipe deck are NOT built. CLAUDE.md should be reconciled to match this direction at some point.

**Status: built, typecheck + prod build clean, running locally for CK to test. NOT redeployed** — CK explicitly wants to test the local version first before any deploy. To ship it later: `cd web && npm run build` then `firebase deploy --only hosting` (functions unchanged).

---

## Run it

Two terminals (no deploy yet — emulator only):

```powershell
# Terminal 1 — Functions emulator (project root)
cd "c:\Users\conor.keena_lumen\Documents\VS Code\CK projects\locast_app"
firebase emulators:start --only functions

# Terminal 2 — Vite dev server (web/)
cd "c:\Users\conor.keena_lumen\Documents\VS Code\CK projects\locast_app\web"
npm run dev
```

Then open <http://localhost:5173/>. Type a place, hit Discover. (The dev build talks to the emulator via `window.location.hostname:5001`, so the same URL works from a phone on the same Wi-Fi if you run `npm run dev -- --host` and start the emulator with host `0.0.0.0`.)

---

## Stack snapshot

- **Frontend**: React 19 + Vite 6 + TS strict + Tailwind v4 at `web/`. PWA deploy to Firebase Hosting later.
- **Backend**: Firebase Cloud Functions v2 (Node 22, TS strict) at `functions/`. Zod for I/O.
- **LLM**: Gemini 2.5 Flash via Google AI Studio free tier (NOT Anthropic — that's Lumen-owned). Single point of contact: `functions/src/scoringService.ts`.
- **Podcast catalogue**: Apple iTunes Search API (NOT Podcast Index — see Gotcha #2). Single point of contact: `functions/src/podcastIndexClient.ts` (file misnamed, see Cleanup #1).
- **Firebase project**: `locast-e3f87`, on personal Gmail. Emulator-only so far; Blaze billing not yet needed.

---

## Code that's clean and worth keeping

All Phase 0 scaffolding is small and worth keeping as-is unless cosmetic-debt section says otherwise:

| File | Purpose |
|------|---------|
| `functions/src/index.ts` | Function exports |
| `functions/src/discover.ts` | Orchestration: fan-out queries → score → rank → return |
| `functions/src/podcastIndexClient.ts` | iTunes Search wrapper. Filename misleading — content is iTunes |
| `functions/src/scoringService.ts` | Sole place that talks to Gemini. `responseSchema` enforces JSON; `thinkingBudget: 0` for speed |
| `functions/src/types.ts` | Episode + score shapes. `PodcastIndexEpisode` type name is misleading (kept for diff minimality) |
| `web/src/App.tsx` | Phase 0 UI — input → results list with native audio + scores + justifications. Cottage-core styling (CK request 2026-06-13): warm cream/sage/clay palette, Cormorant Garamond + Karla. Theme tokens live in `web/src/index.css` (`@theme`, Tailwind v4 CSS-first); fonts loaded in `web/index.html`. `report.html` matches the same palette |
| `web/src/firebase.ts` | Firebase client init + emulator wiring. **`projectId` MUST match `.firebaserc`** (was a bug) |
| `web/src/types.ts` | Frontend types — mirrors function response shape |
| `firebase.json` | Emulator + Hosting config |
| `functions/.env.example` | Secret template (note: PODCAST_INDEX_* lines are dead code now) |

Phase 0 tooling (scratch-adjacent, keep while iterating):

| File | Purpose |
|------|---------|
| `build_report.py` | Regenerates `report.html` from `report_data/*.json` (saved discover responses) — ranked cards, audio players, live blend switcher (additive / multiplicative / gated) |
| `report.html` | The generated report — open directly in a browser, no server needed. Also has a **live search box** that calls the local Functions emulator directly (CORS to `file://` origin verified working), so any place can be tried without the Vite app. `discover` returns `expansionTerms` in its response so the report/app can show what was searched |
| `functions/ab_thinking.js` | Re-runnable thinking on/off A/B on an identical candidate pool |

---

## Gotchas we already hit (don't repeat)

1. **`projectId` in `web/src/firebase.ts` must match `.firebaserc`.** Mismatch surfaces in the browser as a CORS error — but the real cause is a 404 from the emulator (no function exists at that project path), and 404 responses don't carry CORS headers. Misleading symptom.

2. **Podcast Index `/search/byterm` returns FEEDS (podcasts), not episodes.** PI has no episode-level free-text search across all-time history — they're feed-centric. iTunes Search (`https://itunes.apple.com/search?term=…&entity=podcastEpisode&limit=30`) is the right tool: free, no auth, no signup, episode-level free-text, returns ~30 hits per call. We use iTunes Search now.

3. **Podcast Index also blocks signups from free email providers** (Gmail/Outlook). If we ever swap back to PI, expect that hurdle — used Lumen email last time as a compromise.

4. **Gemini 2.5 enables `thinking` by default**, adding ~25–30 s of latency for classification tasks where reasoning doesn't measurably help. Disabled in `scoringService.ts` with `thinkingConfig: { thinkingBudget: 0 }`. **The quality A/B (on vs off) is NOT YET complete** — see Pending.

5. **Use Gemini's `responseSchema`** for structured JSON output. Far more reliable than instructing "respond with JSON, no prose" in the prompt — schema is enforced server-side.

6. **Firebase Functions emulator only loads `.env` at startup.** After editing `functions/.env`, you must Ctrl+C and re-run `firebase emulators:start`. Hot-reload of code is fine, but not env vars.

7. **Hand-pasted secrets are error-prone.** The Podcast Index secret arrived 1 char short on first paste. Defensive measures already in place: `.trim()` on env reads, length log on first call. If a new API claims a specific key/secret length, log it once.

8. **`MetadataLookupWarning` at emulator startup is benign** — Google auth library probing for GCP metadata service that doesn't exist on a dev machine. Ignore.

9. **iTunes Search rate limit** is a soft ~20 req/min. Plenty for personal use. No User-Agent restriction.

10. **Don't paste API keys into chat.** They land in the transcript permanently. Paste straight into `functions/.env` instead. (Both Gemini and PI keys ended up in the previous chat's transcript anyway — see Cleanup #4.)

11. **Gemini free tier intermittently returns 503 UNAVAILABLE ("this model is currently experiencing high demand").** This was the mystery `internal` error from the first session — the callable wrapper swallows the cause; the real error is only visible in the emulator log. Transient: a retry ~10 s later succeeded. `scoringService.ts` now wraps all Gemini calls in `withRetry` (backoff 2 s / 5 s / 10 s on 503 and 429). If you see `internal` in the browser, check the emulator log before suspecting our code.

12. **First production deploy hit two IAM walls on this new project (2026-06-13).** (a) Cloud Build failed with "missing permission on the build service account" — new projects no longer auto-grant the default compute SA (`663887940549-compute@developer.gserviceaccount.com`) the Cloud Build role; fixed by granting `roles/cloudbuild.builds.builder` in IAM console. (b) The half-failed first deploy created the `discover` Cloud Run service **without the `allUsers → run.invoker` binding**, so every call returned a bare 403 (surfaced as `internal` in the app — same misleading symptom family as Gotcha #1). Redeploying with `invoker: 'public'` declared in the `onCall` options did NOT fix it; the console toggle did (Cloud Run → service → Security → "Allow unauthenticated invocations"). **Expect to repeat fix (b) for every new function** (`journey`, `logSkip`, …) unless the first deploy of each goes cleanly.

13. **Bare place names are unusable iTunes queries when ambiguous.** `Wellington` returned 25/29 episodes of *The Flop House* (a movie-review show — co-host's surname is Stuart **Wellington**), zero NZ content. Gemini correctly scored them all relevance 0.1, but garbage in → garbage out. Generic suffixes (`Wellington history`, `Wellington travel`) don't fix it; a disambiguated query (`Wellington New Zealand`) returns an excellent pool. Hence `expandPlace` — the LLM generates the disambiguation terms per place.

---

## Prompt iteration notes

### Carcassonne (verified 2026-06-13, thinking off, current prompt)

- ✅ **English-only rule works**: all 9 French candidates (including the old #1, plus a flood of "100% Radio les infos de l'Aude" daily news) score relevance 0 and sit at the bottom.
- ✅ **Sleep-aid penalty works**: Sleep Cove scored quality exactly 0.2; a second sleep-documentary episode also got 0.2.
- ⚠️ **But Sleep Cove still ranks #6** (combined 0.69) because relevance 0.9 × 0.7 weight carries it. The 0.7/0.3 blend can't bury high-relevance junk. Fix candidates: the Phase 1 "both axes ≥ 0.7" gate would cull it, or blend multiplicatively. Feeds Pending #3.
- ✅ Top-5: Earful Tower, Rick Steves, Viollet-le-Duc, The Rest Is History (Cathars) — genuinely good.
- ⚠️ Psychic Teachers "Did the Cathars Guard the Holy Grail?" at #5 (0.70/0.70) — the fringe-content open question remains.
- ✅ Board-game-Carcassonne episodes correctly scored relevance 0.1. Beast of Gévaudan correctly 0.3.
- Rankings are stable across runs (temperature 0).

### Wellington (verified 2026-06-13)

- Pre-expansion: catastrophic candidate pool (Gotcha #12), nothing relevant to score.
- Post-expansion (`expandPlace` chose: Wellington New Zealand, Te Whanganui-a-Tara, Wellington Wairarapa, Beehive Parliament): top-10 is genuinely good — 80 Days, Hometown Ghost Stories, RNZ Checkpoint, Chapman Study Abroad, Wellington Mornings. Scoring prompt itself generalised with no changes.

---

## PWA / field-test state (added 2026-06-13)

The web app is now an installable PWA, mobile-optimised:

- `web/public/manifest.webmanifest` — standalone display, sage theme `#66805a`, cream background.
- `web/public/sw.js` — service worker: network-first navigations with offline shell fallback, stale-while-revalidate for same-origin assets. **Deliberately does NOT touch cross-origin requests** — podcast audio uses range requests and must stream untouched; offline episodes are Phase 1 (IndexedDB). Bump `CACHE_VERSION` when changing caching logic.
- `web/make_icons.py` — regenerates all icons (daisy on sage, Pillow). Outputs icon-192/512, maskable-512, apple-touch-icon.
- SW registers in `main.tsx` **prod builds only** (in dev it fights Vite).
- `web/src/firebase.ts` emulator host is now `window.location.hostname` (not hardcoded 127.0.0.1) so a phone on the same Wi-Fi can use the dev stack: `npm run dev -- --host`, emulator with host `0.0.0.0`, phone opens `http://<laptop-ip>:5173`. Note: PWA install/SW require HTTPS or localhost — LAN-IP HTTP tests the UI but not installability.
- Mobile pass: 16px input (no iOS focus-zoom), `type=search` + `enterKeyHint`, bigger touch targets, safe-area bottom padding, tighter paddings under `sm:`.

**Real field test requires deploying** (phone in the field can't reach the emulator):
1. Rotate the Gemini key first (Cleanup #4 — old key is in a chat transcript). New key → `functions/.env`.
2. Upgrade `locast-e3f87` to Blaze (required for Functions v2; free allowances still apply — set a budget alert).
3. `firebase deploy` from project root (deploys functions + hosting; the CLI uploads `functions/.env` for v2). App lands at `https://locast-e3f87.web.app`.
4. On the phone: open the URL → browser menu → "Add to Home Screen" / "Install app".
5. Real Firebase web-app credentials (apiKey/appId from console → Project settings → Your apps) should replace the `phase0-local` placeholders in `web/src/firebase.ts` — callable functions work without them in practice, but do it before adding any other Firebase product.

---

## Pending (next chat starts here)

> **`BACKLOG.md` is now the canonical forward list** (themed + prioritised). CK is testing the
> live app for ~2 weeks (from 2026-06-13). Top active decision: **A1** (swipe-right → place
> playlist vs queue) and **B1** (score blend). The items below are kept for continuity but
> BACKLOG.md supersedes them. (A1 done 2026-06-13: swipe-right now curates a place playlist,
> not the queue.)

1. **Score-blend tuning — now has a concrete failure case.** Sleep Cove (rel 0.9, q 0.2) still ranks #6 under `0.7r + 0.3q`. Options: (a) implement the CLAUDE.md Phase 1 gate (both axes ≥ 0.7) now, (b) multiplicative blend (`r × q` or `r^0.7 × q^0.3`), (c) keep additive but hard-floor quality. Decide with CK after eyeballing in the browser.

2. **Fringe / paranormal content policy.** Psychic Teachers at #5 for Carcassonne (0.70/0.70). Options: penalise via quality_signal, separate "entertainment" lane, or accept. Open in `CLAUDE.md`.

3. **Ambiguous-place disambiguation (new, from Argyle test).** `Argyle` → Gemini expanded to Argyll, Scotland, but the scored pool happily mixes Argyle TX church sermons and an Argyle NY brewery, all scoring rel ≥ 0.8 against "their" Argyle. The scorer can't know which place the user meant. Phase 1 answer is geocode-first (Nominatim → place + country fed to both expansion and scoring prompts); for Phase 0, just be aware that ambiguous test inputs give mixed pools.

4. **More generalisation tests.** Somewhere non-Western; somewhere genuinely tiny with a sparse pool (Argyle turned out *ambiguous*, not sparse — the hierarchy-fallback case is still unexercised).

5. **Browser sanity check.** All verification so far is via direct HTTP calls + `report.html`; CK hasn't clicked through the actual Vite UI since the prompt/expansion/cottage-core/PWA changes. Production build compiles and `vite preview` serves the manifest + SW correctly, but install-to-home-screen and the standalone display mode are untested on a real phone.

**Resolved 2026-06-13 — thinking-off A/B (was Pending #2).** Same 28-candidate Carcassonne pool scored both ways (`functions/ab_thinking.js`): off = 11.3 s, on = 38.7 s; top-10 overlap 9/10; meaningful top-7 identical. Only divergence: thinking-on zeroes the CatharSIS therapy podcasts where off gives 0.1–0.2 — both well outside the top-10. **Keep thinking off.** `GEMINI_THINKING=on` env var re-enables it if we ever want to re-test.

---

## Cleanup debt (no rush, but flag it)

1. Rename `functions/src/podcastIndexClient.ts` → `podcastSearchClient.ts`. Update the import in `discover.ts`.
2. Rename `PodcastIndexEpisode` type → `PodcastEpisode` in `functions/src/types.ts`. Update callers in `podcastIndexClient.ts` and `discover.ts`.
3. Remove `PODCAST_INDEX_KEY` / `PODCAST_INDEX_SECRET` from `functions/.env` and `.env.example` (dead since the iTunes switch).
4. **Rotate the Gemini API key before any public deploy.** The key currently in `.env` was pasted into the previous chat and lives in the transcript.
5. Revert `discover.ts` to `.slice(0, 10)` (top-10 only) once the prompt is stable — currently returns all candidates for Phase 0 iteration visibility.
6. Remove the `_loggedKeyShape` / length-logging diagnostic in `podcastIndexClient.ts` if it's still there after the iTunes rewrite (probably not — the diagnostic was on the old PI client).

---

## Phase 1+ work (do NOT start until Phase 0 rankings feel right)

Per `CLAUDE.md`:

- Firestore caching of scores (keyed by `place_normalized × episode_id × model_version`)
- Place hierarchy fallback (town → district → region → country)
- Swipe-deck UI
- Journey playlist endpoint
- Offline download to IndexedDB
- MediaSession background audio
- Skip telemetry

---

## Secrets state

- `functions/.env` has the live Gemini API key.
- `PODCAST_INDEX_KEY` / `PODCAST_INDEX_SECRET` are present but dead code — safe to delete.
- Both Gemini and PI keys exist in the previous chat's transcript. Rotate before any public deploy.

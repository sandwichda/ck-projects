# Locast — backlog

The canonical forward list. `RESUME.md` = where we are now + gotchas; this = what's next.
Priority: **P1** soon / **P2** worth doing / **P3** someday. ⭐ = CK-flagged.

---

## A. Queue & playlists (CK's current focus)

- **A1 ✅ DONE (2026-06-13) — Swipe-right builds a place playlist, not the queue.**
  Swipe right now files the episode into a playlist auto-named after the search term
  (`addToPlaylistByName`, find-or-create by name, atomic/race-safe, de-dupes). **Pure
  curation, no autoplay** (CK's choice). Deck cue + flash show the playlist name. Queue
  is still fed by Play-all and list-view play; detail sheet keeps "Add to queue".
  Worth a feel-test over the fortnight: does the place playlist want a "Play all" shortcut
  surfaced right from the deck's end state? (candidate A6 if so.)
- **A2 P2 — Playlist episode reorder** (drag handles) + remove already exists.
- **A3 P2 — "Mark as played" / hide finished** from continue-listening; manual remove
  from the continue-listening shelf.
- **A4 P3 — Undo last swipe** in the deck (it's easy to mis-flick).
- **A5 P3 — De-dupe** when an episode is added to a playlist it's already in (UI feedback).

## B. Relevance quality

- **B1 ⭐ P1 — Score-blend decision.** Additive `0.7r+0.3q` lets a high-relevance sleep
  story rank top-10 (Sleep Cove, Carcassonne). Options in `report.html` blend switcher:
  gated (both ≥0.7) / multiplicative / quality hard-floor. Pick one, bake into `discover.ts`.
- **B2 ⭐ P2 — Fringe / paranormal policy.** Psychic Teachers etc. rank ~#5. Penalise via
  quality, separate "entertainment" lane, or accept. (Open in CLAUDE.md.)
- **B3 P2 — Ambiguous-place disambiguation.** "Argyle" → Scotland/Texas/NY all score high
  against "their" Argyle. Fix = geocode-first (Nominatim) feeding place+country into both
  expansion and scoring.
- **B4 P2 — Place-hierarchy fallback** for sparse pools: climb town→region→country, with an
  honest UI message ("No episodes about X specifically — here are some about Y").
- **B5 P3 — More generalisation tests:** somewhere non-Western, somewhere genuinely tiny.

## C. Backend / infra

- **C1 P1 — Real error codes in `discover`.** Gemini 503, the public-invoker 403, and genuine
  failures all surface as `internal` in the app — indistinguishable in the field. Wrap the
  pipeline in try/catch → `HttpsError` with useful code/message.
- **C2 P2 — Firestore shared cache** (the spec's server-side cache). Client cache is done and
  covers single-user; do this only if it ever goes multi-device / multi-user.
- **C3 P2 — App Check** for the public `discover` endpoint (abuse control if the URL leaks).
- **C4 P3 — Cleanup debt** (from RESUME): rename `podcastIndexClient.ts` → `podcastSearchClient.ts`;
  rename `PodcastIndexEpisode` type; remove any dead diagnostics.
- **C5 P3 — Surface running cost** — `discover` already logs tokens; could expose a usage/cost tally.

## D. Bigger features

- **D1 P2 — Offline download** (IndexedDB) — cache the original enclosure file unmodified
  (ToS: no re-host/transcode). High value for driving through no-signal areas.
- **D2 P2 — Journey playlist** (`journey` function): origin→destination, the original MVP
  feature. Reconcile with the manual-playlist direction we took — may be "auto-fill a place
  playlist" rather than a separate concept.
- **D3 P3 — Settings screen:** default playback speed, default sleep timer, "clear cache" button.

## E. Docs / housekeeping

- **E1 P1 — Reconcile CLAUDE.md spec.** It still describes a swipe deck + auto journey playlist
  as the plan; we shipped manual playlists + deck/list toggle + client cache. Update the spec so
  it matches reality (mark journey/swipe-curation decisions as resolved).
- **E2 P1 — Real-device PWA test.** Install-to-home-screen + standalone display verified by
  construction only; confirm on an actual phone during the test fortnight.

---

## Recently done (for context)
- ✅ Relevance engine validated (Carcassonne/Wellington/Toulouse/Queenstown/Mallow), deployed live.
- ✅ Cottage-core UI, installable PWA, mobile pass.
- ✅ v1 app: recent searches, manual playlists, persistent mini-player + queue + auto-advance,
  MediaSession, resume position, speed, sleep timer, continue-listening, expandable descriptions.
- ✅ Client-side results cache (14-day TTL + refresh) — fixes recent-search re-run.
- ✅ Swipe deck (deck/list toggle) + tap-for-details sheet.
- ✅ A1: swipe-right → place playlist (pure curation, find-or-create by search term).
- ✅ Thinking-off A/B (kept off); first-deploy IAM walls documented (RESUME Gotcha #12).

# Locast — Phase 0 setup

See `CLAUDE.md` for full project spec. This README covers **what you need to do once** before the code runs.

---

## Prerequisites you need to handle

These three keys / accounts are the only manual work. Everything else is scaffolded.

### 1. Firebase project

You don't have to install anything new — `firebase-tools` 15 is already on this machine.

1. Go to <https://console.firebase.google.com/> and sign in with your Google account.
2. Click **Add project** → name it `locast` (or `locast-prod`, your call). Disable Google Analytics for now.
3. Once created, copy the **Project ID** from the project settings.
4. Paste it into `.firebaserc`, replacing `REPLACE_WITH_FIREBASE_PROJECT_ID`.
5. Enable the services we'll use:
   - **Build → Firestore Database** → Create database → start in **Production mode** → pick `australia-southeast1` (Sydney) or `asia-southeast1`, whichever you prefer.
   - **Build → Functions** → Get started. Functions requires the **Blaze (pay-as-you-go)** plan — the free tier covers everything Phase 0 will do, but a card on file is needed. Add billing now.
   - **Build → Hosting** → Get started (no setup needed beyond clicking through).
6. From this folder, run `firebase login` (once) then `firebase use --add` and pick the project.

### 2. Gemini API key (Google AI Studio)

Phase 0 uses Gemini 2.5 Flash via the AI Studio free tier — generous enough for
personal iteration (~15 req/min, ~1500 req/day) and zero cost. Use a **personal**
Google account, not the Lumen one.

1. <https://aistudio.google.com/apikey> → sign in.
2. **Create API key** → pick a personal Google Cloud project (or let it create one).
3. Copy the key. We'll put it in `functions/.env` (gitignored) — see step 4 below.

If we ever outgrow Flash or want to A/B against Sonnet, the swap is a one-file change in `functions/src/scoringService.ts` — the whole point of the module is to be the only place that knows which LLM provider we use.

### 3. Podcast Index API key

1. <https://api.podcastindex.org/> → **Sign Up** with email.
2. Once verified, you'll get an **API Key** and **API Secret** (both required for signed requests).
3. Save both.

### 4. Drop the keys into `functions/.env`

Copy `functions/.env.example` to `functions/.env` and fill in the three values:

```
GEMINI_API_KEY=...
PODCAST_INDEX_KEY=...
PODCAST_INDEX_SECRET=...
```

Phase 0 runs locally against the Firebase **emulator**, so these env vars are read from this `.env` file. When we deploy later, we'll move them into Firebase Functions secrets (`firebase functions:secrets:set`).

---

## Running Phase 0 locally

After the prereqs above and `npm install` in both `web/` and `functions/`:

```powershell
# terminal 1 — Firebase emulator (Functions + Firestore + Hosting)
firebase emulators:start

# terminal 2 — Vite dev server for the React page
npm --prefix web run dev
```

Then open the URL Vite prints (usually <http://localhost:5173>) and type `Carcassonne` into the input box.

The Vite dev server proxies callable-function requests to the emulator on port 5001 — no CORS gymnastics needed.

---

## Project layout

```
locast_app/
  CLAUDE.md             ← project spec (source of truth)
  README.md             ← you are here
  firebase.json
  .firebaserc
  web/                  ← React + Vite + TS + Tailwind v4 PWA
  functions/            ← Firebase Cloud Functions (Node + TS)
    src/
      index.ts          ← function exports
      discover.ts       ← Phase 0 handler
      podcastIndexClient.ts
      scoringService.ts ← all Anthropic calls live here, nowhere else
      types.ts
```

Phase 0 ships just `discover`. Once the Carcassonne top-10 looks right, we add `journey`, `logSkip`, `getEpisode`, the swipe deck, offline downloads, and so on per `CLAUDE.md`.

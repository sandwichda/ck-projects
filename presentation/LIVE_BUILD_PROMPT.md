# The "build it live, reveal it at the end" bit

**How to run it:** At slide 3, paste the prompt below into a fresh chat, hit enter, and walk away. Don't touch it again. At slide 13, open the file it produced and play it on the projector.

Pick a single-file HTML game so there's **nothing to install** — you just double-click the file it writes and it runs in any browser. That maximises the odds of a clean one-shot and an instant reveal.

---

## Recommended prompt (on-brand + funny + very one-shot-able)

> Build me a complete, single self-contained HTML file game called **"Load Path"**. No external files, no libraries, no internet — everything (HTML, CSS, JS, canvas) in one `.html` I can double-click to play.
>
> Concept: I'm a structural engineer racing to build the tallest tower I can. Beams drop from the top one at a time and I click to release each one; they fall with real physics and stack on the ones below. The tower sways more the taller it gets, and every ~15 seconds a little earthquake shakes the screen. Score = height in metres. Game over when the tower topples off the screen.
>
> Make it juicy: smooth physics, a wobble/sway, screen-shake on the quakes, a satisfying "clunk" feel when beams land, a running height counter, and a cheeky game-over screen ("Your building has been red-stickered"). Use a dark background with a single **teal (#68B7C3)** accent colour so it looks like it belongs to an engineering firm. Add a one-line how-to-play at the top.
>
> Keep it genuinely fun and polished. Single file only.

---

## Why this one
- **Single-file HTML = no build step**, no dependencies — it either works on double-click or it doesn't, perfect for a live reveal.
- **On-brand** (engineering + earthquakes + teal) so it ties back to your talk.
- **Self-scoring + game-over** so there's an obvious "play it on stage" moment.
- It's the kind of task these models reliably one-shot, so your odds of a clean reveal are high — and if it comes out gloriously janky, that's a *better* story for an all-hands.

## Backups (if you'd rather)
- **"Beam Breaker"** — Breakout/brick-breaker where the bricks are floors of a building and the ball is a wrecking ball.
- **"Snow Load"** — catch falling snowflakes on a roof; if too much piles up on one side, the roof collapses (ties straight to the snow calc you built).
- **Safe choice:** ask for a clone of a known simple game (Flappy-style, Asteroids) — extremely high one-shot rate, less thematic.

> Tip: have the backup already generated and saved as a fallback file, just in case the live one wanders off. Nobody will know.

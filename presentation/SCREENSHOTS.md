# Deck assets — what's real, and how to refresh

Every image in the deck is a **real screenshot of work from this space** — no AI art. They live in `assets/real/` and are captured from the actual apps / generated calcs / analysis output.

## What each slide uses

| Slide | Image | Source |
|---|---|---|
| 4 · the turn | `calc_crib_p1.png` | Generated seismic crib-wall calc — cover/inputs page |
| 5 · Mathcad | `calc_crib_p3.png` | Same calc — Mononobe-Okabe equations page |
| 6 · early win (site inspection) | `siteapp.png` | The real "Lumen Inspections" PWA (`site-inspection-app/`), empty-state home |
| 7 · Loads & Model Builder | `app_splash.png` | The actual app (`mathcad-automation/prototype/wind_calc_app.html`) — **this slide is a LIVE DEMO** |
| 8 · build + solve | `portal.png` + `bmd.png` | Generated portal frame + PyNite moment diagram (Costco multi-frame) |
| 9 · pool | `pool.png` | Elliott's Pool SpaceGass model preview |
| 10 · it got weird | `zfactor_trace_si.png`, `worms.png`, `locast_report.png`, `branding.png` | Z-factor trace · Wriggly Warfare · Locast · lumen-ui kit |

**18 slides total.**

### Slide 7 is a live demo
The slide carries a pulsing **▶ LIVE DEMO** badge and the screenshot as a safety-net visual. To run it: open the real app (`mathcad-automation/prototype/wind_calc_app.html`) on the projector → pick the **Gable** card → drop in a CheckWind file → **Generate** → show the two outputs (calc + SpaceGass model). Speaker notes on the slide (`S`) walk through it, including the "if it wobbles, keep talking" fallback.

### Slide 6 — a real phone screenshot would be even better
`siteapp.png` is the app's empty-state home (captured headless). It's clean and on-brand, but the *most* compelling version is a **real screenshot from your phone** with an actual inspection open — photos, pass/fail items, or a generated PDF report. Drop that in as `assets/real/siteapp.png` to replace it.

## Swap options already captured (drop-in replacements)
- `calc_rangiora_p1.png`, `calc_21646_p1.png` — other real calc pages if you prefer a different example.
- `app_splash2.png` — alt capture of the building-type splash.
- `zfactor_trace_ni.png` (North Island), `zfactor_coverage_si.png` — alternate Z-factor figures.

## Two optional REAL photos (slides stay fine without them)
- **Title** → drop `assets/real/title.jpg` (e.g. you at your desk / the office) and it becomes a full-bleed photo behind the title. Leave it out → clean type slide.
- **Carcassonne** → drop `assets/real/carcassonne.jpg` (your own / a stock photo of the city) → full-bleed. These are the *only* spots a photo helps, and they're genuine, not AI.

## Re-capturing screenshots (if the apps change)
Captured with headless Chrome / PyMuPDF. To refresh:
- **App screenshots:** `chrome --headless=new --window-size=1600,900 --screenshot="<abs out>.png" "file:///<abs path>.html"` (use an **absolute** output path — Chrome ignores relative ones).
- **Calc pages (PDF → PNG):** the `mathcad-automation/.venv` has PyMuPDF — `fitz.open(pdf)[page].get_pixmap(matrix=fitz.Matrix(2,2)).save(out)`.
- **Analysis previews / BMD:** already PNGs under `spacegass-automation/out/` and `Calcs_QA/check/`.

A nice live touch for slide 6: instead of the screenshot, **open the real app on the projector and click a card** — it's only an HTML file.

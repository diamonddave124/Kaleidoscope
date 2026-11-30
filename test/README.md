# Kaleidoscope test harness

Kept separate from the deliverable (`../kaleidoscope.html`), which ships with no
test code except a debug hook that is only enabled with `?debug` in the URL.

## Run

```sh
node test/gen-fixtures.mjs        # once: synthesises test audio + images into test/fixtures/
node test/run.mjs                 # all scenarios (~6 min, realtime playback)
node test/run.mjs drums,structure # a subset: drums, structure, pad, silence, tempo, perf, robust
```

Needs Node 18+ and Playwright with Chromium (`require('playwright')`). The runner
launches headless Chromium with `--autoplay-policy=no-user-gesture-required`,
serves the repo over a local HTTP server, and drives the page through
`window.__kaleido` (see the bottom of `kaleidoscope.html`).

Output: `test/results/report.md` (pass/fail table + screenshots),
`test/results/metrics.json`, `test/results/shots/*.png`.

## Fixtures (generated, deterministic)

| file | what | used to check |
|---|---|---|
| `drums120.wav` | 30 s, 120 BPM kick/snare/hats + bass | tempo, beat grid, beat-effect peak timing (±40 ms), calm metrics |
| `structure.wav` | 64 s: quiet verse → loud chorus (+riser) → drop → pad breakdown | section boundaries, verse≠chorus parameters, drop anticipation, no hard cuts |
| `pad.wav` | 40 s detuned-saw pad, slow chord changes, no transients | no fake beats; still evolves |
| `silence.wav` | 20 s of zeros | drifts, never frozen |
| (in-page) | 72–174 BPM grooves, swing, half-time | tempo/beat tracking beyond 120 BPM |
| `painterly.png`, `tall-alpha.png`, `tiny.png` | colourful painting; 360×1400 with transparency; 48×48 pixel art | seams, empty regions, aspect handling |

`truth.json` holds the ground-truth onset/beat/section times.

## What is measured

* **Calm** — every metric is normalised to a 60 Hz frame so it doesn't depend on
  the (slow, software) frame rate here: global zoom change per frame, change in
  rotation velocity per frame, hue change per frame, and frame-to-frame luminance
  difference of the actual canvas (a hard cut scores ≈ 40–80 on that scale).
* **Reactive** — beat-effect envelope peaks vs. true onsets, both by dense probing
  of the timeline (2 ms steps) and from the realtime per-frame trace; section-level
  parameters per section; drop anticipation.
* **Alive** — ambient pad and silence must keep changing.
* **Performance** — fps / frame time / JS time per frame at 1920×1080 with 16
  segments. NOTE: this container has no GPU; Chromium falls back to SwiftShader
  (a CPU rasteriser), so absolute fps here is far below a real GPU. JS cost per
  frame is the meaningful CPU-side number. On your own machine open
  `kaleidoscope.html?fps` for a live readout.
* **Robustness** — node leaks across Begin/Exit, object-URL revocation, keyboard
  shortcuts, auto-hide, pause fade, theme/segment crossfades, `file://` opening
  (Worker analysis), WebGL missing → Canvas2D, reduced motion → Calm, Google Fonts
  blocked, phone-width layout, extreme/transparent/tiny images.

`lib/look.mjs`, `lib/smoke.mjs`, `lib/events.mjs` and `lib/perfprobe.mjs` are
small dev helpers used while tuning (screenshots, analysis summaries, per-event
frame-difference breakdown, scale sweep).

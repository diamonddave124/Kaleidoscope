# Kaleidoscope test report

Generated 2026-11-30T06:43:53.560Z · 93 passed · 0 failed · 25 informational


## drums120

| | check | value | limit | note |
|---|---|---|---|---|
| ✅ | detected tempo | 120 | > 119 | (true 120) |
| ✅ | detected tempo (upper) | 120 | < 121 |  |
| ✅ | beat confidence | 1.00 | > 0.6 |  |
| ℹ | analysis mode | "worker" |  |  |
| ✅ | beat grid: max |error| vs true onsets | 1.77 | <= 40 | ms |
| ✅ | beat grid recall (±40 ms) | 1.00 | >= 0.95 |  |
| ✅ | beat-effect envelope peaks (2 ms probe): max |error| | 2.00 | <= 40 | ms, n=55 |
| ✅ | global zoom change per 60 Hz frame (max) | 0.0156 | < 0.5 | % (raw per-frame max 0.046%) |
| ✅ | rotation-velocity change per 60 Hz frame (max) | 0.0156 | < 0.6 | °/s (raw 0.046) |
| ✅ | hue change per 60 Hz frame (max) | 0.1986 | < 1.5 | ° |
| ℹ | inner-flow acceleration p99 (beat surge, local) | 31.43 |  | °/s² |
| ✅ | no hard cuts: frame-to-frame luminance diff per 60 Hz frame (max) | 5.61 | < 12 | (p50 1.84, p99 5.10; a hard cut ≈ 40–80) |
| ✅ | realtime beat-effect peaks within ±40 ms of true onsets | 1.00 | >= 0.9 | (n=31, median 6.0 ms, max 8.9 ms, frame ≈ 17 ms) |
| ✅ | every beat produces a visible peak | 0.9688 | >= 0.9 | (31/32 over 16.0 s) |
| ℹ | beat-effect intensity p95 / median | [0.445,0.195] |  |  |
| ℹ | centre bloom (lens) p95 | 0.0312 |  |  |
| ℹ | exposure swell p95 | 0.0579 |  |  |
| ℹ | rotation speed range °/s | [3.1,4.98] |  |  |
| ℹ | audio-graph lead over visual clock (analyser cross-corr.) | 45.00 |  | ms — expected ≈ output latency + analyser window; constant ⇒ no drift |
| ✅ | no page errors | 0.0000 | == 0 |  |

## structure

| | check | value | limit | note |
|---|---|---|---|---|
| ℹ | detected section boundaries (s) | [16,32,47.99] |  | (true 16, 32, 48) |
| ✅ | section boundaries found within ±1 s | 3.00 | == 3 |  |
| ℹ | section intensities | [0.18,0.8,0.92,0.27] |  |  |
| ℹ | lift (drop) events | ["16.00s×1.00","32.00s×0.22"] |  |  |
| ✅ | global zoom change per 60 Hz frame (max) | 0.1102 | < 0.5 | % (raw per-frame max 0.220%) |
| ✅ | rotation-velocity change per 60 Hz frame (max) | 0.1686 | < 0.6 | °/s (raw 0.338) |
| ✅ | hue change per 60 Hz frame (max) | 0.4866 | < 1.5 | ° |
| ℹ | inner-flow acceleration p99 (beat surge, local) | 89.87 |  | °/s² |
| ✅ | no hard cuts: frame-to-frame luminance diff per 60 Hz frame (max) | 7.37 | < 12 | (p50 2.61, p99 5.64; a hard cut ≈ 40–80) |
| ℹ | verse: |rot| °/s, zoom, drive, beatFx p95, inner ring | [3.503,0.976,0.184,0.287,0] |  |  |
| ℹ | chorus: |rot| °/s, zoom, drive, beatFx p95, inner ring | [8.546,1.042,0.8,0.641,0.852] |  |  |
| ℹ | drop: |rot| °/s, zoom, drive, beatFx p95, inner ring | [9.524,1.056,0.925,0.697,0.893] |  |  |
| ℹ | breakdown: |rot| °/s, zoom, drive, beatFx p95, inner ring | [4.307,0.993,0.281,0.003,0.011] |  |  |
| ✅ | chorus rotates clearly faster than verse | 2.44 | > 1.6 | × |
| ✅ | chorus drive − verse drive | 0.6165 | > 0.35 |  |
| ✅ | chorus zooms in vs verse | 0.0654 | > 0.04 |  |
| ✅ | beat effects stronger in chorus than verse | 2.24 | > 1.5 | × |
| ✅ | inner petal ring opens in the drop, closed in verse | 0.8932 | > 0.3 |  |
| ✅ | rotation direction reverses between verse and chorus | true |  |  |
| ✅ | breakdown calms back down vs drop | 2.21 | > 1.6 | × |
| ✅ | sampled image region moves between sections | 0.8085 | > 0.1 | uv |
| ℹ | zoom 3 s before drop → just before drop | [1.0493,1.0324] |  |  |
| ✅ | pre-drop inhale (zoom eases back before the hit) | 0.0169 | > 0.005 |  |
| ✅ | drop hit: beat-effect peak lands on 32.0 s | 7.47 | <= 40 | ms (peak 0.63 at 32.007 s) |
| ✅ | no page errors | 0.0000 | == 0 |  |

## pad

| | check | value | limit | note |
|---|---|---|---|---|
| ✅ | beat confidence stays low (no fake pulse) | 0.0000 | < 0.25 |  |
| ✅ | global zoom change per 60 Hz frame (max) | 0.0155 | < 0.5 | % (raw per-frame max 0.031%) |
| ✅ | rotation-velocity change per 60 Hz frame (max) | 0.0120 | < 0.6 | °/s (raw 0.025) |
| ✅ | hue change per 60 Hz frame (max) | 0.1027 | < 1.5 | ° |
| ℹ | inner-flow acceleration p99 (beat surge, local) | 0.7312 |  | °/s² |
| ✅ | no hard cuts: frame-to-frame luminance diff per 60 Hz frame (max) | 5.28 | < 12 | (p50 2.20, p99 5.12; a hard cut ≈ 40–80) |
| ✅ | beat-effect intensity stays near zero (max) | 0.0040 | < 0.08 |  |
| ✅ | hue evolves over 18 s | 42.67 | > 15 | ° |
| ✅ | sampled region wanders | 0.6878 | > 0.05 | uv path length |
| ✅ | frame visibly different after 18 s | 39.13 | > 12 | (mean /Δluma/, 0–255) |
| ✅ | never frozen: median per-frame change | 2.20 | > 0.15 |  |
| ✅ | no page errors | 0.0000 | == 0 |  |

## silence

| | check | value | limit | note |
|---|---|---|---|---|
| ✅ | global zoom change per 60 Hz frame (max) | 0.0155 | < 0.5 | % (raw per-frame max 0.031%) |
| ✅ | rotation-velocity change per 60 Hz frame (max) | 0.0024 | < 0.6 | °/s (raw 0.007) |
| ✅ | hue change per 60 Hz frame (max) | 0.0167 | < 1.5 | ° |
| ℹ | inner-flow acceleration p99 (beat surge, local) | 0.1827 |  | °/s² |
| ✅ | no hard cuts: frame-to-frame luminance diff per 60 Hz frame (max) | 1.23 | < 12 | (p50 1.14, p99 1.20; a hard cut ≈ 40–80) |
| ✅ | rotation never stops (min |°/s|) | 1.70 | > 1 |  |
| ✅ | inner flow never stops (min |°/s|) | 2.09 | > 1 |  |
| ✅ | every second shows motion (min mean frame diff) | 1.13 | > 0.05 |  |
| ✅ | frame visibly different after 10 s | 24.53 | > 8 |  |
| ✅ | no beat effects on silence (max) | 0.0000 | == 0 |  |
| ✅ | no NaN in trace | false | == false |  |
| ✅ | no page errors | 0.0000 | == 0 |  |

## tempo

| | check | value | limit | note |
|---|---|---|---|---|
| ✅ | 72 BPM: tempo within 2% (octave ×2.00 accepted) | 0.0017 | < 2 | detected 144.0, conf 1.00 |
| ✅ | 72 BPM: tracked beats land on true beats (±40 ms) | 1.00 | >= 0.9 | (n=51) |
| ✅ | 90 BPM swung: tempo within 2% (octave ×1 accepted) | 0.0003 | < 2 | detected 90.0, conf 1.00 |
| ✅ | 90 BPM swung: tracked beats land on true beats (±40 ms) | 1.00 | >= 0.9 | (n=33) |
| ✅ | 105 BPM: tempo within 2% (octave ×1 accepted) | 0.0418 | < 2 | detected 105.0, conf 1.00 |
| ✅ | 105 BPM: tracked beats land on true beats (±40 ms) | 1.00 | >= 0.9 | (n=38) |
| ✅ | 128 BPM: tempo within 2% (octave ×1 accepted) | 0.0619 | < 2 | detected 127.9, conf 1.00 |
| ✅ | 128 BPM: tracked beats land on true beats (±40 ms) | 1.00 | >= 0.9 | (n=46) |
| ✅ | 140 BPM half-time: tempo within 2% (octave ×1 accepted) | 0.0628 | < 2 | detected 139.9, conf 1.00 |
| ✅ | 140 BPM half-time: tracked beats land on true beats (±40 ms) | 1.00 | >= 0.9 | (n=50) |
| ✅ | 174 BPM: tempo within 2% (octave ×0.50 accepted) | 0.0165 | < 2 | detected 87.0, conf 1.00 |
| ✅ | 174 BPM: tracked beats land on true beats (±40 ms) | 1.00 | >= 0.9 | (n=31) |
| ✅ | no page errors | 0.0000 | == 0 |  |

## perf

| | check | value | limit | note |
|---|---|---|---|---|
| ℹ | GPU in this environment | "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)" |  | — software rasteriser on CPU: frame rates below are NOT representative of real GPUs |
| ℹ | 1920×1080, 16 seg, WebGL2, scale 1.0 (forced) | "10.0 fps (p95 100 ms), JS 0.20 ms/frame, final scale 1.00" |  |  |
| ℹ | 1920×1080, 16 seg, WebGL2, scale 0.5 (forced) | "15.0 fps (p95 83 ms), JS 0.20 ms/frame, final scale 0.50" |  |  |
| ℹ | 1920×1080, 16 seg, WebGL2, adaptive | "12.0 fps (p95 100 ms), JS 0.20 ms/frame, final scale 0.52" |  |  |
| ℹ | 1280×720, 16 seg, WebGL2, adaptive | "30.0 fps (p95 50 ms), JS 0.20 ms/frame, final scale 0.52" |  |  |
| ℹ | 1920×1080, 16 seg, Canvas2D fallback, scale 1.0 (forced) | "10.0 fps (p95 100 ms), JS 79.70 ms/frame, final scale 1.00" |  |  |
| ℹ | 1920×1080, 16 seg, Canvas2D fallback, adaptive | "30.0 fps (p95 33 ms), JS 21.80 ms/frame, final scale 0.50" |  |  |
| ✅ | WebGL2: JS (CPU) cost per frame p95 — 60 fps budget is 16.7 ms | 0.3000 | < 2 | ms |

## robust

| | check | value | limit | note |
|---|---|---|---|---|
| ✅ | Begin/Exit ×4: GainNodes created | 1.00 | == 1 |  |
| ✅ | Begin/Exit ×4: AnalyserNodes created | 1.00 | == 1 |  |
| ✅ | object URLs all revoked | 0.0000 | == 0 |  |
| ✅ | controls auto-hide after 3.2 s idle | true |  |  |
| ✅ | ArrowRight seeks +5 s | 5.41 | > 4.5 |  |
| ✅ | Space pauses | true |  |  |
| ✅ | beat effects fade out while paused | 0.0003 | < 0.02 |  |
| ✅ | M cycles motion mode | "vivid" | == vivid |  |
| ✅ | seek + theme + segment changes: max frame diff per 60 Hz frame | 7.65 | < 12 |  |
| ✅ | no page errors | 0.0000 | == 0 |  |
| ✅ | tall-alpha.png @ 16 seg: near-black pixels in centre (worst of 4) | 0.0000 | < 3 | % |
| ✅ | tiny.png @ 6 seg: near-black pixels in centre (worst of 4) | 0.0000 | < 3 | % |
| ✅ | painterly.png @ 4 seg: near-black pixels in centre (worst of 4) | 0.0000 | < 3 | % |
| ✅ | prefers-reduced-motion defaults to Calm | "calm" | == calm |  |
| ✅ | no WebGL → Canvas2D fallback chosen | "canvas2d" | == canvas2d |  |
| ✅ | Canvas2D fallback: near-black in centre | 0.0000 | < 3 | % |
| ✅ | Canvas2D fallback: no page errors | 0.0000 | == 0 |  |
| ✅ | no Worker → main-thread analysis | "main-thread" | == main-thread |  |
| ✅ | main-thread analysis: same tempo | 0.0003 | < 1 | (120.00) |
| ✅ | main-thread analysis: no page errors | 0.0000 | == 0 |  |
| ✅ | 0.6 s / 22.05 kHz clip: analyses, plays to the end, no errors | true |  |  |
| ✅ | live-analyser fallback: reacts to beats (peaks in 5 s) | 10.00 | >= 6 |  |
| ✅ | live-analyser fallback: no page errors | 0.0000 | == 0 |  |
| ✅ | opened via file:// — analysis runs in a Worker | "worker" | == worker |  |
| ✅ | opened via file:// — renders (WebGL2) | "webgl2" | == webgl2 |  |
| ✅ | opened via file:// — no page errors | 0.0000 | == 0 |  |
| ✅ | fonts blocked (offline): page load time | 30.00 | < 3000 | ms |
| ✅ | phone: controls do not overflow horizontally | 0.0000 | <= 0 | px |

## Screenshots

![contact sheet](contact-sheet.jpg)

![fallback-canvas2d.jpg](shots/fallback-canvas2d.jpg)
![img-painterly.jpg](shots/img-painterly.jpg)
![img-tall-alpha.jpg](shots/img-tall-alpha.jpg)
![img-tiny.jpg](shots/img-tiny.jpg)
![pad-a.jpg](shots/pad-a.jpg)
![pad-b.jpg](shots/pad-b.jpg)
![structure-25.jpg](shots/structure-25.jpg)
![structure-31.6.jpg](shots/structure-31.6.jpg)
![structure-32.15.jpg](shots/structure-32.15.jpg)
![structure-41.jpg](shots/structure-41.jpg)
![structure-57.jpg](shots/structure-57.jpg)
![structure-9.jpg](shots/structure-9.jpg)
![theme-aurora.jpg](shots/theme-aurora.jpg)
![theme-inferno.jpg](shots/theme-inferno.jpg)
![theme-prismatic.jpg](shots/theme-prismatic.jpg)
![theme-silver.jpg](shots/theme-silver.jpg)
![ui-controls.jpg](shots/ui-controls.jpg)
![ui-entry-empty.jpg](shots/ui-entry-empty.jpg)
![ui-entry-loaded.jpg](shots/ui-entry-loaded.jpg)
![ui-entry-offline-fonts.jpg](shots/ui-entry-offline-fonts.jpg)
![ui-phone.jpg](shots/ui-phone.jpg)

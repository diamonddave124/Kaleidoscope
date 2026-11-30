// Kaleidoscope test harness.
//   node test/gen-fixtures.mjs   (once — synthesises audio + images)
//   node test/run.mjs [scenario,...]
// Writes test/results/report.md, metrics.json and screenshots.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve } from './lib/server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const RES = path.join(here, 'results');
const SHOTS = path.join(RES, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const truth = JSON.parse(fs.readFileSync(path.join(here, 'fixtures/truth.json'), 'utf8'));
const only = process.argv[2] ? process.argv[2].split(',') : null;

const { srv, base } = await serve(root);
const FIX = base + '/test/fixtures/';
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

// ─── helpers ───────────────────────────────────────────────────────────────
const results = [];   // { scenario, name, value, limit, pass, note }
const metrics = {};
const shots = [];
function check(scenario, name, value, cmp, limit, note = '') {
  const pass = cmp === '<' ? value < limit : cmp === '<=' ? value <= limit : cmp === '>' ? value > limit : cmp === '>=' ? value >= limit : cmp === '==' ? value === limit : !!value;
  results.push({ scenario, name, value, limit: cmp ? `${cmp} ${limit}` : '', pass, note });
  console.log(`  ${pass ? 'PASS' : 'FAIL'}  ${name}: ${fmt(value)} ${cmp || ''} ${cmp ? fmt(limit) : ''} ${note}`);
  return pass;
}
function info(scenario, name, value, note = '') { results.push({ scenario, name, value, limit: '', pass: null, note }); console.log(`  info  ${name}: ${fmt(value)} ${note}`); }
const fmt = (v) => (typeof v === 'number' ? (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 1 ? v.toFixed(2) : v.toFixed(4)) : JSON.stringify(v));
const q = (arr, p) => { const a = arr.filter(Number.isFinite).slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * (a.length - 1)))] : NaN; };
const mean = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const maxOf = (a) => a.reduce((m, x) => Math.max(m, x), -Infinity);

async function open({ w = 1280, h = 720, track, image = 'painterly.png', mode = 'balanced', seg = 8, theme = 'prismatic', url = '', scale = 0, initScript = null, reduced = false }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  if (initScript) await page.addInitScript(initScript);
  await page.goto(url || base + '/kaleidoscope.html?debug');
  if (track) {
    await page.evaluate(async ([fx, t, img]) => { await __kaleido.load({ image: fx + img, audio: fx + t + '.wav' }); }, [FIX, track, image]);
    await page.evaluate(([m, s, th, sc]) => { __kaleido.setMode(m); __kaleido.setSegments(s); __kaleido.setTheme(th); if (sc) __kaleido.setRenderScale(sc); }, [mode, seg, theme, scale]);
  }
  return { ctx, page, errs };
}
const begin = (page) => page.evaluate(() => __kaleido.begin());
const traceStart = (page, o = { diff: true }) => page.evaluate((o) => __kaleido.trace.start(o), o);
const traceStop = (page) => page.evaluate(() => __kaleido.trace.stop());
async function shot(page, name, caption) {
  const file = path.join(SHOTS, name + '.jpg');
  await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
  shots.push({ file: 'shots/' + name + '.jpg', caption });
}
const grab = (page) => page.evaluate(() => __kaleido.grab());
/** waits until audio position reaches t (or timeout) */
async function waitPos(page, t, timeout = 90000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { const p = await page.evaluate(() => __kaleido.pos()); if (p >= t) return p; await page.waitForTimeout(Math.min(500, Math.max(30, (t - p) * 700))); }
  throw new Error('timeout waiting for position ' + t);
}
function grabStats(g) {
  // empty/dead regions: near-black pixels in the central box (vignette excluded)
  let dark = 0, n = 0, lum = 0;
  for (let y = Math.floor(g.h * 0.2); y < g.h * 0.8; y++) for (let x = Math.floor(g.w * 0.2); x < g.w * 0.8; x++) { const v = g.lum[y * g.w + x]; if (v < 6) dark++; lum += v; n++; }
  return { darkFracCenter: dark / n, meanLumCenter: lum / n, meanSat: mean(g.sat) };
}
const grabDiff = (a, b) => mean(a.lum.map((v, i) => Math.abs(v - b.lum[i])));

/** calmness metrics, normalised to a 60 Hz frame (dt-independent) */
function calm(rows, sc) {
  const r = rows.filter((x, i) => i > 0);
  const per60 = (i, v) => v / Math.max(1, rows[i].dt * 60);
  const zoomStep = [], rotJerk = [], hueStep = [], diff60 = [], rawZoom = [], rawJerk = [];
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i];
    rawZoom.push(Math.abs(b.zoom / a.zoom - 1)); zoomStep.push(per60(i, Math.abs(b.zoom / a.zoom - 1)));
    rawJerk.push(Math.abs(b.rotVel - a.rotVel)); rotJerk.push(per60(i, Math.abs(b.rotVel - a.rotVel)));
    hueStep.push(per60(i, Math.abs(b.hue - a.hue)));
    if (b.diff >= 0) diff60.push(per60(i, b.diff));
  }
  const dts = r.map((x) => x.dt * 1000);
  const m = {
    frames: rows.length, fps: 1000 / q(dts, 0.5), frameMsP95: q(dts, 0.95),
    zoomStepMax60: maxOf(zoomStep), zoomStepMaxRaw: maxOf(rawZoom), zoomMin: Math.min(...rows.map((x) => x.zoom)), zoomMax: Math.max(...rows.map((x) => x.zoom)),
    rotJerkMax60: maxOf(rotJerk), rotJerkMaxRaw: maxOf(rawJerk), rotVelAbsMax: maxOf(rows.map((x) => Math.abs(x.rotVel))),
    hueStepMax60: maxOf(hueStep), diffP50: q(diff60, 0.5), diffP99: q(diff60, 0.99), diffMax60: maxOf(diff60),
  };
  check(sc, 'global zoom change per 60 Hz frame (max)', m.zoomStepMax60 * 100, '<', 0.5, '% (raw per-frame max ' + (m.zoomStepMaxRaw * 100).toFixed(3) + '%)');
  check(sc, 'rotation-velocity change per 60 Hz frame (max)', m.rotJerkMax60, '<', 0.6, '°/s (raw ' + m.rotJerkMaxRaw.toFixed(3) + ')');
  check(sc, 'hue change per 60 Hz frame (max)', m.hueStepMax60, '<', 1.5, '°');
  const flowAcc = []; for (let i = 1; i < rows.length; i++) flowAcc.push(Math.abs(rows[i].imgRotVel - rows[i - 1].imgRotVel) / Math.max(1e-3, rows[i].dt));
  m.innerFlowAccP99 = q(flowAcc, 0.99);
  info(sc, 'inner-flow acceleration p99 (beat surge, local)', m.innerFlowAccP99, '°/s²');
  if (diff60.length) check(sc, 'no hard cuts: frame-to-frame luminance diff per 60 Hz frame (max)', m.diffMax60, '<', 12, `(p50 ${m.diffP50.toFixed(2)}, p99 ${m.diffP99.toFixed(2)}; a hard cut ≈ 40–80)`);
  return m;
}
/** local maxima of a trace column above thr, at least gap s apart */
function peaks(rows, key, thr, gap = 0.2) {
  const out = [];
  for (let i = 1; i < rows.length - 1; i++) {
    const v = rows[i][key];
    if (v < thr || v < rows[i - 1][key] || v < rows[i + 1][key]) continue;
    if (out.length && rows[i].t - out[out.length - 1].t < gap) { if (v > out[out.length - 1].v) out[out.length - 1] = { t: rows[i].t, v }; continue; }
    out.push({ t: rows[i].t, v });
  }
  return out;
}
function matchErrors(found, truthT) {
  return found.map((p) => { let best = Infinity; for (const b of truthT) if (Math.abs(p - b) < Math.abs(best)) best = p - b; return best; });
}
const want = (n) => !only || only.includes(n);

// ═══ 1. 120 BPM drum loop: beat sync + calm ═══════════════════════════════
if (want('drums')) {
  const sc = 'drums120'; console.log('\n▶ ' + sc);
  const { ctx, page, errs } = await open({ w: 640, h: 360, track: 'drums120', seg: 16 });
  const sum = await page.evaluate(() => __kaleido.summary());
  const T = truth.drums120;
  check(sc, 'detected tempo', sum.bpm, '>', 119, '(true 120)'); check(sc, 'detected tempo (upper)', sum.bpm, '<', 121);
  check(sc, 'beat confidence', sum.beatConf, '>', 0.6);
  info(sc, 'analysis mode', sum.analysisMode);
  // analysis-level beat accuracy
  const beats = (await page.evaluate(() => __kaleido.beats())).filter((b) => b > 0.3 && b < 29.7);
  const bErr = matchErrors(beats, T.beats);
  check(sc, 'beat grid: max |error| vs true onsets', maxOf(bErr.map(Math.abs)) * 1000, '<=', 40, 'ms');
  const recall = T.beats.filter((b) => beats.some((x) => Math.abs(x - b) < 0.04)).length / T.beats.length;
  check(sc, 'beat grid recall (±40 ms)', recall, '>=', 0.95);
  // dense evaluation of the beat-effect envelope (what the renderer reads)
  const dense = await page.evaluate(() => { const o = []; for (let t = 1; t < 29; t += 0.002) { const f = __kaleido.probe(t); o.push({ t, beatFx: Math.max(f.envBeat, f.envLow * 0.8) }); } return o; });
  const dp = peaks(dense, 'beatFx', 0.2, 0.25).map((p) => p.t);
  const dErr = matchErrors(dp, T.beats);
  check(sc, 'beat-effect envelope peaks (2 ms probe): max |error|', maxOf(dErr.map(Math.abs)) * 1000, '<=', 40, 'ms, n=' + dp.length);
  // realtime trace
  await begin(page);
  await page.waitForTimeout(1500);
  await traceStart(page, { diff: true, live: true });
  await page.waitForTimeout(16000);
  const rows = await traceStop(page);
  const m = calm(rows, sc);
  const tp = peaks(rows.filter((r) => r.t > 1 && r.t < 29.6), 'beatFx', 0.15, 0.25).map((p) => p.t);
  const tErr = matchErrors(tp, T.beats).map(Math.abs);
  const frameMs = 1000 / m.fps;
  check(sc, 'realtime beat-effect peaks within ±40 ms of true onsets', tErr.filter((e) => e <= 0.04).length / Math.max(1, tErr.length), '>=', 0.9, `(n=${tp.length}, median ${(q(tErr, 0.5) * 1000).toFixed(1)} ms, max ${(maxOf(tErr) * 1000).toFixed(1)} ms, frame ≈ ${frameMs.toFixed(0)} ms)`);
  const span = rows.at(-1).t - rows[0].t, expected = T.beats.filter((b) => b >= rows[0].t && b <= rows.at(-1).t).length;
  check(sc, 'every beat produces a visible peak', tp.length / expected, '>=', 0.9, `(${tp.length}/${expected} over ${span.toFixed(1)} s)`);
  const fx = rows.map((r) => r.beatFx);
  info(sc, 'beat-effect intensity p95 / median', [q(fx, 0.95), q(fx, 0.5)].map((x) => +x.toFixed(3)));
  info(sc, 'centre bloom (lens) p95', q(rows.map((r) => r.bloom), 0.95)); info(sc, 'exposure swell p95', q(rows.map((r) => r.exposure), 0.95));
  info(sc, 'rotation speed range °/s', [Math.min(...rows.map((r) => Math.abs(r.rotVel))), m.rotVelAbsMax].map((x) => +x.toFixed(2)));
  // clock check: does the analyser (what the audio graph is playing) line up with the visual clock?
  const live = rows.filter((r) => r.live >= 0);
  if (live.length > 50) {
    let best = 0, bestLag = 0;
    for (let lag = -0.2; lag <= 0.2; lag += 0.005) {
      let s = 0; for (const r of live) { const tt = r.t + lag; let near = 0; for (const b of T.kicks) if (tt - b >= 0 && tt - b < 0.06) near = 1; s += near * r.live; }
      if (s > best) { best = s; bestLag = lag; }
    }
    info(sc, 'audio-graph lead over visual clock (analyser cross-corr.)', bestLag * 1000, 'ms — expected ≈ output latency + analyser window; constant ⇒ no drift');
  }
  check(sc, 'no page errors', errs.length, '==', 0, errs.slice(0, 2).join(' | '));
  metrics[sc] = { ...m, analysis: sum, beatErrMs: bErr.map((e) => +(e * 1000).toFixed(1)), tracePeakErrMs: tErr.map((e) => +(e * 1000).toFixed(1)) };
  fs.writeFileSync(path.join(RES, 'trace-drums120.json'), JSON.stringify(rows));
  await ctx.close();
}

// ═══ 2. verse → chorus → drop → breakdown ══════════════════════════════════
if (want('structure')) {
  const sc = 'structure'; console.log('\n▶ ' + sc);
  const { ctx, page, errs } = await open({ w: 960, h: 540, track: 'structure', seg: 8 });
  const sum = await page.evaluate(() => __kaleido.summary());
  const bnd = sum.sections.slice(1).map((s) => s.start);
  info(sc, 'detected section boundaries (s)', bnd.map((x) => +x.toFixed(2)), '(true 16, 32, 48)');
  check(sc, 'section boundaries found within ±1 s', truth.structure.boundaries.filter((b) => bnd.some((x) => Math.abs(x - b) <= 1)).length, '==', 3);
  info(sc, 'section intensities', sum.sections.map((s) => +s.intensity.toFixed(2)));
  info(sc, 'lift (drop) events', sum.lifts.map((l) => `${l.t.toFixed(2)}s×${l.mag.toFixed(2)}`));
  await begin(page);
  await traceStart(page, { diff: true });
  const shotsAt = [[9, 'verse'], [25, 'chorus'], [31.6, 'pre-drop (inhale)'], [32.15, 'drop hit'], [41, 'drop'], [57, 'breakdown']];
  for (const [t, name] of shotsAt) { await waitPos(page, t); await shot(page, `structure-${t}`, `structure.wav @ ${t}s — ${name}`); }
  await waitPos(page, 63.5);
  const rows = await traceStop(page);
  const m = calm(rows, sc);
  const win = (a, b) => rows.filter((r) => r.t >= a && r.t < b);
  const W = { verse: win(4, 14), chorus: win(20, 30), drop: win(36, 46), breakdown: win(52, 62) };
  const S = {};
  for (const [k, rs] of Object.entries(W)) S[k] = {
    rotAbs: mean(rs.map((r) => Math.abs(r.rotVel))), zoom: mean(rs.map((r) => r.zoom)), drive: mean(rs.map((r) => r.drive)),
    beatFxP95: q(rs.map((r) => r.beatFx), 0.95), spark: mean(rs.map((r) => r.sparkD)), inner: mean(rs.map((r) => r.inner)),
    dir: Math.sign(mean(rs.map((r) => r.rotVel))), hue: mean(rs.map((r) => r.hue)), cx: mean(rs.map((r) => r.cx)), cy: mean(rs.map((r) => r.cy)),
  };
  for (const [k, v] of Object.entries(S)) info(sc, `${k}: |rot| °/s, zoom, drive, beatFx p95, inner ring`, [v.rotAbs, v.zoom, v.drive, v.beatFxP95, v.inner].map((x) => +x.toFixed(3)));
  check(sc, 'chorus rotates clearly faster than verse', S.chorus.rotAbs / S.verse.rotAbs, '>', 1.6, '×');
  check(sc, 'chorus drive − verse drive', S.chorus.drive - S.verse.drive, '>', 0.35);
  check(sc, 'chorus zooms in vs verse', S.chorus.zoom - S.verse.zoom, '>', 0.04);
  check(sc, 'beat effects stronger in chorus than verse', S.chorus.beatFxP95 / Math.max(1e-3, S.verse.beatFxP95), '>', 1.5, '×');
  check(sc, 'inner petal ring opens in the drop, closed in verse', S.drop.inner - S.verse.inner, '>', 0.3);
  check(sc, 'rotation direction reverses between verse and chorus', S.verse.dir !== S.chorus.dir, null, null);
  check(sc, 'breakdown calms back down vs drop', S.drop.rotAbs / S.breakdown.rotAbs, '>', 1.6, '×');
  check(sc, 'sampled image region moves between sections', Math.hypot(S.verse.cx - S.chorus.cx, S.verse.cy - S.chorus.cy), '>', 0.1, 'uv');
  // the drop should be anticipated: zoom pulls back before 32 s, beat effect peaks at the hit
  const pre = win(29.0, 29.6), inh = win(31.5, 31.95), hit = win(31.95, 32.4);
  info(sc, 'zoom 3 s before drop → just before drop', [mean(pre.map((r) => r.zoom)), mean(inh.map((r) => r.zoom))].map((x) => +x.toFixed(4)));
  check(sc, 'pre-drop inhale (zoom eases back before the hit)', mean(pre.map((r) => r.zoom)) - mean(inh.map((r) => r.zoom)), '>', 0.005);
  const hp = hit.reduce((b, r) => (r.beatFx > b.beatFx ? r : b), { beatFx: -1 });
  check(sc, 'drop hit: beat-effect peak lands on 32.0 s', Math.abs(hp.t - 32) * 1000, '<=', 40, `ms (peak ${hp.beatFx.toFixed(2)} at ${hp.t.toFixed(3)} s)`);
  check(sc, 'no page errors', errs.length, '==', 0, errs.slice(0, 2).join(' | '));
  metrics[sc] = { ...m, sections: S, analysis: sum };
  fs.writeFileSync(path.join(RES, 'trace-structure.json'), JSON.stringify(rows));
  await ctx.close();
}

// ═══ 3. ambient pad: no transients, must still evolve ══════════════════════
if (want('pad')) {
  const sc = 'pad'; console.log('\n▶ ' + sc);
  const { ctx, page, errs } = await open({ w: 640, h: 360, track: 'pad', seg: 10 });
  const sum = await page.evaluate(() => __kaleido.summary());
  check(sc, 'beat confidence stays low (no fake pulse)', sum.beatConf, '<', 0.25);
  await begin(page);
  await page.waitForTimeout(1200);
  await traceStart(page, { diff: true });
  const g0 = await grab(page);
  await shot(page, 'pad-a', 'pad.wav — early');
  await page.waitForTimeout(18000);
  const g1 = await grab(page);
  await shot(page, 'pad-b', 'pad.wav — 18 s later');
  const rows = await traceStop(page);
  const m = calm(rows, sc);
  check(sc, 'beat-effect intensity stays near zero (max)', maxOf(rows.map((r) => r.beatFx)), '<', 0.08);
  const hueSpan = maxOf(rows.map((r) => r.hue)) - Math.min(...rows.map((r) => r.hue));
  let path_ = 0; for (let i = 1; i < rows.length; i++) path_ += Math.hypot(rows[i].cx - rows[i - 1].cx, rows[i].cy - rows[i - 1].cy);
  check(sc, 'hue evolves over 18 s', hueSpan, '>', 15, '°');
  check(sc, 'sampled region wanders', path_, '>', 0.05, 'uv path length');
  check(sc, 'frame visibly different after 18 s', grabDiff(g0, g1), '>', 12, '(mean |Δluma|, 0–255)');
  check(sc, 'never frozen: median per-frame change', m.diffP50, '>', 0.15);
  check(sc, 'no page errors', errs.length, '==', 0, errs.slice(0, 2).join(' | '));
  metrics[sc] = { ...m, analysis: sum, hueSpan, path: path_ };
  await ctx.close();
}

// ═══ 4. silence: drifts, never frozen ══════════════════════════════════════
if (want('silence')) {
  const sc = 'silence'; console.log('\n▶ ' + sc);
  const { ctx, page, errs } = await open({ w: 640, h: 360, track: 'silence' });
  await begin(page);
  await page.waitForTimeout(1500);
  await traceStart(page, { diff: true });
  const g0 = await grab(page);
  await page.waitForTimeout(10000);
  const g1 = await grab(page);
  const rows = await traceStop(page);
  const m = calm(rows, sc);
  check(sc, 'rotation never stops (min |°/s|)', Math.min(...rows.map((r) => Math.abs(r.rotVel))), '>', 1);
  check(sc, 'inner flow never stops (min |°/s|)', Math.min(...rows.map((r) => Math.abs(r.imgRotVel))), '>', 1);
  const secs = []; for (let s = 0; s < 9; s++) { const rs = rows.filter((r) => r.now - rows[0].now >= s * 1000 && r.now - rows[0].now < (s + 1) * 1000 && r.diff >= 0); secs.push(mean(rs.map((r) => r.diff))); }
  check(sc, 'every second shows motion (min mean frame diff)', Math.min(...secs), '>', 0.05);
  check(sc, 'frame visibly different after 10 s', grabDiff(g0, g1), '>', 8);
  check(sc, 'no beat effects on silence (max)', maxOf(rows.map((r) => r.beatFx)), '==', 0);
  check(sc, 'no NaN in trace', rows.some((r) => Object.values(r).some((v) => typeof v === 'number' && !Number.isFinite(v))), '==', false);
  check(sc, 'no page errors', errs.length, '==', 0, errs.slice(0, 2).join(' | '));
  metrics[sc] = m;
  await ctx.close();
}

// ═══ 4b. tempo sweep (analysis only): other tempi, swing, half-time ════════
if (want('tempo')) {
  const sc = 'tempo'; console.log('\n▶ ' + sc);
  const { ctx, page, errs } = await open({ w: 640, h: 360 });
  await page.addScriptTag({ url: base + '/test/lib/synth.js' });
  await page.evaluate(async (fx) => { await __kaleido.loadImage(fx + 'painterly.png'); }, FIX);
  const cases = [[72, {}], [90, { swing: 0.6 }], [105, {}], [128, {}], [140, { halfTimeSnare: true }], [174, {}]];
  const rows = [];
  for (const [bpm, o] of cases) {
    const r = await page.evaluate(async ([bpm, o]) => {
      const t = await __synth.loop(bpm, o);
      const blob = await (await fetch('data:audio/wav;base64,' + t.b64)).blob();
      await __kaleido.loadAudio(blob);
      const s = __kaleido.summary(), beats = __kaleido.beats();
      return { bpm: s.bpm, conf: s.beatConf, beats, truth: t.truth.beats };
    }, [bpm, o]);
    const ratio = r.bpm / bpm;
    const octave = [0.5, 1, 2, 2 / 3, 1.5].reduce((b, x) => (Math.abs(ratio - x) < Math.abs(ratio - b) ? x : b), 1);
    // beat accuracy against the truth grid at the detected metrical level
    // at double time the off-beats are legitimate beats too
    const grid = octave === 2 ? r.truth.flatMap((b, i) => (i + 1 < r.truth.length ? [b, (b + r.truth[i + 1]) / 2] : [b])) : r.truth;
    const hits = r.beats.filter((b) => b > 1 && b < r.truth.at(-1) - 0.5).map((b) => Math.min(...grid.map((x) => Math.abs(x - b))));
    const within = hits.filter((e) => e <= 0.04).length / Math.max(1, hits.length);
    const label = `${bpm} BPM${o.swing ? ' swung' : ''}${o.halfTimeSnare ? ' half-time' : ''}`;
    rows.push({ label, detected: r.bpm, conf: r.conf, octave, within });
    check(sc, `${label}: tempo within 2% (octave ×${octave === 1 ? '1' : octave.toFixed(2)} accepted)`, Math.abs(ratio / octave - 1) * 100, '<', 2, `detected ${r.bpm.toFixed(1)}, conf ${r.conf.toFixed(2)}`);
    check(sc, `${label}: tracked beats land on true beats (±40 ms)`, within, '>=', 0.9, `(n=${hits.length})`);
  }
  check(sc, 'no page errors', errs.length, '==', 0, errs.slice(0, 2).join(' | '));
  metrics[sc] = rows;
  await ctx.close();
}

// ═══ 5. performance ════════════════════════════════════════════════════════
if (want('perf')) {
  const sc = 'perf'; console.log('\n▶ ' + sc);
  const gpu = await (async () => { const { ctx, page } = await open({}); const r = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); const e = gl && gl.getExtension('WEBGL_debug_renderer_info'); return gl ? gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : 'none'; }); await ctx.close(); return r; })();
  info(sc, 'GPU in this environment', gpu, /swiftshader/i.test(gpu) ? '— software rasteriser on CPU: frame rates below are NOT representative of real GPUs' : '');
  const runs = [
    { label: '1920×1080, 16 seg, WebGL2, scale 1.0 (forced)', w: 1920, h: 1080, scale: 1 },
    { label: '1920×1080, 16 seg, WebGL2, scale 0.5 (forced)', w: 1920, h: 1080, scale: 0.5 },
    { label: '1920×1080, 16 seg, WebGL2, adaptive', w: 1920, h: 1080, scale: 0, secs: 14 },
    { label: '1280×720, 16 seg, WebGL2, adaptive', w: 1280, h: 720, scale: 0, secs: 10 },
    { label: '1920×1080, 16 seg, Canvas2D fallback, scale 1.0 (forced)', w: 1920, h: 1080, scale: 1, url: '&renderer=2d' },
    { label: '1920×1080, 16 seg, Canvas2D fallback, adaptive', w: 1920, h: 1080, url: '&renderer=2d', secs: 14 },
  ];
  metrics[sc] = { gpu, runs: [] };
  for (const r of runs) {
    const { ctx, page } = await open({ w: r.w, h: r.h, track: 'drums120', seg: 16, scale: r.scale, url: r.url ? base + '/kaleidoscope.html?debug' + r.url : '' });
    await begin(page);
    await page.waitForTimeout((r.secs || 6) * 1000 - 3000);
    await traceStart(page, { diff: false });
    await page.waitForTimeout(3000);
    const rows = await traceStop(page);
    const dts = rows.slice(1).map((x) => x.dt * 1000), cpu = rows.map((x) => x.cpu);
    const res = { label: r.label, fps: 1000 / q(dts, 0.5), p95ms: q(dts, 0.95), jsMs: q(cpu, 0.5), jsMsP95: q(cpu, 0.95), scale: rows.at(-1).renderScale, renderer: await page.evaluate(() => __kaleido.renderer) };
    metrics[sc].runs.push(res);
    info(sc, r.label, `${res.fps.toFixed(1)} fps (p95 ${res.p95ms.toFixed(0)} ms), JS ${res.jsMs.toFixed(2)} ms/frame, final scale ${res.scale.toFixed(2)}`);
    await ctx.close();
  }
  const js = maxOf(metrics[sc].runs.filter((r) => r.renderer === 'webgl2').map((r) => r.jsMsP95));
  check(sc, 'WebGL2: JS (CPU) cost per frame p95 — 60 fps budget is 16.7 ms', js, '<', 2, 'ms');
}

// ═══ 6. robustness / features ══════════════════════════════════════════════
if (want('robust')) {
  const sc = 'robust'; console.log('\n▶ ' + sc);
  {
    const { ctx, page, errs } = await open({ w: 1280, h: 720 });
    await shot(page, 'ui-entry-empty', 'entry screen');
    await page.evaluate(async (fx) => { await __kaleido.load({ image: fx + 'painterly.png', audio: fx + 'drums120.wav' }); }, FIX);
    await page.waitForTimeout(800);
    await shot(page, 'ui-entry-loaded', 'entry screen, both files loaded (bpm shown)');
    for (let i = 0; i < 4; i++) { await begin(page); await page.waitForTimeout(600); await page.evaluate(() => __kaleido.exit()); await page.waitForTimeout(300); }
    const c = await page.evaluate(() => __kaleido.S.counters);
    check(sc, 'Begin/Exit ×4: GainNodes created', c.gainNodes, '==', 1);
    check(sc, 'Begin/Exit ×4: AnalyserNodes created', c.analysers, '==', 1);
    check(sc, 'object URLs all revoked', c.urlsMade - c.urlsRevoked, '==', 0);
    await begin(page);
    await page.mouse.move(400, 300);
    await page.waitForTimeout(400);
    await shot(page, 'ui-controls', 'player with controls visible');
    await page.waitForTimeout(3600);
    const idle = await page.evaluate(() => document.body.classList.contains('idle'));
    check(sc, 'controls auto-hide after 3.2 s idle', idle, null, null);
    // keyboard: space pause, M cycles mode, arrows seek
    const p0 = await page.evaluate(() => __kaleido.pos());
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250);
    const p1 = await page.evaluate(() => __kaleido.pos());
    check(sc, 'ArrowRight seeks +5 s', p1 - p0, '>', 4.5);
    await traceStart(page, { diff: true });
    await page.keyboard.press('Space'); await page.waitForTimeout(1500);
    const paused = await page.evaluate(() => !__kaleido.S.isPlaying);
    const afterPause = (await traceStop(page)).slice(-5);
    check(sc, 'Space pauses', paused, null, null);
    check(sc, 'beat effects fade out while paused', maxOf(afterPause.map((r) => r.beatFx)), '<', 0.02);
    await page.keyboard.press('Space');
    await page.keyboard.press('m'); const md = await page.evaluate(() => __kaleido.S.mode);
    check(sc, 'M cycles motion mode', md, '==', 'vivid');
    // seek / theme / segment changes must not produce hard cuts
    await page.waitForTimeout(1000);
    await traceStart(page, { diff: true });
    await page.evaluate(() => __kaleido.seek(20)); await page.waitForTimeout(1200);
    await page.evaluate(() => __kaleido.setTheme('inferno')); await page.waitForTimeout(1500);
    await page.evaluate(() => __kaleido.setSegments(14)); await page.waitForTimeout(1500);
    await page.evaluate(() => __kaleido.setTheme('aurora')); await page.waitForTimeout(1500);
    const rows = await traceStop(page);
    const d60 = rows.slice(1).filter((r) => r.diff >= 0).map((r) => r.diff / Math.max(1, r.dt * 60));
    check(sc, 'seek + theme + segment changes: max frame diff per 60 Hz frame', maxOf(d60), '<', 12);
    check(sc, 'no page errors', errs.length, '==', 0, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  { // themes gallery
    const { ctx, page } = await open({ w: 960, h: 540, track: 'drums120', seg: 12 });
    await begin(page);
    for (const th of ['prismatic', 'inferno', 'aurora', 'silver']) { await page.evaluate((t) => __kaleido.setTheme(t), th); await page.waitForTimeout(1800); await shot(page, 'theme-' + th, 'theme: ' + th); }
    await ctx.close();
  }
  { // edge-case images: no empty regions
    for (const [img, seg] of [['tall-alpha.png', 16], ['tiny.png', 6], ['painterly.png', 4]]) {
      const { ctx, page } = await open({ w: 960, h: 540, track: 'drums120', image: img, seg });
      await begin(page); await page.waitForTimeout(2500);
      const worst = { darkFracCenter: 0 };
      for (let i = 0; i < 4; i++) { const st = grabStats(await grab(page)); if (st.darkFracCenter >= worst.darkFracCenter) Object.assign(worst, st); await page.waitForTimeout(700); }
      await shot(page, 'img-' + img.replace('.png', ''), `${img}, ${seg} segments`);
      check(sc, `${img} @ ${seg} seg: near-black pixels in centre (worst of 4)`, worst.darkFracCenter * 100, '<', 3, '%');
      await ctx.close();
    }
  }
  { // reduced motion → calm
    const { ctx, page } = await open({ w: 800, h: 450, reduced: true });
    check(sc, 'prefers-reduced-motion defaults to Calm', await page.evaluate(() => __kaleido.S.mode), '==', 'calm');
    await ctx.close();
  }
  { // missing WebGL2 → Canvas2D fallback
    const kill = () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return /webgl/.test(t) ? null : g.call(this, t, o); }; };
    const { ctx, page, errs } = await open({ w: 960, h: 540, track: 'drums120', seg: 8, initScript: kill });
    await begin(page); await page.waitForTimeout(2500);
    check(sc, 'no WebGL → Canvas2D fallback chosen', await page.evaluate(() => __kaleido.renderer), '==', 'canvas2d');
    const st = grabStats(await grab(page));
    check(sc, 'Canvas2D fallback: near-black in centre', st.darkFracCenter * 100, '<', 3, '%');
    await shot(page, 'fallback-canvas2d', 'Canvas2D fallback (WebGL disabled)');
    check(sc, 'Canvas2D fallback: no page errors', errs.length, '==', 0, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  { // no Worker → time-sliced main-thread analysis gives the same answer
    const { ctx, page, errs } = await open({ w: 640, h: 360, track: 'drums120', initScript: () => { window.Worker = undefined; } });
    const sum = await page.evaluate(() => __kaleido.summary());
    check(sc, 'no Worker → main-thread analysis', sum.analysisMode, '==', 'main-thread');
    check(sc, 'main-thread analysis: same tempo', Math.abs(sum.bpm - 120), '<', 1, `(${sum.bpm.toFixed(2)})`);
    check(sc, 'main-thread analysis: no page errors', errs.length, '==', 0, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  { // very short, low-sample-rate clip
    const { ctx, page, errs } = await open({ w: 640, h: 360 });
    await page.addScriptTag({ url: base + '/test/lib/synth.js' });
    const r = await page.evaluate(async (fx) => {
      const t = await __synth.tone(0.6, 22050);
      await __kaleido.load({ image: fx + 'tiny.png', audio: await (await fetch('data:audio/wav;base64,' + t.b64)).blob() });
      await __kaleido.begin(); await new Promise((res) => setTimeout(res, 1500));
      return { s: __kaleido.summary(), playing: __kaleido.S.isPlaying };
    }, FIX);
    check(sc, '0.6 s / 22.05 kHz clip: analyses, plays to the end, no errors', errs.length === 0 && r.s.scenes >= 1 && !r.playing, null, null, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  { // analysis failure → live-analyser fallback still reacts
    const { ctx, page, errs } = await open({ w: 640, h: 360, track: 'drums120' });
    await page.evaluate(() => { __kaleido.S.analysis = null; });
    await begin(page); await page.waitForTimeout(1500);
    await traceStart(page, { diff: true }); await page.waitForTimeout(5000);
    const rows = await traceStop(page);
    const pk = peaks(rows, 'beatFx', 0.05, 0.25).length;
    check(sc, 'live-analyser fallback: reacts to beats (peaks in 5 s)', pk, '>=', 6);
    check(sc, 'live-analyser fallback: no page errors', errs.length, '==', 0, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  { // double-click: file:// URL, fixtures fetched over CORS
    const url = pathToFileURL(path.join(root, 'kaleidoscope.html')).href + '?debug';
    const { ctx, page, errs } = await open({ w: 960, h: 540, url });
    await page.evaluate(async (fx) => { await __kaleido.load({ image: fx + 'painterly.png', audio: fx + 'pad.wav' }); }, FIX);
    const mode = await page.evaluate(() => __kaleido.summary().analysisMode);
    check(sc, 'opened via file:// — analysis runs in a Worker', mode, '==', 'worker');
    await begin(page); await page.waitForTimeout(1500);
    check(sc, 'opened via file:// — renders (WebGL2)', await page.evaluate(() => __kaleido.renderer), '==', 'webgl2');
    check(sc, 'opened via file:// — no page errors', errs.length, '==', 0, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  { // offline fonts: block Google Fonts and make sure the page still renders promptly
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
    const page = await ctx.newPage(); const t0 = Date.now();
    await page.goto(base + '/kaleidoscope.html', { waitUntil: 'load' });
    check(sc, 'fonts blocked (offline): page load time', Date.now() - t0, '<', 3000, 'ms');
    await shot(page, 'ui-entry-offline-fonts', 'entry screen with Google Fonts blocked (system fallbacks)');
    await ctx.close();
  }
  { // phone layout
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage(); await page.goto(base + '/kaleidoscope.html?debug');
    await page.evaluate(async (fx) => { await __kaleido.load({ image: fx + 'painterly.png', audio: fx + 'drums120.wav' }); await __kaleido.begin(); }, FIX);
    await page.mouse.move(100, 100); await page.waitForTimeout(800);
    await shot(page, 'ui-phone', 'phone width (390 px) with controls');
    const overflow = await page.evaluate(() => document.querySelector('.controls-inner').scrollWidth - document.querySelector('.controls-inner').clientWidth);
    check(sc, 'phone: controls do not overflow horizontally', overflow, '<=', 0, 'px');
    await ctx.close();
  }
}

// ═══ report ════════════════════════════════════════════════════════════════
try { // contact sheet of all screenshots
  const files = fs.readdirSync(SHOTS).filter((f) => /\.(jpg|png)$/.test(f)).sort();
  const page = await browser.newPage();
  await page.goto(base + '/kaleidoscope.html');      // same origin as the shots, so the canvas isn't tainted
  const data = await page.evaluate(async ([b, files]) => {
    const ims = await Promise.all(files.map((f) => new Promise((res) => { const im = new Image(); im.onload = () => res([f, im]); im.onerror = () => res(null); im.src = b + '/test/results/shots/' + f; })));
    const ok = ims.filter(Boolean), cw = 384, ch = 216, cols = 4, rows = Math.ceil(ok.length / cols);
    const c = document.createElement('canvas'); c.width = cols * cw; c.height = rows * (ch + 18); const g = c.getContext('2d');
    g.fillStyle = '#060608'; g.fillRect(0, 0, c.width, c.height); g.font = '11px monospace'; g.fillStyle = '#ccc';
    ok.forEach(([f, im], i) => { const x = (i % cols) * cw, y = Math.floor(i / cols) * (ch + 18); const k = Math.min(cw / im.width, ch / im.height); g.drawImage(im, x + (cw - im.width * k) / 2, y, im.width * k, im.height * k); g.fillText(f, x + 6, y + ch + 13); });
    return c.toDataURL('image/jpeg', 0.85);
  }, [base, files]);
  fs.writeFileSync(path.join(RES, 'contact-sheet.jpg'), Buffer.from(data.split(',')[1], 'base64'));
  await page.close();
} catch (e) { console.log('contact sheet failed:', e.message); }
await browser.close(); srv.close();
const prev = fs.existsSync(path.join(RES, 'metrics.json')) && only ? JSON.parse(fs.readFileSync(path.join(RES, 'metrics.json'), 'utf8')) : {};
fs.writeFileSync(path.join(RES, 'metrics.json'), JSON.stringify({ ...prev, ...metrics, results: [...(prev.results || []).filter((r) => !results.some((n) => n.scenario === r.scenario)), ...results] }, null, 1));
const all = JSON.parse(fs.readFileSync(path.join(RES, 'metrics.json'), 'utf8')).results;
const failed = all.filter((r) => r.pass === false);
let md = `# Kaleidoscope test report\n\nGenerated ${new Date().toISOString()} · ${all.filter((r) => r.pass).length} passed · ${failed.length} failed · ${all.filter((r) => r.pass === null).length} informational\n\n`;
let lastSc = '';
for (const r of all) {
  if (r.scenario !== lastSc) { md += `\n## ${r.scenario}\n\n| | check | value | limit | note |\n|---|---|---|---|---|\n`; lastSc = r.scenario; }
  md += `| ${r.pass === null ? 'ℹ' : r.pass ? '✅' : '❌'} | ${r.name} | ${fmt(r.value)} | ${r.limit} | ${String(r.note).replace(/\|/g, '/')} |\n`;
}
const allShots = fs.readdirSync(SHOTS).filter((f) => /\.(jpg|png)$/.test(f)).sort();
md += `\n## Screenshots\n\n![contact sheet](contact-sheet.jpg)\n\n` + allShots.map((f) => `![${f}](shots/${f})`).join('\n') + '\n';
fs.writeFileSync(path.join(RES, 'report.md'), md);
console.log(`\n${failed.length ? '✗' : '✓'} ${all.filter((r) => r.pass).length} passed, ${failed.length} failed → test/results/report.md`);
process.exit(failed.length ? 1 : 0);

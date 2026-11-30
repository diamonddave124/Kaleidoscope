import { createRequire } from 'node:module'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { serve } from './server.mjs';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { srv, base } = await serve(root);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(base + '/kaleidoscope.html?debug');
await page.evaluate(async (b) => { await __kaleido.load({ image: b + '/test/fixtures/painterly.png', audio: b + '/test/fixtures/drums120.wav' }); __kaleido.setMode('vivid'); await __kaleido.begin(); }, base);
await page.waitForTimeout(3000);
await page.evaluate(() => __kaleido.trace.start({ diff: true }));
const marks = [];
const ev = async (name, fn) => { marks.push([name, await page.evaluate(() => performance.now())]); await page.evaluate(fn); await page.waitForTimeout(1500); };
await page.waitForTimeout(1500); marks.push(['none', 0]);
await ev('seek', () => __kaleido.seek(20));
await ev('theme-inferno', () => __kaleido.setTheme('inferno'));
await ev('seg14', () => __kaleido.setSegments(14));
await ev('theme-aurora', () => __kaleido.setTheme('aurora'));
await ev('seg4', () => __kaleido.setSegments(4));
const rows = await page.evaluate(() => __kaleido.trace.stop());
for (let i = 0; i < marks.length; i++) {
  const a = marks[i][1], b = i + 1 < marks.length ? marks[i + 1][1] : 1e12;
  const rs = rows.filter((r) => r.now >= (a || rows[0].now) && r.now < b && r.diff >= 0);
  const d = rs.map((r) => r.diff / Math.max(1, r.dt * 60)).sort((x, y) => x - y);
  console.log(marks[i][0].padEnd(14), 'max', d.at(-1).toFixed(2), 'p50', d[d.length >> 1].toFixed(2));
}
const top = rows.slice(1).map(r => ({ ...r, d60: r.diff / Math.max(1, r.dt * 60) })).sort((a, b) => b.d60 - a.d60).slice(0, 8);
for (const r of top) console.log("t", r.t.toFixed(3), "d60", r.d60.toFixed(2), "dt", (r.dt*1000).toFixed(1), "fx", r.beatFx.toFixed(2), "exp", r.exposure.toFixed(3), "bloom", r.bloom.toFixed(3), "chroma", r.chroma.toFixed(4), "spark", r.sparkD.toFixed(3), "scale", r.renderScale.toFixed(2));
await browser.close(); srv.close();

// Dev helper: render a track for a few seconds and screenshot.  node test/lib/look.mjs track secs w h [mode] [seg] [theme] [image]
import { createRequire } from 'node:module'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import fs from 'node:fs';
import { serve } from './server.mjs';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)); const root = path.resolve(here, '../..');
const [track = 'drums120', secs = '6', W = '1280', H = '720', mode = 'balanced', seg = '8', theme = 'prismatic', image = 'painterly.png', start = '0', extra = ''] = process.argv.slice(2);
const outDir = process.env.OUT || '/tmp/claude-0/-home-user-Kaleidoscope/58515f27-be99-5817-b7c7-fbf1b708c114/scratchpad/look'; fs.mkdirSync(outDir, { recursive: true });
const { srv, base } = await serve(root);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: +W, height: +H } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() !== 'log') console.log('[page]', m.type(), m.text()); });
await page.goto(base + '/kaleidoscope.html?debug' + extra);
await page.evaluate(async ([b, t, img, mode, seg, theme]) => {
  await __kaleido.load({ image: b + '/test/fixtures/' + img, audio: b + '/test/fixtures/' + t + '.wav' });
  __kaleido.setMode(mode); __kaleido.setSegments(+seg); __kaleido.setTheme(theme);
  await __kaleido.begin();
}, [base, track, image, mode, seg, theme]);
if (+start) await page.evaluate((s) => __kaleido.seek(s), +start);
await page.evaluate(() => __kaleido.trace.start({}));
const n = Math.max(1, Math.round(+secs / 1.5));
for (let i = 0; i < n; i++) { await page.waitForTimeout(1500); await page.screenshot({ path: `${outDir}/${track}-${i}.png` }); }
const rows = await page.evaluate(() => __kaleido.trace.stop());
const dts = rows.map(r => r.dt * 1000).sort((a, b) => a - b);
console.log('frames', rows.length, 'median dt', dts[dts.length >> 1].toFixed(1), 'ms  p95', dts[Math.floor(dts.length * .95)].toFixed(1), 'scale', rows.at(-1).renderScale.toFixed(2), 'renderer', await page.evaluate(() => __kaleido.renderer));
console.log('errors', await page.evaluate(() => __kaleido.errors));
await browser.close(); srv.close();

import { createRequire } from 'node:module'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { serve } from './server.mjs';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { srv, base } = await serve(root);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', ...(process.env.ARGS ? process.env.ARGS.split(' ') : [])] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(base + '/kaleidoscope.html?debug' + (process.env.Q || ''));
await page.evaluate(async (b) => { await __kaleido.load({ image: b + '/test/fixtures/painterly.png', audio: b + '/test/fixtures/drums120.wav' }); __kaleido.setSegments(16); await __kaleido.begin(); }, base);
console.log(await page.evaluate(() => __kaleido.renderer));
for (const sc of (process.env.SC || '1,0.75,0.5,0.35').split(',').map(Number)) {
  await page.evaluate((s) => __kaleido.setRenderScale(s), sc);
  await page.waitForTimeout(800);
  await page.evaluate(() => __kaleido.trace.start({}));
  await page.waitForTimeout(3000);
  const rows = await page.evaluate(() => __kaleido.trace.stop());
  const d = rows.map(r => r.dt * 1000).sort((a, b) => a - b), c = rows.map(r => r.cpu).sort((a, b) => a - b);
  console.log(`scale ${sc}: ${(1000 / d[d.length >> 1]).toFixed(1)} fps (median ${d[d.length >> 1].toFixed(1)}ms, p95 ${d[Math.floor(d.length * .95)].toFixed(1)}) js ${c[c.length >> 1].toFixed(2)}ms`);
}
await browser.close(); srv.close();

// Generates synthetic test audio (WAV) + images into test/fixtures/.
//   node test/gen-fixtures.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, 'fixtures');
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');
await page.addScriptTag({ path: path.join(here, 'lib/synth.js') });
const truth = {};
for (const name of ['drums120', 'pad', 'structure', 'silence']) {
  const r = await page.evaluate((n) => window.__synth.track(n), name);
  fs.writeFileSync(path.join(out, name + '.wav'), Buffer.from(r.b64, 'base64'));
  truth[name] = { ...r.truth, duration: r.duration };
  console.log('wrote', name + '.wav', r.duration.toFixed(1) + 's');
}
fs.writeFileSync(path.join(out, 'truth.json'), JSON.stringify(truth, null, 1));
const imgs = await page.evaluate(() => window.__synth.images());
for (const [k, v] of Object.entries(imgs)) { fs.writeFileSync(path.join(out, k), Buffer.from(v, 'base64')); console.log('wrote', k); }
await browser.close();

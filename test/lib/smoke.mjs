// Dev helper: print analysis summary for fixtures.  node test/lib/smoke.mjs [tracks]
import { createRequire } from 'node:module'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { serve } from './server.mjs';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { srv, base } = await serve(root);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => console.log('[page]', m.type(), m.text()));
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(base + '/kaleidoscope.html?debug');
for (const t of (process.argv[2] || 'drums120,pad,structure,silence').split(',')) {
  const t0 = Date.now();
  const s = await page.evaluate(async ([b, t]) => {
    await __kaleido.load({ image: b + '/test/fixtures/painterly.png', audio: b + '/test/fixtures/' + t + '.wav' });
    const s = __kaleido.summary(); s.firstBeats = __kaleido.beats().slice(0, 8).map(x => +x.toFixed(3)); s.firstOnsets = __kaleido.onsets().slice(0, 10).map(x => +x.toFixed(3));
    return s;
  }, [base, t]);
  console.log('=====', t, (Date.now() - t0) + 'ms'); console.log(JSON.stringify(s, null, 0));
}
await browser.close(); srv.close();

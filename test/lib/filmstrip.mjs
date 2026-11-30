// Frame-exact filmstrip around a moment, via __kaleido.offline().
//   node test/lib/filmstrip.mjs track t0 "offsets" mode seg out.png [w h]
import { createRequire } from 'node:module'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import fs from 'node:fs';
import { serve } from './server.mjs';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [track = 'structure', t0 = '24', offs = '-0.1,-0.05,0,0.05,0.1,0.2,0.35,0.5', mode = 'balanced', seg = '8', out = 'strip.png', W = '640', H = '360', image = 'painterly.png'] = process.argv.slice(2);
const { srv, base } = await serve(root);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: +W, height: +H } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(base + '/kaleidoscope.html?debug');
const times = offs.split(',').map((o) => +t0 + +o);
const strip = await page.evaluate(async ([b, tr, img, mode, seg, times, offs]) => {
  await __kaleido.load({ image: b + '/test/fixtures/' + img, audio: b + '/test/fixtures/' + tr + '.wav' });
  __kaleido.setMode(mode); __kaleido.setSegments(+seg); __kaleido.setAdaptive(false); __kaleido.setRenderScale(1);
  await __kaleido.begin(); await new Promise((r) => setTimeout(r, 300));
  const shots = await __kaleido.offline(times[0], times, { warm: 10 });
  const imgs = await Promise.all(times.map((t) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = shots[t]; })));
  const w = imgs[0].width, h = imgs[0].height, cols = 4, rows = Math.ceil(imgs.length / cols);
  const c = document.createElement('canvas'); c.width = w * cols; c.height = h * rows; const g = c.getContext('2d');
  imgs.forEach((im, i) => { g.drawImage(im, (i % cols) * w, Math.floor(i / cols) * h); g.fillStyle = '#fff'; g.font = '14px monospace'; g.fillText((offs[i] >= 0 ? '+' : '') + Math.round(offs[i] * 1000) + ' ms', (i % cols) * w + 8, Math.floor(i / cols) * h + 20); });
  return c.toDataURL('image/png');
}, [base, track, image, mode, seg, times, offs.split(',').map(Number)]);
fs.writeFileSync(out, Buffer.from(strip.split(',')[1], 'base64'));
console.log('wrote', out);
await browser.close(); srv.close();

// Builds the image assets from the real pages (run after `npm run sync`):
//   site/assets/walima-card.jpg     full card image (2400 × 3000 px, the card is 4:5) to save / forward on WhatsApp
//   site/assets/card-preview.webp   preview shown on the invitation page (and its tiny stand-in in index.html)
//   site/assets/og-image.jpg        1200x630 link preview (WhatsApp, iMessage…), kept under 250 KB
//   site/assets/apple-touch-icon.png, favicon.svg
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { lqip, writeLqip } from './lib/lqip.mjs';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = path.join(ROOT, 'site', 'assets');
mkdirSync(ASSETS, { recursive: true });
const PORT = 4182;

const FAVICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<rect width="64" height="64" rx="14" fill="#0E3B2E"/>
<g fill="none" stroke="#C9A24A" stroke-width="2.6" stroke-linejoin="round" transform="translate(32 32)">
<rect x="-14" y="-14" width="28" height="28"/><rect x="-14" y="-14" width="28" height="28" transform="rotate(45)"/></g>
<circle cx="32" cy="32" r="5" fill="#E8D5A3"/></svg>
`;

const srv = spawn(process.execPath, [path.join(ROOT, 'tools', 'serve.mjs'), '--port', String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'msedge' }));
try {
  // 1. card image
  const ctx = await browser.newContext({ viewport: { width: 800, height: 1100 }, deviceScaleFactor: 3 });
  const page = await ctx.newPage();
  await page.goto(`http://localhost:${PORT}/card.html`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: '.card { box-shadow: none !important; }' });
  // the card fades in once its fonts are ready: capture only when it is fully there (a faded capture
  // once shipped pale card images)
  await page.waitForFunction(() => document.documentElement.classList.contains('fonts-ok')
    && getComputedStyle(document.getElementById('stage')).opacity === '1', null, { timeout: 15000 });
  await page.waitForTimeout(200);
  const png = await page.locator('.card').screenshot({ animations: 'disabled' });
  await sharp(png).resize(2400, 3000, { fit: 'cover' }).jpeg({ quality: 88, mozjpeg: true }).toFile(path.join(ASSETS, 'walima-card.jpg'));
  await sharp(png).resize(720, 900).webp({ quality: 82 }).toFile(path.join(ASSETS, 'card-preview.webp'));
  // the blurred stand-in the preview frame shows until the picture arrives (plan 16)
  const indexPath = path.join(ROOT, 'site', 'index.html');
  writeFileSync(indexPath, writeLqip(readFileSync(indexPath, 'utf8'), await lqip(path.join(ASSETS, 'card-preview.webp'))));
  await ctx.close();

  // 2. Open Graph image
  const cardData = `data:image/png;base64,${(await sharp(png).resize(800, 1000).png().toBuffer()).toString('base64')}`;
  // the template names Google Fonts for previewing it on its own; here it uses the site's self-hosted copies of the
  // same fonts, served from the local server (no network needed)
  const og = readFileSync(path.join(ROOT, 'tools', 'templates', 'og.html'), 'utf8').replace('CARD_SRC', cardData)
    .replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/, `<style>${readFileSync(path.join(ROOT, 'tools', 'fonts.css'), 'utf8')}</style>`);
  const ogCtx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  const ogPage = await ogCtx.newPage();
  const ogUrl = `http://localhost:${PORT}/__og.html`;
  await ogPage.route(ogUrl, (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: og }));
  await ogPage.goto(ogUrl, { waitUntil: 'networkidle' });
  await ogPage.evaluate(async () => {
    await Promise.all(['700 40px Amiri', '500 40px "Cormorant Garamond"', '600 40px "Cormorant Garamond"', '40px Gulzar', '600 40px "Noto Nastaliq Urdu"']
      .map((f) => document.fonts.load(f, 'ولیمہ Valima')));
    await document.fonts.ready;
  });
  await ogPage.waitForTimeout(300);
  const ogPng = await ogPage.screenshot();
  let q = 86;
  let buf;
  do { buf = await sharp(ogPng).jpeg({ quality: q, mozjpeg: true }).toBuffer(); q -= 6; } while (buf.length > 240_000 && q > 40);
  writeFileSync(path.join(ASSETS, 'og-image.jpg'), buf);
  await ogCtx.close();

  // 3. icons
  writeFileSync(path.join(ASSETS, 'favicon.svg'), FAVICON);
  await sharp(Buffer.from(FAVICON.replace('rx="14"', 'rx="0"')), { density: 600 }).resize(180, 180).png().toFile(path.join(ASSETS, 'apple-touch-icon.png'));
} finally {
  await browser.close();
  srv.kill();
}
for (const f of ['walima-card.jpg', 'card-preview.webp', 'og-image.jpg', 'apple-touch-icon.png', 'favicon.svg']) {
  console.log(`${f.padEnd(22)} ${(statSync(path.join(ASSETS, f)).size / 1024).toFixed(0)} KB`);
}

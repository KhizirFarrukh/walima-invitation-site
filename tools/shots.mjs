// Screenshots for visual review.
//   node tools/shots.mjs                 default set -> artifacts/shots/
//   node tools/shots.mjs card            only shots whose name contains "card"
//   node tools/shots.mjs intro-frames    a filmstrip of the envelope opening (phone)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'artifacts', 'shots');
const PORT = 4179;
const BASE = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });

const phone = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const desktop = { width: 1366, height: 900, deviceScaleFactor: 1 };
const SHOTS = [
  { name: 'card-square', url: 'card.html', vp: { width: 1000, height: 1100, deviceScaleFactor: 1.5 }, selector: '.card' },
  { name: 'card-guest', url: 'card.html?to=جناب%20خالد%20محمود%20صاحب&s=mm', vp: { width: 1000, height: 1100, deviceScaleFactor: 1.5 }, selector: '.card' },
  { name: 'card-phone', url: 'card.html', vp: phone, full: true },
  { name: 'intro-phone', url: '?intro=1', vp: phone },
  { name: 'intro-phone-light', url: '?intro=1', vp: phone, theme: 'light' },
  { name: 'intro-phone-ur', url: '?intro=1&lang=ur', vp: phone },
  { name: 'intro-guest-phone', url: '?intro=1&lang=ur&to=خالد%20محمود&s=m', vp: phone },
  { name: 'intro-frames', url: '?intro=1', vp: phone, frames: [0, 200, 450, 700, 950, 1250, 1700] },
  { name: 'hero-phone', url: '?intro=0', vp: phone, settle: true },
  { name: 'hero-phone-light', url: '?intro=0', vp: phone, settle: true, theme: 'light' },
  { name: 'hero-phone-ur', url: '?intro=0&lang=ur', vp: phone, settle: true },
  { name: 'hero-phone-ur-light', url: '?intro=0&lang=ur', vp: phone, settle: true, theme: 'light' },
  { name: 'page-phone', url: '?intro=0', vp: phone, full: true, settle: true },
  { name: 'page-phone-ur', url: '?intro=0&lang=ur', vp: phone, full: true, settle: true },
  { name: 'page-phone-light', url: '?intro=0', vp: phone, full: true, settle: true, theme: 'light' },
  { name: 'page-phone-ur-light', url: '?intro=0&lang=ur', vp: phone, full: true, settle: true, theme: 'light' },
  { name: 'page-desktop', url: '?intro=0', vp: desktop, full: true, settle: true },
  { name: 'page-desktop-ur', url: '?intro=0&lang=ur', vp: desktop, full: true, settle: true },
  { name: 'page-desktop-light', url: '?intro=0', vp: desktop, full: true, settle: true, theme: 'light' },
  { name: 'calsheet-phone', url: '?cal', vp: phone, settle: true },
  { name: 'host-phone', url: 'host.html', vp: phone, full: true, prep: 'host' },
  { name: 'host-desktop', url: 'host.html', vp: desktop, full: true, prep: 'host' },
];

async function launch() {
  try { return await chromium.launch(); } catch { return chromium.launch({ channel: 'msedge' }); }
}

const server = spawn(process.execPath, [path.join(ROOT, 'tools', 'serve.mjs'), '--port', String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
const filter = process.argv[2];
const browser = await launch();
try {
  for (const s of SHOTS.filter((x) => !filter || x.name.includes(filter))) {
    const ctx = await browser.newContext({ viewport: { width: s.vp.width, height: s.vp.height }, deviceScaleFactor: s.vp.deviceScaleFactor, isMobile: s.vp.isMobile, hasTouch: s.vp.hasTouch, timezoneId: 'Asia/Karachi', locale: 'en-GB',
      userAgent: s.vp.isMobile ? 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' : undefined });
    // dark is the default; a shot in the light theme saves the guest's choice first
    if (s.theme) await ctx.addCookies([{ name: 'walima_theme', value: s.theme, url: BASE }]);
    const page = await ctx.newPage();
    await page.goto(BASE + s.url, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    if (s.settle) {
      await page.evaluate(() => document.querySelectorAll('.reveal').forEach((e) => e.classList.add('is-in')));
      // full-page captures never scroll, so lazy images would stay empty: load them now
      await page.evaluate(() => Promise.all([...document.querySelectorAll('img[loading="lazy"]')].map((img) => {
        img.loading = 'eager';
        return img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; });
      })));
      await page.waitForTimeout(1600);
    } else {
      await page.waitForTimeout(500);
    }
    if (s.prep === 'host') {
      await page.fill('#s-name', 'ناصر صاحب و اہلِ خانہ');
      await page.selectOption('#s-sal', 'mm');
      await page.fill('#s-phone', '0300 1234567');
      await page.fill('#b-input', 'ناصر صاحب | 0300 1234567 | mm\nمحترمہ شاہدہ بیگم | | f\nMr Ahmed Khan | +44 7700 900123 | m | en');
      // new Urdu text pulls in more font subsets: let the layout settle before clicking
      await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(800);
      // phone emulation keeps the visual viewport shifted after typing, which throws pointer clicks
      // off: press the buttons from script (the e2e tests cover real clicks)
      await page.evaluate(() => { document.activeElement?.blur(); document.getElementById('b-input').dispatchEvent(new Event('blur')); document.getElementById('b-make').click(); });
      await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(800);
      await page.evaluate(() => document.querySelector('#b-rows .sent-toggle').click());
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(300);
    }
    const file = path.join(OUT, `${s.name}.png`);
    if (s.frames) {
      // tap the seal, then capture at the given moments (ms) and lay the frames side by side
      await page.waitForTimeout(800);
      const shots = [];
      const t0 = Date.now();
      await page.locator('#seal').click();
      for (const at of s.frames) {
        const wait = at - (Date.now() - t0);
        if (wait > 0) await page.waitForTimeout(wait);
        shots.push(await page.screenshot({ scale: 'css' }));
      }
      const w = s.vp.width, h = s.vp.height, gap = 12;
      await sharp({ create: { width: shots.length * (w + gap) - gap, height: h, channels: 3, background: '#222' } })
        .composite(shots.map((input, i) => ({ input, left: i * (w + gap), top: 0 }))).png().toFile(file);
      console.log('saved', path.relative(ROOT, file), `(${s.frames.join(', ')} ms)`);
      await ctx.close();
      continue;
    }
    if (s.selector) await page.locator(s.selector).first().screenshot({ path: file });
    else await page.screenshot({ path: file, fullPage: !!s.full });
    console.log('saved', path.relative(ROOT, file));
    await ctx.close();
  }
} finally {
  await browser.close();
  server.kill();
}

// Side-by-side check of two copies of the site (for example the live BLUE site and GREEN, or GREEN on this
// computer). It takes full-page screenshots of both in English and Urdu, light and dark, at five widths, and
// reports every difference in pixels.
//
//   node tools/compare-sites.mjs <address A> <address B> [--widths 360,390,768,1024,1440] [--langs en,ur] [--themes light,dark] [--out .baseline]
//   node tools/compare-sites.mjs https://walima-huzaifa-2027.vercel.app/ http://localhost:4173/
//
// Screenshots go to .baseline/ (git-ignored, never published). Exit code 1 if any pair differs.
// Uses Playwright and sharp from devDependencies (npm install first). This is a test tool: the site itself
// does not use it.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args.splice(i, 2)[1] : dflt; };
const widths = opt('widths', '360,390,768,1024,1440').split(',').map(Number);
const langs = opt('langs', 'en,ur').split(',');
const themes = opt('themes', 'light,dark').split(',');
const out = opt('out', '.baseline');
const share = opt('share', ''); // a Vercel share query (e.g. _vercel_share=...) for protected preview deployments
const [a, b] = args;
if (!a || !b) { console.error('Usage: node tools/compare-sites.mjs <address A> <address B>'); process.exit(2); }
const HEIGHT = { 360: 740, 390: 844, 768: 1024, 1024: 768, 1440: 900 };
// a fixed moment, so the countdown shows the same numbers on both
const NOW = new Date('2026-12-13T12:00:00+05:00');

async function shoot(browser, base, label, lang, theme, width) {
  const ctx = await browser.newContext({ viewport: { width, height: HEIGHT[width] || 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce', locale: 'en-GB', timezoneId: 'Asia/Karachi' });
  const url = new URL(base);
  await ctx.addCookies([
    { name: 'walima_lang', value: lang, domain: url.hostname, path: '/' },
    { name: 'walima_theme', value: theme, domain: url.hostname, path: '/' },
  ]);
  const page = await ctx.newPage();
  await page.clock.setFixedTime(NOW);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  const q = new URLSearchParams(share); q.set('intro', '0');
  // a slow network now and then: try three times
  for (let i = 1; ; i++) {
    try { await page.goto(`${base}${base.includes('?') ? '&' : '?'}${q}`, { waitUntil: 'load', timeout: 45000 }); break; } catch (e) { if (i === 3) throw e; }
  }
  await page.evaluate(() => document.fonts.ready);
  // show everything that would appear on scrolling (reveals, vines), then let it settle
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); }
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-in'));
    scrollTo(0, 0);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
  await page.waitForTimeout(400);
  const file = path.join(out, label, `${lang}-${theme}-${width}.png`);
  mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
  await ctx.close();
  return { file, errors };
}

async function diff(fa, fb) {
  const [ia, ib] = await Promise.all([fa, fb].map((f) => sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
  if (ia.info.width !== ib.info.width || ia.info.height !== ib.info.height) {
    return { size: `${ia.info.width}×${ia.info.height} vs ${ib.info.width}×${ib.info.height}`, pixels: Infinity };
  }
  let pixels = 0, x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  const w = ia.info.width;
  for (let i = 0; i < ia.data.length; i += 4) {
    if (Math.abs(ia.data[i] - ib.data[i]) > 2 || Math.abs(ia.data[i + 1] - ib.data[i + 1]) > 2 || Math.abs(ia.data[i + 2] - ib.data[i + 2]) > 2) {
      pixels++;
      const p = i / 4, x = p % w, y = (p - x) / w;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  // where the differences are: the smallest box around them
  return { size: `${ia.info.width}×${ia.info.height}`, pixels, box: pixels ? { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } : null };
}

const browser = await chromium.launch();
const rows = [];
let bad = 0;
for (const lang of langs) {
  for (const theme of themes) {
    for (const width of widths) {
      const A = await shoot(browser, a, 'A', lang, theme, width);
      const B = await shoot(browser, b, 'B', lang, theme, width);
      const d = await diff(A.file, B.file);
      const errs = [...new Set([...A.errors.map((e) => `A: ${e}`), ...B.errors.map((e) => `B: ${e}`)])];
      if (d.pixels) bad++;
      rows.push({ lang, theme, width, ...d, errors: errs });
      console.log(`${d.pixels ? 'DIFF' : 'same'}  ${lang}-${theme}-${width}  ${d.size}${d.pixels ? `  ${d.pixels} px differ${d.box ? ` in ${d.box.w}×${d.box.h} at ${d.box.x},${d.box.y}` : ''}` : ''}${errs.length ? `  console: ${errs.join(' | ')}` : ''}`);
    }
  }
}
await browser.close();
writeFileSync(path.join(out, 'report.json'), JSON.stringify({ a, b, at: new Date().toISOString(), rows }, null, 2));
console.log(bad ? `\n${bad} of ${rows.length} pairs differ (screenshots in ${out}/A and ${out}/B)` : `\nAll ${rows.length} pairs are identical.`);
process.exit(bad ? 1 : 0);

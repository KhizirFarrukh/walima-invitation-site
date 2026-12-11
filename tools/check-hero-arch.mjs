// Prints how close the hero's text and buttons come to the inner arch line (plan 17), for each width,
// language and font state. Usage: node tools/check-hero-arch.mjs [base-url] [widths]
//   node tools/check-hero-arch.mjs http://localhost:4173 320,360,412,1280
import { chromium } from 'playwright';
import { archInk } from '../tests/lib/arch-ink.mjs';

const base = process.argv[2] || 'http://localhost:4173';
const widths = (process.argv[3] || '320,360,390,412,768,1280').split(',').map(Number);
const browser = await chromium.launch();
for (const fonts of ['web fonts', 'fallback']) for (const lang of ['en', 'ur']) for (const w of widths) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  if (fonts === 'fallback') await page.route('**/*.woff2', (r) => r.abort());
  await page.goto(`${base}/?intro=0&lang=${lang}${process.argv[4] ? '&' + process.argv[4] : ''}`);
  await page.waitForFunction(() => !!window.Walima);
  if (fonts === 'web fonts') await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2500);
  const r = await archInk(page);
  console.log(`${fonts.padEnd(9)} ${lang} ${String(w).padStart(4)}  clearance ${String(r.min).padStart(6)} px  arch ${r.archWidth}×${r.archHeight}${r.worst ? `  closest: ${r.worst.side} at y=${r.worst.y} «${r.worst.what}»` : ''}`);
  await ctx.close();
}
await browser.close();

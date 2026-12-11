// Self-hosted web fonts: downloads the woff2 files once from Google Fonts (all OFL-licensed),
// keeps the Arabic and Latin subsets, and writes tools/fonts.css (@font-face rules with
// unicode-range, so a browser only fetches the files its text needs). `npm run sync` then
// copies tools/fonts.css into every page between the fonts:start / fonts:end markers.
//   node tools/fetch-fonts.mjs
// Self-hosting keeps the page off a third-party, render-blocking stylesheet (LCP on slow
// mobile data) and means opening an invitation makes no request to Google.
import { mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'site', 'assets', 'fonts');
// every family / weight any page uses (a page that never uses one never downloads it)
const FAMILIES = [
  'Amiri:wght@400;700',
  'Cormorant+Garamond:ital,wght@0,500;0,600;1,500',
  'Gulzar',
  'Noto+Nastaliq+Urdu:wght@400;600;700',
];
const KEEP = new Set(['arabic', 'latin', 'latin-ext']);
// a current desktop Chrome, so the API answers with woff2 split by unicode-range
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const cssUrl = `https://fonts.googleapis.com/css2?${FAMILIES.map((f) => `family=${f}`).join('&')}&display=swap`;
const css = await (await fetch(cssUrl, { headers: { 'User-Agent': UA } })).text();
const blocks = [...css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*\{([^}]*)\}/g)];
if (!blocks.length) throw new Error('No @font-face blocks in the Google Fonts response');

mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (f.endsWith('.woff2')) rmSync(path.join(OUT, f));

const files = new Map(); // remote url -> local name (variable fonts share one file across weights)
const rules = [];
let bytes = 0;
for (const [, subset, body] of blocks) {
  if (!KEEP.has(subset)) continue;
  const get = (prop) => (body.match(new RegExp(`${prop}:\\s*([^;]+);`)) || [])[1]?.trim();
  const family = get('font-family').replace(/['"]/g, '');
  const style = get('font-style');
  const weight = get('font-weight');
  const range = get('unicode-range');
  const url = (get('src').match(/url\(([^)]+)\)/) || [])[1];
  if (!files.has(url)) {
    const name = `${family.toLowerCase().replace(/\s+/g, '-')}-${style === 'italic' ? 'italic-' : ''}${weight.replace(/\s+/g, '_')}-${subset}.woff2`;
    const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
    writeFileSync(path.join(OUT, name), buf);
    bytes += buf.length;
    files.set(url, name);
  }
  rules.push(`@font-face { font-family: '${family}'; font-style: ${style}; font-weight: ${weight}; font-display: swap; src: url(assets/fonts/${files.get(url)}) format('woff2'); unicode-range: ${range}; }`);
}

const header = `/* Self-hosted fonts (SIL Open Font License), made by tools/fetch-fonts.mjs.
   npm run sync copies this block into every page (between the fonts:start / fonts:end markers). */\n`;
const FALLBACKS = `/* Cormorant Garamond stand-ins scaled to its width, so the hero keeps its layout while the web font loads (plan 17).
   Measured on the hero names and date (Windows fonts); Iowan Old Style and Noto Serif estimated. */
@font-face { font-family: 'CG Fallback Iowan'; font-weight: 300 500; src: local('Iowan Old Style Roman'), local('IowanOldStyle-Roman'); size-adjust: 85%; }
@font-face { font-family: 'CG Fallback Iowan'; font-weight: 600 800; src: local('Iowan Old Style Bold'), local('IowanOldStyle-Bold'); size-adjust: 82%; }
@font-face { font-family: 'CG Fallback Palatino'; font-weight: 300 500; src: local('Palatino Linotype'), local('PalatinoLinotype-Roman'); size-adjust: 87%; }
@font-face { font-family: 'CG Fallback Palatino'; font-weight: 600 800; src: local('Palatino Linotype Bold'), local('PalatinoLinotype-Bold'); size-adjust: 85%; }
@font-face { font-family: 'CG Fallback Georgia'; font-weight: 300 500; src: local('Georgia'); size-adjust: 88%; }
@font-face { font-family: 'CG Fallback Georgia'; font-weight: 600 800; src: local('Georgia Bold'), local('Georgia-Bold'); size-adjust: 74%; }
@font-face { font-family: 'CG Fallback Noto'; font-weight: 300 500; src: local('Noto Serif'), local('NotoSerif-Regular'); size-adjust: 85%; }
@font-face { font-family: 'CG Fallback Noto'; font-weight: 600 800; src: local('Noto Serif Bold'), local('NotoSerif-Bold'); size-adjust: 78%; }
@font-face { font-family: 'CG Fallback Times'; font-weight: 300 500; src: local('Times New Roman'), local('TimesNewRomanPSMT'); size-adjust: 96%; }
@font-face { font-family: 'CG Fallback Times'; font-weight: 600 800; src: local('Times New Roman Bold'), local('TimesNewRomanPS-BoldMT'); size-adjust: 88%; }
`;
writeFileSync(path.join(ROOT, 'tools', 'fonts.css'), header + rules.join('\n') + '\n' + FALLBACKS);
console.log(`${files.size} font files (${Math.round(bytes / 1024)} KB) in site/assets/fonts, ${rules.length} @font-face rules in tools/fonts.css`);

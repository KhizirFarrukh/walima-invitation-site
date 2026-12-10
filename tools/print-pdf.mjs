// Print-ready PDFs of the invitation cards, for the printing press or a home printer.
//   node tools/print-pdf.mjs                       blank cards (the name line left empty)
//   node tools/print-pdf.mjs --to "ناصر صاحب" --s mm   one personalised card
// Writes artifacts/print/:
//   walima-card-square.pdf   8 × 8 in, full bleed of the square card (for the press)
//   walima-card-a4.pdf       the card centred on A4 with trim marks (home printing)
//   walima-card-a5.pdf       the same on A5
//   walima-card-letter.pdf   the same on US Letter
//   walima-card-template.pdf the root "Walima Invitation Card.html" (8 × 8 in)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'artifacts', 'print');
const PORT = 4183;
const arg = (name) => { const i = process.argv.indexOf(`--${name}`); return i >= 0 ? process.argv[i + 1] : ''; };
const to = arg('to');
const sal = arg('s') || 'x';
const suffix = to ? `-${to.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')}` : '';

mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, [path.join(ROOT, 'tools', 'serve.mjs'), '--port', String(PORT)], { stdio: 'ignore' });
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'msedge' }));

async function render(url, file) {
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.emulateMedia({ media: 'print' });
  await page.pdf({ path: file, preferCSSPageSize: true, printBackground: true });
  await page.close();
  console.log('saved', path.relative(ROOT, file));
}

try {
  await new Promise((r) => setTimeout(r, 600));
  const q = new URLSearchParams({ s: sal });
  if (to) q.set('to', to);
  for (const paper of ['square', 'a4', 'a5', 'letter']) {
    q.set('paper', paper);
    await render(`http://localhost:${PORT}/card.html?${q}`, path.join(OUT, `walima-card-${paper}${suffix}.pdf`));
  }
  if (!to) await render(pathToFileURL(path.join(ROOT, 'Walima Invitation Card.html')).href, path.join(OUT, 'walima-card-template.pdf'));
} finally {
  await browser.close();
  server.kill();
}

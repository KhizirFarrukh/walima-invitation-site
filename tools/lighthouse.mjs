// Lighthouse release check (PF-01 / PF-02): mobile profile (simulated slow 4G, 4× CPU).
//   node tools/lighthouse.mjs [base-url]     defaults to site.url in event.config.json
// Thresholds: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, LCP ≤ 2.0 s, CLS ≤ 0.02.
// Reports go to artifacts/lighthouse/.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'artifacts', 'lighthouse');
const config = JSON.parse(readFileSync(path.join(ROOT, 'event.config.json'), 'utf8'));
const base = new URL(process.argv[2] || config.site.url);
const pages = [['index', ''], ['card', 'card.html']];
const LIMITS = { performance: 90, accessibility: 95, 'best-practices': 95 };

mkdirSync(OUT, { recursive: true });
const chrome = chromium.executablePath();
let failed = 0;
for (const [name, rel] of pages) {
  const url = new URL(rel, base).href;
  const file = path.join(OUT, `${name}`);
  rmSync(`${file}.report.json`, { force: true });
  const args = ['-y', 'lighthouse@12', url, '--quiet', '--output=json', '--output=html', `--output-path=${file}`,
    '--only-categories=performance,accessibility,best-practices', '--chrome-flags=--headless=new --no-sandbox'];
  // Windows runs npx through the shell, so quote every argument (paths here contain spaces)
  const win = process.platform === 'win32';
  const run = spawnSync('npx', win ? args.map((a) => `"${a}"`) : args,
    { env: { ...process.env, CHROME_PATH: chrome }, encoding: 'utf8', shell: win, stdio: ['ignore', 'pipe', 'pipe'] });
  // Lighthouse on Windows can exit non-zero only because it fails to delete its temp profile (EPERM)
  if (!existsSync(`${file}.report.json`)) { console.error(run.stderr?.slice(-800)); failed++; continue; }
  const lhr = JSON.parse(readFileSync(`${file}.report.json`, 'utf8'));
  const score = (c) => Math.round((lhr.categories[c]?.score ?? 0) * 100);
  const lcp = lhr.audits['largest-contentful-paint'].numericValue / 1000;
  const cls = lhr.audits['cumulative-layout-shift'].numericValue;
  const checks = [
    ...Object.entries(LIMITS).map(([c, min]) => [`${c} ${score(c)}`, score(c) >= min, `≥ ${min}`]),
    [`LCP ${lcp.toFixed(2)} s`, lcp <= 2.0, '≤ 2.0 s'],
    [`CLS ${cls.toFixed(3)}`, cls <= 0.02, '≤ 0.02'],
  ];
  console.log(`\n${name}  ${url}`);
  for (const [label, ok, limit] of checks) {
    console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}  (${limit})`);
    if (!ok) failed++;
  }
  // the biggest wins Lighthouse suggests, for the record
  const opps = Object.values(lhr.audits).filter((a) => a.details?.type === 'opportunity' && a.numericValue > 100).map((a) => `${a.title} (${Math.round(a.numericValue)} ms)`);
  if (opps.length) console.log(`  hints: ${opps.join('; ')}`);
}
console.log(failed ? `\n${failed} check(s) failed — reports in artifacts/lighthouse/` : '\nall Lighthouse checks passed — reports in artifacts/lighthouse/');
process.exit(failed ? 1 : 0);

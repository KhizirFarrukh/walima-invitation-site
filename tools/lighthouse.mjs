// Lighthouse release check (PF-01 / PF-02): mobile profile (simulated slow 4G, 4× CPU).
//   node tools/lighthouse.mjs [base-url]     defaults to meta.site_url in site/config/site-content.json
// Thresholds: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, LCP ≤ 2.0 s, CLS ≤ 0.02.
// Each page runs 3 times (LH_RUNS) and the median run is judged. Reports go to artifacts/lighthouse/.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'artifacts', 'lighthouse');
const content = JSON.parse(readFileSync(path.join(ROOT, 'site', 'config', 'site-content.json'), 'utf8'));
const base = new URL(process.argv[2] || content.meta.site_url);
// speed budgets apply to the invitation (brief G7, PF-01/02); the card page is a print tool whose
// text needs ~700 KB of Urdu fonts, so its speed is reported but not enforced
const pages = [['index', '', true], ['card', 'card.html', false]];
const RUNS = Number(process.env.LH_RUNS || 3);
const LIMITS = { performance: 90, accessibility: 95, 'best-practices': 95 };

mkdirSync(OUT, { recursive: true });
const chrome = chromium.executablePath();
let failed = 0;
for (const [name, rel, speed] of pages) {
  const url = new URL(rel, base).href;
  // three runs, keep the median by performance score (single runs vary with this machine's load)
  const runs = [];
  for (let i = 1; i <= RUNS; i++) {
    const file = path.join(OUT, `${name}-${i}`);
    rmSync(`${file}.report.json`, { force: true });
    const args = ['-y', 'lighthouse@12', url, '--quiet', '--output=json', '--output=html', `--output-path=${file}`,
      '--only-categories=performance,accessibility,best-practices', '--chrome-flags=--headless=new --no-sandbox'];
    // Windows runs npx through the shell, so quote every argument (paths here contain spaces)
    const win = process.platform === 'win32';
    const run = spawnSync('npx', win ? args.map((a) => `"${a}"`) : args,
      { env: { ...process.env, CHROME_PATH: chrome }, encoding: 'utf8', shell: win, stdio: ['ignore', 'pipe', 'pipe'] });
    // Lighthouse on Windows can exit non-zero only because it fails to delete its temp profile (EPERM)
    if (existsSync(`${file}.report.json`)) runs.push(JSON.parse(readFileSync(`${file}.report.json`, 'utf8')));
    else console.error(run.stderr?.slice(-800));
  }
  if (!runs.length) { failed++; continue; }
  runs.sort((a, b) => a.categories.performance.score - b.categories.performance.score);
  const lhr = runs[Math.floor(runs.length / 2)];
  const score = (c) => Math.round((lhr.categories[c]?.score ?? 0) * 100);
  const lcp = lhr.audits['largest-contentful-paint'].numericValue / 1000;
  const cls = lhr.audits['cumulative-layout-shift'].numericValue;
  const checks = [
    ...Object.entries(LIMITS).map(([c, min]) => [`${c} ${score(c)}`, score(c) >= min, `≥ ${min}`, c !== 'performance' || speed]),
    [`LCP ${lcp.toFixed(2)} s`, lcp <= 2.0, '≤ 2.0 s', speed],
    [`CLS ${cls.toFixed(3)}`, cls <= 0.02, '≤ 0.02', speed],
  ];
  console.log(`\n${name}  ${url}  (median of ${runs.length}: performance ${runs.map((r) => Math.round(r.categories.performance.score * 100)).join(', ')})`);
  for (const [label, ok, limit, enforced] of checks) {
    console.log(`  ${ok ? 'ok  ' : enforced ? 'FAIL' : 'info'} ${label}  (${limit}${enforced ? '' : ', not enforced'})`);
    if (!ok && enforced) failed++;
  }
  // the biggest wins Lighthouse suggests, for the record
  const opps = Object.values(lhr.audits).filter((a) => a.details?.type === 'opportunity' && a.numericValue > 100).map((a) => `${a.title} (${Math.round(a.numericValue)} ms)`);
  if (opps.length) console.log(`  hints: ${opps.join('; ')}`);
}
console.log(failed ? `\n${failed} check(s) failed — reports in artifacts/lighthouse/` : '\nall Lighthouse checks passed — reports in artifacts/lighthouse/');
process.exit(failed ? 1 : 0);

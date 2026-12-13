// npm run sync: everything the pages need from the two config files, in one go.
//   1. tools/sync-static.mjs: texts, link-preview tags, theme CSS, page data, calendar file (built-in Node only)
//   2. the QR codes drawn into the pages (data-qr="cal|map|card"): this step uses the qrcode package,
//      so it needs npm install first. The codes only change when a link they point to changes.
//
//   node tools/sync.mjs           write the changes
//   node tools/sync.mjs --check   change nothing; exit 1 if anything is out of date
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { run, loadContext, TARGETS } from './sync-static.mjs';
import { scan, walk, applyEdits } from './lib/html-scan.mjs';
import { qrSvg, MAX_VERSION } from './lib/qr-svg.mjs';
import { text, ROOT } from './lib/content.mjs';

const check = process.argv.includes('--check');
const quiet = process.argv.includes('--quiet');

/** The QR codes for one page: data-qr="cal" (the calendar route), "map" (the venue) and "card" (the card's own code). */
export function syncQr(html, ctx, cache = {}) {
  const { d, content } = ctx;
  const qrFor = (kind) => {
    if (cache[kind]) return cache[kind];
    const target = { cal: d.calRouteUrl, map: d.mapQrUrl, card: d.cardQr.url }[kind];
    if (!target) throw new Error(`Unknown data-qr="${kind}" (use cal, map or card)`);
    const label = { cal: text(content, 'programme.calendar_qr_label', 'en'), map: text(content, 'programme.map_qr_label', 'en'), card: d.cardQr.label }[kind];
    cache[kind] = qrSvg(target, { label, bg: kind === 'card' ? '#FFFDF8' : '#fff' });
    if (cache[kind].includes('data-qr-over') && !quiet) {
      console.warn(`! The ${kind} QR link is too long for a version-${MAX_VERSION} QR code (${target.length} characters): use a shorter link, such as a maps.app.goo.gl share link.`);
    }
    return cache[kind];
  };
  const edits = [];
  for (const el of walk(scan(html))) {
    const kind = el.attrs?.['data-qr']?.value;
    if (kind) edits.push({ s: el.openEnd, e: el.closeStart, text: qrFor(kind) });
  }
  return applyEdits(html, edits);
}

function main() {
  const stale = run({ check, quiet });
  const ctx = loadContext();
  const cache = {};
  for (const [, file] of TARGETS) {
    if (!existsSync(file)) continue;
    const before = readFileSync(file, 'utf8');
    const after = syncQr(before, ctx, cache);
    if (after !== before) {
      stale.push(`${path.relative(ROOT, file)} (QR codes)`);
      if (!check) writeFileSync(file, after);
    }
  }
  if (check && stale.length) {
    console.error(`\nOut of date: ${stale.join(', ')}. Run: npm run sync`);
    process.exit(1);
  }
  if (!quiet) console.log(stale.length ? (check ? '' : `QR codes and pages up to date (${stale.length} change(s) written).`) : 'QR codes already match.');
}

if (/sync\.mjs$/.test(process.argv[1] || '')) {
  try { main(); } catch (e) { console.error(`\nCould not sync: ${e.message}`); process.exit(1); }
}

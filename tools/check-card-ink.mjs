// Ink clearance on the invitation card. Nastaliq, Gulzar and Amiri reach far above and below their line boxes,
// so box-based layout checks cannot see letters colliding. This renders every block of the card on its own,
// records the pixels it really paints, and measures the true gap between the ink of every pair of blocks.
//   node tools/check-card-ink.mjs [url] [--phone]   report (defaults to the local card.html; --phone: 390 px wide)
// Used by the card tests (CD-14): cardInk(page) on an open card page.
import sharp from 'sharp';

// the card's text blocks, top to bottom (the hosts column, then the programme column)
export const INK_BLOCKS = [
  ['bismillah', '.bismi'],
  ['greeting', '.salute'],
  ['title', '.title'],
  ['lead', '.lead'],
  ['groom', '.grp--couple > .person:first-child .person__name'],
  ['groom lineage', '.grp--couple > .person:first-child .lineage'],
  ['with', '.with'],
  ['bride', '.grp--couple > .person:last-child .person__name'],
  ['bride lineage', '.grp--couple > .person:last-child .lineage'],
  ['paragraph', '.para'],
  ['hosts title 1', '.hosts__group:nth-child(1) .hosts__title'],
  ['hosts name 1', '.hosts__group:nth-child(1) li'],
  ['hosts title 2', '.hosts__group:nth-child(2) .hosts__title'],
  ['hosts name 2', '.hosts__group:nth-child(2) li:nth-child(1)'],
  ['hosts name 3', '.hosts__group:nth-child(2) li:nth-child(2)'],
  ['hosts name 4', '.hosts__group:nth-child(2) li:nth-child(3)'],
  ['double rule', '.rule2'],
  ['programme title', '.prog__head'],
  ['audience', '.prog__aud'],
  ['date', '.prog__date'],
  ['time 1', '.times__row:nth-child(1)'],
  ['time 2', '.times__row:nth-child(2)'],
  ['venue', '.venue__name'],
  ['address', '.venue__addr'],
  ['note 1', '.notes p:nth-child(1)'],
  ['note 2', '.notes p:nth-child(2)'],
  ['qr', '.qr'],
];

const CELL = 2; // device pixels per grid cell

/** Ink of each block as a coarse occupancy grid, plus the inner frame box (all in grid cells). */
async function inkMasks(page, cardSel) {
  const card = page.locator(cardSel).first();
  await card.evaluate((c) => c.scrollIntoView({ block: 'center' }));
  const shots = {};
  for (const [name, sel] of INK_BLOCKS) {
    const id = await page.evaluate(([cardSel, sel]) => {
      const style = document.createElement('style');
      style.id = 'ink-only';
      style.textContent = `${cardSel} * { visibility: hidden !important; } ${cardSel} ${sel}, ${cardSel} ${sel} * { visibility: visible !important; }
        ${cardSel} .sr-only { visibility: hidden !important; }`;
      document.head.append(style);
      return document.querySelector(`${cardSel} ${sel}`) ? 1 : 0;
    }, [cardSel, sel]);
    if (id) shots[name] = await card.screenshot({ animations: 'disabled' });
    await page.evaluate(() => document.getElementById('ink-only')?.remove());
  }
  const meta = await sharp(Object.values(shots)[0]).metadata();
  const W = Math.ceil(meta.width / CELL), H = Math.ceil(meta.height / CELL);
  const masks = {};
  for (const [name, png] of Object.entries(shots)) {
    const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const grid = new Uint8Array(W * H);
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    // skip a thin band at the edges: the capture can include a sliver of the page around the card
    const edge = 6;
    for (let y = edge; y < info.height - edge; y++) for (let x = edge; x < info.width - edge; x++) {
      const i = (y * info.width + x) * 3;
      // ink = clearly different from the ivory paper (#FFFDF8)
      if (Math.abs(data[i] - 255) + Math.abs(data[i + 1] - 253) + Math.abs(data[i + 2] - 248) > 90) {
        const gx = (x / CELL) | 0, gy = (y / CELL) | 0;
        grid[gy * W + gx] = 1;
        if (gx < x0) x0 = gx; if (gx > x1) x1 = gx; if (gy < y0) y0 = gy; if (gy > y1) y1 = gy;
      }
    }
    if (x1 >= 0) masks[name] = { grid, box: [x0, y0, x1, y1] };
  }
  // the inner gold hairline: text must stay inside it
  const geo = await page.evaluate((cardSel) => {
    const c = document.querySelector(cardSel).getBoundingClientRect();
    const f = document.querySelector(`${cardSel} .frame`);
    const fb = f.getBoundingClientRect(), cs = getComputedStyle(f);
    return { w: c.width, fx: fb.left - c.left, fy: fb.top - c.top, fw: fb.width, fh: fb.height, bw: parseFloat(cs.borderTopWidth) };
  }, cardSel);
  const scale = meta.width / geo.w; // device px per CSS px
  const u = (geo.w / 100) * scale / CELL; // grid cells per card unit
  const innerOff = (geo.bw + geo.w * 0.0075) * scale / CELL;
  const inner = [geo.fx * scale / CELL + innerOff, geo.fy * scale / CELL + innerOff,
    (geo.fx + geo.fw) * scale / CELL - innerOff, (geo.fy + geo.fh) * scale / CELL - innerOff];
  return { masks, W, H, u, inner };
}

/** Smallest distance (in grid cells) between the ink of two blocks, searched up to `reach` cells. */
function gap(a, b, W, reach) {
  const [ax0, ay0, ax1, ay1] = a.box, [bx0, by0, bx1, by1] = b.box;
  const dx = Math.max(0, bx0 - ax1, ax0 - bx1), dy = Math.max(0, by0 - ay1, ay0 - by1);
  if (Math.hypot(dx, dy) > reach) return Infinity;
  let best = Infinity;
  const x0 = Math.max(ax0, bx0 - reach), x1 = Math.min(ax1, bx1 + reach), y0 = Math.max(ay0, by0 - reach), y1 = Math.min(ay1, by1 + reach);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!a.grid[y * W + x]) continue;
    for (let yy = Math.max(by0, y - reach); yy <= Math.min(by1, y + reach); yy++) for (let xx = Math.max(bx0, x - reach); xx <= Math.min(bx1, x + reach); xx++) {
      if (!b.grid[yy * W + xx]) continue;
      const d = Math.hypot(xx - x, yy - y);
      if (d < best) { best = d; if (best === 0) return 0; }
    }
  }
  return best;
}

/**
 * Every pair of blocks whose ink comes closer than `minGapU` card units, and every block whose ink
 * crosses the inner frame (with `frameGapU` of air). Returns { clashes, frame, gaps } (gaps in u).
 */
export async function cardInk(page, { cardSel = '.card', minGapU = 0.5, frameGapU = 0.6 } = {}) {
  const { masks, W, u, inner } = await inkMasks(page, cardSel);
  const names = Object.keys(masks);
  const reach = Math.ceil(minGapU * u) + 1;
  const clashes = [], gaps = {};
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    const g = gap(masks[names[i]], masks[names[j]], W, reach);
    if (g === Infinity) continue;
    const gu = +(g / u).toFixed(2);
    gaps[`${names[i]} / ${names[j]}`] = gu;
    if (gu < minGapU) clashes.push(`${names[i]} / ${names[j]}: ${gu}u`);
  }
  const air = frameGapU * u;
  const frame = names.filter((n) => {
    const [x0, y0, x1, y1] = masks[n].box;
    return x0 < inner[0] + air || y0 < inner[1] + air || x1 > inner[2] - air || y1 > inner[3] - air;
  }).map((n) => `${n} reaches the frame`);
  return { clashes, frame, gaps, debug: { inner, u, W, boxes: Object.fromEntries(names.map((n) => [n, masks[n].box])) } };
}

// CLI
if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('check-card-ink.mjs')) {
  const { chromium } = await import('playwright');
  const args = process.argv.slice(2);
  const url = args.find((a) => !a.startsWith('--')) || 'http://localhost:4173/card.html';
  const phone = args.includes('--phone'); // a 390 px phone, where the small lines are drawn at about 6 px
  const browser = await chromium.launch();
  const page = await browser.newPage(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
    : { viewport: { width: 1100, height: 1300 }, deviceScaleFactor: 2 });
  await page.goto(url);
  await page.waitForFunction(() => document.documentElement.classList.contains('fonts-ok') && getComputedStyle(document.getElementById('stage')).opacity === '1');
  await page.evaluate(() => document.fonts.ready);
  const r = await cardInk(page);
  const close = Object.entries(r.gaps).sort((a, b) => a[1] - b[1]).slice(0, 14);
  console.log('closest pairs (gap in card units, 1u ≈ 2 mm in print):');
  for (const [k, v] of close) console.log(`  ${v < 0.5 ? '✗' : ' '} ${v.toFixed(2)}u  ${k}`);
  console.log(r.clashes.length ? `\n${r.clashes.length} clash(es) under 0.5u` : '\nno clashes');
  if (r.frame.length) console.log(r.frame.join('\n'));
  if (process.env.INK_DEBUG) console.log(JSON.stringify(r.debug));
  await browser.close();
}

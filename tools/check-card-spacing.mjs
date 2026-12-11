// Word spacing on the invitation card, measured on the real ink. Nastaliq, Gulzar and Amiri each draw the space
// differently, and letters such as «م», «ے» and «ی» reach into it, so the gap a reader sees between two words is not the
// width of the space character. This shows each word of a line on its own, records where its ink starts and ends,
// and reports the clear gap between neighbouring words, in pixels and as a share of the line's font size.
//   node tools/check-card-spacing.mjs [url]     report (defaults to the local card.html)
// Used by the card tests (CD-16): wordGaps(page) on an open card page.
import sharp from 'sharp';

// the card's lines that hold more than one word
export const SPACING_LINES = [
  ['bismillah', '.bismi'],
  ['title', '.title'],
  ['lead', '.lead'],
  ['groom name', '.grp--couple > .person:first-child .gold'],
  ['groom lineage', '.grp--couple > .person:first-child .lineage'],
  ['bride name', '.grp--couple > .person:last-child .gold'],
  ['bride lineage', '.grp--couple > .person:last-child .lineage'],
  ['paragraph', '.para'],
  ['hosts name 1', '.hosts__group:nth-child(1) li'],
  ['hosts name 2', '.hosts__group:nth-child(2) li:nth-child(1)'],
  ['hosts name 3', '.hosts__group:nth-child(2) li:nth-child(2)'],
  ['hosts name 4', '.hosts__group:nth-child(2) li:nth-child(3)'],
  ['programme title', '.prog__head'],
  ['audience', '.prog__aud'],
  ['time 1', '.times__row:nth-child(1) .times__time'],
  ['time 2', '.times__row:nth-child(2) .times__time'],
  ['venue', '.venue__line'],
  ['address', '.venue__addr'],
  ['note 1', '.notes p:nth-child(1)'],
  ['note 2', '.notes p:nth-child(2)'],
  ['qr caption', '.qr__cap'],
];

/** Ink of a screenshot, row by row: for each pixel row, the leftmost and rightmost pixel that is not the card's ivory. */
async function inkRows(png) {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const bg = [data[0], data[1], data[2]];
  const rows = new Array(info.height).fill(null);
  for (let y = 0; y < info.height; y++) {
    let l = -1, r = -1;
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * 3;
      if (Math.abs(data[i] - bg[0]) + Math.abs(data[i + 1] - bg[1]) + Math.abs(data[i + 2] - bg[2]) > 90) { if (l < 0) l = x; r = x + 1; }
    }
    if (l >= 0) rows[y] = [l, r];
  }
  return rows;
}

/** The clear gap between a word on the right (a) and the next word on its left (b): the shortest distance between
    their inks, diagonals included (Nastaliq words step down to the left, so two words seldom share a height).
    Ink of b reaching past a's edge at the same height counts as a negative gap: the words touch or overlap. */
function clearGap(a, b, band, touch) {
  let best = Infinity;
  for (let y = 0; y < a.length; y++) {
    if (!a[y]) continue;
    for (let d = -band; d <= band; d++) {
      const rb = b[y + d];
      if (!rb) continue;
      const dx = a[y][0] - rb[1];
      const g = dx < 0 ? (Math.abs(d) <= touch ? dx : Math.abs(d)) : Math.hypot(dx, d);
      if (g < best) best = g;
    }
  }
  if (best !== Infinity) return best;
  const left = Math.min(...a.filter(Boolean).map((r) => r[0])), right = Math.max(...b.filter(Boolean).map((r) => r[1]));
  return left - right;
}

/** The gap a reader sees: the mean sideways space between the two words over the height where letters sit, from
    0.7 em above the baseline to 0.1 em below it (tall strokes and deep tails left out). Same measure as the card
    page's own spacing pass, but taken from screenshots of the real rendering. */
function opticalGap(a, b, base, fs) {
  let sum = 0, n = 0;
  for (let y = Math.round(base - 0.7 * fs); y <= Math.round(base + 0.1 * fs); y++) {
    if (!a[y] || !b[y]) continue;
    sum += Math.min(a[y][0] - b[y][1], 1.5 * fs); n++;
  }
  return n >= 0.08 * fs ? sum / n : null;
}

/** The gap between the two words' columns over the body of the line (1 em above the baseline to 0.1 em below):
    the first word's leftmost ink there minus the second word's rightmost ink. Tall heads such as «ش» that lean
    over the word before count; tails under the baseline do not. */
function columnGap(a, b, base, fs) {
  let left = Infinity, right = -Infinity;
  for (let y = Math.round(base - 1 * fs); y <= Math.round(base + 0.1 * fs); y++) {
    if (a[y]) left = Math.min(left, a[y][0]);
    if (b[y]) right = Math.max(right, b[y][1]);
  }
  return Number.isFinite(left) && Number.isFinite(right) ? left - right : null;
}

/** Every gap between neighbouring words of every line: [{ name, gaps: [{ a, b, px, em }] }]. */
export async function wordGaps(page, cardSel = '.card') {
  const card = page.locator(cardSel).first();
  await card.evaluate((c) => c.scrollIntoView({ block: 'center' }));
  const scale = await page.evaluate(() => devicePixelRatio);
  // wrap each word of the measured lines in a span (a probe copy: this page is not used for anything else)
  const lines = await page.evaluate(([cardSel, list]) => list.map(([name, sel]) => {
    // a word's baseline, from its font's ascent and descent (an inline-block probe could re-break a balanced line)
    const metric = document.createElement('canvas').getContext('2d');
    const baseOf = (w) => {
      const cs = getComputedStyle(w), r = w.getBoundingClientRect();
      metric.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const m = metric.measureText(w.textContent);
      return r.top + r.height * m.fontBoundingBoxAscent / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent);
    };
    const el = document.querySelector(`${cardSel} ${sel}`);
    if (!el) return null;
    const words = [];
    const own = [...el.querySelectorAll('.sw')];
    if (own.length) { // the page's own word spans (its spacing pass): one per word, the colon inside its number
      own.forEach((s, i) => { s.classList.add('probe-word'); s.dataset.line = name; s.dataset.i = String(i); words.push(s.textContent); });
      return { name, words, fontPx: parseFloat(getComputedStyle(el).fontSize), tops: own.map((s) => s.getBoundingClientRect().top), bases: own.map(baseOf), sizes: own.map((s) => parseFloat(getComputedStyle(s).fontSize)) };
    }
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walk.nextNode()) if (walk.currentNode.nodeValue.trim()) nodes.push(walk.currentNode);
    for (const node of nodes) {
      const parts = node.nodeValue.split(/(\s+)/);
      const frag = document.createDocumentFragment();
      for (const p of parts) {
        if (!p) continue;
        if (/^\s+$/.test(p)) { frag.append(p); continue; }
        const s = document.createElement('span');
        s.className = 'probe-word';
        s.dataset.line = name;
        s.dataset.i = String(words.length);
        s.textContent = p;
        words.push(p);
        frag.append(s);
      }
      node.replaceWith(frag);
    }
    const spans = [...el.querySelectorAll('.probe-word')];
    return { name, words, fontPx: parseFloat(getComputedStyle(el).fontSize), tops: spans.map((s) => s.getBoundingClientRect().top), bases: spans.map(baseOf), sizes: spans.map((s) => parseFloat(getComputedStyle(s).fontSize)) };
  }), [cardSel, SPACING_LINES]);
  // a little inside the card's edge: its shadow and a fractional edge pixel are not ink
  const b0 = await card.boundingBox();
  const box = { x: Math.ceil(b0.x) + 2, y: Math.ceil(b0.y) + 2, width: Math.floor(b0.width) - 4, height: Math.floor(b0.height) - 4 };
  const out = [];
  for (const line of lines) {
    if (!line || line.words.length < 2) continue;
    const ink = [];
    for (let i = 0; i < line.words.length; i++) {
      await page.evaluate(([cardSel, name, i]) => {
        const style = document.createElement('style');
        style.id = 'probe-only';
        style.textContent = `${cardSel}, ${cardSel} * { visibility: hidden !important; }
          ${cardSel} .probe-word[data-line="${name}"][data-i="${i}"] { visibility: visible !important;
            -webkit-text-fill-color: #000 !important; color: #000 !important; background: none !important; }
          ${cardSel} { visibility: visible !important; } ${cardSel} :is(.frame, .corner, .vine) { display: none !important; }`;
        document.head.append(style);
      }, [cardSel, line.name, i]);
      // the word's own row: the whole card height, so tails and tall strokes are included
      const shot = await page.screenshot({ clip: box, animations: 'disabled' });
      ink.push(await inkRows(shot));
      await page.evaluate(() => document.getElementById('probe-only')?.remove());
    }
    // right to left: word i stands to the right of word i + 1
    const gaps = [];
    const band = Math.round(line.fontPx * 0.8 * scale), touch = Math.round(line.fontPx * 0.04 * scale);
    for (let i = 0; i + 1 < ink.length; i++) {
      if (!ink[i].some(Boolean) || !ink[i + 1].some(Boolean)) continue;
      if (Math.abs(line.tops[i] - line.tops[i + 1]) > line.fontPx * 1.2 && !/title|venue/.test(line.name)) continue; // a line break, not a gap
      const fs = Math.min(line.sizes[i], line.sizes[i + 1]);
      const px = clearGap(ink[i], ink[i + 1], band, touch) / scale;
      const opt = opticalGap(ink[i], ink[i + 1], (line.bases[i] - box.y) * scale, fs * scale);
      const col = columnGap(ink[i], ink[i + 1], (line.bases[i] - box.y) * scale, fs * scale);
      gaps.push({ a: line.words[i], b: line.words[i + 1], fs, clear: +(px / fs).toFixed(3), optical: opt === null ? null : +(opt / scale / fs).toFixed(3), column: col === null ? null : +(col / scale / fs).toFixed(3) });
    }
    out.push({ name: line.name, fontPx: line.fontPx, gaps });
  }
  return out;
}

// CLI: print a report
if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('check-card-spacing.mjs')) {
  const { chromium } = await import('@playwright/test');
  const url = process.argv.slice(2).find((a) => !a.startsWith('--')) || 'http://localhost:4173/card.html';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 1200 }, deviceScaleFactor: 2 });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  const res = await wordGaps(page);
  const cardPx = await page.locator('.card').evaluate((c) => c.getBoundingClientRect().width);
  for (const l of res) {
    console.log(`${l.name.padEnd(16)} ` + l.gaps.map((g) => `${g.a}|${g.b} ${g.column ?? '–'}/${g.clear}`).join('  '));
  }
  await browser.close();
}

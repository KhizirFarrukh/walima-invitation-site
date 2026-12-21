// CD-*: the invitation card (site/card.html, 4:5) and the root template card (square).
// PR-* and QR-04/05: the printed card, checked in the PDF itself (page size, fonts, gold frame,
// blank safety margin, QR decoding from page renders).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { test, expect, fontsReady, openPage, isMobile, foilShortfall, useFontCache } from './helpers.mjs';
import { cardFit } from '../../tools/check-card-fit.mjs';
import { cardInk } from '../../tools/check-card-ink.mjs';
import { wordGaps } from '../../tools/check-card-spacing.mjs';
import { decodeBoth, rgba } from '../lib/qr-decode.mjs';
import { loadSiteConfig, text, derive } from '../../tools/lib/content.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ROOT_CARD = pathToFileURL(path.join(ROOT, 'Walima Invitation Card.html')).href;
const { content: CONTENT, theme: THEME } = loadSiteConfig();
const PY = path.join(ROOT, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const LONG = 'جناب ڈاکٹر محمد عبدالرحمٰن صدیقی صاحب و اہلِ خانہ';

async function openCard(page, query = '') {
  await page.goto(`/card.html${query}`);
  await fontsReady(page);
}


test.describe('invitation card', () => {
  test('CD-01 @layout loads without errors; 4:5; nothing overflows, overlaps or leaves the frame', async ({ page }) => {
    await openCard(page);
    expect(await cardFit(page)).toEqual([]);
    const box = await page.locator('.card').boundingBox();
    expect(Math.abs(box.width * 1.25 - box.height)).toBeLessThan(2); // 4:5, 8 × 10 in (the shape of the printed card, 21 December 2026)
    expect(page.errors).toEqual([]);
  });

  test('CD-02 every bound text matches site/config/site-content.json', async ({ page }) => {
    await openCard(page);
    const bound = await page.locator('[data-content]').evaluateAll((els) => els.filter((e) => !e.closest('template'))
      .map((e) => [e.dataset.content, e.closest('[data-content-lang]')?.dataset.contentLang || 'ur', e.textContent.trim()]));
    const fromConfig = bound.filter(([key]) => !key.startsWith('derived.'));
    expect(fromConfig.length).toBeGreaterThan(15);
    for (const [key, lang, shown] of fromConfig) {
      // the toolbar's paper names and hint follow the toolbar language (English by default), set by the card script
      const want = key.startsWith('card_page.toolbar.') ? [text(CONTENT, key, 'ur').trim(), text(CONTENT, key, 'en').trim()] : [text(CONTENT, key, lang).trim()];
      expect(want, key).toContain(shown);
    }
  });

  test('CD-03 index → card → back keeps the guest', async ({ page }) => {
    await openPage(page, `to=${encodeURIComponent('ناصر صاحب')}&s=mm`);
    await page.locator('a.btn.js-card-link').click();
    await expect(page).toHaveURL(/card\.html\?/);
    await expect(page.locator('.js-guest')).toHaveText('ناصر صاحب');
    await expect(page.locator('.js-salute')).toHaveText('محترم و محترمہ');
    const back = new URL(await page.locator('.js-back').getAttribute('href'), page.url());
    expect([back.searchParams.get('to'), back.searchParams.get('s')]).toEqual(['ناصر صاحب', 'mm']);
    await page.locator('.js-back').click();
    await expect(page).toHaveURL((u) => u.pathname === '/' && u.searchParams.get('to') === 'ناصر صاحب');
  });

  test('CD-04 greeting: the name when given, a blank line when not; names are text, never HTML', async ({ page }) => {
    await openCard(page);
    await expect(page.locator('.js-guest')).toHaveText('');
    await expect(page.locator('.js-guest')).not.toHaveClass(/has-name/);
    expect(await page.locator('.js-guest').evaluate((e) => e.getBoundingClientRect().width)).toBeGreaterThan(40); // the dotted line to write on
    await expect(page.locator('.js-salute')).toHaveText('محترم / محترمہ');
    await openCard(page, `?to=${encodeURIComponent('<img src=x onerror=alert(1)>')}`);
    expect(await page.locator('.js-guest img').count()).toBe(0);
    await expect(page.locator('.js-guest')).toContainText('<img');
  });

  test('CD-05 @layout a very long guest name still fits', async ({ page }) => {
    await openCard(page, `?to=${encodeURIComponent(LONG)}&s=mm`);
    expect(await cardFit(page)).toEqual([]);
  });

  test('CD-06 paper selector swaps the page size and is remembered; the URL wins', async ({ page }) => {
    await openCard(page);
    expect(await page.locator('#paper option').evaluateAll((o) => o.map((x) => x.value))).toEqual(['card', 'a4', 'a5', 'letter']);
    await expect(page.locator('html')).toHaveAttribute('data-paper', 'card');
    await page.locator('#paper').selectOption('a5');
    await expect(page.locator('html')).toHaveAttribute('data-paper', 'a5');
    expect(await page.locator('#page-size').textContent()).toContain('A5 portrait');
    await page.reload();
    await expect(page.locator('#paper')).toHaveValue('a5');
    await openCard(page, '?paper=letter');
    await expect(page.locator('html')).toHaveAttribute('data-paper', 'letter');
    expect(await page.locator('#page-size').textContent()).toContain('letter');
  });

  test('CD-07 edit mode only with ?edit; "Save HTML" downloads a clean copy', async ({ page }, info) => {
    await openCard(page);
    await expect(page.locator('#edit-toggle')).toBeHidden();
    await expect(page.locator('#save-html')).toBeHidden();
    expect(await page.locator('[contenteditable]').count()).toBe(0);
    await openCard(page, '?edit');
    await expect(page.locator('#edit-toggle')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.locator('[contenteditable="true"]').count()).toBeGreaterThan(10);
    await page.locator('[data-content="venue.name"]').evaluate((e) => { e.textContent = 'نیا ہال'; });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#save-html').click()]);
    expect(dl.suggestedFilename()).toBe('walima-card-edited.html');
    const file = info.outputPath('edited.html');
    await dl.saveAs(file);
    const saved = readFileSync(file, 'utf8');
    expect(saved.startsWith('<!DOCTYPE html>')).toBe(true);
    const markup = saved.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '');
    expect(markup).not.toContain('contenteditable');
    expect(saved).toContain('نیا ہال');
    expect(await page.locator('[contenteditable="true"]').count()).toBeGreaterThan(10); // still editing afterwards
  });

  test('CD-08 batch: three guests from the host tool give three personalised cards', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('walima.batch', JSON.stringify([
      { name: 'احمد صاحب', s: 'm' }, { name: 'محترمہ زینب', s: 'f' }, { name: 'خان خاندان', s: 'mm' }])));
    await openCard(page, '?batch=1&lang=en');
    await expect(page.locator('.card')).toHaveCount(3);
    expect(await page.locator('.js-guest').allTextContents()).toEqual(['احمد صاحب', 'محترمہ زینب', 'خان خاندان']);
    expect(await page.locator('.js-salute').allTextContents()).toEqual(['محترم', 'محترمہ', 'محترم و محترمہ']);
    expect(await page.locator('.card-label').allTextContents()).toEqual(['1 / 3', '2 / 3', '3 / 3']);
    await expect(page.locator('.js-print-label [data-ui="en"]')).toHaveText('3 cards ready · Print all');
    // names in the URL work too
    await openCard(page, `?batch=${encodeURIComponent('الف|ب')}&s=f`);
    await expect(page.locator('.card')).toHaveCount(2);
  });

  test('CD-09 without container units the card is sized in px and looks the same', async ({ page }) => {
    await openCard(page);
    const measure = () => page.evaluate(() => {
      const card = document.querySelector('.card').getBoundingClientRect();
      const frame = document.querySelector('.frame').getBoundingClientRect();
      const name = document.querySelector('[data-content="couple.groom.name"]');
      return { inset: frame.left - card.left, font: parseFloat(getComputedStyle(name).fontSize), w: card.width };
    });
    const normal = await measure();
    await page.addInitScript(() => {
      const supports = CSS.supports.bind(CSS);
      CSS.supports = (...a) => (/container-type/.test(String(a[0])) ? false : supports(...a));
    });
    await openCard(page);
    await expect(page.locator('html')).toHaveClass(/no-cq/);
    expect(await page.locator('.card').first().evaluate((c) => c.style.getPropertyValue('--card-w'))).toMatch(/^\d+(\.\d+)?px$/);
    const fallback = await measure();
    expect(Math.abs(fallback.inset - normal.inset)).toBeLessThan(1);
    expect(Math.abs(fallback.font - normal.font) / normal.font).toBeLessThan(0.02);
    expect(await cardFit(page)).toEqual([]);
  });

  test('CD-10 / SH-03 the image button shares the card picture on phones and downloads it elsewhere', async ({ page }, info) => {
    if (isMobile(info)) {
      await page.addInitScript(() => {
        navigator.canShare = () => true;
        navigator.share = (d) => { window.__shared = d.files.map((f) => [f.name, f.type, f.size]); return Promise.resolve(); };
      });
      await openCard(page);
      await page.locator('#image').click();
      await page.waitForFunction(() => window.__shared);
      const [[name, type, size]] = await page.evaluate(() => window.__shared);
      expect([name, type]).toEqual(['walima-card-huzaifa-anabia.jpg', 'image/jpeg']);
      expect(size).toBeGreaterThan(50_000);
    } else {
      await openCard(page);
      const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#image').click()]);
      expect(dl.suggestedFilename()).toBe('walima-card-huzaifa-anabia.jpg');
    }
  });

  test('CD-11 in print the toolbar and labels disappear', async ({ page }) => {
    await openCard(page, `?batch=${encodeURIComponent('الف|ب')}`);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.toolbar')).toBeHidden();
    await expect(page.locator('.card-label').first()).toBeHidden();
    await expect(page.locator('.card').first()).toBeVisible();
  });

  test('CD-12 print waits until the Urdu fonts are loaded', async ({ page }) => {
    await page.addInitScript(() => {
      window.__loads = 0; window.__done = 0;
      const load = FontFaceSet.prototype.load;
      FontFaceSet.prototype.load = function (...a) {
        window.__loads++;
        return load.apply(this, a).then((r) => new Promise((res) => setTimeout(() => { window.__done++; res(r); }, 300)));
      };
      window.print = () => { window.__printed = { loads: window.__loads, done: window.__done }; };
    });
    await openCard(page);
    await page.locator('#print').click();
    await page.waitForFunction(() => window.__printed);
    const printed = await page.evaluate(() => window.__printed);
    expect(printed.loads).toBeGreaterThanOrEqual(4);
    expect(printed.done).toBe(printed.loads);
  });

  test('CD-14 no letters collide: every line keeps clear ink space from the next, and from the frame', async ({ page }) => {
    // Nastaliq, Gulzar and Amiri paint far outside their line boxes, so this measures the real ink
    // at desktop size and at phone size (the card is ~390 px wide there and letters render a little differently)
    test.skip(!['desktop-chrome', 'android-chrome'].includes(test.info().project.name), 'pixel measurement in Chromium, desktop and phone');
    test.setTimeout(120_000);
    if (test.info().project.name === 'desktop-chrome') await page.setViewportSize({ width: 1100, height: 1300 });
    for (const q of ['', `?to=${encodeURIComponent(LONG)}&s=mm`]) {
      await openCard(page, q);
      await page.waitForFunction(() => document.documentElement.classList.contains('fonts-ok') && getComputedStyle(document.getElementById('stage')).opacity === '1');
      const r = await cardInk(page, { minGapU: 0.5 });
      expect(r.clashes, `card${q ? ' with a long name' : ''}`).toEqual([]);
      expect(r.frame, `card${q ? ' with a long name' : ''}`).toEqual([]);
    }
  });

  test('CD-15 the gold names are painted whole: no letter is cut off at the edge of its box («خ» in فرخ)', async ({ page }) => {
    // gradient text is clipped to its box; the saved JPEG showed the tail of «خ» cut off while the PDF (solid ink) was whole
    test.skip(!['desktop-chrome', 'android-chrome', 'desktop-safari'].includes(test.info().project.name), 'pixel measurement, one engine per family');
    await openCard(page);
    await page.waitForFunction(() => document.documentElement.classList.contains('fonts-ok') && getComputedStyle(document.getElementById('stage')).opacity === '1');
    const r = await foilShortfall(page, '.card .gold');
    expect(r.length).toBe(2);
    for (const g of r) for (const side of ['top', 'bottom', 'left', 'right']) expect(g[side], `name ${g.i + 1} ${side}`).toBeLessThan(1.5);
  });

  test('CD-16 even word spacing: every pair of words keeps clear ink between them, none too far apart (plan 15)', async ({ browser, browserName }) => {
    // measured on screenshots of each word alone (at twice the pixel density, for precision), independent of the
    // page's own canvas measurement
    test.skip(!['desktop-chrome', 'desktop-safari'].includes(test.info().project.name), 'pixel measurement, Chromium and WebKit');
    test.setTimeout(120_000);
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 1300 }, deviceScaleFactor: 2, baseURL: test.info().project.use.baseURL });
    const page = await ctx.newPage();
    await useFontCache(page, browserName);
    await openCard(page);
    await page.waitForFunction(() => document.documentElement.dataset.spaced === '1' && getComputedStyle(document.getElementById('stage')).opacity === '1');
    const lines = await wordGaps(page);
    await ctx.close();
    const all = lines.flatMap((l) => l.gaps.map((g) => ({ ...g, line: l.name })));
    expect(all.length).toBeGreaterThan(80);
    const say = (g) => `${g.line}: ${g.a} | ${g.b} clear ${g.clear}em, columns ${g.column}em`;
    for (const g of all) {
      expect(g.clear, say(g)).toBeGreaterThanOrEqual(0.18); // no two words touch («میرے پیارے», «نسیم پیٹرول» did)
      expect(g.clear, say(g)).toBeLessThanOrEqual(0.66);
      // the two words' columns stay apart, unless the ink is already far apart (a head leaning over the word before)
      if (g.clear < 0.4) expect(g.column, say(g)).toBeGreaterThanOrEqual(0.03);
    }
    // the lines that were too loose: the two names and «پروگرام ان شاء اللہ تعالیٰ»
    for (const g of all.filter((x) => /name$|programme title/.test(x.line) && !/hosts/.test(x.line))) expect(g.clear, say(g)).toBeLessThanOrEqual(0.42);
    // most gaps sit close together (the middle 80 %: about 0.25–0.39 em in Chromium, 0.25–0.42 em in WebKit)
    const sorted = all.map((g) => g.clear).sort((x, y) => x - y);
    const q = (p) => sorted[Math.floor(p * (sorted.length - 1))];
    expect(q(0.9) - q(0.1), `spread of the middle 80 %: ${q(0.1)}–${q(0.9)}`).toBeLessThanOrEqual(0.2);
  });

  test('CD-17 «باسمہٖ تعالیٰ» sits midway between the frame and the greeting (plan 15)', async ({ page: phonePage, browser, browserName }) => {
    test.skip(!['desktop-chrome', 'android-chrome', 'android-small'].includes(test.info().project.name), 'pixel measurement in Chromium, desktop and phones');
    const desktop = test.info().project.name === 'desktop-chrome';
    // on desktop, measure at twice the pixel density (one cell of the ink grid is then 0.09u, not 0.18u)
    const ctx = desktop ? await browser.newContext({ viewport: { width: 1100, height: 1300 }, deviceScaleFactor: 2, baseURL: test.info().project.use.baseURL }) : null;
    const page = ctx ? await ctx.newPage() : phonePage;
    if (ctx) await useFontCache(page, browserName);
    await openCard(page);
    await page.waitForFunction(() => document.documentElement.dataset.spaced === '1' && getComputedStyle(document.getElementById('stage')).opacity === '1');
    const { debug: { inner, u, boxes } } = await cardInk(page);
    await ctx?.close();
    const above = (boxes.bismillah[1] - inner[1]) / u, below = (boxes.greeting[1] - boxes.bismillah[3]) / u;
    // at phone size the marks of «تعالیٰ» land a pixel higher or lower from one screen to the next (±0.2u)
    const allowed = desktop ? 0.3 : 0.5;
    expect(Math.abs(above - below), `above ${above.toFixed(2)}u, below ${below.toFixed(2)}u`).toBeLessThanOrEqual(allowed);
  });

  test('CD-18 «بتقریب ولیمہ مسنونہ» stands on one baseline, «ولیمہ» the large word (plan 15)', async ({ page }) => {
    await openCard(page);
    await page.waitForFunction(() => document.documentElement.dataset.spaced === '1');
    const r = await page.locator('.card .title').evaluate((t) => [...t.querySelectorAll(':scope > span')].map((s) => {
      const i = document.createElement('i'); i.style.cssText = 'display:inline-block;inline-size:0;block-size:0';
      s.append(i); const base = i.getBoundingClientRect().bottom; i.remove();
      return { text: s.textContent.trim(), base, size: parseFloat(getComputedStyle(s).fontSize) };
    }));
    expect(r.map((x) => x.text)).toEqual(['بتقریب', 'ولیمہ', 'مسنونہ']);
    for (const x of r) expect(Math.abs(x.base - r[1].base), x.text).toBeLessThanOrEqual(1);
    expect(r[1].size).toBeGreaterThan(r[0].size * 1.5);
  });

  test('CD-19 the times: «۱۰:۰۰ بجے شب», digits in order, the colon smaller and lighter than the zero (plan 15)', async ({ page }) => {
    await openCard(page);
    await page.waitForFunction(() => document.documentElement.dataset.spaced === '1');
    const rows = await page.locator('.card .times__time').evaluateAll((els) => els.map((el) => {
      const colon = el.querySelector('.colon'), cs = getComputedStyle(colon), ps = getComputedStyle(el);
      // the x position of each character of the number, left to right on the page
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), xs = [];
      const range = document.createRange();
      while (walk.nextNode()) {
        const t = walk.currentNode;
        for (let i = 0; i < t.nodeValue.length; i++) {
          if (!/[۰-۹:]/.test(t.nodeValue[i])) continue;
          range.setStart(t, i); range.setEnd(t, i + 1);
          xs.push([t.nodeValue[i], range.getBoundingClientRect().left]);
        }
      }
      return { text: el.textContent.replace(/\s+/g, ' ').trim(), ratio: parseFloat(cs.fontSize) / parseFloat(ps.fontSize),
        lighter: Number(cs.fontWeight) < Number(ps.fontWeight), order: xs.sort((a, b) => a[1] - b[1]).map((x) => x[0]).join('') };
    }));
    expect(rows.map((r) => r.text)).toEqual(['۱۰:۰۰ بجے شب', '۱۰:۳۰ بجے شب']);
    expect(rows.map((r) => r.order)).toEqual(['۱۰:۰۰', '۱۰:۳۰']);
    for (const r of rows) { expect(r.ratio).toBeLessThanOrEqual(0.7); expect(r.lighter).toBe(true); }
  });

  test('QR-01 the card carries one small QR code in the corner, version 3 or below, captioned', async ({ page }) => {
    await openCard(page);
    const svg = page.locator('.card .qr svg');
    await expect(svg).toHaveCount(1);
    expect(Number(await svg.getAttribute('data-qr-version'))).toBeLessThanOrEqual(3);
    await expect(page.locator('.card .qr__cap')).toHaveText('لوکیشن کے لیے اسکین کریں');
    const card = await page.locator('.card').boundingBox();
    const qr = await svg.boundingBox();
    expect(qr.width / card.width).toBeLessThan(0.12);
    await expect(page.locator('#qr-note')).toBeHidden(); // the real map link is set
  });
});

test.describe('root template card', () => {
  test('CD-13 @layout the root card is square, wide, and its QR clears the text', async ({ page }) => {
    await page.goto(ROOT_CARD);
    await fontsReady(page);
    const r = await page.evaluate(() => {
      const face = document.querySelector('.face').getBoundingClientRect();
      const q = document.querySelector('.qr').getBoundingClientRect();
      const hit = (b) => !(b.right <= q.left || b.left >= q.right || b.bottom <= q.top || b.top >= q.bottom);
      const overlaps = [];
      document.querySelectorAll('.content div, .content span').forEach((el) => {
        if (el.children.length) return;
        for (const b of el.getClientRects()) if (hit(b)) { overlaps.push(el.textContent.trim()); break; }
      });
      return { w: face.width, h: face.height, qr: q.width, overlaps, svg: document.querySelectorAll('.qr svg').length };
    });
    expect(Math.abs(r.w - r.h)).toBeLessThan(2);
    expect(r.overlaps).toEqual([]);
    expect(r.svg).toBe(1);
    expect(r.qr / r.w).toBeLessThan(0.12);
  });
});

/* ================================================================ printing (Chromium PDFs) */
// page size in pt, and the same page in CSS px (so the layout can be measured as printed)
const PAPERS = {
  card: { pt: [576, 720], id: 'PR-00' },
  a4: { pt: [595, 842], id: 'PR-01' },
  a5: { pt: [420, 595], id: 'PR-02' },
  letter: { pt: [612, 792], id: 'PR-03' },
};

/** Print the card to PDF on one paper and probe it (sizes, fonts, renders at 300 and 150 dpi). */
async function printCard(page, info, paper, query = '') {
  const [wPt, hPt] = PAPERS[paper].pt;
  await page.setViewportSize({ width: Math.round((wPt * 4) / 3), height: Math.round((hPt * 4) / 3) });
  await openCard(page, `?paper=${paper}${query}`);
  await page.emulateMedia({ media: 'print' });
  const geo = await page.evaluate(() => {
    const r = (el) => { const b = el.getBoundingClientRect(); return { x: b.left + scrollX, y: b.top + scrollY, w: b.width, h: b.height }; };
    const frame = document.querySelector('.frame');
    return { frame: r(frame), border: parseFloat(getComputedStyle(frame).borderTopWidth), qr: r(document.querySelector('.card .qr svg')) };
  });
  const dir = info.outputPath(paper);
  mkdirSync(dir, { recursive: true });
  const pdf = path.join(dir, `card-${paper}.pdf`);
  await page.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true });
  const run = spawnSync(PY, ['-I', path.join(ROOT, 'tests/lib/pdf_probe.py'), pdf, dir, '300', '150'], { encoding: 'utf8' });
  if (run.status !== 0) throw new Error(run.stderr);
  return { geo, probe: JSON.parse(run.stdout), pdf };
}

const sameSize = (pages, size, n = 1) => pages.length === n && pages.every(([w, h]) => Math.abs(w - size[0]) < 1 && Math.abs(h - size[1]) < 1);

/** CIE76 colour difference between two sRGB colours. */
function deltaE(a, b) {
  const lab = ([r, g, bl]) => {
    const lin = (c) => { c /= 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; };
    const [R, G, B] = [lin(r), lin(g), lin(bl)];
    const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
    const x = f((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047), y = f(R * 0.2126 + G * 0.7152 + B * 0.0722), z = f((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  const [p, q] = [lab(a), lab(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
const GOLD = [0xC9, 0xA2, 0x4A];

test.describe('printing', () => {
  test.beforeEach(({ browserName }, info) => {
    test.skip(browserName !== 'chromium' || info.project.name !== 'desktop-chrome', 'PDF output is Chromium-only; one project is enough');
    test.skip(!existsSync(PY), 'needs the PyMuPDF virtualenv (.venv)');
  });

  for (const [paper, { pt, id }] of Object.entries(PAPERS)) {
    test(`${id} ${paper}: one page of the right size; fonts embedded; gold frame; blank 5 mm margin; QR decodes (QR-04)`, async ({ page }, info) => {
      test.setTimeout(120_000);
      const { geo, probe } = await printCard(page, info, paper, `&to=${encodeURIComponent('ناصر صاحب')}&s=mm`);
      // PR-01..03: exactly one page of this size
      expect(sameSize(probe.pages, pt), JSON.stringify(probe.pages)).toBe(true);
      // PR-04: Gulzar and Amiri embedded; Nastaliq is drawn as vector glyphs (Chromium writes it as Type 3); no fallback fonts
      expect(probe.fonts).toEqual(expect.arrayContaining(['Gulzar-Regular', 'Amiri-Bold']));
      expect(probe.fonts).toContain(''); // the Type 3 (outline) fonts carry no name
      expect(probe.fonts.filter((f) => /arial|times|segoe|tahoma|helvetica|dejavu|liberation|noto ?sans|courier/i.test(f))).toEqual([]);
      const at = (dpi) => ({ file: probe.renders[dpi][0], k: dpi / 96 });
      // PR-05: the frame prints in the brand gold
      {
        const { file, k } = at('300');
        const img = await rgba(file);
        const cx = Math.round((geo.frame.x + geo.border / 2) * k), cy = Math.round((geo.frame.y + geo.frame.h / 2) * k);
        const reach = Math.ceil(geo.border * k * 1.5);
        let best = { d: Infinity, rgb: null };
        for (let x = cx - reach; x <= cx + reach; x++) {
          const i = (cy * img.width + x) * 4;
          const rgb = [img.data[i], img.data[i + 1], img.data[i + 2]];
          const d = deltaE(rgb, GOLD);
          if (d < best.d) best = { d, rgb };
        }
        expect(best.d, `frame colour ${best.rgb}`).toBeLessThan(10);
      }
      // PR-06: the outer 5 mm of the paper stays blank
      {
        const { file } = at('150');
        const img = await rgba(file);
        const band = Math.floor((5 / 25.4) * 150) - 1;
        let marked = 0;
        for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
          if (x >= band && x < img.width - band && y >= band && y < img.height - band) continue;
          const i = (y * img.width + x) * 4;
          if (Math.min(img.data[i], img.data[i + 1], img.data[i + 2]) < 235) marked++;
        }
        expect(marked, 'inked pixels in the outer 5 mm').toBe(0);
      }
      // QR-04: both decoders read the printed QR at 300 and 150 dpi
      const expected = derive(CONTENT, THEME).cardQr.url;
      for (const dpi of ['300', '150']) {
        const { file, k } = at(dpi);
        const pad = (10 / 25.4) * 96; // 10 mm of card around the code, as a phone camera would frame it
        const crop = {
          left: Math.max(0, Math.round((geo.qr.x - pad) * k)), top: Math.max(0, Math.round((geo.qr.y - pad) * k)),
          width: Math.round((geo.qr.w + 2 * pad) * k), height: Math.round((geo.qr.h + 2 * pad) * k),
        };
        const meta = await sharp(file).metadata();
        crop.width = Math.min(crop.width, meta.width - crop.left);
        crop.height = Math.min(crop.height, meta.height - crop.top);
        const png = await sharp(file).extract(crop).png().toBuffer();
        const read = await decodeBoth(png);
        expect(read.jsqr, `jsQR at ${dpi} dpi`).toBe(expected);
        expect(read.zxing, `ZXing at ${dpi} dpi`).toContain(expected);
        // QR-05: a worn copy of the 300 dpi render (≈ a phone photo; 3° tilt, 1 px blur, JPEG q60) still reads
        if (dpi === '300') {
          const worn = await sharp(png).rotate(3, { background: '#ffffff' }).blur(1).jpeg({ quality: 60 }).toBuffer();
          const r2 = await decodeBoth(worn);
          expect(r2.jsqr ?? r2.zxing[0], 'degraded copy').toBe(expected);
          expect(r2.zxing, 'ZXing on the degraded copy').toContain(expected);
        }
      }
    });
  }

  test('PR-07 batch: one page per guest', async ({ page }, info) => {
    const { probe } = await printCard(page, info, 'a4', `&batch=${encodeURIComponent('الف|ب|ج')}`);
    expect(sameSize(probe.pages, PAPERS.a4.pt, 3), JSON.stringify(probe.pages)).toBe(true);
  });

  test('PR-root the root template card prints on one 8 × 8 inch page', async ({ page }, info) => {
    await page.goto(ROOT_CARD);
    await fontsReady(page);
    const pdf = info.outputPath('root.pdf');
    await page.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true });
    const run = spawnSync(PY, ['-I', path.join(ROOT, 'tests/lib/pdf_probe.py'), pdf, info.outputPath('root')], { encoding: 'utf8' });
    expect(sameSize(JSON.parse(run.stdout).pages, [576, 576])).toBe(true);
  });
});

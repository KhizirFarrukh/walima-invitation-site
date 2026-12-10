// CD-*: the square invitation card (site/card.html) and the root template card; PR-*: printing.
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { test, expect, fontsReady } from './helpers.mjs';
import { cardFit } from '../../tools/check-card-fit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ROOT_CARD = pathToFileURL(path.join(ROOT, 'Walima Invitation Card.html')).href;
const LONG = 'جناب ڈاکٹر محمد عبدالرحمٰن صدیقی صاحب و اہلِ خانہ';

async function openCard(page, query = '') {
  await page.goto(`/card.html${query}`);
  await fontsReady(page);
}

/** Page count and size (inches) of a PDF produced by Chromium. */
function pdfInfo(buf) {
  const text = buf.toString('latin1');
  const pages = (text.match(/\/Type\s*\/Page(?!s)/g) || []).length;
  const box = text.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);
  return { pages, w: box ? +(Number(box[1]) / 72).toFixed(2) : 0, h: box ? +(Number(box[2]) / 72).toFixed(2) : 0 };
}

test.describe('invitation card', () => {
  test('CD-01 @layout nothing overflows, overlaps or leaves the frame', async ({ page }) => {
    await openCard(page);
    expect(await cardFit(page)).toEqual([]);
    const box = await page.locator('.card').boundingBox();
    expect(Math.abs(box.width - box.height)).toBeLessThan(2); // square
    expect(page.errors).toEqual([]);
  });

  test('CD-02 @layout a very long guest name still fits', async ({ page }) => {
    await openCard(page, `?to=${encodeURIComponent(LONG)}&s=mm`);
    expect(await cardFit(page)).toEqual([]);
  });

  test('CD-03 ?to= and ?s= personalise the card and the back link', async ({ page }) => {
    await openCard(page, `?to=${encodeURIComponent('ناصر صاحب')}&s=mm`);
    await expect(page.locator('.js-guest')).toHaveText('ناصر صاحب');
    await expect(page.locator('.js-salute')).toHaveText('محترم و محترمہ');
    const back = new URL(await page.locator('.js-back').getAttribute('href'), 'http://x/');
    expect(back.searchParams.get('to')).toBe('ناصر صاحب');
    expect(back.searchParams.get('s')).toBe('mm');
  });

  test('CD-04 names are plain text, never HTML', async ({ page }) => {
    await openCard(page, `?to=${encodeURIComponent('<img src=x onerror=alert(1)>')}`);
    expect(await page.locator('.js-guest img').count()).toBe(0);
    await expect(page.locator('.js-guest')).toContainText('<img');
  });

  test('CD-05 one small QR code in the corner, version 3 or below, captioned', async ({ page }) => {
    await openCard(page);
    const svg = page.locator('.card .qr svg');
    await expect(svg).toHaveCount(1);
    expect(Number(await svg.getAttribute('data-qr-version'))).toBeLessThanOrEqual(3);
    await expect(page.locator('.card .qr__cap')).toHaveText('مقام کا نقشہ');
    // small: well under a fifth of the card's width
    const card = await page.locator('.card').boundingBox();
    const qr = await svg.boundingBox();
    expect(qr.width / card.width).toBeLessThan(0.12);
    // the real map link is set, so no "sample QR" notice
    await expect(page.locator('#qr-note')).toBeHidden();
  });

  test('CD-06 batch from the URL: one card per name', async ({ page }) => {
    await openCard(page, `?batch=${encodeURIComponent('احمد صاحب|محترمہ زینب')}&s=f`);
    await expect(page.locator('.card')).toHaveCount(2);
    await expect(page.locator('.js-guest').nth(1)).toHaveText('محترمہ زینب');
    await expect(page.locator('.card-label').first()).toHaveText('1 / 2');
  });
});

test.describe('root template card', () => {
  test('CD-07 @layout the root card is square, wide, and its QR clears the text', async ({ page }) => {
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

test.describe('printing', () => {
  test.beforeEach(({ browserName }, info) => {
    test.skip(browserName !== 'chromium' || info.project.name !== 'desktop-chrome', 'PDF output is Chromium-only; one project is enough');
  });

  for (const [paper, size] of [['square', [8, 8]], ['a4', [8.27, 11.69]], ['letter', [8.5, 11]]]) {
    test(`PR-${paper} prints on exactly one ${paper} page`, async ({ page }) => {
      await openCard(page, `?paper=${paper}&to=${encodeURIComponent('ناصر صاحب')}`);
      await page.emulateMedia({ media: 'print' });
      const info = pdfInfo(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
      expect(info.pages).toBe(1);
      expect(info.w).toBeCloseTo(size[0], 1);
      expect(info.h).toBeCloseTo(size[1], 1);
    });
  }

  test('PR-batch prints one page per guest', async ({ page }) => {
    await openCard(page, `?batch=${encodeURIComponent('الف|ب|ج')}`);
    const info = pdfInfo(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
    expect(info.pages).toBe(3);
  });

  test('PR-root the root card prints on one 8 × 8 inch page', async ({ page }) => {
    await page.goto(ROOT_CARD);
    await fontsReady(page);
    const info = pdfInfo(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
    expect(info).toEqual({ pages: 1, w: 8, h: 8 });
  });
});

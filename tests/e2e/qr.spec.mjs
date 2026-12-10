// QR-02 / QR-03: the invitation page's QR codes decode from real screenshots, with two
// independent decoders, at DPR 1 and 2 and at the smallest size a phone shows them.
// (QR-04/05 — the printed card — live in card.spec.mjs; QR-06 geometry in the unit tests.)
import { readFileSync } from 'node:fs';
import { test, expect, openPage, revealAll } from './helpers.mjs';
import { decodeBoth } from '../lib/qr-decode.mjs';

const CONFIG = JSON.parse(readFileSync(new URL('../../event.config.json', import.meta.url), 'utf8'));
const SITE = CONFIG.site.url;

async function expected(page) {
  const d = await page.evaluate(() => JSON.parse(document.getElementById('event-data').textContent));
  return { cal: `${SITE}?cal`, map: d.links.map };
}

async function readTile(page, kind, scale) {
  const svg = page.locator(`[data-qr="${kind}"] svg`);
  await svg.scrollIntoViewIfNeeded();
  return decodeBoth(await svg.screenshot({ scale, animations: 'disabled' }));
}

for (const dpr of [1, 2]) {
  test.describe(`QR-02 screenshots at DPR ${dpr}`, () => {
    test.use({ deviceScaleFactor: dpr });
    test.beforeEach(({ browserName }, info) => {
      test.skip(info.project.name !== 'desktop-chrome', 'one desktop engine is enough for screenshots at a fixed DPR');
    });

    test(`QR-02 calendar and map codes decode with jsQR and ZXing (DPR ${dpr})`, async ({ page }) => {
      await openPage(page);
      await revealAll(page);
      const want = await expected(page);
      for (const kind of ['cal', 'map']) {
        const read = await readTile(page, kind, 'device');
        expect(read.jsqr, `${kind} via jsQR`).toBe(want[kind]);
        expect(read.zxing, `${kind} via ZXing`).toContain(want[kind]);
      }
    });

    test(`QR-02 the card QR decodes from the screen (DPR ${dpr})`, async ({ page }) => {
      await page.goto('/card.html');
      await page.waitForFunction(() => document.documentElement.classList.contains('fonts-ok')); // the card fades in on fonts
      const box = await page.locator('.card .qr svg').boundingBox();
      const pad = 8; // a little of the card around the code, as a camera would see it
      const shot = await page.screenshot({ animations: 'disabled', scale: 'device', fullPage: true, clip: { x: box.x - pad, y: box.y - pad, width: box.width + 2 * pad, height: box.height + 2 * pad } });
      const read = await decodeBoth(shot);
      const map = (await expected(page)).map;
      expect(read.jsqr).toBe(map);
      expect(read.zxing).toContain(map);
    });
  });
}

test('QR-03 the smallest on-screen code (phone tile, CSS pixels) still decodes', async ({ page }, info) => {
  test.skip(!['android-small', 'iphone'].includes(info.project.name), 'the narrowest phones');
  await openPage(page);
  await page.locator('#qr-toggle').click();
  await revealAll(page);
  const want = await expected(page);
  for (const kind of ['cal', 'map']) {
    const box = await page.locator(`[data-qr="${kind}"] svg`).boundingBox();
    // one screenshot pixel per CSS pixel: the hardest case for a camera-free decode
    const read = await readTile(page, kind, 'css');
    expect(read.jsqr ?? read.zxing[0], `${kind} at ${Math.round(box.width)} CSS px`).toBe(want[kind]);
    expect(read.zxing, `${kind} via ZXing at ${Math.round(box.width)} CSS px`).toContain(want[kind]);
  }
});

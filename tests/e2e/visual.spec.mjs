// VR-*: screenshot baselines. Any visual change to the card, the hero or the programme shows up as a diff
// (artifacts/report). Update on purpose with: npx playwright test tests/e2e/visual.spec.mjs --update-snapshots
import { test, expect, fontsReady, revealAll } from './helpers.mjs';

// a fixed moment, so the countdown always reads the same
const NOW = new Date('2026-12-11T12:00:00+05:00');
const OPTS = { animations: 'disabled', maxDiffPixelRatio: 0.01 };

async function open(page, query, scheme) {
  await page.clock.install({ time: NOW });
  await page.context().addCookies([{ name: 'walima_theme', value: scheme, url: 'http://localhost/' }]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`/?intro=0&${query}`);
  await page.waitForFunction(() => !!window.Walima);
  await fontsReady(page);
  await revealAll(page);
  await page.evaluate(() => document.documentElement.classList.add('hero-ready'));
  await page.evaluate((t) => window.Walima.setTheme(t, false), scheme);
  await page.waitForTimeout(300);
}

test.describe('screenshot baselines', () => {
  test('VR-01 the card (it never changes with language or theme)', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop-chrome', 'one engine for the card');
    await page.goto('/card.html');
    await page.waitForFunction(() => document.documentElement.classList.contains('fonts-ok'));
    await fontsReady(page);
    await expect(page.locator('.card')).toHaveScreenshot('card.png', OPTS);
  });

  for (const [lang, scheme] of [['en', 'light'], ['ur', 'dark']]) {
    test(`VR-02 hero and programme on a phone: ${lang}, ${scheme}`, async ({ page }) => {
      test.skip(test.info().project.name !== 'android-chrome', 'one phone engine');
      await open(page, `lang=${lang}`, scheme);
      await page.clock.runFor(400);
      await expect(page.locator('#scroll-cue')).toHaveClass(/is-on/); // the cue is part of the first screen
      await expect(page.locator('#hero')).toHaveScreenshot(`hero-${lang}-${scheme}.png`, OPTS);
      await page.locator('#programme').scrollIntoViewIfNeeded();
      await expect(page.locator('#programme')).toHaveScreenshot(`programme-${lang}-${scheme}.png`, OPTS);
    });
  }
});

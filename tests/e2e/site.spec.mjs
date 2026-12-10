// Invitation page behaviour across the device matrix.
import AxeBuilder from '@axe-core/playwright';
import { test, expect, openPage, fontsReady } from './helpers.mjs';

const isMobile = (p) => /android|iphone|ipad/.test(p.project.name);

test.describe('smoke', () => {
  test('ST-01 page loads in Urdu (RTL) with no errors @layout', async ({ page }) => {
    await openPage(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ur');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('#hero-names')).toContainText('حذیفہ فرخ');
    await expect(page.locator('#hero-names')).toContainText('انابیہ سلمان');
    await expect(page.locator('.hero__date').first()).toContainText('۱۷ جنوری ۲۰۲۷ء بروز اتوار');
    expect(page.errors).toEqual([]);
  });

  test('ST-02 calendar file is served as text/calendar', async ({ request }) => {
    const r = await request.get('/walima-huzaifa-anabia.ics');
    expect(r.status()).toBe(200);
    expect(r.headers()['content-type']).toContain('text/calendar');
    expect(await r.text()).toContain('BEGIN:VALARM');
  });

  test('LY-01 no horizontal overflow, in both languages @layout', async ({ page }) => {
    await openPage(page);
    await fontsReady(page);
    for (const lang of ['ur', 'en']) {
      await page.evaluate((l) => window.Walima.setLang(l), lang);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `overflow in ${lang}`).toBeLessThanOrEqual(0);
    }
  });

  test('LY-02 names, date and venue are above the fold on load @layout', async ({ page }) => {
    await openPage(page);
    await fontsReady(page);
    const vh = page.viewportSize().height;
    for (const sel of ['#hero-names', '.hero__date', '.hero__venue']) {
      const box = await page.locator(sel).first().boundingBox();
      expect(box.y + box.height, sel).toBeLessThanOrEqual(vh);
    }
  });
});

test.describe('intro envelope', () => {
  test('IN-01 first visit shows the envelope; the seal opens it and focus moves to the names', async ({ page }) => {
    await page.goto('/');
    const intro = page.locator('#intro');
    await expect(intro).toBeVisible();
    await expect(page.locator('#page')).toHaveAttribute('inert', '');
    await page.locator('#seal').click();
    await expect(intro).toBeHidden({ timeout: 6000 });
    await expect(page.locator('#page')).not.toHaveAttribute('inert', '');
    await expect(page.locator('#hero-names')).toBeFocused();
    expect(await page.evaluate(() => localStorage.getItem('walima-opened'))).toBe('1');
    expect(page.errors).toEqual([]);
  });

  test('IN-02 repeat visit skips the envelope; ?intro=1 forces it', async ({ page }) => {
    await page.goto('/');
    await page.locator('.js-skip').click();
    await expect(page.locator('#intro')).toBeHidden();
    await page.reload();
    await expect(page.locator('#intro')).toBeHidden();
    await page.goto('/?intro=1');
    await expect(page.locator('#intro')).toBeVisible();
  });

  test('IN-03 Escape skips; Tab stays inside the envelope', async ({ page, browserName }) => {
    test.skip(isMobile(test.info()), 'keyboard test on desktop');
    await page.goto('/');
    await expect(page.locator('#seal')).toBeFocused();
    for (let i = 0; i < 4; i++) await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
    expect(await page.evaluate(() => document.getElementById('intro').contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator('#intro')).toBeHidden();
  });

  test('IN-04 reduced motion opens quickly', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const t0 = Date.now();
    await page.locator('#seal').click();
    await expect(page.locator('#intro')).toBeHidden();
    expect(Date.now() - t0).toBeLessThan(1500);
  });

  test('IN-05 ?cal and ?map deep links skip the envelope', async ({ page }) => {
    await page.goto('/?map');
    await expect(page.locator('#intro')).toBeHidden();
  });

  test('IN-06 no JavaScript: content is visible, no envelope', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const p = await ctx.newPage();
    await p.goto('/');
    await expect(p.locator('#intro')).toBeHidden();
    await expect(p.locator('.letter__title').first()).toBeVisible();
    await expect(p.locator('.qr svg').first()).toBeVisible();
    await ctx.close();
  });
});

test.describe('language', () => {
  test('I18-01 toggle switches to English (LTR) and persists', async ({ page }) => {
    await openPage(page);
    await page.locator('.topbar .js-lang').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('#hero-names')).toContainText('Huzaifa Farrukh');
    await expect(page).toHaveTitle(/Walima Invitation/);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.locator('.topbar .js-lang').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  });

  test('I18-02 ?lang=en works without stored preference', async ({ page }) => {
    await openPage(page, 'lang=en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.letter__lead [data-lang="en"]')).toBeVisible();
    await expect(page.locator('.letter__lead [data-lang="en"]')).toHaveText('Alhamdulillah! My dear grandson');
    await expect(page.locator('.letter__lead [data-lang="ur"]')).toBeHidden();
  });
});

test.describe('personalisation', () => {
  test('PS-01 ?to= addresses the envelope, hero and letter', async ({ page }) => {
    await page.goto('/?to=' + encodeURIComponent('خالد صاحب') + '&s=m');
    await expect(page.locator('#env-address')).toContainText('خالد صاحب');
    await expect(page.locator('#env-address')).toContainText('محترم');
    await page.locator('.js-skip').click();
    await expect(page.locator('.hero__greeting')).toContainText('خالد صاحب');
    await expect(page.locator('.salutation')).toContainText('خالد صاحب');
    const href = await page.locator('.card-promo__actions .js-card-link').getAttribute('href');
    expect(href).toContain('to=');
  });

  test('PS-02 names are sanitised and never interpreted as HTML', async ({ page }) => {
    const evil = '<img src=x onerror="window.__x=1">‮abc' + 'x'.repeat(100);
    await page.goto('/?intro=0&to=' + encodeURIComponent(evil));
    await page.waitForFunction(() => !!window.Walima);
    expect(await page.evaluate(() => window.__x)).toBeUndefined();
    const name = await page.locator('.hero__greeting .js-guest-name').first().textContent();
    expect(name).not.toContain('‮');
    expect([...name].length).toBeLessThanOrEqual(60);
    expect(await page.locator('.hero img').count()).toBe(0);
  });
});

test.describe('countdown', () => {
  const cases = [
    ['upcoming', '2026-12-20T12:00:00+05:00', 'تقریب میں باقی وقت'],
    ['tomorrow', '2027-01-16T20:00:00+05:00', 'کل رات'],
    ['today', '2027-01-17T09:00:00+05:00', 'آج رات'],
    ['live', '2027-01-17T22:30:00+05:00', 'تقریب جاری ہے'],
    ['past', '2027-01-18T09:00:00+05:00', 'اختتام پذیر'],
  ];
  for (const [state, when, text] of cases) {
    test(`CT-${state} state is shown correctly`, async ({ page }) => {
      await page.clock.install({ time: new Date(when) });
      await openPage(page);
      await expect(page.locator('#countdown')).toHaveAttribute('data-state', state);
      await expect(page.locator('#countdown')).toContainText(text);
    });
  }

  test('CT-06 numbers are correct and in Urdu digits', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-01-15T21:00:00+05:00') });
    await openPage(page);
    await expect(page.locator('#cd-d')).toHaveText('۲');
    await expect(page.locator('#cd-h')).toHaveText('۱');
    await expect(page.locator('#cd-m')).toHaveText('۰');
  });

  test('CT-07 overseas visitors see their local time', async ({ browser }) => {
    const ctx = await browser.newContext({ timezoneId: 'Europe/London', locale: 'en-GB' });
    const p = await ctx.newPage();
    await p.goto('/?intro=0&lang=en');
    await expect(p.locator('#localtime')).toBeVisible();
    await expect(p.locator('#localtime')).toContainText('17:00');
    await ctx.close();
  });

  test('CT-08 no local-time hint in Pakistan', async ({ page }) => {
    await openPage(page);
    await expect(page.locator('#localtime')).toBeHidden();
  });
});

test.describe('calendar', () => {
  test('CA-10 calendar routing per platform', async ({ page }) => {
    await openPage(page);
    const mode = await page.evaluate(() => window.Walima.calMode);
    const name = test.info().project.name;
    const expected = { 'android-chrome': 'android', 'android-small': 'android', iphone: 'ios-safari', 'desktop-chrome': 'desktop', 'desktop-firefox': 'desktop', 'desktop-safari': 'mac-safari' }[name];
    if (expected) expect(mode).toBe(expected);
    const btn = page.locator('#tile-cal .js-cal');
    if (mode === 'ios-safari') {
      await expect(btn).toHaveAttribute('href', 'walima-huzaifa-anabia.ics');
      await expect(btn).not.toHaveAttribute('download', /.*/);
    } else {
      await btn.click();
      await expect(page.locator('#cal-sheet')).toBeVisible();
      await expect(page.locator('#cal-help')).not.toBeEmpty();
      await page.locator('#cal-sheet .js-close').click();
      await expect(page.locator('#cal-sheet')).toBeHidden();
    }
  });

  test('CA-11 ?cal opens the calendar options', async ({ page }) => {
    await page.goto('/?cal');
    await expect(page.locator('#cal-sheet')).toBeVisible();
    await expect(page.locator('#cal-sheet .js-ics')).toHaveAttribute('href', 'walima-huzaifa-anabia.ics');
  });

  test('CA-12 Google Calendar link carries the right time and place', async ({ page }) => {
    await openPage(page);
    const href = await page.locator('#cal-sheet a[href*="calendar.google.com"]').getAttribute('href');
    const u = new URL(href);
    expect(u.searchParams.get('dates')).toBe('20270117T170000Z/20270117T170000Z'); // start only, no end time
    expect(u.searchParams.get('text')).toBe('Walima: Huzaifa & Anabia');
    expect(u.searchParams.get('location')).toContain('Grand Palace');
  });

  test('CA-13 the .ics download works from the sheet (desktop)', async ({ page }) => {
    test.skip(isMobile(test.info()) || test.info().project.name === 'desktop-safari', 'desktop download browsers');
    await openPage(page);
    await page.locator('#tile-cal .js-cal').click();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#cal-sheet .js-ics').click()]);
    expect(dl.suggestedFilename()).toBe('walima-huzaifa-anabia.ics');
  });

  test('CA-14 in-app browsers get the banner and copy-link guidance', async ({ browser }) => {
    const ctx = await browser.newContext({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/450.0.0.0;]', viewport: { width: 412, height: 900 } });
    const p = await ctx.newPage();
    await p.goto('/?intro=0');
    await expect(p.locator('#inapp-banner')).toBeVisible();
    await p.locator('#tile-cal .js-cal').click();
    await expect(p.locator('#cal-copy')).toBeVisible();
    await ctx.close();
  });
});

test.describe('maps & QR', () => {
  test('MP-01 map links: new tab on desktop, same tab on phones', async ({ page }) => {
    await openPage(page);
    const target = await page.locator('#tile-map .js-map').getAttribute('target');
    if (isMobile(test.info())) expect(target).toBeNull();
    else expect(target).toBe('_blank');
    const href = await page.locator('#tile-map .js-map').getAttribute('href');
    const configured = await page.evaluate(() => JSON.parse(document.getElementById('event-data').textContent).links.map);
    expect(href).toBe(configured);
    expect(href).toMatch(/^https:\/\/(www\.google\.com\/maps\/|maps\.app\.goo\.gl\/)/);
  });

  test('QR-01 QR codes: visible on desktop, behind a toggle on phones', async ({ page }) => {
    await openPage(page);
    const qr = page.locator('#tile-cal .qr svg');
    if (page.viewportSize().width < 768) {
      await expect(qr).toBeHidden();
      await page.locator('#qr-toggle').click();
      await expect(qr).toBeVisible();
      await expect(page.locator('#qr-toggle')).toHaveAttribute('aria-expanded', 'true');
    } else {
      await expect(qr).toBeVisible();
    }
  });

  test('DK-01 the dock appears on phones after scrolling past the hero', async ({ page }) => {
    test.skip(page.viewportSize().width >= 768, 'phones only');
    await openPage(page);
    await expect(page.locator('#dock')).not.toHaveClass(/is-on/);
    await page.locator('#programme').scrollIntoViewIfNeeded();
    await expect(page.locator('#dock')).toHaveClass(/is-on/);
  });
});

test.describe('accessibility', () => {
  test('A11Y-01 no serious axe violations (Urdu and English)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openPage(page);
    await page.evaluate(() => document.querySelectorAll('.reveal').forEach((e) => e.classList.add('is-in')));
    for (const lang of ['ur', 'en']) {
      await page.evaluate((l) => window.Walima.setLang(l), lang);
      const r = await new AxeBuilder({ page }).exclude('#intro').analyze();
      const bad = r.violations.filter((v) => ['serious', 'critical'].includes(v.impact));
      expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`), lang).toEqual([]);
    }
  });

  test('A11Y-02 intro dialog is accessible', async ({ page }) => {
    await page.goto('/');
    const r = await new AxeBuilder({ page }).include('#intro').analyze();
    const bad = r.violations.filter((v) => ['serious', 'critical'].includes(v.impact));
    expect(bad.map((v) => v.id)).toEqual([]);
  });
});

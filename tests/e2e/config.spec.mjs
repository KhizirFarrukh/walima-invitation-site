// JS-*: the page reads site/config/site-content.json and site-theme.json while it runs (plan 18).
// A change in a file shows without a sync; a broken file leaves the built-in copy and logs one error;
// the page works without JavaScript and from a sub-folder; the guest's choices are remembered.
import { test, expect, openPage, patchConfig } from './helpers.mjs';

const project = () => test.info().project.name;
// the live-change checks need one engine per family, not every phone size
const engines = () => test.skip(!['desktop-chrome', 'desktop-firefox', 'desktop-safari'].includes(project()), 'one project per engine');

/** Change what the page fetches only (not its start-up copy): the live path does the work. */
async function liveFiles(page, { content, theme, contentBody, themeBody, status } = {}) {
  await page.route(/\/config\/site-(content|theme)\.json$/, async (route) => {
    const isContent = route.request().url().includes('site-content');
    if (status) return route.fulfill({ status, body: 'gone' });
    const body = isContent ? contentBody : themeBody;
    if (body !== undefined) return route.fulfill({ status: 200, contentType: 'application/json', body });
    const resp = await route.fetch();
    const json = await resp.json();
    (isContent ? content : theme)?.(json);
    return route.fulfill({ response: resp, body: JSON.stringify(json) });
  });
}
const settled = (page) => page.waitForFunction(() => window.Walima.liveConfig() !== 'pending');
const liveState = (page) => page.evaluate(() => window.Walima.liveConfig());

test.describe('live settings', () => {
  test('JS-01 the page fetches both files fresh, finds them the same as its built-in copy, and logs nothing', async ({ page }) => {
    const asked = [];
    page.on('request', (r) => { if (/\/config\//.test(r.url())) asked.push([new URL(r.url()).pathname, r.headers()['cache-control'] || r.headers().pragma || '']); });
    await openPage(page, '', { lang: null });
    await settled(page);
    expect(await liveState(page)).toBe('same');
    expect(asked.map(([p]) => p).sort()).toEqual(['/config/site-content.json', '/config/site-theme.json']);
    expect(page.errors).toEqual([]);
    expect(page.warnings.filter((w) => /site-theme|site-content/.test(w))).toEqual([]);
  });

  test('JS-02 a changed text, colour, section, button and list item show without a sync', async ({ page }) => {
    engines();
    await liveFiles(page, {
      content(c) {
        c.hero.label.en = 'Valima Dinner';
        c.hosts[1].names.push({ en: 'Mr Test Guest', ur: 'جناب ٹیسٹ' });
      },
      theme(t) {
        t.colors_dark.surface.value = '#123456';
        t.sections.programme.visible = false;
        t.sections.card.order = 2; t.sections.letter.order = 4;
        t.buttons.hero_location.visible = false;
      },
    });
    await openPage(page, '', { lang: 'en' });
    await settled(page);
    expect(await liveState(page)).toBe('updated');
    await expect(page.locator('.hero__label [data-content]')).toHaveText('Valima Dinner');
    await expect(page.locator('[data-content="hosts.1.names.3"]')).toHaveText('Mr Test Guest');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--surface').trim().toLowerCase())).toBe('#123456');
    await expect(page.locator('[data-section="programme"]')).toBeHidden();
    await expect(page.locator('[data-button="hero_location"]')).toBeHidden();
    const order = await page.locator('main > [data-section]').evaluateAll((s) => s.map((e) => e.dataset.section));
    expect(order.indexOf('card')).toBeLessThan(order.indexOf('letter'));
    // the other language follows the file too
    await page.evaluate(() => window.Walima.setLang('ur'));
    await expect(page.locator('[data-content="hosts.1.names.3"]')).toHaveText('جناب ٹیسٹ');
    expect(page.errors).toEqual([]);
  });

  test('JS-03 an invalid theme value is skipped with one warning; the valid ones still apply', async ({ page }) => {
    engines();
    await liveFiles(page, { theme(t) { t.colors_dark.surface.value = 'not-a-colour'; t.colors_dark.text.value = '#FEFEFE'; } });
    await openPage(page, '', { lang: 'en' });
    await settled(page);
    const warn = page.warnings.filter((w) => /colors_dark\.surface/.test(w));
    expect(warn).toHaveLength(1);
    expect(warn[0]).toMatch(/not a valid color/);
    const css = await page.evaluate(() => ['--surface', '--text'].map((v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim().toLowerCase()));
    expect(css[0]).toBe('#0d3329'); // the built-in value stays
    expect(css[1]).toBe('#fefefe');
    expect(page.errors).toEqual([]);
  });

  for (const [name, opts] of [
    ['broken JSON', { contentBody: '{ "schema_version": 1, "hero": { "label": ' }],
    ['a missing file', { status: 404 }],
  ]) {
    test(`JS-04 ${name}: the built-in copy stays and exactly one console error says why`, async ({ page }) => {
      await liveFiles(page, opts);
      await openPage(page, '', { lang: 'en' });
      await settled(page);
      expect(await liveState(page)).toBe('failed');
      await expect(page.locator('.hero__label [data-content]')).toHaveText('Valima Reception');
      await expect(page.locator('.hero__date [data-content]')).toHaveText('17 January, 2027 (Sunday)');
      // what the page itself logs (the browser adds its own "Failed to load resource" line for a 404)
      const own = page.errors.filter((e) => !/Failed to load resource/.test(e));
      expect(own).toHaveLength(1);
      expect(own[0]).toMatch(/could not use the site settings, so the page shows the copy built into it/);
      // the language switch still works from the built-in copy
      await page.evaluate(() => window.Walima.setLang('ur'));
      await expect(page.locator('.hero__label [data-content]')).toHaveText('بتقریب ولیمہ مسنونہ');
    });
  }

  test('JS-05 keys starting with _ are notes: adding or changing them changes nothing', async ({ page }) => {
    engines();
    await liveFiles(page, {
      content(c) { c._note = 'for people'; c.hero._help = 'changed help'; },
      theme(t) { t._help = 'changed'; t.colors_dark._note = 'x'; t.features._extra = 'y'; },
    });
    await openPage(page, '', { lang: 'en' });
    await settled(page);
    expect(await liveState(page)).toBe('same');
    expect(page.errors).toEqual([]);
  });
});

test.describe('start-up', () => {
  test('JS-06 without JavaScript the page shows the full invitation in its start language', async ({ browser }) => {
    test.skip(!['desktop-chrome', 'android-chrome'].includes(project()), 'one desktop and one phone');
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 412, height: 915 } });
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#hero-names')).toContainText('Huzaifa Farrukh');
    await expect(page.locator('#hero-names')).toContainText('Anabia Salman');
    await expect(page.locator('.hero__date')).toHaveText('17 January, 2027 (Sunday)');
    await expect(page.locator('.hero__venue')).toContainText('Grand Palace');
    await expect(page.locator('.hero__date')).toBeVisible();
    for (const s of ['letter', 'programme']) await expect(page.locator(`[data-section="${s}"]`)).toBeAttached();
    expect(await page.locator('[data-content="hosts.1.names.2"]').textContent()).toContain('Farrukh Chawla');
    expect(await page.locator('.js-dir-primary').getAttribute('href')).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\//);
    await ctx.close();
  });

  test('JS-07 opening in the other language never shows the first one (no flash)', async ({ page }) => {
    await page.addInitScript(() => {
      window.__firstFrame = null;
      requestAnimationFrame(() => {
        const b = document.body, date = document.querySelector('.hero__date [data-content]');
        window.__firstFrame = { hidden: !b || getComputedStyle(b).visibility === 'hidden' || getComputedStyle(b).opacity === '0', text: date?.textContent || '' };
      });
    });
    await openPage(page, '', { lang: 'ur' });
    await page.waitForFunction(() => window.__firstFrame);
    const f = await page.evaluate(() => window.__firstFrame);
    expect(f.hidden || /[؀-ۿ]/.test(f.text), JSON.stringify(f)).toBe(true);
    await expect(page.locator('html')).not.toHaveClass(/lang-pending/);
    await expect(page.locator('.hero__date [data-content]')).toHaveText(/۱۷ جنوری/);
  });

  test('JS-08 the guest\'s choices are remembered (cookie beats ?lang=), unless the theme file says not to', async ({ page, context }) => {
    test.skip(!['desktop-chrome', 'desktop-safari', 'iphone'].includes(project()), 'Chrome and Safari');
    await openPage(page, '', { lang: 'en' });
    await page.evaluate(() => window.Walima.switchLang('ur'));
    await page.evaluate(() => window.Walima.switchTheme('light'));
    await page.waitForFunction(() => window.Walima.theme === 'light' && !window.Walima.switching);
    const theme = 'light';
    await page.goto('/?intro=0&lang=en');
    await page.waitForFunction(() => !!window.Walima);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ur');
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    // remember: false in site-theme.json → the saved choices are not used
    const page2 = await context.newPage();
    await patchConfig(page2, { theme(t) { t.features.language.remember = false; t.features.dark_mode.remember = false; } });
    await page2.goto('/?intro=0');
    await page2.waitForFunction(() => !!window.Walima);
    await expect(page2.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page2.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('JS-09 the site works from a sub-folder: every file it asks for stays inside the folder', async ({ page, baseURL }) => {
    engines();
    const origin = new URL(baseURL).origin;
    await page.route(`${origin}/sub/**`, (route) => {
      const u = new URL(route.request().url());
      return route.fetch({ url: `${origin}${u.pathname.replace(/^\/sub/, '')}${u.search}` }).then((resp) => route.fulfill({ response: resp }));
    });
    const outside = [];
    page.on('request', (r) => {
      const u = new URL(r.url());
      if (u.origin === origin && !u.pathname.startsWith('/sub/')) outside.push(u.pathname);
    });
    await page.goto('/sub/?intro=0&lang=en');
    await page.waitForFunction(() => !!window.Walima);
    await settled(page);
    expect(await liveState(page)).toBe('same');
    await page.evaluate(() => document.fonts.ready);
    expect(outside).toEqual([]);
    expect(await page.locator('.js-card-link').first().evaluate((a) => new URL(a.href).pathname)).toMatch(/^\/sub\/card\.html/);
    expect(page.errors).toEqual([]);
  });
});

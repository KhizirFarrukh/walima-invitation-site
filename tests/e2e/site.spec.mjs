// Invitation page behaviour across the device matrix. Test IDs follow plans/08-testing-strategy.md.
import { mkdirSync, writeFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import sharp from 'sharp';
import { test, expect, openPage, fontsReady, patchEventData, eventData, isMobile, revealAll } from './helpers.mjs';

const isPhone = (page) => page.viewportSize().width < 768;
const project = () => test.info().project.name;
const chromiumOnly = (browserName, why) => test.skip(browserName !== 'chromium', why);

const CONTACT = {
  contact: { name: { ur: 'فرخ صاحب', en: 'Mr Farrukh' }, phone: '+92 300 1234567', whatsapp: '+92 300 1234567' },
  rsvp: true,
};

/** Time from a click on `selector` to the intro closing, measured inside the page. */
async function armIntroTimer(page) {
  await page.evaluate(() => {
    const t = (window.__intro = { anims: [], clicks: [] });
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (keyframes, options) {
      if (this.closest('#intro')) {
        const o = typeof options === 'number' ? { duration: options } : options || {};
        t.anims.push({ ms: (o.delay || 0) + (o.duration || 0), moves: JSON.stringify(keyframes).includes('transform') });
      }
      return animate.call(this, keyframes, options);
    };
    document.getElementById('intro').addEventListener('click', () => t.clicks.push(performance.now()), { capture: true });
    const add = DOMTokenList.prototype.add;
    DOMTokenList.prototype.add = function (...names) {
      if (names.includes('no-intro')) t.closed ??= performance.now();
      return add.apply(this, names);
    };
  });
}

/* ================================================================ smoke */
test.describe('smoke', () => {
  test('ST-05 page loads in Urdu (RTL), no console errors or warnings @layout', async ({ page }) => {
    await openPage(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ur');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('#hero-names')).toContainText('حذیفہ فرخ');
    await expect(page.locator('#hero-names')).toContainText('انابیہ سلمان');
    await expect(page.locator('.hero__date').first()).toContainText('۱۷ جنوری ۲۰۲۷ء بروز اتوار');
    await page.waitForTimeout(500);
    expect(page.errors).toEqual([]);
    expect(page.warnings).toEqual([]);
  });

  test('ST-04 only Google Fonts are fetched from outside the site', async ({ page, baseURL }) => {
    const hosts = new Set();
    page.on('request', (r) => hosts.add(new URL(r.url()).host));
    for (const path of ['/?intro=0', '/card.html', '/host.html']) {
      await page.goto(path);
      await page.waitForLoadState('load');
    }
    const outside = [...hosts].filter((h) => h !== new URL(baseURL).host);
    expect(outside.filter((h) => !['fonts.googleapis.com', 'fonts.gstatic.com'].includes(h))).toEqual([]);
  });

  test('CA-07 the calendar file is served as text/calendar; charset=utf-8', async ({ request }) => {
    const r = await request.get('/walima-huzaifa-anabia.ics');
    expect(r.status()).toBe(200);
    expect(r.headers()['content-type']).toBe('text/calendar; charset=utf-8');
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

  test('LY-01b no horizontal overflow from 320 to 1440 px wide', async ({ page }) => {
    test.skip(project() !== 'desktop-chrome', 'one engine sweeps the widths');
    await openPage(page);
    await fontsReady(page);
    for (const width of [320, 360, 375, 390, 412, 430, 768, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      for (const lang of ['ur', 'en']) {
        await page.evaluate((l) => window.Walima.setLang(l), lang);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${width}px ${lang}`).toBeLessThanOrEqual(0);
      }
    }
  });

  test('LY-02 names, date and venue are on the first screen @layout', async ({ page }) => {
    await openPage(page);
    await fontsReady(page);
    const vh = page.viewportSize().height;
    for (const sel of ['#hero-names', '.hero__date', '.hero__venue']) {
      const box = await page.locator(sel).first().boundingBox();
      expect(box.y + box.height, sel).toBeLessThanOrEqual(vh);
    }
  });
});

/* ================================================================ intro */
test.describe('intro envelope', () => {
  test('IN-01 first visit: envelope shown, page inert, focus on the seal', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#intro')).toBeVisible();
    await expect(page.locator('#page')).toHaveAttribute('inert', '');
    await expect(page.locator('#seal')).toBeFocused();
    expect(page.errors).toEqual([]);
  });

  test('IN-02 the seal opens it within 2.2 s; the page becomes usable and focus moves to the names', async ({ page }) => {
    await page.goto('/');
    await armIntroTimer(page);
    await page.locator('#seal').click();
    await expect(page.locator('#intro')).toBeHidden({ timeout: 6000 });
    const t = await page.evaluate(() => window.__intro);
    expect(Math.max(...t.anims.map((a) => a.ms)), 'designed length').toBeLessThanOrEqual(1800);
    expect(t.closed - t.clicks[0], 'measured').toBeLessThanOrEqual(2200);
    await expect(page.locator('#page')).not.toHaveAttribute('inert', '');
    await expect(page.locator('#hero-names')).toBeFocused();
    expect(await page.evaluate(() => localStorage.getItem('walima-opened'))).toBe('1');
  });

  test('IN-03 keyboard: Enter and Space open it, Escape skips, Tab stays inside', async ({ page, browserName }) => {
    test.skip(isMobile(test.info()), 'keyboard test on desktop');
    const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
    for (const key of ['Enter', 'Space']) {
      await page.goto('/?intro=1');
      await expect(page.locator('#seal')).toBeFocused();
      await page.keyboard.press(key);
      await expect(page.locator('#intro')).toBeHidden({ timeout: 6000 });
    }
    await page.goto('/?intro=1');
    for (let i = 0; i < 5; i++) await page.keyboard.press(tab);
    expect(await page.evaluate(() => document.getElementById('intro').contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator('#intro')).toBeHidden();
  });

  test('IN-04 reduced motion closes within 400 ms, without movement', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await armIntroTimer(page);
    await page.locator('#seal').click();
    await expect(page.locator('#intro')).toBeHidden();
    const t = await page.evaluate(() => window.__intro);
    expect(t.anims.length).toBeGreaterThan(0);
    expect(t.anims.filter((a) => a.moves)).toEqual([]);
    expect(Math.max(...t.anims.map((a) => a.ms))).toBeLessThanOrEqual(400);
    // real time adds the browser's first frame; emulated iPhones on a busy machine need up to ~300 ms for it
    expect(t.closed - t.clicks[0]).toBeLessThan(1000);
  });

  test('IN-05 a tap during the sequence jumps to the end within 300 ms', async ({ page }) => {
    await page.goto('/');
    await armIntroTimer(page);
    await page.locator('#seal').click();
    await page.waitForTimeout(350);
    const vp = page.viewportSize();
    await page.mouse.click(vp.width / 2, vp.height - 12);
    await expect(page.locator('#intro')).toBeHidden();
    const t = await page.evaluate(() => window.__intro);
    expect(t.clicks.length).toBeGreaterThanOrEqual(2);
    expect(t.closed - t.clicks.at(-1)).toBeLessThanOrEqual(300);
    await expect(page.locator('#page')).not.toHaveAttribute('inert', '');
  });

  test('IN-06 repeat visit skips it; ?intro=1 forces it; the footer button replays it', async ({ page }) => {
    await page.goto('/');
    await page.locator('.js-skip').click();
    await expect(page.locator('#intro')).toBeHidden();
    await page.reload();
    await expect(page.locator('#intro')).toBeHidden();
    await page.goto('/?intro=1');
    await expect(page.locator('#intro')).toBeVisible();
    await page.locator('.js-skip').click();
    await expect(page.locator('#intro')).toBeHidden();
    await page.locator('.footer .js-replay').click();
    await expect(page.locator('#intro')).toBeVisible();
    await page.locator('#seal').click();
    await expect(page.locator('#intro')).toBeHidden({ timeout: 6000 });
  });

  test('IN-07 envelope address: guest name in Urdu and English, long names, and no name', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#env-address')).toContainText('دعوتِ ولیمہ');
    await expect(page.locator('#env-address')).toContainText('حذیفہ و انابیہ');

    await page.goto('/?intro=1&s=f&to=' + encodeURIComponent('صائمہ باجی'));
    await expect(page.locator('#env-address')).toContainText('محترمہ');
    await expect(page.locator('#env-address')).toContainText('صائمہ باجی');
    await expect(page.locator('.envelope__to--generic')).toBeHidden();

    await page.goto('/?intro=1&lang=en&to=' + encodeURIComponent('Mr Khalid'));
    await expect(page.locator('#env-address')).toContainText('For');
    await expect(page.locator('#env-address')).toContainText('Mr Khalid');

    const long = 'محترم جناب ڈاکٹر سید محمد عبدالرحمٰن صدیقی صاحب و اہلِ خانہ';
    await page.goto('/?intro=1&to=' + encodeURIComponent(long));
    await fontsReady(page);
    const m = await page.evaluate(() => {
      const el = document.querySelector('.envelope__to-name.js-guest-name');
      const env = document.getElementById('envelope').getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return { lines: Math.round(r.height / parseFloat(getComputedStyle(el).lineHeight)), inside: r.left >= env.left - 1 && r.right <= env.right + 1, cls: el.className };
    });
    expect(m.cls).toContain('is-xlong');
    expect(m.lines).toBeLessThanOrEqual(2);
    expect(m.inside).toBe(true);
  });

  test('IN-08 without JavaScript: no envelope; all content and links usable', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const p = await ctx.newPage();
    await p.goto('/');
    await expect(p.locator('#intro')).toBeHidden();
    await expect(p.locator('.letter__title').first()).toBeVisible();
    await expect(p.locator('.qr svg').first()).toBeVisible();
    await expect(p.locator('#tile-cal .js-cal')).toHaveAttribute('href', 'walima-huzaifa-anabia.ics');
    await expect(p.locator('#tile-map .js-map')).toHaveAttribute('href', /^https:\/\//);
    await expect(p.locator('.card-promo__actions .js-card-link')).toHaveAttribute('href', 'card.html');
    await ctx.close();
  });
});

/* ================================================================ motion */
test.describe('motion', () => {
  test('MO-01 only transform, opacity, stroke offset, background position (and the flap layer swap) animate', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      window.__props = new Set();
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (keyframes, options) {
        (Array.isArray(keyframes) ? keyframes : [keyframes]).forEach((k) => Object.keys(k).forEach((p) => window.__props.add(p)));
        return animate.call(this, keyframes, options);
      };
      const seen = () => document.getAnimations().forEach((a) => {
        if (a.transitionProperty) window.__props.add(a.transitionProperty);
        else if (a.animationName) a.effect.getKeyframes().forEach((k) => Object.keys(k).forEach((p) => window.__props.add(p)));
      });
      window.__seen = setInterval(seen, 50);
    });
    await page.locator('#seal').click();
    await expect(page.locator('#intro')).toBeHidden({ timeout: 6000 });
    await page.mouse.move(0, 0);
    for (const sel of ['#letter', '#programme', '#card', '.footer']) {
      await page.locator(sel).scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
    }
    const props = await page.evaluate(() => [...window.__props]);
    const allowed = new Set(['transform', 'opacity', 'strokeDashoffset', 'stroke-dashoffset', 'backgroundPosition', 'background-position',
      'zIndex', 'offset', 'easing', 'composite', 'computedOffset']);
    expect(props.filter((p) => !allowed.has(p))).toEqual([]);
  });

  test('MO-02 nothing loops once the invitation is open', async ({ page }) => {
    await openPage(page);
    await page.waitForTimeout(8000); // the scroll cue nudges three times, then stops
    const loops = await page.evaluate(() => document.getAnimations()
      .filter((a) => a.playState === 'running' && a.effect.getComputedTiming().iterations === Infinity)
      .map((a) => a.animationName || a.effect.target?.className?.baseVal || a.effect.target?.className));
    expect(loops).toEqual([]);
  });

  test('MO-03 under 4× CPU throttling: no long task during the opening; done within 2.5 s', async ({ page, browserName }) => {
    chromiumOnly(browserName, 'CPU throttling is a Chromium DevTools feature');
    test.skip(project() !== 'android-chrome', 'one mobile Chromium project');
    await page.goto('/');
    await fontsReady(page);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await armIntroTimer(page);
    await page.evaluate(() => {
      window.__long = [];
      new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push({ start: e.startTime, ms: e.duration }))).observe({ type: 'longtask' });
    });
    await page.locator('#seal').click();
    await expect(page.locator('#intro')).toBeHidden({ timeout: 8000 });
    const t = await page.evaluate(() => ({ ...window.__intro, long: window.__long }));
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    expect(t.closed - t.clicks[0]).toBeLessThanOrEqual(2500);
    const during = t.long.filter((l) => l.start >= t.clicks[0] && l.start <= t.closed);
    expect(during.map((l) => Math.round(l.ms))).toEqual([]);
  });

  test('MO-04 sections reveal once and never re-animate', async ({ page }) => {
    await openPage(page);
    await page.evaluate(() => {
      window.__removed = [];
      new MutationObserver((ms) => ms.forEach((m) => {
        if (m.oldValue?.split(/\s+/).includes('is-in') && !m.target.classList.contains('is-in')) window.__removed.push(`${m.target.tagName}.${m.oldValue} -> ${m.target.className}`);
      })).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    });
    for (let pass = 0; pass < 2; pass++) {
      await page.locator('.footer').scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(300);
    }
    // a reader scrolling through: jumps can skip sections, which then reveal when reached
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y <= h; y += 250) { await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(40); }
    expect(await page.evaluate(() => window.__removed)).toEqual([]);
    // every reveal that can be seen in this language has been revealed
    await expect.poll(() => page.locator('.reveal:not(.is-in)').evaluateAll((els) => els.filter((e) => e.getClientRects().length).length)).toBe(0);
  });
});

/* ================================================================ language */
test.describe('language', () => {
  test('I18-01 Urdu by default; the toggle switches to English (LTR) and is remembered; ?lang=en wins', async ({ page }) => {
    await openPage(page);
    await page.locator('.topbar .js-lang').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('#hero-names')).toContainText('Huzaifa Farrukh');
    await expect(page).toHaveTitle(/Walima Invitation/);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.locator('.footer .js-lang').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.goto('/?intro=0&lang=en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.letter__lead [data-lang="en"]')).toHaveText('Alhamdulillah! My dear grandson');
  });

  test('I18-02 no block of the other language is visible in either mode', async ({ page }) => {
    await openPage(page);
    await revealAll(page);
    for (const lang of ['ur', 'en']) {
      await page.evaluate((l) => window.Walima.setLang(l), lang);
      const leaks = await page.evaluate((l) => [...document.querySelectorAll('[data-lang]')]
        .filter((el) => el.dataset.lang !== l && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')
        .map((el) => el.outerHTML.slice(0, 80)), lang);
      expect(leaks, lang).toEqual([]);
    }
  });

  test('I18-03 Urdu digits in Urdu, Latin digits in English', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-01-15T21:00:00+05:00') });
    await openPage(page);
    await expect(page.locator('#cd-d')).toHaveText('۲');
    await expect(page.locator('#cd-h')).toHaveText('۱');
    await expect(page.locator('#cd-m')).toHaveText('۰');
    const urText = await page.locator('#countdown').innerText();
    expect(urText).not.toMatch(/[0-9]/);
    await page.evaluate(() => window.Walima.setLang('en'));
    await expect(page.locator('#cd-d')).toHaveText('2');
    await expect(page.locator('.hero__date [data-lang="en"]')).toHaveText('Sunday, 17 January 2027');
  });

  test('I18-04 fonts by language: Nastaliq, Gulzar and Amiri in Urdu; Cormorant in English', async ({ page }) => {
    await openPage(page);
    await fontsReady(page);
    const fam = (sel) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim());
    expect(await fam('.letter__text [data-lang="ur"]')).toBe('Noto Nastaliq Urdu');
    expect(await fam('.hero__label [data-lang="ur"]')).toMatch(/^(Gulzar|Noto Nastaliq Urdu)$/);
    expect(await fam('.hero__name')).toBe('Amiri');
    await page.evaluate(() => window.Walima.setLang('en'));
    expect(await fam('#hero-names [data-lang="en"] .hero__name')).toBe('Cormorant Garamond');
    // a loaded face per family in use (WebKit's fonts.check() answers false for unicode-range subsets)
    await page.evaluate(() => window.Walima.setLang('ur'));
    const used = [...new Set([await fam('.letter__text [data-lang="ur"]'), await fam('.hero__label [data-lang="ur"]'), await fam('.hero__name')])];
    // polled: WebKit resolves fonts.ready before the large Nastaliq file has arrived
    await expect.poll(() => page.evaluate((fs) => fs.filter((f) => ![...document.fonts].some((ff) => ff.family.replace(/["']/g, '') === f && ff.status === 'loaded')), used),
      { message: 'families in use but not loaded', timeout: 20000 }).toEqual([]);
  });

  test('I18-05 mixed direction: names and phone numbers are isolated', async ({ page }) => {
    await patchEventData(page, CONTACT);
    await openPage(page, 'to=' + encodeURIComponent('Mr Khalid Ahmed'));
    await expect(page.locator('.hero__greeting .js-guest-name').first()).toHaveAttribute('dir', 'auto');
    const phone = page.locator('.js-contact-phone');
    await expect(phone).toHaveText('+92 300 1234567');
    expect(await phone.evaluate((el) => [el.tagName, el.getAttribute('dir'), getComputedStyle(el).unicodeBidi])).toEqual(['BDI', 'ltr', 'isolate']);
  });

  test('I18-06 the Urdu and English dictionaries have the same keys', async ({ page }) => {
    await openPage(page);
    const diff = await page.evaluate(() => {
      const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
      const ur = new Set(keys(window.Walima.dict.ur)), en = new Set(keys(window.Walima.dict.en));
      return { onlyUr: [...ur].filter((k) => !en.has(k)), onlyEn: [...en].filter((k) => !ur.has(k)) };
    });
    expect(diff).toEqual({ onlyUr: [], onlyEn: [] });
  });
});

/* ================================================================ personalisation */
test.describe('personalisation', () => {
  test('PS-01 ?to= addresses the envelope, hero, letter and card link, but never the share link, OG or calendar', async ({ page }) => {
    await page.addInitScript(() => { navigator.share = (d) => { window.__shared = d; return Promise.resolve(); }; });
    await page.goto('/?to=' + encodeURIComponent('خالد صاحب') + '&s=m');
    await expect(page.locator('#env-address')).toContainText('خالد صاحب');
    await page.locator('.js-skip').click();
    await expect(page.locator('.hero__greeting')).toContainText('خالد صاحب');
    await expect(page.locator('.salutation')).toContainText('خالد صاحب');
    expect(await page.locator('.card-promo__actions .js-card-link').getAttribute('href')).toContain('to=');
    await page.locator('.topbar .js-share').click();
    const shared = await page.evaluate(() => window.__shared);
    expect(shared.url).not.toContain('to=');
    expect(JSON.stringify(shared)).not.toContain('خالد');
    const head = await page.evaluate(() => document.head.innerHTML);
    expect(head).not.toContain('خالد');
    for (const a of await page.locator('.js-cal, .js-ics').all()) expect(await a.getAttribute('href')).toBe('walima-huzaifa-anabia.ics');
  });

  test('PS-02 salutation codes map to fixed words; unknown codes fall back', async ({ page }) => {
    const want = { m: 'محترم', f: 'محترمہ', mm: 'محترم و محترمہ', x: 'محترم / محترمہ', zz: 'محترم / محترمہ', '<b>': 'محترم / محترمہ' };
    for (const [s, word] of Object.entries(want)) {
      await openPage(page, `to=${encodeURIComponent('نام')}&s=${encodeURIComponent(s)}`);
      await expect(page.locator('.salutation .js-salute-ur')).toHaveText(word);
    }
  });

  test('PS-03 hostile names are plain text: no dialogs, no injected elements', async ({ page }) => {
    const dialogs = [];
    page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });
    for (const evil of ['<script>alert(1)</script>', '"><img src=x onerror=alert(2)>', '<svg onload=alert(3)>', 'javascript:alert(4)']) {
      await openPage(page, 'to=' + encodeURIComponent(evil));
      await expect(page.locator('.hero__greeting .js-guest-name').first()).toHaveText(evil);
      expect(await page.locator('.hero__greeting img, .hero__greeting svg, .hero__greeting script, #env-address img').count()).toBe(0);
    }
    await page.waitForTimeout(300);
    expect(dialogs).toEqual([]);
  });

  test('PS-04 bidi controls are removed, ZWNJ is kept, long names stop at 60 characters', async ({ page }) => {
    const clean = (raw) => page.evaluate((r) => window.Walima.cleanName(r), raw);
    await openPage(page);
    expect(await clean('‮abc⁦def⁩‏')).toBe('abcdef');
    expect(await clean('می‌خواهم')).toBe('می‌خواهم');
    const emoji = await clean('😀'.repeat(70));
    expect([...emoji].length).toBe(60);
    expect(emoji).toBe('😀'.repeat(60)); // cut between characters, never inside one
    expect(await clean('  a \n\t b  ')).toBe('a b');
  });

  test('PS-05 outbound links never carry the guest; the referrer is trimmed to the origin', async ({ page }) => {
    await openPage(page, 'to=' + encodeURIComponent('Khalid') + '&s=m');
    const hrefs = await page.locator('a[href^="http"]').evaluateAll((as) => as.map((a) => a.href));
    expect(hrefs.length).toBeGreaterThan(5);
    for (const h of hrefs) {
      expect(h).not.toMatch(/[?&]to=/);
      expect(h).not.toContain('Khalid');
    }
    await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'strict-origin-when-cross-origin');
  });
});

/* ================================================================ countdown & states */
test.describe('countdown', () => {
  const cases = [
    ['01', 'upcoming', '2026-12-20T12:00:00+05:00', 'تقریب میں باقی وقت'],
    ['02', 'tomorrow', '2027-01-16T20:00:00+05:00', 'کل رات'],
    ['03', 'today', '2027-01-17T19:00:00+05:00', 'آج رات'],
    ['04', 'live', '2027-01-17T22:30:00+05:00', 'تقریب جاری ہے'],
    ['05', 'past', '2027-01-18T09:00:00+05:00', 'اختتام پذیر'],
  ];
  for (const [id, state, when, text] of cases) {
    test(`CT-${id} ${state}: right text and actions`, async ({ page }) => {
      await page.clock.install({ time: new Date(when) });
      await openPage(page);
      await expect(page.locator('#countdown')).toHaveAttribute('data-state', state);
      await expect(page.locator('#countdown')).toContainText(text);
      const heroDir = page.locator('.hero__cta .js-dir');
      const heroCal = page.locator('.hero__cta .js-cal');
      if (state === 'upcoming' || state === 'tomorrow') {
        await expect(heroCal).toBeVisible();
        await expect(heroCal).toHaveClass(/btn--gold/);
        await expect(heroDir).toBeHidden();
      }
      if (state === 'today') { // directions lead; the calendar steps back
        await expect(heroDir).toBeVisible();
        await expect(heroCal).toBeVisible();
        await expect(heroCal).not.toHaveClass(/btn--gold/);
      }
      if (state === 'live' || state === 'past') { // CA-16: calendar actions are gone
        await expect(page.locator('#tile-cal')).toBeHidden();
        for (const a of await page.locator('.js-cal').all()) await expect(a).toBeHidden();
        await expect(page.locator('.card-promo__actions .js-card-link')).toBeVisible();
        await expect(page.locator('.topbar .js-share')).toBeVisible();
      }
      if (state === 'live') await expect(heroDir).toBeVisible();
    });
  }

  test('CT-06 the minutes update on the minute', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-01-15T21:00:30+05:00') });
    await openPage(page);
    await expect(page.locator('#cd-h')).toHaveText('۱');
    await expect(page.locator('#cd-m')).toHaveText('۰');
    await page.clock.runFor(31_000);
    await expect(page.locator('#cd-h')).toHaveText('۰');
    await expect(page.locator('#cd-m')).toHaveText('۵۹');
  });

  test('CT-07 overseas visitors see their own time; visitors in Pakistan do not', async ({ browser, page }) => {
    for (const [tz, time] of [['America/New_York', '12:00'], ['Europe/London', '17:00']]) {
      const ctx = await browser.newContext({ timezoneId: tz, locale: 'en-GB' });
      const p = await ctx.newPage();
      await p.goto('/?intro=0&lang=en');
      await expect(p.locator('#localtime')).toBeVisible();
      await expect(p.locator('#localtime')).toContainText(time);
      await ctx.close();
    }
    await openPage(page);
    await expect(page.locator('#localtime')).toBeHidden();
  });
});

/* ================================================================ calendar */
test.describe('calendar', () => {
  test('CA-10 iPhone Safari: the main button opens the .ics in place, with the “Add All” hint', async ({ page }) => {
    test.skip(!['iphone', 'iphone-se', 'ipad'].includes(project()), 'iOS Safari');
    await openPage(page);
    expect(await page.evaluate(() => window.Walima.calMode)).toBe('ios-safari');
    const btn = page.locator('#tile-cal .js-cal');
    await expect(btn).toHaveAttribute('href', 'walima-huzaifa-anabia.ics');
    expect(await btn.getAttribute('download')).toBeNull();
    expect(await btn.getAttribute('target')).toBeNull();
    await expect(page.locator('#tile-cal .js-ios-hint')).toBeVisible();
  });

  test('CA-11 Android: phone calendar downloads the right file, with the Android help', async ({ page }) => {
    test.skip(!project().startsWith('android'), 'Android');
    await openPage(page);
    expect(await page.evaluate(() => window.Walima.calMode)).toBe('android');
    await page.locator('#tile-cal .js-cal').click();
    await expect(page.locator('#cal-sheet')).toBeVisible();
    await expect(page.locator('#cal-help')).toContainText('فون کا کیلنڈر');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#cal-sheet .js-ics').click()]);
    expect(dl.suggestedFilename()).toBe('walima-huzaifa-anabia.ics');
    const chunks = [];
    for await (const c of await dl.createReadStream()) chunks.push(c);
    const body = Buffer.concat(chunks).toString('utf8');
    expect(body).toContain('BEGIN:VEVENT');
    expect(body.match(/BEGIN:VALARM/g)).toHaveLength(3);
  });

  test('CA-12 iPhone Chrome: guidance with copy link and Google; no .ics hand-off', async ({ browser }) => {
    const ctx = await browser.newContext({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/138.0.7204.119 Mobile/15E148 Safari/604.1',
      viewport: { width: 393, height: 852 }, hasTouch: true,
    });
    const p = await ctx.newPage();
    const ics = [];
    p.on('request', (r) => { if (r.url().endsWith('.ics')) ics.push(r.url()); });
    await p.goto('/?intro=0');
    await p.locator('#tile-cal .js-cal').click();
    await expect(p.locator('#cal-sheet')).toBeVisible();
    await expect(p.locator('#cal-help')).toContainText('سفاری');
    await expect(p.locator('#cal-copy')).toBeVisible();
    await expect(p.locator('#cal-sheet a[href*="calendar.google.com"]')).toBeVisible();
    expect(ics).toEqual([]);
    await ctx.close();
  });

  test('CA-13 in-app browsers: banner (dismissable) and copy-link guidance', async ({ browser }) => {
    const ctx = await browser.newContext({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/450.0.0.0;]', viewport: { width: 412, height: 900 }, hasTouch: true });
    const p = await ctx.newPage();
    await p.goto('/?intro=0');
    await expect(p.locator('#inapp-banner')).toBeVisible();
    await p.locator('#tile-cal .js-cal').click();
    await expect(p.locator('#cal-help')).toContainText('یہ ایپ');
    await expect(p.locator('#cal-copy')).toBeVisible();
    await p.locator('#cal-sheet .js-close').click();
    await p.locator('.js-banner-close').click();
    await expect(p.locator('#inapp-banner')).toBeHidden();
    await ctx.close();
  });

  test('CA-14 desktop: Google → Outlook.com → Microsoft 365 → .ics; Esc closes; focus returns', async ({ page, browserName }) => {
    test.skip(isMobile(test.info()) || project() === 'desktop-safari', 'Windows/Linux desktop browsers');
    await openPage(page);
    const btn = page.locator('#tile-cal .js-cal');
    await btn.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#cal-sheet')).toBeVisible();
    const order = await page.locator('#cal-sheet .option').evaluateAll((os) => os.map((o) => (o.href.includes('google') ? 'google' : o.href.includes('outlook.live') ? 'outlook' : o.href.includes('office') ? 'office' : o.href.endsWith('.ics') ? 'ics' : '?')));
    expect(order).toEqual(['google', 'outlook', 'office', 'ics']);
    await expect(page.locator('#cal-sheet .js-ics')).toContainText('ics');
    await page.keyboard.press('Escape');
    await expect(page.locator('#cal-sheet')).toBeHidden();
    await expect(btn).toBeFocused();
    const [dl] = await Promise.all([page.waitForEvent('download'), (async () => { await btn.click(); await page.locator('#cal-sheet .js-ics').click(); })()]);
    expect(dl.suggestedFilename()).toBe('walima-huzaifa-anabia.ics');
    expect(browserName).toBeTruthy();
  });

  test('CA-15 ?cal: intro skipped, address cleaned, the platform action runs within 1 s, no repeat on reload', async ({ page }) => {
    const mode = await (async () => { await openPage(page); return page.evaluate(() => window.Walima.calMode); })();
    await page.evaluate(() => localStorage.clear());
    const icsRequests = [];
    await page.route(/\.ics$/, (route) => { icsRequests.push(Date.now()); return mode === 'ios-safari' ? route.abort() : route.continue(); });
    const downloads = [];
    page.on('download', (d) => downloads.push(d.suggestedFilename()));
    const t0 = Date.now();
    await page.goto('/?cal');
    await expect(page.locator('#intro')).toBeHidden();
    await expect.poll(() => new URL(page.url()).search).toBe('');
    if (mode === 'ios-safari') {
      await expect.poll(() => icsRequests.length, { timeout: 1500 }).toBeGreaterThan(0);
      expect(icsRequests[0] - t0).toBeLessThan(1000 + 1500); // page load + 400 ms
    } else {
      await expect(page.locator('#cal-sheet')).toBeVisible({ timeout: 1500 });
      if (mode === 'android') await expect.poll(() => downloads.length, { timeout: 1500 }).toBe(1);
    }
    // a refresh does not repeat it
    const before = icsRequests.length + downloads.length;
    await page.reload().catch(() => {});
    await page.waitForTimeout(1200);
    if (mode !== 'ios-safari') await expect(page.locator('#cal-sheet')).toBeHidden();
    expect(icsRequests.length + downloads.length).toBe(before);
  });

  test('CA-16 live and past: no calendar action, even from the calendar QR', async ({ page }) => {
    for (const when of ['2027-01-17T22:30:00+05:00', '2027-01-18T09:00:00+05:00']) {
      await page.clock.install({ time: new Date(when) });
      await page.goto('/?cal');
      await page.clock.runFor(1500);
      await expect(page.locator('#cal-sheet')).toBeHidden();
      await expect(page.locator('#tile-cal')).toBeHidden();
      await expect(page.locator('#tile-map')).toBeVisible();
    }
  });

  test('CA-17 calendar sheet: labelled, keeps focus, closes with Esc, backdrop and ✕, returns focus', async ({ page, browserName }) => {
    await openPage(page);
    test.skip(await page.evaluate(() => window.Walima.calMode === 'ios-safari'), 'iOS Safari goes straight to Calendar');
    const btn = page.locator('#tile-cal .js-cal');
    const sheet = page.locator('#cal-sheet');
    await btn.click();
    await expect(sheet).toBeVisible();
    expect(await sheet.evaluate((d) => document.getElementById(d.getAttribute('aria-labelledby'))?.textContent.trim())).toBeTruthy();
    const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press(tab);
      expect(await sheet.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await btn.click();
    const box = await page.locator('#cal-sheet .sheet__inner').boundingBox();
    await page.mouse.click(5, Math.max(5, box.y - 20)); // the backdrop, above the sheet
    await expect(sheet).toBeHidden();
    await btn.click();
    await page.locator('#cal-sheet .js-close').click();
    await expect(sheet).toBeHidden();
    if (!isMobile(test.info())) await expect(btn).toBeFocused();
  });
});

/* ================================================================ maps */
test.describe('maps', () => {
  test('MP-01 directions go to Google with the venue coordinates; the map link is the venue link', async ({ page }) => {
    await openPage(page);
    const data = await eventData(page);
    expect(data.links.directions).toBe('https://www.google.com/maps/dir/?api=1&destination=24.8621536%2C67.0676295');
    for (const a of await page.locator('.js-dir').all()) expect(await a.getAttribute('href')).toBe(data.links.directions);
    expect(await page.locator('#tile-map .js-map').getAttribute('href')).toBe(data.links.map);
  });

  test('MP-02 / MP-04 phones open maps in the same tab; desktops in a new tab without a referrer', async ({ page }) => {
    await openPage(page);
    for (const a of await page.locator('.js-map, .js-dir, .js-apple').all()) {
      if (isMobile(test.info())) expect(await a.getAttribute('target')).toBeNull();
      else {
        expect(await a.getAttribute('target')).toBe('_blank');
        expect(await a.getAttribute('rel')).toBe('noopener noreferrer');
      }
    }
  });

  test('MP-03 Apple Maps only on Apple devices', async ({ page }) => {
    await openPage(page);
    const apple = page.locator('#tile-map .js-apple');
    const appleDevice = ['iphone', 'iphone-se', 'ipad', 'desktop-safari'].includes(project());
    if (appleDevice) {
      await expect(apple).toBeVisible();
      expect(await apple.getAttribute('href')).toBe((await eventData(page)).links.apple);
    } else {
      await expect(apple).toBeHidden();
    }
  });

  test('MP-05 ?map: phones go straight to Google Maps; desktops show the map tile', async ({ page }) => {
    await page.route(/^https:\/\/www\.google\.com\/maps\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>maps</title>' }));
    await page.goto('/?map');
    if (isMobile(test.info())) {
      await page.waitForURL(/google\.com\/maps\/dir\//, { timeout: 4000 });
      expect(page.url()).toContain('destination=24.8621536');
    } else {
      await expect(page.locator('#intro')).toBeHidden();
      await expect.poll(() => new URL(page.url()).search).toBe('');
      await expect(page.locator('#tile-map')).toBeInViewport();
    }
  });
});

/* ================================================================ QR on the page */
test.describe('QR', () => {
  test('QR-01 QR codes are visible on desktops and behind a toggle on phones', async ({ page }) => {
    await openPage(page);
    const qr = page.locator('#tile-cal .qr svg');
    if (isPhone(page)) {
      await expect(qr).toBeHidden();
      await page.locator('#qr-toggle').click();
      await expect(qr).toBeVisible();
      await expect(page.locator('#qr-toggle')).toHaveAttribute('aria-expanded', 'true');
    } else {
      await expect(qr).toBeVisible();
    }
  });
});

/* ================================================================ share & contact */
test.describe('share & contact', () => {
  test('SH-01 the share button shares the plain invitation link with a short message', async ({ page, baseURL }) => {
    await page.addInitScript(() => { navigator.share = (d) => { window.__shared = d; return Promise.resolve(); }; });
    await openPage(page, 'to=Ali&s=m&lang=en');
    await page.locator('.topbar .js-share').click();
    const d = await page.evaluate(() => window.__shared);
    expect(d.url).toBe(new URL('/', baseURL).href);
    expect(d.title).toContain('Huzaifa & Anabia');
    expect(d.text).toContain('Sunday, 17 January 2027');
    expect(d.text).toContain('Grand Palace');
  });

  test('SH-02 without native sharing the link is copied, with a “Link copied” toast', async ({ page, baseURL }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t) => { window.__copied = t; return Promise.resolve(); } }, configurable: true });
    });
    await openPage(page, 'to=Ali');
    await page.locator('.footer .js-share').click();
    await expect(page.locator('#toast')).toHaveText('لنک کاپی ہو گیا');
    expect(await page.evaluate(() => window.__copied)).toBe(new URL('/', baseURL).href);
  });

  test('CO-01 / CO-02 a configured contact: WhatsApp, a call button on phones, RSVP with name and date', async ({ page }) => {
    await patchEventData(page, CONTACT);
    await openPage(page, 'to=' + encodeURIComponent('خالد صاحب'));
    await expect(page.locator('#contact')).toBeVisible();
    await expect(page.locator('.js-contact-name')).toHaveText('فرخ صاحب');
    await expect(page.locator('.js-contact-wa')).toHaveAttribute('href', 'https://wa.me/923001234567');
    const rsvp = new URL(await page.locator('.js-rsvp').getAttribute('href'));
    expect(rsvp.origin + rsvp.pathname).toBe('https://wa.me/923001234567');
    expect(rsvp.searchParams.get('text')).toContain('خالد صاحب');
    expect(rsvp.searchParams.get('text')).toContain('۱۷ جنوری ۲۰۲۷ء');
    const call = page.locator('.js-contact-call');
    if (isMobile(test.info())) await expect(call).toHaveAttribute('href', 'tel:+923001234567');
    else await expect(call).toBeHidden();
  });

  test('CO-03 no contact configured: the section is not shown at all', async ({ page }) => {
    await openPage(page);
    await expect(page.locator('#contact')).toBeHidden();
    expect((await eventData(page)).contact).toBeNull();
  });
});

/* ================================================================ layout */
test.describe('layout', () => {
  test('LY-03 every control is at least 44 × 44 px on touch screens', async ({ page }) => {
    test.skip(!isMobile(test.info()), 'touch devices');
    await patchEventData(page, CONTACT);
    await openPage(page);
    await revealAll(page);
    await page.locator('#qr-toggle').click().catch(() => {});
    const small = await page.evaluate(() => [...document.querySelectorAll('#page a, #page button, #page select, #dock a')]
      .filter((el) => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[aria-hidden="true"]'))
      .map((el) => { const r = el.getBoundingClientRect(); return { el: el.className || el.tagName, w: Math.round(r.width), h: Math.round(r.height) }; })
      .filter((r) => r.w < 44 || r.h < 44));
    expect(small).toEqual([]);
  });

  test('LY-04 no clipped text, in both languages @layout', async ({ page }) => {
    await openPage(page);
    await fontsReady(page);
    await revealAll(page);
    for (const lang of ['ur', 'en']) {
      await page.evaluate((l) => window.Walima.setLang(l), lang);
      // elements that hold text themselves (sections clip their decorative vines on purpose)
      const clipped = await page.evaluate(() => [...document.querySelectorAll('#page *')].filter((el) => {
        if (!el.getClientRects().length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false;
        const cs = getComputedStyle(el);
        const clips = cs.overflowX !== 'visible' || cs.overflowY !== 'visible' || cs.textOverflow === 'ellipsis';
        return clips && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) && !el.matches('.sr-only, .sr-only *');
      }).map((el) => `${el.tagName}.${el.className}`));
      expect(clipped, lang).toEqual([]);
    }
  });

  test('LY-05 the dock: hidden at the top, shown in the letter, hidden over the actions and the footer', async ({ page }) => {
    test.skip(!isPhone(page), 'phones only');
    await openPage(page);
    const dock = page.locator('#dock');
    await expect(dock).not.toHaveClass(/is-on/);
    await page.locator('.letter__title').scrollIntoViewIfNeeded();
    await page.evaluate(() => document.querySelector('.letter__text').scrollIntoView({ block: 'center' }));
    await expect(dock).toHaveClass(/is-on/);
    await page.evaluate(() => document.getElementById('actions').scrollIntoView({ block: 'center' }));
    await expect(dock).not.toHaveClass(/is-on/);
    await page.evaluate(() => document.querySelector('.etiquette').scrollIntoView({ block: 'end' }));
    await page.evaluate(() => window.scrollBy(0, 300));
    await page.evaluate(() => document.querySelector('.footer').scrollIntoView({ block: 'end' }));
    await expect(dock).not.toHaveClass(/is-on/);
  });

  test('LY-06 landscape phone: the envelope fits and the page is usable', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: browser.browserType().name() === 'chromium',
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36' });
    const p = await ctx.newPage();
    await p.goto('/');
    const env = await p.locator('#envelope').boundingBox();
    expect(env.y).toBeGreaterThanOrEqual(0);
    expect(env.y + env.height).toBeLessThanOrEqual(390);
    await expect(p.locator('#seal')).toBeInViewport();
    await p.locator('#seal').click();
    await expect(p.locator('#intro')).toBeHidden({ timeout: 6000 });
    expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await expect(p.locator('#hero-names')).toBeVisible();
    await ctx.close();
  });

  test('LY-07 layout shift ≤ 0.02, including the font swap', async ({ page, browserName }) => {
    chromiumOnly(browserName, 'Layout Instability API is Chromium-only');
    await page.addInitScript(() => {
      window.__cls = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto('/?intro=0');
    await fontsReady(page);
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.__cls)).toBeLessThanOrEqual(0.02);
  });
});

/* ================================================================ design */
test.describe('design', () => {
  test('DS-01 text contrast is at least 4.5:1 (3:1 for large text), measured against what is behind it', async ({ page }) => {
    test.skip(!['desktop-chrome', 'android-chrome'].includes(project()), 'pixel sampling on Chromium');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openPage(page);
    await fontsReady(page);
    await revealAll(page);
    const sels = ['.hero__label', '.hero__date', '.hero__venue', '.hero__bismi', '.countdown__label', '.letter__lead', '.letter__text', '.person__lineage', '.with',
      '.hosts__title', '.hosts li', '.details__audience', '.details__date', '.timeline__time', '.pk-note', '.details__venue-addr', '.tile__note', '.qr-caption',
      '.note', '.card-promo__text p', '.footer__date', '.footer__names', '.hero__cta .btn--gold', '.topbar .pill', '#tile-cal .btn'];
    const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    const failures = [];
    for (const lang of ['ur', 'en']) {
      await page.evaluate((l) => window.Walima.setLang(l), lang);
      for (const sel of sels) {
        const el = page.locator(sel).filter({ visible: true }).first();
        if (!(await el.count())) continue;
        await el.scrollIntoViewIfNeeded();
        const info = await el.evaluate((e) => {
          const cs = getComputedStyle(e);
          const m = cs.color.match(/\d+(\.\d+)?/g).map(Number);
          return { color: m.slice(0, 3), size: parseFloat(cs.fontSize), weight: Number(cs.fontWeight) };
        });
        // hide the text for a moment and sample what is behind it
        await el.evaluate((e) => { e.dataset.prevColor = e.style.color; e.style.setProperty('color', 'transparent', 'important'); e.querySelectorAll('*').forEach((c) => c.style.setProperty('color', 'transparent', 'important')); });
        const shot = await el.screenshot({ animations: 'disabled' });
        await el.evaluate((e) => { e.style.color = e.dataset.prevColor; e.querySelectorAll('*').forEach((c) => c.style.removeProperty('color')); });
        const { data, info: im } = await sharp(shot).removeAlpha().raw().toBuffer({ resolveWithObject: true });
        // the typical background (median), so thin decorative lines and rounded corners do not count
        const ratios = [];
        for (let i = 0; i < data.length; i += 3 * 5) ratios.push(ratio(info.color, [data[i], data[i + 1], data[i + 2]]));
        ratios.sort((a, b) => a - b);
        const typical = ratios[Math.floor(ratios.length / 2)];
        const large = info.size >= 24 || (info.size >= 18.66 && info.weight >= 700);
        const need = large ? 3 : 4.5;
        if (typical < need) failures.push(`${lang} ${sel}: ${typical.toFixed(2)} < ${need} (${im.width}×${im.height})`);
      }
    }
    expect(failures).toEqual([]);
  });
});

/* ================================================================ accessibility */
test.describe('accessibility', () => {
  test('A11Y-01 axe: no serious or critical issues (envelope; open page in Urdu and English)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?intro=1');
    const intro = await new AxeBuilder({ page }).include('#intro').analyze();
    expect(intro.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id)).toEqual([]);
    await openPage(page);
    await revealAll(page);
    for (const lang of ['ur', 'en']) {
      await page.evaluate((l) => window.Walima.setLang(l), lang);
      const r = await new AxeBuilder({ page }).exclude('#intro').analyze();
      const bad = r.violations.filter((v) => ['serious', 'critical'].includes(v.impact));
      expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`), lang).toEqual([]);
    }
  });

  test('A11Y-02 keyboard walk: logical order, every stop visibly focused', async ({ page, browserName }) => {
    test.skip(isMobile(test.info()), 'keyboard on desktop');
    await page.emulateMedia({ reducedMotion: 'reduce' }); // instant scrolling, so each stop can be checked at once
    await openPage(page);
    await revealAll(page);
    expect(await page.locator('[tabindex]:not([tabindex="-1"]):not([tabindex="0"])').count()).toBe(0);
    const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
    const stops = [];
    mkdirSync('artifacts/focus', { recursive: true });
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press(tab);
      const s = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return {
          name: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30),
          ring: (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none',
          inView: r.bottom > 0 && r.top < innerHeight && r.width > 0,
          y: r.top + scrollY,
        };
      });
      if (!s) break;
      stops.push(s);
      if (i < 6 && browserName === 'chromium') await page.screenshot({ path: `artifacts/focus/${project()}-${i}.png` });
    }
    // WebKit's Tab reaches buttons only (links need Safari's "Press Tab to highlight each item")
    expect(stops.length).toBeGreaterThan(browserName === 'webkit' ? 4 : 10);
    expect(stops.filter((s) => !s.ring).map((s) => s.name), 'no focus ring').toEqual([]);
    expect(stops.filter((s) => !s.inView).map((s) => s.name), 'focused but off screen').toEqual([]);
  });

  test('A11Y-03 structure: landmarks and the heading outline', async ({ page }) => {
    await openPage(page);
    const outline = await page.evaluate(() => ({
      landmarks: ['header', 'main', 'footer', 'nav'].map((t) => document.querySelectorAll(`body ${t}`).length),
      headings: [...document.querySelectorAll('#page h1, #page h2, #page h3')].filter((h) => h.getClientRects().length)
        .map((h) => `${h.tagName}:${h.innerText.trim()}`),
    }));
    expect(outline.landmarks).toEqual([1, 1, 1, 1]);
    expect(outline.headings[0]).toMatch(/^H1:[\s\S]*حذیفہ فرخ[\s\S]*انابیہ سلمان/);
    expect(outline.headings.slice(1)).toEqual([
      'H2:تقریبِ ولیمہ مسنونہ', 'H3:چشم براہ', 'H3:متمنی شرکت', 'H2:پروگرام ان شاء اللہ تعالیٰ',
      'H3:یاد دہانی', 'H3:مقام', 'H2:دعوت نامہ پرنٹ کریں',
    ]);
  });

  test('A11Y-04 forced colours: the names and the focus ring stay visible', async ({ page, browserName }) => {
    chromiumOnly(browserName, 'forced-colors emulation');
    await page.emulateMedia({ forcedColors: 'active' });
    await openPage(page);
    await fontsReady(page);
    const fill = await page.locator('.hero__name').first().evaluate((e) => getComputedStyle(e).webkitTextFillColor);
    expect(fill).not.toBe('rgba(0, 0, 0, 0)');
    const shot = await page.locator('#hero-names').screenshot();
    const { channels } = await sharp(shot).stats();
    expect(channels[0].stdev).toBeGreaterThan(10); // there is visible ink, not a blank box
    await page.locator('.topbar .js-lang').focus();
    expect(await page.locator('.topbar .js-lang').evaluate((e) => getComputedStyle(e).outlineStyle)).not.toBe('none');
  });

  test('A11Y-05 every control has a name (reading-order review copy saved)', async ({ page }) => {
    await openPage(page);
    await revealAll(page);
    const unnamed = await page.evaluate(() => [...document.querySelectorAll('#page a, #page button, #dock a, dialog button, dialog a')]
      .filter((el) => el.getClientRects().length && !el.closest('[aria-hidden="true"]'))
      .filter((el) => !(el.getAttribute('aria-label') || el.innerText || el.textContent).trim())
      .map((el) => el.outerHTML.slice(0, 80)));
    expect(unnamed).toEqual([]);
    if (project() === 'desktop-chrome') {
      mkdirSync('artifacts/a11y', { recursive: true });
      writeFileSync('artifacts/a11y/index-tree.yml', await page.locator('body').ariaSnapshot());
    }
  });
});

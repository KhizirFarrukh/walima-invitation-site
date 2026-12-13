// Invitation page behaviour across the device matrix. Test IDs follow plans/08-testing-strategy.md.
import { mkdirSync, writeFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import sharp from 'sharp';
import { test, expect, openPage, fontsReady, patchConfig, derived, isMobile, revealAll, foilShortfall } from './helpers.mjs';
import { archInk } from '../lib/arch-ink.mjs';

const isPhone = (page) => page.viewportSize().width < 768;
const project = () => test.info().project.name;
const chromiumOnly = (browserName, why) => test.skip(browserName !== 'chromium', why);

// a contact and the RSVP button, as the owner would set them in the two config files
const CONTACT = {
  content(c) { c.contacts = [{ name: { ur: 'فرخ صاحب', en: 'Mr Farrukh' }, phone: '+92 300 1234567', whatsapp: '+92 300 1234567' }]; },
  theme(t) { t.features.contact.enabled = true; t.features.rsvp.enabled = true; },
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
  test('ST-05 the Urdu page loads (RTL), no console errors or warnings @layout', async ({ page }) => {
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

  test('ST-04 nothing is fetched from outside the site (fonts are self-hosted)', async ({ page, baseURL }) => {
    const hosts = new Set();
    page.on('request', (r) => hosts.add(new URL(r.url()).host));
    for (const path of ['/?intro=0', '/card.html', '/host.html']) {
      await page.goto(path);
      await page.waitForLoadState('load');
    }
    const outside = [...hosts].filter((h) => h !== new URL(baseURL).host);
    expect(outside).toEqual([]);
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
    // the address is in the page's language (English by default)
    await page.goto('/');
    await expect(page.locator('#env-address')).toContainText('Valima Invitation');
    await expect(page.locator('#env-address')).toContainText('Huzaifa & Anabia');
    await page.goto('/?lang=ur');
    await expect(page.locator('#env-address')).toContainText('دعوتِ ولیمہ');
    await expect(page.locator('#env-address')).toContainText('حذیفہ و انابیہ');

    await page.goto('/?intro=1&lang=ur&s=f&to=' + encodeURIComponent('صائمہ باجی'));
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
        // the language and theme switches fade their label colour on a 0.2 s state change: a control's feedback,
        // not page motion
        if (a.effect?.target?.closest?.('.switch')) return;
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
    const allowed = new Set(['transform', 'translate', 'opacity', 'strokeDashoffset', 'stroke-dashoffset', 'backgroundPosition', 'background-position',
      'zIndex', 'offset', 'easing', 'composite', 'computedOffset']);
    expect(props.filter((p) => !allowed.has(p))).toEqual([]);
  });

  test('MO-02 nothing loops once the invitation is open: the scroll cue runs a few times, then rests', async ({ page }) => {
    await openPage(page);
    await expect(page.locator('#scroll-cue')).toHaveClass(/is-on/, { timeout: 4000 });
    const r = await page.evaluate(() => {
      const all = document.getAnimations().filter((a) => a.playState === 'running');
      return {
        loops: all.filter((a) => a.effect.getComputedTiming().iterations === Infinity).map((a) => a.animationName || String(a.effect.target?.className?.baseVal ?? a.effect.target?.className)),
        cueEnd: Math.max(0, ...all.filter((a) => a.effect.target?.closest?.('#scroll-cue')).map((a) => a.effect.getComputedTiming().endTime)),
      };
    });
    expect(r.loops).toEqual([]);
    expect(r.cueEnd).toBeGreaterThan(5000);
    expect(r.cueEnd).toBeLessThan(12000);
  });

  test('MO-03 under 4× CPU throttling: no task over 100 ms during the opening; done within 2.5 s', async ({ page, browserName }) => {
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
    // 100 ms here is about 25 ms of real work: no visible hitch. (The browser's own "long task" line, 50 ms,
    // is about 13 ms of real work at 4×, which this machine's load alone can cross.)
    const during = t.long.filter((l) => l.start >= t.clicks[0] && l.start <= t.closed && l.ms > 100);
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
  test('I18-01 English by default; ?lang=ur opens in Urdu; the title follows', async ({ page }) => {
    await openPage(page, '', { lang: null });
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle(/Valima Invitation/);
    await openPage(page, 'lang=ur', { lang: null });
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page).toHaveTitle(/دعوتِ ولیمہ/);
    await expect(page.locator('.letter__lead [data-content]')).toBeVisible();
    await expect(page.locator('.letter__lead [data-content]')).toHaveText(/[\u0600-\u06FF]/);
  });

  test('I18-02 every text shows the chosen language (no text of the other language left behind)', async ({ page }) => {
    await openPage(page);
    await revealAll(page);
    for (const lang of ['ur', 'en', 'ur']) {
      await page.evaluate((l) => window.Walima.setLang(l), lang);
      const wrong = await page.evaluate((l) => [...document.querySelectorAll('[data-content]')]
        // the envelope letter is Urdu in both modes (data-content-lang); rich texts carry the guest's name
        .filter((el) => !el.closest('[data-content-lang], template') && !el.querySelector('template[data-slots]') && !el.hasAttribute('data-content-lines'))
        .map((el) => [el.dataset.content, el.textContent.trim(), window.Walima.textAt(el.dataset.content, l).trim()])
        .filter(([, shown, want]) => shown !== want), lang);
      expect(wrong, lang).toEqual([]);
      if (lang === 'en') {
        // nothing visible in Urdu script outside the Urdu-only places (the envelope letter, the language switch)
        const urdu = await page.evaluate(() => [...document.querySelectorAll('#page *')]
          .filter((el) => !el.children.length && el.getClientRects().length && /[\u0600-\u06FF]/.test(el.textContent)
            && !el.closest('[data-content-lang="ur"], .switch, [aria-hidden="true"], .sr-only'))
          .map((el) => el.outerHTML.slice(0, 80)));
        expect(urdu).toEqual([]);
      }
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
    await expect(page.locator('.hero__date [data-content]')).toHaveText('17 January, 2027 (Sunday)');
  });

  test('I18-04 fonts by language: Nastaliq, Gulzar and Amiri in Urdu; Cormorant in English', async ({ page }) => {
    await openPage(page);
    await fontsReady(page);
    const fam = (sel) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim());
    expect(await fam('.letter__text [data-content]')).toBe('Noto Nastaliq Urdu');
    expect(await fam('.hero__label [data-content]')).toMatch(/^(Gulzar|Noto Nastaliq Urdu)$/);
    expect(await fam('.hero__name')).toBe('Amiri');
    await page.evaluate(() => window.Walima.setLang('en'));
    expect(await fam('#hero-names .hero__name')).toBe('Cormorant Garamond');
    // a loaded face per family in use (WebKit's fonts.check() answers false for unicode-range subsets)
    await page.evaluate(() => window.Walima.setLang('ur'));
    const used = [...new Set([await fam('.letter__text [data-content]'), await fam('.hero__label [data-content]'), await fam('.hero__name')])];
    // polled: WebKit resolves fonts.ready before the large Nastaliq file has arrived
    await expect.poll(() => page.evaluate((fs) => fs.filter((f) => ![...document.fonts].some((ff) => ff.family.replace(/["']/g, '') === f && ff.status === 'loaded')), used),
      { message: 'families in use but not loaded', timeout: 20000 }).toEqual([]);
  });

  test('I18-05 mixed direction: names and phone numbers are isolated', async ({ page }) => {
    await patchConfig(page, CONTACT);
    await openPage(page, 'to=' + encodeURIComponent('Mr Khalid Ahmed'));
    await expect(page.locator('.hero__greeting .js-guest-name').first()).toHaveAttribute('dir', 'auto');
    const phone = page.locator('.js-contact-phone');
    await expect(phone).toHaveText('+92 300 1234567');
    expect(await phone.evaluate((el) => [el.tagName, el.getAttribute('dir'), getComputedStyle(el).unicodeBidi])).toEqual(['BDI', 'ltr', 'isolate']);
  });

  test('I18-06 every text the page holds has both languages', async ({ page }) => {
    await openPage(page);
    const missing = await page.evaluate(() => {
      const out = [];
      const walk = (v, p) => {
        if (v && typeof v === 'object' && !Array.isArray(v) && ('en' in v || 'ur' in v)) {
          for (const l of ['en', 'ur']) if (typeof v[l] !== 'string' || (!v[l].trim() && !v.optional)) out.push(`${p}.${l}`);
          return;
        }
        if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, p ? `${p}.${k}` : k);
      };
      walk(window.Walima.content, '');
      return out;
    });
    expect(missing).toEqual([]);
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
      await expect(page.locator('.salutation .js-salute')).toHaveText(word);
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

  test('CT-07 every visitor sees the one date, 17 January, 2027 (Sunday), whatever their time zone', async ({ browser }) => {
    // a local event: no converted times (Sydney would have shown Monday 18 January)
    for (const tz of ['Australia/Sydney', 'America/New_York', 'Asia/Karachi']) {
      const ctx = await browser.newContext({ timezoneId: tz, locale: 'en-GB' });
      const p = await ctx.newPage();
      await p.goto('/?intro=0&lang=en');
      await p.waitForFunction(() => !!window.Walima);
      expect(await p.evaluate(() => window.Walima.textAt('event.date_line', 'en'))).toBe('17 January, 2027 (Sunday)');
      await expect(p.locator('.hero__date [data-content]')).toBeVisible();
      await expect(p.locator('.hero__date [data-content]')).toHaveText('17 January, 2027 (Sunday)');
      const text = await p.locator('body').innerText();
      expect(text, tz).not.toMatch(/\b(18|16) Jan|Mon(day)?\b|Sat(urday)?\b|local time/i);
      await ctx.close();
    }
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
    await p.goto('/?intro=0&lang=ur');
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
    await p.goto('/?intro=0&lang=ur');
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
    const links = await derived(page);
    expect(links.directions_url).toBe('https://www.google.com/maps/dir/?api=1&destination=24.8621536%2C67.0676295');
    for (const a of await page.locator('.js-dir').all()) expect(await a.getAttribute('href')).toBe(links.directions_url);
    expect(await page.locator('#tile-map .js-map').getAttribute('href')).toBe(links.map_url);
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
      expect(await apple.getAttribute('href')).toBe((await derived(page)).apple_maps_url);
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
  test('SH-01 the share button copies the plain invitation link and opens the share menu with a short message', async ({ page, baseURL }) => {
    await page.addInitScript(() => {
      navigator.share = (d) => { window.__shared = d; return Promise.resolve(); };
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t) => { window.__copied = t; return Promise.resolve(); } }, configurable: true });
    });
    await openPage(page, 'to=Ali&s=m&lang=en');
    await page.locator('.topbar .js-share').click();
    await page.waitForFunction(() => window.__shared && window.__copied);
    expect(await page.evaluate(() => window.__copied)).toBe(new URL('/', baseURL).href);
    await expect(page.locator('#toast')).toHaveText('Link copied');
    const d = await page.evaluate(() => window.__shared);
    expect(d.url).toBe(new URL('/', baseURL).href);
    expect(d.title).toContain('Huzaifa & Anabia');
    expect(d.text).toContain('17 January, 2027 (Sunday)');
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

  test('SH-04 the card Share button shares the card picture alone: one JPEG file, no link or text (plan 16)', async ({ page }) => {
    await page.addInitScript(() => {
      navigator.canShare = (d) => !!(d && d.files && d.files.length);
      navigator.share = (d) => { window.__shared = { keys: Object.keys(d), files: (d.files || []).map((f) => [f.name, f.type, f.size]) }; return Promise.resolve(); };
    });
    await openPage(page, '', { lang: 'en' });
    if (await page.locator('.js-share-card').isHidden()) test.skip(true, 'the card Share button is turned off for now');
    // the picture is fetched ahead of the tap, once the section is about a screen away
    const fetched = page.waitForResponse((r) => r.url().endsWith('/assets/walima-card.jpg'));
    await page.locator('#card').scrollIntoViewIfNeeded();
    await fetched;
    await page.locator('.js-share-card').click();
    await page.waitForFunction(() => window.__shared);
    const d = await page.evaluate(() => window.__shared);
    expect(d.keys).toEqual(['files']);
    expect(d.files).toHaveLength(1);
    expect(d.files[0].slice(0, 2)).toEqual(['walima-card-huzaifa-anabia.jpg', 'image/jpeg']);
    expect(d.files[0][2]).toBeGreaterThan(50_000);
  });

  test('SH-05 without file sharing the card picture is copied as PNG; with the clipboard refused too it downloads (plan 16)', async ({ page, browserName }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
      Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
      window.__refuse = false;
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
        writeText: () => Promise.resolve(),
        write: async (items) => {
          if (window.__refuse) throw new DOMException('no', 'NotAllowedError');
          const b = await items[0].getType('image/png');
          window.__copied = [items[0].types, b.type, b.size];
        },
      } });
    });
    await openPage(page, '', { lang: 'ur' });
    if (await page.locator('.js-share-card').isHidden()) test.skip(true, 'the card Share button is turned off for now');
    await page.locator('#card').scrollIntoViewIfNeeded();
    if (await page.evaluate(() => !window.ClipboardItem)) test.skip(true, `${browserName} has no ClipboardItem`);
    await page.locator('.js-share-card').click();
    await page.waitForFunction(() => window.__copied, null, { timeout: 15000 });
    const [types, type, size] = await page.evaluate(() => window.__copied);
    expect(types).toEqual(['image/png']);
    expect(type).toBe('image/png');
    expect(size).toBeGreaterThan(50_000);
    await expect(page.locator('#toast')).toHaveText('کارڈ کی تصویر کاپی ہو گئی، چیٹ میں پیسٹ کریں');
    await page.evaluate(() => { window.__refuse = true; });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.js-share-card').click()]);
    expect(dl.suggestedFilename()).toBe('walima-card-huzaifa-anabia.jpg');
    await expect(page.locator('#toast')).toHaveText('کارڈ کی تصویر محفوظ ہو گئی');
  });

  test('CO-01 / CO-02 a configured contact: WhatsApp, a call button on phones, RSVP with name and date', async ({ page }) => {
    await patchConfig(page, CONTACT);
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
    expect(await page.evaluate(() => window.Walima.content.contacts)).toEqual([]);
  });
});

/* ================================================================ layout */
test.describe('layout', () => {
  test('LY-03 every control is at least 44 × 44 px on touch screens', async ({ page }) => {
    test.skip(!isMobile(test.info()), 'touch devices');
    await patchConfig(page, CONTACT);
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
      '.hosts__title', '.hosts li', '.details__audience', '.details__date', '.timeline__time', '.details__venue-addr', '.tile__note', '.qr-caption',
      '.note', '.btn--save', '.footer__date', '.footer__names', '.hero__cta .btn--gold', '.topbar .pill', '#tile-cal .btn'];
    const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    const failures = [];
    for (const [lang, th] of [['ur', 'dark'], ['en', 'dark'], ['ur', 'light'], ['en', 'light']]) {
      await page.evaluate(([l, t]) => { window.Walima.setLang(l); window.Walima.setTheme(t, false); }, [lang, th]);
      await page.evaluate(() => window.scrollTo(0, 0));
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
        if (typical < need) failures.push(`${th} ${lang} ${sel}: ${typical.toFixed(2)} < ${need} (${im.width}×${im.height})`);
      }
    }
    expect(failures).toEqual([]);
  });

  test('DS-02 the gold names in the hero are painted whole: no letter is cut off at the edge of its box', async ({ page }) => {
    // gradient text is clipped to its box: «خ» in فرخ and «ن» in سلمان reach far below the line
    test.skip(!['desktop-chrome', 'android-chrome', 'desktop-safari'].includes(project()), 'pixel measurement, one engine per family');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const lang of ['ur', 'en']) {
      await openPage(page, '', { lang });
      await fontsReady(page);
      const r = await foilShortfall(page, '.hero__name');
      expect(r.length, lang).toBe(2);
      for (const g of r) for (const side of ['top', 'bottom', 'left', 'right']) expect(g[side], `${lang} name ${g.i + 1} ${side}`).toBeLessThan(1.5);
    }
  });
});

/* ================================================================ language switch (plan 11) */
const cookieOf = async (page, name) => (await page.context().cookies()).find((c) => c.name === name);
const navCount = (page) => page.evaluate(() => performance.getEntriesByType('navigation').length + (window.__navs || 0));

test.describe('language switch', () => {
  test('LG-01 first visit: English, LTR, the switch shows English', async ({ page }) => {
    await openPage(page, '', { lang: null });
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('#hero-names')).toContainText('Huzaifa Farrukh');
    await expect(page.locator('.topbar .js-lang-switch input[value="en"]')).toBeChecked();
    expect(await cookieOf(page, 'walima_lang')).toBeUndefined(); // nothing saved until the guest chooses
  });

  test('LG-02 tapping اردو switches the whole page in place: no reload, scroll kept', async ({ page }) => {
    await openPage(page, '', { lang: null });
    await page.evaluate(() => { window.__marker = 1; });
    // mid-page (the top bar is not sticky, so a reader here switches from the footer or after scrolling up;
    // the switch itself is what must keep the section in view)
    await page.locator('#programme').scrollIntoViewIfNeeded();
    const before = (await page.locator('#programme').boundingBox()).y;
    await page.evaluate(() => window.Walima.switchLang('ur'));
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.waitForFunction(() => !window.Walima.switching); // every block has followed
    expect(await page.evaluate(() => window.__marker)).toBe(1); // same document
    await expect(page).toHaveTitle(/دعوتِ ولیمہ/);
    // the section being read stayed where it was
    expect(Math.abs((await page.locator('#programme').boundingBox()).y - before)).toBeLessThan(4);
    // tapping the switch in the top bar works too (from the top of the page)
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator('.topbar .js-lang-switch label[lang="en"]').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await page.locator('.topbar .js-lang-switch label[lang="ur"]').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.waitForFunction(() => !window.Walima.switching);
    // every switch agrees
    expect(await page.locator('.js-lang-switch input[value="ur"]:checked').count()).toBe(await page.locator('.js-lang-switch').count());
    // and back
    await page.locator('.footer .js-lang-switch label[lang="en"]').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    expect(await page.evaluate(() => window.__marker)).toBe(1);
  });

  test('LG-03 the choice is remembered in a cookie and applies before the first paint', async ({ page, context }) => {
    await openPage(page, '', { lang: null });
    await page.locator('.topbar .js-lang-switch label[lang="ur"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ur');
    const c = await cookieOf(page, 'walima_lang');
    expect(c.value).toBe('ur');
    if (test.info().project.name.match(/chrome|firefox|edge|android/)) expect(c.sameSite).toBe('Lax'); // Playwright's WebKit on Windows reports every cookie as None
    expect(c.path).toBe('/');
    expect(c.expires - Date.now() / 1000).toBeGreaterThan(300 * 86400);
    // a new tab: the very first state the parser sees under <body> is already Urdu
    const tab = await context.newPage();
    await tab.addInitScript(() => {
      new MutationObserver((_, o) => { if (document.body) { window.__firstLang = document.documentElement.lang; o.disconnect(); } })
        .observe(document, { childList: true, subtree: true });
    });
    await tab.goto('/?intro=0');
    expect(await tab.evaluate(() => window.__firstLang)).toBe('ur');
    await expect(tab.locator('html')).toHaveAttribute('dir', 'rtl');
  });

  test('LG-04 precedence: the saved choice beats ?lang=, which beats English', async ({ page, context, baseURL }) => {
    await openPage(page, 'lang=ur', { lang: null });
    await expect(page.locator('html')).toHaveAttribute('lang', 'ur'); // no choice saved: the link decides
    await context.addCookies([{ name: 'walima_lang', value: 'en', url: baseURL }]);
    await openPage(page, 'lang=ur', { lang: null });
    await expect(page.locator('html')).toHaveAttribute('lang', 'en'); // the guest chose English earlier
  });

  test('LG-05 browsers are told not to auto-translate', async ({ page }) => {
    await openPage(page, '', { lang: null });
    await expect(page.locator('html')).toHaveAttribute('translate', 'no');
    await expect(page.locator('meta[name="google"]')).toHaveAttribute('content', 'notranslate');
    await expect(page.locator('body')).toHaveClass(/notranslate/);
  });

  test('LG-06 switching is fast on a 4× slower phone: the new language on screen within 400 ms, no task over 450 ms', async ({ page, browserName }) => {
    chromiumOnly(browserName, 'CPU throttling is a Chromium DevTools feature');
    test.skip(project() !== 'android-chrome', 'one mobile Chromium project');
    await openPage(page, '', { lang: null });
    await revealAll(page);
    await page.waitForFunction(() => window.Walima.warmed.ur, null, { timeout: 15_000 }); // idle warm-up started
    await page.evaluate(() => window.Walima.warmed.ur); // and finished
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.evaluate(() => {
      window.__long = [];
      new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(e.duration))).observe({ type: 'longtask' });
      new MutationObserver(() => { if (document.documentElement.lang === 'ur' && !window.__at) window.__at = performance.now(); })
        .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
      // timed from the tap itself (the event's timestamp), not from the test runner's round trip
      document.addEventListener('click', (e) => { if (e.target.closest('.js-lang-switch')) window.__t0 ??= e.timeStamp; }, true);
    });
    await page.locator('.topbar .js-lang-switch label[lang="ur"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ur');
    await page.waitForTimeout(700); // the cascade runs
    const r = await page.evaluate(() => ({ at: window.__at, t0: window.__t0, long: window.__long }));
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    expect(r.at - r.t0, 'tap → new language').toBeLessThan(400);
    expect(r.long.filter((d) => d > 450).map(Math.round), 'tasks over 450 ms').toEqual([]);
  });

  test('LG-07 after a switch the blocks on screen settle in top to bottom (GPU only); none with reduced motion', async ({ page }) => {
    await openPage(page, '', { lang: null });
    await revealAll(page);
    const run = () => page.evaluate(async () => {
      const seen = [];
      const orig = Element.prototype.animate;
      Element.prototype.animate = function (k, o) { seen.push({ top: this.getBoundingClientRect().top, delay: o.delay, props: Object.keys(k[0]) }); return orig.call(this, k, o); };
      await window.Walima.switchLang(document.documentElement.lang === 'ur' ? 'en' : 'ur');
      Element.prototype.animate = orig;
      return seen;
    });
    const a = await run();
    expect(a.length).toBeGreaterThan(2);
    expect([...new Set(a.flatMap((x) => x.props))].sort()).toEqual(['opacity', 'transform']);
    const sorted = [...a].sort((x, y) => x.top - y.top);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i].delay).toBeGreaterThanOrEqual(sorted[i - 1].delay); // top first
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await run()).toEqual([]);
  });

  test('LG-08 keyboard and screen readers: labelled radio groups, arrow keys switch, focus visible', async ({ page }) => {
    test.skip(isMobile(test.info()), 'keyboard on desktop');
    await openPage(page, '', { lang: null });
    const group = page.locator('.topbar .js-lang-switch');
    await expect(group).toHaveAttribute('role', 'radiogroup');
    await expect(group).toHaveAttribute('aria-label', 'Language');
    await group.locator('input[value="en"]').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ur');
    await expect(group).toHaveAttribute('aria-label', 'زبان');
    // WebKit does not treat a scripted focus as :focus-visible; the ring itself is checked in Chromium and Firefox
    if (test.info().project.name !== 'desktop-safari') expect(await group.locator('label.is-on').evaluate((e) => getComputedStyle(e).outlineStyle)).not.toBe('none');
    const theme = page.locator('.topbar .js-theme-switch');
    await expect(theme.locator('input[value="dark"]')).toHaveAttribute('aria-label', 'تاریک');
  });

  test('LG-09 the other language\'s fonts are warmed while idle, but not with Save-Data', async ({ page, browserName }) => {
    chromiumOnly(browserName, 'navigator.connection is Chromium-only');
    await openPage(page, '', { lang: null });
    await expect.poll(() => page.evaluate(() => [...document.fonts].some((f) => f.family.replace(/"/g, '') === 'Noto Nastaliq Urdu' && f.status === 'loaded')), { timeout: 10_000 }).toBe(true);
    await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true, effectiveType: '4g' } }));
    await openPage(page, '', { lang: null });
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => !!window.Walima.warmed.ur)).toBe(false);
  });

  test('LG-10 the invitation card never changes: the card page and the card preview look the same in every language and theme', async ({ page, context, baseURL }) => {
    test.skip(project() !== 'desktop-chrome', 'one pixel comparison is enough');
    const shots = [], looks = [];
    for (const [l, th] of [['en', 'light'], ['ur', 'dark']]) {
      await context.clearCookies();
      await context.addCookies([{ name: 'walima_lang', value: l, url: baseURL }, { name: 'walima_theme', value: th, url: baseURL }]);
      await page.goto('/card.html');
      await page.waitForFunction(() => document.documentElement.classList.contains('fonts-ok'));
      shots.push(await page.locator('.card').screenshot({ animations: 'disabled' }));
      await openPage(page, '', { lang: null });
      await revealAll(page);
      const img = page.locator('.mini-card img');
      await img.scrollIntoViewIfNeeded();
      await img.evaluate((i) => i.decode());
      const b = await img.boundingBox();
      shots.push(await page.screenshot({ animations: 'disabled', clip: { x: Math.round(b.x + b.width * 0.2), y: Math.round(b.y + b.height * 0.2), width: Math.round(b.width * 0.6), height: Math.round(b.height * 0.6) } }));
      looks.push(await img.evaluate((i) => {
        const cs = getComputedStyle(i), card = getComputedStyle(i.closest('.mini-card'));
        return { src: i.currentSrc.split('/').pop(), filter: cs.filter, mix: cs.mixBlendMode, opacity: cs.opacity, bg: card.backgroundColor, cardFilter: card.filter };
      }));
    }
    // the preview is the same picture with nothing over or on it (no filter, tint or blend), in both states
    expect(looks[1]).toEqual(looks[0]);
    expect(looks[0]).toMatchObject({ filter: 'none', mix: 'normal', opacity: '1' });
    // pixels compared coarsely: the preview sits a fraction of a pixel elsewhere in RTL, so fine text never lines up
    // exactly, but any change of colour or tone moves the average
    const meanDiff = async (a, b) => {
      const small = (img) => sharp(img).resize(16, 16, { fit: 'fill' }).removeAlpha().raw().toBuffer();
      const [x, y] = await Promise.all([small(a), small(b)]);
      let sum = 0; for (let i = 0; i < x.length; i++) sum += Math.abs(x[i] - y[i]);
      return sum / x.length;
    };
    expect(await meanDiff(shots[0], shots[2]), 'card page').toBeLessThan(1.5);
    expect(await meanDiff(shots[1], shots[3]), 'card preview').toBeLessThan(3);
  });
});

/* ================================================================ scroll cue (plan 13) */
test.describe('scroll cue', () => {
  test('SC-01 after the envelope opens a "Scroll down" cue appears at the bottom of the screen, in the page language', async ({ page }) => {
    await page.goto('/?intro=1&lang=en');
    await fontsReady(page);
    await page.locator('#seal').click();
    await expect(page.locator('#intro')).toBeHidden({ timeout: 6000 });
    const cue = page.locator('#scroll-cue');
    await expect(cue).toHaveClass(/is-on/, { timeout: 3000 });
    await expect(cue).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('#scroll-cue [data-content]')).toBeVisible();
    await expect(page.locator('#scroll-cue [data-content]')).toHaveText('Scroll down');
    const vp = page.viewportSize();
    const box = await page.locator('.scroll-cue__inner').boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
    expect(box.y + box.height).toBeGreaterThan(vp.height - 60);
    expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThan(3);
    await page.evaluate(() => window.Walima.setLang('ur'));
    await expect(page.locator('#scroll-cue [data-content]')).toBeVisible();
    await expect(page.locator('#scroll-cue [data-content]')).toHaveText('نیچے اسکرول کریں');
  });

  test('SC-02 the first scroll removes it for good', async ({ page }) => {
    await openPage(page, '', { lang: 'en' });
    const cue = page.locator('#scroll-cue');
    await expect(cue).toHaveClass(/is-on/, { timeout: 4000 });
    await page.evaluate(() => window.scrollBy({ top: 200, behavior: 'instant' }));
    await expect(cue).toBeHidden({ timeout: 2000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(1800);
    await expect(cue).toBeHidden();
  });

  test('SC-03 taps pass through it: a button under it on a small phone still gets the click', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await openPage(page, '', { lang: 'ur' });
    await expect(page.locator('#scroll-cue')).toHaveClass(/is-on/, { timeout: 4000 });
    const hit = await page.evaluate(() => {
      const c = document.querySelector('.scroll-cue__inner').getBoundingClientRect();
      const el = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
      return { inCue: !!el?.closest('#scroll-cue'), tag: el?.tagName };
    });
    expect(hit.inCue).toBe(false);
    expect(await page.locator('#scroll-cue').evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
  });

  test('SC-04 with reduced motion nothing in it moves', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openPage(page, '', { lang: 'en' });
    await expect(page.locator('#scroll-cue')).toHaveClass(/is-on/, { timeout: 3000 });
    const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.effect.target?.closest?.('#scroll-cue') && a.animationName).length);
    expect(moving).toBe(0);
  });

  test('SC-05 never on deep links (?cal, ?map) or a page that opens scrolled', async ({ page }) => {
    await page.goto('/?intro=0&lang=en&cal');
    await page.waitForFunction(() => !!window.Walima);
    await page.waitForTimeout(1800);
    await expect(page.locator('#scroll-cue')).toBeHidden();
  });

  test('SC-06 its animation uses only transform and opacity (compositor only)', async ({ page }) => {
    await openPage(page, '', { lang: 'en' });
    await expect(page.locator('#scroll-cue')).toHaveClass(/is-on/, { timeout: 4000 });
    await page.waitForTimeout(700);
    const props = await page.evaluate(() => [...new Set(document.getAnimations().filter((a) => a.effect.target?.closest?.('#scroll-cue'))
      .flatMap((a) => (a.transitionProperty ? [a.transitionProperty] : a.effect.getKeyframes().flatMap((k) => Object.keys(k)))))]);
    const allowed = new Set(['transform', 'opacity', 'translate', 'offset', 'easing', 'composite', 'computedOffset']);
    expect(props.filter((p) => !allowed.has(p))).toEqual([]);
  });
});

/* ================================================================ dark mode (plan 11) */
test.describe('dark mode', () => {
  test('TH-01 with no saved choice the page is dark, even when the device prefers light', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await openPage(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.waitForTimeout(100);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark'); // the device setting is not followed
  });

  test('TH-02 the switch changes the theme in place, is remembered, and applies before the first paint', async ({ page, context }) => {
    await openPage(page);
    await page.evaluate(() => { window.__marker = 1; });
    await page.locator('.topbar .js-theme-switch input[value="light"]').evaluate((i) => i.closest('label').click());
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(await page.evaluate(() => window.__marker)).toBe(1);
    expect((await cookieOf(page, 'walima_theme')).value).toBe('light');
    expect(await page.locator('.letter').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(255, 253, 248)');
    await page.locator('.topbar .js-theme-switch input[value="dark"]').evaluate((i) => i.closest('label').click());
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect((await cookieOf(page, 'walima_theme')).value).toBe('dark');
    expect(await page.locator('.letter').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(13, 51, 41)');
    await page.locator('.topbar .js-theme-switch input[value="light"]').evaluate((i) => i.closest('label').click());
    const tab = await context.newPage();
    await tab.emulateMedia({ colorScheme: 'dark' });
    await tab.addInitScript(() => {
      new MutationObserver((_, o) => { if (document.body) { window.__firstTheme = document.documentElement.dataset.theme; o.disconnect(); } })
        .observe(document, { childList: true, subtree: true });
    });
    await tab.goto('/?intro=0');
    expect(await tab.evaluate(() => window.__firstTheme)).toBe('light'); // no dark flash
  });

  test('TH-03 both themes: axe is clean on the page and on the envelope', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const th of ['dark', 'light']) {
      for (const l of ['en', 'ur']) {
        await openPage(page, '', { lang: l });
        await page.evaluate((t) => window.Walima.setTheme(t, false), th);
        await revealAll(page);
        const results = await new AxeBuilder({ page }).include('#page').analyze();
        const serious = results.violations.filter((v) => ['serious', 'critical'].includes(v.impact));
        expect(serious.map((v) => `${th} ${l} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
      }
      await page.goto('/?intro=1&lang=en');
      await page.evaluate((t) => window.Walima.setTheme(t, false), th);
      const intro = await new AxeBuilder({ page }).include('#intro').analyze();
      expect(intro.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${th} intro ${v.id}`)).toEqual([]);
    }
  });

  test('TH-04 print is always the light look', async ({ page }) => {
    const looks = [];
    for (const th of ['light', 'dark']) {
      await openPage(page);
      await page.evaluate((t) => window.Walima.setTheme(t, false), th);
      await page.emulateMedia({ media: 'print' });
      looks.push(await page.evaluate(() => ['.letter', '.programme', '.details', '.letter__text', '.section-title']
        .map((sel) => { const cs = getComputedStyle(document.querySelector(sel)); return `${sel} ${cs.backgroundColor} ${cs.color}`; })));
      await page.emulateMedia({ media: 'screen' });
    }
    expect(looks[1]).toEqual(looks[0]);
    expect(looks[0][3]).toContain('rgb(31, 26, 18)'); // dark ink on paper
  });

  test('TH-05 QR codes stay dark on light, and decode, in dark mode', async ({ page }) => {
    test.skip(project() !== 'desktop-chrome', 'one desktop engine');
    await page.emulateMedia({ colorScheme: 'dark' });
    await openPage(page);
    await revealAll(page);
    const svg = page.locator('[data-qr="map"] svg');
    await svg.scrollIntoViewIfNeeded();
    const { decodeBoth } = await import('../lib/qr-decode.mjs');
    const read = await decodeBoth(await svg.screenshot({ animations: 'disabled' }));
    expect(read.jsqr).toBe((await derived(page)).map_url);
  });

  test('TH-06 the address-bar colour and form controls follow the theme', async ({ page }) => {
    await openPage(page);
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light dark');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('dark');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0E3B2E');
    await page.evaluate(() => window.Walima.switchTheme('light'));
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('light');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#FFFDF8'); // the ivory top of the light page
  });

  test('TH-07 light mode is light from top to bottom; dark mode is dark: top bar, hero, envelope, card band, footer', async ({ page }) => {
    test.skip(!['desktop-chrome', 'android-chrome', 'desktop-safari', 'desktop-firefox'].includes(project()), 'pixel sampling, one project per engine');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    // the typical (median) brightness of what an element paints, its text hidden
    const median = async (loc) => {
      await loc.scrollIntoViewIfNeeded();
      await loc.evaluate((e) => e.classList.add('probe-mute'));
      const png = await loc.screenshot({ animations: 'disabled' });
      await loc.evaluate((e) => e.classList.remove('probe-mute'));
      const { data } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const v = []; for (let i = 0; i < data.length; i += 3 * 7) v.push(lum([data[i], data[i + 1], data[i + 2]]));
      v.sort((a, b) => a - b); return v[Math.floor(v.length / 2)];
    };
    for (const th of ['light', 'dark']) {
      await openPage(page, '', { lang: 'en' });
      await page.evaluate((t) => window.Walima.setTheme(t, false), th);
      await page.addStyleTag({ content: '.probe-mute, .probe-mute * { color: transparent !important; -webkit-text-fill-color: transparent !important; } .probe-mute img, .probe-mute .mini-card, .probe-mute .btn, .probe-mute .switch, .probe-mute .pill { visibility: hidden !important; }' });
      await revealAll(page);
      const got = {};
      for (const sel of ['.topbar', '#hero', '#card', '.footer']) got[sel] = await median(page.locator(sel));
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.evaluate(() => window.Walima.showIntro());
      got['#intro'] = await median(page.locator('#intro'));
      for (const [sel, l] of Object.entries(got)) {
        if (th === 'light') expect(l, `${th} ${sel}`).toBeGreaterThan(0.7);
        else expect(l, `${th} ${sel}`).toBeLessThan(0.1);
      }
    }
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
      // text of the shown language (innerText is empty for sections not yet rendered: content-visibility,
      // which keeps them in the accessibility tree)
      headings: [...document.querySelectorAll('#page h1, #page h2, #page h3')].filter((h) => h.getClientRects().length)
        .map((h) => {
          const c = h.cloneNode(true);
          c.querySelectorAll('template').forEach((e) => e.remove());
          return `${h.tagName}:${c.textContent.replace(/\s+/g, ' ').trim()}`;
        }),
    }));
    expect(outline.landmarks).toEqual([1, 1, 1, 1]);
    expect(outline.headings[0]).toMatch(/^H1:[\s\S]*حذیفہ فرخ[\s\S]*انابیہ سلمان/);
    expect(outline.headings.slice(1)).toEqual([
      'H2:بتقریب ولیمہ مسنونہ', 'H3:چشم براہ', 'H3:متمنی شرکت', 'H2:پروگرام ان شاء اللہ تعالیٰ',
      'H3:یاد دہانی', 'H3:مقام', 'H2:دعوتی کارڈ', // the card section's heading is for screen readers only (plan 14)
    ]);
  });

  test('A11Y-04 forced colours: the names and the focus ring stay visible', async ({ page, browserName }) => {
    chromiumOnly(browserName, 'forced-colors emulation');
    await page.emulateMedia({ forcedColors: 'active' });
    await openPage(page);
    await fontsReady(page);
    await revealAll(page);
    await page.waitForFunction(() => document.documentElement.classList.contains('hero-ready'));
    await page.waitForTimeout(800); // the names' entrance
    const fill = await page.locator('.hero__name').first().evaluate((e) => getComputedStyle(e).webkitTextFillColor);
    expect(fill).not.toBe('rgba(0, 0, 0, 0)');
    const shot = await page.locator('#hero-names').screenshot();
    const { channels } = await sharp(shot).stats();
    expect(channels[0].stdev).toBeGreaterThan(10); // there is visible ink, not a blank box
    await page.locator('.topbar .js-lang-switch input:checked').focus();
    expect(await page.locator('.topbar .js-lang-switch .is-on').evaluate((e) => getComputedStyle(e).outlineStyle)).not.toBe('none');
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

/* ================================================================ card section (plan 14) */
test.describe('card section', () => {
  test('CP-01 / SH-06 just the preview and three buttons: small PDF/print, big "Save card image", small Share; one row that fits', async ({ page }) => {
    for (const l of ['en', 'ur']) {
      await openPage(page, '', { lang: l });
      await revealAll(page);
      const sec = page.locator('#card');
      // no visible texts other than the two buttons
      await expect(sec.locator('.eyebrow, p, .section-title')).toHaveCount(0);
      await expect(sec.locator('#card-title')).toHaveClass(/sr-only/);
      const print = sec.locator('.btn--print'), save = sec.locator('.btn--save');
      await expect(print).toHaveAttribute('href', /card\.html/);
      await expect(print).toContainText('PDF');
      await expect(print).toHaveAccessibleName(l === 'en' ? /View or print the full card/ : /مکمل کارڈ دیکھیں یا پرنٹ کریں/);
      await expect(save).toHaveAttribute('download', /\.jpg$/);
      await expect(save.locator('[data-content]')).toHaveText(l === 'en' ? 'Save card image' : 'کارڈ کی تصویر محفوظ کریں');
      await expect(save).toHaveAccessibleName(l === 'en' ? 'Save card image' : 'کارڈ کی تصویر محفوظ کریں');
      const share = sec.locator('.js-share-card');
      const shareOn = await share.isVisible(); // turned off for now (12 Dec 2026)
      if (shareOn) {
        await expect(share.locator('[data-content]').first()).toHaveText(l === 'en' ? 'Share' : 'بھیجیں');
        await expect(share).toHaveAccessibleName(l === 'en' ? 'Share the card picture' : 'کارڈ کی تصویر بھیجیں');
      }
      const [p, s] = [await print.boundingBox(), await save.boundingBox()];
      const h = shareOn ? await share.boundingBox() : null;
      const all = h ? [p, s, h] : [p, s];
      expect(s.width, 'the save button is the big one').toBeGreaterThan(p.width * 2);
      if (h) expect(Math.abs(h.width - p.width), 'share and print are the same size').toBeLessThan(2);
      for (const b of all) expect(b.height).toBeGreaterThanOrEqual(48);
      // English: print, save (, share) from the left; Urdu: mirrored
      if (l === 'en') expect(p.x).toBeLessThan(s.x); else expect(p.x).toBeGreaterThan(s.x);
      if (h) { if (l === 'en') expect(s.x).toBeLessThan(h.x); else expect(s.x).toBeGreaterThan(h.x); }
      for (const b of all.slice(1)) expect(Math.abs((p.y + p.height / 2) - (b.y + b.height / 2)), 'one row').toBeLessThan(2);
      // inside the screen, and the save label on one line
      const vw = page.viewportSize().width;
      for (const b of all) { expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(vw); }
      expect(await save.evaluate((e) => e.getClientRects().length === 1 && e.scrollWidth <= e.clientWidth + 1)).toBe(true);
      expect(s.height, 'save label on one line').toBeLessThan(80);
    }
  });
});

test.describe('card preview loading', () => {
  test('PF-03 the preview is never an empty frame: it loads with the page and a tiny blurred copy fills the frame meanwhile (plan 16)', async ({ page }) => {
    let release;
    const held = new Promise((r) => { release = r; });
    await page.route('**/assets/card-preview.webp', async (route) => { await held; await route.continue(); });
    await page.goto('/?intro=0&lang=en', { waitUntil: 'domcontentloaded' });
    const img = page.locator('.mini-card img');
    await expect(img).not.toHaveAttribute('loading', 'lazy');
    const bg = await page.locator('.mini-card').evaluate((e) => getComputedStyle(e).backgroundImage);
    expect(bg).toMatch(/^url\("data:image\/webp;base64,/);
    expect(bg.length, 'the stand-in stays tiny').toBeLessThan(1500);
    // requested at once, before anyone scrolls to it
    await expect.poll(() => page.evaluate(() => performance.getEntriesByType('resource').some((r) => r.name.endsWith('card-preview.webp'))
      || [...document.images].some((i) => i.src.endsWith('card-preview.webp') && !i.complete))).toBe(true);
    release();
    await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth)).toBe(720);
  });
});

/* ================================================================ hero arch (plan 17) */
test.describe('hero arch', () => {
  // the page settled: web fonts in (unless blocked), entrance finished
  async function settle(page) {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.evaluate(() => document.getAnimations().forEach((a) => { try { a.finish(); } catch (e) { /* endless */ } }));
    // two frames, so the arch has been redrawn for the final size (it is redrawn before paint)
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  }
  const blockFonts = (page) => page.route('**/*.woff2', (r) => r.abort());
  // positions that must not change: the names, date, venue lines, chips and buttons
  const heroLayout = (page) => page.evaluate(() => [...document.querySelectorAll('.hero__name, .hero__date, .hero__venue [data-content]:not(.hero__sep), .chip, .hero__cta .btn')]
    .filter((e) => e.getClientRects().length && !e.closest('[hidden]'))
    .map((e) => { const r = e.getBoundingClientRect(); return [e.className, Math.round(r.left), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height)]; }));

  for (const lang of ['en', 'ur']) {
    test(`HR-01 nothing in the hero comes within 10 px of the arch's inner line (${lang}; with a long guest name too)`, async ({ page }) => {
      for (const q of ['', 'to=Muhammad%20Abdullah%20Rehman%20Siddiqui&s=m']) {
        await openPage(page, q, { lang });
        await settle(page);
        const r = await archInk(page);
        expect(r.rowsWithInk, 'the check sees the content').toBeGreaterThan(200);
        expect(r.min, `closest: ${JSON.stringify(r.worst)}`).toBeGreaterThanOrEqual(10);
      }
    });

    test(`HR-02 the same with the web fonts blocked (a slow connection), and the same layout as with them (${lang})`, async ({ page, browserName }) => {
      chromiumOnly(browserName, 'one engine is enough for the fallback fonts');
      await blockFonts(page);
      await openPage(page, '', { lang });
      await settle(page);
      const r = await archInk(page);
      expect(r.min, `closest: ${JSON.stringify(r.worst)}`).toBeGreaterThanOrEqual(10);
      // each name on one line, buttons in one column, as with the web fonts
      const lines = await page.evaluate((l) => [...document.querySelectorAll('#hero-names .hero__name')].map((e) => {
        const g = document.createRange(); g.selectNodeContents(e);
        return new Set([...g.getClientRects()].map((q) => Math.round(q.top))).size;
      }), lang);
      expect(lines).toEqual([1, 1]);
    });

    test(`HR-03 each name on one line; the buttons one column of equal width (${lang})`, async ({ page }) => {
      await openPage(page, '', { lang });
      await settle(page);
      const lines = await page.evaluate((l) => [...document.querySelectorAll('#hero-names .hero__name')].map((e) => {
        const g = document.createRange(); g.selectNodeContents(e);
        return new Set([...g.getClientRects()].map((q) => Math.round(q.top))).size;
      }), lang);
      expect(lines).toEqual([1, 1]);
      const btns = await page.locator('.hero__cta .btn').evaluateAll((bs) => bs.filter((b) => b.getClientRects().length).map((b) => { const r = b.getBoundingClientRect(); return [r.left, r.top, r.width]; }));
      expect(btns.length).toBeGreaterThanOrEqual(2);
      for (const [x, , w] of btns) { expect(Math.abs(x - btns[0][0])).toBeLessThan(1); expect(Math.abs(w - btns[0][2])).toBeLessThan(1); }
      for (let i = 1; i < btns.length; i++) expect(btns[i][1]).toBeGreaterThan(btns[i - 1][1] + 20);
      // the venue: name, then address, each on its own line
      const venue = await page.locator('.hero__venue [data-content]:not(.hero__sep)').evaluateAll((es) => es.map((e) => e.getClientRects().length));
      expect(venue).toEqual([1, 1]);
    });
  }

  test('HR-04 switching language and back gives exactly the layout of a fresh load', async ({ page }) => {
    for (const [first, other] of [['en', 'ur'], ['ur', 'en']]) {
      await page.context().clearCookies(); // a switch saves the language, which then outranks ?lang=
      await openPage(page, '', { lang: first });
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(first);
      await settle(page);
      const fresh = await heroLayout(page);
      const arch = await page.locator('.arch__frame path').evaluateAll((ps) => ps.map((p) => p.getAttribute('d')));
      for (let i = 0; i < 2; i++) {
        await page.evaluate((l) => window.Walima.setLang(l), other);
        await settle(page);
        await page.evaluate((l) => window.Walima.setLang(l), first);
        await settle(page);
      }
      const again = await heroLayout(page);
      expect(again.length).toBe(fresh.length);
      again.forEach((a, i) => a.slice(1).forEach((v, k) => expect(Math.abs(v - fresh[i][k + 1]), `${a[0]} ${['x', 'y', 'w', 'h'][k]}`).toBeLessThanOrEqual(1)));
      expect(await page.locator('.arch__frame path').evaluateAll((ps) => ps.map((p) => p.getAttribute('d')))).toEqual(arch);
    }
  });

  test('HR-05 after the envelope opens the names have the focus, with no outline around them', async ({ page }) => {
    await page.goto('/?lang=en');
    await page.locator('#seal').click();
    await expect(page.locator('#intro')).toBeHidden();
    await expect(page.locator('#hero-names')).toBeFocused();
    const o = await page.locator('#hero-names').evaluate((e) => { const c = getComputedStyle(e); return [c.outlineStyle, c.outlineWidth]; });
    expect(o[0] === 'none' || o[1] === '0px', `outline ${o}`).toBe(true);
    // real controls keep their ring
    await page.keyboard.press('Tab');
    const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    expect(ring).not.toBe('none');
  });

  test('HR-06 the point of the arch keeps its proportions whatever the content height', async ({ page }) => {
    const shape = () => page.evaluate(() => {
      const a = document.querySelector('.arch'), [outer, inner] = document.querySelectorAll('.arch__frame path');
      const num = (d) => d.match(/-?\d+(\.\d+)?/g).map(Number);
      return { w: a.clientWidth, h: a.clientHeight, outer: num(outer.getAttribute('d')), inner: num(inner.getAttribute('d')), vb: document.querySelector('.arch__frame').getAttribute('viewBox') };
    });
    const seen = [];
    for (const q of ['', 'to=Ali&s=m', 'to=Muhammad%20Abdullah%20Rehman%20Siddiqui&s=m']) {
      await openPage(page, q, { lang: 'ur' });
      await settle(page);
      const s = await shape();
      expect(s.vb).toBe(`0 0 ${Math.round(s.w * 100) / 100} ${Math.round(s.h * 100) / 100}`);
      // M x h V top: the straight side ends where the drawing's does (176/300 and 180/300 of the width)
      expect(Math.abs(s.outer[2] - (176 * s.w) / 300)).toBeLessThan(0.6);
      expect(Math.abs(s.inner[2] - (180 * s.w) / 300)).toBeLessThan(0.6);
      expect(Math.abs(s.outer[1] - s.h)).toBeLessThan(0.6); // down to the bottom
      seen.push(s);
    }
    expect(new Set(seen.map((s) => s.h)).size, 'the content heights differ').toBeGreaterThan(1);
    expect(new Set(seen.map((s) => s.outer[2])).size, 'the point does not').toBe(1);
  });
});

/* ================================================================ big timer (plan 14) */
test.describe('big timer', () => {
  const when = '2027-01-15T21:00:30+05:00'; // 2 days, 0 hours, 59 minutes, 30 seconds to go
  // the page loads on a running fake clock, then time stops exactly at `when`
  const at = async (page, t = when, opts) => {
    await page.clock.install({ time: new Date(Date.parse(t) - 60_000) });
    await openPage(page, '', opts);
    await page.clock.pauseAt(new Date(t));
  };

  test('TM-01 tapping the countdown opens a full-screen timer with seconds over the blurred page', async ({ page }) => {
    await at(page, when, { lang: 'en' });
    const open = page.locator('#cd-open');
    await expect(open).toBeVisible();
    await expect(open).toHaveAccessibleName(/Open the large timer/);
    await open.click();
    const timer = page.locator('#timer');
    await expect(timer).toBeVisible();
    expect(await timer.evaluate((d) => d.open && d.matches(':modal'))).toBe(true);
    await expect(page.locator('#tm-d')).toHaveText('2');
    await expect(page.locator('#tm-h')).toHaveText('0');
    await expect(page.locator('#tm-m')).toHaveText('59');
    await expect(page.locator('#tm-s')).toHaveText('30');
    await expect(page.locator('#tm-sl')).toHaveText('seconds');
    // the whole window (less a desktop scrollbar's gutter, kept so the page behind does not shift)
    const box = await timer.boundingBox(), vp = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
    expect(box.width).toBeGreaterThanOrEqual(vp.width - 20);
    expect(box.height).toBeGreaterThanOrEqual(vp.height - 1);
    const blur = await timer.evaluate((d) => { const s = getComputedStyle(d, '::backdrop'); return s.backdropFilter || s.webkitBackdropFilter || ''; });
    expect(blur).toContain('blur');
  });

  test('TM-02 the seconds tick while it is open', async ({ page }) => {
    await at(page, when, { lang: 'en' });
    await page.locator('#cd-open').click();
    await expect(page.locator('#tm-s')).toHaveText('30');
    await page.clock.runFor(3000);
    await expect(page.locator('#tm-s')).toHaveText('27');
    await page.clock.runFor(28_000);
    await expect(page.locator('#tm-m')).toHaveText('58');
    await expect(page.locator('#tm-s')).toHaveText('59');
  });

  test('TM-03 a tap anywhere closes it (the numbers too) and focus goes back to the countdown', async ({ page }) => {
    await at(page, when, { lang: 'en' });
    for (const where of ['corner', 'numbers']) {
      await page.locator('#cd-open').click();
      await expect(page.locator('#timer')).toBeVisible();
      if (where === 'corner') await page.mouse.click(5, 5);
      else await page.locator('#tm-m').click();
      await expect(page.locator('#timer')).toBeHidden();
      await expect(page.locator('#cd-open')).toBeFocused();
    }
  });

  test('TM-04 keyboard: Enter opens it, focus lands on its one control, Escape closes it', async ({ page }) => {
    await at(page, when, { lang: 'en' });
    await page.locator('#cd-open').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#timer')).toBeVisible();
    await expect(page.locator('#timer-close')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#timer-close')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#timer')).toBeHidden();
    await expect(page.locator('#cd-open')).toBeFocused();
  });

  test('TM-05 Urdu: Urdu digits and words, right to left', async ({ page }) => {
    await at(page);
    await page.locator('#cd-open').click();
    await expect(page.locator('#tm-s')).toHaveText('۳۰');
    await expect(page.locator('#tm-sl')).toHaveText('سیکنڈ');
    await expect(page.locator('#timer-title [data-content]')).toBeVisible();
    await expect(page.locator('#timer-title [data-content]')).toHaveText(/[\u0600-\u06FF]/);
    expect(await page.locator('#timer').evaluate((d) => getComputedStyle(d).direction)).toBe('rtl');
    const text = await page.locator('#timer').innerText();
    expect(text).not.toMatch(/[0-9]/);
    // days first, from the right
    const [d, s] = [await page.locator('#tm-d').boundingBox(), await page.locator('#tm-s').boundingBox()];
    expect(d.x).toBeGreaterThan(s.x);
  });

  test('TM-06 no timer while the walima is on or over; it closes itself when the time comes', async ({ page }) => {
    await at(page, '2027-01-17T21:59:57+05:00', { lang: 'en' });
    await page.locator('#cd-open').click();
    await expect(page.locator('#timer')).toBeVisible();
    await page.clock.runFor(4000);
    await expect(page.locator('#timer')).toBeHidden();
    await expect(page.locator('#countdown')).toHaveAttribute('data-state', 'live');
    await expect(page.locator('#cd-open')).toBeHidden();
  });

  test('TM-07 axe is clean with the timer open, in both themes and languages', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const th of ['dark', 'light']) {
      for (const l of ['en', 'ur']) {
        await at(page, when, { lang: l });
        await page.evaluate((t) => window.Walima.setTheme(t, false), th);
        await page.locator('#cd-open').click();
        await page.clock.resume(); // axe needs timers
        const results = await new AxeBuilder({ page }).include('#timer').analyze();
        expect(results.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${th} ${l} ${v.id}`)).toEqual([]);
      }
    }
  });
});

/* ================================================================ vines and smooth scrolling (plan 14) */
test.describe('vines and scrolling', () => {
  test('VN-01 the vines grow once when they come into view, then rest exactly as drawn', async ({ page }) => {
    await openPage(page, '', { lang: 'en' });
    const vine = page.locator('.letter__vine--a');
    await expect(vine).toHaveClass(/vine-wait/);
    expect(await vine.locator('.v-leaf').count()).toBe(30);
    await vine.scrollIntoViewIfNeeded();
    await expect(vine).not.toHaveClass(/vine-wait/);
    const props = await page.evaluate(() => [...new Set(document.getAnimations().filter((a) => a.effect.target?.closest?.('.letter__vine'))
      .flatMap((a) => a.effect.getKeyframes().flatMap((k) => Object.keys(k))))]);
    const allowed = new Set(['transform', 'opacity', 'strokeDashoffset', 'offset', 'easing', 'composite', 'computedOffset']);
    expect(props.length).toBeGreaterThan(0);
    expect(props.filter((p) => !allowed.has(p))).toEqual([]);
    await page.waitForFunction(() => !document.getAnimations().some((a) => a.effect.target?.closest?.('.letter__vine') && a.playState === 'running'), null, { timeout: 8000 });
    // at rest: every stroke fully drawn, every leaf whole
    const rest = await vine.evaluate((svg) => ({
      stems: [...svg.querySelectorAll('.v-stem')].map((p) => parseFloat(getComputedStyle(p).strokeDashoffset)),
      leaves: [...svg.querySelectorAll('.v-leaf')].map((g) => [getComputedStyle(g).opacity, getComputedStyle(g).transform]),
    }));
    expect(rest.stems.every((o) => o === 0)).toBe(true);
    expect(rest.leaves.every(([o, t]) => o === '1' && t === 'none')).toBe(true);
  });

  test('VN-02 reduced motion and no JavaScript: the vines are simply there, whole', async ({ page, browser }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openPage(page, '', { lang: 'en' });
    await expect(page.locator('.letter__vine--a use[href="#vine"]')).toHaveCount(1);
    await expect(page.locator('.vine-wait')).toHaveCount(0);
    const ctx = await browser.newContext({ javaScriptEnabled: false, baseURL: test.info().project.use.baseURL });
    const p2 = await ctx.newPage();
    await p2.goto('/?lang=en');
    await expect(p2.locator('.letter__vine--b use[href="#vine"]')).toHaveCount(1);
    await ctx.close();
  });

  test('VN-03 print shows the vines whole even before they have grown', async ({ page }) => {
    await openPage(page, '', { lang: 'en' });
    await expect(page.locator('.letter__vine--b')).toHaveClass(/vine-wait/);
    await page.emulateMedia({ media: 'print' });
    const ok = await page.locator('.letter__vine--b').evaluate((svg) => [...svg.querySelectorAll('.v-leaf')].every((g) => getComputedStyle(g).opacity === '1')
      && [...svg.querySelectorAll('.v-stem')].every((p) => parseFloat(getComputedStyle(p).strokeDashoffset) === 0));
    expect(ok).toBe(true);
  });

  test('PF-01 scrolling the whole page does no layout and little style work; the vines grow cheaply (Chromium, 4× slower CPU)', async ({ page, browserName }) => {
    chromiumOnly(browserName, 'CDP metrics');
    await openPage(page, '', { lang: 'en' });
    await fontsReady(page);
    await page.waitForTimeout(3500); // entrance animations over
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const H = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const get = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
    // 1. the vines grow (SVG parts cannot move on the GPU, so each frame lays out the small drawing): keep it cheap
    const g0 = await get();
    await page.evaluate(() => document.querySelector('.letter__vine--a').scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.evaluate(() => document.querySelector('.letter__vine--b').scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(3800);
    const g1 = await get();
    const growMs = (g1.LayoutDuration - g0.LayoutDuration + g1.RecalcStyleDuration - g0.RecalcStyleDuration) * 1000;
    expect(growMs, 'layout and style for both vines growing').toBeLessThan(600);
    // 2. after that, a full scroll from top to bottom
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(800);
    const a = await get();
    const steps = 40;
    for (let i = 1; i <= steps; i++) { await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), (H * i) / steps); await page.waitForTimeout(60); }
    await page.waitForTimeout(700);
    const b = await get();
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const layouts = b.LayoutCount - a.LayoutCount, layoutMs = (b.LayoutDuration - a.LayoutDuration) * 1000;
    const styleMs = (b.RecalcStyleDuration - a.RecalcStyleDuration) * 1000;
    test.info().annotations.push({ type: 'scroll', description: `vines ${growMs.toFixed(0)} ms; scroll: ${layouts} layouts, ${layoutMs.toFixed(1)} ms; style ${styleMs.toFixed(1)} ms` });
    // only the sections settling as they reveal (a few small layouts), never the whole page on every step
    expect(layouts, 'layouts during a full scroll').toBeLessThanOrEqual(16);
    expect(layoutMs, 'layout time during a full scroll').toBeLessThan(60);
    // measured alone: about 60 ms now, 180 ms before the dock stopped restyling the whole page (PF-02 pins the cause);
    // the limit is loose because a test machine running many browsers at once is slower
    expect(styleMs, 'style recalculation during a full scroll').toBeLessThan(500);
  });

  test('PF-02 the dock: no backdrop blur, and showing it does not restyle the whole page', async ({ page }) => {
    await openPage(page, '', { lang: 'en' });
    const dock = page.locator('#dock');
    expect(await dock.evaluate((d) => { const s = getComputedStyle(d); return (s.backdropFilter || s.webkitBackdropFilter || 'none'); })).toBe('none');
    await page.locator('#letter').scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--dock-h'))).toBe('');
    if (isPhone(page)) {
      await expect(dock).toHaveClass(/is-on/);
      await expect(page.locator('html')).toHaveClass(/dock-on/);
    }
  });
});

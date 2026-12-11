// HO-*: the private host tool (site/host.html).
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { test, expect, isMobile } from './helpers.mjs';

async function openHost(page) {
  await page.goto('/host.html');
  await page.waitForFunction(() => !!window.WalimaHost);
}

test.describe('host tool', () => {
  test('HO-01 single invite: personal link and message', async ({ page }) => {
    await openHost(page);
    await page.fill('#s-name', 'ناصر صاحب و اہلِ خانہ');
    await page.selectOption('#s-sal', 'mm');
    const link = new URL(await page.locator('#s-link').textContent());
    expect(link.searchParams.get('to')).toBe('ناصر صاحب و اہلِ خانہ');
    expect(link.searchParams.get('s')).toBe('mm');
    expect(link.searchParams.get('lang')).toBe('ur'); // the site opens in English unless the link says Urdu
    const preview = page.locator('#s-preview');
    await expect(preview).toHaveAttribute('dir', 'rtl');
    await expect(preview).toContainText('السلام علیکم محترم و محترمہ ناصر صاحب و اہلِ خانہ،');
    await expect(preview).toContainText(link.href);
    await page.locator('label:has(input[value="en"])').click();
    expect(new URL(await page.locator('#s-link').textContent()).searchParams.has('lang')).toBe(false); // English is the default
    await expect(preview).toHaveAttribute('dir', 'ltr');
    await expect(preview).toContainText('Valima of Huzaifa Farrukh & Anabia Salman');
    // preview and print open the local pages with the same guest
    expect(await page.locator('#s-open').getAttribute('href')).toMatch(/^\.\/\?to=/);
    expect(await page.locator('#s-card').getAttribute('href')).toMatch(/^card\.html\?to=.+&s=mm$/);
    expect(page.errors).toEqual([]);
  });

  test('HO-02 WhatsApp links: Pakistani and international numbers, or pick a contact', async ({ page }) => {
    await openHost(page);
    const wa = page.locator('#s-wa');
    await page.fill('#s-phone', '0300 1234567');
    expect(await wa.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/923001234567\?text=/);
    await page.fill('#s-phone', '+44 7700 900123');
    expect(await wa.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/447700900123\?text=/);
    await page.fill('#s-phone', '');
    expect(await wa.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/\?text=/);
    await expect(page.locator('#s-phone-err')).toBeHidden();
    await page.fill('#s-phone', '12345');
    await expect(page.locator('#s-phone-err')).toBeVisible();
    // an empty name gives a general greeting without stray spaces
    await page.fill('#s-phone', '');
    const text = decodeURIComponent((await wa.getAttribute('href')).split('text=')[1]);
    expect(text.startsWith('السلام علیکم،')).toBe(true);
  });

  test('HO-03 bulk list: parses names, phones, salutations and languages', async ({ page }) => {
    await openHost(page);
    await page.fill('#b-input', ['ناصر صاحب | 0300 1234567 | mm', 'محترمہ شاہدہ بیگم', 'Mr Ahmed Khan\t+44 7700 900123\t\ten', '', '   '].join('\n'));
    await page.click('#b-make');
    const rows = page.locator('#b-rows tr');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toContainText('محترم و محترمہ ناصر صاحب');
    await expect(rows.nth(0)).toContainText('+923001234567');
    // a salutation typed into the name is used once, not doubled
    await expect(rows.nth(1).locator('td.name')).toHaveText('محترمہ شاہدہ بیگم');
    await expect(rows.nth(2).locator('td.name')).toHaveText('Mr Ahmed Khan');
    const pv = new URL(await rows.nth(1).getByRole('link', { name: /Preview/ }).getAttribute('href'), 'http://x/');
    expect(pv.searchParams.get('to')).toBe('شاہدہ بیگم');
    expect(pv.searchParams.get('s')).toBe('f');
    const enHref = decodeURIComponent(await rows.nth(2).locator('a.btn--wa').getAttribute('href'));
    expect(enHref).not.toContain('lang=');
    expect(decodeURIComponent(await rows.nth(0).locator('a.btn--wa').getAttribute('href'))).toContain('lang=ur');
    await expect(page.locator('#b-summary')).toHaveText('3 guests · 0 sent · 3 to go');
  });

  test('HO-04 sent ticks and the list survive a reload', async ({ page }) => {
    await openHost(page);
    await page.fill('#b-input', 'الف\nب');
    await page.click('#b-make');
    await page.locator('#b-rows tr').first().locator('.sent-toggle').check();
    await expect(page.locator('#b-summary')).toHaveText('2 guests · 1 sent · 1 to go');
    await page.reload();
    await page.waitForFunction(() => !!window.WalimaHost);
    await expect(page.locator('#b-rows tr')).toHaveCount(2);
    await expect(page.locator('#b-rows tr').first()).toHaveClass(/is-sent/);
    await expect(page.locator('#b-summary')).toHaveText('2 guests · 1 sent · 1 to go');
  });

  test('HO-05 CSV export: UTF-8 with BOM, safe against spreadsheet formulas', async ({ page }) => {
    await openHost(page);
    await page.fill('#b-input', 'ناصر صاحب | 0300 1234567 | mm\n=HYPERLINK("x") | | m');
    await page.click('#b-make');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#b-csv')]);
    expect(download.suggestedFilename()).toBe('walima-guests.csv');
    const csv = readFileSync(await download.path(), 'utf8');
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const lines = csv.slice(1).trim().split('\r\n');
    expect(lines[0]).toBe('Name,Salutation,Language,Phone,WhatsApp,Link,Sent');
    expect(lines[1]).toContain('ناصر صاحب,محترم و محترمہ,ur,0300 1234567,https://wa.me/923001234567,https://');
    expect(lines[2].startsWith(`"'=HYPERLINK(""x"")"`)).toBe(true);
  });

  test('HO-06 "Print all cards" opens one personalised card per guest', async ({ page, context }) => {
    await openHost(page);
    await page.fill('#b-input', 'ناصر صاحب | | mm\nمحترمہ زینب | | f\nاحمد | | m');
    await page.click('#b-make');
    const [popup] = await Promise.all([context.waitForEvent('page'), page.click('#b-print')]);
    await popup.waitForLoadState();
    expect(popup.url()).toMatch(/card\.html\?batch=1$/);
    await expect(popup.locator('.card')).toHaveCount(3);
    await expect(popup.locator('.js-guest').nth(0)).toHaveText('ناصر صاحب');
    await expect(popup.locator('.js-salute').nth(0)).toHaveText('محترم و محترمہ');
    await expect(popup.locator('.js-salute').nth(1)).toHaveText('محترمہ');
    await expect(popup.locator('.js-salute').nth(2)).toHaveText('محترم');
  });

  test('HO-07 placeholder warning while the site address is not final; accessible', async ({ page }) => {
    await openHost(page);
    const placeholder = (await page.locator('#s-link').textContent()).includes('example.invalid');
    await expect(page.locator('#placeholder-banner')).toBeVisible({ visible: placeholder });
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) => ['serious', 'critical'].includes(v.impact));
    expect(serious.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
  test('HO-08 every control is at least 44 × 44 px on touch screens; the card toolbar too', async ({ page }) => {
    test.skip(!isMobile(test.info()), 'touch devices');
    const small = (scope) => page.evaluate((sel) => [...document.querySelectorAll(sel)]
      .filter((el) => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[hidden]'))
      .map((el) => {
        // a checkbox or radio counts with its label, which is the real tap target
        const target = /^(checkbox|radio)$/.test(el.type) && el.closest('label') ? el.closest('label') : el;
        const r = target.getBoundingClientRect();
        return { el: `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${String(el.className).split(' ')[0]}`, w: Math.round(r.width), h: Math.round(r.height) };
      })
      .filter((r) => r.w < 44 || r.h < 44), scope);
    await openHost(page);
    expect(await small('main a, main button, main select, main input, main textarea')).toEqual([]);
    await page.goto('/card.html');
    expect(await small('.toolbar a, .toolbar button, .toolbar select')).toEqual([]);
  });
});

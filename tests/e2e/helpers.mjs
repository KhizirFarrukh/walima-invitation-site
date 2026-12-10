// Shared test helpers: offline font cache, console-error capture, intro control.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base, expect } from '@playwright/test';

const CACHE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.font-cache');

/** Serve Google Fonts from a local cache (fetched once), so tests are fast and stable. */
export async function useFontCache(page, browserName) {
  mkdirSync(CACHE, { recursive: true });
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, async (route) => {
    const url = route.request().url();
    const key = createHash('sha1').update(`${browserName}|${url}`).digest('hex');
    const file = path.join(CACHE, key);
    if (existsSync(file) && existsSync(`${file}.json`)) {
      const meta = JSON.parse(readFileSync(`${file}.json`, 'utf8'));
      return route.fulfill({ status: 200, headers: meta.headers, body: readFileSync(file) });
    }
    try {
      const resp = await route.fetch();
      const body = await resp.body();
      const headers = { 'content-type': resp.headers()['content-type'] || 'application/octet-stream', 'access-control-allow-origin': '*' };
      if (resp.ok()) {
        writeFileSync(file, body);
        writeFileSync(`${file}.json`, JSON.stringify({ headers }));
      }
      return route.fulfill({ status: resp.status(), headers, body });
    } catch {
      return route.fulfill({ status: 503, body: '' }); // offline: fall back to system fonts
    }
  });
}

export const test = base.extend({
  page: async ({ page, browserName }, use) => {
    await useFontCache(page, browserName);
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|favicon|apple-touch-icon|og-image/.test(m.text())) errors.push(`console: ${m.text()}`); });
    page.errors = errors;
    await use(page);
  },
});
export { expect };

/** Open the page with the intro already dismissed. */
export async function openPage(page, query = '') {
  await page.goto(`/?${query ? `${query}&` : ''}intro=0`);
  await page.waitForFunction(() => !!window.Walima);
}

export async function fontsReady(page) {
  await page.evaluate(() => document.fonts.ready.then(() => true));
}

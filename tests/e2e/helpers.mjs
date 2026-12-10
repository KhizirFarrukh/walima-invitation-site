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
    const errors = [], warnings = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error' && !/fonts\.g|favicon|apple-touch-icon|og-image/.test(m.text())) errors.push(`console: ${m.text()}`);
      if (m.type() === 'warning') warnings.push(m.text());
    });
    page.errors = errors;
    page.warnings = warnings;
    await use(page);
  },
});
export { expect };

/** Open the page with the intro already dismissed. Tests read the Urdu page (RTL, Nastaliq, Urdu digits: the
    harder case) unless they pass lang (null = the site's own default, English); the LG-* tests cover the default. */
export async function openPage(page, query = '', { lang = 'ur' } = {}) {
  const q = new URLSearchParams(query);
  if (lang && !q.has('lang')) q.set('lang', lang);
  q.set('intro', '0');
  await page.goto(`/?${q}`);
  await page.waitForFunction(() => !!window.Walima);
}

export async function fontsReady(page) {
  await page.evaluate(() => document.fonts.ready.then(() => true));
}

/** Serve index.html with changed runtime data (e.g. a configured contact), leaving the files alone. */
export async function patchEventData(page, patch) {
  await page.route((url) => /^\/(index\.html)?$/.test(url.pathname) && /^localhost|^127\./.test(url.hostname), async (route) => {
    const resp = await route.fetch();
    const body = (await resp.text()).replace(
      /(<script type="application\/json" id="event-data">)([\s\S]*?)(<\/script>)/,
      (_, a, json, c) => a + JSON.stringify({ ...JSON.parse(json), ...patch }).replace(/</g, '\\u003c') + c,
    );
    await route.fulfill({ response: resp, body });
  });
}

/** Read the page's runtime data block. */
export const eventData = (page) => page.evaluate(() => JSON.parse(document.getElementById('event-data').textContent));

/** Mobile/tablet projects (touch devices). */
export const isMobile = (info) => /android|iphone|ipad/.test(info.project.name);

/** Reveal every section at once and wait until the fades have finished (for axe, contrast and layout checks). */
export async function revealAll(page) {
  await page.evaluate(async () => {
    document.querySelectorAll('.reveal').forEach((e) => e.classList.add('is-in'));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const finite = document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity);
    await Promise.race([Promise.all(finite.map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 2000))]);
  });
}

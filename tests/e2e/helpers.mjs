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

/** Serve changed settings (e.g. a configured contact), leaving the files alone: the same change goes into
    config/site-content.json and config/site-theme.json as fetched, and into the start-up copy inside index.html
    (<script id="site-data">), so the page starts with it and the live check finds nothing different.
    patch = { content(c) { … }, theme(t) { … } }: change the objects in place. */
export async function patchConfig(page, patch) {
  const local = (url) => /^localhost|^127\./.test(url.hostname);
  await page.route((url) => local(url) && /^\/config\/site-(content|theme)\.json$/.test(url.pathname), async (route) => {
    const resp = await route.fetch();
    const json = await resp.json();
    (route.request().url().includes('site-content') ? patch.content : patch.theme)?.(json);
    await route.fulfill({ response: resp, body: JSON.stringify(json) });
  });
  await page.route((url) => local(url) && /^\/(index\.html)?$/.test(url.pathname), async (route) => {
    const resp = await route.fetch();
    const body = (await resp.text()).replace(
      /(<script type="application\/json" id="site-data">)([\s\S]*?)(<\/script>)/,
      (_, a, json, c) => {
        const data = JSON.parse(json);
        patch.content?.(data.content);
        patch.theme?.(data.theme);
        return a + JSON.stringify(data).replace(/</g, '\\u003c') + c;
      },
    );
    await route.fulfill({ response: resp, body });
  });
}

/** The worked-out links the page uses (map, directions, Apple Maps, calendars). */
export const derived = (page) => page.evaluate(() => window.Walima.derived);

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

/** Gradient ("foil") text is painted only inside its element's box, so a deep tail such as «خ» can be cut off.
    Draws each matching element alone, once as it is and once in solid ink, and returns how far (CSS px) the
    gold falls short of the solid letters on each side; all four should be about 0. Needs sharp. */
export async function foilShortfall(page, selector) {
  const { default: sharp } = await import('sharp');
  const out = [];
  const n = await page.locator(selector).count();
  const shown = [];
  for (let i = 0; i < n; i++) if (await page.locator(selector).nth(i).isVisible()) shown.push([i, await page.locator(selector).nth(i).boundingBox()]);
  for (const [i, box] of shown) {
    const pad = box.height; // room for whatever spills out of the box
    const clip = { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad), width: box.width + 2 * pad, height: box.height + 2 * pad };
    const ink = async (solid) => {
      await page.evaluate(([sel, idx, s]) => {
        const t = document.querySelectorAll(sel)[idx];
        let st = document.getElementById('foil-probe');
        if (!st) { st = document.createElement('style'); st.id = 'foil-probe'; document.head.append(st); }
        st.textContent = `body * { visibility: hidden !important; animation: none !important; transition: none !important; }
          html, body { background: #fff !important; }
          .foil-probe-target, .foil-probe-target * { visibility: visible !important; }
          ${s ? '.foil-probe-target { background: none !important; -webkit-text-fill-color: #000 !important; color: #000 !important; }' : ''}`;
        document.querySelectorAll('.foil-probe-target').forEach((e) => e.classList.remove('foil-probe-target'));
        t.classList.add('foil-probe-target');
      }, [selector, i, solid]);
      const png = await page.screenshot({ clip, animations: 'disabled' });
      const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      let top = Infinity, bottom = -1, left = Infinity, right = -1;
      for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
        const k = (y * info.width + x) * 3;
        if (765 - data[k] - data[k + 1] - data[k + 2] > 40) { top = Math.min(top, y); bottom = Math.max(bottom, y); left = Math.min(left, x); right = Math.max(right, x); }
      }
      const s = info.width / clip.width;
      return { top: top / s, bottom: bottom / s, left: left / s, right: right / s };
    };
    const solid = await ink(true), foil = await ink(false);
    out.push({ i, top: foil.top - solid.top, bottom: solid.bottom - foil.bottom, left: foil.left - solid.left, right: solid.right - foil.right });
  }
  await page.evaluate(() => { document.getElementById('foil-probe')?.remove(); document.querySelectorAll('.foil-probe-target').forEach((e) => e.classList.remove('foil-probe-target')); });
  return out;
}

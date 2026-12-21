// Checks the deployed site (plan P8-3): HTTP, headers, file types, social tags, private files
// absent, and a real open of the envelope in Chromium and WebKit with no script errors.
// Usage: node tools/verify-prod.mjs [url]   (defaults to meta.site_url in site/config/site-content.json)
// A protected preview (GREEN): node tools/verify-prod.mjs <preview url> --share "_vercel_share=…" (a Vercel share link's query)
import { readFileSync } from 'node:fs';
import { chromium, webkit, devices } from '@playwright/test';

const content = JSON.parse(readFileSync(new URL('../site/config/site-content.json', import.meta.url), 'utf8'));
const args = process.argv.slice(2);
const shareAt = args.indexOf('--share');
const share = shareAt >= 0 ? args.splice(shareAt, 2)[1] : '';
const base = new URL(args[0] || content.meta.site_url);
let cookie = '';
const failures = [];
const check = (ok, label, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures.push(label);
};
const get = (path, init = {}) => fetch(new URL(path, base), { redirect: 'manual', ...init, headers: { ...(init.headers || {}), ...(cookie ? { cookie } : {}) } });
// a Vercel share link sets a cookie that opens the protected preview for the requests that follow
if (share) {
  const r = await fetch(new URL(`/?${share}`, base), { redirect: 'manual' });
  cookie = (r.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).join('; ');
}

// pages and files
const html = await get('/');
check(html.status === 200, 'index answers 200', html.status);
const page = await html.text();
for (const [path, type] of [['/card.html', 'text/html'], ['/robots.txt', 'text/plain'], ['/assets/og-image.jpg', 'image/jpeg'],
  ['/assets/walima-card.jpg', 'image/jpeg'], ['/assets/apple-touch-icon.png', 'image/png']]) {
  const r = await get(path, { method: 'HEAD' });
  check(r.status === 200 && (r.headers.get('content-type') || '').startsWith(type), `${path} is ${type}`, `${r.status} ${r.headers.get('content-type')}`);
}
const icsName = content.event.calendar.file_name;
const ics = await get('/' + icsName);
check(ics.status === 200 && /^text\/calendar/.test(ics.headers.get('content-type') || ''), 'calendar file is text/calendar', ics.headers.get('content-type'));
check((await ics.text()).startsWith('BEGIN:VCALENDAR'), 'calendar file content');

// the two config files: served, valid JSON, and never kept stale by a cache
for (const name of ['site-content.json', 'site-theme.json']) {
  const r = await get(`/config/${name}`);
  let ok = r.status === 200 && /json/.test(r.headers.get('content-type') || '');
  try { JSON.parse(await r.text()); } catch { ok = false; }
  check(ok, `/config/${name} is served as JSON`, `${r.status} ${r.headers.get('content-type')}`);
  const cc = r.headers.get('cache-control') || '';
  check(/max-age=0|no-cache|must-revalidate/.test(cc), `/config/${name} is checked for changes on every visit`, cc);
}

// headers
const h = html.headers;
check(/noindex/.test(h.get('x-robots-tag') || ''), 'not indexed by search engines');
check(h.get('x-frame-options') === 'DENY', 'cannot be framed');
check(/default-src 'self'/.test(h.get('content-security-policy') || ''), 'content security policy');
check(h.get('x-content-type-options') === 'nosniff', 'nosniff');
check(/max-age=\d+/.test(h.get('strict-transport-security') || ''), 'HTTPS only (HSTS)');
const http = await fetch(`http://${base.host}/`, { redirect: 'manual' }).catch(() => null);
check(!http || [301, 302, 307, 308].includes(http.status), 'plain http redirects to https', http?.status);

// social preview
const og = (p) => (page.match(new RegExp(`<meta property="og:${p}" content="([^"]+)"`)) || [])[1];
// previews always point at the site's own address (meta.site_url), also when a preview copy is checked
const home = new URL(content.meta.site_url);
check(og('url') === home.href, 'og:url is the site address', og('url'));
check(og('image') === new URL(content.meta.share_image, home).href, 'og:image is absolute on the site address', og('image'));
check(!page.includes('example.invalid'), 'no placeholder address left');

// nothing private or source-only is served
for (const path of ['/Scanned-Invitation.pdf', '/package.json', '/plans/progress-log.md', '/README.md', '/ai-agent-rules.md', '/docs/USER-GUIDE.md', '/prompts/walima-site-upgrade-prompt.json', '/tools/sync.mjs', '/.env.local', '/.git/config']) {
  const r = await get(path, { method: 'HEAD' });
  check(r.status === 404, `${path} not served`, r.status);
}

// a real visit in two engines
for (const [name, type, device] of [['Chromium (Android)', chromium, devices['Pixel 7']], ['WebKit (iPhone)', webkit, devices['iPhone 15']]]) {
  const browser = await type.launch();
  const ctx = await browser.newContext({ ...device, locale: 'en-GB', timezoneId: 'Asia/Karachi' });
  const tab = await ctx.newPage();
  const errors = [];
  tab.on('pageerror', (e) => errors.push(e.message));
  // Vercel adds its feedback toolbar (vercel.live) to preview deployments only; the site's own CSP blocks it.
  // That is expected on a preview (GREEN) and never happens on the live site, so it is listed, not failed.
  const previewToolbar = [];
  tab.on('console', (m) => {
    if (m.type() !== 'error') return;
    (share && /vercel\.live/.test(m.text()) ? previewToolbar : errors).push(m.text());
  });
  try {
    if (share) {
      // the share link's cookie; let that first visit finish its own config fetches, or the next navigation aborts
      // them and WebKit reports the aborted fetch as an error of the page
      await tab.goto(new URL(`/?${share}`, base).href, { waitUntil: 'networkidle' });
      errors.length = 0;
    }
    await tab.goto(base.href, { waitUntil: 'load' });
    await tab.locator('#seal').click();
    await tab.locator('#hero-names').waitFor({ state: 'visible', timeout: 8000 });
    await tab.waitForFunction(() => !document.documentElement.classList.contains('is-locked'), null, { timeout: 8000 }).catch(() => {});
    const fonts = await tab.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === 'loaded').length; });
    check(errors.length === 0, `${name}: no script or CSP errors`, errors.slice(0, 3).join(' | '));
    if (previewToolbar.length) console.log(`note ${name}: Vercel's preview toolbar script was blocked by the site's CSP (${previewToolbar.length} message(s); preview only, not on the live site)`);
    check(fonts > 0, `${name}: web fonts load`, `${fonts} faces`);
    check(await tab.locator('#hero-names').isVisible(), `${name}: envelope opens to the invitation`);
    await tab.waitForFunction(() => window.Walima && window.Walima.liveConfig() !== 'pending', null, { timeout: 8000 }).catch(() => {});
    const live = await tab.evaluate(() => window.Walima?.liveConfig());
    check(live === 'same', `${name}: the page loaded both config files and they match the page`, live);
  } catch (e) {
    check(false, `${name}: visit`, e.message.split('\n')[0]);
  }
  await browser.close();
}

console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nall checks passed');
process.exit(failures.length ? 1 : 0);

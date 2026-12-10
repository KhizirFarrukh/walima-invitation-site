// Checks the deployed site (plan P8-3): HTTP, headers, file types, social tags, private files
// absent, and a real open of the envelope in Chromium and WebKit with no script errors.
// Usage: node tools/verify-prod.mjs [url]   (defaults to site.url in event.config.json)
import { readFileSync } from 'node:fs';
import { chromium, webkit, devices } from '@playwright/test';

const config = JSON.parse(readFileSync(new URL('../event.config.json', import.meta.url), 'utf8'));
const base = new URL(process.argv[2] || config.site.url);
const failures = [];
const check = (ok, label, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures.push(label);
};
const get = (path, init) => fetch(new URL(path, base), { redirect: 'manual', ...init });

// pages and files
const html = await get('/');
check(html.status === 200, 'index answers 200', html.status);
const page = await html.text();
for (const [path, type] of [['/card.html', 'text/html'], ['/robots.txt', 'text/plain'], ['/assets/og-image.jpg', 'image/jpeg'],
  ['/assets/walima-card.jpg', 'image/jpeg'], ['/assets/apple-touch-icon.png', 'image/png']]) {
  const r = await get(path, { method: 'HEAD' });
  check(r.status === 200 && (r.headers.get('content-type') || '').startsWith(type), `${path} is ${type}`, `${r.status} ${r.headers.get('content-type')}`);
}
const icsName = config.calendar?.icsFile || (page.match(/"ics":"([^"]+)"/) || [])[1];
const ics = await get('/' + icsName);
check(ics.status === 200 && /^text\/calendar/.test(ics.headers.get('content-type') || ''), 'calendar file is text/calendar', ics.headers.get('content-type'));
check((await ics.text()).startsWith('BEGIN:VCALENDAR'), 'calendar file content');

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
check(og('url') === base.href, 'og:url is this address', og('url'));
check(og('image') === new URL('assets/og-image.jpg', base).href, 'og:image is absolute on this address', og('image'));
check(!page.includes('example.invalid'), 'no placeholder address left');

// nothing private or source-only is served
for (const path of ['/Scanned-Invitation.pdf', '/event.config.json', '/package.json', '/plans/progress-log.md', '/README.md', '/tools/sync.mjs', '/.env.local', '/.git/config']) {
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
  tab.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    await tab.goto(base.href, { waitUntil: 'load' });
    await tab.locator('#seal').click();
    await tab.locator('#hero-names').waitFor({ state: 'visible', timeout: 8000 });
    await tab.waitForFunction(() => !document.documentElement.classList.contains('is-locked'), null, { timeout: 8000 }).catch(() => {});
    const fonts = await tab.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === 'loaded').length; });
    check(errors.length === 0, `${name}: no script or CSP errors`, errors.slice(0, 3).join(' | '));
    check(fonts > 0, `${name}: web fonts load`, `${fonts} faces`);
    check(await tab.locator('#hero-names').isVisible(), `${name}: envelope opens to the invitation`);
  } catch (e) {
    check(false, `${name}: visit`, e.message.split('\n')[0]);
  }
  await browser.close();
}

console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nall checks passed');
process.exit(failures.length ? 1 : 0);

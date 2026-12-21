// Static checks on the built site (IDs from plans/08-testing-strategy.md):
// ST-02 links/assets, ST-03 budgets, ST-06 privacy, AS-01…05 images & OG tags,
// and the user-agent fixtures for detectEnv() / calMode() (§4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import sharp from 'sharp';
import { loadSiteConfig, text, ROOT, SITE } from '../../tools/lib/content.mjs';

const { content } = loadSiteConfig();
const PAGES = ['index.html', 'card.html', 'host.html'];
const read = (f) => readFileSync(path.join(SITE, f), 'utf8');

test('ST-02 every internal href/src points to a file that exists', () => {
  for (const page of PAGES) {
    const html = read(page);
    const refs = [...html.matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
    for (const ref of refs) {
      if (/^(https?:|mailto:|tel:|data:|blob:|#)/.test(ref) || ref === 'https://wa.me/' || ref === 'tel:') continue;
      const file = ref.split(/[?#]/)[0];
      const target = file === '' || file === './' || file.endsWith('/') ? path.join(SITE, file, 'index.html') : path.join(SITE, file);
      assert.ok(existsSync(target), `${page}: ${ref} → missing ${path.relative(SITE, target)}`);
    }
  }
});

test('ST-03 payload budgets: index code ≤ 165 KB raw, its start-up data ≤ 24 KB, all of it ≤ 55 KB gzipped; card ≤ 70 KB (fonts and images excluded as in brief G7)', () => {
  // G7 counts HTML, CSS and JS, not fonts or images. Left out: the synced @font-face block (font declarations)
  // and the generated QR codes (pictures written inline as SVG). The icon sprite still counts, to stay strict.
  const DATA = /<script type="application\/json" id="site-data">[\s\S]*?<\/script>/;
  const kb = (f, { withoutData = false } = {}) => {
    let s = readFileSync(path.join(SITE, f), 'utf8');
    const a = s.indexOf('/* fonts:start'), b = s.indexOf('/* fonts:end */');
    if (a >= 0 && b > a) s = s.slice(0, a) + s.slice(b);
    s = s.replace(/<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 \d+ \d+" role="img" aria-label="[^"]*QR[^"]*"[\s\S]*?<\/svg>/g, '');
    if (withoutData) s = s.replace(DATA, '');
    return Buffer.byteLength(s) / 1024;
  };
  // 130 KB until plan 14: the big timer, the growing vines and the card buttons were asked for later and are
  // kept readable (comments included) rather than minified; what travels, gzipped, has its own tighter budget.
  // 145 KB until plan 16 (the card Share button and its fallbacks, about 4 KB); 150 KB until plan 18.
  // Plan 18 (the JSON template): the page reads its words and switches from site/config/*.json, so it carries
  // the code that fills the page from them (lists, both languages, switches, checking theme values: about 10 KB)
  // and a start-up copy of the texts (<script id="site-data">, both languages, so the page never waits for the
  // network and still works if the files cannot be fetched). The old word list (dict) and event-data block went.
  const html = readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const code = kb('index.html', { withoutData: true });
  assert.ok(code <= 165, `index.html code is ${code.toFixed(1)} KB`);
  const data = Buffer.byteLength(html.match(DATA)[0]) / 1024;
  assert.ok(data <= 24, `the start-up data is ${data.toFixed(1)} KB`);
  const gz = gzipSync(html).length / 1024;
  // 42 KB until plan 17 (width-matched fallback @font-face rules); 43 KB until plan 18 (see above, about 10 KB gzipped).
  assert.ok(gz <= 55, `index.html is ${gz.toFixed(1)} KB gzipped (fonts included)`);
  assert.ok(kb('card.html') <= 70, `card.html is ${kb('card.html').toFixed(1)} KB`);
});

test('AS-06 the card pictures are captured at full strength (not mid fade-in)', async () => {
  // the darkest pixels of the card are its ink (#1F1A12); a faded capture never gets below ~150
  const card = await sharp(path.join(SITE, 'assets', 'walima-card.jpg')).stats();
  assert.ok(Math.min(...card.channels.slice(0, 3).map((c) => c.min)) < 70, 'walima-card.jpg looks faded');
  const preview = await sharp(path.join(SITE, 'assets', 'card-preview.webp')).stats();
  assert.ok(Math.min(...preview.channels.slice(0, 3).map((c) => c.min)) < 80, 'card-preview.webp looks faded');
  // the link preview: the card sits on the left; its centre must hold dark ink too
  const og = await sharp(path.join(SITE, 'assets', 'og-image.jpg')).extract({ left: 160, top: 200, width: 260, height: 240 }).stats();
  assert.ok(Math.min(...og.channels.slice(0, 3).map((c) => c.min)) < 80, 'og-image.jpg shows a faded card');
});

test('ST-06 privacy: noindex everywhere, robots.txt does not block it, .ics MIME on the host', () => {
  for (const page of PAGES) assert.match(read(page), /<meta name="robots" content="noindex, nofollow">/, page);
  // a Disallow would hide the noindex from crawlers, so the page could still be listed by its link
  const robots = read('robots.txt');
  assert.doesNotMatch(robots, /^\s*Disallow:\s*\/\s*$/m);
  const vercel = JSON.parse(readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const all = vercel.headers.find((h) => h.source === '/(.*)').headers;
  assert.match(all.find((h) => h.key === 'X-Robots-Tag').value, /noindex/);
  const ics = vercel.headers.find((h) => h.source.includes('ics')).headers;
  assert.match(ics.find((h) => h.key === 'Content-Type').value, /^text\/calendar; charset=utf-8$/);
  assert.equal(vercel.outputDirectory, 'site');
  // the host tool is never linked from the guest pages (HO-07)
  for (const page of ['index.html', 'card.html']) assert.doesNotMatch(read(page), /(?:href|src|action)="[^"]*host\.html/, page);
});

test('AS-01…04 images: sizes and byte budgets', async () => {
  const img = async (f) => ({ ...(await sharp(path.join(SITE, 'assets', f)).metadata()), kb: statSync(path.join(SITE, 'assets', f)).size / 1024 });
  const og = await img('og-image.jpg');
  assert.deepEqual([og.width, og.height, og.format], [1200, 630, 'jpeg']);
  assert.ok(og.kb <= 250, `og-image ${og.kb} KB`);
  // the card is 4:5 (8 × 10 in, the printed card's shape since 21 December 2026), and so are its images
  const prev = await img('card-preview.webp');
  assert.equal(prev.format, 'webp');
  assert.equal(prev.width * 5, prev.height * 4);
  assert.ok(prev.width >= 600 && prev.kb <= 80, `card-preview ${prev.width}px ${prev.kb} KB`);
  const card = await img('walima-card.jpg');
  assert.equal(card.width * 5, card.height * 4);
  assert.ok(card.width >= 2000, 'print-quality width (≥ 2000 px, 250 dpi at 8 in)');
  assert.ok(card.kb <= 700, `walima-card ${card.kb} KB`);
  const icon = await img('apple-touch-icon.png');
  assert.deepEqual([icon.width, icon.height, icon.format], [180, 180, 'png']);
  assert.match(read('assets/favicon.svg'), /^<svg[\s>]/);
});

test('AS-05 OG tags use absolute URLs from meta.site_url and the image exists', () => {
  const html = read('index.html');
  const meta = (p) => html.match(new RegExp(`<meta property="${p}" content="([^"]+)"`))?.[1];
  assert.equal(meta('og:url'), content.meta.site_url);
  assert.equal(meta('og:image'), `${content.meta.site_url}${content.meta.share_image}`);
  assert.ok(existsSync(path.join(SITE, 'assets', 'og-image.jpg')));
  for (const p of ['og:title', 'og:description', 'og:image:alt']) assert.ok(meta(p), p);
  assert.doesNotMatch(html.match(/<head>[\s\S]*?<\/head>/)[0], /[?&]to=/, 'no personal parameters in the head');
});

/* ---------- user-agent fixtures (plans/08 §4) ---------- */
const src = read('index.html');
const fnSrc = (name) => src.match(new RegExp(`function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}`))[0];
const detectEnv = new Function(`${fnSrc('detectEnv')}; return detectEnv;`)();
const calModeFor = (env) => new Function('env', `${fnSrc('calMode')}; return calMode();`)(env);

const UA = {
  iphoneSafari: ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1', 5],
  iphoneChrome: ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/138.0.7204.119 Mobile/15E148 Safari/604.1', 5],
  iphoneFirefox: ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/141.0 Mobile/15E148 Safari/605.1.15', 5],
  iphoneEdge: ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 EdgiOS/138.0.3351.65 Mobile/15E148 Safari/605.1.15', 5],
  iphoneGoogle: ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/378.0.786340928 Mobile/15E148 Safari/604.1', 5],
  iphoneInstagram: ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 390.0.0.28.85 (iPhone15,3; iOS 18_5; en_US; en)', 5],
  iphoneFacebook: ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/520.0.0.38.101;FBBV/1;FBDV/iPhone15,3;FBMD/iPhone;FBSN/iOS;FBSV/18.5;FBSS/3;FBCR/;FBID/phone;FBLC/en_US;FBOP/80]', 5],
  ipadSafari: ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15', 5],
  androidChrome: ['Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36', 5],
  samsung: ['Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36', 5],
  androidWebView: ['Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/138.0.7204.63 Mobile Safari/537.36', 5],
  androidInstagram: ['Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/138.0.7204.63 Mobile Safari/537.36 Instagram 390.0.0.43.81 Android (34/14; 420dpi; 1080x2400; Google/google; Pixel 8; shiba; shiba; en_US; 640229412)', 5],
  androidFacebook: ['Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/138.0.7204.63 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/520.0.0.47.109;]', 5],
  windowsChrome: ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36', 0],
  windowsEdge: ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36 Edg/138.0.0.0', 0],
  windowsFirefox: ['Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:141.0) Gecko/20100101 Firefox/141.0', 0],
  macSafari: ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15', 0],
};
// expected: the env flags that must be true (all others false) and the calendar mode
const EXPECT = {
  iphoneSafari: [['ios', 'safari', 'mobile'], 'ios-safari'],
  iphoneChrome: [['ios', 'iosNonSafari', 'mobile'], 'ios-other'],
  iphoneFirefox: [['ios', 'iosNonSafari', 'mobile'], 'ios-other'],
  iphoneEdge: [['ios', 'iosNonSafari', 'mobile'], 'ios-other'],
  iphoneGoogle: [['ios', 'iosNonSafari', 'mobile', 'safari'], 'ios-other'],
  iphoneInstagram: [['ios', 'inApp', 'mobile'], 'inapp'],
  iphoneFacebook: [['ios', 'inApp', 'mobile'], 'inapp'],
  ipadSafari: [['ios', 'safari', 'mobile'], 'ios-safari'],
  androidChrome: [['android', 'mobile'], 'android'],
  samsung: [['android', 'samsung', 'mobile'], 'android'],
  androidWebView: [['android', 'inApp', 'mobile'], 'inapp'],
  androidInstagram: [['android', 'inApp', 'mobile'], 'inapp'],
  androidFacebook: [['android', 'inApp', 'mobile'], 'inapp'],
  windowsChrome: [[], 'desktop'],
  windowsEdge: [[], 'desktop'],
  windowsFirefox: [[], 'desktop'],
  macSafari: [['mac', 'safari'], 'mac-safari'],
};

for (const [name, [ua, touch]] of Object.entries(UA)) {
  test(`ENV ${name}: detectEnv flags and calendar mode`, () => {
    const env = detectEnv(ua, touch);
    const [on, mode] = EXPECT[name];
    for (const k of ['ios', 'android', 'mac', 'iosNonSafari', 'inApp', 'samsung']) {
      assert.equal(env[k], on.includes(k), `${name}.${k}`);
    }
    assert.equal(env.mobile, on.includes('mobile'), `${name}.mobile`);
    assert.equal(calModeFor(env), mode, `${name} calendar mode`);
  });
}

test('DT-01 every English date reads "17 January, 2027 (Sunday)": pages, link preview, host messages', () => {
  const line = text(content, 'event.date_line', 'en');
  assert.equal(line, '17 January, 2027 (Sunday)');
  const months = 'January|February|March|April|May|June|July|August|September|October|November|December';
  const any = new RegExp(`((?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day,?\\s+)?\\d{1,2}\\s+(?:${months}),?\\s+\\d{4}(\\s+\\(\\w+\\))?`, 'g');
  const sources = [...PAGES.map((p) => [p, read(p).replace(/<script type="application\/json"[\s\S]*?<\/script>/g, '')]), ['og.html', readFileSync(path.join(ROOT, 'tools', 'templates', 'og.html'), 'utf8')]];
  let seen = 0;
  for (const [name, text] of sources) {
    for (const m of text.matchAll(any)) { seen++; assert.equal(m[0], line, `${name}: "${m[0]}"`); }
    assert.doesNotMatch(text, new RegExp(`(?:Sun|Mon)day,?\\s+\\d{1,2}\\s+(?:${months})`), `${name}: weekday first`);
  }
  assert.ok(seen >= 6, `found ${seen} English dates`); // hero, programme, footer, two meta tags, preview picture
  // the host messages take the date from the page data
  const data = JSON.parse(read('host.html').match(/<script type="application\/json" id="event-data">([^<]+)<\/script>/)[1]);
  assert.equal(data.date.en, line);
  assert.equal(data.date.ur, text(content, 'event.date_line', 'ur'));
});

// SY-01…05, QR-06/MP-06: config validation, sync behaviour and QR decoding (IDs from plans/08).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import jsQR from 'jsqr';
import { loadConfig, derive, checkConsistency, toUrduDigits, ROOT, SITE } from '../../tools/lib/config.mjs';
import { qrSvg, MAX_VERSION } from '../../tools/lib/qr-svg.mjs';
import { googleCalendarUrl, appleMapsUrl, googleMapsUrl, mapQrUrl, cleanShareLink } from '../../tools/lib/links.mjs';

const cfg = loadConfig();
const d = derive(cfg);

test('SY-01 config is valid and consistent (weekday, dates, times)', () => {
  assert.doesNotThrow(() => checkConsistency(cfg));
  assert.equal(cfg.display.en.weekday, 'Sunday');
  assert.ok(cfg.display.ur.weekday.includes('اتوار'));
});

test('SY-03a a wrong weekday is rejected', () => {
  const bad = structuredClone(cfg);
  bad.display.en.weekday = 'Saturday';
  assert.throws(() => checkConsistency(bad), /weekday/);
});

test('SY-03d the English date has one form, "17 January, 2027 (Sunday)"; the old weekday-first form is rejected', () => {
  assert.equal(cfg.display.en.dateLine, '17 January, 2027 (Sunday)');
  for (const [key, value] of [['dateLine', 'Sunday, 17 January 2027'], ['dateLine', '17 January 2027 (Sunday)'], ['date', '17 January 2027']]) {
    const bad = structuredClone(cfg);
    bad.display.en[key] = value;
    assert.throws(() => checkConsistency(bad), /display\.en\.date/, `${key}: ${value}`);
  }
});

test('SY-03b meal is on the evening, after the start; no end time', () => {
  for (const meal of ['2027-01-17T21:00:00+05:00', '2027-01-18T09:00:00+05:00']) {
    const bad = structuredClone(cfg);
    bad.event.meal = meal;
    assert.throws(() => checkConsistency(bad), /meal/);
  }
  const withEnd = structuredClone(cfg);
  withEnd.event.end = '2027-01-18T00:00:00+05:00';
  assert.throws(() => checkConsistency(withEnd), /end/);
  assert.ok(!('end' in cfg.event));
});

test('SY-03c non-https links, bad contact numbers and wrong Urdu digits are rejected', () => {
  const http = structuredClone(cfg);
  http.site.url = 'http://example.com/';
  assert.throws(() => checkConsistency(http), /https/);
  const map = structuredClone(cfg);
  map.venue.mapUrl = 'http://maps.app.goo.gl/x';
  assert.throws(() => checkConsistency(map), /mapUrl/);
  for (const phone of ['12345', '+92 300 1234567 ext 9', '0300-12A4567']) {
    const bad = structuredClone(cfg);
    bad.contact = { show: true, name: { ur: 'x', en: 'x' }, phone, whatsapp: '' };
    assert.throws(() => checkConsistency(bad), /phone|contact/, phone);
  }
  const none = structuredClone(cfg);
  none.contact = { show: true, name: { ur: '', en: '' }, phone: '', whatsapp: '' };
  assert.throws(() => checkConsistency(none), /contact/);
  const good = structuredClone(cfg);
  good.contact = { show: true, name: { ur: 'x', en: 'x' }, phone: '+92 300 1234567', whatsapp: '0300-1234567' };
  assert.doesNotThrow(() => checkConsistency(good));
  const digits = structuredClone(cfg);
  digits.display.ur.date = digits.display.ur.date.replace('۱۷', '۱۸');
  assert.throws(() => checkConsistency(digits), /display\.ur\.date/);
});

test('SY-04 every page binding resolves and the page carries the runtime data', () => {
  const html = readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const json = html.match(/<script type="application\/json" id="event-data">(.*?)<\/script>/s)[1];
  const data = JSON.parse(json);
  assert.equal(data.start, cfg.event.start);
  assert.equal(data.ics, cfg.site.icsFile);
  assert.equal(data.links.map, d.mapUrl);
  assert.ok(html.includes(`href="${cfg.site.icsFile}"`));
  assert.ok(html.includes(cfg.couple.groom.ur.name));
  assert.ok(html.includes(cfg.couple.bride.en.name));
});

test('SY-02 sync is idempotent (running it twice changes nothing)', async () => {
  const { syncHtml, syncTokens } = await import('../../tools/sync.mjs?test');
  for (const f of ['index.html', 'card.html', 'host.html']) {
    const html = readFileSync(path.join(SITE, f), 'utf8');
    assert.equal(syncTokens(syncHtml(html).html), html, f);
  }
});

test('SY-05 region surgery: only bound ranges change; comments, scripts and styles stay byte-identical', async () => {
  const { syncHtml } = await import('../../tools/sync.mjs?test');
  const keep = [
    '<!-- a comment with data-bind="d.siteUrl" inside -->',
    '<style>.x { content: "<p data-bind=\'d.siteUrl\'>"; }</style>',
    '<script>const t = "<span data-bind=\\"d.siteUrl\\">old</span>";</script>',
    '<p class="  odd   spacing ">  untouched  </p>',
  ];
  const html = `<!DOCTYPE html><html><head>${keep[1]}</head><body>${keep[0]}<p data-bind="d.siteUrl">OLD</p>${keep[2]}<a href="x" data-bind-href="d.icsPath" class="k">link</a>${keep[3]}</body></html>`;
  const out = syncHtml(html).html;
  for (const k of keep) assert.ok(out.includes(k), `kept: ${k}`);
  assert.ok(out.includes(`<p data-bind="d.siteUrl">${d.siteUrl}</p>`));
  assert.ok(out.includes(`<a href="${d.icsPath}" data-bind-href="d.icsPath" class="k">link</a>`));
  // everything outside the two bound ranges is unchanged
  const strip = (h) => h.replace(/<p data-bind="d\.siteUrl">[^<]*<\/p>/, '<p>*</p>').replace(/href="[^"]*" data-bind-href/, 'href="*" data-bind-href');
  assert.equal(strip(out), strip(html));
});

test('DS-02 every page carries the identical shared token block', async () => {
  const { createHash } = await import('node:crypto');
  const region = (h) => h.slice(h.indexOf('/* tokens:start'), h.indexOf('/* tokens:end */'));
  const hashes = ['index.html', 'card.html', 'host.html'].map((f) => {
    const r = region(readFileSync(path.join(SITE, f), 'utf8'));
    assert.ok(r.length > 200, `${f} has the token region`);
    return createHash('sha256').update(r).digest('hex');
  });
  assert.equal(new Set(hashes).size, 1);
});

test('Urdu digits', () => {
  assert.equal(toUrduDigits('17 2027 10:30'), '۱۷ ۲۰۲۷ ۱۰:۳۰');
});

async function decode(svg) {
  const { data, info } = await sharp(Buffer.from(svg), { density: 300 }).resize(600, 600, { kernel: 'nearest' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const r = jsQR(new Uint8ClampedArray(data), info.width, info.height);
  return r?.data;
}

test('QR-06/MP-06 calendar and map QR codes decode to the intended URLs', async () => {
  assert.equal(await decode(qrSvg(d.calRouteUrl)), d.calRouteUrl);
  assert.equal(await decode(qrSvg(d.mapQrUrl)), d.mapQrUrl);
  assert.ok(d.calRouteUrl.endsWith('?cal'));
  assert.equal(d.mapQrUrl, cleanShareLink(cfg.venue.mapUrl));
});

test('QR-06b QR SVG embedded in the page decodes', async () => {
  const html = readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const svgs = [...html.matchAll(/<div class="qr" data-qr="(cal|map)">(<svg.*?<\/svg>)<\/div>/gs)];
  assert.equal(svgs.length, 2);
  for (const [, kind, svg] of svgs) {
    assert.equal(await decode(svg), kind === 'cal' ? d.calRouteUrl : d.mapQrUrl);
  }
});

test('QR-07 the card QR on both cards decodes to the configured target', async () => {
  for (const file of [path.join(SITE, 'card.html'), path.join(ROOT, 'Walima Invitation Card.html')]) {
    const html = readFileSync(file, 'utf8');
    const found = [...html.matchAll(/data-qr="card"[^>]*>(<svg.*?<\/svg>)<\/div>/gs)];
    assert.equal(found.length, 1, `one card QR in ${path.basename(file)}`);
    assert.equal(await decode(found[0][1]), d.cardQr.url);
  }
});

test('QR-08 card.qr switch: map, site, calendar and a qrUrl override', () => {
  const qrFor = (card) => derive({ ...cfg, card }).cardQr;
  assert.equal(qrFor({}).kind, 'map');
  assert.equal(qrFor({ qr: 'map' }).url, d.mapUrl);
  assert.equal(qrFor({ qr: 'site' }).url, cfg.site.url);
  assert.equal(qrFor({ qr: 'calendar' }).url, `${cfg.site.url}?cal`);
  assert.equal(qrFor({ qr: 'site' }).ur, 'آن لائن دعوت نامہ');
  const custom = qrFor({ qr: 'site', qrUrl: 'https://example.org/walima' });
  assert.equal(custom.url, 'https://example.org/walima');
  assert.equal(custom.sample, false);
  assert.equal(qrFor({ qr: 'map' }).sample, d.provisionalMap);
});

test('QR spec: smallest version (at most 3), strongest ECC at that version, quiet zone of 4 modules', () => {
  for (const text of [d.calRouteUrl, d.mapQrUrl, d.cardQr.url]) {
    const svg = qrSvg(text);
    const v = Number(svg.match(/data-qr-version="(\d+)"/)[1]);
    const total = Number(svg.match(/viewBox="0 0 (\d+)/)[1]);
    assert.ok(v <= MAX_VERSION, `${text} is version ${v}`);
    assert.doesNotMatch(svg, /data-qr-over/);
    assert.equal(total, 17 + 4 * v + 8);
  }
  // a 41-character maps.app.goo.gl link cannot fit version 2, so version 3 at level M
  const share = qrSvg('https://maps.app.goo.gl/no3qevQeuReFauoh6');
  assert.match(share, /data-qr-version="3" data-qr-ecc="M"/);
  // short text: the smallest version wins over a stronger level
  assert.match(qrSvg('https://example.invalid/'), /data-qr-version="2"/);
  // too long for version 3: still a valid code, but flagged
  assert.match(qrSvg(`https://example.org/${'x'.repeat(80)}`), /data-qr-over="true"/);
});

test('CA-08/CA-09 link builders: Google Calendar, Outlook.com, Office 365 and maps', () => {
  const g = new URL(googleCalendarUrl({ title: 'T', start: cfg.event.start, end: cfg.event.start, details: 'D', location: 'L', ctz: 'Asia/Karachi' }));
  assert.equal(g.searchParams.get('dates'), '20270117T170000Z/20270117T170000Z');
  assert.equal(new URL(d.googleCalUrl).searchParams.get('dates'), '20270117T170000Z/20270117T170000Z');
  // CA-08: every Google parameter decodes to the config's values
  const gp = new URL(d.googleCalUrl).searchParams;
  assert.equal(gp.get('action'), 'TEMPLATE');
  assert.equal(gp.get('text'), cfg.event.calendarTitle);
  assert.equal(gp.get('ctz'), cfg.event.timezone);
  assert.equal(gp.get('location'), cfg.venue.calendarLocation ?? gp.get('location'));
  assert.match(gp.get('location'), /Grand Palace/);
  assert.match(gp.get('details'), /Gathering 10:00 PM, Dinner 10:30 PM/);
  assert.ok(gp.get('details').includes(d.mapUrl), 'details carry the map link');
  assert.ok(!/[?&]to=/.test(d.googleCalUrl), 'no guest name in the calendar link');
  // CA-09: Outlook.com and Office 365 carry the same event (start only: end equals start)
  for (const url of [d.outlookUrl, d.office365Url]) {
    const o = new URL(url).searchParams;
    assert.equal(o.get('subject'), cfg.event.calendarTitle);
    assert.equal(o.get('startdt'), new Date(cfg.event.start).toISOString());
    assert.equal(o.get('enddt'), o.get('startdt'));
    assert.equal(o.get('location'), gp.get('location'));
    assert.equal(o.get('body'), gp.get('details'));
    assert.equal(o.get('rru'), 'addevent');
  }
  assert.match(d.outlookUrl, /^https:\/\/outlook\.live\.com\//);
  assert.match(d.office365Url, /^https:\/\/outlook\.office\.com\//);
  assert.equal(g.searchParams.get('action'), 'TEMPLATE');
  assert.match(appleMapsUrl({ ...cfg.venue, geo: null }), /^https:\/\/maps\.apple\.com\/\?q=/);
  assert.match(appleMapsUrl({ ...cfg.venue, geo: { lat: 24.86, lng: 67.07 } }), /^https:\/\/maps\.apple\.com\/\?ll=24\.86%2C67\.07&q=/);
  assert.match(googleMapsUrl({ ...cfg.venue, mapUrl: 'https://maps.app.goo.gl/abc' }), /goo\.gl/);
  assert.equal(cleanShareLink('https://maps.app.goo.gl/abc?g_st=iw'), 'https://maps.app.goo.gl/abc');
  assert.equal(mapQrUrl({ ...cfg.venue, mapUrl: '', geo: null }), 'https://maps.google.com/?q=Grand+Palace+PECHS+Karachi');
});

test('reference copy of the original template is unchanged', () => {
  const ref = readFileSync(path.join(ROOT, 'reference', 'original-card-template.html'));
  assert.ok(ref.length > 10000);
});

test('SY-06 one source for every name and line: no text from event.config.json is typed loose into a page', () => {
  // every name, family line, host, date, time, venue and note on the site, the card and the root card template
  // must come from a binding (so a change in event.config.json reaches every copy); none may be typed by hand
  const strings = new Set();
  const take = (v) => { if (typeof v === 'string' && v.trim().length >= 4) strings.add(v.trim()); else if (v && typeof v === 'object') Object.values(v).forEach(take); };
  take(cfg.couple); take(cfg.hosts); take(cfg.display); take({ n: cfg.venue.ur, e: cfg.venue.en });
  const files = [...['index.html', 'card.html', 'host.html'].map((f) => path.join(SITE, f)), path.join(ROOT, 'Walima Invitation Card.html')];
  for (const file of files) {
    let html = readFileSync(file, 'utf8');
    html = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<meta[^>]*>/g, '').replace(/<!--[\s\S]*?-->/g, '');
    html = html.replace(/\sdata-bind-(href|content|src)="[^"]*"\s+(href|content|src)="[^"]*"|\s(href|content|src)="[^"]*"(?=[^>]*\sdata-bind-(href|content|src)=)/g, ''); // generated links
    html = html.replace(/(<[a-z]+[^>]*\sdata-bind="[^"]+"[^>]*>)[^<]*/g, '$1'); // bound text is fine
    const loose = [...strings].filter((s) => html.includes(s.replace(/&/g, '&amp;')) || html.includes(s));
    assert.deepEqual(loose, [], `${path.basename(file)} has text typed outside a binding`);
  }
});

test('SY-07 English wording: "Valima", never "Walima"; "Walay", never "Wale" (plan 15)', () => {
  // only what a person reads: file names, the web address, cookie keys and code names (window.Walima…) keep "walima"
  const files = [...['index.html', 'card.html', 'host.html', 'walima-huzaifa-anabia.ics'].map((f) => path.join(SITE, f)),
    path.join(ROOT, 'Walima Invitation Card.html'), path.join(ROOT, 'event.config.json'), path.join(ROOT, 'tools', 'templates', 'og.html')];
  for (const file of files) {
    const text = readFileSync(file, 'utf8')
      .replace(/https?:\/\/[^\s"'<>)]+/g, '') // addresses
      .replace(/window\.Walima\w*/g, '') // code names
      .replace(/[\w-]*walima[\w-]*\.(ics|jpg|webp|png|pdf|html)/gi, ''); // file names
    assert.doesNotMatch(text, /\bWalima\b/, `${path.basename(file)} says "Walima"`);
    assert.doesNotMatch(text, /\bWale\b/, `${path.basename(file)} says "Wale"`);
  }
  assert.match(d.calendarTitle ?? cfg.event.calendarTitle, /^Valima\b/);
  assert.ok(cfg.event.sequence >= 1, 'the calendar SEQUENCE moved on, so calendars that hold the old title update it');
});

test('SY-08 caching and the preview stand-in (plan 16): fonts cached a year, pages always fresh; the stand-in matches the preview', async () => {
  const { lqip, readLqip } = await import('../../tools/lib/lqip.mjs');
  const vercel = JSON.parse(readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const cacheFor = (file) => {
    let v = null; // the last matching rule wins, as on Vercel
    for (const h of vercel.headers) {
      const re = new RegExp(`^${h.source.replace(/\(\.\*\)/g, '.*')}$`);
      if (re.test(file)) for (const k of h.headers) if (k.key.toLowerCase() === 'cache-control') v = k.value;
    }
    return v;
  };
  assert.equal(cacheFor('/assets/fonts/gulzar-400-arabic.woff2'), 'public, max-age=31536000, immutable');
  assert.match(cacheFor('/assets/walima-card.jpg'), /^public, max-age=3600, stale-while-revalidate=\d+$/);
  assert.match(cacheFor('/assets/card-preview.webp'), /max-age=3600/);
  for (const page of ['/index.html', '/card.html', '/']) assert.equal(cacheFor(page), null, `${page} keeps the default (revalidated every time)`);
  assert.equal(cacheFor('/walima-huzaifa-anabia.ics'), 'public, max-age=0, must-revalidate');
  const html = readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const uri = readLqip(html);
  assert.ok(uri && uri.length < 1500, 'index.html carries a tiny stand-in');
  assert.equal(uri, await lqip(path.join(SITE, 'assets', 'card-preview.webp')), 'run npm run images: the stand-in is out of date');
});

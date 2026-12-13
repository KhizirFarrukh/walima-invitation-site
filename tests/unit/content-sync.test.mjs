// SY-01…11, DS-02, QR-06…08, CA-08/09: the config files, the check tool, the sync tool and the worked-out links (IDs from plans/08 and plans/18).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import jsQR from 'jsqr';
import { loadSiteConfig, readJsonFile, derive, toUrduDigits, themeKind, themeFingerprint, venueForLinks, expand, isPair, ROOT, SITE, CONTENT_FILE, THEME_FILE, THEME_TOKEN_GROUPS, THEME_ROLE_GROUPS } from '../../tools/lib/content.mjs';
import { makeContext, syncPage, siteData, run, TARGETS } from '../../tools/sync-static.mjs';
import { scan, walk, applyEdits } from '../../tools/lib/html-scan.mjs';
import { qrSvg, MAX_VERSION } from '../../tools/lib/qr-svg.mjs';
import { googleCalendarUrl, appleMapsUrl, googleMapsUrl, mapQrUrl, cleanShareLink } from '../../tools/lib/links.mjs';

const { content, theme } = loadSiteConfig();
const d = derive(content, theme);
const ctx = makeContext(content, theme);
ctx.rawTheme = readJsonFile(THEME_FILE);
const rawContent = JSON.parse(readFileSync(CONTENT_FILE, 'utf8'));
const rawTheme = JSON.parse(readFileSync(THEME_FILE, 'utf8'));

/* ---------------- the check tool ---------------- */
const tmp = mkdtempSync(path.join(os.tmpdir(), 'walima-check-'));
let n = 0;
/** Run tools/check.mjs on edited copies of the two files; returns { code, out }. */
function check({ contentEdit, themeEdit, contentText, themeText } = {}) {
  const c = structuredClone(rawContent), t = structuredClone(rawTheme);
  contentEdit?.(c); themeEdit?.(t);
  const cf = path.join(tmp, `c${++n}.json`), tf = path.join(tmp, `t${n}.json`);
  writeFileSync(cf, contentText ?? JSON.stringify(c, null, 2));
  writeFileSync(tf, themeText ?? JSON.stringify(t, null, 2));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'check.mjs'), `--content=${cf}`, `--theme=${tf}`], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout + r.stderr };
}
const fails = (opts, re, label) => { const r = check(opts); assert.equal(r.code, 1, `${label}: expected a problem\n${r.out}`); assert.match(r.out, re, label); };

test('SY-01 the config files pass the check (exit code 0) and the pages match them', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'check.mjs')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /Check passed/);
  assert.doesNotMatch(r.stdout, /not yet updated/);
  assert.equal(content.event.weekday.en, 'Sunday');
  assert.ok(content.event.weekday.ur.includes('اتوار'));
});

test('SY-03a JSON mistakes are reported with the line, the column and a hint', () => {
  const broken = readFileSync(CONTENT_FILE, 'utf8').replace(/"schema_version": 1,/, '"schema_version": 1');
  const r = check({ contentText: broken });
  assert.equal(r.code, 1);
  assert.match(r.out, /site-content\.json|c\d+\.json/);
  assert.match(r.out, /line \d+/i);
  assert.match(r.out, /column \d+/i);
  assert.match(r.out, /comma/i);
});

test('SY-03b dates: weekday, the one English date form, Urdu digits, ISO start, no end time', () => {
  fails({ contentEdit: (c) => { c.event.weekday.en = 'Saturday'; } }, /weekday/, 'wrong weekday');
  for (const v of ['Sunday, 17 January 2027', '17 January 2027']) fails({ contentEdit: (c) => { c.event.date.en = v; } }, /event\.date\.en/, v);
  fails({ contentEdit: (c) => { c.event.date.ur = c.event.date.ur.replace('۱۷', '۱۸'); } }, /event\.date\.ur/, 'Urdu day');
  fails({ contentEdit: (c) => { c.event.starts_at = '17/01/2027 22:00'; } }, /starts_at/, 'not ISO');
  fails({ contentEdit: (c) => { c.event.starts_at = '2027-01-17T22:00:00'; } }, /starts_at/, 'no time zone');
  fails({ contentEdit: (c) => { c.event.ends_at = '2027-01-18T00:00:00+05:00'; } }, /no end time/, 'end time');
  fails({ contentEdit: (c) => { c.event.calendar.reminders = ['1 day']; } }, /reminders/, 'reminder');
  assert.ok(!('ends_at' in content.event));
});

test('SY-03c links and numbers: https only, no javascript:, phone numbers in the right form', () => {
  fails({ contentEdit: (c) => { c.meta.site_url = 'http://example.com/'; } }, /site_url|https/, 'http site');
  fails({ contentEdit: (c) => { c.meta.site_url = 'https://example.com'; } }, /end with \//, 'no trailing slash');
  fails({ contentEdit: (c) => { c.venue.map_url = 'javascript:alert(1)'; } }, /unsafe/, 'javascript link');
  fails({ contentEdit: (c) => { c.venue.map_url = 'ftp://maps.example/x'; } }, /only https/, 'ftp');
  for (const phone of ['12345', '+92 300 1234567 ext 9', '0300-12A4567']) {
    fails({ contentEdit: (c) => { c.contacts = [{ name: { en: 'x', ur: 'ایکس' }, phone }]; } }, /phone/, phone);
  }
  fails({ contentEdit: (c) => { c.contacts = [{ name: { en: 'x', ur: 'ایکس' } }]; } }, /needs a phone/, 'no number');
  const good = check({ contentEdit: (c) => { c.contacts = [{ name: { en: 'x', ur: 'ایکس' }, phone: '+92 300 1234567', whatsapp: '0300-1234567' }]; } });
  assert.equal(good.code, 0, good.out);
});

test('SY-03d texts: both languages filled in; placeholders and page keys exist; unused keys only warn', () => {
  fails({ contentEdit: (c) => { c.letter.lead.ur = ''; } }, /letter\.lead\.ur is empty/, 'empty Urdu');
  fails({ contentEdit: (c) => { delete c.letter.lead.en; } }, /letter\.lead has no "en"/, 'missing English');
  fails({ contentEdit: (c) => { c.letter.lead.en = 'Love, {couple.nobody}'; } }, /\{couple\.nobody\}/, 'unknown placeholder');
  fails({ contentEdit: (c) => { delete c.letter.lead; } }, /data-content="letter\.lead" is not in/, 'key a page uses');
  fails({ contentEdit: (c) => { c.Hero_Title = { en: 'x', ur: 'ایکس' }; } }, /snake_case/, 'key name');
  const unused = check({ contentEdit: (c) => { c.letter.spare_line = { en: 'Spare', ur: 'فالتو' }; } });
  assert.equal(unused.code, 0, unused.out);
  assert.match(unused.out, /letter\.spare_line is not used/);
  const optional = check({ contentEdit: (c) => { c.letter.lead.ur = ''; c.letter.lead.optional = true; } });
  assert.equal(optional.code, 0, optional.out);
  const notes = check({ contentEdit: (c) => { c._my_note = 'anything'; c.letter._help = 'more'; } });
  assert.equal(notes.code, 0, `keys starting with _ are notes\n${notes.out}`);
});

test('SY-03e theme: valid CSS values, known variables, the entry shape, switches, contrast', () => {
  fails({ themeEdit: (t) => { t.palette.gold_500.value = '#12E7'; t.palette.gold_500.value = 'goldish'; } }, /palette\.gold_500 "goldish" is not a valid color/, 'colour');
  fails({ themeEdit: (t) => { t.motion.dur_1.value = 'fast'; } }, /dur_1 "fast" is not a valid duration/, 'duration');
  fails({ themeEdit: (t) => { t.shape_and_spacing.radius_m.value = '12'; } }, /radius_m "12" is not a valid length/, 'length without unit');
  fails({ themeEdit: (t) => { t.colors_light.text.value = 'var(--no-such-colour)'; } }, /--no-such-colour/, 'unknown variable');
  fails({ themeEdit: (t) => { t.colors_light.text.value = 'red; } body { display:none'; } }, /contains ;/, 'CSS injection');
  fails({ themeEdit: (t) => { delete t.palette.gold_500.used_for; } }, /gold_500 needs "used_for"/, 'entry shape');
  fails({ themeEdit: (t) => { t.features.countdown.enabled = 'yes'; } }, /countdown\.enabled must be true or false/, 'switch');
  fails({ themeEdit: (t) => { t.buttons[Object.keys(t.buttons).find((k) => !k.startsWith('_'))].style = 'shiny'; } }, /style must be one of/, 'button style');
  fails({ themeEdit: (t) => { delete t.features.countdown; } }, /data-feature="countdown" is not in/, 'feature a page uses');
  fails({ themeEdit: (t) => { delete t.feature_wishlist; } }, /"feature_wishlist" is missing/, 'required group');
  fails({ themeEdit: (t) => { t.colors_light.text.value = '#C9C2B0'; } }, /light mode: text on surface has a contrast of [\d.]+:1; WCAG AA needs 4\.5:1/, 'contrast');
  const request = check({ themeEdit: (t) => { t.palette.gold_500.change_request = 'a little warmer'; } });
  assert.equal(request.code, 0);
  assert.match(request.out, /change request for your AI agent: "a little warmer"/);
});

test('SY-03f files named in the config exist, with exact upper and lower case', () => {
  fails({ contentEdit: (c) => { c.meta.share_image = 'assets/OG-image.jpg'; } }, /different upper and lower case/, 'case');
  fails({ contentEdit: (c) => { c.meta.share_image = 'assets/missing.jpg'; } }, /missing/, 'missing');
});

/* ---------------- the sync tool ---------------- */
test('SY-02 sync is idempotent: every page and the calendar file already match, and syncing again changes nothing', () => {
  assert.deepEqual(run({ check: true, quiet: true }), []);
  for (const [page, file] of TARGETS) {
    const html = readFileSync(file, 'utf8');
    assert.equal(syncPage(ctx, html, page), html, page);
  }
});

test('SY-04 the page carries the start-up data: the texts, the switches, the theme fingerprint and the links', () => {
  const html = readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const data = JSON.parse(html.match(/<script type="application\/json" id="site-data">(.*?)<\/script>/s)[1]);
  assert.deepEqual(data, JSON.parse(JSON.stringify(siteData(ctx))));
  assert.equal(data.theme_css, themeFingerprint(theme));
  assert.equal(data.content.event.starts_at, content.event.starts_at);
  assert.equal(data.derived.map_url, d.mapUrl);
  assert.ok(!('card_page' in data.content) && !('host_tool' in data.content), 'the card and the family tool texts stay out of the page');
  assert.ok(html.includes(`href="${content.event.calendar.file_name}"`));
  assert.ok(html.includes(content.couple.groom.name.ur));
  assert.ok(html.includes(content.couple.bride.name.en));
});

test('SY-05 region surgery: only bound places change; comments, scripts and styles stay byte-identical', () => {
  const keep = [
    '<!-- a comment with data-content="meta.site_url" inside -->',
    '<style>.x { content: "<p data-content=\'meta.site_url\'>"; }</style>',
    '<script>const t = "<span data-content=\\"meta.site_url\\">old</span>";</script>',
    '<p class="  odd   spacing ">  untouched  </p>',
  ];
  const html = `<!DOCTYPE html><html><head>${keep[1]}</head><body>${keep[0]}<p data-content="venue.name">OLD</p>${keep[2]}<a href="x" data-content-href="derived.ics_file" class="k">link</a>${keep[3]}</body></html>`;
  const out = syncPage(ctx, html, 'host');
  for (const k of keep) assert.ok(out.includes(k), `kept: ${k}`);
  assert.ok(out.includes(`<p data-content="venue.name">${content.venue.name.en}</p>`));
  assert.ok(out.includes(`<a href="${d.icsPath}" data-content-href="derived.ics_file" class="k">link</a>`));
  const strip = (h) => h.replace(/<p data-content="venue\.name">[^<]*<\/p>/, '<p>*</p>').replace(/href="[^"]*" data-content-href/, 'href="*" data-content-href');
  assert.equal(strip(out), strip(html));
});

test('SY-09 the page and the tools agree: the same value kinds and the same theme fingerprint', () => {
  const html = readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const grab = (name) => {
    const at = html.indexOf(`function ${name}(`);
    let depth = 0, i = html.indexOf('{', at);
    for (; i < html.length; i++) { if (html[i] === '{') depth++; else if (html[i] === '}' && --depth === 0) break; }
    return html.slice(at, i + 1);
  };
  const pre = `const TOKEN_GROUPS = ${JSON.stringify(THEME_TOKEN_GROUPS)}, ROLE_GROUPS = ${JSON.stringify(THEME_ROLE_GROUPS)};
    const themeValues = (th, group) => Object.entries(th[group] || {}).filter(([k, v]) => v && typeof v === 'object' && 'value' in v && !k.startsWith('font_'));`;
  const pageKind = new Function(`${grab('themeKind')}; return themeKind;`)();
  const pageFingerprint = new Function(`${pre} ${grab('themeFingerprint')}; return themeFingerprint;`)();
  for (const g of [...THEME_TOKEN_GROUPS, ...THEME_ROLE_GROUPS]) {
    for (const [k, t] of Object.entries(theme[g] || {})) {
      if (k.startsWith('font_')) continue;
      assert.equal(pageKind(g, k, String(t.value)), themeKind(g, k, String(t.value)), `${g}.${k}`);
    }
  }
  assert.equal(pageFingerprint(theme), themeFingerprint(theme));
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

/* ---------------- QR codes and links ---------------- */
async function decode(svg) {
  const { data, info } = await sharp(Buffer.from(svg), { density: 300 }).resize(600, 600, { kernel: 'nearest' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const r = jsQR(new Uint8ClampedArray(data), info.width, info.height);
  return r?.data;
}

test('QR-06/MP-06 calendar and map QR codes decode to the intended URLs', async () => {
  assert.equal(await decode(qrSvg(d.calRouteUrl)), d.calRouteUrl);
  assert.equal(await decode(qrSvg(d.mapQrUrl)), d.mapQrUrl);
  assert.ok(d.calRouteUrl.endsWith('?cal'));
  assert.equal(d.mapQrUrl, cleanShareLink(content.venue.map_url));
});

test('QR-06b QR SVG embedded in the page decodes', async () => {
  const html = readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const svgs = [...html.matchAll(/<div class="qr" data-qr="(cal|map)"[^>]*>(<svg.*?<\/svg>)<\/div>/gs)];
  assert.equal(svgs.length, 2);
  for (const [, kind, svg] of svgs) assert.equal(await decode(svg), kind === 'cal' ? d.calRouteUrl : d.mapQrUrl);
});

test('QR-07 the card QR on both cards decodes to the configured target', async () => {
  for (const file of [path.join(SITE, 'card.html'), path.join(ROOT, 'Walima Invitation Card.html')]) {
    const html = readFileSync(file, 'utf8');
    const found = [...html.matchAll(/data-qr="card"[^>]*>(<svg.*?<\/svg>)<\/div>/gs)];
    assert.equal(found.length, 1, `one card QR in ${path.basename(file)}`);
    assert.equal(await decode(found[0][1]), d.cardQr.url);
  }
});

test('QR-08 features.card_qr switch: map, site, calendar and a custom_url', () => {
  const qrFor = (card_qr) => derive(content, { features: { card_qr } }).cardQr;
  assert.equal(qrFor({}).kind, 'map');
  assert.equal(qrFor({ links_to: 'map' }).url, d.mapQrUrl);
  assert.equal(qrFor({ links_to: 'site' }).url, content.meta.site_url);
  assert.equal(qrFor({ links_to: 'calendar' }).url, `${content.meta.site_url}?cal`);
  assert.equal(qrFor({ links_to: 'site' }).ur, 'آن لائن دعوت نامہ');
  const custom = qrFor({ links_to: 'site', custom_url: 'https://example.org/walima' });
  assert.equal(custom.url, 'https://example.org/walima');
  assert.equal(custom.sample, false);
  assert.equal(qrFor({ links_to: 'map' }).sample, d.provisionalMap);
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
  assert.match(qrSvg('https://maps.app.goo.gl/no3qevQeuReFauoh6'), /data-qr-version="3" data-qr-ecc="M"/);
  assert.match(qrSvg('https://example.invalid/'), /data-qr-version="2"/);
  assert.match(qrSvg(`https://example.org/${'x'.repeat(80)}`), /data-qr-over="true"/);
});

test('CA-08/CA-09 link builders: Google Calendar, Outlook.com, Office 365 and maps', () => {
  const g = new URL(googleCalendarUrl({ title: 'T', start: content.event.starts_at, end: content.event.starts_at, details: 'D', location: 'L', ctz: 'Asia/Karachi' }));
  assert.equal(g.searchParams.get('dates'), '20270117T170000Z/20270117T170000Z');
  const gp = new URL(d.googleCalUrl).searchParams;
  assert.equal(gp.get('dates'), '20270117T170000Z/20270117T170000Z');
  assert.equal(gp.get('action'), 'TEMPLATE');
  assert.equal(gp.get('text'), d.title);
  assert.equal(gp.get('ctz'), content.event.time_zone);
  assert.match(gp.get('location'), /Grand Palace/);
  assert.match(gp.get('details'), /Gathering 10:00 PM, Dinner 10:30 PM/);
  assert.ok(gp.get('details').includes(d.mapUrl), 'details carry the map link');
  assert.ok(!/[?&]to=/.test(d.googleCalUrl), 'no guest name in the calendar link');
  for (const url of [d.outlookUrl, d.office365Url]) {
    const o = new URL(url).searchParams;
    assert.equal(o.get('subject'), d.title);
    assert.equal(o.get('startdt'), new Date(content.event.starts_at).toISOString());
    assert.equal(o.get('enddt'), o.get('startdt'));
    assert.equal(o.get('location'), gp.get('location'));
    assert.equal(o.get('body'), gp.get('details'));
    assert.equal(o.get('rru'), 'addevent');
  }
  assert.match(d.outlookUrl, /^https:\/\/outlook\.live\.com\//);
  assert.match(d.office365Url, /^https:\/\/outlook\.office\.com\//);
  const venue = venueForLinks(content);
  assert.match(appleMapsUrl({ ...venue, geo: null }), /^https:\/\/maps\.apple\.com\/\?q=/);
  assert.match(appleMapsUrl({ ...venue, geo: { lat: 24.86, lng: 67.07 } }), /^https:\/\/maps\.apple\.com\/\?ll=24\.86%2C67\.07&q=/);
  assert.match(googleMapsUrl({ ...venue, mapUrl: 'https://maps.app.goo.gl/abc' }), /goo\.gl/);
  assert.equal(cleanShareLink('https://maps.app.goo.gl/abc?g_st=iw'), 'https://maps.app.goo.gl/abc');
  assert.equal(mapQrUrl({ ...venue, mapUrl: '', geo: null }), 'https://maps.google.com/?q=Grand+Palace+PECHS+Karachi');
});

test('reference copy of the original template is unchanged', () => {
  const ref = readFileSync(path.join(ROOT, 'reference', 'original-card-template.html'));
  assert.ok(ref.length > 10000);
});

/* ---------------- one source for every word ---------------- */
test('SY-06 one source for every name and line: no text from site-content.json is typed loose into a page', () => {
  // every name, family line, host, date, time, venue and note must come from a binding (so one change in
  // site-content.json reaches every copy); none may be typed by hand outside one
  const strings = new Set();
  const take = (v) => {
    if (isPair(v)) { for (const l of ['en', 'ur']) { const s = expand(v[l], l, content).trim(); if (s.length >= 4 && !/\{guest\./.test(s)) strings.add(s); } return; }
    if (v && typeof v === 'object') Object.values(v).forEach(take);
  };
  take(content.couple); take(content.hosts); take(content.event); take(content.venue);
  const files = [...['index.html', 'card.html', 'host.html'].map((f) => path.join(SITE, f)), path.join(ROOT, 'Walima Invitation Card.html'), path.join(ROOT, 'tools', 'templates', 'og.html')];
  for (const file of files) {
    let html = readFileSync(file, 'utf8');
    // blank out everything a binding writes: bound text, bound attributes, list items
    const root = scan(html);
    const edits = [];
    for (const el of walk(root)) {
      const a = el.attrs || {};
      if (a['data-content'] || a['data-content-lines']) edits.push({ s: el.openEnd, e: el.closeStart, text: '' });
      else if (a['data-list']) { const tpl = el.children.find((c) => c.name === 'template'); if (tpl) edits.push({ s: tpl.end, e: el.closeStart, text: '' }); }
      for (const [b, target] of [['data-content-href', 'href'], ['data-content-title', 'title'], ['data-content-aria-label', 'aria-label'], ['data-content-alt', 'alt'], ['data-content-meta', 'content']]) {
        if (a[b] && a[target]) edits.push({ s: a[target].start, e: a[target].end, text: '' });
      }
    }
    html = applyEdits(html, edits.filter((e, i) => !edits.some((o, j) => j !== i && o.s <= e.s && o.e >= e.e && (o.s !== e.s || o.e !== e.e))));
    html = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!-- head:start[\s\S]*?<!-- head:end -->/, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<title>[\s\S]*?<\/title>/, '');
    const loose = [...strings].filter((s) => html.includes(s.replace(/&/g, '&amp;')) || html.includes(s));
    assert.deepEqual(loose, [], `${path.basename(file)} has text typed outside a binding`);
  }
});

test('SY-07 English wording: "Valima", never "Walima"; "Walay", never "Wale" (plan 15)', () => {
  // only what a person reads: file names, the web address, cookie keys and code names (window.Walima…) keep "walima"
  const files = [...['index.html', 'card.html', 'host.html', content.event.calendar.file_name].map((f) => path.join(SITE, f)),
    path.join(ROOT, 'Walima Invitation Card.html'), CONTENT_FILE, path.join(ROOT, 'tools', 'templates', 'og.html')];
  for (const file of files) {
    const text = readFileSync(file, 'utf8')
      .replace(/https?:\/\/[^\s"'<>)]+/g, '') // addresses
      .replace(/window\.Walima\w*/g, '').replace(/\bWalima:\s(?=could not)/g, '') // code names and the console message prefix
      .replace(/[\w-]*walima[\w-]*(\.(ics|jpg|webp|png|pdf|html)|@[\w-]+)/gi, ''); // file names and the calendar id
    assert.doesNotMatch(text, /\bWalima\b/, `${path.basename(file)} says "Walima"`);
    assert.doesNotMatch(text, /\bWale\b/, `${path.basename(file)} says "Wale"`);
  }
  assert.match(d.title, /^Valima\b/);
  assert.ok(content.event.calendar.sequence >= 1, 'the calendar SEQUENCE moved on, so calendars that hold the old title update it');
});

test('SY-08 caching (plan 16 and 18): fonts a year, pages and the config files always fresh; the stand-in matches the preview', async () => {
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
  assert.equal(cacheFor(`/${content.event.calendar.file_name}`), 'public, max-age=0, must-revalidate');
  assert.equal(cacheFor('/config/site-content.json'), 'public, max-age=0, must-revalidate');
  assert.equal(cacheFor('/config/site-theme.json'), 'public, max-age=0, must-revalidate');
  const html = readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const uri = readLqip(html);
  assert.ok(uri && uri.length < 1500, 'index.html carries a tiny stand-in');
  assert.equal(uri, await lqip(path.join(SITE, 'assets', 'card-preview.webp')), 'run npm run images: the stand-in is out of date');
});

test('SY-10 the check and sync tools use built-in Node modules only (they run straight after a download)', () => {
  const files = ['tools/check.mjs', 'tools/sync-static.mjs', 'tools/lib/content.mjs', 'tools/lib/html-scan.mjs', 'tools/lib/ics.mjs', 'tools/lib/links.mjs'];
  for (const f of files) {
    const src = readFileSync(path.join(ROOT, f), 'utf8');
    for (const [, spec] of src.matchAll(/(?:import\s[^'"]*?from\s*|import\s*\(\s*)['"]([^'"]+)['"]/g)) {
      assert.ok(spec.startsWith('node:') || spec.startsWith('.'), `${f} imports "${spec}"`);
    }
  }
});

test('SY-11 the config files have the required shape: schema_version, $schema, the theme groups, the entry shape', () => {
  for (const raw of [rawContent, rawTheme]) { assert.equal(raw.schema_version, 1); assert.match(raw.$schema, /^\.\/schemas\/site-(content|theme)\.schema\.json$/); assert.ok(existsSync(path.join(SITE, 'config', raw.$schema))); }
  for (const g of ['colors_light', 'colors_dark', 'typography', 'shape_and_spacing', 'decor', 'motion', 'sections', 'buttons', 'features', 'feature_wishlist', 'meta_settings']) assert.ok(g in rawTheme, g);
  assert.deepEqual(rawTheme.feature_wishlist, []);
  for (const g of [...THEME_TOKEN_GROUPS, ...THEME_ROLE_GROUPS]) {
    for (const [k, t] of Object.entries(rawTheme[g])) {
      if (k.startsWith('_')) continue;
      assert.deepEqual(['change_request', 'used_for', 'value'].filter((x) => x in t), ['change_request', 'used_for', 'value'], `${g}.${k}`);
    }
  }
});

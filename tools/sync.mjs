// Sync event.config.json into the site pages, format-preserving.
//   node tools/sync.mjs           write changes
//   node tools/sync.mjs --check   exit 1 if anything is stale
//
// In the HTML:
//   data-bind="path"          element text  <- value at path (cfg path, or "d.*" for derived values)
//   data-bind-href="path"     href attribute <- value
//   data-bind-content="path"  content attribute <- value (meta tags)
//   data-qr="cal|map|card"    element content <- static QR SVG (card = the card's single QR, see card.qr)
//   <script type="application/json" id="event-data"> <- runtime data block
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'parse5';
import { loadConfig, derive, SITE, ROOT } from './lib/config.mjs';
import { qrSvg, MAX_VERSION } from './lib/qr-svg.mjs';

const check = process.argv.includes('--check');
const quiet = process.argv.includes('--quiet');

const cfg = loadConfig();
const d = derive(cfg);

export function resolve(key) {
  const [root, ...rest] = key.split('.');
  let v = root === 'd' ? d : cfg[root];
  for (const part of rest) {
    if (v == null) break;
    v = Array.isArray(v) ? v[Number(part)] : v[part];
  }
  if (v == null || typeof v === 'object') throw new Error(`Unknown or non-text binding "${key}"`);
  return String(v);
}

const escText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function runtimeData() {
  const { groom, bride } = cfg.couple;
  return {
    start: cfg.event.start,
    meal: cfg.event.meal,
    tz: cfg.event.timezone,
    title: cfg.event.calendarTitle,
    ics: d.icsPath,
    siteUrl: d.siteUrl,
    links: {
      google: d.googleCalUrl,
      outlook: d.outlookUrl,
      office: d.office365Url,
      map: d.mapUrl,
      directions: d.directionsUrl,
      apple: d.appleMapsUrl,
    },
    names: {
      ur: `${groom.short.ur} و ${bride.short.ur}`,
      en: `${groom.short.en} & ${bride.short.en}`,
    },
    full: {
      ur: `${groom.ur.name} و ${bride.ur.name}`,
      en: `${groom.en.name} & ${bride.en.name}`,
    },
    date: { ur: cfg.display.ur.dateLine, en: cfg.display.en.dateLine },
    venue: { ur: `${cfg.venue.ur.name}، ${cfg.venue.ur.address}`, en: `${cfg.venue.en.name}, ${cfg.venue.en.address}` },
    times: {
      ur: `${cfg.display.ur.startLabel} ${cfg.display.ur.startTime}، ${cfg.display.ur.mealLabel} ${cfg.display.ur.mealTime}`,
      en: `${cfg.display.en.startLabel} ${cfg.display.en.startTime}, ${cfg.display.en.mealLabel.toLowerCase()} ${cfg.display.en.mealTime}`,
    },
    contact: cfg.contact.show ? { phone: cfg.contact.phone, whatsapp: cfg.contact.whatsapp, name: cfg.contact.name } : null,
    rsvp: !!cfg.features.rsvp,
    cardQr: { kind: d.cardQr.kind, sample: d.cardQr.sample },
  };
}

const qrCache = {};
function qrFor(kind, lang = 'en') {
  const key = `${kind}`;
  if (!qrCache[key]) {
    const text = { cal: d.calRouteUrl, map: d.mapQrUrl, card: d.cardQr.url }[kind];
    if (!text) throw new Error(`Unknown data-qr "${kind}"`);
    const label = { cal: 'Calendar QR code', map: 'Map QR code', card: d.cardQr.label }[kind];
    qrCache[key] = qrSvg(text, { label, bg: kind === 'card' ? '#FFFDF8' : '#fff' });
    if (qrCache[key].includes('data-qr-over') && !quiet) {
      console.warn(`! The ${kind} QR link is too long for a version-${MAX_VERSION} QR code (${text.length} characters): use a shorter link, e.g. a maps.app.goo.gl share link.`);
    }
  }
  return qrCache[key];
}

function walk(node, fn) {
  fn(node);
  for (const c of node.childNodes || []) walk(c, fn);
  if (node.content) walk(node.content, fn); // <template>
}

export function syncHtml(html) {
  const doc = parse(html, { sourceCodeLocationInfo: true });
  const edits = [];
  walk(doc, (n) => {
    if (!n.attrs || !n.sourceCodeLocation) return;
    const attr = Object.fromEntries(n.attrs.map((a) => [a.name, a.value]));
    const loc = n.sourceCodeLocation;
    const inner = () => {
      if (!loc.startTag || !loc.endTag) throw new Error(`<${n.tagName}> with a binding needs an explicit end tag (line ${loc.startLine})`);
      return [loc.startTag.endOffset, loc.endTag.startOffset];
    };
    if (attr['data-bind']) {
      const [s, e] = inner();
      edits.push({ s, e, text: escText(resolve(attr['data-bind'])) });
    }
    for (const [bindAttr, target] of [['data-bind-href', 'href'], ['data-bind-content', 'content'], ['data-bind-src', 'src']]) {
      if (!attr[bindAttr]) continue;
      const value = resolve(attr[bindAttr]);
      const al = loc.attrs?.[target];
      if (!al) throw new Error(`${bindAttr} on <${n.tagName}> needs an existing ${target}="" attribute (line ${loc.startLine})`);
      edits.push({ s: al.startOffset, e: al.endOffset, text: `${target}="${escAttr(value)}"` });
    }
    if (attr['data-qr']) {
      const [s, e] = inner();
      edits.push({ s, e, text: qrFor(attr['data-qr']) });
    }
    if (n.tagName === 'script' && attr.type === 'application/json' && attr.id === 'event-data') {
      const [s, e] = inner();
      const json = JSON.stringify(runtimeData()).replace(/</g, '\\u003c');
      edits.push({ s, e, text: json });
    }
  });
  edits.sort((a, b) => b.s - a.s);
  for (let i = 1; i < edits.length; i++) {
    if (edits[i].e > edits[i - 1].s) throw new Error('Overlapping bindings (a bound element contains another binding)');
  }
  let out = html;
  for (const ed of edits) out = out.slice(0, ed.s) + ed.text + out.slice(ed.e);
  return { html: out, count: edits.length };
}

// Shared regions: tools/tokens.css (design tokens) and tools/fonts.css (self-hosted @font-face)
// are copied between their start / end markers in every page.
const shared = (file) => readFileSync(path.join(ROOT, 'tools', file), 'utf8').replace(/^\/\*[\s\S]*?\*\/\n/, '');
const TOKENS = shared('tokens.css');
const FONTS = existsSync(path.join(ROOT, 'tools', 'fonts.css')) ? shared('fonts.css') : '';
function syncRegion(html, start, end, content) {
  const a = html.indexOf(start);
  if (a < 0) return html;
  const from = html.indexOf('\n', a) + 1;
  const to = html.indexOf(end, from);
  if (to < 0) throw new Error(`${start} without a matching end marker`);
  return html.slice(0, from) + content + html.slice(to);
}
/** Both shared regions (the name is kept from when tokens were the only one). */
export function syncTokens(html) {
  return syncRegion(syncRegion(html, '/* tokens:start', '    /* tokens:end */', TOKENS), '/* fonts:start', '/* fonts:end */', FONTS);
}

function main() {
  const targets = [
    ...['index.html', 'card.html', 'host.html'].map((f) => path.join(SITE, f)),
    path.join(ROOT, 'Walima Invitation Card.html'),
  ].filter(existsSync);
  const stale = [];
  for (const file of targets) {
    const before = readFileSync(file, 'utf8');
    const { html: bound, count } = syncHtml(before);
    const after = syncTokens(bound);
    if (after !== before) {
      stale.push(path.relative(SITE, file));
      if (!check) writeFileSync(file, after);
    }
    if (!quiet) console.log(`${check ? 'checked' : 'synced'} ${path.relative(SITE, file)} (${count} bindings)`);
  }
  const icsFile = path.join(SITE, d.icsPath);
  const currentIcs = existsSync(icsFile) ? readFileSync(icsFile, 'utf8') : null;
  if (currentIcs !== d.ics) {
    stale.push(d.icsPath);
    if (!check) writeFileSync(icsFile, d.ics);
  }
  if (!quiet) {
    if (d.placeholderUrl) console.warn('! site.url is still a placeholder: QR codes and share links are not final.');
    if (d.provisionalMap) console.warn('! venue.mapUrl is empty: map links use a search for the venue until the Google Maps link is added.');
    if (d.cardQr.sample) console.warn(`! The card QR (card.qr = "${d.cardQr.kind}") is a sample until ${d.cardQr.kind === 'map' ? 'venue.mapUrl' : 'site.url'} or card.qrUrl is set.`);
  }
  if (check && stale.length) {
    console.error(`Stale after config change: ${stale.join(', ')}. Run: npm run sync`);
    process.exit(1);
  }
  if (!check && !quiet) console.log(stale.length ? `updated: ${stale.join(', ')}` : 'everything already up to date');
}

// Run only when called as a script (tests import syncHtml without side effects).
if (/sync\.mjs$/.test(process.argv[1] || '')) main();

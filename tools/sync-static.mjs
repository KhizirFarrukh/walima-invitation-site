// Writes the values from site/config/site-content.json and site/config/site-theme.json into the pages, so the
// site shows the right words and colours before any script runs (link previews, JavaScript turned off, first paint).
//
//   node tools/sync-static.mjs           write the changes
//   node tools/sync-static.mjs --check   change nothing; exit 1 if a page is out of date
//
// Only marked places are rewritten, so running it twice changes nothing the second time:
//   <!-- head:start --> … <!-- head:end -->        title, description, link-preview tags, theme colour, robots
//   /* tokens:start */ … /* tokens:end */           theme values shared by every page (palette, fonts, sizes…)
//   /* theme-roles:start */ … /* theme-roles:end */ light and dark colours (index.html)
//   /* fonts:start */ … /* fonts:end */             the self-hosted fonts (tools/fonts.css, made by tools/fetch-fonts.mjs)
//   <script type="application/json" id="site-data">  both files and the worked-out links, for the page script
//   <script type="application/json" id="event-data"> what card.html and host.html need
//   data-content="key"            the element's text, in the page's starting language (data-content-lang="ur" for Urdu)
//   data-content-href|title|aria-label|alt|src|meta|download="key"   that attribute (meta → content="")
//   data-content-icon="key"       on an SVG <use>: href="#i-" + the value
//   data-list="key" + <template>  one copy of the template per item of the list (@ = the item)
//   data-button / data-feature / data-section   data-off when switched off in site-theme.json
//   the calendar file (event.calendar.file_name)
// Pages: site/index.html, card.html, host.html, the root card template and tools/templates/og.html (link-preview picture).
// Built-in Node modules only.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { loadSiteConfig, derive, text as textAt, expand, isPair, getPath, themeCss, themeFingerprint, SITE, ROOT, stripNotes, readJsonFile, CONTENT_FILE, THEME_FILE } from './lib/content.mjs';
import { scan, walk, applyEdits, escText, escAttr } from './lib/html-scan.mjs';

/** A list item's keys: "@" (the item) becomes "list.N", but not inside a nested <template> (its own list). */
function relink(pattern, base) {
  const root = scan(pattern);
  const nested = [...walk(root)].filter((e) => e.name === 'template' && !insideTemplate(e)).map((e) => [e.openEnd, e.closeStart]);
  let out = '', at = 0;
  const swap = (part) => part.replace(/(data-(?:content|list)[\w-]*=")@/g, `$1${base}`);
  for (const [a, b] of nested) { out += swap(pattern.slice(at, a)) + pattern.slice(a, b); at = b; }
  return out + swap(pattern.slice(at));
}

// the self-hosted @font-face rules (made by tools/fetch-fonts.mjs), copied into every page; fonts are not live
const FONTS_FILE = path.join(ROOT, 'tools', 'fonts.css');
const FONTS = existsSync(FONTS_FILE) ? readFileSync(FONTS_FILE, 'utf8').replace(/^\/\*[\s\S]*?\*\/\n/, '') : '';

const ATTR_BINDINGS = { 'data-content-href': 'href', 'data-content-title': 'title', 'data-content-aria-label': 'aria-label', 'data-content-alt': 'alt', 'data-content-src': 'src', 'data-content-meta': 'content', 'data-content-download': 'download' };
const BANDS = ['hero', 'card-promo', 'footer'];

/** The theme without the notes for people (used_for, change_request): what the page script needs. */
export function compactTheme(theme) {
  const out = {};
  for (const [group, items] of Object.entries(stripNotes(theme))) {
    if (Array.isArray(items) || !items || typeof items !== 'object') { out[group] = items; continue; }
    out[group] = Object.fromEntries(Object.entries(items).map(([k, v]) => {
      if (v && typeof v === 'object' && 'value' in v) return [k, v.value];
      if (v && typeof v === 'object') { const { change_request: _c, used_for: _u, ...rest } = v; return [k, rest]; }
      return [k, v];
    }));
  }
  return out;
}

/** The worked-out values the pages can bind to (data-content-href="derived.map_url" …). */
export const derivedLinks = (d) => ({ ics_file: d.icsPath, map_url: d.mapUrl, directions_url: d.directionsUrl, apple_maps_url: d.appleMapsUrl, google_calendar_url: d.googleCalUrl, outlook_url: d.outlookUrl, office_url: d.office365Url });

/** The texts the invitation page needs (the card's and the family tool's own texts stay out). */
export const pageContent = (content) => { const { card_page: _c, host_tool: _h, ...rest } = content; return rest; };

/** What the invitation page script starts from, so it never waits for the network (written into <script id="site-data">). */
export function siteData(ctx) {
  const { features, sections, buttons, meta_settings: meta } = compactTheme(ctx.rawTheme || ctx.theme);
  return { content: pageContent(ctx.content), theme: { features, sections, buttons, meta_settings: meta }, theme_css: themeFingerprint(ctx.theme), derived: derivedLinks(ctx.d) };
}

export function makeContext(content, theme) {
  const d = derive(content, theme);
  const sal = content.guest?.salutations?.[content.guest?.default_salutation] || content.guest?.salutations?.x;
  // derived.*: worked out, not typed (links, the calendar file, the card's QR caption, the default salutation)
  const lookupRoot = { ...content, derived: { ...derivedLinks(d), card_qr_caption: { en: d.cardQr.en, ur: d.cardQr.ur }, default_salutation: sal } };
  const startLang = theme.features?.language?.start === 'ur' ? 'ur' : 'en';
  return { content, theme, d, lookupRoot, startLang };
}

/** A value for a binding: a text (pair or string, placeholders filled) from the content, or a derived value. */
function valueFor(ctx, key, lang) {
  const v = getPath(ctx.lookupRoot, key);
  if (isPair(v)) return expand(v[lang], lang, ctx.content);
  if (typeof v === 'string' || typeof v === 'number') return expand(String(v), lang, ctx.content);
  throw new Error(`No text at "${key}" in site-content.json (used in a data-content binding)`);
}

const attrOf = (el, name) => el.attrs[name]?.value;
const hasClass = (el, c) => (attrOf(el, 'class') || '').split(/\s+/).includes(c);
function langOf(el, ctx) {
  for (let e = el; e && e.attrs; e = e.parent) if (e.attrs['data-content-lang']) return e.attrs['data-content-lang'].value;
  return ctx.pageLang;
}
function insideTemplate(el) { for (let e = el.parent; e && e.attrs; e = e.parent) if (e.name === 'template') return true; return false; }

/** Rich texts: {guest.*} slots (from the element's <template data-slots>) and, with data-content-lines, one <span> per line. */
function renderRich(ctx, el, html, str, lang) {
  const tpl = el.children.find((c) => c.name === 'template' && c.attrs['data-slots']);
  const slots = {};
  if (tpl) {
    for (const c of walk(tpl)) {
      if (c.attrs['data-slot'] && c.parent === tpl) {
        let slot = html.slice(c.start, c.end);
        if (c.attrs['data-slot'].value === 'guest.salutation') {
          const def = ctx.content.guest?.default_salutation || 'x';
          slot = html.slice(c.start, c.openEnd) + escText(valueFor(ctx, `guest.salutations.${def}`, lang)) + html.slice(c.closeStart, c.end);
        }
        slots[c.attrs['data-slot'].value] = (slots[c.attrs['data-slot'].value] || '') + slot;
      }
    }
  }
  const one = (line) => line.split(/(\{guest\.[a-z_]+\})/).map((part) => {
    const m = /^\{(guest\.[a-z_]+)\}$/.exec(part);
    if (m) { if (!(m[1] in slots)) throw new Error(`No <template data-slots> element for {${m[1]}} (data-content="${attrOf(el, 'data-content')}")`); return slots[m[1]]; }
    return escText(part);
  }).join('');
  const lines = el.attrs['data-content-lines'] ? str.split('\n') : [str];
  return lines.map((l) => (el.attrs['data-content-lines'] ? `<span>${one(l)}</span>` : one(l))).join(el.attrs['data-content-lines'] ? '\n        ' : '');
}

/** Rewrite one piece of HTML (a page, or a list item made from a template). */
function bind(ctx, html) {
  const root = scan(html);
  const edits = [];
  const skip = new Set(); // elements whose content is regenerated wholesale
  for (const el of walk(root)) {
    if (insideTemplate(el)) continue;
    let covered = false;
    for (let p = el.parent; p && p.attrs; p = p.parent) if (skip.has(p)) { covered = true; break; }
    if (covered) continue;
    const lang = langOf(el, ctx);

    // lists: everything after the <template> is made again from the items
    if (el.attrs['data-list']) {
      const key = attrOf(el, 'data-list');
      const items = getPath(ctx.lookupRoot, key);
      if (!Array.isArray(items)) throw new Error(`data-list="${key}" is not a list in site-content.json`);
      const tpl = el.children.find((c) => c.name === 'template');
      if (!tpl) throw new Error(`data-list="${key}" needs a <template> as its first child`);
      const pattern = html.slice(tpl.openEnd, tpl.closeStart);
      const sep = attrOf(el, 'data-list-sep') ?? '';
      const made = items.map((_, i) => bind(ctx, relink(pattern, `${key}.${i}`))).join(sep);
      edits.push({ s: tpl.end, e: el.closeStart, text: made });
      skip.add(el);
    }

    // text
    if (el.attrs['data-content']) {
      const key = attrOf(el, 'data-content');
      const str = valueFor(ctx, key, lang);
      const rich = /\{guest\./.test(str) || el.attrs['data-content-lines'] || el.children.some((c) => c.name === 'template' && c.attrs['data-slots']);
      if (rich) {
        const tpl = el.children.find((c) => c.name === 'template' && c.attrs['data-slots']);
        edits.push({ s: tpl ? tpl.end : el.openEnd, e: el.closeStart, text: renderRich(ctx, el, html, str, lang) });
        skip.add(el);
      } else {
        if (el.children.length) throw new Error(`data-content="${key}" is on <${el.name}> that has elements inside: put it on an element with text only`);
        edits.push({ s: el.openEnd, e: el.closeStart, text: escText(str) });
        // an empty text hides its element (an "optional" pair with no text in this language)
        setAttr(edits, html, el, 'data-empty', str === '' ? '' : null);
      }
    }

    // attributes
    for (const [bindAttr, target] of Object.entries(ATTR_BINDINGS)) {
      if (!el.attrs[bindAttr]) continue;
      setAttr(edits, html, el, target, valueFor(ctx, attrOf(el, bindAttr), lang));
    }

    // an icon from the content (event.notes[].icon): <use href="#i-NAME">
    if (el.attrs['data-content-icon']) setAttr(edits, html, el, 'href', `#i-${valueFor(ctx, attrOf(el, 'data-content-icon'), lang)}`);

    // switched off in the theme
    if (el.attrs['data-button'] || el.attrs['data-feature'] || el.attrs['data-section']) {
      const off = isOff(ctx.theme, attrOf(el, 'data-button'), attrOf(el, 'data-feature'), attrOf(el, 'data-section'));
      setAttr(edits, html, el, 'data-off', off ? '' : null);
      if (el.attrs['data-button']) buttonLook(ctx, html, el, edits);
    }
  }
  return applyEdits(html, edits);
}

export function isOff(theme, button, feature, section) {
  const b = button && theme.buttons?.[button];
  const f = feature && feature.split(/\s+/).some((name) => theme.features?.[name] && theme.features[name].enabled === false);
  const s = section && theme.sections?.[section];
  return !!((b && b.visible === false) || f || (s && s.visible === false));
}

/** Set (value) or remove (null) an attribute, only if it differs. */
function setAttr(edits, html, el, name, value) {
  const cur = el.attrs[name];
  if (value === null) { if (cur) edits.push({ s: cur.start - (html[cur.start - 1] === ' ' ? 1 : 0), e: cur.end, text: '' }); return; }
  const textOut = value === '' && (name.startsWith('data-') || name === 'hidden') ? name : `${name}="${escAttr(value)}"`;
  if (cur) { if (cur.value !== value || html.slice(cur.start, cur.end) !== textOut) edits.push({ s: cur.start, e: cur.end, text: textOut }); return; }
  // insert just before the end of the start tag (after the tag name and its existing attributes)
  const at = html[el.openEnd - 2] === '/' ? el.openEnd - 2 : el.openEnd - 1;
  edits.push({ s: at, e: at, text: ` ${textOut}` });
}

/** A button's style (gold / ghost) and icon, from site-theme.json. */
function buttonLook(ctx, html, el, edits) {
  const cfg = ctx.theme.buttons?.[attrOf(el, 'data-button')];
  if (!cfg) throw new Error(`data-button="${attrOf(el, 'data-button')}" is not in site-theme.json buttons`);
  if (hasClass(el, 'btn') && (cfg.style === 'gold' || cfg.style === 'ghost')) {
    const cls = attrOf(el, 'class').split(/\s+/);
    const isGold = cls.includes('btn--gold'), isGhost = cls.includes('btn--ghost');
    if ((cfg.style === 'gold' && !isGold) || (cfg.style === 'ghost' && !isGhost)) {
      let inBand = false;
      for (let p = el.parent; p && p.attrs; p = p.parent) if (BANDS.some((b) => hasClass(p, b))) inBand = true;
      const kept = cls.filter((c) => !['btn--gold', 'btn--ghost', 'btn--on-dark'].includes(c));
      const add = cfg.style === 'gold' ? ['btn--gold'] : ['btn--ghost', ...(inBand ? ['btn--on-dark'] : [])];
      kept.splice(1, 0, ...add);
      setAttr(edits, html, el, 'class', kept.join(' '));
    }
  }
  if (cfg.icon) {
    const use = [...walk(el)].find((c) => c.name === 'use' && /^#i-/.test(attrOf(c, 'href') || ''));
    if (use && attrOf(use, 'href') !== `#i-${cfg.icon}`) setAttr(edits, html, use, 'href', `#i-${cfg.icon}`);
  }
}

/** Put the sections inside <main> in the order given in site-theme.json (the hero stays first). */
function orderSections(ctx, html) {
  const root = scan(html);
  const main = [...walk(root)].find((e) => e.name === 'main');
  if (!main) return html;
  const secs = main.children.filter((c) => c.attrs['data-section']);
  if (secs.length < 2) return html;
  const order = (s) => { const id = attrOf(s, 'data-section'); return id === 'hero' ? -1 : (ctx.theme.sections?.[id]?.order ?? 99); };
  const sorted = [...secs].sort((a, b) => order(a) - order(b));
  if (sorted.every((s, i) => s === secs[i])) return html;
  const chunks = secs.map((s, i) => html.slice(i ? secs[i - 1].end : main.openEnd, s.end));
  const byEl = new Map(secs.map((s, i) => [s, chunks[i]]));
  return html.slice(0, main.openEnd) + sorted.map((s) => byEl.get(s)).join('') + html.slice(secs[secs.length - 1].end);
}

function syncRegion(html, start, end, content) {
  const a = html.indexOf(start);
  if (a < 0) return html;
  const from = html.indexOf('\n', a) + 1;
  const to = html.indexOf(end, from);
  if (to < 0) throw new Error(`${start} without a matching ${end}`);
  return html.slice(0, from) + content + html.slice(to);
}

function replaceScriptJson(html, id, data) {
  const re = new RegExp(`(<script type="application/json" id="${id}">)[\\s\\S]*?(</script>)`);
  if (!re.test(html)) return html;
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return html.replace(re, (m, a, b) => `${a}${json}${b}`);
}

/** The head tags for search and link previews (they must be in the HTML: previews do not run scripts). */
function headTags(ctx) {
  const { content, theme, d, startLang } = ctx;
  const m = content.meta;
  const t = (k) => escAttr(expand(m[k], startLang, content));
  const dark = (theme.features?.dark_mode?.start || 'dark') === 'dark';
  return [
    `<title>${escText(textAt(content, 'meta.page_title', startLang))}</title>`,
    `<meta name="description" content="${t('description')}">`,
    `<meta name="robots" content="${escAttr(theme.meta_settings.search_engines.value)}">`,
    `<meta name="theme-color" content="${escAttr((dark ? theme.meta_settings.theme_color_dark : theme.meta_settings.theme_color_light).value)}">`,
    '<meta property="og:type" content="website">',
    `<meta property="og:title" content="${t('share_title')}">`,
    `<meta property="og:description" content="${t('share_description')}">`,
    `<meta property="og:url" content="${escAttr(d.pageUrl)}">`,
    `<meta property="og:image" content="${escAttr(d.ogImage)}">`,
    `<meta property="og:image:width" content="${m.share_image_width}">`,
    `<meta property="og:image:height" content="${m.share_image_height}">`,
    `<meta property="og:image:alt" content="${t('share_image_alt')}">`,
    `<meta property="og:locale" content="${escAttr(m.locale)}">`,
    `<meta property="og:locale:alternate" content="${escAttr(m.locale_alternate)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
  ].join('\n') + '\n';
}

/** What card.html and host.html read from their data block. */
function pageData(ctx, page) {
  const { content, d } = ctx;
  const both = (k) => ({ ur: textAt(content, k, 'ur'), en: textAt(content, k, 'en') });
  const sal = (lang) => Object.fromEntries(Object.keys(content.guest.salutations).map((k) => [k, textAt(content, `guest.salutations.${k}`, lang)]));
  if (page === 'card') {
    const tb = content.card_page?.toolbar || {};
    const toolbarEn = Object.fromEntries(['paper_square', 'paper_a4', 'paper_a5', 'paper_letter', 'image_hint'].filter((k) => tb[k]).map((k) => [k, textAt(content, `card_page.toolbar.${k}`, 'en')]));
    // texts the card script fills in itself ({count}: number of cards; {guest.name}: the guest)
    const texts = { guestTitle: textAt(content, 'card_page.guest_page_title', 'ur'), batchTitle: textAt(content, 'card_page.batch_title', 'ur'), batchReady: both('card_page.batch_ready') };
    return { ics: d.icsPath, cardQr: { kind: d.cardQr.kind, sample: d.cardQr.sample }, salutations: sal('ur'), defaultSalutation: content.guest.default_salutation, toolbarEn, texts };
  }
  return {
    siteUrl: d.siteUrl,
    full: both('couple.full_names'),
    date: both('event.date_line'),
    times: both('event.schedule_text'),
    venue: { ur: `${textAt(content, 'venue.name', 'ur')}، ${textAt(content, 'venue.address', 'ur')}`, en: `${textAt(content, 'venue.name', 'en')}, ${textAt(content, 'venue.address', 'en')}` },
    salutations: { ur: sal('ur'), en: sal('en') },
    defaultSalutation: content.guest.default_salutation,
    templates: { ur: content.host_tool.message_template.ur, en: content.host_tool.message_template.en },
  };
}

export function syncPage(ctx, html, page) {
  const pageCtx = { ...ctx, pageLang: page === 'card' || page === 'template' || page === 'og' ? 'ur' : page === 'host' ? 'en' : ctx.startLang };
  const css = themeCss(ctx.theme);
  let out = html;
  out = syncRegion(out, '/* tokens:start', '    /* tokens:end */', css.tokens);
  out = syncRegion(out, '/* theme-roles:start', '  /* theme-roles:end */', css.roles);
  if (FONTS) out = syncRegion(out, '/* fonts:start', '/* fonts:end */', FONTS);
  if (page === 'index') {
    out = syncRegion(out, '<!-- head:start', '<!-- head:end -->', headTags(pageCtx));
    out = replaceScriptJson(out, 'site-data', siteData(ctx));
    out = out.replace(/<html lang="[^"]*" dir="[^"]*"/, `<html lang="${ctx.startLang}" dir="${ctx.startLang === 'ur' ? 'rtl' : 'ltr'}"`);
  }
  if (page === 'card' || page === 'host') out = replaceScriptJson(out, 'event-data', pageData(pageCtx, page));
  out = orderSections(pageCtx, out);
  out = bind(pageCtx, out);
  return out;
}

export function loadContext() {
  const { content, theme } = loadSiteConfig();
  const ctx = makeContext(content, theme);
  ctx.rawTheme = readJsonFile(THEME_FILE);
  return ctx;
}

export const TARGETS = [
  ['index', path.join(SITE, 'index.html')],
  ['card', path.join(SITE, 'card.html')],
  ['host', path.join(SITE, 'host.html')],
  ['template', path.join(ROOT, 'Walima Invitation Card.html')],
  ['og', path.join(ROOT, 'tools', 'templates', 'og.html')], // the link-preview picture (npm run images)
];

export function run({ check = false, quiet = false } = {}) {
  const ctx = loadContext();
  const stale = [];
  const say = (s) => { if (!quiet) console.log(s); };
  for (const [page, file] of TARGETS) {
    if (!existsSync(file)) continue;
    const before = readFileSync(file, 'utf8');
    const after = syncPage(ctx, before, page);
    const rel = path.relative(ROOT, file);
    if (after !== before) { stale.push(rel); if (!check) writeFileSync(file, after); }
    say(`${after !== before ? (check ? 'out of date' : 'updated') : 'up to date'}  ${rel}`);
  }
  const icsFile = path.join(SITE, ctx.d.icsPath);
  const currentIcs = existsSync(icsFile) ? readFileSync(icsFile, 'utf8') : null;
  const rel = path.relative(ROOT, icsFile);
  if (currentIcs !== ctx.d.ics) { stale.push(rel); if (!check) writeFileSync(icsFile, ctx.d.ics); }
  say(`${currentIcs !== ctx.d.ics ? (check ? 'out of date' : 'updated') : 'up to date'}  ${rel}`);
  if (!quiet) {
    if (ctx.d.placeholderUrl) console.warn('! meta.site_url is still a placeholder: share links are not final.');
    if (ctx.d.cardQr.sample) console.warn(`! The card QR (features.card_qr.links_to = "${ctx.d.cardQr.kind}") is a stand-in until venue.map_url (or custom_url) is set.`);
  }
  return stale;
}

if (/sync-static\.mjs$/.test(process.argv[1] || '')) {
  const check = process.argv.includes('--check');
  try {
    const stale = run({ check, quiet: process.argv.includes('--quiet') });
    if (check && stale.length) { console.error(`\nOut of date: ${stale.join(', ')}. Run: node tools/sync-static.mjs`); process.exit(1); }
    console.log(stale.length ? (check ? '' : `\nDone: ${stale.length} file(s) updated from ${path.relative(ROOT, CONTENT_FILE)} and ${path.relative(ROOT, THEME_FILE)}.`) : '\nEverything already matches the config files.');
  } catch (e) {
    console.error(`\nCould not sync: ${e.message}`);
    process.exit(1);
  }
}

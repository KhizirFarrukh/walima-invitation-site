// The two config files (site/config/site-content.json and site-theme.json): reading them, filling in
// {placeholders}, the theme CSS, and every value worked out from them (links, calendar file, QR targets).
// Built-in Node modules only: tools/sync-static.mjs and tools/check.mjs depend on it.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildIcs } from './ics.mjs';
import { googleCalendarUrl, outlookUrl, googleMapsUrl, googleDirectionsUrl, appleMapsUrl, mapQrUrl } from './links.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SITE = path.join(ROOT, 'site');
export const CONFIG_DIR = path.join(SITE, 'config');
export const CONTENT_FILE = path.join(CONFIG_DIR, 'site-content.json');
export const THEME_FILE = path.join(CONFIG_DIR, 'site-theme.json');
export const LANGS = ['en', 'ur'];

const URDU_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
export const toUrduDigits = (s) => String(s).replace(/\d/g, (d) => URDU_DIGITS[d]);

/** A JSON syntax error with the file, line and column, and a plain hint. */
export class JsonFileError extends Error {
  constructor(file, line, column, hint, raw) {
    super(`${path.relative(ROOT, file)} has a mistake at line ${line}, column ${column}: ${hint}`);
    Object.assign(this, { file, line, column, hint, raw });
  }
}

function hintFor(text, offset, message) {
  const before = text.slice(0, offset).replace(/\s+$/, '');
  const next = text.slice(offset).replace(/^\s+/, '');
  if (/,$/.test(before) && /^[}\]]/.test(next)) return 'there is a comma after the last item: remove it';
  if (/["\d}\]el]$/.test(before) && /^"/.test(next)) return 'a comma is missing at the end of the line before';
  if (/Unterminated string|Bad control character/i.test(message)) return 'a text is missing its closing quote " (or has a line break inside: use \\n)';
  if (/^\/[/*]/.test(next)) return 'JSON does not allow comments: use a "_help" key instead';
  if (/^'/.test(next)) return 'use double quotes " around texts, not single quotes';
  return 'check the quotes, commas and brackets around here';
}

/** Read a JSON file; on a syntax error, throw JsonFileError (line, column, hint). */
export function readJsonFile(file) {
  const text = readFileSync(file, 'utf8').replace(/^﻿/, '');
  try {
    return JSON.parse(text);
  } catch (e) {
    let offset = Number((/position (\d+)/.exec(e.message) || [])[1]);
    const lc = /line (\d+) column (\d+)/.exec(e.message);
    let line, column;
    if (lc) { line = +lc[1]; column = +lc[2]; offset = text.split('\n').slice(0, line - 1).join('\n').length + column; } else {
      if (!Number.isFinite(offset)) offset = text.length;
      const upto = text.slice(0, offset).split('\n');
      line = upto.length; column = upto[upto.length - 1].length + 1;
    }
    throw new JsonFileError(file, line, column, hintFor(text, offset, e.message), e.message);
  }
}

/** A copy without the notes (keys starting with _ or $). */
export function stripNotes(v) {
  if (Array.isArray(v)) return v.map(stripNotes);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).filter(([k]) => !/^[_$]/.test(k)).map(([k, x]) => [k, stripNotes(x)]));
  }
  return v;
}

export function loadSiteConfig({ contentFile = CONTENT_FILE, themeFile = THEME_FILE } = {}) {
  return { content: stripNotes(readJsonFile(contentFile)), theme: stripNotes(readJsonFile(themeFile)) };
}

export const isPair = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && typeof v.en === 'string' && typeof v.ur === 'string';

export function getPath(root, key) {
  let v = root;
  for (const part of String(key).split('.')) {
    if (v == null) return undefined;
    v = Array.isArray(v) ? v[Number(part)] : v[part];
  }
  return v;
}

/** {a.b.c} placeholders that point into the content file (guest.* are filled on the page itself). */
export const PLACEHOLDER = /\{([a-z][a-z0-9_]*(?:\.[a-z0-9_]+)+)\}/g;

/** Fill in {placeholders} in one language. Unknown ones (and guest.*) are left as they are. */
export function expand(str, lang, content, depth = 0) {
  if (depth > 8) throw new Error(`Placeholders inside placeholders go too deep in: ${str}`);
  return String(str).replace(PLACEHOLDER, (m, key) => {
    if (key.startsWith('guest.')) return m;
    const v = getPath(content, key);
    if (isPair(v)) return expand(v[lang], lang, content, depth + 1);
    if (typeof v === 'string' || typeof v === 'number') return expand(String(v), lang, content, depth + 1);
    return m;
  });
}

/** The text at a key, in one language, placeholders filled in. A plain string is the same in both languages. */
export function text(content, key, lang) {
  const v = getPath(content, key);
  if (isPair(v)) return expand(v[lang], lang, content);
  if (typeof v === 'string' || typeof v === 'number') return expand(String(v), lang, content);
  throw new Error(`site-content.json has no text at "${key}"`);
}

/* ---------------- theme ---------------- */

export const cssName = (key) => `--${key.replace(/_/g, '-')}`;
export const THEME_TOKEN_GROUPS = ['palette', 'typography', 'shape_and_spacing', 'decor', 'motion'];
export const THEME_ROLE_GROUPS = ['colors_light', 'colors_dark'];

/** What kind of CSS value a theme key holds, from its group and name (the check tool and the page use this). */
export function themeKind(group, key, value = '') {
  const v = String(value).trim();
  if (group === 'typography') {
    if (key.startsWith('font_')) return 'font-family';
    if (key.includes('weight')) return 'font-weight';
    if (key.includes('letter_spacing')) return 'letter-spacing';
    if (key.includes('line_height')) return 'line-height';
    return 'length';
  }
  if (group === 'motion') return key.startsWith('dur_') ? 'duration' : 'easing';
  if (group === 'decor') return key === 'pattern' ? 'image' : 'number';
  if (group === 'shape_and_spacing') return key.startsWith('shadow_') ? 'shadow' : 'length';
  if (key === 'cue_scrim') return 'rgb-triplet';
  if (key === 'band_dim') return 'number';
  if (key === 'seal_shadow') return 'filter';
  if (key === 'band_shadow') return 'color';
  if (key.endsWith('_shadow') || key.startsWith('shadow_')) return 'shadow';
  if (/^(linear|radial|conic|repeating-[a-z]+)-gradient\(/.test(v) || key.startsWith('foil') || key === 'name_foil' || key.startsWith('band_hero') || key.startsWith('band_intro')) return 'image-or-color';
  return 'color';
}

/** Declarations "  --name: value;" for one group (fonts can be left out: they are not applied live). */
export function themeDeclarations(theme, group, { indent = '    ', skipFonts = false } = {}) {
  return Object.entries(theme[group] || {})
    .filter(([k, t]) => t && typeof t === 'object' && 'value' in t && !(skipFonts && k.startsWith('font_')))
    .map(([k, t]) => `${indent}${cssName(k)}: ${String(t.value).trim()};`);
}

/** The generated CSS regions: tokens (shared by every page) and colour roles (light, then dark on screen). */
export function themeCss(theme) {
  const tokens = THEME_TOKEN_GROUPS.flatMap((g) => themeDeclarations(theme, g)).join('\n') + '\n';
  const roles = [
    '  :root {',
    '    color-scheme: light;',
    ...themeDeclarations(theme, 'colors_light'),
    '  }',
    '  @media screen { :root[data-theme="dark"] {',
    '    color-scheme: dark;',
    ...themeDeclarations(theme, 'colors_dark'),
    '  } }',
  ].join('\n') + '\n';
  return { tokens, roles };
}

/** A short fingerprint of the theme values the page applies live (fonts are not applied live, so they are left out).
 *  The page script works out the same fingerprint from the fetched file: a difference means the file changed after
 *  the last sync, and the page applies the new values itself. FNV-1a, 32 bits, over "group.key=value" lines. */
export function themeFingerprint(theme) {
  let h = 0x811c9dc5;
  for (const group of [...THEME_TOKEN_GROUPS, ...THEME_ROLE_GROUPS]) {
    for (const [k, t] of Object.entries(theme[group] || {})) {
      if (!t || typeof t !== 'object' || !('value' in t) || k.startsWith('font_')) continue;
      const line = `${group}.${k}=${String(t.value).trim()}\n`;
      for (let i = 0; i < line.length; i++) { h ^= line.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    }
  }
  return h.toString(16).padStart(8, '0');
}

/* ---------------- values worked out from the content ---------------- */

/** The venue in the shape the link builders expect. */
export function venueForLinks(content) {
  const v = content.venue;
  return {
    mapUrl: v.map_url || '',
    geo: Number.isFinite(v.latitude) && Number.isFinite(v.longitude) ? { lat: v.latitude, lng: v.longitude } : null,
    mapQuery: v.map_search || '',
    qrQuery: v.qr_search || '',
    en: { name: text(content, 'venue.name', 'en') },
  };
}

export function derive(content, theme) {
  const t = (key, lang = 'en') => text(content, key, lang);
  const siteUrl = content.meta.site_url;
  const venue = venueForLinks(content);
  const cal = content.event.calendar;
  const mapUrl = googleMapsUrl(venue);
  const mapQr = mapQrUrl(venue);
  const location = `${t('venue.name')}, ${t('venue.address')}`;
  const title = expand(cal.title, 'en', content);
  const description = expand(cal.description, 'en', content);
  const start = content.event.starts_at;
  // Google and Outlook links need an end: the start again, i.e. a zero-length entry (no end time shown)
  const linkInput = { title, start, end: start, details: description, location, ctz: content.event.time_zone };
  const ics = buildIcs({
    uid: cal.uid,
    start,
    stamp: '2026-12-10T12:00:00Z',
    sequence: cal.sequence,
    summary: title,
    description,
    location: content.venue.full_address || location,
    url: siteUrl,
    reminders: cal.reminders,
    geo: venue.geo ? { ...venue.geo, title: venue.en.name, address: content.venue.full_address || location } : null,
  });
  const calRouteUrl = `${siteUrl}?cal`;
  const qrCfg = theme?.features?.card_qr || {};
  const kind = qrCfg.links_to || 'map';
  const provisionalMap = !venue.mapUrl && !venue.geo;
  const placeholderUrl = /example\.invalid/.test(siteUrl);
  const cardQr = {
    kind,
    url: qrCfg.custom_url || { map: mapQr, site: siteUrl, calendar: calRouteUrl }[kind],
    ur: text(content, `card_page.qr_caption.${kind}`, 'ur'),
    en: text(content, `card_page.qr_caption.${kind}`, 'en'),
    label: text(content, `card_page.qr_label.${kind}`, 'en'),
    sample: !qrCfg.custom_url && (kind === 'map' ? provisionalMap : placeholderUrl),
  };
  return {
    siteUrl,
    pageUrl: siteUrl,
    calRouteUrl,
    mapRouteUrl: `${siteUrl}?map`,
    icsPath: cal.file_name,
    icsUrl: `${siteUrl}${cal.file_name}`,
    ogImage: `${siteUrl}${content.meta.share_image}`,
    ics,
    title,
    description,
    location,
    mapUrl,
    mapQrUrl: mapQr,
    directionsUrl: googleDirectionsUrl(venue),
    appleMapsUrl: appleMapsUrl(venue),
    googleCalUrl: googleCalendarUrl(linkInput),
    outlookUrl: outlookUrl(linkInput),
    office365Url: outlookUrl(linkInput, 'outlook.office.com'),
    placeholderUrl,
    provisionalMap,
    cardQr,
  };
}

/** The values the page script needs that are worked out (not typed) and so come from the sync tool. */
export function derivedForPage(d) {
  return {
    ics: d.icsPath,
    links: { google: d.googleCalUrl, outlook: d.outlookUrl, office: d.office365Url, map: d.mapUrl, directions: d.directionsUrl, apple: d.appleMapsUrl },
    cardQr: { kind: d.cardQr.kind, sample: d.cardQr.sample },
  };
}

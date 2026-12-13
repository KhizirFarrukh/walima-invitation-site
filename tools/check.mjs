// Checks the two config files (site/config/site-content.json and site-theme.json) and the pages that use them.
//
//   node tools/check.mjs
//
// Problems (exit code 1): a JSON mistake (with its line, column and a plain hint), a text missing in one
// language, a page asking for a key that is not in the file, a colour or size the browser cannot read, a date
// that does not match its weekday, a link with an unsafe scheme, a phone number in the wrong form, a missing
// file (exact upper and lower case), a colour pair below the WCAG AA contrast level.
// Warnings (exit code 0): keys no page uses, pages not yet synced, Urdu text with no Urdu letters, and so on.
// Built-in Node modules only: it runs straight after downloading the project, with no npm install.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import {
  readJsonFile, JsonFileError, stripNotes, isPair, getPath, PLACEHOLDER, expand, themeKind, cssName,
  THEME_TOKEN_GROUPS, THEME_ROLE_GROUPS, CONTENT_FILE, THEME_FILE, SITE, ROOT, toUrduDigits, LANGS,
} from './lib/content.mjs';
import { scan, walk } from './lib/html-scan.mjs';

const problems = [];
const warnings = [];
const problem = (where, msg) => problems.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);
const rel = (f) => path.relative(ROOT, f).replace(/\\/g, '/');

/* ---------------- 1. the files read as JSON ---------------- */
function load(file) {
  try { return readJsonFile(file); } catch (e) {
    if (e instanceof JsonFileError) problems.push(e.message);
    else problems.push(`${rel(file)}: ${e.code === 'ENOENT' ? 'the file is missing' : e.message}`);
    return null;
  }
}
// --content=FILE / --theme=FILE check other copies (the tests use these); the pages are still the real ones
const arg = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || '').slice(name.length + 3) || null;
const contentFile = arg('content') ? path.resolve(arg('content')) : CONTENT_FILE;
const themeFile = arg('theme') ? path.resolve(arg('theme')) : THEME_FILE;
const customFiles = contentFile !== CONTENT_FILE || themeFile !== THEME_FILE;
const rawContent = load(contentFile);
const rawTheme = load(themeFile);
if (!rawContent || !rawTheme) finish();
const content = stripNotes(rawContent);
const theme = stripNotes(rawTheme);
const CF = 'site-content.json', TF = 'site-theme.json';

/* ---------------- 2. file basics ---------------- */
for (const [raw, name, schema] of [[rawContent, CF, './schemas/site-content.schema.json'], [rawTheme, TF, './schemas/site-theme.schema.json']]) {
  if (raw.schema_version !== 1) problem(name, `schema_version must be 1 (found ${JSON.stringify(raw.schema_version)})`);
  if (raw.$schema !== schema) warn(name, `"$schema" should be "${schema}" (editors use it to help with typing)`);
  if (!existsSync(path.join(path.dirname(CONTENT_FILE), schema))) warn(name, `the schema file ${schema} is missing`);
}
// key names: snake_case English (keys starting with _ are notes, $ is for editors)
(function keys(v, where, file) {
  if (Array.isArray(v)) { v.forEach((x, i) => keys(x, `${where}.${i}`, file)); return; }
  if (!v || typeof v !== 'object') return;
  for (const [k, x] of Object.entries(v)) {
    if (/^[_$]/.test(k)) continue;
    if (!/^[a-z][a-z0-9_]*$/.test(k) && !/^\d+$/.test(k)) problem(file, `key "${where ? `${where}.` : ''}${k}" should be lower-case English words joined by _ (snake_case)`);
    keys(x, where ? `${where}.${k}` : k, file);
  }
})(rawContent, '', CF);

/* ---------------- 3. texts: both languages, placeholders ---------------- */
const ARABIC = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/;
const GUEST_SLOTS = new Set(['guest.name', 'guest.salutation', 'guest.name_line']);
const leafKeys = []; // every text, number or flag in the content: for the "unused" check
(function texts(v, where) {
  if (isPair(v) || (v && typeof v === 'object' && !Array.isArray(v) && ('en' in v || 'ur' in v))) {
    leafKeys.push(where);
    for (const l of LANGS) {
      if (typeof v[l] !== 'string') { problem(CF, `${where} has no "${l}" text (every text needs "en" and "ur")`); continue; }
      if (!v[l].trim() && !v.optional) problem(CF, `${where}.${l} is empty (fill it in, or add "optional": true if this language shows nothing here)`);
    }
    for (const k of Object.keys(v)) if (!['en', 'ur', 'optional'].includes(k)) problem(CF, `${where} has an unknown part "${k}" (a text has only "en", "ur" and, if needed, "optional")`);
    if (typeof v.ur === 'string' && !ARABIC.test(v.ur.replace(PLACEHOLDER, '')) && /[a-z]{3}/i.test(v.ur.replace(PLACEHOLDER, ''))) warn(CF, `${where}.ur has no Urdu letters: "${v.ur}"`);
    if (typeof v.en === 'string' && ARABIC.test(v.en.replace(PLACEHOLDER, ''))) warn(CF, `${where}.en has Urdu letters: "${v.en}"`);
    for (const l of LANGS) if (typeof v[l] === 'string') placeholders(v[l], `${where}.${l}`);
    return;
  }
  if (Array.isArray(v)) { v.forEach((x, i) => texts(x, `${where}.${i}`)); if (!v.length) leafKeys.push(where); return; }
  if (v && typeof v === 'object') { for (const [k, x] of Object.entries(v)) texts(x, where ? `${where}.${k}` : k); return; }
  leafKeys.push(where);
  if (typeof v === 'string') placeholders(v, where);
})(content, '');
function placeholders(str, where) {
  for (const [, key] of str.matchAll(PLACEHOLDER)) {
    if (key.startsWith('guest.')) { if (!GUEST_SLOTS.has(key)) problem(CF, `${where} uses {${key}}: the guest parts are {guest.name}, {guest.salutation} and {guest.name_line}`); continue; }
    const v = getPath(content, key);
    if (v === undefined) problem(CF, `${where} uses {${key}}, which is not in the file`);
    else if (!(isPair(v) || typeof v === 'string' || typeof v === 'number')) problem(CF, `${where} uses {${key}}, which is not a text`);
  }
  try { for (const l of LANGS) expand(str, l, content); } catch (e) { problem(CF, `${where}: ${e.message}`); }
}

/* ---------------- 4. the event: dates, links, numbers ---------------- */
const ev = content.event || {};
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?([+-]\d{2}:\d{2}|Z)$/;
if (!ISO.test(ev.starts_at || '') || Number.isNaN(Date.parse(ev.starts_at))) {
  problem(CF, `event.starts_at "${ev.starts_at}" must look like 2027-01-17T22:00:00+05:00 (date, T, time, time zone)`);
} else {
  let tzOk = true;
  try { new Intl.DateTimeFormat('en-GB', { timeZone: ev.time_zone }); } catch { tzOk = false; problem(CF, `event.time_zone "${ev.time_zone}" is not a time zone name (Pakistan is Asia/Karachi)`); }
  if (tzOk) {
    const start = new Date(ev.starts_at), tz = ev.time_zone;
    const part = (o) => new Intl.DateTimeFormat('en-GB', { ...o, timeZone: tz }).format(start);
    const wd = part({ weekday: 'long' }), day = part({ day: 'numeric' }), month = part({ month: 'long' }), year = part({ year: 'numeric' });
    const en = (k) => (isPair(ev[k]) ? ev[k].en : ''), ur = (k) => (isPair(ev[k]) ? ev[k].ur : '');
    if (en('weekday') !== wd) problem(CF, `event.weekday.en is "${en('weekday')}" but ${ev.starts_at} is a ${wd}`);
    const urWd = { Monday: 'پیر', Tuesday: 'منگل', Wednesday: 'بدھ', Thursday: 'جمعرات', Friday: 'جمعہ', Saturday: 'ہفتہ', Sunday: 'اتوار' }[wd];
    if (!ur('weekday').includes(urWd)) problem(CF, `event.weekday.ur should contain «${urWd}» (${wd})`);
    if (en('date') !== `${day} ${month}, ${year}`) problem(CF, `event.date.en should read "${day} ${month}, ${year}" (one English form everywhere)`);
    if (!ur('date').includes(toUrduDigits(day)) || !ur('date').includes(toUrduDigits(year))) problem(CF, `event.date.ur should contain the day ${toUrduDigits(day)} and the year ${toUrduDigits(year)} in Urdu digits`);
    for (const [i, item] of (ev.schedule || []).entries()) {
      if (!isPair(item?.label) || !isPair(item?.time)) problem(CF, `event.schedule.${i} needs a "label" and a "time", each with en and ur`);
      else if (/\d/.test(item.time.ur)) problem(CF, `event.schedule.${i}.time.ur uses 0–9: write Urdu digits (۰–۹)`);
    }
  }
}
// the owner's decision: the invitation gives no end time (the calendar entry has a start only)
for (const k of ['ends_at', 'end', 'end_time']) if (k in ev) problem(CF, `event.${k}: the invitation has no end time (an owner decision); remove it`);
for (const r of ev.calendar?.reminders || []) if (!/^-?P(\d+[WD])?(T(\d+[HMS])+)?$/.test(r) || r === 'P' || r === '-P') problem(CF, `event.calendar.reminders "${r}" is not a duration like -P1D (a day before), -PT1H (an hour before) or PT0S (at the start)`);
if (!/^[a-z0-9-]+\.ics$/.test(ev.calendar?.file_name || '')) problem(CF, `event.calendar.file_name should be lower-case letters, digits and dashes ending in .ics (found "${ev.calendar?.file_name}")`);
const v = content.venue || {};
if (v.latitude != null && !(typeof v.latitude === 'number' && Math.abs(v.latitude) <= 90)) problem(CF, 'venue.latitude must be a number between -90 and 90');
if (v.longitude != null && !(typeof v.longitude === 'number' && Math.abs(v.longitude) <= 180)) problem(CF, 'venue.longitude must be a number between -180 and 180');

// links: only safe kinds of address
const SAFE = /^(https:|tel:|mailto:|whatsapp:)/i;
(function links(x, where) {
  if (Array.isArray(x)) { x.forEach((y, i) => links(y, `${where}.${i}`)); return; }
  if (x && typeof x === 'object') { for (const [k, y] of Object.entries(x)) links(y, where ? `${where}.${k}` : k); return; }
  if (typeof x !== 'string') return;
  const looksLikeLink = /_url$|\.(map_url|site_url)$/.test(where) || /^[a-z][a-z0-9+.-]*:\/?\/?\S/i.test(x.trim()) && !/\s/.test(x.trim());
  if (!looksLikeLink || !x) return;
  if (/^(javascript|data|vbscript|file):/i.test(x.trim())) problem(CF, `${where} uses an unsafe kind of link: "${x}"`);
  else if (/^http:/i.test(x)) problem(CF, `${where} starts with http:// : use https://`);
  else if (/^[a-z][a-z0-9+.-]*:/i.test(x) && !SAFE.test(x)) problem(CF, `${where}: only https, tel, mailto and WhatsApp links are allowed ("${x}")`);
})(content, '');
if (!/^https:\/\/.+\/$/.test(content.meta?.site_url || '')) problem(CF, 'meta.site_url must start with https:// and end with /');
// phone numbers
for (const [i, c] of (Array.isArray(content.contacts) ? content.contacts : []).entries()) {
  for (const k of ['phone', 'whatsapp']) {
    if (!c[k]) continue;
    const digits = String(c[k]).replace(/\D/g, '');
    if (!/^\+?[\d\s()-]+$/.test(c[k]) || digits.length < 10 || digits.length > 15) problem(CF, `contacts.${i}.${k} "${c[k]}" is not a phone number in the form +92 3xx xxxxxxx`);
  }
  if (!c.phone && !c.whatsapp) problem(CF, `contacts.${i} needs a phone or whatsapp number`);
  if (c.name !== undefined && !isPair(c.name) && typeof c.name !== 'string') problem(CF, `contacts.${i}.name should be { "en": "…", "ur": "…" }`);
}
if (content.guest?.salutations && !content.guest.salutations[content.guest.default_salutation]) problem(CF, `guest.default_salutation "${content.guest.default_salutation}" is not one of ${Object.keys(content.guest.salutations).join(', ')}`);

/* ---------------- 5. files the config names exist (exact case) ---------------- */
function existsExact(base, relPath) {
  let dir = base;
  for (const part of relPath.split('/').filter(Boolean)) {
    if (part === '.') continue;
    if (!existsSync(dir)) return false;
    const names = readdirSync(dir);
    if (!names.includes(part)) return names.find((n) => n.toLowerCase() === part.toLowerCase()) ? 'case' : false;
    dir = path.join(dir, part);
  }
  return true;
}
const fileCheck = (where, relPath, from = SITE) => {
  const r = existsExact(from, relPath);
  if (r === 'case') problem(where, `"${relPath}" exists only with different upper and lower case letters: hosts such as GitHub Pages and Vercel treat them as different files`);
  else if (!r) problem(where, `the file "${relPath}" is missing`);
};
if (content.meta?.share_image) fileCheck(`${CF} meta.share_image`, content.meta.share_image);

/* ---------------- 6. the theme ---------------- */
const REQUIRED = ['colors_light', 'colors_dark', 'typography', 'shape_and_spacing', 'decor', 'motion', 'sections', 'buttons', 'features', 'feature_wishlist', 'meta_settings'];
for (const g of REQUIRED) if (!(g in theme)) problem(TF, `the group "${g}" is missing`);
if (!Array.isArray(theme.feature_wishlist)) problem(TF, 'feature_wishlist must be a list: [ "a wish", "another wish" ]');
else theme.feature_wishlist.forEach((w, i) => { if (typeof w !== 'string') problem(TF, `feature_wishlist.${i} should be a text`); });

// the value of every look entry is something the browser can read
const NUM = '[-+]?(?:\\d+\\.?\\d*|\\.\\d+)';
const LEN = `(?:0|${NUM}(?:px|rem|em|%|vw|vh|svh|dvh|ch|ex|pt|cqi|cqw))`;
const VAR = 'var\\(--[a-z0-9-]+(?:,[^()]*)?\\)';
const balanced = (s) => { let d = 0; for (const ch of s) { if (ch === '(') d++; else if (ch === ')' && --d < 0) return false; } return d === 0; };
const NAMED = new Set(['transparent', 'currentcolor', 'black', 'white', 'red', 'green', 'blue', 'gold', 'ivory', 'inherit']);
function isColor(s) {
  s = s.trim();
  if (new RegExp(`^${VAR}$`).test(s)) return true;
  if (/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s)) return true;
  if (/^(rgb|rgba|hsl|hsla|color-mix|oklch|oklab|lab|lch)\(.*\)$/i.test(s) && balanced(s)) return true;
  return NAMED.has(s.toLowerCase());
}
const splitTop = (s, sep = ',') => { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === sep && d === 0) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map((x) => x.trim()); };
const isLength = (s) => new RegExp(`^(${LEN}|${VAR}|(calc|min|max|clamp)\\(.*\\))$`).test(s.trim()) && balanced(s);
const isGradient = (s) => /^(repeating-)?(linear|radial|conic)-gradient\(.*\)$/.test(s.trim()) && balanced(s);
const isShadow = (s) => s.trim() === 'none' || new RegExp(`^${VAR}$`).test(s.trim()) || splitTop(s).every((p) => {
  const parts = splitTop(p, ' ').filter(Boolean).filter((x) => x !== 'inset');
  const lens = parts.filter((x) => new RegExp(`^${LEN}$`).test(x));
  const cols = parts.filter((x) => !new RegExp(`^${LEN}$`).test(x));
  return lens.length >= 2 && lens.length <= 4 && cols.length <= 1 && cols.every(isColor);
});
const VALID = {
  color: isColor,
  'image-or-color': (s) => isColor(s) || isGradient(s),
  image: (s) => /^url\(.*\)$/.test(s.trim()) || isGradient(s),
  length: isLength,
  shadow: isShadow,
  filter: (s) => s.trim() === 'none' || /^((drop-shadow|blur|brightness|contrast|grayscale|opacity|saturate|sepia)\(.*\)\s*)+$/.test(s.trim()) && balanced(s),
  duration: (s) => /^\d+(\.\d+)?m?s$/.test(s.trim()),
  easing: (s) => /^(ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end)$/.test(s.trim()) || (/^cubic-bezier\(([^,]+,){3}[^,]+\)$/.test(s.trim()) && splitTop(s.trim().slice(13, -1)).every((n) => new RegExp(`^${NUM}$`).test(n))) || /^steps\(\d+(,\s*[a-z-]+)?\)$/.test(s.trim()),
  number: (s) => new RegExp(`^${NUM}$`).test(s.trim()),
  'font-weight': (s) => /^([1-9]00|normal|bold|bolder|lighter)$/.test(s.trim()),
  'letter-spacing': (s) => s.trim() === 'normal' || isLength(s),
  'line-height': (s) => s.trim() === 'normal' || new RegExp(`^${NUM}$`).test(s.trim()) || isLength(s),
  'font-family': (s) => splitTop(s).every((f) => /^'[^']+'$|^"[^"]+"$|^[a-zA-Z-]+$/.test(f)),
  'rgb-triplet': (s) => /^\d{1,3}\s+\d{1,3}\s+\d{1,3}$/.test(s.trim()) && s.trim().split(/\s+/).every((n) => +n <= 255),
};
const defined = new Set();
for (const g of [...THEME_TOKEN_GROUPS, ...THEME_ROLE_GROUPS]) for (const k of Object.keys(theme[g] || {})) defined.add(cssName(k));
for (const g of [...THEME_TOKEN_GROUPS, ...THEME_ROLE_GROUPS, 'meta_settings']) {
  for (const [k, t] of Object.entries(rawTheme[g] || {})) {
    if (k.startsWith('_')) continue;
    const where = `${g}.${k}`;
    if (!t || typeof t !== 'object' || !('value' in t)) { problem(TF, `${where} needs "value", "change_request" and "used_for"`); continue; }
    if (typeof t.change_request !== 'string') problem(TF, `${where} needs "change_request" (a text; leave it "" when there is no request)`);
    if (typeof t.used_for !== 'string' || !t.used_for.trim()) problem(TF, `${where} needs "used_for": where the value is used`);
    if (t.change_request && t.change_request.trim()) warn(TF, `${where} has a change request for your AI agent: "${t.change_request}"`);
    const val = String(t.value);
    if (/[;{}<>]/.test(val)) { problem(TF, `${where} "${val}" contains ; { } < or >, which a value cannot have`); continue; }
    if (g === 'meta_settings') {
      if (k.startsWith('theme_color') && !/^#[0-9a-f]{6}$/i.test(val)) problem(TF, `${where} must be a colour like #0E3B2E`);
      continue;
    }
    const kind = themeKind(g, k, val);
    if (!VALID[kind](val)) problem(TF, `${where} "${val}" is not a valid ${kind.replace('-', ' ')} (example: ${{ color: '#12E703 or rgb(255 253 248 / .7)', length: '1rem or 12px', duration: '250ms', shadow: '0 2px 8px rgb(0 0 0 / .2)', number: '.9' }[kind] || 'see used_for'})`);
    for (const [, name] of val.matchAll(/var\((--[a-z0-9-]+)/g)) if (!defined.has(name)) problem(TF, `${where} points to ${name}, which the theme does not define`);
  }
}
for (const k of Object.keys(theme.colors_dark || {})) if (!(k in (theme.colors_light || {})) && !k.startsWith('shadow_')) warn(TF, `colors_dark.${k} has no colors_light partner`);
for (const k of Object.keys(theme.colors_light || {})) if (!(k in (theme.colors_dark || {}))) warn(TF, `colors_light.${k} has no colors_dark partner (dark mode keeps the light value)`);

// switches
const f = theme.features || {};
for (const [k, x] of Object.entries(f)) if (typeof x?.enabled !== 'boolean') problem(TF, `features.${k}.enabled must be true or false`);
if (f.dark_mode && !['light', 'dark'].includes(f.dark_mode.start)) problem(TF, 'features.dark_mode.start must be "light" or "dark"');
if (f.language && !LANGS.includes(f.language.start)) problem(TF, 'features.language.start must be "en" or "ur"');
for (const k of ['dark_mode', 'language']) if (f[k] && typeof f[k].remember !== 'boolean') problem(TF, `features.${k}.remember must be true or false`);
if (f.card_qr && !['map', 'site', 'calendar'].includes(f.card_qr.links_to)) problem(TF, 'features.card_qr.links_to must be "map", "site" or "calendar"');
if (f.card_qr?.custom_url && !/^https:\/\//.test(f.card_qr.custom_url)) problem(TF, 'features.card_qr.custom_url must start with https:// (or stay "")');
for (const [k, x] of Object.entries(theme.sections || {})) {
  if (typeof x?.visible !== 'boolean') problem(TF, `sections.${k}.visible must be true or false`);
  if (k !== 'footer' && k !== 'hero' && typeof x?.order !== 'number') problem(TF, `sections.${k}.order must be a number`);
}
const STYLES = ['gold', 'ghost', 'pill', 'plain', 'link', 'dock'];
const indexHtml = readFileSync(path.join(SITE, 'index.html'), 'utf8');
const icons = new Set([...indexHtml.matchAll(/<symbol id="i-([a-z0-9-]+)"/g)].map((m) => m[1]));
for (const [k, b] of Object.entries(theme.buttons || {})) {
  if (typeof b?.visible !== 'boolean') problem(TF, `buttons.${k}.visible must be true or false`);
  if (!STYLES.includes(b?.style)) problem(TF, `buttons.${k}.style must be one of ${STYLES.join(', ')}`);
  if (b?.icon && !icons.has(b.icon)) problem(TF, `buttons.${k}.icon "${b.icon}" is not one of the icons: ${[...icons].join(', ')}`);
  if (b?.label && getPath(content, b.label) === undefined) problem(TF, `buttons.${k}.label "${b.label}" is not in ${CF}`);
}

/* ---------------- 7. contrast (WCAG AA) ---------------- */
function parseColor(s) {
  s = s.trim();
  let m = /^#([0-9a-f]{3,8})$/i.exec(s);
  if (m) {
    let h = m[1];
    if (h.length <= 4) h = [...h].map((c) => c + c).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
  }
  m = /^rgba?\(([^)]+)\)$/i.exec(s);
  if (m) {
    const [rgb, a] = m[1].split('/').map((x) => x.trim());
    const p = rgb.split(/[\s,]+/).filter(Boolean).map(Number);
    const alpha = a !== undefined ? parseFloat(a) * (a.endsWith('%') ? 0.01 : 1) : (p[3] ?? 1);
    return [p[0], p[1], p[2], alpha];
  }
  if (s.toLowerCase() === 'white') return [255, 255, 255, 1];
  if (s.toLowerCase() === 'black') return [0, 0, 0, 1];
  return null;
}
function resolver(mode) {
  const vars = {};
  for (const g of THEME_TOKEN_GROUPS) for (const [k, t] of Object.entries(theme[g] || {})) if (t?.value !== undefined) vars[cssName(k)] = String(t.value);
  for (const [k, t] of Object.entries(theme.colors_light || {})) vars[cssName(k)] = String(t.value);
  if (mode === 'dark') for (const [k, t] of Object.entries(theme.colors_dark || {})) vars[cssName(k)] = String(t.value);
  const res = (s, depth = 0) => (depth > 10 ? s : s.replace(/var\((--[a-z0-9-]+)\)/g, (_, n) => res(vars[n] ?? '', depth + 1)));
  return (role) => res(`var(${cssName(role)})`);
}
// every colour named in a value (a gradient gives its stops)
const colorsIn = (s) => [...s.matchAll(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi)].map((m) => parseColor(m[0])).filter(Boolean);
const lum = ([r, g, b]) => { const c = [r, g, b].map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const over = (fg, bg) => [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3])).concat(1);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// [text, backgrounds, minimum]: 4.5 for normal text, 3 for large text (hero names, headings) and focus rings
const PAIRS = [
  ['text', ['surface', 'surface_2', 'raised', 'raised_2'], 4.5], ['text_2', ['surface', 'surface_2', 'raised'], 4.5], ['text_3', ['surface', 'surface_2'], 4.5],
  ['heading', ['surface', 'surface_2'], 4.5], ['accent_text', ['surface', 'surface_2'], 4.5], ['link', ['surface', 'surface_2', 'raised'], 4.5],
  ['btn_primary_fg', ['btn_primary', 'btn_primary_hover'], 4.5],
  ['band_text', ['band_hero', 'band_promo', 'band_foot'], 4.5], ['band_strong', ['band_hero', 'band_promo', 'band_foot'], 4.5],
  ['band_soft', ['band_hero', 'band_foot'], 4.5], ['band_accent', ['band_hero', 'band_promo'], 4.5], ['band_title', ['band_hero'], 3],
  ['focus_ring', ['surface', 'surface_2'], 3],
];
for (const mode of ['light', 'dark']) {
  const get = resolver(mode);
  for (const [fgRole, bgRoles, min] of PAIRS) {
    if (!(fgRole in (theme.colors_light || {}))) continue;
    const fgList = colorsIn(get(fgRole));
    if (fgList.length !== 1) continue; // gradients or unknown: not measured
    for (const bgRole of bgRoles) {
      if (!(bgRole in (theme.colors_light || {}))) continue;
      for (const bg0 of colorsIn(get(bgRole))) {
        const bg = bg0[3] < 1 ? over(bg0, [255, 255, 255, 1]) : bg0;
        const r = ratio(over(fgList[0], bg), bg);
        if (r >= min) continue;
        // an owner-approved exception: "_contrast_note" on the text colour's entry says why (the page ignores keys starting with _)
        const note = rawTheme[`colors_${mode}`]?.[fgRole]?._contrast_note;
        const msg = `${mode} mode: ${fgRole} on ${bgRole} has a contrast of ${r.toFixed(2)}:1; WCAG AA needs ${min}:1`;
        if (note) warn(TF, `${msg} (accepted: ${note})`); else problem(TF, msg);
      }
    }
  }
}

/* ---------------- 8. the pages: every key they ask for exists ---------------- */
const PAGES = [['index.html', path.join(SITE, 'index.html')], ['card.html', path.join(SITE, 'card.html')], ['host.html', path.join(SITE, 'host.html')], ['Walima Invitation Card.html', path.join(ROOT, 'Walima Invitation Card.html')], ['og.html', path.join(ROOT, 'tools', 'templates', 'og.html')]];
const DERIVED = new Set(['ics_file', 'map_url', 'directions_url', 'apple_maps_url', 'google_calendar_url', 'outlook_url', 'office_url', 'card_qr_caption', 'default_salutation']);
const ATTRS = ['data-content', 'data-content-href', 'data-content-title', 'data-content-aria-label', 'data-content-alt', 'data-content-src', 'data-content-meta', 'data-content-download', 'data-content-icon', 'data-list'];
const used = new Set();
const pageButtons = new Set(), pageFeatures = new Set(), pageSections = new Set();
for (const [name, file] of PAGES) {
  if (!existsSync(file)) continue;
  const html = readFileSync(file, 'utf8');
  const root = scan(html);
  // a key inside a list's <template> starts with @ (the item): every item's key is checked
  const listOwner = (el) => { for (let e = el.parent; e && e.attrs; e = e.parent) if (e.name === 'template' && e.parent?.attrs?.['data-list']) return e.parent; return null; };
  const concrete = (el, key) => {
    if (!key.startsWith('@')) return [key];
    const owner = listOwner(el);
    if (!owner) { problem(name, `"${key}" is outside a data-list template`); return []; }
    return concrete(owner, owner.attrs['data-list'].value).flatMap((lk) => {
      const items = getPath(content, lk);
      return Array.isArray(items) ? items.map((_, i) => `${lk}.${i}${key.slice(1)}`) : [];
    });
  };
  for (const el of walk(root)) {
    const a = el.attrs || {};
    if (a['data-button']) pageButtons.add(a['data-button'].value);
    if (a['data-feature']) a['data-feature'].value.split(/\s+/).forEach((x) => pageFeatures.add(x));
    if (a['data-section']) pageSections.add(a['data-section'].value);
    for (const attr of ATTRS) {
      if (!a[attr]) continue;
      for (const key of concrete(el, a[attr].value)) {
        used.add(key);
        if (key.startsWith('derived.')) { if (!DERIVED.has(key.slice(8))) problem(name, `${attr}="${key}": there is no worked-out value "${key.slice(8)}"`); continue; }
        const val = getPath(content, key);
        if (val === undefined) { problem(name, `${attr}="${key}" is not in ${CF}`); continue; }
        if (attr === 'data-list') { if (!Array.isArray(val)) problem(name, `data-list="${key}" must point to a list in ${CF}`); continue; }
        if (!(isPair(val) || typeof val === 'string' || typeof val === 'number')) problem(name, `${attr}="${key}" points to a group, not a text`);
        if (attr === 'data-content-icon' && !icons.has(isPair(val) ? val.en : String(val))) problem(name, `the icon "${val}" (${key}) is not in the page's icon set: ${[...icons].join(', ')}`);
      }
    }
    // files the pages load: exact case
    for (const at of ['src', 'href']) {
      const ref = a[at]?.value;
      if (!ref || el.name === 'a' && at === 'href' && !/^(assets\/|[a-z-]+\.(html|ics|jpg|png|webp|svg|css|js)$)/.test(ref)) continue;
      if (/^(https?:|mailto:|tel:|data:|#|\/\/|\?)/.test(ref) || ref.includes('${')) continue;
      if (name === 'Walima Invitation Card.html' || name === 'og.html') continue; // outside the site folder
      fileCheck(name, ref.split(/[?#]/)[0]);
    }
  }
}
for (const b of pageButtons) if (!theme.buttons?.[b]) problem('index.html', `data-button="${b}" is not in ${TF} buttons`);
for (const k of Object.keys(theme.buttons || {})) if (!pageButtons.has(k)) warn(TF, `buttons.${k} is not used by any page`);
for (const x of pageFeatures) if (!f[x]) problem('index.html', `data-feature="${x}" is not in ${TF} features`);
for (const s of pageSections) if (!theme.sections?.[s]) problem('index.html', `data-section="${s}" is not in ${TF} sections`);
for (const s of Object.keys(theme.sections || {})) if (!pageSections.has(s)) warn(TF, `sections.${s} is not on the page`);

/* ---------------- 9. keys nothing uses ---------------- */
// read by name in the page script or the tools (links, calendar, link previews, the card, the family tool)
const script = indexHtml.slice(indexHtml.lastIndexOf('<script>'));
for (const [, key] of script.matchAll(/\b(?:t|textAt)\('([a-z0-9_.]+)'\)/g)) used.add(key);
const READ_BY_NAME = ['meta.', 'event.starts_at', 'event.time_zone', 'event.calendar.', 'event.schedule_text', 'venue.', 'guest.', 'contacts', 'contact_texts.',
  'card_page.', 'host_tool.', 'programme.calendar_qr_label', 'programme.map_qr_label', 'couple.full_names', 'timer.', 'messages.', 'calendar_sheet.help.', 'schema_version'];
for (const s of Object.values(content)) void s;
(function placeholdersUsed(x) {
  if (typeof x === 'string') { for (const [, k] of x.matchAll(PLACEHOLDER)) used.add(k); return; }
  if (x && typeof x === 'object') Object.values(x).forEach(placeholdersUsed);
})(content);
for (const k of leafKeys) {
  const isUsed = [...used].some((u) => u === k || k.startsWith(`${u}.`) || u.startsWith(`${k}.`)) || READ_BY_NAME.some((p) => k === p || k.startsWith(p));
  if (!isUsed) warn(CF, `${k} is not used by any page (remove it, or ask your AI agent to show it)`);
}

/* ---------------- 10. the pages match the config ---------------- */
if (!customFiles) try {
  const { run } = await import('./sync-static.mjs');
  const stale = run({ check: true, quiet: true });
  if (stale.length) warn('pages', `not yet updated from the config files (${stale.join(', ')}): run node tools/sync-static.mjs (link previews, the card and the page without JavaScript use these)`);
} catch (e) {
  problem('sync', e.message);
}

finish();

function finish() {
  const line = '-'.repeat(60);
  if (problems.length) { console.log(`\nProblems (${problems.length}):\n${line}`); problems.forEach((p) => console.log(`  ✗ ${p}`)); }
  if (warnings.length) { console.log(`\nWarnings (${warnings.length}):\n${line}`); warnings.forEach((w) => console.log(`  ! ${w}`)); }
  console.log(problems.length ? `\nCheck failed: ${problems.length} problem(s) to fix.` : `\nCheck passed${warnings.length ? ` with ${warnings.length} warning(s)` : ''}: ${rel(contentFile)} and ${rel(themeFile)} are fine.`);
  process.exit(problems.length ? 1 : 0);
}

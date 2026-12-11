// Loads event.config.json, validates it and derives every value the pages need.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import Ajv from 'ajv';
import { buildIcs } from './ics.mjs';
import { googleCalendarUrl, outlookUrl, googleMapsUrl, googleDirectionsUrl, appleMapsUrl, mapQrUrl } from './links.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SITE = path.join(ROOT, 'site');

const URDU_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
export const toUrduDigits = (s) => String(s).replace(/\d/g, (d) => URDU_DIGITS[d]);

export function loadConfig(file = path.join(ROOT, 'event.config.json')) {
  const cfg = JSON.parse(readFileSync(file, 'utf8'));
  const schema = JSON.parse(readFileSync(path.join(ROOT, 'tools', 'event.schema.json'), 'utf8'));
  const ajv = new Ajv({ allErrors: true, strict: false });
  const validate = ajv.compile(schema);
  if (!validate(cfg)) {
    const msg = validate.errors.map((e) => `  ${e.instancePath || '/'} ${e.message}`).join('\n');
    throw new Error(`event.config.json is invalid:\n${msg}`);
  }
  checkConsistency(cfg);
  return cfg;
}

/** Cross-field checks a JSON schema cannot express. */
export function checkConsistency(cfg) {
  const problems = [];
  const start = new Date(cfg.event.start);
  const meal = new Date(cfg.event.meal);
  // No end time on purpose: the invitation and the calendar entry give only the start.
  if ('end' in cfg.event) problems.push('event.end is not used: the calendar entry has no end time');
  if (!(start <= meal && meal - start < 6 * 3600e3)) problems.push('event.meal must be on the evening of the event, after the start');
  // The written weekday/date must match the real date in Pakistan time.
  const tz = cfg.event.timezone;
  const enWeekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: tz }).format(start);
  if (cfg.display.en.weekday !== enWeekday) problems.push(`display.en.weekday is "${cfg.display.en.weekday}" but the date is a ${enWeekday}`);
  const urWeekday = { Monday: 'پیر', Tuesday: 'منگل', Wednesday: 'بدھ', Thursday: 'جمعرات', Friday: 'جمعہ', Saturday: 'ہفتہ', Sunday: 'اتوار' }[enWeekday];
  if (!cfg.display.ur.weekday.includes(urWeekday)) problems.push(`display.ur.weekday should contain "${urWeekday}"`);
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', timeZone: tz }).format(start);
  const year = new Intl.DateTimeFormat('en-GB', { year: 'numeric', timeZone: tz }).format(start);
  if (!cfg.display.en.date.includes(day) || !cfg.display.en.date.includes(year)) problems.push('display.en.date does not match event.start');
  if (!cfg.display.ur.date.includes(toUrduDigits(day)) || !cfg.display.ur.date.includes(toUrduDigits(year))) problems.push('display.ur.date does not match event.start');
  // one English form everywhere: "17 January, 2027 (Sunday)"
  const month = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: tz }).format(start);
  if (cfg.display.en.date !== `${day} ${month}, ${year}`) problems.push(`display.en.date should read "${day} ${month}, ${year}"`);
  if (cfg.display.en.dateLine !== `${cfg.display.en.date} (${cfg.display.en.weekday})`) problems.push(`display.en.dateLine should read "${cfg.display.en.date} (${cfg.display.en.weekday})"`);
  if (cfg.display.ur.dateLine !== `${cfg.display.ur.date} ${cfg.display.ur.weekday}`) problems.push(`display.ur.dateLine should read "${cfg.display.ur.date} ${cfg.display.ur.weekday}"`);
  if (!cfg.site.url.endsWith('/')) problems.push('site.url must end with "/"');
  if (!/^https:\/\//.test(cfg.site.url)) problems.push('site.url must start with https://');
  if (cfg.venue.mapUrl && !/^https:\/\//.test(cfg.venue.mapUrl)) problems.push('venue.mapUrl must start with https://');
  // A shown contact needs a real number: 10–15 digits, optional +, spaces, dashes or brackets.
  if (cfg.contact?.show) {
    const nums = [cfg.contact.phone, cfg.contact.whatsapp].filter(Boolean);
    if (!nums.length) problems.push('contact.show is true but contact.phone and contact.whatsapp are empty');
    for (const v of nums) {
      const digits = String(v).replace(/\D/g, '');
      if (!/^\+?[\d\s()-]+$/.test(v) || digits.length < 10 || digits.length > 15) problems.push(`contact number "${v}" is not a valid phone number (use +92 3xx xxxxxxx)`);
    }
  }
  if (problems.length) throw new Error(`event.config.json has inconsistent values:\n  ${problems.join('\n  ')}`);
}

const CARD_QR_TEXT = {
  map: {
    ur: 'مقام کا نقشہ', en: 'Venue location', label: 'QR code: venue location on Google Maps',
    promoUr: 'کارڈ کے کونے میں مقام کا کیو آر کوڈ بھی ہے۔', promoEn: 'A small QR code in its corner opens the venue on Google Maps.',
  },
  site: {
    ur: 'آن لائن دعوت نامہ', en: 'Online invitation', label: 'QR code: online invitation',
    promoUr: 'کارڈ کے کونے میں آن لائن دعوت نامے کا کیو آر کوڈ بھی ہے۔', promoEn: 'A small QR code in its corner opens this online invitation.',
  },
  calendar: {
    ur: 'کیلنڈر یاد دہانی', en: 'Calendar reminder', label: 'QR code: add to calendar',
    promoUr: 'کارڈ کے کونے میں کیلنڈر یاد دہانی کا کیو آر کوڈ بھی ہے۔', promoEn: 'A small QR code in its corner adds the Walima to your calendar.',
  },
};

/** Everything derived from the config: URLs, texts, the .ics body. */
export function derive(cfg) {
  const siteUrl = cfg.site.url;
  const pageUrl = siteUrl;
  const calRouteUrl = `${siteUrl}?cal`;
  const mapRouteUrl = `${siteUrl}?map`;
  const icsUrl = `${siteUrl}${cfg.site.icsFile}`;
  const venue = cfg.venue;
  const mapUrl = googleMapsUrl(venue);
  const mapQr = mapQrUrl(venue);
  const location = `${venue.en.name}, ${venue.en.address}`;
  const title = cfg.event.calendarTitle;
  const { groom, bride } = cfg.couple;
  const en = cfg.display.en;
  const description = [
    `Walima of ${groom.en.name} & ${bride.en.name}.`,
    `${en.startLabel} ${en.startTime}, ${en.mealLabel} ${en.mealTime}.`,
    `${venue.en.name}, ${venue.en.address}.`,
    `Map: ${mapUrl}`,
    `Invitation: ${pageUrl}`,
  ].join('\n');
  // Google and Outlook links need an end: the start again, i.e. a zero-length entry (no end time shown)
  const linkInput = { title, start: cfg.event.start, end: cfg.event.start, details: description, location, ctz: cfg.event.timezone };
  const ics = buildIcs({
    uid: cfg.event.uid,
    start: cfg.event.start,
    stamp: '2026-12-10T12:00:00Z',
    sequence: cfg.event.sequence,
    summary: title,
    description,
    location: venue.fullAddress || location,
    url: pageUrl,
    reminders: cfg.event.reminders,
    geo: venue.geo ? { ...venue.geo, title: venue.en.name, address: venue.fullAddress || location } : null,
  });
  const placeholderUrl = /example\.invalid/.test(siteUrl);
  const provisionalMap = !venue.mapUrl && !venue.geo;
  const cardCfg = cfg.card || {};
  const cardKind = cardCfg.qr || 'map';
  const cardQr = {
    kind: cardKind,
    url: cardCfg.qrUrl || { map: mapQr, site: pageUrl, calendar: calRouteUrl }[cardKind],
    ...CARD_QR_TEXT[cardKind],
    // a stand-in until the real link is known: the venue search (not a pinned share link) or the placeholder site URL
    sample: !cardCfg.qrUrl && (cardKind === 'map' ? provisionalMap : placeholderUrl),
  };
  return {
    siteUrl,
    pageUrl,
    calRouteUrl,
    mapRouteUrl,
    icsUrl,
    ogImage: `${siteUrl}assets/og-image.jpg`,
    // the couple's short names together, and the page titles built from them
    shortNames: { ur: `${groom.short.ur} و ${bride.short.ur}`, en: `${groom.short.en} & ${bride.short.en}` },
    pageTitle: `Walima Invitation · ${groom.short.en} & ${bride.short.en}`,
    cardTitle: `دعوت نامہ · ${groom.short.ur} و ${bride.short.ur}`,
    // the page description and the link-preview text (the date in its one English form)
    metaDescription: `Walima Invitation: ${groom.en.name} & ${bride.en.name}, ${en.dateLine}, ${venue.en.name}, ${venue.en.address}.`,
    ogDescription: `${groom.short.en} & ${bride.short.en} · ${en.dateLine} · ${venue.en.name}, ${venue.en.address.split(', ').pop()}`,
    icsPath: cfg.site.icsFile,
    ics,
    mapUrl,
    mapQrUrl: mapQr,
    directionsUrl: googleDirectionsUrl(venue),
    appleMapsUrl: appleMapsUrl(venue),
    googleCalUrl: googleCalendarUrl(linkInput),
    outlookUrl: outlookUrl(linkInput),
    office365Url: outlookUrl(linkInput, 'outlook.office.com'),
    description,
    location,
    placeholderUrl,
    provisionalMap,
    cardQr,
  };
}

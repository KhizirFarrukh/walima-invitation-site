// CA-01…09: the generated .ics is valid, complete and parses in a real iCalendar library.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import ICAL from 'ical.js';
import { buildIcs, foldLine, escapeText, toUtcStamp } from '../../tools/lib/ics.mjs';
import { loadSiteConfig, derive, SITE } from '../../tools/lib/content.mjs';

const { content, theme } = loadSiteConfig();
const d = derive(content, theme);
const onDisk = readFileSync(path.join(SITE, content.event.calendar.file_name), 'utf8');

test('SY-01b the .ics on disk equals the generated text (sync is up to date)', () => {
  assert.equal(onDisk, d.ics);
});

test('CA-04a CRLF line endings only, and every physical line is at most 75 octets', () => {
  assert.ok(onDisk.endsWith('\r\n'));
  assert.ok(!/[^\r]\n/.test(onDisk), 'bare LF found');
  for (const line of onDisk.split('\r\n')) {
    assert.ok(Buffer.byteLength(line, 'utf8') <= 75, `too long: ${line}`);
  }
});

test('CA-01/CA-02 parses with ical.js; times are right in UTC and in Karachi', () => {
  const comp = new ICAL.Component(ICAL.parse(onDisk));
  const ev = new ICAL.Event(comp.getFirstSubcomponent('vevent'));
  assert.equal(ev.startDate.toJSDate().toISOString(), new Date(content.event.starts_at).toISOString());
  assert.equal(ev.endDate.toJSDate().toISOString(), ev.startDate.toJSDate().toISOString(), 'no end time: zero length');
  assert.equal(ev.startDate.toJSDate().toISOString(), '2027-01-17T17:00:00.000Z');
  const local = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', dateStyle: 'full', timeStyle: 'short' }).format(ev.startDate.toJSDate());
  assert.match(local, /Sunday, 17 January 2027 at 22:00/);
  assert.equal(ev.summary, d.title);
  assert.match(ev.location, /Grand Palace/);
  assert.match(ev.description, /Huzaifa Farrukh & Anabia Salman/);
});

test('CA-03 exactly three DISPLAY alarms: 1 day before, 1 hour before, at start', () => {
  const comp = new ICAL.Component(ICAL.parse(onDisk));
  const alarms = comp.getFirstSubcomponent('vevent').getAllSubcomponents('valarm');
  assert.equal(alarms.length, 3);
  const triggers = alarms.map((a) => a.getFirstPropertyValue('trigger').toSeconds()).sort((a, b) => a - b);
  assert.deepEqual(triggers, [-86400, -3600, 0]);
  for (const a of alarms) {
    assert.equal(a.getFirstPropertyValue('action'), 'DISPLAY');
    assert.ok(a.getFirstPropertyValue('description'));
  }
});

test('CA-06 required properties present; no ORGANIZER / X-WR-CALNAME; METHOD:PUBLISH', () => {
  assert.doesNotMatch(onDisk, /^DTEND|^DURATION/m, 'no end time');
  for (const p of ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:', 'METHOD:PUBLISH', 'UID:', 'DTSTAMP:', 'DTSTART:', 'SUMMARY:']) {
    assert.ok(onDisk.includes(p), p);
  }
  assert.ok(!/ORGANIZER/.test(onDisk));
  assert.ok(!/X-WR-CALNAME/.test(onDisk));
});

test('CA-05 TEXT escaping', () => {
  assert.equal(escapeText('a,b;c\\d\ne'), 'a\\,b\\;c\\\\d\\ne');
});

test('CA-04b folding keeps UTF-8 characters and escape pairs whole', () => {
  const urdu = 'DESCRIPTION:' + 'دعوتِ ولیمہ، '.repeat(20);
  const folded = foldLine(urdu);
  for (const l of folded.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75);
  assert.equal(folded.replace(/\r\n /g, ''), urdu);
  const commas = 'DESCRIPTION:' + 'x\\,'.repeat(40);
  const f2 = foldLine(commas);
  for (const l of f2.split('\r\n')) assert.ok(!l.endsWith('\\') || l.endsWith('\\\\'), `split escape: ${l}`);
  assert.equal(f2.replace(/\r\n /g, ''), commas);
});

test('CA-02b UTC stamps and structured location when coordinates are known', () => {
  assert.equal(toUtcStamp('2027-01-17T22:00:00+05:00'), '20270117T170000Z');
  const ics = buildIcs({
    uid: 'u', start: '2027-01-17T22:00:00+05:00', end: '2027-01-18T00:00:00+05:00', summary: 'S', description: 'D', location: 'L',
    reminders: ['-PT1H'], geo: { lat: 24.86, lng: 67.06, title: 'Grand Palace', address: 'Karachi' },
  });
  assert.match(ics, /GEO:24.86;67.06/);
  assert.match(ics.replace(/\r\n /g, ''), /X-APPLE-STRUCTURED-LOCATION;VALUE=URI;X-ADDRESS="Karachi";X-APPLE-RADIUS=150;X-TITLE="Grand Palace":geo:24.86,67.06/);
  new ICAL.Component(ICAL.parse(ics)); // parses
});

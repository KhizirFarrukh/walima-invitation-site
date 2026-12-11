// iCalendar (RFC 5545) builder for the single walima event.
// CRLF line endings, 75-octet folding (UTF-8 aware), TEXT escaping, UTC times.

const enc = new TextEncoder();

/** Escape a TEXT value (RFC 5545 §3.3.11). */
export function escapeText(s) {
  return String(s)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/** Fold one content line to at most 75 octets per physical line, never splitting a UTF-8 character. */
export function foldLine(line) {
  const bytes = enc.encode(line);
  if (bytes.length <= 75) return line;
  const out = [];
  let current = '';
  let currentBytes = 0;
  let limit = 75;
  // Tokens: an escape pair ("\\,") stays together, as does each Unicode character.
  const tokens = line.match(/\\.|[\s\S]/gu) || [];
  for (const ch of tokens) {
    const n = enc.encode(ch).length;
    if (currentBytes + n > limit) {
      out.push(current);
      current = '';
      currentBytes = 0;
      limit = 74; // continuation lines start with one space
    }
    current += ch;
    currentBytes += n;
  }
  out.push(current);
  return out.join('\r\n ');
}

/** 2027-01-17T22:00:00+05:00 -> 20270117T170000Z */
export function toUtcStamp(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) throw new Error(`Invalid date: ${iso}`);
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/**
 * Build the .ics text.
 * @param {object} o
 * @param {string} o.uid
 * @param {string} o.start ISO with offset
 * @param {string} [o.end] ISO with offset; omitted = no DTEND (RFC 5545: the event has no duration)
 * @param {string} o.summary
 * @param {string} o.description
 * @param {string} o.location
 * @param {string} [o.url]
 * @param {string[]} o.reminders ISO 8601 durations relative to start, e.g. "-P1D"
 * @param {{lat:number,lng:number,title:string,address:string}|null} [o.geo]
 * @param {number} [o.sequence]
 * @param {string} [o.stamp] DTSTAMP ISO (fixed for reproducible output)
 */
export function buildIcs(o) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Valima Invitation//Invitation Site//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${o.uid}`,
    `DTSTAMP:${toUtcStamp(o.stamp ?? o.start)}`,
    `DTSTART:${toUtcStamp(o.start)}`,
    ...(o.end ? [`DTEND:${toUtcStamp(o.end)}`] : []),
    `SEQUENCE:${o.sequence ?? 0}`,
    `SUMMARY:${escapeText(o.summary)}`,
    `DESCRIPTION:${escapeText(o.description)}`,
    `LOCATION:${escapeText(o.location)}`,
  ];
  if (o.geo && Number.isFinite(o.geo.lat) && Number.isFinite(o.geo.lng)) {
    lines.push(`GEO:${o.geo.lat};${o.geo.lng}`);
    lines.push(
      `X-APPLE-STRUCTURED-LOCATION;VALUE=URI;X-ADDRESS=${quoteParam(o.geo.address)};` +
        `X-APPLE-RADIUS=150;X-TITLE=${quoteParam(o.geo.title)}:geo:${o.geo.lat},${o.geo.lng}`,
    );
  }
  if (o.url) lines.push(`URL:${o.url}`);
  lines.push('STATUS:CONFIRMED', 'TRANSP:OPAQUE', 'CLASS:PUBLIC');
  for (const trigger of o.reminders) {
    lines.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(alarmText(trigger, o.summary))}`,
      `TRIGGER;RELATED=START:${trigger}`,
      'END:VALARM',
    );
  }
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

function quoteParam(v) {
  // Parameter values cannot contain DQUOTE; strip any and quote the value.
  return `"${String(v).replace(/"/g, "'")}"`;
}

function alarmText(trigger, summary) {
  if (trigger === 'PT0S' || trigger === '-PT0S') return `${summary} (starting now)`;
  if (trigger === '-PT1H') return `${summary} (in 1 hour)`;
  if (trigger === '-P1D' || trigger === '-PT24H') return `${summary} (tomorrow)`;
  return summary;
}

// Link builders shared by the sync tool (baked hrefs) and mirrored in the page script.

const pad = (n) => String(n).padStart(2, '0');

/** ISO with offset -> 20270117T170000Z (Google wants basic UTC). */
export function gStamp(iso) {
  const d = new Date(iso);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

export function googleCalendarUrl({ title, start, end, details, location, ctz }) {
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${gStamp(start)}/${gStamp(end)}`,
    details,
    location,
  });
  if (ctz) p.set('ctz', ctz);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

export function outlookUrl({ title, start, end, details, location }, host = 'outlook.live.com') {
  const p = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: title,
    startdt: new Date(start).toISOString(),
    enddt: new Date(end).toISOString(),
    body: details,
    location,
  });
  return `https://${host}/calendar/0/action/compose?${p.toString()}`;
}

/** Where a tap on "Open in Maps" should go (Google Maps, works as universal link on phones). */
export function googleMapsUrl(venue) {
  if (venue.mapUrl) return cleanShareLink(venue.mapUrl);
  if (venue.geo) return `https://www.google.com/maps/search/?api=1&query=${venue.geo.lat}%2C${venue.geo.lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue.mapQuery)}`;
}

/**
 * The shortest link to the venue, for QR codes (keeps them at version 3): the Google Maps share
 * link as given, else coordinates, else a short search (venue.qrQuery).
 */
export function mapQrUrl(venue) {
  if (venue.mapUrl) return cleanShareLink(venue.mapUrl);
  if (venue.geo) return `https://maps.google.com/?q=${venue.geo.lat},${venue.geo.lng}`;
  return `https://maps.google.com/?q=${encodeURIComponent(venue.qrQuery || venue.mapQuery).replace(/%20/g, '+')}`;
}

/** Drop the tracking parameters that the share sheet adds (e.g. ?g_st=iw from WhatsApp). */
export function cleanShareLink(link) {
  try {
    const url = new URL(link);
    if (/^(maps\.app\.)?goo\.gl$/.test(url.hostname)) url.search = '';
    else url.searchParams.delete('g_st');
    return url.toString();
  } catch {
    return link;
  }
}

export function googleDirectionsUrl(venue) {
  const dest = venue.geo ? `${venue.geo.lat},${venue.geo.lng}` : venue.mapQuery;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}

export function appleMapsUrl(venue) {
  const p = new URLSearchParams();
  if (venue.geo) {
    p.set('ll', `${venue.geo.lat},${venue.geo.lng}`);
    p.set('q', venue.en.name);
  } else {
    p.set('q', venue.mapQuery);
  }
  return `https://maps.apple.com/?${p.toString()}`;
}

export function whatsappUrl(number, text) {
  const digits = String(number || '').replace(/\D/g, '');
  const base = digits ? `https://wa.me/${digits}` : 'https://wa.me/';
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function telUrl(number) {
  return `tel:${String(number || '').replace(/[^\d+]/g, '')}`;
}

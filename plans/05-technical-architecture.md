# 05 — Technical Architecture

> Part of the project plan. Start at [README.md](README.md).

---

## 1. Principles

1. **Static and self-contained.** Every page is one `.html` file with its CSS in `<style>` and JS in `<script>` (R1). Upload the `site/` folder anywhere and it works.
2. **Static-first, enhanced by JS.** All facts, links, QR codes and the calendar file are **baked into the files** ahead of time. JavaScript only *adds* behaviour: intro, countdown, language toggle, personalisation, platform-smart routing, sheet, share. With JS off, the invitation is still complete and every link still works.
3. **Single source of truth.** Event details live in **one file**, `event.config.json`. A sync script (`npm run sync`) writes them into the pages, the `.ics` file and the link-preview tags. A check (`npm run sync:check`, run in tests) fails if anything is out of date.
4. **No runtime dependencies.** No frameworks and no third-party JS on the live site. Only Google Fonts are loaded externally, plus the optional, click-to-load map embed.
5. **Standards first.** iCalendar per RFC 5545, Google Maps URLs, Apple Map Links, Web Share, `<dialog>`, CSS cascade layers, logical properties and container queries, each with fallbacks where needed.

---

## 2. Folder structure

```
walima-invitation-site/
├─ event.config.json          ← THE place to edit event details (names, date, venue, phone, URL)
├─ site/                      ← DEPLOY THIS FOLDER (self-contained static site)
│  ├─ index.html              ← invitation experience (inline CSS + JS)
│  ├─ card.html               ← printable invitation card (inline CSS + JS)
│  ├─ host.html               ← host-only link generator / bulk / batch print (noindex, unlinked)
│  ├─ walima-umar-abeera.ics  ← calendar file (generated; 3 reminders)
│  ├─ robots.txt              ← allows crawling (needed so link previews work); indexing blocked by meta
│  ├─ _headers                ← headers for Cloudflare Pages / Netlify (MIME for .ics, security, caching)
│  └─ assets/
│     ├─ og-image.jpg                  ← WhatsApp/social preview 1200×630 (generated)
│     ├─ card-preview.webp             ← card thumbnail for index (generated)
│     ├─ walima-card-umar-abeera.jpg   ← downloadable/shareable card image (generated)
│     ├─ favicon.svg                   ← monogram star
│     └─ apple-touch-icon.png          ← 180×180 (generated)
├─ tools/                     ← developer scripts (Node; NOT deployed)
│  ├─ serve.mjs               ← local static server (localhost or LAN), correct MIME types
│  ├─ sync.mjs                ← config → pages/.ics/QR/meta  (--check mode for CI/tests)
│  ├─ lib/
│  │  ├─ config.mjs           ← load + validate config (JSON Schema), derived values
│  │  ├─ ics.mjs              ← iCalendar writer (escaping, folding, CRLF, alarms)
│  │  ├─ links.mjs            ← Google/Outlook/Maps/WhatsApp/tel URL builders
│  │  ├─ qr-svg.mjs           ← QR matrix → optimised inline SVG
│  │  ├─ urdu.mjs             ← Urdu digits, weekday/month names, display-string checks
│  │  └─ html-regions.mjs     ← surgical, format-preserving edits of marked HTML regions
│  ├─ event.schema.json       ← JSON Schema for event.config.json (validation + VS Code hints)
│  ├─ make-images.mjs         ← renders OG image, card images, touch icon via Playwright
│  ├─ templates/og.html       ← layout used to render the OG image
│  ├─ shots.mjs               ← screenshot matrix for visual review
│  ├─ print-pdf.mjs           ← prints card.html to PDF per paper size
│  └─ pdf_to_png.py           ← PDF → PNG (PyMuPDF) for visual + QR checks of print output
├─ tests/                     ← Playwright specs, UA fixtures, helpers (see 08)
├─ artifacts/                 ← screenshots, PDFs, reports (git-ignored)
├─ reference/
│  └─ original-card-template.html   ← your original file, kept unchanged for reference
├─ plans/                     ← these planning documents
├─ package.json / package-lock.json / playwright.config.ts / .html-validate.json
├─ .gitignore                 ← node_modules, .venv, artifacts, test-results, playwright-report
└─ README.md                  ← how to edit details, sync, test, deploy
```

> Moving your original `Walima Invitation Card.html` into `reference/` happens in Phase 0, **unchanged**. The new `site/card.html` is built from it.

---

## 3. Single source of truth & the sync tool

```
event.config.json ──► npm run sync ──►  site/index.html   (meta, JSON data block, data-bind texts, baked links, QR SVGs)
        │                               site/card.html    (JSON data block, data-bind texts, QR SVGs)
        │                               site/host.html    (JSON data block)
        │                               site/walima-umar-abeera.ics
        └────► npm run images ──────►  site/assets/og-image.jpg, card-preview.webp, walima-card-….jpg, apple-touch-icon.png
```

**How pages mark generated content** (hand-written HTML stays hand-written; only marked spots change):

| Marker | Example | What sync writes |
|---|---|---|
| `data-bind="path"` on a leaf element | `<span data-bind="venue.name.ur">ٹیولپ لان</span>` | The element's text (escaped) |
| `data-bind-href="linkKey"` | `<a data-bind-href="maps.directions" href="…">` | The `href` attribute |
| `data-qr="key"` on an `<svg>` | `<svg data-qr="calendar" …>…</svg>` | The whole SVG (QR paths, viewBox, aria-label) |
| `<script type="application/json" id="event-data">` | — | The public subset of the config (see §4.2) |
| `<!-- sync:meta -->…<!-- /sync:meta -->` | in `<head>` | `<title>`, description, Open Graph & Twitter tags |

- Edits are **surgical**. `parse5` provides exact source offsets and sync replaces only those ranges, so formatting, inline CSS/JS and comments elsewhere are untouched. Running sync twice produces **no diff** (idempotency test SY-02).
- `--check` mode makes no writes and exits non-zero if any region, the `.ics` or the data block is stale (used by `npm test`).
- Validation before writing: JSON Schema, ISO dates parse, `end > start`, weekday in display strings matches the date (Urdu and English), digits in Urdu strings match the date/time, the phone number is E.164, and the URL is absolute https (or the explicit dev placeholder).

---

## 4. Configuration (`event.config.json`)

### 4.1 Schema (with development defaults; `TODO-CONFIRM` values come from [10](10-open-questions.md))

```json
{
  "$schema": "./tools/event.schema.json",
  "site": {
    "url": "https://example.invalid/",
    "icsFile": "walima-umar-abeera.ics",
    "cardImage": "assets/walima-card-umar-abeera.jpg"
  },
  "event": {
    "uid": "walima-umar-abeera-2027@walima-invite",
    "timezone": "Asia/Karachi",
    "start": "2027-03-27T21:00:00+05:00",
    "meal":  "2027-03-27T22:00:00+05:00",
    "end":   "2027-03-28T00:00:00+05:00",
    "sequence": 0,
    "reminders": ["-P1D", "-PT1H", "PT0S"]
  },
  "display": {
    "dateLong": { "ur": "بروز ہفتہ، ۲۷ مارچ ۲۰۲۷ء", "en": "Saturday, 27 March 2027" },
    "dateCard": { "ur": "مورخہ ۲۷ مارچ ۲۰۲۷ء بروز ہفتہ" },
    "hijri":    { "ur": "", "en": "" },
    "arrival":  { "ur": "۹ بجے شب",  "en": "9:00 PM" },
    "meal":     { "ur": "۱۰ بجے شب", "en": "10:00 PM" },
    "audience": { "ur": "برائے احباب و خواتین", "en": "For gentlemen and ladies" }
  },
  "couple": {
    "groom": { "ur": "عمر عابد", "en": "Umar Abid", "first": { "ur": "عمر", "en": "Umar" } },
    "bride": { "ur": "عبیرہ شہیر", "en": "Abeera Shaheer", "first": { "ur": "عبیرہ", "en": "Abeera" } },
    "groomLineage": [
      { "ur": "فرزند عابد احمد دوائی والے", "en": "Son of Abid Ahmed Dawai Walay" },
      { "ur": "خلف شیخ ستار رشید دوائی والے (مرحوم)", "en": "Grandson of the late Sheikh Sattar Rasheed Dawai Walay" }
    ],
    "brideLineage": [
      { "ur": "بنت ڈاکٹر ایس ایم شہیر الحق چاؤلہ", "en": "Daughter of Dr. S. M. Shaheer-ul-Haq Chawla" },
      { "ur": "خلف ڈاکٹر ایس ایم صدیق چاؤلہ (مرحوم)", "en": "Granddaughter of the late Dr. S. M. Siddiq Chawla" }
    ]
  },
  "hosts": [
    { "ur": "جناب عابد احمد دوائی والے و اہلیہ", "en": "Mr. & Mrs. Abid Ahmed Dawai Walay" },
    { "ur": "و جملہ اہلِ خانہ", "en": "and family" },
    { "ur": "و جملہ اعزاء و اقارب", "en": "and all relatives" }
  ],
  "venue": {
    "name":    { "ur": "ٹیولپ لان", "en": "Tulip Lawn" },
    "address": { "ur": "شاہراہِ فیصل، کراچی", "en": "Shahrah-e-Faisal, Karachi" },
    "lat": 24.8607, "lng": 67.0011,
    "googlePlaceId": "",
    "googleMapsShareUrl": ""
  },
  "contact": { "show": false, "name": { "ur": "", "en": "" }, "phone": "", "whatsapp": true },
  "rsvp":    { "enabled": false, "phone": "" },
  "features": { "english": true, "intro": true, "countdown": true, "localTimeHint": true, "dock": true, "mapPreview": false },
  "share": {
    "title": { "ur": "دعوتِ ولیمہ — عمر و عبیرہ", "en": "Walima Invitation — Umar & Abeera" },
    "text":  { "ur": "آپ کو دعوتِ ولیمہ میں شرکت کی دعوت دی جاتی ہے۔", "en": "You are warmly invited to the Walima reception." }
  }
}
```
*(The lat/lng above are generic Karachi coordinates used as development placeholders only.)*

### 4.2 Public data block (embedded in pages)
`site`, `event`, `display`, `couple.first`, `venue` (name, address, lat/lng), `contact` (only if `show`), `rsvp`, `features`, `share`, plus **derived** fields computed by sync: `links.{ics, google, outlookLive, outlookOffice, mapsDirections, mapsPlace, mapsApple, whatsapp, tel}` and `utc.{start, end}`.

---

## 5. Page internals (`index.html`)

### 5.1 `<head>` order
1. `meta charset`, viewport (`width=device-width, initial-scale=1, viewport-fit=cover`), `<title>`.
2. Privacy/UX meta: `robots: noindex, nofollow, noarchive`, `referrer: strict-origin-when-cross-origin`, `theme-color: #0A2A21`, `color-scheme: light`, `format-detection: telephone=no`.
3. `<!-- sync:meta -->` Open Graph/Twitter.
4. Icons: `favicon.svg`, `apple-touch-icon.png`.
5. `preconnect` to `fonts.googleapis.com` and `fonts.gstatic.com` (crossorigin), then the fonts stylesheet.
6. **Boot script** (tiny, classic, inline, runs before paint): adds `js` class; reads `?cal`/`?map`/`?intro`/repeat-visit/reduced-motion and sets `data-intro="show|skip"` on `<html>` to prevent a flash; does the immediate `?map` hand-off on mobile.
7. `<style>` with **cascade layers**: `@layer reset, tokens, base, layout, components, sections, utilities, motion, print;`

### 5.2 `<body>` skeleton
```html
<a class="skip-link" href="#invitation">…</a>
<svg hidden> <defs> ornaments + icons sprite </defs> </svg>
<div id="intro" role="dialog" aria-modal="true" aria-labelledby="intro-title"> envelope … </div>
<header class="site-header"> monogram · language toggle </header>
<div class="banner" id="inapp-banner" hidden> … </div>
<main id="invitation">
  <section class="hero">        … h1, date, venue, countdown …          </section>
  <section class="letter">      … verse, greeting, couple, paragraph …   </section>
  <section class="programme" id="programme"> … details, actions, QR … </section>
  <section class="map-preview" hidden> … </section>              (optional)
  <section class="card-promo"> … preview + buttons …            </section>
  <section class="dua">         … dua + translation …            </section>
  <section class="hosts">       … hosts, contact, RSVP …         </section>
</main>
<footer class="site-footer"> closing line, share, replay </footer>
<nav class="dock" aria-label="Quick actions" hidden> … </nav>
<dialog id="cal-sheet"> … </dialog>
<div class="toast" role="status" aria-live="polite"></div>
<script type="application/json" id="event-data">{…}</script>
<script> /* main app (IIFE, 'use strict') */ </script>
```
Bilingual content is written twice where it differs: `<div data-lang="ur" lang="ur">…</div><div data-lang="en" lang="en" hidden>…</div>`. CSS shows the block matching `html[lang]`. Arabic blocks appear once.

### 5.3 Main script modules (one IIFE, sections in this order)

| Module | Responsibility | Key functions |
|---|---|---|
| `data` | Parse `#event-data` | `getData()` |
| `env` | Platform & capability detection (§8) | `detectEnv(ua, nav)` returns `{ios, android, mac, desktop, iosNonSafari, inApp, samsung, canShare, canShareFiles, reducedMotion, tz}` |
| `i18n` | Language state, toggle, dynamic strings, digits | `setLang(l)`, `t(key, vars)`, `num(n)`, `fmtLocalTime(date)` |
| `guest` | Read `to`/`s`, render name, propagate params | `readGuest(params)`, `applyGuest(g)`, `withGuestParams(url)` |
| `intro` | Envelope sequence, skip logic, focus/inert | `showIntro()`, `openIntro()` (WAAPI), `skipIntro()` |
| `reveal` | IntersectionObserver reveals and divider draw | `initReveal()` |
| `countdown` | State machine (§15) and rendering | `stateAt(now)`, `render(state)`, `scheduleTick()` |
| `localtime` | Local-time hint | `renderLocalTime()` |
| `calendar` | Primary action, options sheet, help, `?cal` route | `primaryCalendarAction(env)`, `openSheet(mode)`, `showHelp(kind)` |
| `maps` | Targets/rel per platform, Apple link visibility | `prepareMapLinks(env)` |
| `share` | Web Share / clipboard / fallbacks, card image share | `shareInvite()`, `shareCardImage()` |
| `contact` | WhatsApp/tel/RSVP hrefs with guest name | `prepareContact(g)` |
| `dock` | Visibility via observers | `initDock()` |
| `ui` | Toast, disclosure, `<dialog>` fallback | `toast(msg)`, `dialogShim(el)` |
| `hook` | `window.Walima` (read-only state and helpers for tests) | `{ env, state, version }` |

---

## 6. `card.html` and `host.html` internals (summary)
- **card.html:** same head pattern (no OG needed; `noindex`). Modules: `data`, `guest`, `paper` (A4/A5/Letter via a swappable `<style id="page-size">`), `print` (fonts-ready guard), `fit` (container-unit fallback), `back` (history/back link), `image` (download/share pre-rendered image), `edit` (`?edit`, contenteditable + "Save HTML" as in the original), `batch` (renders N personalised cards from `sessionStorage`). Full spec in [06](06-invitation-card.md).
- **host.html:** modules: `data`, `links` (personalised URL builder), `templates` (editable messages, localStorage), `single`, `bulk` (parse lines `name | phone | salutation | lang`), `table` (sent-state in localStorage), `csv` (export), `batchPrint` (writes the list to `sessionStorage` and opens `card.html?batch=1`).

---

## 7. URL parameters (complete spec)

| Param | Values | Pages | Behaviour | Validation |
|---|---|---|---|---|
| `to` | free text | index, card | Guest name | trim; collapse spaces; strip control/format chars except ZWNJ/ZWJ; max 60 chars; rendered via `textContent` |
| `s` | `mm` (default), `m`, `f`, `x` | index, card | Salutation prefix: محترم و محترمہ / محترم / محترمہ / none (English: "Mr. & Mrs." / "Mr." / "Ms." / none) | whitelist |
| `lang` | `ur`, `en` | index, card(UI only), host | Initial language | whitelist; else localStorage; else `ur` |
| `cal` | presence | index | Calendar route (§9.1) | — |
| `map` | presence | index | Directions route | — |
| `intro` | `1`, `0` | index | Force/skip intro | — |
| `paper` | `a4`, `a5`, `letter` | card | Initial paper size | whitelist |
| `edit` | presence | card | Host edit mode | — |
| `batch` | `1` | card | Batch print from `sessionStorage` | ignored if storage is empty |
| `debug` | presence | all | Shows a dev overlay (env detection, sync URL mismatch warnings) | — |

The canonical share URL is always `site.url` **without** personal params.

---

## 8. Platform & capability detection

```js
const ua = navigator.userAgent;
const ios      = /iP(hone|od|ad)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); // iPadOS
const android  = /Android/i.test(ua);
const mac      = /Macintosh/.test(ua) && !ios;
const iosNonSafari = ios && /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|YaBrowser|DuckDuckGo|GSA\//i.test(ua);
const inApp    = /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Snapchat|TikTok|musical_ly|Bytedance|Line\/|MicroMessenger|LinkedInApp|Twitter|Pinterest/i.test(ua)
                 || (android && /; wv\)/.test(ua));            // Android WebView
const samsung  = /SamsungBrowser/i.test(ua);
const mobile   = ios || android || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 768);
const canShare = typeof navigator.share === 'function';
const canShareFiles = !!(navigator.canShare && navigator.canShare({ files: [new File([''], 'x.jpg', { type: 'image/jpeg' })] }));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
```
- UA sniffing is limited to **hand-off decisions** (which app/flow), where feature detection can't help. Everything else uses feature detection.
- The detection function is pure (`detectEnv(ua, navLike)`), so it is unit-tested with a fixture list of real UA strings ([08](08-testing-strategy.md) §4).

---

## 9. Action routing matrices

### 9.1 Calendar

| Context | Primary button | `?cal` route | Sheet order |
|---|---|---|---|
| iOS Safari / iPadOS Safari | Navigate (same tab) to `.ics`, show help `ios-safari` | Same, automatically after 400 ms | Phone calendar (Apple) · Google · Outlook |
| iOS non-Safari | Open sheet in guidance mode `ios-other-browser` | Same | Copy link (for Safari) · Google · Outlook |
| Android (Chrome, Samsung Internet, Firefox) | `.ics` via `<a download>`, then toast + help `android` | Same, automatically | Phone calendar (Google/Samsung) · Google online · Outlook |
| Android WebView / in-app | Sheet guidance `in-app` | Same | Copy link · Google online |
| macOS Safari | `.ics` (opens Calendar.app) | `.ics` | Apple · Google · Outlook |
| Desktop (other) | Open popover | Open popover | Google · Outlook.com · Office 365 · Apple/other (.ics) |
| Event `live`/`past` | Hidden | Shows the state message instead | — |

### 9.2 Maps

| Context | Directions (primary) | Apple Maps link | Map QR (printed and on screen) |
|---|---|---|---|
| iOS (any browser) | Google directions URL, **same tab** (app if installed) | Shown | Google share link (or place URL) |
| Android | Google directions URL, **same tab** (app) | Hidden | same |
| macOS | Google, **new tab** | Shown (opens Maps app) | same |
| Windows/Linux/other desktop | Google, **new tab** (`target="_blank" rel="noopener noreferrer"`) | Hidden | same |

### 9.3 Share, contact, card

| Action | Mobile | Desktop |
|---|---|---|
| Share invitation | `navigator.share({title, text, url: site.url})` | Copy `site.url` + toast (WhatsApp Web link as secondary) |
| Share card image | `navigator.share({files:[jpg]})` if supported, else download | Download |
| WhatsApp | `https://wa.me/<digits>?text=…` (app) | Same (WhatsApp Web / desktop app), new tab |
| Call | `tel:+92…` | Hidden unless the platform supports `tel:` (macOS/iPad shown) |
| View card | `card.html?…` same tab | Same tab |

---

## 10. Calendar implementation

### 10.1 `.ics` file (generated by `tools/lib/ics.mjs`)
```
BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Umar & Abeera//Walima Invitation//EN
CALSCALE:GREGORIAN
METHOD:PUBLISH
BEGIN:VEVENT
UID:walima-umar-abeera-2027@walima-invite
DTSTAMP:20261210T120000Z
SEQUENCE:0
DTSTART:20270327T160000Z
DTEND:20270327T190000Z
SUMMARY:Walima — Umar & Abeera
LOCATION:Tulip Lawn\, Shahrah-e-Faisal\, Karachi
GEO:24.8607;67.0011
X-APPLE-STRUCTURED-LOCATION;VALUE=URI;X-ADDRESS="Shahrah-e-Faisal, Karachi";
 X-APPLE-RADIUS=150;X-TITLE="Tulip Lawn":geo:24.8607,67.0011
DESCRIPTION:Walima reception of Umar Abid & Abeera Shaheer.\nArrival 9:00 PM
  · Dinner 10:00 PM (Pakistan time).\nDirections: https://maps.app.goo.gl/
 …\nInvitation: https://<site>/\n\nدعوتِ ولیمہ — عمر و عبیرہ\nآمد ۹ بجے شب
  · طعام ۱۰ بجے شب
URL:https://<site>/
STATUS:CONFIRMED
TRANSP:OPAQUE
BEGIN:VALARM
ACTION:DISPLAY
DESCRIPTION:Walima tomorrow — Umar & Abeera
TRIGGER:-P1D
END:VALARM
BEGIN:VALARM
ACTION:DISPLAY
DESCRIPTION:Walima in 1 hour — Tulip Lawn
TRIGGER:-PT1H
END:VALARM
BEGIN:VALARM
ACTION:DISPLAY
DESCRIPTION:Walima is starting now
TRIGGER:PT0S
END:VALARM
END:VEVENT
END:VCALENDAR
```
Rules enforced by the writer and its tests:
- **CRLF** line endings. Lines **folded at ≤ 75 octets** (UTF-8 aware, never splitting a multi-byte character), with continuation lines starting with one space.
- TEXT escaping: `\` → `\\`, `;` → `\;`, `,` → `\,`, newline → `\n`.
- Times in **UTC** (`Z`). No `VTIMEZONE` needed (PKT has no DST), and overseas calendars convert correctly.
- ~~`DTEND > DTSTART` (Safari hygiene, F2).~~ **Update (2026-12-10): no DTEND** (no end time, your decision; RFC 5545 reads it as zero length). Verify on a real iPhone. `DTSTAMP` = generation time.
- **Stable `UID`**. Increase `SEQUENCE` if details change after people have imported the event.
- No `ORGANIZER`/`ATTENDEE`, no `X-WR-CALNAME`, `METHOD:PUBLISH` ([02](02-research-findings.md) D10).
- `SUMMARY` in English (AS8). `DESCRIPTION` bilingual.
- Served as `text/calendar; charset=utf-8` with `Content-Disposition: inline; filename="walima-umar-abeera.ics"` (via `_headers`).

### 10.2 Link builders (`tools/lib/links.mjs`; results baked into hrefs)
- **Google Calendar:** `https://calendar.google.com/calendar/render?action=TEMPLATE&text=…&dates=20270327T160000Z/20270327T190000Z&details=…&location=…&ctz=Asia/Karachi`
- **Outlook.com:** `https://outlook.live.com/calendar/0/action/compose?rru=addevent&subject=…&startdt=2027-03-27T16:00:00Z&enddt=2027-03-27T19:00:00Z&location=…&body=…`
- **Office 365:** same path on `https://outlook.office.com/…`
- All parameters use `encodeURIComponent`. `details`/`body` are plain text with `\n` and include the directions and invitation URLs.

---

## 11. Maps implementation
- **Directions (primary):** `https://www.google.com/maps/dir/?api=1&destination=<lat>%2C<lng>&destination_place_id=<id>&travelmode=driving` (place id optional).
- **Place / QR:** your `googleMapsShareUrl` (shortest, most reliable), otherwise `https://www.google.com/maps/search/?api=1&query=<lat>%2C<lng>&query_place_id=<id>`.
- **Apple Maps:** `https://maps.apple.com/?q=<venue name>&ll=<lat>,<lng>` (labelled pin; the user taps Directions).
- **Optional embed (A21):** `https://www.google.com/maps?q=<lat>,<lng>&z=16&output=embed` injected into an `<iframe loading="lazy" referrerpolicy="no-referrer">` **only after a click**.

---

## 12. QR implementation
- **Generated at sync time** (no QR library on the live site). Dev dependency: `qrcode` (MIT), used for the module matrix only.
- **Contents:**
  - Calendar QR: `https://<site>/?cal` (D3).
  - Map QR: Google Maps share link (D7).
- **Parameters:** byte mode, **ECC level Q** (25% recovery, robust to print scuffs) unless that pushes the version above 5, in which case M. **Quiet zone 4 modules.**
- **SVG output:** one `<path>` built from horizontal runs (`M x y h n v1 h-n z`), `shape-rendering="crispEdges"`, `viewBox` including the quiet zone, ivory background rect, modules `#1F1A12`. Typical size is ~1–2 KB per code.
- **Accessibility:** `role="img"` + `aria-label` ("QR code: add the Walima to your calendar"). The plain URL is shown below in small text.
- **Verification:** decoded by **two** independent decoders (jsQR, ZXing) from screenshots and from rendered print PDFs at 150 dpi and 300 dpi ([08](08-testing-strategy.md) QR-*).

---

## 13. Internationalisation
- `<html lang="ur" dir="rtl">` by default. Switching sets `lang`/`dir` on `<html>`, toggles `[data-lang]` blocks, re-renders dynamic strings (countdown, local time, toasts, sheet), updates `document.title`, and stores `walima.lang`.
- Dynamic string dictionary: `I18N = { ur: {...}, en: {...} }` with `{var}` interpolation (keys listed in [07](07-content-and-copy.md) §5).
- Numbers: `Intl.NumberFormat('ur-PK-u-nu-arabext')` for Urdu, `en-GB` for English. Dates and times for local-time hints use `Intl.DateTimeFormat` with explicit `timeZone`.
- The card stays Urdu. Its toolbar follows `lang`.

---

## 14. Personalisation & sanitisation
```js
function cleanName(raw) {
  if (!raw) return '';
  let s = raw.normalize('NFC')
             .replace(/[\u0000-\u001F\u007F-\u009F‎‏‪-‮⁦-⁩]/g, '') // controls & bidi overrides
             .replace(/\s+/g, ' ').trim();
  return [...s].slice(0, 60).join('');          // code-point safe truncation
}
```
- Bidi override/isolate characters are stripped to prevent text-direction spoofing. ZWNJ/ZWJ (used in Urdu) are kept.
- The name is only ever set via `textContent`. It is wrapped in `<bdi>` so mixed scripts render correctly.
- Name and salutation are passed on to the card link and the RSVP message text, and **excluded** from share URLs, OG tags and the `.ics`.

---

## 15. Time & countdown logic
- `start`, `end` and `meal` come from ISO strings with an explicit `+05:00` offset, so they are absolute instants.
- Event-day boundaries are computed in PKT: `dayStart = Date.parse(start.slice(0,10) + 'T00:00:00+05:00')`.
- State machine: `upcoming` → `tomorrow` → `today` → `live` → `past` ([04](04-site-experience.md) §3.13). The pure function `stateAt(nowMs, cfg)` is unit-tested with fixed instants (Playwright clock).
- Ticks align to the next minute boundary (`setTimeout(60000 - now % 60000)`), plus re-render on `visibilitychange`, `pageshow` (bfcache) and `focus`.

---

## 16. Fonts
- One request: `https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Gulzar&family=Noto+Nastaliq+Urdu:wght@400;600;700&display=swap`
- The intro covers loading time. Before the envelope text renders, `Promise.race([document.fonts.load('400 20px Gulzar'), wait(1200)])` runs.
- Printing (card) awaits `document.fonts.ready` plus `load()` for every family used on the card.
- `font-synthesis: none` and Nastaliq rules from [03](03-design-system.md) §3.3.

---

## 17. Generated image assets (`npm run images`)

| Asset | Size / format | How it is made | Budget |
|---|---|---|---|
| `og-image.jpg` | 1200×630 JPEG (quality ~82) | Playwright renders `tools/templates/og.html` (emerald, pattern, ivory medallion, names, date, venue). `sharp` compresses it | **≤ 250 KB** |
| `card-preview.webp` | 600 px wide WebP | Screenshot of `card.html` artboard | ≤ 80 KB |
| `walima-card-umar-abeera.jpg` | 1654×2339 (A4 @ 200 dpi) JPEG | Screenshot of `card.html` at DPR 2 after fonts load | ≤ 700 KB |
| `apple-touch-icon.png` | 180×180 PNG | Rendered from `favicon.svg` on emerald | ≤ 20 KB |

All of them wait for `document.fonts.ready` before capture. Tests check the dimensions and byte sizes (AS-01…AS-04).

---

## 18. Meta tags (index.html; inside `<!-- sync:meta -->`)
`<title>`, `description`, `og:type=website`, `og:site_name`, `og:title` ("دعوتِ ولیمہ — عمر و عبیرہ | Walima — Umar & Abeera"), `og:description` (date · venue), `og:url` (= `site.url`), `og:image` (absolute), `og:image:width/height/alt/type`, `og:locale=ur_PK`, `og:locale:alternate=en_GB`, `twitter:card=summary_large_image`.
> We **don't** block crawlers in `robots.txt`, because link-preview fetchers must be able to read these tags. Indexing is prevented with `noindex` (meta + `X-Robots-Tag`).

---

## 19. Performance budget & techniques

| Item | Budget |
|---|---|
| `index.html` (HTML+CSS+JS+inline SVG+QR) | ≤ 130 KB raw / ≤ 40 KB gzip |
| `card.html` | ≤ 70 KB raw |
| Fonts (Urdu mode, typical) | ~0.6–1.0 MB (Nastaliq is heavy). Loaded during the intro |
| Images on first view | 0 (card preview lazy-loaded) |
| LCP (4G, mid-range Android) | ≤ 2.0 s (intro envelope is CSS/SVG) |
| CLS | ≤ 0.02 (reserved space for countdown, QR, images) |
| Long tasks during the intro | none > 50 ms (4× CPU throttle) |

Techniques: inline everything critical; no blocking JS (the main script sits at the end of body); `loading="lazy"` + `decoding="async"` + explicit width/height on images; one shared IntersectionObserver; QR codes are inline SVG (no work at runtime); animations restricted to transform/opacity.

---

## 20. Security & privacy
- No third-party scripts, no analytics, no cookies. localStorage keys: `walima.lang`, `walima.opened` (and host-tool data only on `host.html`).
- `noindex` + `X-Robots-Tag`. `Referrer-Policy: strict-origin-when-cross-origin`, so personal `?to=` never leaks to Google and others (only the origin is sent).
- `_headers` adds `X-Content-Type-Options: nosniff`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-Frame-Options: SAMEORIGIN`, and a CSP: `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-src https://www.google.com; base-uri 'none'; form-action 'none'`. CSP needs `unsafe-inline` because scripts are inline by requirement. The real protection is that we never inject HTML from input.
- Phone numbers appear only if you choose to show them (`contact.show`).

---

## 21. Browser support

| Target | Support level |
|---|---|
| iOS/iPadOS Safari 15.4+ | Full (container-query fallback via JS on iOS 15) |
| Chrome Android 100+, Samsung Internet 18+ | Full |
| Desktop Chrome/Edge/Firefox/Safari (last 2 years) | Full |
| In-app browsers (Instagram, Facebook, etc.) | Content fully viewable. Hand-offs are guided ("open in browser") |
| Older browsers | Content readable, intro skipped if WAAPI/`inert` missing, simple overlay instead of `<dialog>` |

---

## 22. Hosting & deployment

> **Update (2026-12-10):** hosting is **Vercel**. `vercel.json` (repository root) publishes `site/` with no build step and carries the headers that `_headers` was planned to hold; the dev server applies the same headers so tests run under the production CSP. See the root `README.md` for the deploy steps.

**Recommendation: Cloudflare Pages (free).** It has HTTPS, `_headers` support and edge locations **inside Pakistan**, so guests get fast loads. Deploy by drag-and-drop of `site/` in the dashboard, or with `npx wrangler pages deploy site`. You will get a short URL like `https://umar-abeera.pages.dev/`, and a custom domain is optional.
Alternatives: Netlify (drag-and-drop "Drop", `_headers`), GitHub Pages (no custom headers; `.ics` MIME should default to `text/calendar`, verified with `curl -I`), Vercel.

`_headers` (Cloudflare Pages / Netlify):
```
/*
  X-Robots-Tag: noindex, nofollow, noarchive
  Referrer-Policy: strict-origin-when-cross-origin
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: camera=(), microphone=(), geolocation=()
/*.ics
  Content-Type: text/calendar; charset=utf-8
  Content-Disposition: inline; filename="walima-umar-abeera.ics"
  Cache-Control: public, max-age=300
/assets/*
  Cache-Control: public, max-age=86400
```

**Release checklist** (detailed in [09](09-work-plan.md) Phase 8): set `site.url`, run sync and images, run the full tests, deploy, verify headers (`curl -I …/walima-umar-abeera.ics`), check the WhatsApp preview (send to yourself) **before** sharing widely, run real-device tests, then print.

---

## 23. Developer tooling (`package.json` scripts)

| Script | Does |
|---|---|
| `npm run serve` | Serve `site/` at `http://localhost:4173` (no-cache, correct MIME) |
| `npm run serve:lan` | Same on `0.0.0.0` and print the LAN URL for testing on your phone over Wi-Fi |
| `npm run sync` / `sync:check` | Apply / verify config → pages, `.ics`, QR, meta |
| `npm run images` | Regenerate OG image, card images, touch icon |
| `npm run shots` | Screenshot matrix → `artifacts/screens/<timestamp>/` |
| `npm run pdf` | Card PDFs (A4/A5/Letter) + PNG renders → `artifacts/pdf/` |
| `npm run lint` | `html-validate` on all pages |
| `npm test` | Full Playwright suite (includes `sync:check`) |
| `npm run test:quick` | Fast `@quick` subset on one mobile project (inner loop) |
| `npm run check` | lint + sync:check + full tests (phase exits / before deploy) |

**Dev dependencies:** `@playwright/test`, `@axe-core/playwright`, `parse5`, `qrcode`, `jsqr`, `pngjs`, `zxing-wasm`, `ical.js`, `html-validate`, `sharp`, `ajv` (schema). **Python (venv):** `pymupdf`. Browsers: Playwright Chromium, WebKit and Firefox, plus the installed Microsoft Edge.

---

## 24. Maintenance: changing details later
1. Edit `event.config.json` (VS Code shows field hints from the schema).
2. Run `npm run sync`. If names, date or venue changed, also run `npm run images`.
3. Run `npm test`, then redeploy the `site/` folder.
4. If guests may already have the event in their calendars, increase `event.sequence` and tell them on WhatsApp (calendar apps don't reliably auto-update imported events).
5. **Without Node:** edit the `data-bind` texts in the HTML and the `.ics` by hand (README explains the rules). The sync check will flag any mismatch next time it runs.

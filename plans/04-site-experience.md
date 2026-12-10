# 04 — Site Experience (pages, journeys, sections, states)

> Part of the project plan. Start at [README.md](README.md).
> Visual tokens and components are defined in [03](03-design-system.md). Technical behaviour is in [05](05-technical-architecture.md).

---

## 1. Site map & URLs

| Page | Purpose | Linked from | Indexed? |
|---|---|---|---|
| `index.html` | The invitation experience (intro → invitation → actions) | Shared link, QR codes | No (`noindex`) |
| `card.html` | The printable invitation card (redesigned template) | "View / print card" button, host tool | No |
| `host.html` | **Host-only** link generator, bulk sending, batch print | Not linked anywhere (you bookmark it) | No |
| `walima-umar-abeera.ics` | Calendar file with three reminders | Calendar buttons, `?cal` route | No |

### URL parameters (all optional; full spec in [05](05-technical-architecture.md) §7)

| Param | Example | Effect |
|---|---|---|
| `to` | `?to=ناصر%20صاحب` | Guest name on the envelope, in the letter greeting, and carried to the card |
| `s` | `&s=mm` | Salutation: `mm` محترم و محترمہ (default) · `m` محترم · `f` محترمہ · `x` none |
| `lang` | `?lang=en` | Start in English (otherwise the saved choice, otherwise Urdu) |
| `cal` | `/?cal` | **Calendar QR route**: skips the intro and immediately starts the add-to-calendar flow |
| `map` | `/?map` | Optional route: skips the intro and opens directions (the printed map QR links to Google Maps directly) |
| `intro` | `?intro=1` / `?intro=0` | Force or skip the intro (testing, replay) |

---

## 2. Key user journeys

**J1. Android guest from WhatsApp (most common)**
1. Taps the link in WhatsApp → Chrome (or Samsung Internet) opens. The emerald intro with an ivory envelope addressed "بخدمت: ناصر صاحب" appears in ≤ 1.5 s on 4G.
2. Taps the seal → the envelope opens (≈ 1.7 s) → the hero shows names, date, venue and countdown.
3. Scrolls → reads the invitation letter → Programme: taps **"کیلنڈر میں شامل کریں"** → the `.ics` downloads → a toast and help say "Open the file and tap Add" → opens it → Google/Samsung Calendar shows "Add events?" → done.
4. On the day: reopens the link → the intro is skipped (repeat visit) → taps **Directions** in the dock → the Google Maps app opens with directions.

**J2. iPhone guest (Safari)**
1–2 as J1. 3. Taps Add to calendar → Safari downloads the file → help text: "Tap ↓ in the address bar, open the file, tap Add to Calendar" → done, with three alerts. 4. Directions → Google Maps app (or "Open in Apple Maps").

**J3. iPhone guest using Chrome on iOS**
Taps Add to calendar → a sheet explains that Chrome on iPhone can't add calendar files and offers **[Copy link to open in Safari]** and **[Use Google Calendar]**.

**J4. Guest scanning the printed card's calendar QR**
Camera → `https://<site>/?cal` → no intro → **iPhone Safari:** the calendar file starts immediately, with the help panel shown. **Android:** the download starts, with a help panel and alternatives. **Desktop browsers (rare via QR):** the options sheet opens.

**J5. Guest scanning the map QR** → Google Maps app opens at the venue (no website involved).

**J6. Overseas relative on a laptop (English)**
Opens the link → toggles **English** → the Programme shows "9:00 PM Pakistan time · 11:00 AM in your time (New York)" → Add to calendar opens the **options popover** (Google · Outlook · Apple/other .ics) → Directions opens Google Maps in a **new tab**.

**J7. Host sending invitations**
Opens `host.html` → bulk-pastes guest names (and optional phone numbers) → for each row taps **WhatsApp** (opens a chat with the prefilled message and personalised link) → ticks "sent". Uses **Print cards** for elderly relatives who get a paper card.

**J8. Elder relative with a printed card**
Reads the card → a grandchild scans the QR codes → both open the right apps.

---

## 3. `index.html` — section-by-section specification

### 3.0 Global chrome
- **Skip link** ("دعوت نامہ پر جائیں" / "Skip to invitation"), visible on focus.
- **Header** (transparent over the hero, absolute positioned): monogram star (decorative) at the start, **language toggle** at the end. Not sticky, to keep the screen calm (the dock covers quick actions).
- **Hidden SVG sprite** holding the ornaments and icons.

### 3.1 Intro: the envelope (R2)

```
┌──────────────────────────────┐  emerald-950 → 800 radial glow
│ [English]                    │  + 6% gold geometric pattern
│                              │
│   بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ     │  Amiri, gold-200
│          دعوتِ ولیمہ            │  Gulzar, gold-100
│                              │
│  ┌────────────────────────┐  │
│  │ ╲                    ╱ │  │  ivory envelope, flap with
│  │   ╲      (۞)       ╱   │  │  gold edge; maroon wax seal
│  │     ╲    seal    ╱     │  │  with gold star + monogram
│  │       ╲────────╱       │  │
│  │      بخدمت               │  │
│  │      ناصر صاحب و اہلِ خانہ │  │  Gulzar, ink-900
│  └────────────────────────┘  │
│                              │
│  دعوت نامہ کھولنے کے لیے      │  Nastaliq 15px, gold-200
│  مہر کو چھوئیں                 │  (+ M1 glow on the seal)
└──────────────────────────────┘
```
- **Behaviour:** a tap on the seal, the envelope or the hint, or Enter/Space, runs sequence M2–M5 ([03](03-design-system.md) §8). A tap during the sequence skips to the end.
- **Personalisation:** with `to` the address shows "بخدمت" + name (Urdu) or "To" + name (English). Without it: "بخدمت: معزز مہمان" / "To our honoured guest". Names over 40 characters scale down; text wraps at most 2 lines.
- **When the intro is skipped:** `?cal`, `?map`, `?intro=0`, repeat visit (localStorage `walima.opened=1`), or JS disabled (the intro is never rendered and content shows directly).
- **Fonts:** the intro shows immediately with fallback fonts for at most 1.2 s while the Urdu fonts load (`document.fonts.load` race). This avoids a jarring font swap in the envelope text.
- **A11y:** the intro is a full-screen `<div role="dialog" aria-modal="true" aria-labelledby="intro-title">` whose main control is a `<button>` "دعوت نامہ کھولیں / Open invitation". The rest of the page is `inert` until it opens.

### 3.2 Hero
```
        ╭──────────── mehrab arch (double gold line) ───────────╮
        │          بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ                 │ Amiri
        │                 ─── ◆ ───                              │ divider (M9)
        │                دعوتِ ولیمہ                               │ Gulzar, gold-text
        │                                                         │
        │            عمر    ❦    عبیرہ                            │ Gulzar names, foil (M7)
        │                                                         │
        │         بروز ہفتہ، ۲۷ مارچ ۲۰۲۷ء                          │ date
        │        ٹیولپ لان، شاہراہِ فیصل، کراچی                      │ venue (ink-500)
        │                                                         │
        │      ┌──────┐ ┌──────┐ ┌──────┐                          │
        │      │ ۱۰۷  │ │  ۰۶  │ │  ۳۲  │                          │ countdown chips
        │      │  دن   │ │ گھنٹے │ │ منٹ  │                          │
        │      └──────┘ └──────┘ └──────┘                          │
        ╰─────────────────────────────────────────────────────────╯
                          ⌄  (subtle scroll cue, static)
```
- `h1` = "دعوتِ ولیمہ — عمر و عبیرہ" (visually the label plus names, built as one heading for screen readers).
- On a 360×740 screen, names, date and venue fit above the fold (G2).
- Desktop: the arch widens (max 720 px), parchment background with the pattern.

### 3.3 Invitation letter (the formal text)
- Ivory panel with a gold double frame and **vine ornaments** in two opposite corners (as on the card).
- Content (Urdu, from the template; English translation in [07](07-content-and-copy.md)):
  1. Verse Ar-Rum 30:21 (Amiri) + translation (small, ink-500) + reference.
  2. Greeting row: "محترم و محترمہ **[name]**" (only if personalised) · "السلام علیکم ورحمۃ اللہ وبرکاتہ".
  3. "اللہ ربّ العزت کے بے پایاں فضل و کرم سے ہمارے لختِ جگر"
  4. **Groom block:** نورِ چشم **عمر عابد** سلمہٗ + parentage lines.
  5. "ہمراہ" divider.
  6. **Bride block:** نورِ چشمی **عبیرہ شہیر** سلمہا + parentage lines.
  7. The formal paragraph ("کا عقدِ مسنون بخیر و خوبی انجام پایا۔ …").
- Parentage lines wrap neatly as pairs on mobile (stacked) and side by side from `sm`.

### 3.4 Programme & actions (R6–R11)
```
MOBILE                                           DESKTOP (≥1024)
┌───────── نظام الاوقات (ان شاء اللہ) ────────┐   ┌──────────────────────────┬──────────────────────┐
│ دعوتِ ولیمہ  (برائے احباب و خواتین)          │   │ Date / timeline / venue  │ ┌─QR─┐   ┌─QR─┐     │
│ 📅  بروز ہفتہ، ۲۷ مارچ ۲۰۲۷ء                  │   │ (as mobile, left column) │ │cal │   │map │     │
│     (۲۹ شوال ۱۴۴۸ھ)   ← optional Hijri        │   │                          │ └────┘   └────┘     │
│ 🕘  آمد ۹ بجے شب ──●── طعام ۱۰ بجے شب          │   │ local-time note          │ [Add to calendar]    │
│ 📍  ٹیولپ لان                                  │   │                          │ [Directions ↗]       │
│     شاہراہِ فیصل، کراچی                         │   └──────────────────────────┴──────────────────────┘
│ ⓘ  براہِ کرم وقت کی پابندی فرمائیں              │
│ [ 📅 کیلنڈر میں شامل کریں        ] (primary)  │
│      یاد دہانیاں: ایک دن، ایک گھنٹہ پہلے اور عین وقت پر │
│      دیگر کیلنڈر آپشنز                (ghost link) │
│ [ 🧭 راستہ معلوم کریں            ] (secondary)│
│      Apple Maps میں کھولیں   (Apple devices only)  │
│ ▸ QR کوڈ دکھائیں   (disclosure → 2 QR tiles)   │
└──────────────────────────────────────────────┘
```
- **Add to calendar** (primary) does the **platform default** ([05](05-technical-architecture.md) §9):
  - iPhone/iPad Safari & macOS Safari: go straight to the `.ics`, then show the iOS help panel.
  - Android: download the `.ics`, then the help toast and panel ("Open the downloaded file → Add").
  - iOS non-Safari / in-app browser: open the sheet in "guidance" mode.
  - Desktop: open the options popover.
- **"Other calendar options"** always opens the sheet (§3.11).
- **Directions**: Google Maps directions link. Same tab on mobile (app hand-off), new tab on desktop.
- **QR tiles:** collapsed on mobile (you can't scan your own screen, but you can show it to someone). Expanded on `md+`. Captions: "کیلنڈر میں شامل کرنے کے لیے اسکین کریں" / "نقشے کے لیے اسکین کریں".
- **Local time note:** shown only when the visitor's time zone ≠ Asia/Karachi: "پاکستانی وقت · آپ کے وقت کے مطابق: صبح ۱۱:۰۰ (نیویارک)".
- **After the event:** calendar actions are hidden and replaced by the thank-you state (§3.13). Directions remains.

### 3.5 Venue map preview (Could, A21)
- A placeholder panel showing a stylised map illustration with a **[Show map]** button. It loads the Google Maps embed only on request (saves data and avoids third-party loading by default).
- Interaction overlay: the map ignores scroll gestures until tapped, so it doesn't trap the page scroll.
- *Decision at Phase 6:* include only if it adds value visually. Otherwise skip.

### 3.6 Invitation card section (R4, A11)
```
┌──────────────────── دعوت نامہ ───────────────────┐
│   ┌──────────┐   دعوت نامہ دیکھیں، پرنٹ کریں   │
│   │  card    │   یا تصویر محفوظ کریں              │
│   │ preview  │   [ 🖨 دعوت نامہ دیکھیں / پرنٹ ]   │ → card.html?to=…&s=…
│   │ (tilted  │   [ ⤓ تصویر محفوظ کریں ]          │ → share sheet with image / download
│   │  2°)     │                                    │
│   └──────────┘                                    │
└───────────────────────────────────────────────────┘
```
- The preview is a pre-rendered image (`assets/card-preview.webp`, lazy-loaded). Tapping it is the same as "View".
- "Save image" uses **Web Share with files** when supported (the share sheet offers *Save Image* and *WhatsApp*). Otherwise it downloads `walima-card-umar-abeera.jpg`.
- The card always reflects the guest's personalisation (name, salutation, language) by passing the parameters through.

### 3.7 Dua
Arabic dua (Amiri, large) + translation, framed between gold hairlines. Centered and calm. No action.

### 3.8 Hosts & contact (A7, A8)
- "چشم براہ و دعا گو" (heading) → "جناب عابد احمد دوائی والے و اہلیہ" · "و جملہ اہلِ خانہ" · "و جملہ اعزاء و اقارب".
- **Contact row:** [WhatsApp] [Call] for the configured contact (name label + LTR phone number). Hidden entirely if no number is configured.
- **RSVP (optional):** [شرکت کی تصدیق کریں / Confirm attendance] opens WhatsApp with a prefilled message including the guest name (if personalised).

### 3.9 Footer
- Emerald-950 band, gold-200 text: "آپ کی تشریف آوری ہمارے لیے باعثِ مسرت و افتخار ہوگی" (Gulzar).
- [Share invitation] (on-dark button). Shares the canonical URL without `to`.
- Small links: "دوبارہ کھولیں / Replay opening" (`?intro=1`) · language toggle (repeat).
- Space reserved for the dock (no overlap).

### 3.10 Sticky action dock (A9)
- Mobile/tablet only. Appears after the hero leaves the viewport and hides while Programme actions or the footer are visible.
- Items: **کیلنڈر** (same smart action as the primary button) · **راستہ** (directions) · **کارڈ** (card page).
- Never covers focused elements: on focus inside the bottom ~80 px, the page scrolls with `scroll-padding-bottom`.

### 3.11 Calendar options sheet & help states
```
┌──────────────────────────────────────┐
│  ───  (grab bar)                     │
│  کیلنڈر میں شامل کریں            ✕   │
│  یاد دہانیاں شامل ہیں: ایک دن پہلے،     │
│  ایک گھنٹہ پہلے اور عین وقت پر          │
│ ┌──────────────────────────────────┐ │
│ │ 📱 فون کا کیلنڈر                   │ │ ← recommended badge on iOS/Android
│ │    Apple · Samsung · Google        │ │   (.ics, keeps reminders)
│ ├──────────────────────────────────┤ │
│ │ G  گوگل کیلنڈر (آن لائن)            │ │   (template link; default reminders)
│ ├──────────────────────────────────┤ │
│ │ O  آؤٹ لک                          │ │   (desktop: Outlook.com / Office 365)
│ └──────────────────────────────────┘ │
│  ⓘ  [contextual help appears here]  │
└──────────────────────────────────────┘
```
- **Ordering by platform:** iOS puts Phone calendar (Apple) first, then Google, then Outlook. Android puts Phone calendar (Google/Samsung) first, then Google online, then Outlook. Desktop puts Google first, then Outlook.com, Office 365, then Apple/other (.ics).
- **Help states** (shown after an option is chosen):
  - `ios-safari`: "اگر Download پوچھا جائے تو دبائیں، پھر ایڈریس بار میں ↓ کے نشان سے فائل کھول کر 'Add to Calendar' دبائیں۔"
  - `android`: "ڈاؤن لوڈ مکمل ہونے پر فائل کھولیں اور 'Add' دبائیں۔ اگر نہ کھلے تو گوگل کیلنڈر والا آپشن استعمال کریں۔"
  - `ios-other-browser`: "آئی فون پر کیلنڈر فائل صرف Safari میں کھلتی ہے۔" [Copy link] [Use Google Calendar]
  - `in-app`: "یہ ایپ کیلنڈر فائل نہیں کھول سکتی۔ صفحہ براؤزر میں کھولیں۔" [Copy link]
  - `google-default-reminders`: small note under Google options: "گوگل لنک میں آپ کی ڈیفالٹ یاد دہانی لاگو ہوگی۔"

### 3.12 In-app browser banner (A15)
If the UA is Instagram/Facebook/TikTok/Snapchat/LinkedIn/X etc., a thin banner at the top reads: "بہترین تجربے کے لیے یہ صفحہ Chrome/Safari میں کھولیں" [Copy link] [✕]. It doesn't block reading.

### 3.13 Countdown & time-based states
| State | Condition (event time PKT) | Hero chip area | Programme actions |
|---|---|---|---|
| `upcoming` | now < start − 24 h | `[D] دن [H] گھنٹے [M] منٹ` | All actions |
| `tomorrow` | start − 24 h ≤ now < local midnight of the event day | "کل ان شاء اللہ" + hours/min | All |
| `today` | event day, before start | "آج ان شاء اللہ — [H] گھنٹے [M] منٹ" | Directions emphasised (primary) |
| `live` | start ≤ now < end | "ولیمہ کی تقریب جاری ہے" | Directions primary, calendar hidden |
| `past` | now ≥ end | "الحمدللہ! آپ کی تشریف آوری اور دعاؤں کا شکریہ" | Calendar hidden. Card and share remain |

Updates on load, then aligned to each minute boundary, and on `visibilitychange` (when the phone is unlocked).

### 3.14 Personalisation rules
- Read `to` (max 60 chars after trimming; control characters removed). Rendered with `textContent` only, never as HTML.
- The salutation `s` maps to fixed strings. Unknown values fall back to the default.
- Personal parameters are **carried** into card links and the RSVP message, and are **never** included in the Share URL, the OG tags or calendar files.

### 3.15 Deep-link routes
- `?cal`: the intro is skipped, the URL is cleaned with `history.replaceState` (so refresh/back doesn't loop), the Programme section is scrolled into view, then the platform default calendar action runs after 400 ms (the visible help panel explains what's happening). If the browser blocks the automatic download, the primary button pulses once (M10 style) with text "Tap to add".
- `?map`: the intro is skipped, then `location.replace(googleDirectionsUrl)` (mobile) or a new-tab button (desktop, since popups need a click).

### 3.16 Printing the main page (fallback)
If someone prints `index.html` directly, a print stylesheet hides the intro, dock, buttons and banners, shows key facts plus both QR codes on one page, and adds a footer line "Printable card: <site>/card.html". The proper card is `card.html`.

---

## 4. `card.html` experience (summary; full spec in [06](06-invitation-card.md))
```
┌─ toolbar (screen only, sticky) ─────────────────────────────────────┐
│ [← دعوت نامہ]  [🖨 پرنٹ / PDF]  [کاغذ: A4 ▾]  [⤓ تصویر]              │
└──────────────────────────────────────────────────────────────────────┘
           ┌──────────────────────── A4-ratio card ───────────────────┐
           │  (exact replica of the printed card, scaled to fit)       │
           └───────────────────────────────────────────────────────────┘
```
- The toolbar's "Back" returns to the invitation (history back if we came from it, otherwise a link to `index.html` with the same params).
- Print waits for fonts, then calls `window.print()`. The paper selector switches the `@page` size.
- Pinch-zoom is allowed (the card is a scaled artboard on phones; the main site is the readable version).

---

## 5. `host.html` experience (A2, A22)
```
┌ Host tools (private) ─────────────────────────────────────────────┐
│ Single invite                                                      │
│  Guest name: [ناصر صاحب و اہلِ خانہ      ]  Salutation: [محترم و محترمہ ▾]│
│  Language:  (•) اردو  ( ) English     Phone (optional): [+92…]     │
│  Link: https://site/?to=…&s=mm                       [Copy]         │
│  Message preview: «السلام علیکم! … دعوتِ ولیمہ … لنک»   [Copy message] │
│  [WhatsApp ↗]  [Preview ↗]  [Print card ↗]                          │
├────────────────────────────────────────────────────────────────────┤
│ Bulk (one per line:  name | phone | salutation | lang)              │
│  [textarea]                                         [Generate]      │
│  ┌──────────────┬──────────┬─────────────────────────────┬──────┐   │
│  │ Name         │ Phone    │ Actions                     │ Sent │   │
│  │ ناصر صاحب     │ +92…     │ [WhatsApp][Copy][Preview]   │ [✓]  │   │
│  └──────────────┴──────────┴─────────────────────────────┴──────┘   │
│  [Print all cards (1 per page)]   [Export list (CSV)]  [Clear]      │
└────────────────────────────────────────────────────────────────────┘
```
- Data stays in **this browser only** (localStorage). Nothing is uploaded. A "Clear all" button is provided.
- WhatsApp buttons use `https://wa.me/<number>?text=…` (direct chat) or `https://wa.me/?text=…` (pick a contact).
- The message templates (Urdu/English) are editable and saved locally.
- "Print all cards" opens `card.html?batch=…` (names passed through `sessionStorage`, not the URL) and renders one personalised card per page.

---

## 6. Behaviour by device (summary)

| Action | iPhone (Safari) | iPhone (other browser / in-app) | Android | Desktop |
|---|---|---|---|---|
| Add to calendar (primary) | `.ics` → Calendar + help | Guidance sheet (Safari / Google link) | `.ics` download → open + help | Options popover |
| Directions | Google Maps (app if installed), same tab | same | Google Maps app, same tab | Google Maps, **new tab** |
| Apple Maps link | Shown | Shown | Hidden | Shown on macOS only |
| QR tiles | Collapsed | Collapsed | Collapsed | **Visible** |
| Share | Native share sheet | Native/copy | Native share sheet | Copy link (+ WhatsApp Web link) |
| WhatsApp / Call | Apps | Apps | Apps | WhatsApp Web; Call hidden on desktop unless `tel:` is supported |
| Card print | Share → Print/Save PDF | same | Chrome print → Save as PDF | Print dialog |

---

## 7. Edge cases & resilience

| Case | Behaviour |
|---|---|
| JavaScript disabled | No intro; full content visible; buttons are plain links (`.ics` link, Google Maps link, `card.html`), since all links are baked in at sync time. QR codes are static inline SVG, so they work too. Only the countdown, language toggle, personalisation and smart routing need JS. |
| Fonts blocked/slow | Fallback stacks (Jameel Noori Nastaleeq is common on Pakistani PCs; Urdu Typesetting ships with Windows; iOS has a system Nastaliq). Layout tolerates both. |
| Offline after load | Everything except maps/calendar hand-offs still works. |
| Very long guest name | Envelope font steps down twice, then wraps (max 2 lines). The card's greeting line wraps gracefully. |
| Name in English on the Urdu page (or vice-versa) | Wrapped in `<bdi>` so the direction is isolated. |
| Malicious `to` (e.g. `<script>`) | Rendered as plain text (tested, PS-03). |
| Event passed | `past` state (§3.13). Calendar hidden. |
| Visitor in another time zone | Local-time note; the `.ics` uses UTC so calendars convert correctly. |
| Missing config field (e.g. no Hijri date, no phone) | The related UI is hidden, never shown blank. |
| Old browser without container queries / `<dialog>` | JS fallbacks: a `--u` unit variable for the card, and a simple overlay instead of `<dialog>`. |
| Landscape phone | Intro envelope scales by height (`min(88vw, 70svh*1.45)`). Content remains a single column. |

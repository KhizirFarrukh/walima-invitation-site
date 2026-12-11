# 01 — Brief & Requirements

> Part of the project plan. Start at [README.md](README.md).
> Status: **Planning complete. Waiting for the go-ahead to start development.**

---

## 1. Project summary

A static, mobile-first website that greets each visitor with a **Walima (Islamic wedding reception) invitation**. It presents everything a guest needs and lets them act on it in one tap:

- **What and whose:** the Walima of **Umar Abid** and **Abeera Shaheer**, hosted by Mr. Abid Ahmed Dawai Walay and family. Names are from the current template; spellings still to be confirmed.
- **When:** date, arrival time and dinner time, with a live countdown.
- **Where:** venue, with one-tap directions that open the phone's maps app, and a QR code.
- **Remember it:** one-tap "Add to calendar" with three reminders (24 hours before, 1 hour before, at start time), plus a QR code.
- **The card:** a redesigned, printable, personalisable version of the family's Urdu invitation card (`Walima Invitation Card.html`), opened from the site.

The site runs as plain HTML files with embedded (`<style>` / `<script>`) CSS and JS. No framework and no build step are needed to *run* it. A few optional developer scripts help keep the details in sync and test everything.

---

## 2. Audience & context

| Who | Context | What they need |
|---|---|---|
| **Guests in Pakistan (majority)** | Receive the link on **WhatsApp** and open it on an **Android phone** (often Samsung). Medium-speed mobile data. Read Urdu comfortably. | Fast load, beautiful first impression, date/time/venue at a glance, directions in Google Maps, add to phone calendar. |
| **Guests with iPhones** | Same, on iOS Safari (or Chrome on iOS). | Apple Calendar add, Google Maps or Apple Maps. |
| **Elders / less tech-savvy relatives** | May get a **printed card**, or have someone help them. Larger text helps. | Clear readable Urdu, simple big buttons, a printed card with QR codes that "just work" when scanned with the phone camera. |
| **Overseas relatives & friends** | Different time zones. Some don't read Urdu fluently. | **English** version, event time shown in their **local time**, calendar entry with the correct absolute time. |
| **Hosts (the family)** | Need to send many invitations and print cards. | Personalised links per guest, WhatsApp-ready message, printable personalised cards, an accurate PDF. |
| **Desktop visitors (minority)** | Opened on a laptop, perhaps forwarded by email. | Map opens in a **new tab**, calendar options for Google/Outlook/Apple, QR codes to scan with their phone. |

**Cultural notes that shape the design**
- Formal, respectful tone. Bismillah first, then the Quranic verse (Ar-Rum 30:21) and the Masnoon dua, all kept **exactly** as provided.
- **No photos of the couple.** This respects modesty norms common in Pakistani families. A calligraphic monogram and ornaments are used instead.
- **No background music and no autoplay audio.** Many families consider music inappropriate at religious events, and autoplay is also bad UX.
- The Walima is hosted by the groom's family. The text says "برائے احباب و خواتین" (for gentlemen and ladies).

---

## 3. Goals & success criteria

| # | Goal | Measurable success criterion |
|---|---|---|
| G1 | A beautiful, memorable first impression | The intro and hero feel premium and calm. Motion budget: intro sequence ≤ 1.8 s, no looping effects except the subtle "tap to open" hint. The user approves the visual direction at the Phase 2 checkpoint. |
| G2 | Key facts instantly clear | On a 360×740 phone, the **names, date and venue** are visible in the first screen after opening, with no scrolling. |
| G3 | One-tap actions that open native apps on mobile | Directions open the Google Maps app (Android/iOS with the app) or Apple Maps (iOS secondary). The calendar flow reaches the phone calendar's confirmation screen in **≤ 3 taps** from the button or QR scan. Verified on real devices (see [08](08-testing-strategy.md) §7). |
| G4 | Calendar reminders as requested | The `.ics` contains three alarms: **−1 day, −1 hour, at start**. Apps that support multiple alarms keep all three. The known exceptions are listed in [02](02-research-findings.md). |
| G5 | QR codes that scan reliably | Both QR codes decode with two independent decoders in automated tests, both on screen and from the printed PDF rendered at 150 dpi. They also scan from paper with a real iPhone and Android phone at about 25 cm. |
| G6 | A printable card that prints right the first time | The card prints to **exactly one page** in Chrome and Edge at A4 (default), A5 and Letter. Gold border and colours print. Fonts are loaded before printing. |
| G7 | Fast on mobile data | HTML+CSS+JS ≤ 130 KB uncompressed (excluding fonts and images); raised to 145 KB, plus ≤ 42 KB gzipped for the whole page, by [plan 14](14-vine-scroll-card-timer.md). Lighthouse mobile Performance ≥ 90 and Accessibility ≥ 95. |
| G8 | Accessible | WCAG 2.2 AA: contrast verified, keyboard operable, reduced motion respected, screen-reader friendly. 0 serious/critical axe violations. |
| G9 | Easy to maintain | Event details live in **one JSON block**. One command syncs them everywhere, and a test fails if anything is out of sync. |

---

## 4. Requirements from the brief (must-haves)

Each requirement has an ID that is used in the traceability matrix (§9) and the test catalog ([08](08-testing-strategy.md)).

| ID | Requirement (from your message) | Acceptance criteria |
|---|---|---|
| **R1** | Static site: HTML with **embedded CSS and JS** | Every page is a self-contained `.html` file with `<style>` and `<script>` inside. No framework and no bundler. Pages work when served by any static host. External resources are limited to Google Fonts, and to Google Maps only if the optional map preview is used. |
| **R2** | When opened, the visitor is **presented with an invitation** | First paint shows an **invitation envelope** intro (personalised with the guest's name if provided). Opening it reveals the invitation. |
| **R3** | Includes the **HTML invitation card** (your template, improved) | `card.html` is the redesigned card: same design language (ivory, gold border, vines, Nastaliq), real event details, QR codes, guest name, refactored code. |
| **R4** | A **button** on the site opens the card, and the card is **printable** | A "View / print card" button on the site opens `card.html`. Its Print button prints exactly 1 page (see G6). |
| **R5** | **Good, modern design** with **tasteful animations only** | Motion follows the inventory in [03](03-design-system.md) §8. Nothing outside it gets animated. `prefers-reduced-motion` is honoured. |
| **R6** | **QR code to the venue location** | Scanning opens the venue in Google Maps (app if installed). Shown on the site (prominent on desktop, behind a "Show QR codes" toggle on mobile) and printed on the card. |
| **R7** | **QR code that adds a calendar reminder** with notifications **at start time, 1 h before, 24 h before** | Scanning opens the site's calendar route (`/?cal`). That route hands the phone a standards-compliant `.ics` with three `VALARM`s and also offers Google Calendar. Shown on the site and printed on the card. |
| **R8** | Calendar works with **Apple, Samsung, Google** (any calendar app on the phone) | Apple Calendar via `.ics` (Safari). Samsung Calendar and Google Calendar (Android) via `.ics` file open/import. Google Calendar via template link as an alternative. Outlook via `.ics` or link. Verified on real devices. |
| **R9** | **Buttons alongside** the QR codes: add to calendar / open map | Each QR tile has a matching button. Mobile shows the buttons first because you cannot scan your own screen. |
| **R10** | **Open the native app** where possible (mostly mobile visitors) | Maps: Google Maps universal/app links (same tab on mobile so the OS hands over to the app). Calendar: `.ics` handed to the phone calendar app. WhatsApp: `wa.me`. Phone: `tel:`. |
| **R11** | On **desktop**, the map opens in a **new tab** | Desktop links use `target="_blank" rel="noopener noreferrer"`. |
| **R12** | Extra beautification and UX ideas at the designer's discretion | See §5 (A1–A22). |
| **R13** | Mobile-first | Designed and tested at 320–430 px widths first. Desktop is an enhancement. |
| **R14** | **Keep testing** while working | Automated tests run after every change (inner loop) and the full suite at each phase end (outer loop), as described in [08](08-testing-strategy.md) §1. |
| **R15** | Plan first in `.md` files. **Develop only after the go-ahead** | This folder. No development has started. |

> **Expectation setting on "auto-add":** no website or QR code can add an event to a phone's calendar *silently*. Every phone OS requires the user to confirm. The best possible flow is **scan, then 1–2 confirmation taps**, and that is what this plan targets. Details in [02](02-research-findings.md).

---

## 5. Added scope: designer's recommendations

Priorities: **Must** = in the first release. **Should** = planned and expected. **Could** = stretch goal if time allows, or on your request.

| ID | Addition | Why it helps | Priority |
|---|---|---|---|
| A1 | **Personalised links** (`?to=Name`): the guest's name appears on the envelope and in "محترم و محترمہ ___" on the card | Feels like a real addressed invitation and avoids hand-writing names. | Must |
| A2 | **Host link generator** (`host.html`, unlisted): type a name and get a link, a WhatsApp message and a printable personalised card; bulk mode | Saves the family hours when sending invites. | Should |
| A3 | **Bilingual: Urdu (default) + English toggle** | Covers overseas relatives and non-Urdu readers. The card itself stays Urdu. | Should |
| A4 | **Countdown** (days / hours / minutes) with day-of, in-progress and after-event states | Builds anticipation, and gives a correct state after the event. | Must |
| A5 | **Local time hint** for visitors outside Pakistan ("9:00 PM PKT = 11:00 AM your time") | Prevents time-zone mistakes for overseas guests. | Should |
| A6 | **Share button** (native share sheet → WhatsApp etc.), sharing the *generic* link, never the personalised one | Easy forwarding without leaking someone's personal link. | Must |
| A7 | **Contact: WhatsApp & Call buttons** (fills the card's "برائے رابطہ") | One-tap contact. | Must (needs number) |
| A8 | **RSVP via WhatsApp** (pre-filled message) | Lets hosts estimate headcount with no backend. | Could (your call) |
| A9 | **Sticky action dock** on mobile (Calendar · Directions · Card) after the hero | The main actions are always one tap away. | Should |
| A10 | **WhatsApp/social link preview** (Open Graph image + title + description) | The link looks elegant when shared in WhatsApp. Very high impact in Pakistan. | Must (needs final URL) |
| A11 | **Downloadable card image** (high-res) + share card image via the native share sheet | Families forward card *images* on WhatsApp. | Should |
| A12 | **Print size options**: A4 (default), A5, Letter | Home printers use A4, print shops use A5, overseas relatives use Letter. | Should |
| A13 | **Hijri date** line (supplied by you, not computed, because local moon sighting can differ) | Culturally appreciated. | Could |
| A14 | **Apple Calendar extras**: structured location (map in event, "time to leave" alerts) | Richer experience on iPhone. | Should |
| A15 | **In-app browser detection** (Instagram/Facebook etc.) with an "Open in Safari/Chrome" hint and "Copy link" | In-app browsers often block calendar files and app hand-offs. | Must |
| A16 | **Deep-link routes** for QR codes (`?cal`), skipping the intro | Scanning the calendar QR goes straight to adding the event. | Must |
| A17 | **Repeat-visit behaviour**: the intro plays once, later visits go straight to content, with a "Replay opening" link | Guests re-open to check the venue on the day. Replaying the envelope every time would annoy them. | Should |
| A18 | **Accessibility & reduced motion** | Inclusive. Required by G8. | Must |
| A19 | **Privacy**: `noindex`, no trackers, safe referrer policy | Family details shouldn't be in search engines, and the personalised name shouldn't leak to third parties. | Must |
| A20 | **Favicon / home-screen icon** (monogram star) | Polished in tabs and on home screens. | Should |
| A21 | **Optional venue map preview** (click-to-load embed) | Visual context without heavy data use. | Could |
| A22 | **Batch print** of personalised cards (one card per page, many names) | Print all guests' cards in one go. | Could |

---

## 6. Out of scope (explicitly not doing, and why)

| Item | Reason |
|---|---|
| Background music / audio | Cultural sensitivity, autoplay is blocked anyway, and it is poor UX. |
| Couple photos / gallery | Modesty norms. None were provided. |
| Server-side RSVP database / guest tracking / analytics | Needs a backend and accounts. Privacy. WhatsApp RSVP covers the need. |
| Silent auto-adding to calendars | Impossible by design on every OS (see note in §4). |
| User accounts, logins, CMS | Not needed for a one-off static invitation. |
| Heavy effects (parallax, particles, confetti storms, looping shimmer) | Conflicts with "not forced or too much animation" (R5). |
| A separate English *printed* card | The family card is Urdu. An English card can be added later on request. |
| Native app / PWA offline mode | Not needed. Adds complexity. |

---

## 7. Constraints

1. **No build step to run.** Pages must work when the `site/` folder is uploaded as-is. Dev scripts are optional helpers.
2. **Embedded CSS/JS** in each HTML file (R1). The QR-code library is vendored *inline* (minified, MIT licence header kept).
3. **No backend.** Everything is static files. Dynamic behaviour is client-side.
4. **Free hosting with HTTPS.** HTTPS is required for the native share sheet and clipboard, and for reliable app hand-offs.
5. **Fonts from Google Fonts.** Urdu Nastaliq fonts are large (hundreds of KB). The intro screen doubles as a loading screen while they arrive.
6. **The final URL must be known before the card is printed**, because the QR codes and link preview depend on it ([10](10-open-questions.md) Q-H1).
7. **No AI attribution** anywhere in code, comments, commits or docs (your global rule).

---

## 8. Assumptions (to confirm; my defaults are used until you say otherwise)

| # | Assumption | Default used in development |
|---|---|---|
| AS1 | Event details in the template (27 Apr 2024, Tulip Lawn) are **placeholders**. | Placeholder **future** date `2027-03-27 (Saturday)`, 9 PM arrival, 10 PM dinner, clearly marked `TODO-CONFIRM`. |
| AS2 | Event end time isn't on the card. | ~~Calendar end = 12:00 AM (midnight)~~ **Update (2026-12-10): no end time** — your decision; the calendar entry has only the start. |
| AS3 | Time zone is Pakistan Standard Time (UTC+05:00, no DST). | `Asia/Karachi`. |
| AS4 | Urdu is the primary language, with English optional. | Urdu default, English toggle. The card stays Urdu only. |
| AS5 | One contact number is shown for WhatsApp/Call. | Placeholder `+92 3XX XXXXXXX`. Contact buttons are hidden until a real number is set. |
| AS6 | The site will be hosted on a free static host with a short URL. | Recommended: Cloudflare Pages ([05](05-technical-architecture.md) §22). |
| AS7 | Guests mostly use Google Maps (including on iPhone). | Google Maps is primary. Apple Maps is offered as a secondary option on Apple devices. |
| AS8 | Calendar event title in English is easier to read in calendar apps (mixed-direction text renders inconsistently there). | Title: "Walima — Umar & Abeera". Description bilingual. |

---

## 9. Traceability matrix

How each requirement is designed, where it will live, and how it is verified.

| Req | Designed in | Implemented in | Verified by (test IDs in [08](08-testing-strategy.md)) |
|---|---|---|---|
| R1 | [05](05-technical-architecture.md) §1–2 | `site/*.html` | ST-01 (html-validate), ST-04 (no external JS/CSS except allow-list) |
| R2 | [04](04-site-experience.md) §3.1 | `index.html` intro | IN-01…IN-08 |
| R3 | [06](06-invitation-card.md) | `card.html` | CD-01…CD-12 |
| R4 | [04](04-site-experience.md) §3.6, [06](06-invitation-card.md) §8–9 | `index.html` card section, `card.html` toolbar | CD-03, PR-01…PR-08 |
| R5 | [03](03-design-system.md) §8 | CSS motion layer, WAAPI intro | IN-04, MO-01…MO-04, visual review |
| R6 | [05](05-technical-architecture.md) §11–12 | Map QR (sync-time SVG), maps module | QR-01…QR-06, MP-01…MP-06 |
| R7 | [05](05-technical-architecture.md) §10, [02](02-research-findings.md) | `walima-umar-abeera.ics`, `?cal` route, calendar module | CA-01…CA-17, QR-02 |
| R8 | [02](02-research-findings.md), [05](05-technical-architecture.md) §9–10 | Calendar routing matrix | CA-*, real-device checklist RD-01…RD-19 |
| R9 | [04](04-site-experience.md) §3.4 | Programme section | QR-01, CA-10, CA-11, MP-01 |
| R10 | [05](05-technical-architecture.md) §9 | Routing per platform | MP-02/03, CA-10…13, RD-* |
| R11 | [05](05-technical-architecture.md) §9 | Maps module | MP-04 |
| R12 | §5 above | various | per feature |
| R13 | [03](03-design-system.md) §4 | CSS | LY-01…LY-07 (320–430 px first) |
| R14 | [08](08-testing-strategy.md) §1 | `tests/`, `tools/` | process |
| R15 | this folder | `plans/` | (done) |

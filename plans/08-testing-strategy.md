# 08 — Testing Strategy ("keep testing alongside")

> Part of the project plan. Start at [README.md](README.md).
> Every requirement in [01](01-brief-and-requirements.md) maps to test IDs below (traceability matrix in 01 §9).

---

## 1. Philosophy & cadence

Tests are written **with** each feature, not after. There are three loops:

| Loop | When | What runs | Time |
|---|---|---|---|
| **Inner loop** | After every meaningful change | `npm run test:quick` (smoke + specs tagged `@quick` on one mobile project), plus fresh screenshots of the changed view, which I open and inspect | ≤ 1 min |
| **Feature loop** | When a feature is complete | That feature's specs on **all** browser/device projects, both languages, reduced motion; visual review at 360 / 390 / 1280 px | 2–5 min |
| **Phase exit** | End of each phase ([09](09-work-plan.md)) | `npm run check` (lint + sync check + full suite) + screenshot matrix + a11y + PDF renders (from Phase 5) + a short report in `plans/progress-log.md` | 5–10 min |
| **Release** | Before deploying | Everything above + Lighthouse + production header checks + **real-device checklist** (§8) on your phones | — |

Principles:
- **Automate what can be automated.** Calendar files, links, routing per device, QR decoding, PDF pages, contrast, overflow and accessibility are all automated.
- **Verify the rest on real phones.** App hand-offs (Calendar, Maps, WhatsApp) can't be fully emulated. They get a precise manual checklist with a decision gate.
- **Look at it.** Automated checks don't catch ugliness. I review screenshots for every feature, in both languages and at phone and desktop sizes.

---

## 2. Tooling

| Tool | Purpose |
|---|---|
| **Playwright** (`@playwright/test`) with **Chromium, WebKit, Firefox** + installed **Microsoft Edge** | E2E tests, device emulation (viewport, touch, UA, locale, time zone, reduced motion, forced colours), screenshots, `page.pdf()`, fake clock, downloads, JS-disabled runs |
| `@axe-core/playwright` | Accessibility rules (WCAG 2.2 A/AA) |
| `jsqr` + `pngjs`, and `zxing-wasm` | **Two independent QR decoders** |
| `ical.js` | Strict iCalendar parsing of the generated `.ics` |
| `html-validate` | HTML validity & a11y-related markup rules |
| `parse5`, `ajv` | Sync tool + config schema validation (unit tested) |
| `sharp` | Image checks (dimensions/bytes) and degradation simulation for QR tests |
| **PyMuPDF** (Python venv) | PDF → PNG rendering, page count/size, **embedded font list** |
| Lighthouse (via `npx`) | Performance / accessibility / best-practice scores |
| `tools/serve.mjs` | Local server with correct MIME types (`text/calendar`), `no-store`, optional LAN mode, and a test endpoint `/__test/reminders.ics?minutes=N` for real-device reminder checks |

Your machine already has Node 24, Python 3.12, Git, Java 21, Edge and Firefox, plus cached Playwright Chromium builds. Phase 0 adds the packages above and the WebKit/Firefox Playwright builds.

**Font determinism:** a test helper caches the Google Fonts CSS and font files once into `tests/.font-cache/` and serves them through `page.route()`. Tests then run offline, fast, and with stable rendering.

---

## 3. Device / browser / state matrix (Playwright projects)

| Project | Engine | Viewport | Emulates | Notes |
|---|---|---|---|---|
| `android-chrome` | Chromium | 412×915, DPR 2.6 | Pixel 7, Android Chrome UA | Main mobile project (`@quick`) |
| `android-small` | Chromium | 360×740, DPR 3 | Samsung UA (Samsung Internet) | Common Pakistani screen size |
| `android-tiny` | Chromium | 320×640, DPR 2 | Low-end Android | Minimum supported width |
| `iphone` | WebKit | 393×852, DPR 3 | iPhone 15, Safari UA | Main iOS project |
| `iphone-se` | WebKit | 375×667, DPR 2 | iPhone SE | Short screen |
| `ipad` | WebKit | 810×1080, DPR 2 | iPadOS desktop-class UA + touch | iPad detection |
| `desktop-chrome` | Chromium | 1280×800 & 1440×900 | Windows Chrome | Main desktop |
| `desktop-edge` | Edge (channel) | 1366×768 | Windows Edge | Print engine parity |
| `desktop-firefox` | Firefox | 1280×800 | Windows Firefox | |
| `desktop-safari` | WebKit | 1280×800 | macOS Safari UA | macOS routing |

Cross-cutting variants: **language** (`ur` default, `en`), **motion** (default, `reduce`), **time zone** (`Asia/Karachi`, `America/New_York`, `Europe/London`), **JS disabled** (a smoke subset), **forced colours** (a11y subset), and **fake clock** for countdown states.

---

## 4. UA fixtures (unit-tested against `detectEnv()`)

| Fixture | Example UA (pattern-relevant parts) | Expected env |
|---|---|---|
| iPhone Safari | `iPhone; CPU iPhone OS 18_5 … Version/18.5 Mobile/15E148 Safari/604.1` | `ios` |
| iPhone Chrome | `… CriOS/138.0 … Mobile/15E148 Safari/604.1` | `ios, iosNonSafari` |
| iPhone Firefox | `… FxiOS/141.0 …` | `ios, iosNonSafari` |
| iPhone Edge | `… EdgiOS/138.0 …` | `ios, iosNonSafari` |
| iPhone Google app | `… GSA/378.0 …` | `ios, iosNonSafari` |
| iPhone Instagram | `… Mobile/15E148 Instagram 390.0 …` | `ios, inApp` |
| iPhone Facebook | `… [FBAN/FBIOS;FBAV/…]` | `ios, inApp` |
| iPadOS Safari | `Macintosh; Intel Mac OS X 10_15_7 … Version/18.5 Safari/605.1.15` + `maxTouchPoints=5` | `ios` |
| Android Chrome | `Linux; Android 10; K … Chrome/138.0.0.0 Mobile Safari/537.36` | `android` |
| Samsung Internet | `Linux; Android 14; SM-S921B … SamsungBrowser/27.0 Chrome/125 …` | `android, samsung` |
| Android WebView | `… Android 14; Pixel 8 Build/…; wv) … Version/4.0 Chrome/138 …` | `android, inApp` |
| Android Instagram | `… Chrome/138 Mobile Safari/537.36 Instagram 390.0 Android (…)` | `android, inApp` |
| Android Facebook | `… [FB_IAB/FB4A;FBAV/…;]` | `android, inApp` |
| Windows Chrome | `Windows NT 10.0; Win64; x64 … Chrome/138.0.0.0 Safari/537.36` | `desktop` |
| Windows Edge | `… Chrome/138.0.0.0 Safari/537.36 Edg/138.0.0.0` | `desktop` |
| Windows Firefox | `Windows NT 10.0; Win64; x64; rv:141.0 … Firefox/141.0` | `desktop` |
| macOS Safari | `Macintosh; Intel Mac OS X 10_15_7 … Version/18.5 Safari/605.1.15` + `maxTouchPoints=0` | `desktop, mac` |

UA version numbers are refreshed at implementation time. Matching relies on tokens, not versions.

---

## 5. Test catalogue

Tags: **[Q]** included in the `@quick` inner-loop run.

### 5.1 Static, sync & config (ST / SY)
| ID | Test | Expected |
|---|---|---|
| ST-01 | `html-validate` on `site/*.html` | 0 errors |
| ST-02 | Internal links and assets referenced by `href`/`src` | All files exist |
| ST-03 | Payload budgets | index ≤ 145 KB raw (130 KB before plan 14) and ≤ 42 KB gzipped, card ≤ 70 KB raw (see [05](05-technical-architecture.md) §19) |
| ST-04 | Network allow-list on load (all pages) | Only `fonts.googleapis.com` / `fonts.gstatic.com` requested externally |
| ST-05 **[Q]** | Console | No errors or warnings on any page/project |
| ST-06 | Privacy meta & files | `noindex` meta on all pages; `robots.txt` doesn't disallow; `_headers` has `.ics` MIME |
| SY-01 **[Q]** | `sync --check` | Clean (no stale regions, `.ics`, data block) |
| SY-02 | Idempotency (temp copy, sync twice) | Byte-identical output |
| SY-03 | Config validation (unit) | Rejects end ≤ start, weekday mismatch, Urdu-digit mismatch, bad phone, non-https URL |
| SY-04 | Bind coverage | Every `data-bind` key exists in config, and every config display string appears in the pages |
| SY-05 | Region surgery (unit) | Only marked ranges change. Comments, scripts and styles are untouched |
| SY-08 | Caching and preview stand-in (unit, plan 16) | Fonts `max-age=31536000, immutable`; assets `max-age=3600, stale-while-revalidate`; pages untouched; the inline stand-in equals what `npm run images` makes |
| SY-07 | English wording (unit, plan 15) | No English "Walima" or "Wale" where a person reads it (addresses, file names and code names excepted); calendar `SEQUENCE` ≥ 1 |

### 5.2 Design & layout (DS / LY)
| ID | Test | Expected |
|---|---|---|
| DS-01 | Contrast from computed styles (key text and controls) | ≥ 4.5:1 (≥ 3:1 large/UI) |
| DS-02 | Token layer identical across index/card/host | Same hash |
| LY-01 **[Q]** | Horizontal overflow at 320/360/375/390/412/430/768/1024/1280/1440 | `scrollWidth ≤ clientWidth` |
| LY-02 **[Q]** | First screen after intro at 360×740 (G2) | Names, date, venue boxes inside the viewport |
| LY-03 | Touch targets (mobile projects) | Every interactive element ≥ 44×44 px |
| LY-04 | Clipped text (Nastaliq ascenders/descenders) | No element with text overflow. Glyph ink boxes inside containers |
| LY-05 | Dock visibility | Hidden at top; shown after hero; hidden over Programme actions and footer |
| LY-06 | Landscape phone 844×390 | Intro fits; content usable |
| LY-07 | Layout stability | CLS ≤ 0.02 including the font swap |

### 5.3 Intro & motion (IN / MO)
| ID | Test | Expected |
|---|---|---|
| IN-01 **[Q]** | First visit | Intro visible, `main` is `inert`, focus on the open button |
| IN-02 **[Q]** | Tap the seal | Intro gone ≤ 2.2 s; `main` interactive; focus on `h1` |
| IN-03 | Keyboard Enter/Space | Opens |
| IN-04 | Reduced motion | Closes ≤ 400 ms; no transform animations ran |
| IN-05 | Tap during the sequence | Jumps to the end ≤ 300 ms |
| IN-06 | Repeat visit / `?intro=1` / replay link | Skipped / forced / replays |
| IN-07 | Envelope personalisation (ur/en, long names, none) | Correct text; ≤ 2 lines; fallback text |
| IN-08 | JS disabled | No intro; all content and links usable |
| MO-01 | Animated properties audit (`document.getAnimations()`) | Only transform / opacity / stroke-dashoffset / background-position (names sheen) |
| MO-02 | Nothing loops after opening | No running infinite animations |
| MO-03 | 4× CPU throttle intro | No long task > 50 ms; done ≤ 2.5 s |
| MO-04 | Reveal-once | Sections reveal once and never re-animate |

### 5.4 Language & personalisation (I18 / PS)
| ID | Test | Expected |
|---|---|---|
| I18-01 **[Q]** | Default and toggle | `ur/rtl` → `en/ltr`; persisted; `?lang=en` wins |
| I18-02 | Language blocks | No other-language block visible in either mode |
| I18-03 | Digits | Urdu digits in Urdu; Latin in English |
| I18-04 | Fonts by language | Computed families: Nastaliq/Gulzar/Amiri (ur), Cormorant (en) |
| I18-05 | Mixed direction | Phone numbers and Latin fragments isolated (`bdi`/`dir=ltr`) |
| I18-06 | Dictionary parity | Same keys in `ur` and `en` |
| PS-01 **[Q]** | `?to=…&s=mm` | Name on envelope, letter, card link; **not** in share URL, OG or `.ics` |
| PS-02 | Salutation values incl. invalid | Mapped / default |
| PS-03 | XSS payloads in `to` | Plain text only; no dialogs; no injected nodes |
| PS-04 | Bidi controls / ZWNJ / >60 chars | Stripped / kept / truncated at a code point |
| PS-05 | Outbound URLs | No `to=` in Google/Apple/Outlook links; referrer meta present |

### 5.5 Countdown & time (CT)
| ID | Clock (PKT) | Expected |
|---|---|---|
| CT-01 **[Q]** | start − 3 days | `upcoming`: days/hours/minutes correct |
| CT-02 | start − 20 h (day before) | `tomorrow` |
| CT-03 | start − 3 h | `today`; Directions emphasised |
| CT-04 | start + 1 h | `live`; calendar actions hidden |
| CT-05 | end + 1 min | `past`; thank-you; calendar hidden |
| CT-06 | Advance 60 s | Minutes update on the minute boundary |
| CT-07 | Time zone New York vs Karachi | Local-time hint shown with correct time / hidden |

### 5.6 Calendar (CA)
| ID | Test | Expected |
|---|---|---|
| CA-01 **[Q]** | Parse `.ics` with ical.js | 1 VEVENT; UID, DTSTAMP, DTSTART, SUMMARY present; *(updated)* no DTEND/DURATION |
| CA-02 | Times | DTSTART = config in UTC; *(updated)* end equals start (no end time) |
| CA-03 **[Q]** | Alarms | Exactly 3 `VALARM`: `-P1D`, `-PT1H`, `PT0S`; `ACTION:DISPLAY` + DESCRIPTION |
| CA-04 | Format | CRLF only; lines ≤ 75 octets; unfolding restores values; no split UTF-8 |
| CA-05 | Escaping (unit, tricky strings) | `, ; \ newline` escaped correctly |
| CA-06 | Semantics | `METHOD:PUBLISH`; no ORGANIZER/ATTENDEE/X-WR-CALNAME |
| CA-07 | Served MIME (dev server; production in Phase 8) | `text/calendar; charset=utf-8` |
| CA-08 | Google Calendar URL | Decoded params match (text, UTC dates, details, location, ctz) |
| CA-09 | Outlook.com / Office 365 URLs | Params match |
| CA-10 | iPhone Safari: primary button | Navigates to `.ics` (same tab); `ios-safari` help shown |
| CA-11 | Android: primary button | Download event with the right filename + content; `android` help shown |
| CA-12 | iPhone Chrome | Guidance sheet (copy link + Google); no `.ics` navigation |
| CA-13 | In-app (Instagram/FB/WebView) | `in-app` guidance |
| CA-14 | Desktop | Popover order Google → Outlook.com → Office 365 → .ics; Esc closes; focus returns |
| CA-15 **[Q]** | `?cal` route (each platform) | Intro skipped; URL cleaned; auto action fires ≤ 1 s; no loop on reload/back |
| CA-16 | Live/past states | Calendar actions hidden |
| CA-17 | Sheet a11y | Focus trap, label, Esc/backdrop/close, Android back closes |

### 5.7 Maps (MP)
| ID | Test | Expected |
|---|---|---|
| MP-01 **[Q]** | Directions href | Exact Google `dir` URL (lat/lng, place id, travelmode) |
| MP-02 | Mobile UAs | No `target` (same tab → app hand-off) |
| MP-03 | Apple Maps link | Visible on iOS/macOS only; href correct |
| MP-04 | Desktop | `target="_blank" rel="noopener noreferrer"` |
| MP-05 | `?map` route | Mobile navigates to Google; desktop shows a button (no popup) |
| MP-06 | Map QR content | Equals share URL (or place URL fallback) |

### 5.8 QR codes (QR)
| ID | Test | Expected |
|---|---|---|
| QR-01 | Presence | Index (desktop visible; mobile after disclosure) and card |
| QR-02 **[Q]** | Decode from screenshots, DPR 1 & 2, **jsQR and ZXing** | Calendar → `{site.url}?cal`; map → share URL |
| QR-03 | Smallest on-screen size (mobile tile) | Decodes |
| QR-04 | Decode from card PDF renders (A4/A5/Letter) at 300 & 150 dpi | Decodes (both decoders) |
| QR-05 | Degraded: blur σ = 1 px + JPEG q60 + 3° rotation | Decodes |
| QR-06 | Geometry | Quiet zone ≥ 4 modules; module colour ink-900; ECC Q (or M if the version would exceed 5) |

### 5.9 Share & contact (SH / CO)
| ID | Test | Expected |
|---|---|---|
| SH-01 | Mobile share (stubbed `navigator.share`) | Called with canonical URL, title, text; the URL is also copied, toast "Link copied" (plan 16) |
| SH-02 | Fallback | Copies URL; toast "Link copied" |
| SH-03 | Card image share | `share({files:[jpg]})` when supported, else download |
| SH-04 | Card Share button on the invitation page (plan 16) | `share({files:[jpg]})` only: one JPEG named `walima-card-huzaifa-anabia.jpg`, > 50 KB, no `url` or `text` |
| SH-05 | Card Share fallbacks (plan 16) | No file sharing → PNG on the clipboard, toast; clipboard refused → download, toast |
| SH-06 | Card buttons layout (plan 16, in CP-01) | PDF · Save · Share on one row inside the screen (mirrored in Urdu), save label on one line, all ≥ 48 px tall |
| CO-01 | WhatsApp | `https://wa.me/<digits>?text=…`; RSVP text has name and date |
| CO-02 | Call | `tel:+92…`; hidden where unsupported (Windows desktop) |
| CO-03 | No contact configured | Section hidden (no blanks) |

### 5.10 Card & print (CD / PR)
| ID | Test | Expected |
|---|---|---|
| CD-01 **[Q]** | Load | No console errors; aspect 210:297 ± 0.5% |
| CD-02 | Bound texts | Match config |
| CD-03 | Index → card → back | Params carried; back returns |
| CD-04 | Greeting personalisation / none | Name / dotted line |
| CD-05 | Long names | No overflow |
| CD-06 | Paper selector | Swaps `@page`; persisted |
| CD-07 | Edit mode | Only with `?edit`; "Save HTML" downloads clean HTML |
| CD-08 | Batch (3 names via sessionStorage) | 3 personalised cards |
| CD-09 | Container-unit fallback (stubbed) | `--u` set in px; visually equivalent |
| CD-10 | Image button | Share/download behaviour |
| CD-11 | Print media emulation | Toolbar hidden |
| CD-12 | Fonts-ready guard | `print()` only after fonts are loaded |
| CD-16 | Even word spacing (plan 15) | On screenshots at 2× density: every gap has 0.18–0.66 em of clear ink; below 0.4 em the columns are apart; the names and programme heading ≤ 0.42 em; the middle 80 % within 0.2 em |
| CD-17 | Bismillah centred (plan 15) | Ink gap to the frame and to the greeting differ by ≤ 0.3u (desktop) / 0.5u (phones) |
| CD-18 | Title on one baseline (plan 15) | «بتقریب ولیمہ مسنونہ» share a baseline (±1 px) |
| CD-19 | Times and colon (plan 15) | «۱۰:۰۰ بجے شب», digits in order, colon ≤ 70 % size and lighter |
| PR-01 **[Q]** | A4 PDF | **1 page**, 595×842 pt |
| PR-02 | A5 PDF | 1 page, 420×595 pt |
| PR-03 | Letter PDF | 1 page, 612×792 pt |
| PR-04 | Embedded fonts (PyMuPDF) | Gulzar, Noto Nastaliq Urdu, Amiri present |
| PR-05 | Gold frame printed | Frame pixels ≈ `#C9A24A` (ΔE < 10) |
| PR-06 | Safe inset | Outer 5 mm band is blank paper |
| PR-07 | Batch PDF | N pages |
| PR-08 | Visual review | PDF renders inspected at each phase |

### 5.11 Host tool (HO)
| ID | Test | Expected |
|---|---|---|
| HO-01 | Single link round-trip | Opening the link shows the name |
| HO-02 | WhatsApp links (with/without number) + template interpolation | Correct |
| HO-03 | Bulk parsing | Valid lines → rows; malformed lines flagged |
| HO-04 | Sent state | Persists in localStorage; "Clear all" works |
| HO-05 | CSV export | UTF-8 **with BOM** (so Excel shows Urdu), correct columns |
| HO-06 | Batch print hand-off | `card.html?batch=1` shows N cards |
| HO-07 | Privacy | `noindex`; not linked from index/card |

### 5.12 Accessibility, performance, assets (A11Y / PF / AS)
| ID | Test | Expected |
|---|---|---|
| A11Y-01 **[Q]** | axe on index (intro + opened), card, host; both languages | 0 serious/critical |
| A11Y-02 | Keyboard walk + focus visibility screenshots | Logical order; visible focus everywhere |
| A11Y-03 | ARIA snapshot (landmarks/headings) | Matches the approved structure |
| A11Y-04 | Forced colours | Content and focus visible |
| A11Y-05 | Screen-reader spot check (NVDA + Edge, by me; VoiceOver optional, by you) | Sensible reading order and labels |
| PF-01 | Lighthouse mobile | Perf ≥ 90, A11y ≥ 95, Best Practices ≥ 95 |
| PF-02 | LCP (slow 4G sim) | ≤ 2.0 s |
| HR-01 | Hero clearance (plan 17) | Painted ink ≥ 10 px from the inner arch line, both languages, with and without a long guest name |
| HR-02 | Hero with fonts blocked (plan 17, Chromium) | Same clearance with the fallback fonts; names still one line each |
| HR-03 | Hero layout (plan 17) | Each name on one line; buttons one column of equal width; venue name and address one line each |
| HR-04 | Language round trip (plan 17) | Switching language and back gives the fresh-load layout within 1 px, arch included |
| HR-05 | Focus after the envelope (plan 17) | The names have focus with no outline; Tab reaches a control with a visible ring |
| HR-06 | Arch proportions (plan 17) | The point is 176/300 (inner 180/300) of the width tall whatever the content height; the sides reach the bottom |
| PF-03 | Card preview never blank (plan 16) | Not lazy; requested with the page; a `data:` stand-in (< 1.5 KB) fills the frame until the picture loads |
| LG-01…10 | English default, language switch, cookies, no flash, speed, reveal, a11y, fonts warm-up, card untouched | See [11](11-language-and-theme.md) §7 |
| TH-01…06 | Dark mode: default from the system, toggle + cookie, contrast, print, QR, theme colour | See [11](11-language-and-theme.md) §7 |
| AS-01 | `og-image.jpg` | 1200×630, ≤ 250 KB |
| AS-02 | `card-preview.webp` | 600 w, ≤ 80 KB |
| AS-03 | Card image | 1654×2339, ≤ 700 KB |
| AS-04 | Touch icon | 180×180 PNG |
| AS-05 | OG tags | Absolute URLs from `site.url`; image reachable |

---

## 6. Visual review process
1. `npm run shots` captures every page × project × language × key state (intro, opened, sheet open, QR expanded, each countdown state, card, host) into `artifacts/screens/<timestamp>/`.
2. **Motion frames:** the intro is captured at 0 / 300 / 600 / 900 / 1200 / 1500 ms (WAAPI paused with `currentTime` set) to review each step.
3. I review the images (spacing, alignment, typography, clipping, colour, RTL/LTR mirroring) and log findings in `plans/progress-log.md`.
4. From Phase 5, **screenshot baselines** (`toHaveScreenshot`, small tolerance) protect approved views (the card artboard, hero, programme) against regressions.

---

## 7. Real-device checklist (you run it; I prepare everything)

**Setup options:** (a) **LAN testing** before deployment: `npm run serve:lan` prints a URL like `http://192.168.1.20:4173` for your phone on the same Wi-Fi. Share/clipboard need HTTPS, so they are limited here. (b) The **deployed HTTPS site** (Phase 8), which tests the full experience.

**Reminder-firing test:** open `http://<LAN>/__test/reminders.ics?minutes=62` on the phone. It creates a test event 62 minutes ahead. You should get an alert **≈ 2 min** later (−1 h alarm) and another at the start. Delete the test event afterwards. iOS's editor shows at most two alerts ("Alert", "Second Alert"), so this test confirms whether all imported alarms actually fire.

| ID | Device / app | Steps | Expected |
|---|---|---|---|
| RD-01 | iPhone · Safari (from WhatsApp) | Open link → intro → open → read | Smooth, readable, correct |
| RD-02 | iPhone · Safari | Add to calendar | Event added; alerts present (note how many the UI shows). *(Updated 2026-12-10)* the event has no end time: note how the iPhone shows it (start only / zero length) and that all three alerts survive |
| RD-03 | iPhone · Safari | Reminder-firing test | Alerts fire as scheduled |
| RD-04 | iPhone · Chrome | Add to calendar | Guidance shown; Google option works |
| RD-05 | iPhone | Directions / Apple Maps link | Google Maps app (or web) / Apple Maps |
| RD-06 | Samsung · Samsung Internet | Add to calendar → open file | Which app opens? Reminders kept? |
| RD-07 | Samsung · Chrome | Same as RD-06 | Same |
| RD-08 | Pixel / other Android · Chrome | Add to calendar → open file | Google Calendar "Add events?" → reminders? |
| RD-09 | Android | Reminder-firing test | Which alarms fire? |
| RD-10 | Android | Directions | Google Maps app opens with directions |
| RD-11 | iPhone Camera, Google Lens/Pixel, Samsung camera | Scan both QR codes **from screen** | Calendar route / Google Maps |
| RD-12 | Same 3 phones | Scan both QR codes **from the printed A4 and A5 card** at ~25 cm | Both work first time |
| RD-13 | WhatsApp | Send the link to yourself | Preview image, title, description show |
| RD-14 | WhatsApp | Tap the link | Opens; flows work |
| RD-15 | Instagram/Facebook (optional) | Open the link there | Banner shows; "Copy link" works |
| RD-16 | Android + iPhone | Share button | Share sheet → WhatsApp works |
| RD-17 | Android + iPhone | WhatsApp/Call/RSVP buttons | Right apps, prefilled text |
| RD-18 | Desktop Chrome/Edge | Print card on paper (square 8 × 8 in, or A4 with trim marks) | Colours, border, fonts correct; 1 page; corner QR scans to the venue on Google Maps |
| RD-19 | iPhone | Card → Print → Save PDF | Looks right |

**Results template** (filled in `plans/progress-log.md`):
| Device & OS | Browser/app | Test ID | Result ✅/⚠/❌ | Notes / screenshot |
|---|---|---|---|---|

**Decision gate (from [02](02-research-findings.md) D12):** for any ❌ on a primary path (RD-02, 06, 07, 08, 11, 12), we change that platform's behaviour. For example: lead with the Google Calendar link on that platform, adjust the help text, or print a VEVENT QR as a secondary code. Then we retest.

---

## 8. Physical print & QR procedure
1. Print `card.html` at **A4** (and A5 if used) on the printer you'll actually use, with default settings.
2. Check: one page, gold border fully visible (not clipped), colours, fonts, QR sharpness.
3. Scan both QR codes with three phones (RD-12) at ~25 cm and ~40 cm, in normal indoor light.
4. If a scan fails: increase the QR size by 10% and/or switch ECC Q→M (fewer modules, bigger squares), then reprint.

---

## 9. Defects, regressions & logging
- Each failing test or review finding goes into `plans/progress-log.md` as a short entry (ID, what, where, fix, verified-by).
- Every fixed bug gets a regression test where automatable.
- Flaky tests are fixed, not retried into passing. Font caching and the fake clock remove the usual sources of flakiness.

---

## 10. Definition of Done

**Per feature**
- [ ] Implemented per spec ([03](03-design-system.md)–[06](06-invitation-card.md))
- [ ] Tests added and passing on all projects; both languages; reduced motion
- [ ] Screenshots reviewed at 360 / 390 / 1280 (ur + en)
- [ ] No console errors; axe clean
- [ ] Config/README updated if user-facing

**Release**
- [ ] `npm run check` green; Lighthouse thresholds met
- [ ] Content signed off by the family ([07](07-content-and-copy.md) §10)
- [ ] `site.url` final; OG preview verified in WhatsApp
- [ ] Production headers verified (`.ics` MIME)
- [ ] Real-device checklist done, with no ❌ on primary paths (or a documented decision)
- [ ] Physical print + QR scan test passed

---

## 11. Artifacts layout (git-ignored except the log)
```
artifacts/
  screens/<timestamp>/<page>__<project>__<lang>__<state>.png
  motion/<timestamp>/intro-<ms>.png
  pdf/<timestamp>/card-a4.pdf · card-a4@150.png · card-a4@300.png · …
  lighthouse/<timestamp>/report.html
playwright-report/        (HTML report)
test-results/             (traces/videos on failure)
plans/progress-log.md     (tracked: phase reports, findings, real-device results)
```

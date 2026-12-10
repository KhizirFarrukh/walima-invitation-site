# 02 — Research Findings (calendar, QR, maps, link previews)

> Part of the project plan. Start at [README.md](README.md).
> Researched on **2026-12-10**. Phone platforms change often, so every finding marked **⚠ verify** is re-checked on real devices in Phase 8 ([08](08-testing-strategy.md) §7).

The hardest requirement is **R7/R8**: a QR code and button that add the event, with **three reminders**, to *whatever* calendar app a guest has. This document records what the platforms actually do today, and the decisions that follow.

---

## 1. Findings

### F1 — Google Calendar for Android now imports `.ics` files ✅
- Since Google Calendar for Android **v2025.41 (≈ 21 Oct 2025)**, opening an iCalendar file (e.g. from a file manager or download) shows an **"Add events?"** dialog and imports the events. The app strings found include "All events added to your calendar." and "Can't add events. File format isn't supported." [jetstream.blog]
- Practical guides confirm that you can open the `.ics` from storage or an attachment and choose **"Open with Google Calendar"**. If another app is the default handler, it may open there instead. [lifestack.ai / tactiq.io]
- **Unknown:** whether the import keeps our `VALARM` reminders or applies the user's default notifications. Older reports say Google Calendar ignores `VALARM` on import. [Stack Overflow #35863320 mirror] **⚠ verify**

### F2 — iPhone/iPad: Safari hands `.ics` to Apple Calendar, other browsers often can't ✅/⚠
- Current guides (2026) say tapping an `.ics` link in **Safari triggers a download**. You then tap the downloads arrow, tap the file, and **Calendar takes over** with an "Add to Calendar" preview. If the server sends `application/octet-stream` instead of `text/calendar`, Safari refuses to hand off to Calendar. [addcal.co]
- **Non-Safari iOS browsers** (Firefox, Orion, likely Chrome/Edge on iOS) frequently can't pass `.ics` to Calendar. The workaround is to open the link in Safari. [orionfeedback.org, Apple Community, Mozilla support]
- There are scattered **iOS 18** reports of an event preview with no add option, mostly from non-Safari contexts. [Apple Community thread 255910569]
- File hygiene matters: make sure **DTEND ≠ DTSTART** *(Update 2026-12-10: the event now has no end time, so there is no DTEND at all; RFC 5545 reads that as zero length. Check on a real iPhone.)*, and serve a **direct `.ics` URL with `text/calendar`**. [Adalo forum]
- **Unknown:** whether iOS keeps *all three* `VALARM`s on import. Apple Calendar supports multiple alerts per event, so this is expected to work. **⚠ verify**

### F3 — iPhone Camera understands "event" QR codes (VEVENT) natively ✅
- Apple: iOS (since iOS 11) recognises QR codes encoded in iCalendar event format. Tapping the notification **adds the event to your calendar**. [Apple Developer video "fall2017/206", Deloitte help]
- **Unknown:** whether embedded alarms are honoured, and probably not. A VEVENT QR also gets denser (harder to scan) once alarms are included. **⚠ verify** (only used as a fallback, see D3)

### F4 — Android camera/Lens handling of VEVENT QR codes: undocumented ⚠
- Pixel/Google Lens can add events *from flyers* to the calendar [Pixel Camera help]. Samsung uses its own scanner, which must be enabled in camera settings [Tom's Guide]. No reliable documentation was found for **VEVENT** payload handling, and Android's calendar-insert intents carry **no reminders** anyway. [Android Calendar Provider docs]

### F5 — Chrome `intent://` links can't open the calendar "new event" screen ❌
- Chrome only launches activities that declare the **`BROWSABLE`** category. Calendar insert activities generally don't, so `intent://…action.INSERT…` fails and falls back to the fallback URL at best. [Chrome "Android Intents with Chrome"]
- **Rejected approach.**

### F6 — Google Calendar "template" links: work, but no custom reminders ⚠
- `calendar.google.com/calendar/render?action=TEMPLATE&…` pre-fills an event, but there are **no URL parameters for reminders**. The user's default notifications apply. [IDF add-event-to-calendar-docs]
- On mobile, behaviour has historically varied between opening the app and opening mobile web. Google's mobile *web* calendar doesn't send notifications itself, but the event syncs to the user's account, so the installed app notifies with its defaults. [Google Calendar Help 65923, Stack Overflow] **⚠ verify**

### F7 — Samsung Calendar: imports `.ics` ✅, reminders ⚠
- Samsung Calendar supports importing `.ics` files ("Import from file", or opening the file). One older community thread says otherwise. Samsung's own docs say ICS carries reminder settings when *sharing*. [Samsung Community ×2, techbone]
- **Unknown:** whether all three alarms survive import. **⚠ verify**

### F8 — Outlook: include VALARMs or there is *no* reminder ✅
- Outlook does **not** apply its default reminder to `.ics` events without `VALARM`. It sets "None". [Microsoft Q&A 5530858] We include alarms, so this is fine.
- Known limitation: Outlook keeps **one reminder per event**, so expect only one of our three. **⚠ verify**

### F9 — Map links open the native apps ✅
- **Google Maps URLs** (`https://www.google.com/maps/search/?api=1…`, `/dir/?api=1…`) open the **Google Maps app** on Android and iOS when it is installed, and the browser otherwise. Short share links (`maps.app.goo.gl/…`) behave the same.
- **Apple Maps links** (`https://maps.apple.com/?q=…&ll=…`, `?daddr=…`) open **Apple Maps** on iPhone, iPad and Mac.
- Universal/app links trigger on a **user tap in the same tab** most reliably. Desktop opens a new tab (R11).

### F10 — WhatsApp link previews have strict image rules ✅
- Official: `og:image` must be an **absolute URL**, **< 600 KB**, **≥ 300 px wide**, aspect ratio **≤ 4:1**. [Meta WhatsApp docs]
- In practice, images **over ~300 KB often don't show**. Use **1200×630 JPEG/PNG**. **SVG is not supported**. Previews are **cached**, so get it right before the first share. [Wix, RankMath, Flarum, dev.to]

---

## 2. Decisions that follow from the research

| # | Decision | Rationale |
|---|---|---|
| **D1** | The **`.ics` file is the primary calendar mechanism** on every platform | It is the only standard that carries **our three reminders** (F1, F2, F7, F8), and it now works with **Apple, Samsung *and* Google** calendars on phones (F1). |
| **D2** | Serve **one static `.ics` file** with `Content-Type: text/calendar; charset=utf-8`, UTC times, ~~DTEND ≠ DTSTART~~ no DTEND (no end time, 2026-12-10), CRLF line endings | Required for Safari's hand-off (F2). UTC avoids time-zone components (Pakistan has no DST). |
| **D3** | The **calendar QR encodes a short URL** to the site's calendar route (`https://<site>/?cal`), **not** raw VEVENT text | The route can (a) serve the `.ics` *with reminders*, (b) adapt per device (Safari vs Chrome-on-iOS vs Android vs desktop), (c) show next-step instructions and alternatives, and (d) be **improved after cards are printed** without reprinting. VEVENT-in-QR (F3) is kept as a **fallback option**, used only if device tests show the route is unreliable. |
| **D4** | **Google Calendar template link** is offered as an **alternative**, not the primary path | No reminder support (F6). Useful for desktop users and anyone whose `.ics` import fails. |
| **D5** | **Detect iOS non-Safari browsers and in-app browsers** and guide the user: "Open in Safari/Chrome", plus "Copy link" and the Google Calendar alternative | These contexts can't hand `.ics` to the calendar (F2, A15). |
| **D6** | No `intent://` calendar tricks | Blocked by Chrome's BROWSABLE rule (F5). |
| **D7** | **Map QR encodes the Google Maps link directly** (preferably your short `maps.app.goo.gl` share link) | It opens the app on both platforms (F9), works even if our site is down, and a short URL gives a less dense QR. |
| **D8** | **Directions button**: Google Maps on all platforms (same tab on mobile, new tab on desktop). **"Open in Apple Maps"** is a secondary link shown on Apple devices only | Google Maps is dominant in Pakistan (AS7). Apple Maps is guaranteed to be installed on iPhones. |
| **D9** | Include **Apple structured location** (`X-APPLE-STRUCTURED-LOCATION`) in the `.ics` | Apple Calendar shows a map and can give "time to leave" alerts. Other apps ignore it harmlessly. |
| **D10** | No `X-WR-CALNAME`, no `ORGANIZER`, use `METHOD:PUBLISH` | Avoids some clients creating a separate calendar or treating it as a meeting request that needs an RSVP. |
| **D11** | **OG image** 1200×630 JPEG, **≤ 250 KB**, absolute HTTPS URL, finalised before the first WhatsApp share | F10. |
| **D12** | Every **⚠ verify** item is in the real-device checklist, with a **decision gate**: if the `?cal` route under-performs on a platform, switch that platform's behaviour (e.g. lead with the Google link, or print a VEVENT QR) | Evidence over assumptions. |

---

## 3. Expected support matrix (to be confirmed on devices)

Legend: ✅ expected to work · ⚠ to verify · ❌ not possible

| Path | Event added | Reminders −1 d / −1 h / at start | Taps after the button or scan |
|---|---|---|---|
| iPhone · Safari · `.ics` → Apple Calendar | ✅ | ✅ (⚠ all three) | 2–3 (download → open → Add) |
| iPhone · Chrome/Edge/Firefox iOS · `.ics` | ⚠ often fails | — | We show "Open in Safari" + Google link |
| iPhone · Google Calendar link | ✅ | ❌ (account defaults) | 1–2 |
| Android · Chrome · `.ics` → Google Calendar (v2025.41+) | ✅ | ⚠ (may use defaults) | 2 (open download → Add) |
| Android · Chrome/Samsung Internet · `.ics` → Samsung Calendar | ✅ | ⚠ | 2 |
| Android · Google Calendar link | ✅ | ❌ (defaults) | 1–2 |
| Desktop · Outlook (`.ics` or web link) | ✅ | ⚠ one reminder only | 1–2 |
| Desktop · Apple Calendar (`.ics`) | ✅ | ✅ | 1–2 |
| Desktop · Google Calendar link | ✅ | ❌ (defaults) | 1 |
| Instagram/Facebook in-app browser | ❌ usually | — | We show "Open in browser" |

**What we will tell guests, briefly:** "Reminders: 1 day before, 1 hour before and at the start time (included in the phone-calendar option)."

---

## 4. Device verification list (feeds Phase 8)

1. iPhone Safari: does the `?cal` route lead to the Calendar "Add" sheet, and are **all three** alerts present after adding?
2. iPhone Chrome: is the "Open in Safari" guidance shown? Does the Google Calendar alternative work?
3. Samsung (Samsung Internet *and* Chrome): does the `.ics` open in Samsung Calendar or Google Calendar? Which reminders survive?
4. Pixel/other Android (Chrome): does Google Calendar show the "Add events?" dialog? Which reminders survive?
5. Do Google Maps links open the app on Android and on iPhone (with/without the app installed)? Do Apple Maps links open Apple Maps?
6. Do both QR codes scan from **paper** with the iPhone Camera, Google Lens / Pixel Camera, and the Samsung Camera scanner?
7. WhatsApp: does the link preview show image/title/description? Do links open in an in-app browser or the default browser, and do the flows work there?
8. *(Only if 1–4 disappoint)* A/B test a **VEVENT QR** for the affected platform.

---

## 5. Sources

- Google Calendar for Android adds iCalendar (.ics) import: https://jetstream.blog/en/android-google-calendar-icalendar-import/
- Importing ICS into Google Calendar (guides): https://lifestack.ai/blog/import-ics-into-google-calendar · https://tactiq.io/learn/import-ics-files-to-google-calendar
- VALARMs not recognised by Google Calendar (Stack Overflow mirror): https://kaweah.freedombox.rocks/kiwix/stackoverflow.com_en_all_2023-11/questions/35863320/valarms-from-icalendars-ics-not-being-recognized-by-google-calendar
- How to add an ICS file to iPhone Apple Calendar (2026): https://addcal.co/blog/how-to-add-an-ics-file-to-iphone-apple-calendar
- iOS .ics import issues (Apple Community): https://discussions.apple.com/thread/255910569 · https://discussions-jp-prz.apple.com/thread/256099371
- Non-Safari iOS browsers and .ics: https://orionfeedback.org/d/13213-downloaded-ics-files-wont-open-in-calendar-on-ios-broke-again
- .ics hygiene (DTEND ≠ DTSTART, direct text/calendar URL): https://forum.adalo.com/t/adding-an-event-to-calendar/59849
- Apple: QR codes with calendar events in Camera (iOS 11+): https://developer.apple.com/videos/play/fall2017/206/ · https://qr.deloitte.com/help/en/article/iphones-reads-qr-code-with-camera
- Pixel Camera / Google Lens: https://support.google.com/pixelcamera/answer/16561572?hl=en
- Samsung QR scanning: https://tomsguide.com/how-to/how-to-scan-a-qr-code-on-android
- Android Calendar Provider (ACTION_INSERT): https://developer.android.com/identity/providers/calendar-provider
- Android Intents with Chrome (BROWSABLE requirement): https://developer.chrome.com/docs/android/intents
- Google Calendar template link parameters: https://github.com/InteractionDesignFoundation/add-event-to-calendar-docs/blob/master/services/google.md
- Google Calendar in a mobile browser (no notifications): https://support.google.com/calendar/answer/65923
- Samsung Calendar ICS import (community): https://eu.community.samsung.com/t5/mobile-apps-services/how-to-import-ics-calendar-to-samsung-calendar/td-p/8569257
- Outlook and .ics without VALARM: https://learn.microsoft.com/en-us/answers/questions/5530858/why-does-outlook-not-apply-my-default-15-minute-re
- RFC 9074 (VALARM extensions): https://www.rfc-editor.org/rfc/rfc9074.html · RFC 5545 (iCalendar): https://www.rfc-editor.org/rfc/rfc5545
- WhatsApp link previews (official): https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/
- OG image size in practice: https://support.wix.com/en/article/wix-editor-recommended-ogimage-size · https://dev.to/ctrlzed/link-preview-not-showing-fix-it-on-whatsapp-x-linkedin-1l25

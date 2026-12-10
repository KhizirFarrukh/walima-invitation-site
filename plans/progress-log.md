# Progress log

## 2026-12-10 — Development (phases 0–7)

### Content (from the finalized draft)
- Text OCR'd from `Scanned-Invitation.pdf` (cleanest scan), cross-checked with the WhatsApp photo. **Confirmed by you:** اجتماع, فیروز, انابیہ, عزیزی are read correctly; the English spellings are correct.
- The real details replace the plan's placeholders (Umar & Abeera, March dates): **Huzaifa Farrukh & Anabia Salman, Sunday 17 January 2027, gathering 10:00 PM, dinner 10:30 PM, Grand Palace, Shahrah-e-Faisal, Karachi**. All of it lives in `event.config.json`.
- Venue link: `https://maps.app.goo.gl/no3qevQeuReFauoh6` (resolves to the Grand Palace place; its pin 24.8621536, 67.0676295 is used for directions, Apple Maps and the calendar location).

### What was built
| Area | Result |
|---|---|
| Invitation page (`site/index.html`) | Envelope intro (wax seal, flap, letter), hero with arch and gold Amiri names, full letter, programme, countdown with upcoming / tomorrow / today / live / past states, local-time hint abroad, calendar sheet with platform routing, maps buttons, QR tiles (collapsed on phones), card promo, share, dock on phones, Urdu/English. |
| Card (`site/card.html`) | **Square** card in the reference's style (stacked calligraphic title, gold names, kashida ہمراہ, sanah year, ruled times, ‖ rules, two-column hosts). Prints 8 × 8 in, or on A4/Letter with trim marks; personalised and batch modes; edit mode. |
| Root template card | `Walima Invitation Card.html` keeps your template's look, reworked into a wide square: couple side by side, hosts ‖ programme, corner QR. Prints on one 8 × 8 in page. |
| Host tool (`site/host.html`) | Single and bulk invites, salutation detection, WhatsApp links (Pakistani numbers converted), editable templates, sent ticks, CSV export (BOM, formula-safe), print all cards, placeholder-URL warning. |
| Tooling | `sync` (config → pages, `.ics`, QR), `images`, `pdf`, `shots`, dev server with production headers. |
| Hosting | `vercel.json` (publishes `site/`, no build; headers incl. CSP, `noindex`, `text/calendar`), `robots.txt`, `.vercelignore`. |
| Repository | git initialised; private scans, photo and the design-reference card are ignored; `.ics` kept byte for byte (CRLF). |

### Changes from the plan (and why)
| Plan | Now | Why |
|---|---|---|
| A4 card artboard (doc 06) | **Square 1:1** card | You asked for the design reference's aspect ratio. A4/Letter remain as print options with trim marks. |
| Calendar + map QR codes on the card | **One small corner QR** (map by default; `card.qr` = `site` or `calendar` possible) | You want the card's text to be the focus and the QR a quiet extra. |
| QR at ECC Q/M, any version | **Smallest version (≤ 3), strongest ECC at that version** | Your request: simple codes scan best in print. The 41-character Maps link → version 3, level M. |
| End time 00:00 (AS2, Q-F3) | **No end time** | Your decision. The `.ics` has no DTEND (RFC 5545: zero length); Google/Outlook links use start = end. The "happening now" note uses an internal 4-hour window that is never shown. |
| Cloudflare Pages + `_headers` (doc 05 §22) | **Vercel** + `vercel.json` | Your choice of host. |
| Names in Nastaliq | Names in **Amiri bold, gold** on the card and hero | Matches the reference's gold calligraphic names; Nastaliq stays for the body. |
| Batch print via `sessionStorage` | via `localStorage` | Chrome does not copy session storage into windows opened with `noopener`. |

### Test results (Chromium)
- Unit: **21 / 21** pass (config, sync, `.ics` parsing/folding/alarms, QR decode and versions, link builders).
- Browser (Playwright, android-chrome, android-small, android-tiny, desktop-chrome, under the production CSP): **144 passed**, 15 skipped by design (platform-specific). Includes card fit (no overflow/overlap) at 320–1280 px, print page counts (square, A4, Letter, batch, root card), host tool workflows, axe accessibility.
- HTML validation: all three pages valid.
- WebKit (iPhone/Safari) and Firefox projects: pending the browser download.

### Bugs found and fixed along the way
- Hero arch frame stopped short on phones (dash length measured in the wrong units).
- Guest name hidden under the wax seal on the envelope.
- "عزیزی انابیہ" rendered as one joined word where the honorific and name shared a font.
- A4/Letter printing produced a blank second page.
- Host page scrolled sideways on phones; empty spreadsheet columns shifted; salutations could be doubled.

### Still open
- **Site address** (`site.url`): not final. Needed before sending links; drives the website's calendar QR, share links and the link-preview image. The card is not blocked.
- **Real-device checks** (doc 08 checklist) once deployed, plus one new item: on an **iPhone**, add the event from the site and confirm it imports without an end time and keeps its three alerts.
- WebKit and Firefox automated runs.

## 2026-12-11 — Deployed (P8-2, P8-3)

- **Live:** https://walima-huzaifa-2027.vercel.app/ — Vercel project `walima-huzaifa-2027`. `site.url` in `event.config.json` now points here, so the OG tags, calendar descriptions and host links use the real address.
- `.vercelignore` is now an allow-list: only `site/` and `vercel.json` are uploaded, so the private scans and photos can never leave the machine.
- `npm run verify:prod` (`tools/verify-prod.mjs`) checks the live site: 200s and file types, `text/calendar` for the `.ics`, security headers, http → https, OG tags on the real address, private and source files answering 404, and a real envelope open in Chromium (Android) and WebKit (iPhone) with no script or CSP errors. **All checks pass.**
- GitHub is connected (`KhizirFarrukh/walima-invitation-site`, production branch `main`): **every push to `main` deploys to production** (checked with commit 04864cd, live in ~2 s). After a push that changes `site/`, run `npm run verify:prod`.
- WebKit fixes found on the way: the calendar sheet now returns focus to the button that opened it (Safari does not focus a clicked button), and its Tab trap moves focus itself (Safari's Tab skips links). Test-only: font loading is polled (WebKit resolves `fonts.ready` early), MO-04 scrolls like a reader (jumps skip sections, which reveal when reached).
- Timing tests IN-02 and MO-03 pass alone but can miss their limits when all projects run in parallel on a busy machine; rerun them on their own before treating a failure as real.

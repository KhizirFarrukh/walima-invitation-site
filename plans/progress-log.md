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
| Card (`site/card.html`) | **Portrait 4:5** card (square until 2026-12-21) in the reference's style (stacked calligraphic title, gold names, kashida ہمراہ, sanah year, ruled times, ‖ rules, two-column hosts). Prints 8 × 10 in, or on A4/A5/Letter with trim marks; personalised and batch modes; edit mode. |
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

## 2026-12-11 — Card, print and QR tests; fonts; Lighthouse

- **Card tests (plan IDs CD-01…13, QR-01):** bound texts match the config, index → card → back, greeting/blank line, long names, paper selector (A5 added) remembered, edit mode only with `?edit` and a clean "Save HTML", batch from the host tool, container-unit fallback, image share/download, print hides the toolbar, print waits for the Urdu fonts. 99 pass across all projects.
  - **Bug found and fixed:** in batch printing, every copy after the first also carried the first card's "1 / N" label on screen.
- **Print tests (PR-00…07, QR-04/05)** check the PDFs themselves (PyMuPDF, `tests/lib/pdf_probe.py`): exactly one page of the right size for square, A4, A5 and Letter; one page per guest in a batch; gold frame within ΔE 10 of #C9A24A; the outer 5 mm left blank; the card QR read by **both** decoders at 300 and 150 dpi, and from a worn copy (3° tilt, 1 px blur, JPEG q60).
  - **Note for the print shop:** Chromium writes the Noto Nastaliq text as *Type 3* fonts (vector outlines) while Gulzar and Amiri are embedded normally. It prints sharply at any size; a strict preflight may flag "Type 3 fonts", which is expected and harmless.
- **QR-02/03:** the invitation's calendar and map codes, and the card's code, decode from real screenshots at DPR 1 and 2 and at the smallest phone tile (CSS pixels).
- **Host tool:** small buttons are now 44 px tall on touch screens (HO-08 covers the host page and the card toolbar).
- **Fonts are self-hosted** (`npm run fonts` → `site/assets/fonts/`, synced into every page like the tokens): no render-blocking Google stylesheet, no requests to Google when a guest opens the invitation, CSP now `font-src 'self'`. The envelope's Gulzar is preloaded.
- **Lighthouse (`npm run lighthouse`, mobile, median of 3 runs, live site):** invitation page Accessibility 100, Best Practices 100, CLS 0.000, **Performance ≈ 80 and LCP ≈ 4.1 s — not yet at the 90 / 2.0 s target**. Before self-hosting it was 61 / 6.5 s. The LCP is the envelope title, which waits for Gulzar (204 KB) while the hero's Urdu fonts compete for bandwidth. Phase 9 makes English the default (the envelope title in Cormorant, 37 KB), so LCP tuning is its last step (P9-9) rather than optimising the Urdu-first opening now. The card page (a print tool needing ~700 KB of Urdu fonts) is reported, not enforced.
- **Phase 9 planned** ([11](11-language-and-theme.md)): English by default, English / اردو and sun / crescent switches, cookies, fast no-reload switching, dark mode. **The invitation card never changes.** Waiting for your go.

## 2026-12-11 — Phase 9: English first, language switch, dark mode

**Built ([11](11-language-and-theme.md)):**
- **English by default.** Pill switches **English / اردو** (envelope, top bar, footer) and **sun / crescent** (top bar, footer). They are native radio groups: arrow keys work and screen readers name them.
- **Remembered in cookies** (`walima_lang`, `walima_theme`, one year). A small script in `<head>` applies them **before the first paint**, so there is never a flash of the wrong language or theme.
- **Which language wins:** the guest's choice → `?lang=` in the link → English. The host tool now adds `?lang=ur` to Urdu guests' links.
- **No auto-translate:** `translate="no"`, the `notranslate` meta and class.
- **Dark mode:** colour roles (surface, text, heading, link…) switch with one attribute; the emerald hero, envelope, card band and footer are the same in both themes. It follows the phone's setting until the guest chooses. Contrast is AA, and axe is clean in both languages. Printing is always the light look, and the QR codes stay dark on light.
- **The invitation card never changes** with the language or the theme. Tests compare the card page and the card preview across both.
- **Fast switching, no reload.** What is on screen flips at once and every other section follows in its own frame. The section being read stays put, and a newer tap always wins. The blocks on screen settle in top to bottom (opacity and transform only). The theme switch is instant.
  - **View Transitions were tried and dropped:** the snapshot cost about 0.8 s on a slow phone before anything changed.
  - **The first switch to Urdu** pays for shaping Nastaliq once. Two things cut that cost:
    - `content-visibility` on the two long sections;
    - idle pre-shaping in a closed shadow root after the envelope has gone.
  - **Measured on a 4× slowed CPU:** new language on screen in about 255–290 ms, the whole page done by about 620 ms, no task over 380 ms. On a normal computer it takes about 65 ms the first time and about 10 ms after that.

**Bugs found and fixed on the way:**
- The hero label's styles never applied (they targeted `lang` instead of `data-lang`): "WALIMA RECEPTION" now has its small spaced capitals.
- The card page went blank when its toolbar was English: a rule meant for toolbar labels also hid `<html>`.
- In Safari, `content-visibility` on the footer made the "Open the envelope again" button unclickable (hit-testing used placeholder sizes). It now applies only to the letter and the programme.
- In Firefox, sections above the screen changing height moved the reader. The view is now re-anchored by hand.
- The forced-colours look of the switches: the chosen option is outlined, with no thumb.

**Also done:**
- **Card / print / QR tests**, the **Edge** project, **Lighthouse** and **production checks** (see above).
- **Screenshot baselines** (`tests/e2e/visual.spec.mjs`): the card, plus the hero and programme in English light and Urdu dark.
- An **intro filmstrip** in `npm run shots`.
- The **README** rewritten: the live address, push-to-deploy, editing in the browser only (the new **Sync** GitHub Action) or on a computer, and how language and theme behave.
- The **real-device checklist** to fill in: [real-device-checklist.md](real-device-checklist.md).

**Test thresholds set from measurements:**
- **MO-03:** no task over 100 ms during the opening on a 4× slowed CPU (about 25 ms of real work). On this machine, tasks just over the browser's own 50 ms "long task" line appear even with the earlier version.
- **LG-06:** budgets as in plan 11 §4.4.
- Both are timing tests: under a full parallel run on a busy machine they can miss. Run them alone before treating a failure as real.

**Lighthouse (live, mobile, median of 3): not yet at target.**
- Accessibility 100, Best Practices 100, CLS 0.
- LCP 2.7 s (from 4.1 s). Performance about 71, against the target of 90.
- **What holds it back:** one long rendering task about 2 s into the load, when the fonts arrive and the first screen is laid out again. It is present in the earlier version too (locally both score 63–76 with wide run-to-run swings), so it is not a Phase 9 regression.
- **Options for later:**
  - draw the envelope's two Urdu lines as SVG outlines, so the first screen needs no Gulzar;
  - or let Gulzar use `font-display: optional` on the envelope only.

**Results:** the full browser matrix (Android ×3, iPhone ×2, iPad, Chrome, Firefox, Safari, Edge) and the unit tests (46) pass. Only the timing tests named above can miss under a full parallel run.

## 2026-12-11 — Text, design and card audit ([12](12-design-audit.md))
- **Capitalisation:** Walima, Son / Grandson / Daughter / Granddaughter of, Assalam Alaikum, In Sha Allah, 10:00 PM, Dinner.
- **Alignment and sizing fixes** across the site: phone, 320 px, desktop, Urdu, the envelope, the card page and the host tool.
- **Spec gaps closed:** `font-synthesis: none`, a proper focus-ring contrast, a download icon, no text-transform on Urdu.
- **The card's overlapping letters are fixed.** The type is one step smaller, with negative margins removed and tall Nastaliq lines given room. Every line keeps ≥ 0.52u of clear ink (about 1 mm in print). New test **CD-14** measures the real ink; **AS-06** stops a faded card image from shipping.
- 609 browser tests and 47 unit tests pass.

- **Follow-up, same day:**
  - "(Pakistan time)" / «(پاکستانی وقت)» removed from the page and from the calendar entry.
  - **Card at phone size** (your screenshot): more air under the names and in the tight spots; `text-size-adjust` on the card page; CD-14 now also runs at phone width.
  - `content-visibility` removed (Safari click issue).

## 2026-12-11 — Date wording, scroll cue, dark default, full light mode ([13](13-date-scroll-cue-theme.md))
- **Gold names painted whole.** The tail of «خ» in «فرخ» was cut off in the card picture (gradient text is painted only inside its box); the hero lost 2 px of it too. Fixed without moving the layout; CD-15 and DS-02 compare gold with solid ink.
- **Photography note** is now about the bride, in English, Urdu and on the card.
- **Date:** one English form, "17 January, 2027 (Sunday)", on the page, in the descriptions, the link preview picture and the host messages; the config check and DT-01 enforce it. The "In your local time" line is gone (it could show another day abroad).
- **Scroll cue:** after the envelope opens, "Scroll down" with a gold star gliding down a thread to a chevron, pinned to the bottom of the screen; four cycles, then still; gone at the first scroll; taps pass through. SC-01…06.
- **Theme:** dark by default; light mode is now light from the top bar to the footer, including the envelope screen and the card band. Address-bar colour follows. TH-01/02/06 rewritten, TH-07 new, contrast and axe in both themes.

## 2026-12-11 — Name correction, one source for every text, auditor's guide
- **Huzaifa's grandfather is Feroz Mehmood:** «اہلیہ فیروز محمود پلاسٹک والے» / "Mrs Feroz Mehmood Plastic Wale" (was «محمد» / "Muhammad"), on the site, the card, the card pictures and the root template. The "Grandson of" lines name Dr S. M. Siddiq Chawla and were already correct.
- **One source for every text.** The root card template, the envelope, the footer, the page titles and the two closing notes were typed separately; they now all come from `event.config.json` through bindings (notes: `display.*.notePunctuality`, `display.*.notePhotos`; names: `d.shortNames`, `d.pageTitle`, `d.cardTitle`). New test **SY-06** fails if any name, line, host, date, time, venue or note from the config is typed loose into a page.
- **AUDIT-GUIDE.md** at the repository root: a detailed guide for a code and project auditor.
- Releases: one push per finished batch (the owner's request).

## 2026-12-11 — Growing vines, smoother scrolling, the card buttons, the big timer, «شیخ» ([14](14-vine-scroll-card-timer.md))
- **Vines grow.** The letter's two gold vines draw themselves when they come into view: the stem from the root, the branches as the stem passes them, each leaf unfurling from its base, the buds last. Once, about 2.6 s, then exactly the original drawing. Whole without JS, with reduced motion and in print. VN-01…03.
- **Smoother scrolling,** measured first (Chromium traces, throttled phone and real GPU):
  - the dock no longer restyles the whole page each time it appears or hides (a class instead of a custom property on `<html>`), and no longer blurs what is behind it;
  - reveals start earlier, move less (10 px) and finish sooner (450 ms); passed sections are shown at once;
  - the hero's gold sweep has its own layer while it runs.
  - Same scroll on a 4× slowed phone: style work 181 ms → about 60 ms, main-thread time −35 %. PF-01, PF-02.
- **Card section:** only the preview and two buttons: a small printer "PDF" button (opens the full card to view, print or save as PDF) and a big gold "Save card image". English: print left; Urdu mirrored. CP-01.
- **Big timer:** tapping the countdown opens a full-screen timer with seconds over the blurred page; a tap anywhere closes it. Keyboard and screen-reader friendly, Urdu digits in Urdu. TM-01…07.
- **«شیخ» / "Sheikh":** "Mr & Mrs Sheikh Muhammad Farrukh Chawla" / «اہلیہ و جناب شیخ محمد فرخ چاؤلہ» in the hosts list (site, card, pictures, root template).
- **Payload budget** raised from 130 KB to 145 KB raw, with a new 42 KB gzip limit (about 40 KB now). The new features are kept readable instead of minified.

## 2026-12-11 — Card wording, even word spacing, "Valima" ([15](15-card-wording-and-spacing.md))
- **Wording:** «بتقریب ولیمہ مسنونہ» (site and card), on one baseline on the card; «۱۰:۰۰ بجے شب», «۱۰:۳۰ بجے شب»
  (config: card, site, host messages); «بمقام» before «گرینڈ پیلس»; QR caption «لوکیشن کے لیے اسکین کریں».
- **English:** "Valima" wherever a person reads it (page titles, calendar entry, link preview, host tool); "Walay" for
  "Wale". Web address, file names and code names keep "walima" so shared links and QR codes still work. The calendar
  `SEQUENCE` is 1, so calendars that hold the entry update its title.
- **Even word spacing on the card,** measured on the ink. Each pair of words gets clear ink, an even mean gap and
  apart columns. «میرے پیارے» and «نسیم پیٹرول» no longer touch. The names and «پروگرام ان شاء اللہ تعالیٰ» are
  tighter. Gaps went from −0.09–0.81 em to 0.23–0.60 em, most within 0.25–0.42 em. Tool:
  `tools/check-card-spacing.mjs`; test CD-16.
- **The bismillah** sits midway between the frame and the greeting (CD-17).
- **The colon in the times** is smaller and lighter than the Urdu zero «۰», on the card and the site (CD-19).
- Tests and tools: CD-16…19, SY-07. The QR decoder no longer needs the network, and neither does the link-preview
  image.
- **Results:** unit 51/51; `validate` clean; `sync:check` up to date. Full browser matrix: 730 passed, then the 17
  that failed under load (axe timeouts, Firefox compositor crashes, Safari font loading, LG-06 and PF-01 timing)
  passed when re-run with two workers. VR-01 (the card baseline) was re-recorded for the deliberate changes.

## 2026-12-11 — Share the card picture, share also copies, faster loading ([16](16-share-card-and-speed.md))
- **Why the preview was blank and the page slow on the computer:** that connection to Vercel was very slow at the
  time (about 6–12 KB/s measured with `curl`). The site made it worse in two ways:
  - the preview only started downloading once the section was near the screen;
  - every font and picture was re-checked with the server on every visit (`max-age=0`).
- **Preview:** loads with the page (low priority). Until it arrives, the frame shows a tiny blurred copy of the card
  (199 bytes, inline), not a cream square. `npm run images` rewrites the copy whenever the card changes. PF-03, SY-08.
- **Caching (vercel.json):** fonts `max-age=31536000, immutable`; other assets `max-age=3600,
  stale-while-revalidate=86400`. Pages and the `.ics` file are unchanged, so wording changes show at once. SY-08.
- **Card Share button** (right of "Save card image" in English, mirrored in Urdu):
  - shares the JPEG alone, with no link or text, so a chat receives an image;
  - the picture is fetched when the section is about a screen away, so the tap opens the menu at once;
  - without file sharing: copied as PNG with a "paste it into a chat" toast, else downloaded. SH-04, SH-05.
  - The three buttons stay on one row down to 320 px; the narrow sizes start below 480 px. CP-01 / SH-06.
- **Site Share button:** copies the link and opens the share menu in the same tap; toast "Link copied". SH-01.
- **Budget:** index.html raw limit 145 → 150 KB (+4 KB of share code); gzipped 40.7 KB of 42.
- **Results:** unit 52/52; `validate` clean; `sync:check` up to date. Full browser matrix with 4 workers: 764 passed,
  163 skipped, 5 failed. MO-03, DS-01, LG-06 and TM-07 are the known load-sensitive tests and passed when re-run with
  2 workers. SH-04 on the iPhone profile was a race in the test itself (it waited for the picture's download after it
  had finished); it now starts waiting before the scroll and passed 21/21 across all profiles. Total 769 passed, 0 failed.

## 2026-12-11 — Nothing touches the arch; one hero layout ([17](17-hero-arch-clearance.md))
- **The rectangle around the names** was the focus outline. After the envelope opens, focus moves to the names for
  screen readers. Focus moved by the page (`tabindex="-1"`) now shows no outline; real controls keep theirs. HR-05.
- **The arch keeps its shape.** It was a 300 × 440 drawing stretched to the content, so its point grew with the
  content and the names sat inside the curve. `drawArch` now redraws it in the arch's pixels on every size change:
  the point scales with the width only, the sides run down to the bottom. HR-06.
- **Nothing touches the lines.**
  - The content box was wider than the inner line at every width. The padding is now the inner line's position
    plus 0.8 rem.
  - The guest greeting, which sits in the point, is narrower.
  - The countdown chips are three equal columns that fit.
  - Measured on the painted ink: from −61 px (worst, before) to at least 12.6 px. That covers 320–1280 px, both
    languages, with and without the web fonts, and short, long and Urdu guest names. Tool:
    `tools/check-hero-arch.mjs`. HR-01, HR-02.
- **One layout whatever the language or font.**
  - Each name is on one line, sized to the width.
  - The venue is set as the name, then the address.
  - The buttons are one column of equal width.
  - Width-matched local fallbacks for Cormorant Garamond (`size-adjust`) mean a late web font no longer re-wraps
    the names.
  - Switching language and back gives the fresh-load layout to within 1 px. HR-03, HR-04.
- **Fitting a phone screen:** the Urdu names are a little smaller (Amiri at most 3.1 rem), with tighter Urdu line
  heights. On a 412 × 915 phone the Urdu buttons end at 853 px; English fits 390 × 844 and 412 × 915.
- **Budget:** gzip limit 42 → 43 KB for the fallback `@font-face` rules.
- **Results:** unit 52/52; `validate` clean; `sync:check` up to date. Full browser matrix with 4 workers: 816 passed,
  169 skipped, 1 failed: LG-06, a timing test, at 549 ms against 400 ms under load. It passed 5/5 when re-run alone.
  Total 817 passed, 0 failed. VR-02 baselines re-recorded; they had still shown the wording from before plan 15.

## 2026-12-12 — Card Share button turned off
- On request, the card section's Share button is hidden for now (`hidden` on `.js-share-card` in `site/index.html`),
  and the page no longer fetches the card picture ahead of a tap. The card section shows the PDF button and
  "Save card image" again. To bring it back, remove `hidden` from the button.
- SH-04 and SH-05 skip while it is hidden; CP-01 checks two buttons, or three when it is shown.

## 2026-12-13 — The JSON template, the docs, blue-green releases ([18](18-json-template-blue-green.md)) — on GREEN
- **Two config files.** Every text is in `site/config/site-content.json` (English and Urdu pairs); every look value,
  section, button and feature switch is in `site/config/site-theme.json`. `event.config.json`, `tools/tokens.css`
  and the page's word list are gone. The invitation page fetches both files on every visit and applies changes
  live; the built-in copy stays if they fail. The card, the family tool and the link-preview template are bound too.
- **Tools.** `tools/check.mjs` (built-in Node only) checks both files and every binding in the pages, including WCAG
  AA contrast in both modes. `tools/sync-static.mjs` writes the values into the pages; `tools/sync.mjs` adds the QR
  codes. `tools/compare-sites.mjs` compares two addresses picture by picture.
- **Fixes found on the way:** configured contacts were never drawn (the list binding was missing); the top-bar Share
  button lost its spoken label on small phones; `band_shadow` was checked as a shadow, not a colour; the card's batch
  texts and tab title were typed in the script; the link-preview template had the event typed in.
- **Docs:** README, `docs/USER-GUIDE.md`, `docs/PUBLISHING-GUIDE.md` (checked against the four hosts' docs on
  13 December 2026), `docs/SAFE-UPDATES-BLUE-GREEN.md`, `docs/GOOD-TO-KNOW.md`, `docs/ai-prompts.json` (28 prompts),
  `ai-agent-rules.md` with the owner's session rules, `CHANGELOG.md`, AUDIT-GUIDE updated.
- **Budget:** 150 → 165 KB raw, 43 → 55 KB gzipped, plus 24 KB for the start-up JSON copy (measured 160.3 / 52.4 /
  19.3 KB).
- **Results:** `check.mjs` passes with 1 accepted warning (dark `band_accent`, 4.35:1 at the brightest spot of the
  arch glow); `sync:check` up to date and a second sync changes nothing; unit 57/57; `validate` clean; full browser
  matrix 844 passed, 202 skipped by design, 0 failed. Live site vs this version, full-page screenshots: invitation
  20/20 identical (English and Urdu, light and dark, 360–1440 px), card 10/10, family tool 2/2.
- **Release:** BLUE = `main` at `5c5d96e`, tag `blue-2026-12-13` (pushed). This work is on `green`, pushed; Vercel
  preview `walima-huzaifa-2027-git-green-kfcmp-x-d.vercel.app` (READY). On GREEN: `verify-prod` all checks passed
  (Vercel's preview toolbar script blocked by the CSP, preview only, now a note not a failure); BLUE vs GREEN
  screenshots identical: invitation 20/20, card 10/10, family tool 2/2. Waiting for the owner to promote.

## 2026-12-21 — The final printed card — on GREEN
- Source: `invitation_card.jpeg` (photo of the printed card; git-ignored). Texts changed in
  `site/config/site-content.json`: four «چشم براہ» names, «اہلیہ و شیخ…» without «جناب», «فرزند», «لئے», «بمقام:», one
  note (the bride-photo note in the printed wording; the punctuality note removed).
- Card: host lists side by side (card and root card), so the seven names fit the square card; CD-14 ink checks pass.
  The ink and spacing tools now find each `li`/`p` with `nth-of-type` (the `<template>` child had shifted them).
- To confirm with the owner: English spellings of the four new names, and the reading «باڑی».
- Results: check passes; unit 57/57; validate clean; e2e 841 passed / 202 skipped, 3 visual baselines updated
  (card, programme en-light and ur-dark) and passing.
- Follow-up (owner, 21 December 2026): "Atta Ur Rehman Barry" in English; the lone note spans the full width on the
  site; the card's programme moved to the bottom, under the side-by-side host lists, as on the printed card (text
  inside the card at 0.9 scale via `--u` on `.content`, box in card units `--u0`). Root card restacked the same way.
- Second follow-up (owner, 21 December 2026): more space above and below the host lists; the owner allowed a taller
  card. `card.html` is now 4:5 (8 × 10 in, paper value `card`, `square` kept as an alias) with the original text
  sizes; the 0.9 text scale is gone. Images 2400 × 3000 / 720 × 900, og tile 400 × 500, LQIP 24 × 30.
- Full audit (21 December 2026, GREEN 246462a + checker fix): check passes (1 accepted contrast warning); sync up to
  date; unit 57/57; validate clean; full e2e 843 passed / 202 skipped, LG-06 failed under load and passed alone;
  hero arch clearance ≥ 12.6 px; card ink no clashes (closest 0.76u); PDF probe 576 × 720 pt, Urdu fonts embedded;
  facts identical in the JSON, site, card and root card; .ics 17:00 UTC = 10:00 PM Karachi; no private file tracked;
  live headers (CSP, HSTS, nosniff, DENY, referrer, permissions) present. GREEN: verify-prod all 39 checks pass;
  GREEN vs local identical (index 20/20, card 10/10, host 2/2). Found and fixed: verify-prod's share-link visit was
  cut off by the next navigation (WebKit logged it as an error). Noted: many runs in a row trip Vercel's bot
  challenge on the preview (403, clears in about 10 minutes); BLUE fails the config checks until the template is live.
- Released 21 December 2026: `main` fast-forwarded to `559be85` with the owner's yes; live verify-prod 39/39; live files
  byte-identical to `main`; new BLUE tag `blue-2026-12-21` (previous `blue-2026-12-13`).

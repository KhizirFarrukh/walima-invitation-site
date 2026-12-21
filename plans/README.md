# Walima Invitation Site — Project Plan

**Status:** 🟢 Built, tested and **live at https://walima-huzaifa-2027.vercel.app/** (phases 0–8; every push to `main` deploys). Phase 9 is done too: English by default, the English / اردو and sun / crescent switches, and dark mode. See **[progress-log.md](progress-log.md)** for what was built and every change from this plan.
**Plan date:** 2026-12-10

> **Note:** the detailed documents below were written before the real details were known. Names and dates in them (Umar & Abeera, March 2027) are placeholders; the real ones are in `site/config/site-content.json` (Huzaifa & Anabia, 17 January 2027; until plan 18 they were in `event.config.json`). Where a decision changed, the document carries an *Update* note.

A mobile-first, static website (HTML with embedded CSS/JS) that opens with an **invitation envelope**. It presents the Valima of **Huzaifa & Anabia** beautifully, and gives guests one-tap **Add to calendar** (with reminders 24 h before, 1 h before and at the start), one-tap **Directions** (opens the maps app), **QR codes** for both, and a redesigned, **printable Urdu invitation card**.

---

## How to read this plan

| # | Document | What it covers |
|---|---|---|
| 01 | [Brief & requirements](01-brief-and-requirements.md) | Audience, goals, every requirement with acceptance criteria, added features, out of scope, assumptions, traceability |
| 02 | [Research findings](02-research-findings.md) | How Apple/Samsung/Google calendars, QR scanners, map apps and WhatsApp previews actually behave today, the decisions that follow, and sources |
| 03 | [Design system](03-design-system.md) | Visual direction, colours (with measured contrast), typography (Urdu/Arabic/English), layout, components, **complete motion inventory**, accessibility |
| 04 | [Site experience](04-site-experience.md) | Pages, URL parameters, user journeys, section-by-section wireframes and behaviour, states, edge cases |
| 05 | [Technical architecture](05-technical-architecture.md) | Folder structure, single config file + sync tool, page internals, platform routing, `.ics` spec, QR, i18n, security, hosting, tooling |
| 06 | [Invitation card](06-invitation-card.md) | Assessment of your template, the A4 artboard redesign, QR band, personalisation, toolbar, print specification |
| 07 | [Content & copy](07-content-and-copy.md) | Full Urdu text, proposed edits, English translation, all UI wording (Urdu + English), messages, preview text |
| 08 | [Testing strategy](08-testing-strategy.md) | Test loops, tools, device matrix, **~125 automated test cases + a 19-step real-device checklist**, print/QR procedure, Definition of Done |
| 09 | [Work plan](09-work-plan.md) | Working agreements, phases 0–8 with tasks, checkpoints, dependencies, risk register |
| 10 | [Open questions](10-open-questions.md) | What I need from you (none of it blocks starting) and my default decisions |
| 11 | [English default, language switch & dark mode](11-language-and-theme.md) | Added 2026-12-11: English / اردو and sun / crescent pill switches, cookies, fast no-reload switching, dark theme; the card never changes. **Done** |
| 12 | [Design audit](12-design-audit.md) | 2026-12-11: website and card checked against the design system; the card's overlapping text fixed (ink-measured); capitalisation and alignment |
| 13 | [Date wording, scroll cue, dark default, full light mode](13-date-scroll-cue-theme.md) | 2026-12-11: "17 January, 2027 (Sunday)" everywhere; a scroll cue after the envelope; dark by default, light from top to bottom; gold names painted whole; photography note about the bride. **Done** |
| 14 | [Vines, scrolling, card buttons, big timer](14-vine-scroll-card-timer.md) | 2026-12-11: the letter's vines grow into view; smoother scrolling (measured); the card section is the preview with a PDF/print button and "Save card image"; tapping the countdown opens a big timer with seconds; «شیخ» / "Sheikh" in the hosts list. **Done** |
| 15 | [Card wording and even word spacing](15-card-wording-and-spacing.md) | 2026-12-11: «بتقریب ولیمہ مسنونہ» on one baseline; «بجے» after the times, «بمقام» before the venue; QR caption «لوکیشن کے لیے اسکین کریں»; even spacing between words, measured on the ink; the bismillah centred; the colon smaller than the zero; "Valima" and "Walay" in English. **Done** |
| 16 | [Share the card picture, share also copies, faster loading](16-share-card-and-speed.md) | 2026-12-11: a Share button beside "Save card image" sends the card picture itself (e.g. into WhatsApp); the site's Share button also copies the link; the preview loads with the page behind a tiny blurred stand-in; fonts cached for a year, pictures for an hour. **Done** |
| 17 | [Nothing touches the arch; one hero layout](17-hero-arch-clearance.md) | 2026-12-11: no focus ring around the names after the envelope; the arch keeps its proportions and the content keeps at least 12 px from its inner line; names on one line each, buttons in one column, the same layout in both languages and whether the web fonts have arrived or not. **Done** |
| 18 | [JSON template, docs, blue-green releases](18-json-template-blue-green.md) | 2026-12-13: every word and setting moves to `site/config/site-content.json` and `site-theme.json`, read live by the page; `tools/check.mjs`; user, publishing, safe-update and good-to-know guides; AI-agent rules and prompts; changes go to GREEN before the live site. **On GREEN, awaiting promotion** |
| 19 | [Final printed card](19-final-printed-card.md) | 2026-12-21: names, wording and the one note follow the printed card; the card becomes portrait 4:5 (8 × 10 in) with the host lists side by side and the date, times and venue at the bottom. **On GREEN, awaiting promotion** |

| — | [Progress log](progress-log.md) | What was built, changes from the plan, test results, open items |

---

## Key decisions at a glance

1. **Static-first.** Everything a guest needs (text, links, QR codes, calendar file) is baked into plain HTML files. JavaScript adds the envelope animation, countdown, language toggle, personalisation and device-smart routing. With JS off, everything still works.
2. **Two config files** (`site/config/site-content.json` for every text, `site-theme.json` for the look and switches; one `event.config.json` until plan 18). The page reads them live; `npm run sync` writes them into the pages too, `node tools/check.mjs` checks them, and a test fails if anything is out of date.
3. **Calendar = a standard `.ics` file with 3 reminders**, which now works with Apple, Samsung *and* Google calendars on phones. The **calendar QR points to the site's `?cal` route**, which adapts to the guest's phone and explains the next tap. A Google Calendar link is offered as an alternative.
4. **The map QR is the Google Maps link itself.** Buttons open the Maps app on phones and a new tab on desktop. Apple Maps is offered on Apple devices.
5. **Design:** "Ivory, Gold & Emerald", extending your card's look. Urdu-first (Nastaliq) with an English toggle. Calm, purposeful motion (14 listed animations, nothing else). Reduced-motion support.
6. **Card:** a **portrait 4:5** card (square until 2026-12-21) in the design reference's style, printing 8 × 10 in (or on A4/Letter with trim marks), with **one small corner QR** to the venue and the guest's name filled in. *(Updated: originally an A4 artboard with two QR codes.)*
7. **Extras:** personalised links + host tool for WhatsApp sending and batch printing, countdown with day-of/after states, local-time hint for overseas guests, share button, WhatsApp/Call contact, WhatsApp link preview image.
8. **Testing:** automated on Chromium/WebKit/Firefox/Edge across phone, tablet and desktop sizes (calendar file validation, routing per device, two QR decoders, PDF page checks, accessibility), plus a precise real-device checklist for your phones.

---

## What I need from you
See [10-open-questions.md](10-open-questions.md). In short: **real date/times, venue + Google Maps link, contact number, final website URL/hosting**, approval of the Urdu text (including the "خلف" question), and whether to use git. None of this blocks the start.

---

## Phase status

| Phase | Name | Status |
|---|---|---|
| 0 | Kick-off & setup | ✅ Done |
| 1 | Foundations | ✅ Done |
| 2 | Invitation page content & layout | ✅ Done |
| 3 | Intro envelope & motion | ✅ Done |
| 4 | Actions & live features | ✅ Done |
| 5 | Printable card | ✅ Done (square) |
| 6 | Host tool, assets & extras | ✅ Done |
| 7 | QA, polish & docs | ✅ Done (Chromium, WebKit, Firefox, Edge; README editing guide; screenshot baselines) |
| 8 | Deploy & verify | ✅ Live; pushes deploy; `npm run verify:prod` passes. Real phones: [checklist](real-device-checklist.md) for you |
| 9 | English default, language switch, dark mode | ✅ Done ([11](11-language-and-theme.md)) |
| 10 | JSON template, docs, blue-green releases | 🟩 On GREEN, waiting for the owner to promote ([18](18-json-template-blue-green.md)) |
| 11 | Final printed card | 🟩 On GREEN, waiting for the owner to promote ([19](19-final-printed-card.md)) |

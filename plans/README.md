# Walima Invitation Site — Project Plan

**Status:** 🟡 Planning complete. **Waiting for your go-ahead to start development.**
**Plan date:** 2026-12-10

A mobile-first, static website (HTML with embedded CSS/JS) that opens with an **invitation envelope**. It presents the Walima of **Umar & Abeera** beautifully, and gives guests one-tap **Add to calendar** (with reminders 24 h before, 1 h before and at the start), one-tap **Directions** (opens the maps app), **QR codes** for both, and a redesigned, **printable Urdu invitation card**.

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

*(Created when development starts: `progress-log.md` with phase reports, test results and real-device results.)*

---

## Key decisions at a glance

1. **Static-first.** Everything a guest needs (text, links, QR codes, calendar file) is baked into plain HTML files. JavaScript adds the envelope animation, countdown, language toggle, personalisation and device-smart routing. With JS off, everything still works.
2. **One config file** (`event.config.json`) holds the event details. `npm run sync` writes them everywhere, and a test fails if anything is out of date.
3. **Calendar = a standard `.ics` file with 3 reminders**, which now works with Apple, Samsung *and* Google calendars on phones. The **calendar QR points to the site's `?cal` route**, which adapts to the guest's phone and explains the next tap. A Google Calendar link is offered as an alternative.
4. **The map QR is the Google Maps link itself.** Buttons open the Maps app on phones and a new tab on desktop. Apple Maps is offered on Apple devices.
5. **Design:** "Ivory, Gold & Emerald", extending your card's look. Urdu-first (Nastaliq) with an English toggle. Calm, purposeful motion (14 listed animations, nothing else). Reduced-motion support.
6. **Card:** your template re-flowed onto an **A4 artboard** that prints on exactly one page (A4/A5/Letter), with both QR codes integrated into the programme band and the guest's name filled in.
7. **Extras:** personalised links + host tool for WhatsApp sending and batch printing, countdown with day-of/after states, local-time hint for overseas guests, share button, WhatsApp/Call contact, WhatsApp link preview image.
8. **Testing:** automated on Chromium/WebKit/Firefox/Edge across phone, tablet and desktop sizes (calendar file validation, routing per device, two QR decoders, PDF page checks, accessibility), plus a precise real-device checklist for your phones.

---

## What I need from you
See [10-open-questions.md](10-open-questions.md). In short: **real date/times, venue + Google Maps link, contact number, final website URL/hosting**, approval of the Urdu text (including the "خلف" question), and whether to use git. None of this blocks the start.

---

## Phase status

| Phase | Name | Status |
|---|---|---|
| 0 | Kick-off & setup | ⬜ Not started |
| 1 | Foundations | ⬜ Not started |
| 2 | Invitation page content & layout | ⬜ Not started |
| 3 | Intro envelope & motion | ⬜ Not started |
| 4 | Actions & live features | ⬜ Not started |
| 5 | Printable card | ⬜ Not started |
| 6 | Host tool, assets & extras | ⬜ Not started |
| 7 | QA, polish & docs | ⬜ Not started |
| 8 | Deploy & verify | ⬜ Not started |

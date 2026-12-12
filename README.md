# Valima invitation — Huzaifa & Anabia

A static invitation website with a printable card, for the Valima on **17 January, 2027 (Sunday), 10:00 PM** at
**Grand Palace, Shahrah-e-Faisal, Karachi**.

**Live:** https://walima-huzaifa-2027.vercel.app/ (the host tool: https://walima-huzaifa-2027.vercel.app/host.html)

> **Want your own website at `your-name.vercel.app`?** Read **[VERCEL-SETUP-GUIDE.md](VERCEL-SETUP-GUIDE.md)**. It
> is a step-by-step guide for people who don't write code: no installing, no commands, free.
>
> **Auditing this project?** Start with **[AUDIT-GUIDE.md](AUDIT-GUIDE.md)**: architecture, data flow, security,
> tests and a verification checklist.

---

## Contents

1. [What's in it](#whats-in-it)
2. [How it works](#how-it-works)
3. [Publishing](#publishing)
4. [Changing the details](#changing-the-details)
5. [How it behaves](#how-it-behaves)
6. [Speed, privacy and security](#speed-privacy-and-security)
7. [Testing](#testing)
8. [Make your own copy](#make-your-own-copy)
9. [Project layout](#project-layout)
10. [Documents in this repository](#documents-in-this-repository)

---

## What's in it

| Page | What it is |
|---|---|
| `site/index.html` | The invitation guests open. It has an envelope intro and the full text in **English or Urdu** (the switch at the top; English first). It also has a light or dark theme, a countdown (tap it for a big timer with seconds), **Add to calendar** (a `.ics` file with reminders 1 day, 1 hour and at the start), **Directions**, QR codes, a preview of the card with **Save card image** and a **PDF** button to view or print the full card, and a **Share** button that copies the link and opens the phone's share menu. |
| `site/card.html` | The printable **square Urdu card**: 8 × 8 in for the press, or A4 / A5 / Letter with trim marks for home printing. It can carry the guest's name. It looks the same whatever language or theme the site is in. |
| `site/host.html` | A **private** tool for the family: personal links, WhatsApp messages, bulk lists with "sent" ticks, CSV export, and printing all cards. It is not linked from the invitation. |
| `site/walima-huzaifa-anabia.ics` | The calendar file behind **Add to calendar** (generated). |
| `site/assets/` | Fonts, icons, the card picture, its preview and the WhatsApp link-preview image (generated from the real pages). |
| `Walima Invitation Card.html` | The original card template, reworked into a wide square card with the final text. It opens straight from the folder and is not published. |

There is **no backend**: no database, no accounts, no analytics and no third-party scripts. RSVP is off in the
config (`features.rsvp`).

A **Share card picture** button next to the card preview is built but **turned off** for now (since 12 December
2026). It carries the `hidden` attribute in `site/index.html`; removing that attribute turns it back on, and its
tests (SH-04, SH-05) run again by themselves.

---

## How it works

- **One source of truth.** Every name, date, time, venue line and note a guest reads comes from
  **`event.config.json`**. `npm run sync` copies it into the three pages, the root card template, the calendar file
  and the QR codes. A unit test (SY-06) fails if any of that text is typed into a page by hand.
- **No build step.** The pages in `site/` are plain HTML with their CSS and JavaScript inside. What is in the
  repository is exactly what is served.
- **Generated pictures.** `npm run images` photographs the real card page to make the card picture, its preview
  (plus a tiny blurred placeholder written into the page) and the link-preview image, so they always match the card.
- **Fonts served from the site.** Cormorant Garamond for English; Noto Nastaliq Urdu, Gulzar and Amiri for Urdu.
  `npm run fonts` downloads them into `site/assets/fonts/`. Width-matched fallback fonts keep the layout the same
  while they load.

---

## Publishing

Every push to `main` on GitHub (`KhizirFarrukh/walima-invitation-site`) goes live on Vercel within a minute. There
is nothing else to run.

- **Vercel settings** live in `vercel.json`: serve the `site/` folder as is (no framework, no install, no build),
  the security headers and the caching rules.
- **Upload filter:** `.vercelignore` lets only `site/` and `vercel.json` be uploaded, so the scans and photos never
  leave this computer.
- **Checking the live site:** `npm run verify:prod` checks pages, headers, the calendar file's type, the link
  preview, that private files are not served, and a real envelope opening on Android and iPhone engines.
- **Undoing a release:** Vercel keeps every deployment. On the project's **Deployments** page, an earlier one can be
  made live again. Or revert the commit and push.

**Release routine:** change the content or code → `npm run sync` (and `npm run images` if the card changed) →
`npm run check` → commit and push once → `npm run verify:prod`.

---

## Changing the details

### A. In the browser only (no computer setup)
1. On github.com open the repository, then **`event.config.json`**, then the ✏️ pencil.
2. Change the text (keep the quotes and commas as they are), then **Commit changes**.
3. Within about a minute, the **Sync** action (the *Actions* tab) copies the change into the pages and commits it.
   Vercel then publishes it.
   - For a minute in between, the live pages still show the old text.
   - If the edit broke the file (a missing comma, for example), the action fails with a message and nothing changes
     on the site. Fix the file the same way.
4. **What this does not do:** remake the **pictures**: the card image, its preview, and the WhatsApp link-preview
   image. If you change text that appears on the card, run `npm run images` on a computer once (see B).

### B. On a computer
Needs [Node.js](https://nodejs.org) 20 or newer. Once: `npm install` (and `npx playwright install` for the browser
tests, pictures and PDFs).

| Task | Command |
|---|---|
| See the site on this computer | `npm run serve` → http://localhost:4173 |
| …and on your phone (same Wi-Fi) | `npm run serve:lan` → open the address it prints |
| After editing `event.config.json` | `npm run sync` |
| Check that the pages match the config | `npm run sync:check` |
| After changing the card's look or text | `npm run images` (card picture, preview, link-preview image) |
| Print-ready PDFs | `npm run pdf` → `artifacts/print/` (square, A4, A5, Letter; add `-- --to "ناصر صاحب" --s mm` for a named card) |
| Check everything | `npm run check` (sync check, unit tests, HTML validation, browser tests) |
| A quicker browser-test run | `npm run test:quick` (one phone and one desktop) |
| Speed and accessibility scores of the live site | `npm run lighthouse` |
| Check the live site after a push | `npm run verify:prod` |
| Screenshots to look at | `npm run shots` → `artifacts/shots/` (includes a filmstrip of the envelope opening) |
| Fonts (only if you change which fonts are used) | `npm run fonts` |

Then commit and push: that publishes it.

---

## How it behaves

### Language and theme
- **English first, Urdu one tap away.** A guest's own choice is remembered for a year in a cookie (`walima_lang`).
  Next priority is `?lang=ur` in the link; otherwise the page is English.
- The host tool adds `?lang=ur` to Urdu guests' links, so they see Urdu first.
- Switching happens **in place**, with no reload. What is on screen changes at once, the rest of the page follows a
  moment later, and the reading position stays put.
- Browsers are asked **not to auto-translate** (the page offers both languages itself).
- **Dark is the default**, whatever the phone's setting. The sun / crescent switch turns the whole page light (top
  bar, envelope screen, hero, card band and footer included); the choice is remembered too (`walima_theme`).
- QR codes stay dark on light in both themes, and **printing always uses the light look**.
- **The invitation card never changes** with the language or the theme.
- The names, buttons and text at the top always stay inside the arch drawing, at every screen width from 320 px, in
  both languages.

### Personal links
Open `/host.html` on the live site. Type a name (or paste a list), and send with **WhatsApp**. A link looks like
`…/?to=ناصر%20صاحب&s=mm&lang=ur`; the envelope, greeting and card then carry that name.

Salutations:

| Code | Salutation |
|---|---|
| `m` | محترم |
| `f` | محترمہ |
| `mm` | محترم و محترمہ |
| `x` | محترم / محترمہ |

### Things decided on purpose
- **No end time.** The calendar entry has only the start (10:00 PM). Some apps show such an entry as lasting 0
  minutes, Outlook as 1 hour.
- **QR codes** use the smallest version that fits (version 3 at most), so they scan easily in print. The card's QR is
  small, in a corner, and opens the Google Maps location (`card.qr` in the config can switch it to the website).
- The cards are **square (1:1)**.
- **"Valima"** is the English spelling everywhere a person reads it; file names and the web address keep "walima".

---

## Speed, privacy and security

- **Size limits, checked by tests:** the invitation page's HTML, CSS and JavaScript stay under 150 KB (43 KB
  gzipped), fonts and pictures not counted.
- **Caching:** fonts are cached for a year, pictures for an hour; pages and the calendar file are always re-checked,
  so a change shows at once.
- **No outside requests:** opening the invitation contacts no one but the site itself (no Google Fonts, no trackers).
- **Headers** (`vercel.json`): a strict Content-Security-Policy, no framing, no camera / microphone / location, and
  `noindex` so search engines don't list the invitation.
- **Guest names** exist only in the link a guest receives and in the host's own browser. The site stores nothing on
  a server.
- **Never committed** (see `.gitignore`): the scanned draft, the WhatsApp photo, the design-reference card and the
  finalized drafts in `reference/`.

Known limits and options (large Urdu font files, Lighthouse score, and others) are listed in
[AUDIT-GUIDE.md §13](AUDIT-GUIDE.md#13-known-limitations-and-open-items).

---

## Testing

| Layer | Runs with | What |
|---|---|---|
| Unit and static | `npm run test:unit` | 52 tests: config and sync, calendar file, page sizes, headers, images |
| Browser | `npm test` (Playwright) | About 1,000 runs on Android, iPhone, iPad and desktop Chrome, Firefox, Safari and Edge, at widths from 320 px; includes accessibility (axe) and screenshot comparisons |
| HTML | `npm run validate` | `html-validate` on the three pages |
| Real phones | a person | [plans/real-device-checklist.md](plans/real-device-checklist.md): a sheet to fill in with your iPhone and Android phones, on the live address |

`npm run check` runs the first three. A few timing-sensitive tests can fail under heavy load; re-run them alone
(listed in [AUDIT-GUIDE.md §10.6](AUDIT-GUIDE.md#106-known-flaky-tests)).

---

## Make your own copy

To put a copy of this site (or any website) online at your own `something.vercel.app` address, follow
**[VERCEL-SETUP-GUIDE.md](VERCEL-SETUP-GUIDE.md)**. For this repository in particular:

1. **Get the files:** on GitHub, **Fork** this repository (or download it as a ZIP with **Code → Download ZIP** and
   upload it to a new repository of your own, as in the guide's Way B).
2. **Import it on Vercel** (the guide's Way B, step 5). `vercel.json` already tells Vercel to serve the `site/`
   folder with no build, so the defaults are fine; choose **Other** if it asks for a framework.
3. **Put in your own event:** edit `event.config.json` on github.com. The Sync action updates the pages and Vercel
   republishes (see [Changing the details](#changing-the-details)). Run `npm run images` on a computer once so the
   card picture matches.
4. **Choose your address** in Vercel under **Settings → Domains** (guide section 5) before you share it or print it
   in a QR code, and put the same address in `event.config.json` (`site.url`) so the QR codes and link previews point to it.

The guide's Way A (drag and drop) also works: drop the `site` folder. That copy won't get the headers in
`vercel.json`, and each new drop makes a new address, so Way B is better for anything you'll keep.

---

## Project layout

```
event.config.json      the event details (single source of truth)
site/                  what gets published (pages, calendar file, images, fonts)
tools/                 sync, images, PDFs, screenshots, fonts, Lighthouse, production check, dev server, layout checks
tests/                 unit tests (node --test) and browser tests (Playwright), incl. screenshot baselines
plans/                 the project plan, one plan per batch of changes, the progress log and the real-device checklist
.github/workflows/     the Sync action (browser-only editing)
reference/             the untouched original card template
vercel.json            Vercel settings: folder to serve, headers, caching
.vercelignore          limits the upload to site/ and vercel.json
```

The scanned draft, the WhatsApp photo and the design-reference card stay on this computer only (see `.gitignore`).

---

## Documents in this repository

| Document | For |
|---|---|
| [VERCEL-SETUP-GUIDE.md](VERCEL-SETUP-GUIDE.md) | Anyone who wants their own free `*.vercel.app` website, no coding needed |
| [AUDIT-GUIDE.md](AUDIT-GUIDE.md) | Reviewers: architecture, security, budgets, the full test inventory, a checklist and the history |
| [plans/README.md](plans/README.md) | The plan index: the brief, research, design, and one plan per batch of changes (01–17) |
| [plans/progress-log.md](plans/progress-log.md) | What was done when, and how it was checked |
| [plans/real-device-checklist.md](plans/real-device-checklist.md) | Checks to do by hand on real phones |

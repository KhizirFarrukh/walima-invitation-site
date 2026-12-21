# Valima invitation — Huzaifa & Anabia

> **AI agents:** read [ai-agent-rules.md](ai-agent-rules.md) first and follow it. (Claude Code, Codex, Cursor, Gemini
> CLI and GitHub Copilot are pointed there by `CLAUDE.md`, `AGENTS.md`, `GEMINI.md` and
> `.github/copilot-instructions.md`.)

A wedding invitation website in **English and Urdu**, with a printable Urdu card and a private tool for sending
personal links. It is a **reusable template**: every word, date, colour and on/off switch lives in two JSON files,
so you can make it yours without touching the HTML.

This copy is for the Valima on **17 January, 2027 (Sunday), 10:00 PM** at **Grand Palace, Shahrah-e-Faisal,
Karachi**.

**Live:** https://walima-huzaifa-2027.vercel.app/ (the family tool: https://walima-huzaifa-2027.vercel.app/host.html)

---

## Quick start (5 steps)

1. **Get the files:** on GitHub click **Fork** (or **Code → Download ZIP** and unzip it).
2. **Open the folder** in a code editor ([VS Code](https://code.visualstudio.com) is free and marks JSON mistakes in
   red) and, if you like, an AI coding agent. Paste the prompt `first_time_setup` from
   [docs/ai-prompts.json](docs/ai-prompts.json).
3. **Put in your details:** edit [site/config/site-content.json](site/config/site-content.json) (names, date, venue,
   all the text in English and Urdu) and [site/config/site-theme.json](site/config/site-theme.json) (colours, fonts,
   sections, buttons, features).
4. **Check and preview:** run `node tools/check.mjs`, then `node tools/serve.mjs` and open http://localhost:4173
   (or ask your agent to do both). Try English and Urdu, light and dark.
5. **Publish:** follow [docs/PUBLISHING-GUIDE.md](docs/PUBLISHING-GUIDE.md) (GitHub Pages, Vercel, Cloudflare Pages or
   Netlify, all free). Later updates go the safe way: [docs/SAFE-UPDATES-BLUE-GREEN.md](docs/SAFE-UPDATES-BLUE-GREEN.md).

The full walk-through for people who have never coded is [docs/USER-GUIDE.md](docs/USER-GUIDE.md).

---

## Which files do I edit?

| File | What is in it | Who edits it |
|---|---|---|
| [site/config/site-content.json](site/config/site-content.json) | Every text and event detail, as `{"en": …, "ur": …}` pairs: couple, hosts, date and time, venue and map link, contacts, link-preview texts, the card and family-tool words | You (plain text editing) |
| [site/config/site-theme.json](site/config/site-theme.json) | Colours for light and dark mode, fonts, spacing, sections (on/off, order), buttons, feature switches and a `feature_wishlist`. Each value is `{"value", "change_request", "used_for"}`: type an exact value, or describe what you want in `change_request` and let an AI agent apply it | You, or an AI agent |
| Everything else | The pages, tools and tests | An AI agent (see [ai-agent-rules.md](ai-agent-rules.md)) |

Keys starting with `_` (like `_help`) are notes for you; the site ignores them. Both files have a schema in
`site/config/schemas/`, so VS Code shows hints and mistakes as you type.

---

## Documents

| Document | For |
|---|---|
| [docs/USER-GUIDE.md](docs/USER-GUIDE.md) | Step by step for non-coders: editing the JSON, previewing, using an AI agent, fixing mistakes |
| [docs/PUBLISHING-GUIDE.md](docs/PUBLISHING-GUIDE.md) | Putting the site online: GitHub Pages, Vercel, Cloudflare Pages, Netlify; custom domains; taking it down |
| [docs/SAFE-UPDATES-BLUE-GREEN.md](docs/SAFE-UPDATES-BLUE-GREEN.md) | Updating the live site safely (test on GREEN, then promote), and this project's real setup |
| [docs/GOOD-TO-KNOW.md](docs/GOOD-TO-KNOW.md) | Limits, common mistakes, link-preview caching, Urdu and colour tips |
| [docs/ai-prompts.json](docs/ai-prompts.json) | 28 copy-paste prompts for any AI coding agent |
| [ai-agent-rules.md](ai-agent-rules.md) | The rules every AI agent follows on this project |
| [CHANGELOG.md](CHANGELOG.md) | What changed, newest first |
| [VERCEL-SETUP-GUIDE.md](VERCEL-SETUP-GUIDE.md) | A general Vercel walk-through for any website |
| [AUDIT-GUIDE.md](AUDIT-GUIDE.md) | Reviewers: architecture, data flow, security, the full test inventory and a checklist |
| [plans/README.md](plans/README.md) and [plans/progress-log.md](plans/progress-log.md) | The plans for each batch of work and what was done when |
| [plans/real-device-checklist.md](plans/real-device-checklist.md) | Checks to do by hand on real phones |

---

## What's in it

| Page | What it is |
|---|---|
| `site/index.html` | The invitation guests open: an envelope intro, the full text in **English or Urdu** (switch at the top; English first), light or dark theme, a countdown (tap for a big timer), **Add to calendar** (a `.ics` file with reminders), **Directions**, QR codes, a preview of the card with **Save card image** and **PDF**, and **Share**. |
| `site/card.html` | The printable **Urdu card** (4:5, laid out like the printed card): 8 × 10 in for the press, or A4 / A5 / Letter with trim marks. It can carry the guest's name. It does not change with the site's language or theme. |
| `site/host.html` | A **private** tool for the family: personal links, WhatsApp messages, bulk lists with "sent" ticks, CSV export, printing all cards. Not linked from the invitation. |
| `site/config/` | The two JSON files and their schemas. |
| `site/walima-huzaifa-anabia.ics` | The calendar file behind **Add to calendar** (generated). |
| `site/assets/` | Fonts, icons, the card picture, its preview and the link-preview image (generated from the real pages). |
| `Walima Invitation Card.html` | The card template that opens straight from the folder (not published). |

There is **no backend**: no database, accounts, analytics or third-party scripts. RSVP is off (`features.rsvp`).

---

## How it works

- **Two JSON files are the single source.** The pages carry markers such as `data-content="venue.name"`; at load
  they fetch `site/config/site-content.json` and `site-theme.json` (always re-checked, never served stale) and fill
  in the text, colours, sections and buttons.
- **No flash, works without JavaScript.** `node tools/sync-static.mjs` writes the current values into the pages
  too (the words, the colour variables and a small JSON copy in the page head). So the first paint is already right,
  link previews and search tools see real text, and the page still reads fine with JavaScript off. If the JSON
  cannot load, the built-in copy stays and one console error is logged.
- **Checked before it ships.** `node tools/check.mjs` finds JSON mistakes (with line and column), missing English or
  Urdu, wrong weekdays, unsafe links, missing files, unknown keys and colour contrast below WCAG AA in either mode.
- **No build step.** The files in `site/` are exactly what is served. Helper scripts use only built-in Node modules
  (the tests and picture tools use the dev packages).
- **Generated pictures.** `npm run images` photographs the real card page for the card picture, its preview and the
  link-preview image.
- **Fonts served from the site:** Cormorant Garamond for English; Noto Nastaliq Urdu, Gulzar and Amiri for Urdu.

---

## Commands

Needs [Node.js](https://nodejs.org) 20 or newer for the tools. Once: `npm install` (and `npx playwright install`
for the browser tests, pictures and PDFs). `node tools/check.mjs`, `node tools/sync-static.mjs` and
`node tools/serve.mjs` work without `npm install`.

| Task | Command |
|---|---|
| Check the JSON files | `node tools/check.mjs` (or `npm run check:config`) |
| Write the JSON values into the pages | `node tools/sync-static.mjs` |
| Also update the calendar file and QR codes (after date, venue or link changes) | `npm run sync` |
| Check that the pages match the JSON | `npm run sync:check` |
| See the site on this computer | `npm run serve` → http://localhost:4173 |
| …and on your phone (same Wi-Fi) | `npm run serve:lan` → open the address it prints |
| After changing the card's look or text | `npm run images` |
| Print-ready PDFs | `npm run pdf` → `artifacts/print/` |
| Check everything | `npm run check` (JSON check, sync check, unit tests, HTML validation, browser tests) |
| A quicker browser-test run | `npm run test:quick` |
| Compare two copies side by side (BLUE vs GREEN) | `npm run compare -- <address A> <address B>` |
| Check the live site after a release | `npm run verify:prod` |
| Speed and accessibility scores of the live site | `npm run lighthouse` |
| Screenshots to look at | `npm run shots` → `artifacts/shots/` |

**Editing on github.com only:** change a JSON file with the pencil and commit. The **Sync** action
(`.github/workflows/sync.yml`) checks it, writes it into the pages and commits; the host then publishes. A broken
file makes the action fail with a message and nothing changes on the site.

---

## Publishing and releases

- **Host:** Vercel. `vercel.json` serves `site/` as is (no build) with security headers and caching rules;
  `.vercelignore` uploads only `site/` and `vercel.json`.
- **Blue-green releases:** the live site (**BLUE**, branch `main`) is never edited directly. Changes go to the
  `green` branch, which Vercel builds as a private preview (**GREEN**), are tested and compared with BLUE, and reach
  `main` only after the owner says yes. Every BLUE version gets a `blue-YYYY-MM-DD` tag. Details:
  [docs/SAFE-UPDATES-BLUE-GREEN.md](docs/SAFE-UPDATES-BLUE-GREEN.md).
- **GitHub Pages** is also ready: `.github/workflows/pages.yml` publishes `site/` once Pages is turned on (see the
  publishing guide).

---

## How it behaves

- **English first, Urdu one tap away.** A guest's choice is remembered for a year in a cookie (`walima_lang`); next
  comes `?lang=ur` in the link. The host tool adds `?lang=ur` to Urdu guests' links. Switching happens in place.
- **Dark is the default.** The sun / crescent switch turns the page light; the choice is remembered (`walima_theme`).
  Printing always uses the light look; QR codes stay dark on light.
- **The card never changes** with the language or the theme.
- **Personal links:** `…/?to=ناصر%20صاحب&s=mm&lang=ur`. Salutations: `m` محترم, `f` محترمہ, `mm` محترم و محترمہ,
  `x` محترم / محترمہ.
- **Decided on purpose:** no end time in the calendar entry; QR codes use the smallest version that fits; square
  cards; "Valima" in English text (file names and the address keep "walima").

---

## Speed, privacy and security

- **Size limits, checked by tests:** the invitation page's own code stays under 165 KB, its JSON copy under 24 KB,
  and the whole page under 55 KB gzipped (fonts and pictures not counted).
- **Caching:** fonts for a year, pictures for an hour; pages, the JSON files and the calendar file are always
  re-checked, so a change shows at once.
- **No outside requests** when a guest opens the invitation (no Google Fonts, no trackers).
- **Headers** (`vercel.json`): a strict Content-Security-Policy, no framing, no camera / microphone / location,
  `noindex`.
- **JSON text is inserted as text, never as HTML**, and only `https:`, `tel:`, `mailto:` and WhatsApp links are
  allowed (checked by `tools/check.mjs`).
- **Guest names** exist only in the link a guest receives and in the host's own browser.
- **Never committed** (`.gitignore`): the scanned draft, the WhatsApp photo, the design-reference card and the
  finalized drafts in `reference/`.

---

## Testing

| Layer | Runs with | What |
|---|---|---|
| JSON | `node tools/check.mjs` | Structure, both languages, dates and weekdays, links, files, theme values, contrast |
| Unit and static | `npm run test:unit` | 57 tests: the check tool, sync, calendar file, page sizes, headers, images |
| Browser | `npm test` (Playwright) | About 1,000 runs on Android, iPhone, iPad and desktop Chrome, Firefox and Safari, from 320 px wide; live JSON changes, broken JSON, JavaScript off, accessibility (axe), screenshot comparisons |
| HTML | `npm run validate` | `html-validate` on the three pages |
| Real phones | a person | [plans/real-device-checklist.md](plans/real-device-checklist.md) |

A few timing-sensitive tests can fail under heavy load; re-run them alone (see
[AUDIT-GUIDE.md](AUDIT-GUIDE.md#106-known-flaky-tests)).

---

## Project layout

```
site/                  what gets published
  index.html           the invitation
  card.html            the printable card
  host.html            the family tool
  config/              site-content.json, site-theme.json and their schemas
  assets/              fonts, icons, pictures
tools/                 check, sync, images, PDFs, screenshots, compare, production check, dev server
  templates/og.html    the link-preview picture's template
tests/                 unit tests (node --test) and browser tests (Playwright)
docs/                  user guide, publishing, safe updates, good to know, AI prompts
plans/                 one plan per batch of work, the progress log, the real-device checklist
.github/workflows/     Sync (browser-only editing) and GitHub Pages publishing
reference/             the untouched original card template
ai-agent-rules.md      rules for AI agents (CLAUDE.md, AGENTS.md, GEMINI.md point here)
vercel.json            Vercel settings: folder to serve, headers, caching
```

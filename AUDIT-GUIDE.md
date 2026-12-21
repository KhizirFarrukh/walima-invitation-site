# Audit guide: Valima invitation site

**For:** a code and project auditor reviewing this repository.

> **AI agents:** read [ai-agent-rules.md](ai-agent-rules.md) first.

**Purpose.** This guide explains:
- what the project is;
- how it is built, how data flows and how it is deployed;
- how each claim it makes can be checked;
- where the known gaps are.

Every statement here points to a file, a command or a test ID, so it can be verified rather than taken on trust.

**State described.** The live site as of 21 December 2026 (`main` = `green`, tag `blue-2026-12-21`): the JSON
template (plan 18) and the final printed card (plan 19). The version before them is tagged `blue-2026-12-13`.

---

## Contents

1. [What the project is](#1-what-the-project-is)
2. [Verify it in ten minutes](#2-verify-it-in-ten-minutes)
3. [Repository map](#3-repository-map)
4. [Architecture](#4-architecture)
5. [One source of truth: the two JSON files and the sync tools](#5-one-source-of-truth-the-two-json-files-and-the-sync-tools)
6. [The three pages, feature by feature](#6-the-three-pages-feature-by-feature)
7. [Security and privacy](#7-security-and-privacy)
8. [Accessibility](#8-accessibility)
9. [Performance and budgets](#9-performance-and-budgets)
10. [Testing](#10-testing)
11. [Build, deploy and release workflow](#11-build-deploy-and-release-workflow)
12. [Confirmed content decisions](#12-confirmed-content-decisions)
13. [Known limitations and open items](#13-known-limitations-and-open-items)
14. [Audit checklist](#14-audit-checklist)
15. [Where the history is](#15-where-the-history-is)

---

## 1. What the project is

A wedding-reception (Valima) invitation for **Huzaifa Farrukh & Anabia Salman**.

**The event.**

| | |
|---|---|
| Date | 17 January, 2027 (Sunday) |
| Gathering | 22:00 Pakistan Standard Time (UTC+5, no daylight saving) |
| Dinner | 22:30 |
| Venue | Grand Palace, Shahrah-e-Faisal, Karachi |
| End time | None, by decision (§12) |

**Deliverables.**

| Deliverable | File | Audience |
|---|---|---|
| The invitation site | `site/index.html` | Guests, opened from a WhatsApp link. English by default, Urdu on a switch. Dark theme by default, light on a switch. |
| The printable card | `site/card.html` | An Urdu card (4:5, 8 × 10 in, laid out like the printed card) for the printing press or a home printer. It can be personalised with a guest's name. |
| The host tool | `site/host.html` | The family, to make personal links and WhatsApp messages and to print one card per guest. |
| A standalone card template | `Walima Invitation Card.html` (repository root) | A self-contained file of the card for local use. It is **not deployed**. |
| Calendar file | `site/walima-huzaifa-anabia.ics` | Generated. Three reminders. |
| Images | `site/assets/*` | Generated from the real pages: the card picture, preview, link preview and icons. |

**Live address:** https://walima-huzaifa-2027.vercel.app/. Hosted on Vercel; a push to `main` deploys it (§11).

**Non-goals.** There is no backend, no database, no accounts, no analytics and no third-party scripts. RSVP is off by
configuration (`features.rsvp`). Guests reply by WhatsApp only if a contact is configured, and none is now
(`features.contact.enabled: false` in `site/config/site-theme.json`, and `contacts` is empty).

---

## 2. Verify it in ten minutes

**Requirements.** Node 20 or newer (CI uses 22). Python with PyMuPDF only for the optional PDF probe.

```bash
npm ci
npx playwright install            # browsers for the end-to-end suite
node tools/check.mjs              # 0. the two JSON files: structure, both languages, dates, links, files, contrast
npm run sync:check                # 1. every page matches the JSON files (exit 1 if stale)
npm run test:unit                 # 2. 57 unit tests: check tool, sync, calendar file, budgets, dates, single source
npm run validate                  # 3. html-validate on the three pages
npm test                          # 4. full browser matrix (about 5 minutes on a laptop)
npm run verify:prod               # 5. checks the LIVE site: headers, private files absent, envelope opens
```

`npm run check` runs steps 0 to 4 in order.

**Expected results at the time of writing.**

| Command | Expected |
|---|---|
| `check.mjs` | "Check passed with 1 warning(s)" (the accepted dark-mode contrast note, §9) |
| `sync:check` | "everything already up to date" |
| `test:unit` | 57 pass, 0 fail |
| `validate` | no errors |
| `npm test` | 844 passed, 202 skipped, 0 failed (on a busy machine, re-run the load-sensitive tests of §10.6 with `--last-failed --workers=2` before treating a failure as real) |
| `verify:prod` | "all checks passed" |

The 202 skipped runs are by design. Some tests run only in the engines they measure, for example pixel measurement
in Chromium. Some projects run only the `@layout` tests (§10.2). A skip is always explicit: `test.skip(…, 'reason')`
with a reason.

**Reports and evidence.**
- Playwright HTML report: `artifacts/report/`.
- Failure traces and screenshots: `artifacts/test-results/`.
- `artifacts/` is git-ignored.

---

## 3. Repository map

```
site/config/site-content.json   THE single source of every text and fact, as {en, ur} pairs (names, date, venue, hosts…)
site/config/site-theme.json     every look value {value, change_request, used_for}, sections, buttons, feature switches
site/config/schemas/            JSON Schemas (draft 2020-12) for editor hints; the real check is tools/check.mjs
tools/
  check.mjs              validates both JSON files and the pages' bindings (built-in Node only); exit 0/1
  sync-static.mjs        writes the JSON values into the pages' marked places and the .ics (built-in Node only)
  sync.mjs               sync-static + the QR codes drawn into the pages (uses the qrcode package)
  lib/content.mjs        the one JSON reader: loads, expands {placeholders}, derives links/titles, theme CSS
  lib/html-scan.mjs      a small HTML scanner used for format-preserving edits (no dependencies)
  lib/ics.mjs            RFC 5545 calendar writer (CRLF, 75-octet folding, escaping, alarms)
  lib/links.mjs          Google / Outlook / Office 365 calendar links, Google / Apple maps links
  lib/qr-svg.mjs         QR code → SVG (smallest version that fits, strongest error correction at that version)
  fonts.css              @font-face rules for the self-hosted fonts, copied into each page between markers
  fetch-fonts.mjs        downloads the woff2 subsets once (OFL fonts) and writes fonts.css
  make-images.mjs        renders the card picture, preview, link-preview image and icons from the real pages
  templates/og.html      the 1200 × 630 link-preview layout (bound to the JSON like the pages)
  print-pdf.mjs          print PDFs: 8 × 10 in, A4, A5, Letter with trim marks, and the root template (8 × 8 in)
  check-card-fit.mjs     box-based card layout check (overflow, overlap, frame)
  check-card-ink.mjs     pixel-based card check: measured clear space between the inked letters of each line
  compare-sites.mjs      side-by-side screenshots and pixel diff of two addresses (BLUE vs GREEN)
  serve.mjs              local static server with the PRODUCTION headers from vercel.json (tests run under the real CSP)
  verify-prod.mjs        post-deploy check of the live site (or a protected preview with --share)
  lighthouse.mjs         Lighthouse, median of 3 runs, budgets enforced for the invitation page
  shots.mjs              screenshots for visual review (not a test)
site/                    EVERYTHING that is deployed (and nothing else, see §11)
  index.html  card.html  host.html  config/  walima-huzaifa-anabia.ics  robots.txt  assets/
tests/
  unit/*.test.mjs        node:test, no browser
  e2e/*.spec.mjs         Playwright: site, card, host tool, QR, live JSON (config.spec), visual baselines
  e2e/visual.spec.mjs-snapshots/   committed screenshot baselines
  lib/qr-decode.mjs      two independent QR decoders (jsQR and ZXing)
  lib/pdf_probe.py       inspects generated PDFs (page sizes, embedded fonts, page renders)
docs/                    user guide, publishing guide, safe updates (blue-green), good to know, ai-prompts.json
plans/                   the specification: brief, research, design system, architecture, copy, test strategy,
                         work plan, change plans 11–18, progress log, real-device checklist
reference/original-card-template.html   the first card template, kept for reference (not deployed)
.github/workflows/sync.yml              runs the sync when a JSON file is edited on github.com (any branch)
.github/workflows/pages.yml             publishes site/ to GitHub Pages, only if Pages is turned on
ai-agent-rules.md  CLAUDE.md  AGENTS.md  GEMINI.md  .github/copilot-instructions.md   rules for AI agents + pointers
vercel.json  .vercelignore              hosting config: output directory, headers, upload allow-list
```

**Runtime dependencies: none.** The pages are plain HTML, CSS and JavaScript with no framework and no bundler.
`tools/check.mjs`, `tools/sync-static.mjs` and `tools/serve.mjs` use only built-in Node modules (SY-10). All
packages in `package.json` are dev dependencies used for the other tools and the tests:

| Package | Used for |
|---|---|
| `@playwright/test` | browser tests, pictures, PDFs |
| `@axe-core/playwright` | accessibility tests |
| `html-validate` | HTML validation |
| `ical.js` | independent check of the calendar file |
| `jsqr`, `zxing-wasm` | QR decoding in tests |
| `qrcode` | QR generation |
| `sharp` | image work |

---

## 4. Architecture

- **Static files only.**
  - Each page is one self-contained HTML file: inline CSS in cascade layers, then an inline script.
  - Fonts and images are the only other requests, all from the same origin.
- **No build step at deploy time.**
  - The committed `site/` folder is the deployed site. Vercel's install and build commands are empty
    (`vercel.json`: `"framework": null, "installCommand": "", "outputDirectory": "site"`).
  - Generated content is produced on a developer machine (or by the GitHub Action) and committed. What is reviewed is
    exactly what is served.
- **Progressive enhancement.**
  - Without JavaScript the invitation shows all content and links; there is no envelope (IN-08).
  - A tiny boot script in `<head>` runs before first paint. It applies the saved language and theme, decides whether
    the envelope intro shows, and preloads only the fonts the first screen needs.
- **State on the client.**

  | Storage | Key | Holds |
  |---|---|---|
  | Cookie (1 year, `SameSite=Lax`, `Secure` on https) | `walima_lang` | language choice |
  | Cookie (same) | `walima_theme` | theme choice |
  | `localStorage` | `walima-opened` | the envelope has been opened (skip it next time) |
  | `localStorage` | `walima.host.*` | host tool data only (§7) |

  Nothing is sent to any server: the cookies are only read by the page's own script.
- **Runtime data.** `index.html` carries `<script type="application/json" id="site-data">` (the content, the
  theme's switches, a fingerprint of the theme values and the derived links), written by the sync tool. On load the
  page fetches `config/site-content.json` and `config/site-theme.json` with `cache: 'no-cache'`; if they differ from the
  built-in copy, the changes are applied in place (§5.3). `card.html` and `host.html` carry a smaller
  `id="event-data"` block and do not fetch. Scripts read facts from these blocks, never from literals in the code.

---

## 5. One source of truth: the two JSON files and the sync tools

**Rule.** Every text a person reads (names, family lines, hosts, date, time, venue, notes, button labels, link-preview
texts) exists once, in `site/config/site-content.json`, as an `{"en", "ur"}` pair. Every colour, size, font,
section, button and feature switch exists once, in `site/config/site-theme.json`, as `{"value", "change_request",
"used_for"}`. The config lives inside `site/` because only that folder is published and the page fetches it.

### 5.1 Binding types (in the HTML)

| Attribute | What it fills (sync-static at build time, the page script at runtime) |
|---|---|
| `data-content="key"` | the element's text (`data-content-lang="ur"` for a fixed-Urdu element; `data-content-lines` keeps line breaks) |
| `data-content-href|title|aria-label|alt|src|meta|download="key"` | that attribute (`meta` → `content=`) |
| `data-content-icon="key"` | an SVG `<use>` icon |
| `data-list="key"` + `<template>` | one copy per list item (`@` = the item; nested templates keep their own `@`) |
| `data-button` / `data-feature` / `data-section` | `data-off` when switched off in the theme file; sections also follow `order` |
| `data-qr="cal\|map\|card"` | a QR code SVG (`tools/sync.mjs` only) |
| `<!-- head:start … head:end -->`, `/* tokens:… */`, `/* theme-roles:… */`, `/* fonts:… */` | the head tags and the shared CSS regions |
| `#site-data` / `#event-data` scripts | the runtime data blocks |

**Placeholders.** `{a.b}` inside a text expands to another key in the same language (for example
`{event.date_line}`). `{guest.*}` is left for the page to fill with the guest's name. **Derived values** (calendar
and map links, the `.ics`, titles, the card QR target) come from `derive()` in `tools/lib/content.mjs`, which the
page mirrors.

### 5.2 Guarantees and how they are enforced

| Guarantee | Enforced by |
|---|---|
| Both files are valid JSON (errors with line, column and a hint), `schema_version` 1, snake_case keys | `tools/check.mjs`; SY-01, SY-03a–f |
| Every text has English and Urdu; Urdu contains Urdu letters; English contains none | `check.mjs` |
| Event facts are consistent: ISO start with offset, valid time zone, weekday matches the date in both languages, "17 January, 2027 (Sunday)" form, Urdu digits, no end time, ISO reminder durations | `check.mjs`; SY-03 |
| Links are safe: `https:`, `tel:`, `mailto:`, WhatsApp only (`javascript:`, `data:`, `file:`, `http:` rejected); `meta.site_url` is https and ends in `/` | `check.mjs` |
| Every file named in the config exists, with exact case | `check.mjs` |
| Theme values are safe (`;{}<>` rejected) and valid for their kind (colour, length, duration, font…); `var(--x)` refers to a defined value | `check.mjs` (and the page skips an invalid value with one warning: JS-03) |
| Text and background pairs meet WCAG AA in light and dark | `check.mjs` contrast table; DS-01 in the browser |
| Every binding key, icon, button, feature and section used by a page exists; unused keys are reported | `check.mjs` |
| Pages are up to date with the JSON | `npm run sync:check` (exit 1 if stale); SY-01 |
| Sync edits only marked ranges and running it twice changes nothing | SY-02, SY-05 |
| The page's copy of the JSON equals what the tools derive; the page's theme fingerprint and value kinds match the tools' | SY-04, SY-09 |
| No config text is typed by hand: every name, line, host, date, time, venue or note in the pages, the root template and `og.html` is inside a binding | **SY-06** |
| English says "Valima" / "Walay"; one English date form everywhere | SY-07, DT-01 |
| The live page picks up JSON changes, survives broken or missing JSON, ignores `_` keys, works with JavaScript off, shows no flash | JS-01…09 (`tests/e2e/config.spec.mjs`) |
| JSON text is inserted with `textContent` / attributes only, never `innerHTML` | code review; PS-03 for guest names |

### 5.3 How a content change flows

1. Edit a JSON file, either locally or on github.com (on the `green` branch first: §11).
2. Run `node tools/check.mjs`, then `npm run sync` (sync-static plus the QR codes). It writes the pages, the `.ics`
   and the QR codes, and stops with a readable message on any problem.
3. If the card's text changed, run `npm run images` to re-render the card picture, preview and link preview.
4. Run the tests, commit, and release through GREEN (§11).

**Live, without a sync.** Because the page fetches the JSON on every visit, a text, colour, section, button or list
change shows even before step 2 has run: the script compares the fetched files with the built-in copy and applies
the difference in place. What does **not** change live: fonts (they need their files and `@font-face` rules), the
starting language and theme of the boot script, the link-preview tags and the `.ics`/QR codes (these need step 2),
and the pictures (step 3).

**On github.com,** `.github/workflows/sync.yml` runs `check.mjs` and step 2 on any branch and commits as
`github-actions[bot]`. It does **not** run step 3; see §13.

---

## 6. The three pages, feature by feature

### 6.1 `site/index.html`: the invitation

| Feature | Behaviour | Tests |
|---|---|---|
| Hero and its arch (plan 17) | The bismillah, the label, the two names, date, venue, countdown and buttons inside a gold double arch.<br>• **The arch keeps its shape:** `drawArch` redraws both lines in the arch's own pixels whenever its size changes (`ResizeObserver`). The point is always 176/300 of the width tall; the straight sides run down to whatever height the content needs. Without JS the original stretched drawing remains.<br>• **Nothing touches the lines:** the side padding is the inner line's position (26/300 of the width) plus `--arch-air` (0.8 rem). Measured on the painted ink, the closest anything comes is 12.6 px, at 320–1280 px, in both languages, with the web fonts and without, and with long guest names.<br>• **One layout whatever the language or font:** each name on one line (`nowrap`, sized to the content width); the venue as name, then address; the buttons in one column of equal width; the countdown as three equal chips. Width-matched local fallbacks for Cormorant Garamond (`CG Fallback …`, `size-adjust`) keep the layout when the web font arrives late. A language switch and back gives the fresh-load layout to within 1 px.<br>• Focus moved by the page (`tabindex="-1"`: the names after the envelope, the letter section) shows no outline; real controls keep their ring. | HR-01…06, VR-02 |
| Envelope intro | On a first visit, a full-screen envelope; the page behind is `inert`. A tap on the seal opens it in about 1.7 s; Skip, Escape, or a second tap finish at once. Reduced motion: a 250 ms fade. It is skipped on later visits (`walima-opened`), forced with `?intro=1`, and replayable from the footer. | IN-01…08, MO-01, MO-03 |
| Scroll cue | Appears after the intro, about 1.3 s once the hero has settled: "Scroll down" / «نیچے اسکرول کریں» with a gold star gliding down a thread to a chevron, pinned to the bottom of the screen. Four cycles, then still. Gone at the first scroll of more than 24 px; never on `?cal` / `?map` links or a page that opens scrolled. `aria-hidden` and `pointer-events: none`, so taps pass through. | SC-01…06, MO-02 |
| Language | English by default. Switch "English / اردو" in the top bar, the envelope and the footer. Precedence: cookie → `?lang=` → English. Switches in place, section by section, with no reload; `translate="no"` and `notranslate` stop browser auto-translation. | LG-01…10, I18-01…06 |
| Theme | **Dark by default**, whatever the device setting. A sun / crescent switch; the cookie wins. Light mode is light from the top bar to the footer, including the envelope backdrop. The address-bar colour follows (`#0E3B2E` / `#FFFDF8`). Print always uses the light look. | TH-01…07 |
| Countdown and day phases | Phases come from the start time in Asia/Karachi: `upcoming` → `tomorrow` → `today` → `live` (4 h from the start) → `past`. On the day, directions lead; during and after the event the calendar actions are hidden. | CT-01…07 |
| Big timer | The countdown (label and chips) is one button, `#cd-open`. A tap, Enter or Space opens a modal `<dialog id="timer">` covering the screen: days, hours, minutes and **seconds** in large numerals with the date line. The page behind is blurred (14 px) and tinted in the theme's colour, and page scrolling is locked. Seconds tick once a second, aligned to the clock, only while it is open. A tap anywhere (the numbers included), Escape, or the hint button closes it; focus returns to the countdown. Urdu digits and right-to-left in Urdu. While the walima is on or over there is no button, and an open timer closes itself when the start time comes. | TM-01…07 |
| One date for everyone | No time-zone conversion is shown (a local event), so every visitor sees "17 January, 2027 (Sunday)". | CT-07, DT-01 |
| Add to calendar | Chooses an action by platform (§6.4). Three reminders: 1 day, 1 hour, at start. | CA-01…17 |
| Maps | Google directions to the venue coordinates; Apple Maps only on Apple devices; phones open maps in the same tab. | MP-01…05 |
| QR codes | Calendar and map codes; behind a toggle on phones. | QR-01…03, QR-06 |
| Personalisation | `?to=<name>&s=<m\|f\|mm\|x>` addresses the envelope, hero and letter. Details in §7.3. | PS-01…05 |
| Share | One tap copies the plain link (toast "Link copied") and opens the native share menu with the title, a short message and the link. The copy starts first: a page cannot write to the clipboard once the menu has the focus. Without a share menu, only the copy. | SH-01, SH-02 |
| Letter vines | The two gold vines beside the letter grow when they come into view: the stem draws itself from the root (2 s), each branch starts as the stem passes it, every leaf unfurls from its own base on the stem, and the buds open last. Once per page view, about 2.6 s, then still and identical to the drawing. Without JS, with reduced motion and in print they are simply whole (a plain `<use href="#vine">`, or the waiting state overridden by `@media print`). | VN-01…03, PF-01 |
| Card section | Only the tilted card preview and one row of three buttons. English: print, save, share from the left; Urdu mirrored. The section heading is kept for screen readers only.<br>• **PDF** (small, square): printer icon with a "PDF" caption, opening `card.html` (view full size, print or save as PDF); accessible name and tooltip "View or print the full card" / «مکمل کارڈ دیکھیں یا پرنٹ کریں».<br>• **Save card image** / «کارڈ کی تصویر محفوظ کریں» (big, gold): downloads the JPEG.<br>• **Share** / «بھیجیں» (**turned off since 12 December 2026**: the button has `hidden`, and SH-04/SH-05 skip; remove `hidden` to bring it back) (plan 16; small, square; accessible name "Share the card picture"): shares the JPEG **file alone**, with no link or text, so WhatsApp and other chats receive a picture. The file is fetched at low priority when the section is about a screen away, because Safari opens the share menu only shortly after a tap. No file sharing (Firefox on a computer): the picture goes on the clipboard as PNG with the toast "Card image copied, paste it into a chat". Clipboard refused: download, with the toast "Card image saved". Safari refusing a late tap: "Card ready, tap Share again".<br>• All three stay on one row from 320 px; the label never wraps. Smaller sizes below 480 px and 340 px.<br>• The preview loads with the page (`fetchpriority="low"`, not lazy). Until it arrives, the frame shows a 24 px blurred copy of the card inlined as a `data:` URL (about 200 bytes), written by `npm run images`. | CP-01 (with SH-06), SH-04, SH-05, PF-03, SY-08 |
| Layout | No horizontal overflow from 320 to 1440 px; 44 px minimum touch targets; a bottom "dock" on phones only in the middle of the page (solid, no backdrop blur); layout shift ≤ 0.02. | LY-01…07, PF-02 |

### 6.2 `site/card.html`: the printable card

- **Static by decision.** The same Urdu card in every site language and theme (LG-10, VR-01).
- **Layout.** All sizes are in card units: `--u` = 1% of the card width. The card is identical at any screen width
  and in print.
- **Paper.** A selector offers 8 × 10 in (print shop, the default; value `card`, `square` still accepted) or A4 / A5 / Letter with trim marks. The choice is remembered, and
  `?paper=` wins (CD-06). Print waits for the Urdu fonts to load (CD-12).
- **Personalisation.** `?to=` writes the guest's name on the greeting line; a long name is shrunk to fit (CD-04, CD-05).
- **Batch printing.** `?batch=` prints one page per guest; it is created by the host tool (CD-08, PR-07).
- **Edit mode.** `?edit` makes the card editable and saves a clean HTML copy (CD-07).
- **Typography.** Measured from pixels, not boxes:
  - **CD-14:** every pair of lines keeps at least 0.5 card units (about 1 mm in print) of clear space between their
    inked letters, at desktop and phone size, with a blank and a long guest name.
  - **CD-15:** the gold names are painted whole. Gradient text is clipped to its box; a cut-off tail of «خ» shipped
    once and is now tested.
  - **Even word spacing (plan 15).** After the fonts load, a script measures each pair of neighbouring words on a
    canvas in their own font. It gives the second word the smallest margin (in `em`) that meets three conditions:
    clear ink between the words (0.3 em, diagonals included), an even mean gap over the letter body, and the words'
    columns apart (so a leaning «ش» never seems to touch the word before).
    - Without JavaScript the plain spaces remain.
    - Edit mode removes the margins; "Save HTML" saves plain spaces.
    - **CD-16** checks the result independently, on screenshots at 2× density in Chromium and WebKit. Every gap must
      have 0.18–0.66 em of clear ink and the middle 80 % must lie within 0.2 em.
    - Report: `node tools/check-card-spacing.mjs [url]`. It prints `column/clear` for each pair, in em.
  - **CD-17:** «باسمہٖ تعالیٰ» sits midway between the frame's inner line and the greeting. The two gaps may differ
    by at most 0.3u on desktop and 0.5u on phones, where marks shift by a pixel.
  - **CD-18:** «بتقریب ولیمہ مسنونہ» stands on one baseline.
  - **CD-19:** the times read «۱۰:۰۰ بجے شب». The colon is an inline span, smaller and lighter than the Urdu zero
    «۰». It is inline because an inline-block reversed the digits. The site's Urdu times get the same span at
    runtime.
- **The card's QR code.** A small corner code (version ≤ 3) to the venue map (QR-01, QR-07, QR-08).

### 6.3 `site/host.html`: the host tool

- **No secrets.** A client-only page: everything happens in the browser, and lists are kept in that browser's
  `localStorage` under `walima.host.*`.
- **Single invite.** Name, salutation, language and phone produce the personal link and a WhatsApp message
  (HO-01, HO-02).
- **Bulk list.** Pasted lines `name | phone | salutation | language`; per-guest WhatsApp links and "sent" ticks that
  survive a reload (HO-03, HO-04).
- **CSV export.** UTF-8 with a BOM, cells guarded against spreadsheet formulas (HO-05).
- **"Print all cards".** Opens the card page in batch mode (HO-06).
- **Placeholder warning.** Shown while the site address is a placeholder (HO-07).
- **Touch targets.** At least 44 × 44 px (HO-08).

The page is deployed at a public address but is `noindex`. It holds no data of its own; whoever opens it starts with
an empty list. See §13 on access.

### 6.4 Calendar behaviour by platform (CA-10…17)

| Platform | What happens |
|---|---|
| iPhone Safari | The `.ics` opens in place (Calendar preview with "Add All"). |
| Android | The phone-calendar file downloads, with help text, plus a Google Calendar alternative. |
| iPhone Chrome or Firefox | Guidance with "copy link" and Google (iOS hands `.ics` to no one there). |
| In-app browsers (WhatsApp, Instagram…) | A dismissable banner, and "open in your browser" guidance. |
| Desktop | Google → Outlook.com → Microsoft 365 → `.ics`. |
| `?cal` (the calendar QR) | Skips the intro, cleans the address, runs the platform action once (no repeat on reload). |

The `.ics` (CA-01…06):
- one `VEVENT` with `DTSTART:20270117T170000Z` (22:00 in Karachi) and no `DTEND`;
- three `DISPLAY` alarms: `-P1D`, `-PT1H`, `PT0S`;
- `METHOD:PUBLISH`, and no `ORGANIZER`;
- CRLF line endings, folding at 75 octets that keeps UTF-8 characters whole, and RFC 5545 text escaping;
- it is parsed back with `ical.js` in the tests.

---

## 7. Security and privacy

### 7.1 Response headers (`vercel.json`; served identically by `tools/serve.mjs` so tests run under them)

| Header | Value |
|---|---|
| Content-Security-Policy | `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` |
| X-Frame-Options | `DENY` |
| X-Content-Type-Options | `nosniff` |
| Referrer-Policy | `strict-origin-when-cross-origin` |
| Permissions-Policy | `camera=(), microphone=(), geolocation=(), payment=(), usb=()` |
| X-Robots-Tag | `noindex, nofollow` (also in `<meta name="robots">`; `robots.txt` does not block crawling, so the noindex is seen) |
| `.ics` | `Content-Type: text/calendar; charset=utf-8`, `Cache-Control: max-age=0, must-revalidate` |
| `/assets/fonts/*` (plan 16) | `Cache-Control: public, max-age=31536000, immutable`. The font files never change. **If a font file is ever replaced, give it a new file name**, or returning guests keep the old one for a year. |
| other `/assets/*` (plan 16) | `Cache-Control: public, max-age=3600, stale-while-revalidate=86400`: the card picture, preview, link preview and icons. After a card change, a guest who loaded the page within the last hour may see the old picture until the hour is up. |
| `/config/*` (plan 18) | `Cache-Control: public, max-age=0, must-revalidate`: the JSON files are re-checked on every visit (and fetched with `cache: 'no-cache'`). |
| pages | Vercel's default `max-age=0, must-revalidate`, so wording changes show at once. SY-08 checks all of these. |

**On `'unsafe-inline'`.** The pages are single self-contained files with inline `<script>` and `<style>`, by design:
one file per page, no build step, readable source. There is no user-generated HTML. Every guest-supplied value is
written with `textContent` (PS-03). Nonces or hashes would need a build step or server.

`connect-src 'self'` and `form-action 'none'` mean the page cannot send data anywhere. **ST-04** asserts that no request
leaves the site's origin; the fonts are self-hosted.

### 7.2 What is never deployed or committed

**Private source documents** stay on the owner's computer only. `.gitignore` lists:
- `Scanned-Invitation.pdf`
- `WhatsApp Image *.jpeg`
- `design-reference-ONLY-*`, another family's card, used only as a style reference
- `reference/finalized-draft-*`
- `invitation_card.jpeg`, the photo of the final printed card

**Deployment upload.** `.vercelignore` is an **allow-list**: `/*`, then `!/site`, `!/vercel.json`. The CLI uploads only
the site.

**Checking it live.** `npm run verify:prod` requests these paths and expects 404: `/Scanned-Invitation.pdf`, `/package.json`,
`/plans/…`, `/README.md`, `/ai-agent-rules.md`, `/docs/…`, `/prompts/…`, `/tools/…`, `/.env.local`, `/.git/config`. It also
checks that `/config/site-content.json` and `/config/site-theme.json` are served as JSON and re-checked on every visit.

### 7.3 Guest names (the only personal data)

- **Where the name lives.** The name is in the guest's own link (`?to=`). It is never stored by the site and never
  sent anywhere.
- **Cleaning** (`cleanName()` in `index.html`):
  - NFC normalisation;
  - control and bidi-override characters removed (the zero-width non-joiner, used in Urdu, is kept);
  - whitespace collapsed;
  - cut at 60 characters (PS-04).
- **Output is text only.** It is never inserted as HTML; hostile input stays plain text (PS-03).
- **The guest's name never travels on.** Share links, the link preview, the calendar entry and outbound links never
  carry the name. The referrer is trimmed to the origin (PS-01, PS-05).

### 7.4 Things an auditor may flag, with the reasoning

- **`host.html` is publicly reachable.** It is a convenience tool with no stored data and no privileged actions. It
  only builds links from what the user types. See §13.
- **Cookies are first-party preferences only** (language and theme). No consent banner is used; they are strictly
  functional.

---

## 8. Accessibility

| Area | What is in place | Tests |
|---|---|---|
| Automated audit | axe, no serious or critical issues: the envelope, the open page and the open big timer, in both languages and both themes | A11Y-01, TH-03, TM-07 |
| Keyboard | Logical order, every stop visibly focused, the envelope keeps focus inside, the calendar sheet traps focus and returns it; the big timer opens with Enter or Space, keeps focus on its one control and returns it on close | A11Y-02, IN-03, CA-17, TM-04 |
| Structure | Landmarks, one `h1`, heading outline, skip link | A11Y-03 |
| Names | Every control has an accessible name; a reading-order review copy is saved | A11Y-05 |
| Contrast | Measured against the actual pixels behind each text role, in both languages and both themes: ≥ 4.5:1, or ≥ 3:1 for large text | DS-01 |
| Forced colours | The names and the focus ring stay visible in Windows High Contrast | A11Y-04 |
| Motion | `prefers-reduced-motion` honoured: no envelope movement, no scroll-cue travel, no cascade, no vine growth, no timer movement; only short fades | IN-04, LG-07, SC-04, VN-02 |
| Touch | Targets ≥ 44 × 44 px | LY-03, HO-08 |
| Language | `lang` and `dir` set per section during the progressive switch; mixed-direction runs isolated | I18-05 |

**Not automated:** a real screen-reader pass (VoiceOver, TalkBack). Listed in `plans/real-device-checklist.md`.

---

## 9. Performance and budgets

**Payload budget (brief G7):** the invitation page's HTML + CSS + JS ≤ 165 KB uncompressed (fonts and images
excluded, and the start-up JSON copy counted separately), the start-up JSON copy (`#site-data`) ≤ 24 KB, the whole
invitation page ≤ 55 KB gzipped; the card page ≤ 70 KB.
- ST-03 enforces all of them. The raw count excludes the synced `@font-face` block (font declarations) and the generated
  inline QR SVGs, which are pictures. The icon sprite is still counted.
- **Changed in plan 14 (11 December 2026):** the raw limit was 130 KB. The big timer, the growing vines and the card
  buttons (requested after the brief) brought the page to about 140 KB, much of it comments and Urdu text (two bytes
  a letter in UTF-8). The code is kept readable rather than minified, since there is no build step, and the gzip
  limit was added because that is what travels: about 40 KB, up from 36.5 KB.
- **Changed in plan 16:** 145 → 150 KB raw for the card Share button and its fallbacks (about 4 KB). Gzipped: 40.7 KB,
  still within 42 KB.
- **Changed in plan 17:** gzipped 42 → 43 KB for the width-matched fallback `@font-face` rules (about 1.6 KB raw;
  that block counts toward the gzip limit).
- **Changed in plan 18 (13 December 2026, the JSON template):** 150 → 165 KB raw, 43 → 55 KB gzipped, plus the new
  24 KB limit on the start-up copy. The page now carries the code that fills it from the JSON (lists, both
  languages, switches, checking theme values: about 10 KB) and a copy of the texts in both languages, so it never
  waits for the network and still works if the files cannot be fetched. Measured: code 160.3 KB, start-up copy
  19.3 KB, gzipped 52.4 KB (the live 11 December page: 42.5 KB). The owner's earlier limit was raised for this
  (ai-agent-rules.md S7).

**Accepted contrast exception.** Dark mode's `band_accent` gold is 4.35:1 against the brightest spot of the arch glow
(top centre) and 7–8.7:1 on the rest of the arch; it is the live look and is kept, with a `_contrast_note` in
`site-theme.json`. `check.mjs` reports it as its one warning.

**Slow connections (plan 16).** On 11 December 2026 the owner saw an empty card preview and a slow page on a desktop
on a slow connection. `curl` from that machine got 6–12 KB/s from the Vercel edge, so the 209 KB Gulzar font alone
took over 30 s. The site added two delays, both now fixed:
- the preview was `loading="lazy"`, so it was only requested near the screen;
- every asset was re-checked with the server on every visit (Vercel's default `max-age=0`). Fonts are now cached for
  a year and pictures for an hour (§7.1).

Checked live after the deploy (commit 7576035): fonts answer `max-age=31536000, immutable`, pictures `max-age=3600,
stale-while-revalidate=86400`, pages and the `.ics` `max-age=0, must-revalidate`; the live Share button hands a
311 KB JPEG to the share menu with no console errors; `verify:prod` passes.

Still open: the Urdu font files are large (Nastaliq 239 KB, Gulzar 209 KB). Subsetting them to the letters Urdu
needs would cut a first visit on a slow connection; it needs `fonttools` and a check that every guest name still
renders (§13 L8).

**Images:** sizes and byte budgets per asset (AS-01…04). The link preview is under 250 KB.

**Fonts:**
- self-hosted woff2 subsets with `unicode-range`, so a browser fetches only what its text needs;
- `font-display: swap`, with width-matched local stand-ins for Cormorant Garamond (plan 17): Georgia, Palatino
  Linotype, Times New Roman, Iowan Old Style and Noto Serif, scaled with `size-adjust` to Cormorant's width
  (measured for the Windows fonts, estimated for the Apple and Android ones). The hero keeps its layout when the web
  font arrives;
- the boot script preloads only the first screen's faces.

**Motion:**
- only `transform`, `opacity`, stroke offset and background position animate (MO-01, SC-06, VN-01). One known
  exception to "compositor only": the vine leaves are SVG parts, whose transforms Chrome does not move on the GPU, so
  each frame of the 2.6 s growth lays out the small vine drawing. Measured on a 6× slowed phone: about 0.4 ms a
  frame, no frame over 17 ms; PF-01 keeps it under budget;
- nothing loops once the page is open (MO-02);
- no task over 100 ms while the envelope opens on a 4× throttled CPU (MO-03).

**Scrolling (plan 14, measured with `artifacts/perf/*.mjs`, git-ignored):**
- After the entrance animations, a full scroll causes no repaint in Chrome; the work left is the sections settling
  as they reveal.
- Fixed:
  - the dock wrote its height to a custom property on `<html>` each time it appeared or hid, restyling and laying
    out the whole page mid-scroll. It now toggles `.dock-on` on `<html>`, and the height is measured once into
    `--dock-space` (PF-02);
  - the dock's `backdrop-filter: blur(12px)`, redrawn every frame on phones, is gone; the dock is 97 % opaque;
  - reveals start as soon as an edge is on screen, move 10 px instead of 18 px, last 450 ms instead of 650 ms, and
    a section already passed is shown at once;
  - the hero names get their own layer only while the gold sweep runs, so it no longer repaints the whole page.
- Result, same scroll on a 4× slowed phone profile: style work 181 ms → about 60 ms, main-thread time 499 ms → about
  330 ms, layouts unchanged at about 10 small ones (PF-01 guards it).
- Not changeable in a test: how smooth it feels on a given phone. The real-device checklist covers it.

**Language switch:** the new language is on screen within 400 ms on a 4× slowed phone, with no task over 450 ms
(LG-06).

**Lighthouse (`npm run lighthouse`, median of 3, mobile profile):**

| Metric | Target | Last measured |
|---|---|---|
| Accessibility | ≥ 95 | 100 |
| Best Practices | ≥ 95 | 100 |
| CLS | ≤ 0.02 | 0 |
| LCP | ≤ 2.0 s | 2.7 s |
| Performance | ≥ 90 | about 71–76 |

Performance and LCP are **below target**; see §13 for the cause and the options.

---

## 10. Testing

### 10.1 Layers

| Layer | Runner | Files | Count |
|---|---|---|---|
| JSON check | `node tools/check.mjs` | `site/config/*.json` and the pages' bindings | structure, languages, dates, links, files, theme values, contrast |
| Unit and static | `node --test` | `tests/unit/*.test.mjs` | 57 |
| End-to-end | Playwright | `tests/e2e/*.spec.mjs` | 1,046 runs across projects (844 executed, 202 skipped by design) |
| Visual baselines | Playwright `toHaveScreenshot` | `tests/e2e/visual.spec.mjs` | the card; the hero and programme in English light and Urdu dark |
| PDF probe (optional) | Python + PyMuPDF | `tests/lib/pdf_probe.py` | page sizes, embedded fonts and page renders of the print PDFs; used by the PR-* and QR-04 print tests |
| Real devices | a person | `plans/real-device-checklist.md` | RD-01…24 |

### 10.2 Browser projects (`playwright.config.mjs`)

| Project | Device | Scope |
|---|---|---|
| `android-chrome` | Pixel 7, 412 × 915 | full |
| `android-small` | Galaxy S9+, 360 × 740 | full |
| `android-tiny` | 320 × 640 | `@layout` only |
| `iphone` | iPhone 15 (WebKit) | full |
| `iphone-se` | iPhone SE | `@layout` only |
| `ipad` | iPad Pro 11 | `@layout` only |
| `desktop-chrome` / `desktop-firefox` / `desktop-safari` | 1280 × 860 | full |
| `desktop-edge` | installed Edge, if present | layout, language, calendar, maps, share, axe, card basics |

All tests run with locale `en-GB` and time zone `Asia/Karachi`. The local server sends the production headers, so
every test runs under the real CSP.

### 10.3 Test inventory by area (IDs match `plans/08-testing-strategy.md` and the change plans)

| Area | Test IDs |
|---|---|
| Smoke, layout | ST-04, ST-05, CA-07, LY-01, LY-01b, LY-02…07 |
| Hero arch | HR-01…06 |
| Envelope | IN-01…08 |
| Motion | MO-01…04 |
| Language | I18-01…06, LG-01…10 |
| Personalisation | PS-01…05 |
| Countdown and date | CT-01…07 |
| Calendar | CA-01…17 (the file in unit tests, behaviour in e2e) |
| Maps | MP-01…06 |
| QR | QR-01…08 (two independent decoders, several pixel densities, a worn-print simulation) |
| Share and contact | SH-01, SH-02, SH-04, SH-05, CO-01…03 |
| Design | DS-01 (contrast), DS-02 (gold names whole; also shared-token identity in unit tests) |
| Scroll cue | SC-01…06 |
| Card section | CP-01 (with SH-06), PF-03 |
| Big timer | TM-01…07 |
| Vines and scrolling | VN-01…03, PF-01, PF-02 |
| Theme | TH-01…07 |
| Accessibility | A11Y-01…05 |
| Card | CD-01…19, PR-00…07, PR-root |
| Host tool | HO-01…08 |
| Config, check tool and sync | SY-01…11, DT-01 |
| Live JSON in the browser | JS-01…09 (same files, live changes, invalid values, broken or missing JSON, `_` keys, JavaScript off, no flash, saved choices, a sub-folder) |
| Static | ST-02, ST-03, ST-06, AS-01…06 |
| Visual | VR-01, VR-02 |

### 10.4 How to run a part

```bash
npx playwright test -g "CD-14"                          # one test, all projects
npx playwright test --project=desktop-chrome            # one engine
npx playwright test tests/e2e/card.spec.mjs             # one file
npm run test:quick                                      # android + desktop Chrome, skipping @slow
npx playwright test tests/e2e/visual.spec.mjs --update-snapshots   # re-record baselines (deliberate changes only)
node tools/check-card-ink.mjs [url] [--phone]          # the ink-clearance report for the card, any URL
node tools/check-card-spacing.mjs [url]                 # the word-spacing report for the card (column/clear, in em)
node tools/check-hero-arch.mjs [url] [widths] [query]    # the hero's clearance from the arch line, per width, language and font state
```

### 10.5 Tests that measure pixels, and why

Box geometry cannot see these problems, so these tests sample rendered pixels:
- **Overlapping Urdu letters (CD-14).** Nastaliq, Gulzar and Amiri glyphs reach far outside their line boxes.
- **Word spacing and the bismillah's place (CD-16, CD-17).** The gap a reader sees depends on the letters, not on
  the space character.
- **Clipped gradient text (CD-15, DS-02).** Each name is compared with the same text in solid ink.
- **Contrast against real backgrounds (DS-01).** Gradients and patterns sit behind the text.
- **Light and dark coverage of every section (TH-07).**
- **QR decodability (QR-02, QR-03, TH-05).**

The tests skip themselves outside the engines they are written for, so that rendering differences do not cause false
failures.

### 10.6 Known flaky tests

| Test | Why |
|---|---|
| MO-03, LG-06 | Timing under CPU throttling. Under a full parallel run on a busy machine they can miss. Run them alone before treating a failure as real. |
| I18-04 in desktop Safari (WebKit) | Waits up to 20 s for the Urdu web fonts to finish loading. Under a full parallel run WebKit has occasionally been slower than that; it passes when run alone. |
| CA-15 on the small Android profile | Reloads a page that has just started an `.ics` download; under a full parallel run the reload occasionally stalls. Passes when run alone. |
| Axe scans (TH-03, TM-07), Firefox and Safari page tests in a full parallel run | On a busy machine the axe scans can exceed the 45 s test limit on iPhone and Safari, and Firefox's software compositor can crash ("RenderCompositorSWGL failed mapping default framebuffer"). In the plan-15 run, 17 tests failed this way, and all 17 passed when re-run with two workers. |
| PF-01 | Its main-thread budgets (style and layout milliseconds) are generous, but they are time measurements and depend on machine load. |
| All others | Deterministic, with a fixed clock where time matters. |

---

## 11. Build, deploy and release workflow

**Hosting:**
- Vercel project `walima-huzaifa-2027`, Git-connected to `github.com/KhizirFarrukh/walima-invitation-site`;
- production branch `main`;
- the repository is **public**.

**Deploy = push to `main`.**
- Vercel serves `site/` as is: no install and no build.
- `.vercelignore` limits the upload to `site/` and `vercel.json`.

**Blue-green releases (since 13 December 2026; CRITICAL in `ai-agent-rules.md` §12).** Real setup in
[docs/SAFE-UPDATES-BLUE-GREEN.md](docs/SAFE-UPDATES-BLUE-GREEN.md).
- **BLUE** = `main` = the live address. Never pushed to directly; every BLUE version gets an annotated
  `blue-YYYY-MM-DD` tag (the first: `blue-2026-12-13` on `5c5d96e`).
- **GREEN** = branch `green`, which Vercel builds as a preview at
  `walima-huzaifa-2027-git-green-kfcmp-x-d.vercel.app`, protected by Vercel Authentication (tools reach it with a
  share link: `--share`).

**Release procedure** (one tested update per finished batch, not a trickle of partial deploys):
1. Change the content in `site/config/*.json`, or the code, on `green`.
2. Run `node tools/check.mjs`, `npm run sync`, and `npm run images` if the card or preview changed.
3. Run `npm run check` (JSON check, sync check, unit, validate, full e2e). Everything must pass.
4. Commit; push `green` (no OK needed: it only builds the private preview).
5. On the GREEN address: `node tools/verify-prod.mjs <GREEN> --share "<query>"` and
   `node tools/compare-sites.mjs <BLUE> <GREEN> --share "<query>"` (English and Urdu, light and dark, five widths).
   Many quick runs in a row can trip Vercel's firewall: the preview then answers 403 with "Vercel Security Checkpoint"
   (`X-Vercel-Mitigated: challenge`). Wait about ten minutes and run once more; it is not a fault of the site. Until
   the JSON-template batch is live, `verify:prod` on BLUE reports the two `/config/*.json` checks and the browser
   visits as failed (BLUE has no config files yet); everything else passes. (That applied to `blue-2026-12-13`;
   since `blue-2026-12-21` the live site has the config files and passes every check.)
6. With the owner's explicit yes for this promotion: fast-forward `main` to `green` and push `main`.
7. Run `npm run verify:prod` on the live address; tag the new BLUE; add a release entry to `CHANGELOG.md`.

**Editing without a computer.** Edit a JSON file on github.com (on `green`). The Sync workflow commits the synced
pages there, and Vercel builds the preview. See §13 for its limits.

**Rollback.** Vercel's Instant Rollback to the previous production deployment (Hobby: the immediately previous one),
or a revert commit on `main` back to the last `blue-*` tag. Never a force-push without the owner's permission.

**Other hosts.** `.github/workflows/pages.yml` publishes `site/` to GitHub Pages when Pages is turned on (it
skips otherwise). Steps for GitHub Pages, Cloudflare Pages and Netlify: [docs/PUBLISHING-GUIDE.md](docs/PUBLISHING-GUIDE.md).

---

## 12. Confirmed content decisions

These were confirmed by the owner. They are requirements, not oversights.

- **OCR readings are correct as written:** اجتماع (not اہتمام), فیروز, انابیہ, عزیزی (not عزیزہ). The English spellings
  in the config are correct.
- **Names:**
  - Huzaifa's grandfather in the host list is **Feroz Mehmood**: «اہلیہ فیروز محمود پلاسٹک والے» / "Mrs Feroz Mehmood
    Plastic Walay" ("Walay", not "Wale", since plan 15), corrected from "محمد / Muhammad" on 11 December 2026.
  - His paternal grandfather in the family line is Dr S. M. Siddiq Chawla (late).
  - His father is **Sheikh Muhammad Farrukh Chawla**: the hosts line reads «اہلیہ و شیخ محمد فرخ چاؤلہ» / "Mr &
    Mrs Sheikh Muhammad Farrukh Chawla", and the lineage line «فرزند شیخ محمد فرخ چاؤلہ» / "Son of Sheikh Muhammad
    Farrukh Chawla" (both as on the final printed card, 21 December 2026).
  - «چشم براہ» lists four names, as on the printed card: «اہلیہ و شہیر الحق چاؤلہ», «الطاف فیروز و برادران»,
    «اہلیہ و عطاء الرحمٰن باڑی», «خضر فرخ و برادران». English: Mr & Mrs Shaheer-ul-Haq Chawla, Altaf Feroz and
    brothers, Mr & Mrs Atta Ur Rehman Barry (owner's spelling), Khizir Farrukh and brothers.
- **Wording (plan 15):**
  - the title is «بتقریب ولیمہ مسنونہ»;
  - the times read «۱۰:۰۰ بجے شب», «۱۰:۳۰ بجے شب»;
  - the venue on the card reads «بمقام: گرینڈ پیلس»;
  - the card's QR caption is «لوکیشن کے لیے اسکین کریں»;
  - in English, **"Valima"** wherever a person reads it. The web address, file names (`walima-card.jpg`,
    `walima-huzaifa-anabia.ics`), the calendar UID and code names keep "walima", so links and QR codes already
    shared keep working. The calendar `SEQUENCE` was raised to 1 so calendars that hold the entry update its title.
    SY-07 enforces both spellings.
- **No end time.** The calendar entry gives only the start; Google and Outlook links use start = end.
- **Local event:**
  - no "Pakistan time" labels;
  - no converted local times;
  - the English date is always "17 January, 2027 (Sunday)";
  - the Urdu is «۱۷ جنوری ۲۰۲۷ء بروز اتوار», as on the printed card.
- **One note, about the bride**, worded as on the printed card: «ہماری درخواست ہے دلہن کی تصاویر و موبائل فوٹوگرافی نہ کریں» /
  "We request that you do not take photos of the bride, including on mobile phones." The punctuality note is not on
  the printed card and was removed on 21 December 2026.
- **The card:**
  - 4:5 (8 × 10 in), laid out like the final printed card: the host lists side by side, then the programme at the
    bottom (square until 21 December 2026; the root template card stays square);
  - static: never changes with language or theme;
  - its QR code is a small corner accessory, never a focal element.
- **QR codes:** the smallest version that fits (1, 2, else 3), with the strongest error correction at that version.
- **Site defaults:** English, and the dark theme.

---

## 13. Known limitations and open items

| # | Item | Impact | Status or option |
|---|---|---|---|
| L1 | Lighthouse Performance about 71–76 and LCP 2.7 s, against targets of 90 and 2.0 s. The cause is one long re-layout when the web fonts arrive (also present before the language and theme work). | A slower first paint on slow phones; no functional issue | Options: draw the envelope's two Urdu lines as SVG outlines so the first screen needs no web font, or use `font-display: optional` for the envelope only. |
| L2 | The GitHub Sync workflow does not regenerate images (`npm run images` needs browsers). The page's own live JSON update cannot change pictures either. | A text change made on github.com that affects the card would leave the card picture, preview and link preview stale until images are regenerated locally | Documented in the README; AS-06 only checks image quality, not freshness. |
| L3 | `host.html` is public (`noindex`), with no authentication. | Anyone with the address can use the link maker; no data is exposed, because lists live in each user's own browser | Acceptable for a static site; adding authentication would need a server. |
| L4 | CSP allows `'unsafe-inline'` for scripts and styles. | Weaker defence-in-depth against injected markup | Mitigated: no HTML sinks for user data (PS-03), and no third-party origins. |
| L5 | No real-device screen-reader pass yet. | Automated axe and keyboard tests only | `plans/real-device-checklist.md` RD items are for the owner. |
| L6 | MO-03, LG-06, PF-01, CA-15 (small Android) and I18-04 (WebKit) are timing-sensitive. | Rare false failures under a heavy parallel load | Re-run alone. |
| L7 | `Walima Invitation Card.html` (repository root) loads Google Fonts from Google's servers. | Only affects that standalone local file; it is not deployed | By design: it must work when opened directly from disk. |
| L8 | The Urdu web fonts are large (Noto Nastaliq Urdu 239 KB, Gulzar 209 KB, Amiri about 100 KB per weight). | On a very slow connection a first visit waits for them; text shows meanwhile in a fallback font (`font-display: swap`). Repeat visits use the year-long cache (plan 16). | Option: subset with `fonttools` to the Urdu letters plus shaping closure, and test with unusual guest names. |
| L9 | Sharing a picture depends on the browser: the system share menu for files exists on Android, iOS, iPadOS, macOS Safari and Chrome/Edge on Windows and macOS, not on Firefox for computers. | Firefox users get the picture on the clipboard (or a download) instead of a share menu | Tests stub `navigator.share`; which apps the menu offers is up to the device (real-device checklist). |

---

## 14. Audit checklist

Each line: what to check → how → expected result.

**Source of truth and consistency**
- [ ] The JSON files are valid and consistent → `node tools/check.mjs` → "Check passed" (one accepted warning, §9).
- [ ] Pages match the config → `npm run sync:check` → "everything already up to date".
- [ ] Nothing is typed by hand, and the English says "Valima" / "Walay" → `npm run test:unit` (SY-06, SY-07, DT-01)
  → pass.
- [ ] Facts are correct → read `site/config/site-content.json`. `event.starts_at` 2027-01-17T22:00:00+05:00, dinner
  22:30 in `event.schedule`, the names and hosts as in §12, no end time.
- [ ] Facts are the same in every place → open `/`, `/card.html` and `/host.html` (make one message), and the `.ics`:
  - the English date is identical everywhere;
  - the host list reads "Feroz Mehmood" / «فیروز محمود» and "Sheikh Muhammad Farrukh Chawla" / «شیخ محمد فرخ چاؤلہ»;
  - the photography note concerns the bride;
  - the times read «۱۰:۰۰ بجے شب» / "10:00 PM", and the English title says "Valima".
- [ ] Nothing in the hero touches the arch → `node tools/check-hero-arch.mjs http://localhost:4173` (with
  `npm run serve` running) → every line at least 10 px; HR-01…06 pass.
- [ ] The card's words are evenly spaced → `node tools/check-card-spacing.mjs http://localhost:4173/card.html` (with
  `npm run serve` running) → every `column/clear` pair has clear ink of at least 0.2 em. CD-16 passes.

**Security and privacy**
- [ ] Headers → `curl -sI https://walima-huzaifa-2027.vercel.app/` → the CSP and other headers as in §7.1. Add
  `assets/fonts/gulzar-400-arabic.woff2` to the address → `max-age=31536000, immutable`.
- [ ] Private files are absent → `npm run verify:prod` → all 404 checks "ok".
- [ ] No third-party requests → ST-04; or the DevTools Network panel on the live page → same origin only.
- [ ] Guest-name handling → PS-01…05 pass; try `?to=<img src=x onerror=alert(1)>` → shown as plain text.
- [ ] Private documents are not in git → `git ls-files | grep -iE "scanned|whatsapp|design-reference|finalized-draft"`
  → no output.

**Quality**
- [ ] Full suite → `npm test` → 0 failed.
- [ ] HTML validity → `npm run validate` → no errors.
- [ ] Accessibility → A11Y-01…05 and TH-03 pass; DS-01 contrast passes in both themes.
- [ ] Card print quality → `npm run pdf`, then
  `.venv/Scripts/python tests/lib/pdf_probe.py artifacts/print/walima-card-card.pdf artifacts/pdf-probe` → JSON with
  one page of 576 × 720 pt (8 × 10 in) and the Urdu fonts listed as embedded.
- [ ] Visual review → `npm run shots` → `artifacts/shots/*.png`. These include the light and dark pages, the
  envelope, the card and the host tool.

**Process**
- [ ] Every change has a plan → `plans/11-…` to `plans/18-…` describe the decisions, specifications and
  tests.
- [ ] Releases go through GREEN → `git tag --list "blue-*"`; `CHANGELOG.md` release entries; §11.
- [ ] The history is traceable → `git log --oneline`; `plans/progress-log.md` records each batch with its results.
- [ ] Generated files are committed and current → `git status` is clean after `npm run sync && npm run images`, apart
  from image re-encoding noise if the render engine version changed.

---

## 15. Where the history is

| Need | Look at |
|---|---|
| Original requirements and goals (G1…G7) | `plans/01-brief-and-requirements.md` |
| Design system (colours, type, motion rules) | `plans/03-design-system.md` |
| Architecture and the sync design | `plans/05-technical-architecture.md` |
| Copy in both languages | `plans/07-content-and-copy.md` |
| Test strategy and the full ID list | `plans/08-testing-strategy.md` |
| Language switch and dark mode (phase 9) | `plans/11-language-and-theme.md` |
| Design audit: card overlaps, alignment, capitalisation | `plans/12-design-audit.md` |
| Date wording, scroll cue, dark default and full light mode, the clipped «خ», the bride note | `plans/13-date-scroll-cue-theme.md` |
| Growing vines, smoother scrolling, the card buttons, the big timer, «شیخ» | `plans/14-vine-scroll-card-timer.md` |
| Card wording («بتقریب», «بجے», «بمقام», the QR caption), even word spacing, the bismillah, the colon, "Valima" / "Walay" | `plans/15-card-wording-and-spacing.md` |
| The card Share button, the site Share button also copying, the preview stand-in, caching | `plans/16-share-card-and-speed.md` |
| The hero arch: no focus ring, nothing touching the lines, one layout whatever the language or font | `plans/17-hero-arch-clearance.md` |
| The JSON template (two config files, live updates, check tool), the docs, blue-green releases | `plans/18-json-template-blue-green.md` |
| What changed when, with test results | `plans/progress-log.md` and `CHANGELOG.md` |
| Rules for AI agents, with the owner's session rules and their reasons | `ai-agent-rules.md` |
| Real-phone checks for a person | `plans/real-device-checklist.md` |
| Owner-facing how-to (editing, publishing, safe updates) | `README.md`, `docs/USER-GUIDE.md`, `docs/PUBLISHING-GUIDE.md`, `docs/SAFE-UPDATES-BLUE-GREEN.md` |

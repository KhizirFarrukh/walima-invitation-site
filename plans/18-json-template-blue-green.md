# Plan 18: JSON-driven template, docs for non-coders, blue-green updates

Source: `prompts/walima-site-upgrade-prompt.json` (v1.2, 13 December 2026). Goal: anyone can make this site their
own by editing two JSON files, with an AI agent for anything bigger, and publish it without help. **The site must
look and behave exactly as it does now.**

## 0. Blue-green (done before any edit)

| | |
|---|---|
| BLUE | Vercel project `walima-huzaifa-2027` (team `kfcmp-x-d`), production branch `main`, commit `5c5d96e`, https://walima-huzaifa-2027.vercel.app/ |
| BLUE check | every file in `site/` downloaded from the live address is byte-identical to `main` (42 files) |
| BLUE tag | `blue-2026-12-13` (annotated; pushed 13 December 2026) |
| GREEN | git branch `green`. Vercel builds every non-production branch as a preview with its own address (`walima-huzaifa-2027-git-green-kfcmp-x-d.vercel.app`). The project has Vercel Authentication on ("all except custom domains"), so previews need a Vercel login: guests and search engines can't open GREEN. No setting changes needed. |
| Baseline | `tools/compare-sites.mjs` screenshots BLUE and a local copy: en/ur × light/dark × 360/390/768/1024/1440, full page. Before any change: 20 of 20 identical. Screenshots in `.baseline/` (git-ignored). |

## 1. Where the JSON lives

The published folder is `site/` (`vercel.json` → `outputDirectory: "site"`). Files outside it are not online, so
the page could not fetch `config/…` from the repository root. The config therefore lives at
**`site/config/site-content.json`** and **`site/config/site-theme.json`** (schemas in `site/config/schemas/`). The
page fetches them with the relative URL `config/…`, which also works in a sub-folder (GitHub Pages).

They replace `event.config.json` (event data) and `tools/tokens.css` (design tokens); both are removed, so nothing
is kept twice.

## 2. Content file (`site-content.json`)

- `{ "en": "…", "ur": "…" }` pairs for every visible text; plain values for dates (ISO with `+05:00`), URLs,
  coordinates, file names.
- A pair may have `"optional": true` when one language intentionally has no text (for example the English
  honorific, which the site has never shown). The checker allows an empty side only there.
- **Placeholders**: `{couple.short_names}` inside a text is replaced by that key's text in the same language, so
  names and dates are typed once. `{guest.name}` / `{guest.salutation}` are filled from the personal link.
- Lists are arrays: lineage lines, hosts (groups of names), schedule, notes, contacts (empty now: none is shown).
- Head texts for link previews and search (description, share title) are single strings: a preview has one
  language. Written into the page head by the sync tool.
- Sections in page order: meta, couple, event, venue, guest, intro, banner, topbar/switches, hero, letter, hosts,
  contacts, programme, card, footer, dock, timer, calendar, messages (toasts, share text, countdown words, calendar
  help), host_tool (the WhatsApp message templates), card_page (texts printed on the card).

## 3. Theme file (`site-theme.json`)

Every value is `{ "value", "change_request", "used_for" }`. Groups: `palette` (the named colours), `colors_light`,
`colors_dark` (the colour roles: backgrounds, text, headings, accents, borders, buttons, focus ring, backdrops,
shadows; `var(--gold-200)` means "the palette colour gold_200"), `typography` (font stacks, base size, line heights,
English heading letter spacing), `shape_and_spacing` (radii, spacing scale, shadows, widths), `decor` (background
pattern and its opacity), `motion` (durations, easing), `sections` (visible, order), `buttons` (visible, style, icon,
action, label key), `features` (dark mode, language, envelope, countdown, big timer, calendar, QR codes, share
buttons, card share (off now), card download/print, dock, scroll cue, vines, reveal, in-app banner, contact,
RSVP), `feature_wishlist` (empty), `meta_settings` (browser-bar colours, search engines).

## 4. How the page uses them (index.html)

1. `tools/sync-static.mjs` (built-in Node only) writes, between marked generated regions:
   - the head tags (title, description, Open Graph, Twitter, theme-color, robots);
   - the default-language text into every `data-content` element, and list items from their `<template>`
     (so the page works with JavaScript off and shows no flash);
   - the theme CSS (palette and roles for light and dark) into each page;
   - a snapshot of both JSON files (plus links derived from them: calendar links, map links) in the head;
   - the calendar file.
2. The head boot script reads the snapshot: starting language and theme (saved choice → link → setting), envelope
   on/off. For a language other than the baked one, it fills each text as the page is parsed, so Urdu visitors see
   Urdu from the first frame, as now.
3. The main script renders all texts and lists for the current language from the snapshot, applies sections,
   buttons and features, then fetches both JSON files with `cache: 'no-cache'`. If they differ from the snapshot
   (edited and published without the sync), it renders again and applies valid theme values as CSS custom
   properties (invalid ones: a console warning, CSS default kept). If a file fails to load or parse: one clear console
   error, the baked text stays.
4. The language switch sets `lang`/`dir` per block and re-renders that block's texts from the pairs (same
   progressive order as now). The `data-lang` pairs and the JS `dict` are removed.
5. Text goes in with `textContent` only; links must be https/tel/mailto/WhatsApp.

Not live from JSON (documented): fonts, new sections, layout, `change_request` fields; QR codes, card picture and
link-preview image (need `npm run sync` / `npm run images`, done by the GitHub Sync action for QR codes).

**card.html** is static by decision (11 December 2026: the card never changes with language or theme): its texts
come from the same JSON, baked in Urdu by the sync tool. **host.html** (family tool): message templates and
salutations come from the JSON; its own English-only screen labels stay in the page (no Urdu exists to pair).

## 5. Tools

- `tools/sync-static.mjs`: section 4.1; idempotent; prints a summary. `npm run sync` = sync-static + QR codes.
- `tools/check.mjs`: JSON syntax (file, line, column, hint), pairs filled, keys used/unknown, CSS values valid, dates,
  URLs, phone numbers, files exist (exact case), contrast WCAG AA in both modes. Exit 0/1.
- `tools/compare-sites.mjs`: side-by-side screenshots and pixel diff of two addresses (BLUE vs GREEN).
- `tools/lib/content.mjs` is the one reader of the two JSON files for every tool (sync, images, PDFs, production
  check). (The first idea, a `tools/lib/config.mjs` that kept the old `cfg` shape, was dropped during the work.)

## 6. Docs

README (front door), `ai-agent-rules.md` (+ `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `.github/copilot-instructions.md`
pointers), `CHANGELOG.md`, `docs/USER-GUIDE.md`, `docs/PUBLISHING-GUIDE.md` (GitHub Pages, Vercel, Cloudflare Pages,
Netlify Drop + Git, checked against current official docs), `docs/SAFE-UPDATES-BLUE-GREEN.md`, `docs/GOOD-TO-KNOW.md`,
`docs/ai-prompts.json`. `VERCEL-SETUP-GUIDE.md` stays (the owner asked for it; it is a general Vercel walk-through) with a pointer to the
publishing guide at the top.

## 7. Tests

- Unit: config/sync tests move to the new files; new tests for check.mjs, sync-static idempotence, placeholders,
  no `data-lang` / `dict` left, every `data-content` key exists.
- E2E: the language tests use the rendered text instead of `data-lang` spans; new tests for runtime JSON (an edited
  value appears, a broken JSON keeps the fallback with one error), JavaScript off, sub-folder serving, saved choices.
- Visual: `compare-sites.mjs` BLUE vs local, then BLUE vs GREEN: 20 of 20 identical is the target.
- Full suite, sync idempotence, docs commands followed literally.

## 8. Release

GREEN only. Push the `green` branch and the BLUE tag (no OK needed, owner 13 December 2026); test the preview; report; promotion to
`main` only after the owner's explicit yes.

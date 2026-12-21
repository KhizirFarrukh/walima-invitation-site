# Changelog

Plain list of changes, newest first. **AI agents: read [ai-agent-rules.md](ai-agent-rules.md) first, and add an
entry here after every change** (date, what changed in plain words, how it was tested). Releases (promotions from
GREEN to the live BLUE site) also record the previous and new `blue-YYYY-MM-DD` tags.

## 2026-12-21: Release: GREEN promoted to the live site

With the owner's yes, `main` was fast-forwarded from `5c5d96e` to `559be85` (the JSON template and blue-green batch
and the final printed card batch below). Previous BLUE: `blue-2026-12-13`. New BLUE: `blue-2026-12-21`.
- `npm run verify:prod` on https://walima-huzaifa-2027.vercel.app/: all 39 checks pass (headers, private files 404,
  config files served fresh, envelope opens in Chromium and WebKit with no errors).
- Every published file downloaded from the live address is byte-identical to `main`.

## 2026-12-21: The card and the site follow the final printed card (live since the release above)

The owner supplied a photo of the final printed card (`invitation_card.jpeg`, kept on this computer only). Changes:
- «چشم براہ» / "Awaiting you" now lists the four names printed on the card instead of «عزیز و اقارب»:
  «اہلیہ و شہیر الحق چاؤلہ» (Mr & Mrs Shaheer-ul-Haq Chawla), «الطاف فیروز و برادران» (Altaf Feroz and brothers),
  «اہلیہ و عطاء الرحمٰن باڑی» (Mr & Mrs Atta Ur Rehman Barry, spelling given by the owner), «خضر فرخ و برادران»
  (Khizir Farrukh and brothers).
- «متمنی شرکت»: «اہلیہ و شیخ محمد فرخ چاؤلہ» (no «جناب»), as printed.
- The groom's family line starts «فرزند» (was «ولد»); the paragraph has «ہمارے لئے» (was «لیے»); the card's venue
  line reads «بمقام: گرینڈ پیلس».
- One note only, as printed: «ہماری درخواست ہے دلہن کی تصاویر و موبائل فوٹوگرافی نہ کریں» / "We request that you do not
  take photos of the bride, including on mobile phones." (English drafted). The punctuality note is gone (it is not
  on the printed card).
- Card layout, as on the printed card (`site/card.html` and the root `Walima Invitation Card.html`): the two host
  lists side by side under the paragraph, then the programme (date, times, place) centred at the bottom, then the
  note. The vertical double rule is gone.
- **The card is now 4:5 (8 × 10 in) instead of square**, the shape of the printed card, so the new layout fits at the
  original text sizes with clear space above and below the host lists. The paper choice «۸ × ۱۰ انچ» / "8 × 10 in
  (print shop)" replaces the square one (`?paper=square` still works and means the same). The card picture is
  2400 × 3000 px, the page preview 720 × 900, the link-preview picture shows the taller card, and the A4 / A5 /
  Letter prints are centred for the new height. The root template card stays square.
- On the invitation page, a lone last note spans the full width under the two tiles (it sat in the left half). The card picture, the preview, the link-preview picture and the PDFs are redrawn.
- The card checks (`tools/check-card-ink.mjs`, `check-card-spacing.mjs`) now measure every host name and note on its
  own; before, the list's `<template>` made them skip some names.
- Tested on this computer: `check.mjs` passes (1 accepted warning); sync up to date; unit 57/57; validate clean;
  browser suite 841 passed, 202 skipped by design, 3 failed only on the saved screenshots of the card and the
  programme (expected), which were updated and pass. Live site vs this version: identical above the couple's
  family lines in every language, theme and width; the differences are the intended ones (lineage, paragraph,
  hosts, note, card picture).
- `tools/verify-prod.mjs` with `--share`: the first (cookie) visit now settles before the real visit, so WebKit no longer
  reports that visit's cut-off config fetch as a page error.

## 2026-12-13: The site reads its words and looks from two JSON files (on GREEN, not live yet)

- All words and event details are in `site/config/site-content.json` (English and Urdu pairs). All colours,
  sizes, fonts, sections, buttons and feature switches are in `site/config/site-theme.json`. The old
  `event.config.json`, `tools/tokens.css` and the word list inside the page script are gone.
- The live page fetches both files when it opens. A change to a text, colour, section, button or list shows
  without editing HTML. If a file is broken or missing, the page keeps the copy built into it and logs one error.
- `node tools/check.mjs` checks both files (JSON mistakes with line and column, both languages filled in, dates
  and weekdays, safe links, phone numbers, file names, colour contrast). `node tools/sync-static.mjs` writes the
  values into the pages (link previews, the page without JavaScript, the card, the link-preview picture).
- The card's batch labels and tab titles, and the link-preview picture template, take their words from the
  config too.
- New docs: a new README, `docs/USER-GUIDE.md`, `docs/PUBLISHING-GUIDE.md` (GitHub Pages, Vercel, Cloudflare Pages,
  Netlify), `docs/SAFE-UPDATES-BLUE-GREEN.md`, `docs/GOOD-TO-KNOW.md`, 28 ready-made prompts in
  `docs/ai-prompts.json`, `ai-agent-rules.md` (with `CLAUDE.md`, `AGENTS.md`, `GEMINI.md` and
  `.github/copilot-instructions.md` pointing to it). AUDIT-GUIDE and the plans index updated.
- `.github/workflows/pages.yml`: publishes the `site` folder to GitHub Pages, but only once Pages is turned on in the
  repository settings (it does nothing on this project now).
- Fixes found on the way: the top-bar Share button's spoken label on small phones, configured contacts showing,
  and the `band_shadow` theme value being checked as a shadow instead of a colour.
- Known and accepted: in dark mode the small gold "VALIMA RECEPTION" label measures 4.35:1 against the brightest
  spot of the arch glow (WCAG AA asks 4.5:1; 7:1 to 8.7:1 elsewhere on the arch). Unchanged from the live site.
- Page weight: the invitation page is about 10 KB bigger to download (gzipped) because it carries the code that
  fills the page from JSON and a start-up copy of the texts.
- Tested on this computer: `check.mjs` passes (1 accepted warning, above); a second sync changes nothing; unit tests
  57/57; HTML validation clean; browser suite 844 passed, 202 skipped by design, 0 failed (Chrome, Firefox, Safari
  engine, Edge, Android and iPhone sizes). Full-page screenshots of the live site vs the new version: invitation
  20/20 identical (both languages, both themes, five widths), card 10/10, family tool 2/2.
- Tested on the deployed GREEN preview (13 December 2026): `verify-prod` all checks passed (headers, content types,
  `/config/*.json` served as JSON and re-checked on every visit, private files 404, envelope opens and both config
  files load in Android Chrome and iPhone Safari engines); live site vs GREEN screenshots identical: invitation
  20/20, card 10/10, family tool 2/2, no console errors.
- BLUE tag: `blue-2026-12-13` (the live version before this change).

## Before 2026-12-13 (live site history, short)

- 2026-12-12: Vercel setup guide; the card Share button turned off for now.
- 2026-12-11: Hero arch clearance; share the card picture; growing vines, big timer, card wording; "Valima" in
  English; scroll cue, dark by default, date form "17 January, 2027 (Sunday)"; design and text audits; English by
  default with English / اردو and sun / moon switches; self-hosted fonts; deployed on Vercel.
- 2026-12-10: First version of the invitation site, printable cards, the family tool and the test suite.

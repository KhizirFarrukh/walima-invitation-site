# Rules for AI coding agents

**Every AI agent (Claude Code, Cursor, Codex, Gemini CLI, GitHub Copilot or any other) must read this whole file
before changing anything in this project, and follow it.** People can read it too: it explains how the project
is kept safe and tidy.

## Strictness levels

| Level | Meaning |
|---|---|
| **CRITICAL** | Never break. If a request would break one, stop, explain why, and ask the owner. |
| **REQUIRED** | Always do, unless the owner clearly says otherwise for a specific task. |
| **RECOMMENDED** | Do by default. Skip only with a stated reason. |

## 1. Before any work

1. **REQUIRED. Read in this order:** this file, [README.md](README.md),
   [site/config/site-content.json](site/config/site-content.json), [site/config/site-theme.json](site/config/site-theme.json),
   the latest entries in [CHANGELOG.md](CHANGELOG.md), then the code you will touch.
2. **REQUIRED.** Start by saying in a few lines what you will do. Ask only when a wrong guess would be costly
   (facts, family or religious text, hosting, money, anything that changes the live site).
3. **REQUIRED.** For a bigger change, write the plan as a Markdown file in [plans/](plans/) first, then carry it out
   (see section 14).

## 2. One source for every word and value

- **CRITICAL.** Every piece of text a visitor sees, and every event detail (names, dates, times, place, links,
  phone numbers), lives in `site/config/site-content.json`. Every colour, size, font, shadow, animation timing,
  section, button and feature switch lives in `site/config/site-theme.json`. Nothing that a person would have to
  edit is typed again in HTML, CSS or JavaScript.
- **CRITICAL.** Texts are pairs: `{ "en": "…", "ur": "…" }`. Change both languages together. A pair may carry
  `"optional": true` only when one language deliberately shows nothing.
- **REQUIRED.** Pages use the text through bindings: `data-content="key"` (text), `data-content-href|title|aria-label|alt|src|meta|download`
  (attributes), `data-list="key"` with a `<template>` (lists; `@` is the item), `data-button`, `data-feature`,
  `data-section` (switches). `{a.b}` inside a text repeats another text; `{guest.name}`, `{guest.salutation}` and
  `{guest.name_line}` are filled from the guest's personal link.
- **REQUIRED.** Keys are lower-case English words joined by `_`, grouped in page order. Notes for people go in keys
  starting with `_` (`_help`); the site and the tools ignore them.
- **CRITICAL.** Never invent personal data (names, numbers, addresses). Never put placeholder data in the JSON.
- **CRITICAL.** Do not change existing Urdu unless the owner asks. Urdu you draft is marked for a native speaker to
  check (say so in your report and in CHANGELOG.md); it is never presented as final.
- **REQUIRED.** No text from the config files in code comments either (they go stale silently; the SY-06 test
  catches names and lines typed anywhere outside a binding).

## 3. After every change: the tools

| Step | Command | Must show |
|---|---|---|
| Check the config files | `node tools/check.mjs` | "Check passed" (exit code 0) |
| Write the values into the pages | `node tools/sync-static.mjs` (or `npm run sync`, which also redraws the QR codes) | a summary; a second run says everything already matches |
| Unit tests | `npm run test:unit` | all pass |
| HTML validity | `npm run validate` | no errors |
| Browser tests | `npm test` (all) or `npm run test:quick` | all pass, or explained skips |

Both `check.mjs` and `sync-static.mjs` use only built-in Node modules and must stay that way.

## 4. Test matrix (REQUIRED after every change)

- English-light, English-dark, Urdu-light, Urdu-dark, at widths 360, 390, 768, 1024 and 1440 px.
- Zero console errors and warnings.
- JSON valid; `node tools/check.mjs` passes; `node tools/sync-static.mjs` has been run.
- Links work (map, directions, calendar, WhatsApp, card).
- The page works with JavaScript turned off (it shows the invitation in its start language).
- Reduced motion is respected; keyboard navigation works with a visible focus ring.
- **No visual regressions:** compare before and after screenshots of the whole matrix:
  `node tools/compare-sites.mjs <before-address> <after-address>` (see `--help` in the file). Any pixel
  difference must be one the owner asked for.

## 5. Colours and the `change_request` fields

Theme entries look like `{ "value": "#0E3B2E", "change_request": "", "used_for": "…" }`. The site uses `value`.
Only an AI agent reads `change_request`. **REQUIRED** when you find a non-empty one:

1. Turn the words ("dark emerald green", "a little lighter") into an exact value that fits the current palette.
2. Check WCAG AA contrast in the mode it is used in: 4.5:1 for normal text, 3:1 for large text and controls,
   against every colour it sits on (`node tools/check.mjs` measures the main pairs).
3. If it fails, warn the owner and suggest the nearest passing shade; apply only what they choose.
4. Put the result in `value`, clear `change_request`, log "phrase → hex" in CHANGELOG.md, and tell the owner the
   value you used.

A pair that is knowingly below AA carries a `_contrast_note` on the text colour saying why (the check then warns
instead of failing). Add one only with the owner's agreement.

## 6. Urdu and right-to-left

- **REQUIRED.** `lang` and `dir` change together. Use logical CSS properties (`margin-inline-start` …). Mirror only
  icons that show a direction.
- **REQUIRED.** Phone numbers, web addresses and Latin text inside Urdu stay left-to-right (`dir="ltr"` or `<bdi>`).
- **REQUIRED.** No letter spacing and no upper-case transforms on Urdu. Nastaliq needs a tall line height so
  nothing is clipped (check the deep letters «ے», «خ», «ی»).
- **REQUIRED.** Urdu digits (۰–۹) in Urdu text.

## 7. Dark mode, language and saved choices

- **REQUIRED.** No flash of the wrong theme or language on load (the head script decides before the first paint).
- **REQUIRED.** The visitor's choice is saved in a cookie (`walima_lang`, `walima_theme`) when the `remember`
  switches allow it; reading storage is wrapped in try/catch. A saved cookie beats `?lang=` in the link.

## 8. Security

- **CRITICAL.** Text from JSON goes in with `textContent` (never `innerHTML`).
- **CRITICAL.** Links allow only `https:`, `tel:`, `mailto:` and WhatsApp addresses (the check enforces it).
- **REQUIRED.** Links that open a new tab have `rel="noopener noreferrer"`. The guest's name from `?to=` never
  leaves the page (not in share links, link previews or calendar entries).

## 9. Stack and files

- **CRITICAL.** Plain HTML, CSS and JavaScript. No frameworks, bundlers, build steps or runtime dependencies without
  the owner's permission. Helper scripts that a user runs (`check`, `sync-static`) use built-in Node modules only.
- **REQUIRED.** Relative paths only (the site must work in a sub-folder, as on GitHub Pages). Do not move or
  rename files without need. Keep code readable, with comments where they help.
- **CRITICAL.** Never commit or publish the private files: `Scanned-Invitation.pdf`, `WhatsApp Image *.jpeg`,
  `design-reference-ONLY-*`, `reference/finalized-draft-*`, `invitation_card.jpeg`. `.vercelignore` is an allow-list (only `site/` and
  `vercel.json` go online); keep it that way.

## 10. Accessibility and performance

- **REQUIRED.** Alt text and button labels in both languages, good contrast, visible focus, correct `lang`.
- **REQUIRED.** Compressed images, lazy loading below the first screen, `font-display: swap`, no unused code.
- **REQUIRED.** Stay inside the page-weight budget in the ST-03 test. Raise it only with a written reason in the
  test and the owner told.

## 11. Keep the docs in step

- **REQUIRED.** Any change to keys, structure, scripts or features also updates the docs, `docs/ai-prompts.json`,
  the schemas in `site/config/schemas/` and `tools/check.mjs`, in the same change.
- **REQUIRED.** Add a dated, plain-English entry to [CHANGELOG.md](CHANGELOG.md) after every change.
- **REQUIRED.** At the end of a batch of work, update [AUDIT-GUIDE.md](AUDIT-GUIDE.md) and
  [plans/progress-log.md](plans/progress-log.md).

## 12. Blue-green releases (CRITICAL)

The live site is **BLUE**. It is never edited, pushed to or deployed to directly. **GREEN** is where changes are
tested. The real setup (host, branches, addresses, tags) is in
[docs/SAFE-UPDATES-BLUE-GREEN.md](docs/SAFE-UPDATES-BLUE-GREEN.md).

1. Every change, even a one-word text fix, goes to GREEN first (branch `green`).
2. Push `green` and `blue-*` tags to GitHub without asking (they only build a private preview) ⚑. Anything that
   changes the live site (a push or merge to `main`, a promotion, a rollback) needs the owner's yes.
3. Run the full test matrix on the deployed GREEN address and compare it side by side with BLUE.
4. Promote only after the owner's explicit yes **for that promotion** (an earlier yes does not count).
5. Before promoting, make sure a `blue-YYYY-MM-DD` tag marks the current BLUE commit.
6. Smoke test production right after promotion (`npm run verify:prod`, both languages, both modes, a phone width).
7. If anything fails, roll back to the last BLUE version (Vercel Instant Rollback, or a revert commit; never a
   force-push without the owner's permission), test again, and log it.

## 13. Safety

- **CRITICAL.** Do not create accounts, change host or DNS settings, connect services, force-push or delete files
  without the owner's permission.
- **REQUIRED.** End every task with a short report: what changed, how it was tested, and what the owner should
  check (especially Urdu and the look on a phone).

## 14. Rules from the project owner's working sessions

These come from the owner's instructions, corrections and decisions while the site was built (December 2026).
Where one differs from a general rule above, **the owner's rule wins** (marked ⚑).

| # | Level | Rule | Why |
|---|---|---|---|
| S1 | CRITICAL | No mention of Claude, Anthropic or AI help in commits, pull requests, code, comments or docs (no "Co-Authored-By" lines, no "generated by" badges). The agent pointer files (`CLAUDE.md` and others) are allowed because they only point here. | The owner's standing rule for all projects. |
| S2 | CRITICAL | Settled decisions are fixed; do not reopen or "correct" them: **no end time** anywhere (calendar entries have a start only); **dark by default**, whatever the device setting ⚑ (the general prompt suggested a "system" option; the site does not offer it); the English date is always "17 January, 2027 (Sunday)" and the Urdu «۱۷ جنوری ۲۰۲۷ء بروز اتوار»; no "Pakistan time" or converted times; the photo note is about the bride; the OCR readings and English spellings of names are correct as written. | Each was confirmed after review; reopening them wastes the owner's time. |
| S3 | CRITICAL | In English the event is "Valima" (never "Walima") and "Walay" (never "Wale"). File names, the web address and code names keep "walima". | Owner's wording (plan 15); the SY-07 test enforces it. |
| S4 | CRITICAL | The invitation card is static and Urdu: it never changes with the site's language or dark mode (card page, mini card, PDFs, images). Its letter-spacing artwork (the stretched «ہـــــــمـــــــراہ», the split title, the split date) is deliberate. ⚑ | Owner decision 11 December 2026. |
| S5 | REQUIRED | Plan first: write the plan in `plans/`, then carry out all its phases without stopping between them. Make design decisions yourself; stop only for decisions that are the owner's (facts, family or religious text, hosting). Test after every change. | The owner reviews the approach once, then wants the work finished without check-ins. |
| S6 | CRITICAL | A push to `main` is a live deploy. Commit locally as often as useful, but changes reach `main` only by promotion from GREEN with the owner's yes (section 12) ⚑. Push `green` and tags freely (owner decision 13 December 2026: "You can push to github without asking, its the live on production you need to ask my permission"), once per finished batch, after the full tests pass. After every deploy, run `npm run verify:prod`. | Guests may be looking at the live site; the owner wants one tested update, not a trickle. |
| S7 | REQUIRED | The page-weight budget (ST-03) is a real limit: measure before and after; raise it only with the reason written in the test and the owner told. | Guests open the invitation on mobile data. |
| S8 | REQUIRED | A media-query rule must come after the base rule it overrides (same specificity); after CSS changes, check every width in both modes. | Earlier bugs: an override placed before its base rule silently did nothing at some widths. |
| S9 | REQUIRED | Safari can only be tested through the WebKit projects of the test runner on this Windows machine; say so in reports, and leave real-iPhone checks to `plans/real-device-checklist.md`. | There is no real Safari here; WebKit in Playwright is close but not identical. |
| S10 | REQUIRED | Saved choices use cookies (Safari clears script storage after a week); a saved cookie beats `?lang=` in a link. | Found while testing Safari; returning guests keep their language. |
| S11 | REQUIRED | Work so a crash loses little: commit often, run long test suites in the background with output saved to a file, and after an interruption start with `git status` and the progress log. | The owner's laptop crashed mid-session once. |
| S12 | REQUIRED | If a font file is ever replaced, give it a new file name (fonts are cached for a year). | Returning guests would otherwise keep the old font. |
| S13 | REQUIRED | QR codes use the smallest version that fits (at most 3) and the strongest error correction at that version; the card's QR is a small corner accessory, never a focal point. | Owner decision; easier scanning from print. |
| S14 | RECOMMENDED | Some browser tests are timing-sensitive under heavy load (listed in AUDIT-GUIDE.md, "Known limits"): re-run a failure alone before treating it as real. | Avoids chasing false failures. |
| S15 | REQUIRED | In scripts, `String.replace` with text that may contain `$` uses the function form (`() => text`). | `$$` in a replacement string silently became `$` and broke code once. |
| S16 | REQUIRED | The family tool (`site/host.html`) is a private English-only page: its screen labels stay in the page (there is no Urdu for them, and Urdu must not be invented). Its message templates and salutations come from `site-content.json`. ⚑ | Golden rule 1 is about what guests see; inventing Urdu is forbidden. |
| S17 | REQUIRED | The config files live in `site/config/` (not `config/` at the repository root) ⚑. | Only the `site/` folder is published, and the page must fetch the files. |

## Rule change log

| Date | Change | By |
|---|---|---|
| 2026-12-13 | First version: general rules, blue-green releases, and rules S1–S17 from the owner's sessions. | Project owner (upgrade brief, `prompts/walima-site-upgrade-prompt.json`) |
| 2026-12-13 | Section 12 step 2 and S6 relaxed: pushing `green` and tags to GitHub needs no OK; only changes to the live site (main, promotion, rollback) do. | Project owner (session, 13 December 2026) |
| 2026-12-21 | `invitation_card.jpeg` (photo of the final printed card) added to the private files; it is the source for the card's wording. | Project owner (session, 21 December 2026) |

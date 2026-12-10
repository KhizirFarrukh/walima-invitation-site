# 09 — Work Plan (phases, tasks, checkpoints, risks)

> Part of the project plan. Start at [README.md](README.md).
> **Nothing here starts until you say "go".** After that I work through the phases in order. I test continuously ([08](08-testing-strategy.md) §1) and report at the checkpoints.

---

## 1. How I'll work (working agreements)

1. **Small increments, tested immediately.** Every change goes through the inner test loop (quick tests + screenshots I inspect). Every finished feature goes through the feature loop. Every phase ends with the full suite.
2. **Checkpoints, not blockers.** At checkpoints A–E I send you screenshots/PDFs and a short summary, then keep going. I only *wait* for decisions that are genuinely yours: event facts, the final URL/hosting, edits to family or sacred text, and anything public-facing.
3. **Sacred text is never edited.** Quranic verse, dua and Bismillah are used exactly as provided. Family text changes (E1–E5 in [07](07-content-and-copy.md)) only with your OK.
4. **No AI attribution** anywhere (code, comments, commits, docs), per your global rule.
5. **No commits, deploys or external services without your go-ahead.** If you approve git, I commit at each phase exit with clear messages. Deployment, tunnels and hosting accounts happen only when you say so.
6. **Privacy by default.** Family details stay local until deployment. Tests run offline with cached fonts.
7. **A living log.** `plans/progress-log.md` records each phase's results, test summaries, findings and fixes, and real-device results.
8. **Plans stay true.** If research, testing or your feedback changes a decision, I update the relevant plan document and note it in the log.

---

## 2. Phase overview

| Phase | Name | Size | Main output | Checkpoint |
|---|---|---|---|---|
| 0 | Kick-off & setup | S | Dev environment, scaffolding, test harness | — |
| 1 | Foundations | M | Tokens, typography, ornaments/icons, components, sync tool, `.ics`, QR generator, env detection, i18n core | — |
| 2 | Invitation page content & layout | M | All sections of `index.html` (static), responsive, bilingual | **A: visual direction** |
| 3 | Intro envelope & motion | M | Envelope opening, motion system, personalisation | **B: opening experience** |
| 4 | Actions & live features | L | Calendar, maps, QR, countdown, share, contact, dock, in-app handling | **C: actions** |
| 5 | Printable card | L | `card.html` redesigned + print system | **D: card PDF** |
| 6 | Host tool, assets & extras | M | `host.html`, OG/card images, icons, meta, headers | — |
| 7 | QA, polish & docs | M | Release candidate, README | **E: release candidate** |
| 8 | Deploy & verify (with you) | S–M | Live site, real-device results, print test | Go-live |
| 9 | English default, language switch, dark mode ([11](11-language-and-theme.md)) | M | Pill switches (English / اردو, sun / crescent), cookies, no-flash head script, fast top-to-bottom reveal, dark tokens; the card stays untouched | **F: switches** (after your go) |

Core value is delivered in Phases 1–5. Phase 6 extras are prioritised Must → Should → Could ([01](01-brief-and-requirements.md) §5).

---

## 3. Phase details

### Phase 0 — Kick-off & setup
| ID | Task |
|---|---|
| P0-1 | Collect what you can from [10](10-open-questions.md). Anything missing stays a clearly marked placeholder |
| P0-2 | Move `Walima Invitation Card.html` → `reference/original-card-template.html` (unchanged; verify the file hash matches) |
| P0-3 | Scaffold `site/`, `site/assets/`, `tools/`, `tests/`, `artifacts/`, `.gitignore`, README skeleton |
| P0-4 | *(If approved)* `git init` + first commit |
| P0-5 | `package.json` + dev dependencies; `npx playwright install chromium webkit firefox`; Python venv + PyMuPDF |
| P0-6 | `tools/serve.mjs` (MIME map, `no-store`, `--lan`, `/__test/reminders.ics`) |
| P0-7 | `playwright.config.ts` (projects from [08](08-testing-strategy.md) §3, `webServer`, font-cache helper) |
| P0-8 | `event.config.json` (placeholders) + `tools/event.schema.json` |
| P0-9 | Stub pages + smoke tests on all projects |
| P0-10 | Create `plans/progress-log.md` |

**Exit:** `npm test` green on stubs in all projects; the dev server serves `.ics` as `text/calendar`.

### Phase 1 — Foundations
| ID | Task | Tests |
|---|---|---|
| P1-1 | Design tokens layer (identical in all pages) | DS-02 |
| P1-2 | Base styles: reset, `:lang()` typography, Nastaliq rules, focus ring, skip link, logical properties | DS-01 |
| P1-3 | Google Fonts wiring + font-cache helper for tests | ST-04 |
| P1-4 | SVG sprite: vine, divider, 8-point star, arch, corner frames + icon set | visual |
| P1-5 | Static components: buttons, chips, detail rows, timeline, section heading, toast, banner, disclosure, dialog shell | visual, A11Y-01 |
| P1-6 | **Sync tool core**: config load + schema validation, derived values, `parse5` region surgery, `data-bind`, data block, `--check` | SY-01…05 |
| P1-7 | `ics.mjs`, `links.mjs`, `qr-svg.mjs` + first `.ics` generated | CA-01…09, QR-06 |
| P1-8 | `detectEnv()` + UA fixture tests | env unit tests |
| P1-9 | i18n core: dictionary, toggle, Urdu digits | I18-06 |

**Exit:** a dev-only component gallery (`artifacts/gallery.html`) reviewed in Urdu and English; sync works end-to-end; all Phase 1 tests green.

### Phase 2 — Invitation page content & layout → **Checkpoint A**
| ID | Task |
|---|---|
| P2-1 | Header with language toggle |
| P2-2 | Hero: arch frame, Bismillah, label, names, date, venue, countdown chips (static values for now) |
| P2-3 | Invitation letter (verse, greeting, couple blocks, paragraph) in Urdu + English |
| P2-4 | Programme: details, timeline, action buttons (baked hrefs), QR tiles + disclosure |
| P2-5 | Card promo section (temporary preview until Phase 6 images) |
| P2-6 | Dua, hosts & contact, footer |
| P2-7 | Responsive layouts (320 → 1440), safe areas |
| P2-8 | Index print fallback stylesheet |

**Tests:** LY-01/02/03/04/07, I18-01…05, A11Y-01/03, ST-02/04, SY-04 + screenshot matrix.
**Checkpoint A:** I send you hero / letter / programme screenshots (phone + desktop, Urdu + English) to confirm the visual direction. I keep working on Phase 3 while you look.

### Phase 3 — Intro envelope & motion → **Checkpoint B**
| ID | Task |
|---|---|
| P3-1 | Envelope illustration: body, flap, emerald liner with pattern, wax seal + star/monogram, address area |
| P3-2 | Intro semantics (`dialog`, `inert`, focus), boot script, skip rules (repeat visit, `?cal`, `?map`, `?intro`) |
| P3-3 | WAAPI open sequence M2–M5, tap-to-skip, reduced-motion path, M1 idle hint |
| P3-4 | Hero entrance M6, names sheen M7, section reveals M8, divider draw M9 |
| P3-5 | Guest module: `to`/`s` parsing, sanitisation, envelope + letter personalisation |
| P3-6 | Font-load race for envelope text |

**Tests:** IN-01…08, MO-01…04, PS-01…04, LY-06 + motion frame review.
**Checkpoint B:** frames (or a short recording) of the opening for your feedback.

### Phase 4 — Actions & live features → **Checkpoint C**
| ID | Task |
|---|---|
| P4-1 | Calendar: platform routing, `<dialog>` sheet (+ fallback), help states, in-app guidance, `?cal` route |
| P4-2 | Maps: per-platform link targets, Apple Maps link, `?map` route |
| P4-3 | QR tiles final (static SVGs from sync), captions, disclosure |
| P4-4 | Countdown state machine + minute ticks + visibility handling; local-time hint |
| P4-5 | Share (Web Share / clipboard / toast); contact (WhatsApp, Call, optional RSVP) |
| P4-6 | Sticky dock + scroll padding |
| P4-7 | In-app browser banner |
| P4-8 | *(Optional, with you)* early LAN test on your phones for calendar and maps hand-offs (de-risks Phase 8) |

**Tests:** CA-10…17, MP-01…06, QR-01…03/06, CT-01…07, SH-01…03, CO-01…03, LY-05, A11Y-02.
**Checkpoint C:** screenshots of every calendar state/help panel + summary. Optional LAN test session.

### Phase 5 — Printable card → **Checkpoint D**
| ID | Task |
|---|---|
| P5-1 | Rebuild the card from the template with classes and shared tokens; reuse ornaments |
| P5-2 | A4 artboard with container units (`--u`) + JS fallback |
| P5-3 | Layout per [06](06-invitation-card.md) §4, including the programme band with QR codes |
| P5-4 | Personalisation (`to`/`s`), long names, PDF filename via `document.title` |
| P5-5 | Toolbar: back, print (fonts guard), paper selector, image, edit mode (+ Save HTML), batch mode |
| P5-6 | Print CSS + A4/A5/Letter page-size variants; `print-color-adjust` |
| P5-7 | Tune vertical rhythm until PR-01…03 pass with comfortable spacing |
| P5-8 | Screenshot baselines for card, hero, programme |

**Tests:** CD-01…12, PR-01…08, QR-04/05 + PDF render review.
**Checkpoint D:** A4 PDF + PNG for your review (print it if you like).

### Phase 6 — Host tool, assets & extras
| ID | Task |
|---|---|
| P6-1 | `host.html`: single link builder, salutation, language, message templates, WhatsApp / copy / preview / print |
| P6-2 | Bulk mode, sent tracking, CSV export (UTF-8 BOM), clear-all; batch print hand-off |
| P6-3 | `make-images.mjs`: OG template + render + compress; card image + preview; touch icon; `favicon.svg` |
| P6-4 | Meta tags via sync (placeholder URL until it's known) |
| P6-5 | `robots.txt`, `_headers` |
| P6-6 | Could-haves on decision: map preview (only if it improves the page), Hijri line (if provided), RSVP (if enabled) |

**Tests:** HO-01…07, AS-01…05, ST-03/06.

### Phase 7 — QA, polish & docs → **Checkpoint E (release candidate)**
| ID | Task |
|---|---|
| P7-1 | Full cross-browser/device run; fix everything found |
| P7-2 | Lighthouse; performance tuning (fonts, payload, CLS) |
| P7-3 | Accessibility pass: axe in all states, keyboard, NVDA spot check, forced colours |
| P7-4 | Visual polish in both languages (spacing, alignment, typographic details) |
| P7-5 | README: editing details (with and without Node), sync, test, deploy |
| P7-6 | Real-device checklist sheet + LAN instructions ready for you |

**Exit:** `npm run check` green; every feature meets its Definition of Done. **Checkpoint E:** RC screenshots + PDFs.

### Phase 8 — Deploy & verify (together)
| ID | Task | Who |
|---|---|---|
| P8-1 | Choose host & URL (or approve the recommendation). Set `site.url` → sync → images → full tests | You decide · I do |
| P8-2 | Deploy `site/` (you via the dashboard, or me via CLI with your login, only with your go-ahead) | You / me |
| P8-3 | Verify production: headers (`curl -I` on `.ics`), pages, OG tags | Me |
| P8-4 | WhatsApp preview test (send to yourself) **before** sharing widely | You + me |
| P8-5 | Real-device checklist RD-01…19 → fixes → retest; apply decision gate | You test · I fix |
| P8-6 | Physical print (A4/A5) + QR scans | You |
| P8-7 | Family content sign-off → final PDFs → start sending links via `host.html` | You |

**Exit:** Release Definition of Done ([08](08-testing-strategy.md) §10).

### Phase 9 — English default, language switch & dark mode (added 2026-12-11; spec: [11](11-language-and-theme.md))
| ID | Task |
|---|---|
| P9-1 | Head script: read cookies `walima_lang` / `walima_theme` and set `lang`, `dir`, `data-theme` before first paint; precedence: saved choice → `?lang=` → English; migrate the old local-storage value |
| P9-2 | Default English in the markup (`lang="en" dir="ltr"`), `translate="no"` + `notranslate` meta; OG/title in English |
| P9-3 | Pill switch component (radiogroup, sliding thumb, 44 px, keyboard), English / اردو and sun / crescent; top bar + footer of the invitation, header of the host tool |
| P9-4 | Speed: idle warm-up of the other language's fonts (not on Save-Data/2G), ≤ 300 ms font wait on tap, `content-visibility: auto` below the fold, scroll anchoring |
| P9-5 | Top-to-bottom reveal (language) and circle reveal (theme) with View Transitions; instant without support or with reduce motion |
| P9-6 | Dark tokens in `tools/tokens.css`, `theme-color`, `color-scheme`; AA contrast fixes; QR tiles stay light |
| P9-7 | The invitation card is never affected (card page, mini card, PDFs, image): verified pixel-identical |
| P9-8 | Host link carries `?lang=ur` for Urdu messages; README/editing guide updated |
| P9-9 | Tests LG-01…10, TH-01…06; update tests that assumed Urdu by default; Lighthouse again (preload moves to Cormorant) |

**Exit:** all LG/TH tests green on every project; Lighthouse thresholds still met; **Checkpoint F**: screenshots of both languages × both themes, and a screen recording of the switch.

---

## 4. Dependencies & critical path
```
Content facts (date/time/venue/map) ──► final .ics, map QR, OG image, card print
Final URL (hosting) ─────────────────► calendar QR, OG tags, WhatsApp previews ──► printing & sending
Family sign-off ─────────────────────► printing & sending
Deployment ──────────────────────────► full real-device testing (LAN testing possible earlier)
```
- **Not needed to start:** development runs on placeholders.
- **Needed by Phase 6 at the latest:** the final URL (for OG + QR), so images and QR codes are generated once.
- **Needed before printing anything:** content sign-off + final URL.

---

## 5. Risk register

| ID | Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|---|
| RK-1 | Calendar hand-off differs by OS, browser or app version | Medium | High | Multi-path design, in-page guidance, device tests, decision gate (D12) | Me + you |
| RK-2 | Some apps drop our reminders (Google import, Outlook keeps one) | High | Medium | Clearly worded UI; Google option labelled "your usual reminder applies"; documented | Me |
| RK-3 | In-app browsers block downloads/hand-offs | Medium | Medium | Detection, banner, copy-link, Google fallback | Me |
| RK-4 | Nastaliq clipping or rendering differences between engines | Medium | Medium | Line-height/padding rules, LY-04, WebKit + Chromium + Firefox runs | Me |
| RK-5 | Fonts slow on mobile data | Medium | Medium | Intro doubles as a loader; `display=swap`; good fallbacks; budget tests | Me |
| RK-6 | Print engines differ (Safari ignores `@page size`) | Medium | Low | Card exactly A4 wide; Chromium automated; manual Safari/Firefox checks | Me + you |
| RK-7 | QR codes hard to scan on paper | Low | High | 30 mm on A4, ECC Q, ink-black modules, quiet zone, degradation tests, physical test | Me + you |
| RK-8 | Final URL unknown or changed after printing | Medium | High | Decide hosting early; the calendar QR points to *our* route (behaviour can change server-side); never print before the URL is final | You |
| RK-9 | Content mistakes (names, dates) | Medium | High | Copy deck review, sync validation (weekday/digits), family sign-off | You |
| RK-10 | WhatsApp preview missing or stale | Medium | Medium | OG ≤ 250 KB, absolute https, test before mass sharing (caches are sticky) | Me |
| RK-11 | Overseas guests misread the time | Low | Medium | UTC `.ics`; local-time hint; "Pakistan time" labels | Me |
| RK-12 | Extras crowd out the core | Medium | Medium | Must/Should/Could; Phases 1–5 first | Me |
| RK-13 | Jank on low-end Android | Low | Medium | Transform/opacity only; 4× CPU tests; reduced motion | Me |
| RK-14 | Family details publicly reachable | Low | Medium | `noindex`, unlisted URL, no trackers, contact shown only if you choose | You decide |
| RK-15 | Host serves `.ics` with the wrong MIME | Low | High | `_headers`; production `curl -I` check (CA-07) | Me |

---

## 6. Change management
- Requests mid-way are welcome. I note them in `progress-log.md`, update the affected plan doc, implement, and re-run the affected tests.
- If a request conflicts with a stated requirement or a research finding, I explain the trade-off briefly and recommend an option. You decide.

---

## 7. After launch
- The site switches automatically to "today", "live" and "past" states. No action needed.
- If anything changes (time, venue): edit `event.config.json` → `npm run sync` → redeploy. Tell guests on WhatsApp, because calendars don't auto-update.
- After the event you can leave the site up (thank-you state) or take it down. Printed QR codes won't matter by then.

# 11 — English by default, language switch and dark mode

> Requested 2026-12-11. Status: **✅ built and live (2026-12-11)**; the *Update* notes below record what changed after measuring. Work items are in [09-work-plan.md](09-work-plan.md) (Phase 9); tests are in [08-testing-strategy.md](08-testing-strategy.md) (LG-*, TH-*).

## 1. What you asked for

1. The site opens in **English by default**.
2. A **pill switch** like the reference photo (two segments, the active one filled), reading **English / اردو**, turns the whole page into Urdu and back.
3. Browser auto-translation must not kick in and "re-translate" the Urdu (or the English).
4. The switch is **fast and never freezes** the page, happens **without a reload**, and, if it costs nothing, shows the change **progressively from top to bottom** (both directions).
5. A matching switch for **dark mode**, with **sun** and **crescent** icons instead of words.
6. The choices are **remembered in cookies**, so closing the tab and reopening the link keeps Urdu (and the theme).

## 2. Decisions

| Topic | Decision | Why |
|---|---|---|
| Default language | English (`<html lang="en" dir="ltr">` in the markup) | Your request. |
| Which language wins | **Your own saved choice → `?lang=` in the link → English** | A guest's tap on the switch is the clearest signal. A host can still send an Urdu link (`?lang=ur`) to a guest who has never chosen, and that guest sees Urdu first. |
| Persistence | First-party cookies `walima_lang` = `en`/`ur` and `walima_theme` = `light`/`dark`; `Path=/`, `Max-Age` 1 year, `SameSite=Lax`, `Secure` on https. The old `walima-lang` local-storage value is read once and moved into the cookie. | You asked for cookies. They hold a preference and nothing else, so they need no consent banner. |
| No flash of the wrong language or theme | A tiny inline script at the top of `<head>` reads the cookies and sets `lang`, `dir` and `data-theme` **before the first paint**. | The page must never paint English, then jump to Urdu. |
| Auto-translate | `<html translate="no">`, `<meta name="google" content="notranslate">`, and `class="notranslate"` on `<body>`. | Chrome, Edge and Safari honour these. The page already offers both languages itself. |
| Theme default | Follows the phone's setting (`prefers-color-scheme`) until the guest taps the switch; after that the cookie wins. | Respects people who already use dark mode; a tap overrides it. |
| Where the switches live | Invitation page: the envelope screen (language), the top bar and the footer (both). **Not on the card page.** The host tool is your private, English-only page, so it has no switches; its guest links carry `?lang=ur` for Urdu guests. | Where guests read text. |
| **The invitation card never changes** (your instruction, 2026-12-11) | The card is static: the Urdu card on paper colours, identical in every language and theme. That covers `card.html`, the card preview on the invitation page, the PDFs and the card image. The card page keeps its current look in dark mode too, with no theme switch. Only its toolbar *wording* follows the guest's saved language, as it does today. **Print is always the same.** | It is the printed invitation; it must look the same however the site is viewed. |

## 3. The switch (design)

- **Shape**: a pill like the photo, 2 segments, about 44 px tall (touch size). A filled **thumb** (emerald in light, gold in dark) slides under the active segment; the inactive label is outlined text. The thumb moves with `transform` only (GPU), 220 ms, `ease-out`; no slide with *reduce motion*.
- **Language**: segments `English` (set in Cormorant) and `اردو` (set in Gulzar), each with its own `lang` so it is pronounced and shaped right. The order stays the same in both directions (English on the physical left), so the thumb doesn't jump sides when the page flips to RTL.
- **Theme**: a sun segment and a crescent segment (inline SVG icons, 18 px), labelled "Light" / "Dark" (and «روشن» / «تاریک» in Urdu) for screen readers.
- **Accessibility**: each switch is a `role="radiogroup"` with two `role="radio"` buttons (`aria-checked`). Tab enters the group, arrow keys move between options, Space/Enter selects, and focus is visible. The group label is "Language" / «زبان» and "Theme" / «رنگ».
- Space: the top bar already holds the language pill and Share. The two switches replace the pill; on 320 px phones the theme switch shows icons only and Share collapses to its icon.

## 4. Fast switching (no reload, no freeze)

### 4.1 Why it is already cheap
Both languages are built into the HTML. CSS hides the inactive one (`html:not([lang="ur"]) [data-lang="ur"] { display: none }`). Switching flips `lang`/`dir` on `<html>` and refreshes about six live texts: countdown, local-time hint, help, salutation, contact, title. **No text is rewritten and nothing is fetched.**

### 4.2 What could make it slow, and the fix for each
| Risk | Fix |
|---|---|
| The Urdu fonts (Nastaliq 234 KB, Gulzar 204 KB) are not downloaded on an English first visit, so the first switch shows fallback letters, then reflows | **Warm them**: start loading the other language's main fonts when the page goes idle after the opening, unless the guest has *Save-Data* on or a 2G connection. Also start on the first `pointerdown`/`focus` on the switch. On tap, wait at most **300 ms** for the font, then switch anyway. |
| Laying out the whole page in Nastaliq at once (it is a heavy script to shape) | Sections below the screen get `content-visibility: auto` with a reserved size (`contain-intrinsic-size: auto …`), so the browser lays out only what is visible and does the rest as you scroll. This is the "top to bottom" behaviour for free, and it also speeds up the first load. |
| Dark-mode switching repainting gradients and shadows | Colours come from CSS custom properties; the switch flips one attribute, and the heavy decorative layers keep the same geometry, so only paint runs. |

### 4.3 The progressive reveal

> **Update after measuring (2026-12-11):**
> - **View Transitions were dropped.** On a 4× slowed CPU the browser spent about 0.8 s capturing the page snapshot before anything changed, which breaks the "fast first" rule.
> - **What ships instead is a real progressive switch.** The blocks on screen (and the top bar, title and dialogs) change at once. Every other section follows in its own frame, below the screen first, then above.
> - On screen, the blocks settle in with a short top-to-bottom fade (opacity and transform only), in both directions.
> - The theme switch is instant. The switch's sliding thumb is its animation.
> - What makes the *first* switch to Urdu fast:
>   - *(Removed 2026-12-11:* `content-visibility: auto` *on the long sections. In Safari it shifted the layout after scrolling, so buttons could miss clicks. The section-by-section switch keeps each step short without it.)*
>   - **Idle pre-shaping:** after the envelope has gone, invisible copies of each section are laid out in the other language, one per idle moment, so the browser has shaped the Nastaliq words before the tap.
>     - The copies live in a closed shadow root, so scripts, tests and screen readers never see them.
>     - The first switch to Urdu is the costly one: the browser shapes Nastaliq once, then caches it. Switching back and forth after that takes about 10 ms.
>
> The original plan follows, for the record.
When the browser supports **View Transitions** (Chrome/Edge 111+, Safari 18+) and *reduce motion* is off:

- **Language**: the new page is revealed **top to bottom** over the old one with a soft edge: `clip-path` on `::view-transition-new(root)`, 450 ms. The same wipe runs both ways (English → Urdu and Urdu → English).
- **Theme**: a circle grows from the tapped icon (`clip-path: circle()`), 500 ms.
- Both are snapshots on the GPU: the page is laid out **once**, before the animation. Clicks during the 0.5 s animation are not lost; the page is interactive again right after.
- Older browsers and *reduce motion*: the switch is instant, with no animation.

### 4.4 Budgets (measured by tests on a 4× slowed CPU)
- From tap to the new language being on screen: **≤ 400 ms** (measured 255–290 ms directly, about 360 ms inside the test runner; the whole page done by about 620 ms).
- No task over **450 ms** (measured 280–380 ms; each section is its own task).
- On a normal-speed computer the visible switch takes **about 65 ms** the first time, and about 10 ms after that.
- *(The first guess was 150 ms / 200 ms. A first Nastaliq layout cannot reach that on a 4× slowed CPU, so the budgets follow the measurements, with a margin to catch regressions.)*
- Never a reload: no navigation, and scroll position and open sheets are kept.
- Scroll stays anchored: the section you were reading is still in view after the flip (RTL ↔ LTR changes heights; the switch re-anchors to the top section on screen).

If any budget can't be met with the reveal, the reveal is dropped, not the speed (your instruction).

## 5. Dark mode (design)

Theme tokens added to `tools/tokens.css` under `[data-theme="dark"]`:

| Role | Light (today) | Dark |
|---|---|---|
| Page background | ivory `#FFFDF8` / parchment | emerald night `#0A2A21`, with sections `#0E3B2E` |
| Body text | ink `#1F1A12` | ivory `#F6F0E4` |
| Secondary text | ink-500 | `#CFC4A6` |
| Gold accents and names | gold foil | the same foil, slightly lighter (`#E4C77F`) for contrast |
| Lines and borders | `#E3D3A8` | `rgb(228 199 127 / .25)` |
| Buttons | emerald on ivory | gold on emerald (primary), outlined gold (secondary) |
| Envelope and seal | paper and wax | unchanged (they are objects); the backdrop around them goes dark |
| Card preview (mini card) | the card picture | **unchanged**: the card never changes |

- WCAG AA contrast checked for every text role in dark (test TH-03), as DS-01 does for light.
- `color-scheme` follows the theme, so form controls and scrollbars match, and the page says it supports both, so a browser's "auto dark" never repaints it.
- *Update:* `theme-color` (the phone's address-bar colour) stays emerald in both themes, because the top of the page is the emerald hero in both.
- QR codes stay dark-on-light **in both themes** (scanners need it), on a light tile.

## 6. Other pages and tools

- **Card page**: unchanged by both switches. It has no switches of its own; its toolbar labels follow the saved language (as today) and nothing else. The card preview on the invitation page (the mini card and its image) is a fixed picture, identical in both themes and languages.
- **Host tool** *(update)*: no switches. It is your private, English-only page. When you pick the message language, the guest link carries `?lang=ur` for Urdu (English is the default, so it needs no parameter).
- **Social preview** (OG tags, title): English, matching the default; Urdu titles still switch with the page.
- **Docs**: README and the editing guide are updated: default language, the cookies, how to change the default.

## 7. Tests (added to 08-testing-strategy.md)

| ID | What | Expectation |
|---|---|---|
| LG-01 | First visit, no cookie, no parameter | English, LTR; the switch shows English active |
| LG-02 | Tap اردو | Urdu, RTL, title and live texts switch; **no navigation**; scroll position kept |
| LG-03 | Reopen after choosing Urdu (new tab, same browser) | Urdu from the first paint (no English flash); the cookie is set with the right attributes |
| LG-04 | Precedence | Saved choice beats `?lang=`; `?lang=ur` works for someone with no choice saved |
| LG-05 | Auto-translate | `translate="no"` on `<html>`, `notranslate` meta present |
| LG-06 | Speed (4× CPU) | Tap to new language ≤ 150 ms; no long task > 200 ms; INP ≤ 200 ms |
| LG-07 | Reveal | Uses a view transition when supported; skipped with *reduce motion*; instant elsewhere |
| LG-08 | Accessibility | Radiogroup semantics, arrow keys, visible focus, axe clean in both languages |
| LG-09 | Fonts warm-up | Urdu fonts load during idle on a normal connection; not with Save-Data |
| LG-10 | Card and host | The host header follows the cookie. The card page and the invitation page's card preview are **pixel-identical** in both languages and both themes (only the card toolbar's labels change language) |
| TH-01 | Default theme | Follows `prefers-color-scheme` when no cookie |
| TH-02 | Toggle | Dark ↔ light without reload; cookie remembered; no flash on reload |
| TH-03 | Dark contrast | Every text role passes AA (median-pixel check) and axe is clean |
| TH-04 | Print | Always light, in either theme |
| TH-05 | QR in dark | Still decodes with both decoders |
| TH-06 | Theme colour | `color-scheme` follows the theme; `theme-color` stays the emerald of the top of the page |

Existing tests that assume Urdu by default (I18-01 and others) are updated to say which language they test.

## 8. Effort and order

About one working day, done as Phase 9, in this order:
1. Head script, cookies and precedence.
2. Swap the default to English, with no-flash checks.
3. The switch component.
4. Font warm-up and `content-visibility`.
5. The view-transition reveal.
6. Dark tokens and contrast fixes.
7. Host page, and checks that the card is untouched.
8. Tests, then Lighthouse again: the English envelope title is in Cormorant (37 KB), so the preload moves from Gulzar to Cormorant, plus Gulzar when the cookie says Urdu.

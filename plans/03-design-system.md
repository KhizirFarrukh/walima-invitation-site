# 03 — Design System (visual language, components, motion, accessibility)

> Part of the project plan. Start at [README.md](README.md).
> These tokens become CSS custom properties in each page's `<style>` (identical `tokens` layer in every page).

---

## 1. Direction: "Ivory, Gold & Emerald"

**Mood:** reverent, warm, calm and luxurious, without being loud. Think of an ivory paper card with gold-foil detailing on deep emerald velvet, with Islamic geometric (girih / 8-point star) patterns and a *mehrab* (arch) frame.

The design language **extends the family's existing card**: ivory paper, gold border, gold vines, Nastaliq typography. The website adds **deep emerald** as the setting (intro, footer) and as the colour of primary actions. One small **wax-maroon** accent is used *only* on the envelope seal.

### Design principles
1. **Reverence first.** Sacred text (Bismillah, Quran verse, dua) gets the most care: the right font, generous space, never animated in a playful way, and never cropped.
2. **Clarity before ornament.** Names, date, time and venue are always the most readable things on screen. Ornaments frame content and never compete with it.
3. **Calm motion.** Motion explains a change of state (the envelope opens, a section arrives) and then stops. Nothing loops except one gentle "tap to open" hint.
4. **One-tap usefulness.** Every fact that can be acted on is a button: date (calendar), venue (maps), contact (WhatsApp/call).
5. **Personal.** The guest's name appears where a real card would carry it.
6. **Bilingual done properly.** Real RTL for Urdu and LTR for English using logical CSS properties, never mirrored hacks.

---

## 2. Colour

### 2.1 Tokens

| Token | Hex | Role / usage |
|---|---|---|
| `--emerald-950` | `#0A2A21` | Intro background (deepest), footer |
| `--emerald-900` | `#0E3B2E` | Dark surfaces, sheet header on dark |
| `--emerald-800` | `#134A39` | Gradient centre of the intro, hover on dark |
| `--emerald-700` | `#1B5E47` | **Primary button background**, links on light |
| `--gold-100` | `#F3E6C4` | Text/highlights on dark |
| `--gold-200` | `#E8D5A3` | Text and ornaments on dark |
| `--gold-300` | `#DCC082` | Hairlines/borders on dark |
| `--gold-500` | `#C9A24A` | Decorative lines, borders, card frame (*never small text on light*) |
| `--gold-600` | `#B5892E` | Ornament strokes and icons on light (non-text, ≥ 3:1) |
| `--gold-text` | `#82631F` | **Gold-coloured text on light backgrounds** (passes AA everywhere) |
| `--wax` | `#7A1F2B` | Wax seal only |
| `--ivory` | `#FFFDF8` | Card/paper surfaces |
| `--parchment` | `#F6F0E4` | Page background |
| `--sand` | `#EFE9DD` | Alternate section background (same as the template's page colour) |
| `--ink-900` | `#1F1A12` | Primary text (template's text colour) |
| `--ink-700` | `#3A2E15` | Headings, Arabic text |
| `--ink-500` | `#5B4D33` | Secondary text, captions |
| `--line` | `#E3D3A8` | Hairline dividers on light |
| `--focus` | `#1B5E47` + `#FFFDF8` | Two-tone focus ring (works on light and dark) |

### 2.2 Measured contrast (WCAG 2.x)

| Pair | Ratio | Allowed use |
|---|---|---|
| ink-900 on ivory / parchment | 17.01 / 15.23 | All text (AAA) |
| ink-500 on ivory / parchment | 8.09 / 7.24 | Secondary text (AAA) |
| **gold-text `#82631F`** on ivory / parchment / sand | **5.50 / 4.93 / 4.63** | Gold text, any size (AA) |
| gold-700 `#8A6A22` (template) on parchment | 4.44 | ✗ for small text, so it is replaced by `--gold-text` |
| gold-600 on ivory | 3.14 | Icons, large text ≥ 24 px, UI borders |
| gold-500 on ivory | 2.36 | **Decoration only** |
| ivory on emerald-700 (primary button) | 7.54 | Button labels (AAA) |
| gold-200 on emerald-900 / 950 | 8.60 / 10.60 | Text on dark (AAA) |
| gold-500 on emerald-900 | 5.20 | Gold text on dark (AA) |
| emerald-700 on ivory | 7.54 | Links, secondary button text (AAA) |

An automated test (DS-01 in [08](08-testing-strategy.md)) re-computes these in the browser from the live CSS so they cannot drift.

### 2.3 Colour rules
- Large surfaces: parchment page, ivory cards, emerald only for the intro, footer and buttons.
- Gold is a **line and accent** colour, never a large fill (except the card's frame border).
- Gradients are limited to the subtle "gold foil" on the couple's names (fallback is a solid `--gold-text`) and the radial emerald glow on the intro.
- **Dark mode:** not themed. The palette already contains dark (emerald) and light (ivory) zones and is comfortable at night. We set `color-scheme: light` so form controls stay consistent. **Forced colours (Windows High Contrast):** ornaments hide and borders use `CanvasText` (tested).

---

## 3. Typography

### 3.1 Families & roles

| Role | Font | Weights | Fallback stack |
|---|---|---|---|
| Urdu body | **Noto Nastaliq Urdu** | 400, 600, 700 (as the template loads) | `"Noto Nastaliq Urdu", "Jameel Noori Nastaleeq", "Urdu Typesetting", "Noto Naskh Arabic", serif` |
| Urdu display (names, headings) | **Gulzar** | 400 | `Gulzar, "Noto Nastaliq Urdu", serif` |
| Arabic (Quran, dua, Bismillah) | **Amiri** | 400, 700 | `Amiri, "Traditional Arabic", "Noto Naskh Arabic", serif` |
| English display & body | **Cormorant Garamond** | 500, 600, 500 italic | `"Cormorant Garamond", Georgia, "Times New Roman", serif` |
| UI micro-labels (both languages, small) | System UI | 500, 600 | `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` (Urdu UI labels use Noto Nastaliq Urdu) |

- One Google Fonts request for all families, `display=swap`, with `preconnect` to both Google hosts. Google serves font files **only when a glyph is used**, so English fonts cost nothing in Urdu mode and vice versa.
- `font-synthesis: none` stops browsers faking bold or italic on Nastaliq, which looks broken.

### 3.2 Type scale (mobile → desktop, using `clamp()`)

| Token | Use | Urdu (Nastaliq/Gulzar) | English (Cormorant) | Line-height (ur / en) |
|---|---|---|---|---|
| `--fs-names` | Couple names (hero) | `clamp(40px, 12vw, 72px)` Gulzar | `clamp(40px, 11vw, 68px)` 600 | 1.6 / 1.05 |
| `--fs-h1` | "دعوتِ ولیمہ" label / section titles | `clamp(26px, 7vw, 36px)` Gulzar | `clamp(26px, 6vw, 36px)` 600 | 1.7 / 1.15 |
| `--fs-h2` | Sub-headings | `clamp(20px, 5vw, 26px)` | `clamp(20px, 4.6vw, 26px)` | 1.9 / 1.2 |
| `--fs-arabic-lg` | Bismillah | `clamp(22px, 6vw, 30px)` Amiri | same | 1.8 |
| `--fs-arabic` | Verse, dua | `clamp(20px, 5.4vw, 26px)` Amiri | same | 1.9 |
| `--fs-body` | Body text | `17px` → `19px` (≥ 900 px) | `19px` → `20px` | **2.1** / 1.55 |
| `--fs-small` | Captions, translations, parentage | `14px` → `15px` | `16px` → `17px` | 2.0 / 1.5 |
| `--fs-ui` | Buttons, chips | `16px` (Urdu UI in Nastaliq 16px) | `16px` system-ui 600 | 1.6 / 1.2 |

Rationale: Nastaliq *looks* about 20% smaller than Latin at the same px size and needs tall line-heights, because its glyphs reach far above and below the baseline. Body text never goes below 14 px (Urdu) or 15 px (English).

### 3.3 Nastaliq & mixed-direction rules
- **Never** use `letter-spacing`, `text-transform` or italic on Urdu/Arabic.
- Line-height ≥ 1.9 for Nastaliq paragraphs, ≥ 1.6 for single-line display text. Add `padding-block` on display text so tall glyphs (e.g. ﷺ, کٰ) are never clipped. An automated overflow test (LY-04) catches clipping.
- Avoid `text-align: justify` for short lines. For the formal paragraph, use `justify` + `text-align-last: center` (as on the card) **only** on wide screens.
- **Numerals:** Urdu text uses Urdu digits **۰۱۲۳۴۵۶۷۸۹** (Extended Arabic-Indic, rendered in Urdu style through `lang="ur"`). English uses Latin digits.
- **Mixed direction:** English fragments inside Urdu (phone numbers, "PM", URLs) are wrapped in `<bdi>` or `dir="ltr"` spans. Phone numbers are always LTR.
- **Language tagging:** `lang="ar"` on Quran/dua, `lang="ur"` on Urdu and `lang="en"` on English. This drives correct fonts (via `:lang()`), screen-reader pronunciation and digit shapes.
- The honorific **ﷺ** (U+FDFA) renders in Amiri/Noto. Check it isn't clipped (line-height + padding).

---

## 4. Layout, spacing & breakpoints

### 4.1 Spacing scale (px)
`--s-1: 4` · `--s-2: 8` · `--s-3: 12` · `--s-4: 16` · `--s-5: 24` · `--s-6: 32` · `--s-7: 48` · `--s-8: 64` · `--s-9: 96`

### 4.2 Breakpoints (mobile-first, `min-width`)

| Name | Range | Layout |
|---|---|---|
| base | 320–479 | Single column, 20 px side padding, full-width buttons |
| `sm` | ≥ 480 | Single column, 24 px padding, side-by-side button pairs |
| `md` | ≥ 768 | Single column, content max 640 px; QR tiles visible by default |
| `lg` | ≥ 1024 | Two-column zones (Programme: details \| actions+QR; Card: preview \| text) |
| `xl` | ≥ 1280 | Container 1120 px, larger display type |

- **Minimum supported width: 320 px** (small Androids, iPhone SE 1st gen). Nothing overflows horizontally (test LY-01).
- **Safe areas:** `env(safe-area-inset-*)` padding for the sticky dock, the bottom sheet and the intro (notched iPhones, Android gesture bar).
- **Viewport units:** `100svh`/`100dvh` (with `100vh` fallback) for the intro, so mobile browser toolbars don't crop it.
- **Logical properties everywhere** (`margin-inline-start`, `inset-inline-end`, `padding-block`…) so one stylesheet serves RTL and LTR.

---

## 5. Shape, depth, texture & ornaments

| Element | Spec |
|---|---|
| Radius | `--r-sm 8px` (buttons/chips), `--r-md 14px` (cards), `--r-lg 22px` (sheet top corners), `--r-pill 999px` |
| Borders | Hairline `1px solid var(--line)`. "Gold frame" = `1px gold-500` outer + `1px gold-500` inner with a 4 px gap (double-rule look) |
| Shadows | `--shadow-1: 0 1px 2px rgb(31 26 18 / .06), 0 8px 24px rgb(31 26 18 / .08)` · `--shadow-2: 0 14px 40px rgb(80 60 20 / .18)` (the card's existing shadow tone) |
| Page texture | Parchment + a **girih/8-point star pattern** as an inline SVG `background-image` (data URI) in gold-500 at **4–5% opacity**. On the intro: gold-300 at 6% over the emerald radial gradient |
| Paper | Ivory surfaces get a faint inner border (`inset 0 0 0 1px rgb(201 162 74 / .25)`) |

### Ornament inventory (all inline SVG and reused through a hidden `<svg><defs>` sprite)
1. **Gold vine** (the template's `#vine` symbol): corner decorations on the invitation letter panel and the card.
2. **Divider** (the template's `#orn`: diamond + dots + lines): between sections. Can "draw in" (§8).
3. **8-point star (Rub el Hizb ۞ motif)**: monogram base, wax seal emblem, favicon, list bullets.
4. **Mehrab arch frame**: thin double gold line framing the hero (pointed arch, scales with width).
5. **Corner brackets**: the card's L-shaped inner frame lines (top-left / bottom-right), reused on the Programme card.

---

## 6. Iconography

Inline SVG icons on a 24 px grid, 1.75 px stroke, round caps/joins, `currentColor`. Sizes are 20 px in buttons and 24 px in the dock. Each icon is `aria-hidden="true"`, and the button carries the text label.

`calendar-plus`, `map-pin`, `navigation` (directions), `clock`, `printer`, `download`, `share`, `whatsapp` (brand glyph, allowed for "chat on WhatsApp" buttons), `phone`, `qr`, `copy`, `check`, `chevron-down`, `close`, `globe` (language), `external-link`, `replay`, `info`, `apple` (only inside the "Apple Maps" text link, optional).

---

## 7. Components

Each component lists **anatomy → variants → states → behaviour → a11y**.

### 7.1 Button
- **Variants:** `primary` (emerald-700 bg, ivory text), `secondary` (ivory bg, emerald-700 text, 1 px gold-500 border), `ghost` (transparent, emerald-700 text, underline on hover), `on-dark` (gold-200 border and text on emerald).
- **Size:** min-height **48 px** (touch target ≥ 44), padding `12px 20px`, radius `--r-sm`, icon and label gap 10 px. Full width on base, auto width from `sm`.
- **States:** hover (desktop only via `@media (hover:hover)`) lifts 1 px with `--shadow-1`; active scales 0.97; focus-visible gets a 2-tone 3 px ring with 2 px offset; disabled at 50% opacity with `aria-disabled`; busy shows a spinner replacing the icon plus `aria-busy="true"`.
- Links that look like buttons stay `<a>` (navigation). Actions use `<button>`.

### 7.2 Action tile (Programme section)
Icon, title, one-line description, primary button, optional secondary text-link (e.g. "Apple Maps", "Other calendar options"), and a QR slot.

### 7.3 QR tile
- Ivory square with **4-module quiet zone**, modules in **ink-900** (never gold, for scan contrast), 1 px gold-500 frame *outside* the quiet zone, caption below ("Scan to add to calendar"), and the plain URL in small text for accessibility.
- Size: 168 px on screen (≥ 2.5 cm on most phones), **30 mm** on the A4 card.
- `role="img"` + `aria-label` describing the destination.

### 7.4 Countdown
Three chips: **Days · Hours · Minutes** (no seconds, to keep it calm). Numbers use `font-variant-numeric: tabular-nums` (English) or Urdu digits. Chip: ivory, gold hairline, `--r-md`. States are in [04](04-site-experience.md) §3.13. `aria-live="off"`, with a visually-hidden static sentence such as "The Walima is on Saturday 27 March 2027 at 9 PM".

### 7.5 Section heading
Small ornament divider, title (Gulzar or Cormorant), optional subtitle (gold-text). Centred.

### 7.6 Detail row & mini-timeline
- Detail row: icon, label (small, ink-500), value (body, ink-900). Used for Date / Venue.
- Mini-timeline (times): two nodes joined by a gold hairline: **آمد ۹ بجے شب → طعام ۱۰ بجے شب**. Horizontal from `sm`, vertical on base.

### 7.7 Bottom sheet (calendar options; mobile) / popover (desktop)
- Native `<dialog>` element (`showModal()`) for focus trap, Esc-to-close and top-layer stacking. Backdrop is emerald-950 at 55%. On mobile it is a **bottom sheet** (top radius 22 px, safe-area padding, max-height 85 svh, scrollable). On desktop it is a **centred dialog**, 440 px wide.
- Anatomy: grab bar (decorative), title, reminder note, option list (icon + label + sub-label, 56 px rows), contextual help area, close button.
- Behaviour: opens on tap of "More options" or as the default on desktop. Closes on backdrop tap, Esc, the close button or the Android back gesture (via a `history.pushState` entry while open). Focus returns to the trigger.

### 7.8 Toast
Bottom-centre (above the dock), ink-900 at 92% bg, ivory text, `--r-pill`, auto-hides after 2.5 s, `role="status"` (polite). Used for "Link copied", "Downloading calendar file…" and "Opening Google Maps…".

### 7.9 Language toggle
Pill button at the top-end of the header: shows the *other* language's name in that language ("English" / "اردو"), with a globe icon. `aria-label="Switch to English"` / `"اردو میں دیکھیں"`. The choice is remembered (localStorage) and can be overridden by `?lang=`.

### 7.10 Sticky action dock (mobile only, < 1024 px)
Floating pill bar, bottom centre, ivory at 92% with backdrop blur (fallback solid), `--shadow-2`. Three items (icon above label, 56×56 min): **Calendar · Directions · Card**. Appears after the hero scrolls out. Hides while the Programme actions are on screen (avoids duplication), and at the footer. `nav` landmark labelled "Quick actions".

### 7.11 Envelope (intro)
- Envelope ≈ 88 vw (max 520 px), aspect 1.45:1, ivory with a subtle paper gradient. The flap is a triangle with a gold edge line. The **liner** (visible when the flap opens) is emerald with the gold geometric pattern.
- **Wax seal:** 76 px circle in `--wax` with a radial highlight and a gold-200 embossed 8-point star plus a monogram. Pressed state is scale 0.96. This is the main tap target, though the whole envelope is tappable.
- Address area (front, lower half): "بخدمت" / "To" plus the guest name in Gulzar (or "معزز مہمان" / "Our honoured guest" when there is no name).

### 7.12 Banner (in-app browser / notices)
Thin gold-100 bar at the top with an info icon, message, "Copy link" button and dismiss. `role="region"` with a label.

### 7.13 Disclosure ("Show QR codes" on mobile)
`<details>`/`<summary>` styled as a ghost button with a chevron. The content area expands with a height transition (§8).

---

## 8. Motion system

### 8.1 Principles
- **Purposeful:** every animation explains a state change. **Once:** it doesn't repeat. **Quick:** 150–650 ms per step. **Small:** 8–16 px moves, 0.96–1.04 scales.
- **Performant:** animate only `transform` and `opacity` (plus `stroke-dashoffset` on small SVGs). No layout properties. `will-change` only during the intro.
- **Respectful:** `prefers-reduced-motion: reduce` replaces every movement with a ≤ 200 ms fade or an instant change.

### 8.2 Tokens
`--ease-out: cubic-bezier(.2,.7,.2,1)` · `--ease-in-out: cubic-bezier(.4,0,.2,1)` · `--ease-in: cubic-bezier(.4,0,1,1)`
`--dur-1: 150ms` (press) · `--dur-2: 250ms` (UI) · `--dur-3: 450ms` (reveal) · `--dur-4: 650ms` (hero)

### 8.3 Complete motion inventory (anything not listed here is **not** animated)

| # | Where | Trigger | Animation | Duration / easing | Reduced motion |
|---|---|---|---|---|---|
| M1 | Seal "tap me" hint | Intro idle, after 1.2 s | Soft glow pulse (opacity of a gold halo 0 → .5 → 0) | 2.4 s loop, stops on open | Static halo, no loop |
| M2 | Seal press | Tap | Scale 1 → 1.08 → 0 with fade | 350 ms ease-in | — (skipped) |
| M3 | Flap opens | After M2 starts +250 ms | `rotateX(0→180deg)` from the top edge, `perspective: 900px`, z-index swap at midpoint | 600 ms ease-in-out | — |
| M4 | Letter rises | +700 ms | Inner card `translateY(0 → −42%)` | 650 ms ease-out | — |
| M5 | Intro exits / page enters | +1250 ms | Intro layer opacity 1 → 0, scale 1 → 1.04. Main content fades in | 450 ms | Whole intro cross-fades in 200 ms |
| M6 | Hero entrance | After M5 | Staggered fade-up (12 px): Bismillah → divider → label → names → date → venue → countdown, 80 ms apart | 500 ms ease-out each | Instant |
| M7 | Names foil sheen | Once, after M6 | Gold gradient `background-position` sweep across the names | 1.4 s ease-in-out, **once** | None |
| M8 | Section reveal | Section enters viewport (IntersectionObserver, 15%) | Fade-up 12 px | 450 ms ease-out, once | Instant |
| M9 | Divider draw | With M8 | SVG stroke `dashoffset 1 → 0` | 800 ms ease-out | Drawn |
| M10 | Buttons | Hover / press | Lift 1 px + shadow / scale .97 | 150 ms | Colour change only |
| M11 | Bottom sheet | Open / close | `translateY(100% → 0)` + backdrop fade | 280 ms ease-out / 200 ms ease-in | Fade 150 ms |
| M12 | Toast | Show / hide | Fade + 8 px rise | 200 ms | Fade |
| M13 | Dock | Appear / hide | `translateY(120% → 0)` | 250 ms ease-out | Fade |
| M14 | QR disclosure | Toggle | Height via `grid-template-rows: 0fr → 1fr` + fade | 250 ms | Instant |

Not animated on purpose: countdown digits (they update quietly every minute), scroll position (no smooth-scroll hijacking, though anchor jumps use `scroll-behavior: smooth` only when motion is allowed), backgrounds, text colour cycling, and particles.

### 8.4 Implementation notes
- Intro sequencing uses the **Web Animations API** (`element.animate()` + `await animation.finished`). This is cancellable, so a tap during the sequence jumps to the end.
- Reveal uses CSS classes toggled by one shared `IntersectionObserver`, unobserved after the first reveal.
- A low-end check runs the intro with **4× CPU throttling** in Chromium. It must stay smooth with no long tasks over 50 ms during the animation (MO-03 in [08](08-testing-strategy.md)).

---

## 9. Accessibility standards (WCAG 2.2 AA)

| Area | Commitment |
|---|---|
| Contrast | Token pairs in §2.2. No text below 4.5:1, or 3:1 for large text and UI parts. |
| Keyboard | Everything reachable by Tab. The intro opens with Enter/Space. Esc closes dialogs. Focus is trapped in the open sheet and returned to its trigger. A skip link "Skip to invitation" is the first focusable element. |
| Focus | Always visible, 2-tone ring, never removed. |
| Structure | Landmarks `header`, `main`, `nav` (dock), `footer`. One `h1` (couple names + "Walima"), logical `h2`s per section. |
| Language | `lang`/`dir` on `<html>` plus `lang` on mixed fragments (§3.3). |
| Images/SVG | Decorative SVG is `aria-hidden`. QR codes have meaningful `aria-label` plus visible text links. The card preview image has alt text. |
| Motion | Reduced-motion path for M1–M14. No flashing content. |
| Targets | ≥ 44×44 px (we use 48), with ≥ 8 px spacing between targets. |
| Text resize | rem-based sizes. Layout holds at 200% zoom. |
| Time limits | None (toasts are non-essential and repeated in the UI). |
| Live regions | Toasts `role="status"`. The countdown is not live (it would spam screen readers). |
| Intro | While the intro shows, the main content is `inert`. On open, focus moves to `h1`. With JS disabled, the intro never shows and content is fully visible. |
| Forced colours | Ornaments hidden, borders become system colours, focus visible. |

---

## 10. Imagery policy
- No photography. Visual richness comes from typography, ornaments, pattern and the envelope illustration (all vector).
- Generated raster images: **OG preview** (1200×630 JPEG), **card preview/download** (JPEG/WebP), **apple-touch-icon** (180×180 PNG). All are produced by scripts from the real pages so they always match ([05](05-technical-architecture.md) §17).

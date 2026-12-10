# 06 — The Invitation Card (`card.html`): redesign & print specification

> **Update (2026-12-10):** the card became **square (1:1)**, the design reference's ratio, instead of the A4 artboard described below; it prints 8 × 8 in (A4/Letter with trim marks as options). The two QR codes in the programme band became **one small corner QR** (map; switchable with `card.qr`). The rest of this document (personalisation, toolbar, print checks) still applies. See `progress-log.md`.

> Part of the project plan. Start at [README.md](README.md).
> Source: your template `Walima Invitation Card.html` (moved unchanged to `reference/` in Phase 0).

---

## 1. Assessment of the current template

### 1.1 Strengths, kept as the design language
- An elegant classical composition: **ivory paper, thick gold border with a darker outer hairline**, L-shaped inner frame lines (top-left / bottom-right), **gold vines** in opposite corners, and diamond-ornament dividers.
- The right type families: **Amiri** for Arabic, **Gulzar** for display Urdu, **Noto Nastaliq Urdu** for body.
- Complete formal content in the traditional order, with correct gendered honorifics (نورِ چشم / نورِ چشمی, سلمہٗ / سلمہا).
- Thoughtful details: dotted leader lines in the timings, a soft "watercolour" glow behind the programme, and a justified paragraph with a centred last line.

### 1.2 Issues found

| # | Issue | Severity | Fix |
|---|---|---|---|
| C1 | The date has passed (27 Apr 2024). The template details are placeholders | High | Real details from `event.config.json` (via sync) |
| C2 | **No QR codes** (needed for R6/R7) | High | New programme band with two QR codes (§4.3) |
| C3 | **Print is unpredictable.** No `@page` rules and content ≈ 2.3× taller than wide, so it either spills onto 2 pages or shrinks the text to an unreadable size. Backgrounds and border colours may drop | High | Fixed-ratio artboard + `@page` sizes + `print-color-adjust: exact` (§3, §7) |
| C4 | Fonts may not have loaded when Print is pressed, so the PDF can contain fallback fonts | Medium | Fonts-ready guard before `window.print()` (§7.3) |
| C5 | The whole card is `contenteditable` for **everyone**: guests can edit by accident, and hover highlights look like a bug | Medium | Edit mode only via `?edit` (host) (§6.2) |
| C6 | All styles are inline, so tokens are duplicated and the card is hard to adjust | Medium | Refactor into a `<style>` block with classes and the shared tokens |
| C7 | Mixed scaling: fixed px body text plus `vw` clamps for names, so the card doesn't scale as one piece | Medium | Container-query units, so everything scales proportionally (§3.2) |
| C8 | Guest name and contact are blank dotted lines | Low | Filled from `?to=` / config. The dotted line stays when empty (for handwriting) |
| C9 | **"خلف"** used for both grandfathers. It is commonly read as "son", which is unusual for the bride's line | Medium (content) | **Question for you** ([10](10-open-questions.md) Q-C3). Suggested: پوتا / پوتی if paternal grandfathers are meant |
| C10 | Accessibility: no `lang="ar"` on Arabic text. Decorative SVG uses are exposed to screen readers | Low | Language tags. `aria-hidden` on ornaments |
| C11 | Watercolour glow sized in px (420 px), so it doesn't scale | Low | Proportional units |
| C12 | `( برائے احباب و خواتین )` has spaces inside the parentheses | Cosmetic | `(برائے احباب و خواتین)` |

---

## 2. Goals for the new card
1. Looks like **the family's card**, refined rather than replaced.
2. Prints on **one page** at A4 (default), A5 and Letter, with colours, gold border and correct fonts.
3. Carries **both QR codes** without feeling technical. They are framed as part of the design, flanking the programme.
4. **Personalised** with the guest's name when opened from a personal link, or blank for handwriting.
5. On screen it is an exact, proportional replica of the printed page (what you see is what prints).
6. Clean code: classes, tokens and a config-driven data block.

---

## 3. Format decision: an A-series artboard

### 3.1 Why the format must change
- Measured from the template: about **1,410 px of content height at 620 px width** (≈ 97 body-text line units, ratio ≈ **2.3 : 1**).
- If printed tall and narrow (e.g. DL, 99×210 mm), body text would be **≈ 6.6 pt**, which is too small for Nastaliq (comfortable is ≥ 9.5–10 pt).
- Keeping body text at ≥ 10 pt *and* the 2.3:1 shape would need a page about 136×310 mm, taller than A4, which is not a standard size.
- **Solution:** re-flow the same content into the **A-series ratio 1 : √2 (210 : 297)**. Lines get wider (fewer wraps), small lines merge (times side-by-side, parentage pairs), and the programme, venue and QR codes combine into one band. With **body text at 10 pt on A4**, the content fits with about 5% spare (budget in §3.3).

### 3.2 How the artboard scales
- `.card { container-type: inline-size; aspect-ratio: 210 / 297; }`, and every inner size is written as `calc(var(--u) * N)` where **`--u: 1cqi`** (1% of the card's width). At A4, **1u = 2.1 mm ≈ 5.95 pt**.
- Changing the card's width (screen, A4, A5, Letter) scales **everything** proportionally: text, ornaments, QR codes and borders.
- Fallback for browsers without container units (iOS < 16): a few lines of JS set `--u` in px from the card's width (on load/resize and before printing).

### 3.3 Vertical budget at A4 (content box ≈ 277 mm tall inside the safe inset and border)

| Block | Height (mm) |
|---|---|
| Top padding | 12 |
| Bismillah (16 pt Amiri) | 9 |
| Verse (13 pt) + Urdu translation (8.5 pt, ≤ 2 lines) | 19.5 |
| Ornament divider | 6 |
| Greeting row (name · salaam) | 7 |
| "اللہ ربّ العزت … لختِ جگر" | 7 |
| Groom block (names 30 pt + lineage 8.5 pt) | 20.5 |
| "ہمراہ" divider | 8 |
| Bride block | 20.5 |
| Formal paragraph (10 pt, 3 lines, justified) | 25 |
| Dua box (13 pt Arabic + translation) | 22 |
| Hosts ("چشم براہ و دعا گو" + 2 lines) | 20.5 |
| Programme heading ("نظام الاوقات ان شاء اللہ") | 8 |
| **Programme band** (QR · details · QR) | 41 |
| Ornament divider | 6 |
| Closing line + punctuality + contact | 21 |
| Bottom padding | 12 |
| **Total** | **≈ 265 of 277** |

Automated tests verify the real result (one page, no clipping) for every paper size ([08](08-testing-strategy.md) PR-*).

### 3.4 Supported print sizes

| Option | Page | Card size | Body text | Use |
|---|---|---|---|---|
| **A4 (default)** | 210×297 mm | full page | 10 pt | Home/office printers, print shops. Best for elders |
| A5 | 148×210 mm | full page (A4 × 0.707) | ≈ 7.1 pt | Smaller print-shop cards (compact) |
| Letter | 8.5×11 in | 197.6×279.4 mm, centred | ≈ 9.4 pt | Relatives in the US/Canada |

A safe inset of **6 mm** (2.86u) between the page edge and the gold border keeps home printers from clipping the frame. On screen, the same inset reads as a paper margin.

---

## 4. Layout specification (A4 values; all sizes in `u`, with pt/mm at A4)

### 4.1 Frame & decoration
| Element | Spec |
|---|---|
| Paper | `--ivory` `#FFFDF8`. On screen, a sand page background with `--shadow-2` |
| Outer border | gold-500 `#C9A24A`, **1.77u** (3.7 mm) thick, inset 2.86u, plus a 0.15u hairline `#A7802F` outside it (as in the template) |
| Inner frame lines | 0.32u gold-500 L-shapes: top-start and bottom-end, 62% × 48% lengths (as in the template), inset 3.5u from the border |
| Vines | Template `#vine` symbol, width 30u, top-start and bottom-end (rotated 180°), trimmed by the border |
| Ornament dividers | Template `#orn`, 19u wide |
| Watercolour glow | Radial gradient (`rgba(200,205,215,.35)` → transparent) behind the programme band, 80u × 40u |

### 4.2 Typography sizes
| Text | Font | Size (u) | ≈ pt at A4 | Line-height |
|---|---|---|---|---|
| Bismillah | Amiri 400 | 2.69 | 16 | 1.7 |
| Verse | Amiri 400, gold-text | 2.18 | 13 | 1.8 |
| Translations, lineage, captions | Nastaliq 400, ink-500 | 1.43 | 8.5 | 2.0 |
| Body / paragraph | Nastaliq 400 (formal paragraph 600, as in the template) | 1.68 | 10 | 2.1 |
| Honorific (نورِ چشم / نورِ چشمی) | Gulzar | 3.03 | 18 | 1.6 |
| **Names** (عمر عابد / عبیرہ شہیر) | Gulzar, ink-900 | 5.04 | 30 | 1.5 |
| سلمہٗ / سلمہا | Gulzar | 2.52 | 15 | 1.6 |
| "ہمراہ", programme title | Gulzar | 2.18 | 13 | 1.7 |
| "دعوتِ ولیمہ" (programme) | Gulzar | 3.70 | 22 | 1.6 |
| Venue name | Gulzar | 3.03 | 18 | 1.6 |
| Closing line | Gulzar, gold-text | 2.35 | 14 | 1.8 |
| QR captions | Nastaliq 400 + tiny Latin caption | 1.18 / 1.0 | 7 / 6 | 1.6 |

### 4.3 The programme band (new)
```
RTL reading order →  (start = right)
┌──────────┬────────────────────────────────────────────┬──────────┐
│  ┌────┐  │                دعوتِ ولیمہ                    │  ┌────┐  │
│  │ QR │  │           (برائے احباب و خواتین)              │  │ QR │  │
│  │cal │  │      مورخہ ۲۷ مارچ ۲۰۲۷ء بروز ہفتہ               │  │map │  │
│  └────┘  │  آمد: ……… ۹ بجے شب   ◆   طعام: ……… ۱۰ بجے شب   │  └────┘  │
│ اسکین کریں │   بمقام: ٹیولپ لان …… شاہراہِ فیصل، کراچی        │ اسکین کریں │
│ کیلنڈر میں │                                            │ مقام کا   │
│ محفوظ کریں │                                            │ نقشہ      │
│Add to cal.│                                            │Directions│
└──────────┴────────────────────────────────────────────┴──────────┘
```
- **Calendar QR on the start side** (next to the date), **map QR on the end side** (next to the venue line).
- QR size **14.3u (30 mm at A4, 21 mm at A5)** plus the 4-module quiet zone inside an ivory square with a 0.15u gold frame outside the quiet zone. Modules are ink-900 for maximum scan contrast.
- Captions: Urdu (Nastaliq, 7 pt) plus tiny English (6 pt) for non-Urdu readers.
- Optional Hijri date line under the Gregorian date (only if provided).

### 4.4 Other blocks (top → bottom)
1. Bismillah → verse → translation + reference `(سورۃ الروم: ۲۱)`.
2. Ornament.
3. Greeting row: **محترم و محترمہ** `[name in Gulzar 12 pt, or dotted line 18u]` · **السلام علیکم ورحمۃ اللہ وبرکاتہ** (space-between).
4. "اللہ ربّ العزت کے بے پایاں فضل و کرم سے ہمارے لختِ جگر".
5. Groom line (honorific · **name** · سلمہٗ) + lineage pair (side by side, gap 4u).
6. "ہمراہ" with hairlines on both sides.
7. Bride line + lineage pair.
8. Formal paragraph (justified, last line centred, 600 weight as in the template).
9. Dua box between gold hairlines (Arabic + Urdu translation).
10. "چشم براہ و دعا گو" heading with side rules, then hosts (side-by-side pair + line).
11. "نظام الاوقات ان شاء اللہ" heading with side rules.
12. **Programme band** (§4.3).
13. Ornament.
14. Closing: "آپ کی تشریف آوری ہمارے لیے باعثِ مسرت و افتخار ہوگی" (Gulzar, gold-text) → "براہِ کرم وقت کی پابندی فرما کر ممنون فرمائیں" → "برائے رابطہ: [name] [phone, LTR]" (or a dotted line if not configured).

---

## 5. Personalisation on the card
| Input | Result |
|---|---|
| `?to=ناصر صاحب&s=mm` | "محترم و محترمہ **ناصر صاحب**" (Gulzar) |
| `s=m` / `s=f` / `s=x` | "محترم" / "محترمہ" / no prefix |
| no `to` | "محترم و محترمہ ………" (dotted line for handwriting) |
| Long names (> 28 chars) | Step down one size, then wrap under the salaam (no overflow) |
| `document.title` | "Walima Invitation – Umar & Abeera – ناصر صاحب" (Chrome uses it as the PDF filename) |

---

## 6. Screen behaviour & toolbar

### 6.1 Screen view
- Background: `--sand`, with the card centred: `width: min(100% - 24px, 820px)`, `--shadow-2`.
- Pinch-zoom **allowed** (no `maximum-scale`). On phones the card is a scaled artboard, and the main site is the readable version.
- Fonts: a soft skeleton fade (opacity 0 → 1) when fonts are ready, at most 1.2 s, to avoid a visible font swap on the card.

### 6.2 Toolbar (screen-only, sticky top, hidden in print)
| Control | Behaviour |
|---|---|
| **← دعوت نامہ / ← Invitation** | `history.back()` if we came from index, otherwise `index.html` with the same personal params |
| **🖨 پرنٹ / PDF** (primary) | Fonts-ready guard → `window.print()` |
| **کاغذ: A4 ▾** | Select A4 / A5 / Letter. Swaps the `<style id="page-size">` and remembers the choice (localStorage) |
| **⤓ تصویر / Image** | Share (mobile, files) or download the pre-rendered `walima-card-umar-abeera.jpg` (generic, no guest name; the tooltip explains: use Print → Save as PDF for a personalised copy) |
| *(edit mode only)* **✎ ترمیم ختم** · **💾 HTML محفوظ کریں** | As in your original: edit text in place and download the edited HTML. Enabled only with `?edit` |

Toolbar text follows `lang` (Urdu by default).

---

## 7. Print specification

### 7.1 CSS
```css
@page { size: A4 portrait; margin: 0; }                /* replaced by #page-size for A5 / Letter */
@media print {
  html, body { margin: 0; background: #fff; }
  .toolbar, .screen-only { display: none !important; }
  .card { width: 210mm; height: 297mm; margin: 0; box-shadow: none;
          break-inside: avoid; page-break-inside: avoid; }
  *, *::before, *::after { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  [contenteditable] { outline: none !important; background: none !important; }
}
```
`#page-size` variants:
- **A5:** `@page { size: A5 portrait; margin: 0 }` + `.card { width:148mm; height:210mm }`
- **Letter:** `@page { size: letter portrait; margin: 0 }` + `.card { width:197.6mm; height:279.4mm; margin:0 auto }`

### 7.2 Batch mode (A22)
`card.html?batch=1` renders one card per guest from `sessionStorage['walima.batch']` (written by `host.html`). Each card is a `.card` with `break-after: page` (except the last). The toolbar shows "N cards ready · Print all".

### 7.3 Fonts-ready guard
```js
async function printCard() {
  await Promise.all(['400 20px Gulzar','400 16px "Noto Nastaliq Urdu"','700 16px "Noto Nastaliq Urdu"','400 20px Amiri']
    .map(f => document.fonts.load(f)));
  await document.fonts.ready;
  window.print();
}
```

### 7.4 Engine notes
| Browser | Notes |
|---|---|
| Chrome / Edge (desktop & Android) | Honour `@page size`, `margin:0` and `print-color-adjust`. Primary target; automated via Playwright `page.pdf()` |
| Firefox | Honours `@page size` (v95+) and `print-color-adjust` (v97+). Manual check |
| Safari (macOS/iOS) | Ignores `@page size` and uses the selected paper. Our card is exactly A4 in width, so it fits A4. On Letter it is scaled by Safari. Manual check (iPhone: Share → Print → pinch to PDF) |

---

## 8. Card images (generated by `npm run images`)
- `walima-card-umar-abeera.jpg`: A4 at 200 dpi (1654×2339), ≤ 700 KB. Used by "Save image" and good for WhatsApp forwarding.
- `card-preview.webp`: 600 px wide thumbnail for the site's card section.
- Both are captured from `card.html` (no guest name) after `document.fonts.ready`, so they always match the real card.

---

## 9. Content corrections & questions (to confirm; see [10](10-open-questions.md))
1. Real **date**, **arrival** and **dinner** times, **venue** (name, address) → C1.
2. **"خلف"** in both lineage lines → C9 (suggested پوتا / پوتی if paternal grandfathers are meant).
3. **Contact** line: name + number, or keep blank for handwriting.
4. Optional **Hijri date** line.
5. Cosmetic: `(برائے احباب و خواتین)` spacing → C12.
6. All Quranic text and the dua stay **exactly as provided**. No edits to sacred text.

---

## 10. Card-specific tests (full catalogue in [08](08-testing-strategy.md))
- **CD-***: structure; personalisation (`to`, `s`, long names, XSS strings); toolbar; edit mode; batch mode; back link; container-unit fallback.
- **PR-***: PDF per paper size has **exactly 1 page** (batch: N pages); render to PNG at 150 dpi and compare against the visual-review baseline; **gold border pixels present** (colour sampling at the frame); **fonts embedded** in the PDF (PyMuPDF font list contains Gulzar, Noto Nastaliq Urdu, Amiri); nothing clipped at the safe inset.
- **QR-04/05**: both QR codes decode from the rendered PDF at 150 dpi and 300 dpi with two decoders, including after a simulated print blur (Gaussian σ = 1 px) to mimic ink spread.

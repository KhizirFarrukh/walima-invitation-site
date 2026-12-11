# 13 · Date wording, scroll cue, dark by default with a full light mode

Requested 11 December 2026. Three changes, plus one fix that came in while they were being planned.

## 0. Fix: the gold names lost the tail of «خ» in the card picture (done first, 6d20db7)

- **Cause.** The gold foil is a gradient painted with `background-clip: text`. A background is painted only
  inside its element's box, so the deep tail of «خ» in «فرخ» was cut off where it hangs below the line. The PDF
  prints the names in solid gold ink, so it was whole there.
- **Fix.** `.gold` (card) and `.hero__name` (site) get `padding-block: .3em .55em` and the same negative margins.
  The painted box now covers the tall letters and tails, and the layout does not move (measured: identical).
- **Tests.**
  - CD-15 (card) and DS-02 (site hero, both languages) draw each name alone twice, in gold and in solid ink, and
    check that the gold reaches as far as the ink on all four sides (within 1.5 px).
  - Without the fix, CD-15 fails by 4 px and DS-02 by 2 px.

## 0b. The photography note is about the bride (requested during this work)

| | Before | After |
|---|---|---|
| English (site) | Kindly refrain from taking photos and videos on mobile phones. | Kindly refrain from photographing or filming the bride. |
| Urdu (site, card, root card template) | براہِ مہربانی موبائل فون سے تصاویر اور ویڈیوز بنانے سے اجتناب فرمائیں | براہِ مہربانی دلہن کی تصاویر اور ویڈیوز بنانے سے اجتناب فرمائیں |

The Urdu keeps the card's polite opening and closing; only "with mobile phones" becomes "of the bride".
The card picture, preview and PDF are regenerated from the card page.

## 1. The date reads "17 January, 2027 (Sunday)" everywhere

Every date on the site was already the right day, 17 January 2027, a Sunday. The change is the English wording:
one form, day first, everywhere.

| Where | Before | After |
|---|---|---|
| Hero, programme card, footer (`display.en.dateLine`) | Sunday, 17 January 2027 | 17 January, 2027 (Sunday) |
| Host tool messages (`{date}`) | Sunday, 17 January 2027 | 17 January, 2027 (Sunday) |
| Page description and link preview text (`<meta>`) | Sunday 17 January 2027 | 17 January, 2027 (Sunday) |
| Link preview picture (`og-image.jpg`) | Walima · Sunday, 17 January 2027 | Walima · 17 January, 2027 (Sunday) |
| Urdu (card and site) | ۱۷ جنوری ۲۰۲۷ء بروز اتوار | unchanged: already day first, then «بروز اتوار» ("on Sunday"), as on the printed card |

**The "In your local time" line is removed.**
- It showed the event in the visitor's own time zone, but only to visitors whose phone is set to another time zone.
- For family abroad it could show another day, for example Monday 18 January in Australia. It also used a short
  form ("Sun 17 Jan").
- Both conflict with "the date is 17 January, 2027 (Sunday) everywhere" and with the earlier decision that this is
  a local event.

**Guards.**
- `checkConsistency` requires `display.en.dateLine` to be exactly `{date} ({weekday})`, and `display.en.date` to be
  `D Month, YYYY`.
- New unit test DT-01 reads every site page, the link preview template and the generated messages. It fails if any
  English date there is not exactly the configured line.
- The countdown and the calendar entry are unaffected (the calendar stores the time, not words).

## 2. Scroll cue after the envelope opens

**Problem.** The hero already had a small down-arrow at its bottom edge. On most phones that edge is below the
fold, because the hero is taller than the screen:

| Screen, language | Hero height | Screen height |
|---|---|---|
| 360 × 740, English | 794 | 740 |
| 390 × 844, Urdu | 887 | 844 |

The arrow also nudged only three times, starting at page load, while the envelope still covered it. So nobody saw it.

**Design.**
- **Placement.** Pinned to the bottom centre of the screen, not of the hero, so it is always in view.
- **What it shows**, top to bottom:
  - a small label, "Scroll down" / «نیچے اسکرول کریں»;
  - a fine gold thread, about 2.4rem tall, with fading ends;
  - a gold chevron.
- **Animation: a bead on a thread.**
  - A small glowing gold diamond, the four-point form of the 8-point star used across the site, slides down the
    thread and fades as it reaches the chevron.
  - The chevron dips and brightens as the bead arrives; the cycle repeats every 2.2 s.
  - It reads as a "pull" downwards without bouncing, and uses only the site's own motifs: gold hairlines, the star
    and the arch's stroke weight.
  - It is a compositor-only animation (transform and opacity), so it costs no main-thread time.
- **Legibility.** A soft fade (scrim), in the colour of the hero's lower edge, rises about 7rem from the bottom of the
  screen behind the cue. It keeps the label readable over any content and suggests that the page continues.
- **When it appears.**
  - After the envelope opens: once the hero's entrance has settled (about 1.3 s), it fades up.
  - Also on a visit without the envelope (returning guests), if the page is at the top.
  - Never on deep links (`?cal`, `?map`), or when the page opens already scrolled.
- **When it leaves.** On the first scroll of more than 24 px it fades out in 0.3 s and is removed. It does not come
  back.
- **Taps go through.** The cue is a visual hint (`aria-hidden`, `pointer-events: none`). Buttons under it on small
  phones stay tappable, and screen-reader users navigate by headings and the skip link. The old focusable arrow
  link is removed.
- **Reduced motion.** No travelling bead: the label, thread and chevron stand still and only fade in and out.
- **Print.** Hidden.
- **Theme.** Gold on the dark hero, deep gold on the light hero, with the scrim taken from the hero's own colour.

**Tests.**

| ID | Checks |
|---|---|
| SC-01 | After the envelope opens, the cue appears within 3 s, pinned to the bottom of the screen, in the page's language |
| SC-02 | Scrolling past 24 px removes it, and it stays gone after scrolling back to the top |
| SC-03 | Taps pass through it: on a 360 px phone a button under it still receives the click |
| SC-04 | Reduced motion: nothing moves |
| SC-05 | Never shown on `?cal` |
| SC-06 | Its animation is compositor-only (transform and opacity) |

## 3. Dark by default; light mode is light from top to bottom

**Default.**
- Dark, whatever the device setting. A guest's own choice (the `walima_theme` cookie) still wins and is remembered.
- The device-setting listener is removed.

**Problem.** The top bar, hero, envelope backdrop, card band and footer were emerald in both themes. In light mode
only the middle of the page changed.

**Approach.** These "bands" get their own colour roles (`--band-*`):
- In dark they hold today's emerald values, so the dark look does not change.
- In light they switch to ivory, parchment and sand with gold and emerald ink, like the printed card.

| Role | Dark (unchanged) | Light |
|---|---|---|
| Hero background | emerald radial (700 → 900 → 950) | ivory radial (#FFFDF8 → #F8F2E6 → #F0E7D4) |
| Envelope backdrop | emerald radial (800 → 950) | ivory radial (#FFFDF8 → #EFE6D2); the envelope itself stays emerald |
| Card band | emerald-900 | #F1EADB |
| Footer | emerald-950 | #EAE0CC |
| Text on bands | gold-100 | ink-700 |
| Strong (date, countdown numbers, card title) | ivory | emerald-900 |
| Soft (Bismillah, venue, countdown label, footer date, envelope hint) | gold-200 | gold-text #82631F |
| Titles (Urdu label, envelope title, footer names) | gold-200 | emerald-900 |
| Accent (ampersand, English label, eyebrow) | gold-300 | gold-text |
| Arch frame | gold-500 | gold-600 |
| Names | light foil | the card's deeper foil |
| Chips, pills, switches | ivory at 7%, gold hairline | white at 60%, gold hairline |
| Ghost buttons on bands | gold-100 text | emerald-800 text |
| Focus ring | gold-200 | emerald-700 |

- **Browser colour and overscroll.**
  - Address-bar colour (`theme-color`): #0E3B2E in dark, #FFFDF8 in light.
  - Overscroll background: emerald-950 in dark, #EAE0CC in light.
  - The boot script sets both before first paint, and `setTheme` keeps them in step.
- **Unchanged.** The invitation card (static by decision), the host tool, and print (always the light paper look).

**Tests.**

| ID | Checks |
|---|---|
| TH-01 (rewritten) | No saved choice: dark, even when the device prefers light |
| TH-02 (rewritten) | Switching to light changes the page in place, is remembered, and applies before first paint |
| TH-06 (rewritten) | The address-bar colour follows the theme |
| TH-07 (new) | In light mode no band stays dark: sampled screenshots of the top bar, hero, envelope backdrop, card band and footer are light. In dark mode they are dark |
| DS-01 | Contrast runs in both themes |
| TH-03 | axe runs in both themes |
| VR-02 | Baselines re-recorded (English hero now light, Urdu dark) |

## Order of work

1. Write this plan.
2. Date: config, validation, meta tags, link preview picture, local-time removal, DT-01.
3. Theme: band roles, light values, default dark, theme-color, tests.
4. Scroll cue: markup, CSS, script, SC tests.
5. Re-record baselines and screenshots; full test run; Lighthouse spot check.
6. Commit, push, verify the live site.

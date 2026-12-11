# 14 · Growing vines, smoother scrolling, a simpler card section, the big timer, «شیخ»

Requested 11 December 2026, in two messages. Built and tested as one batch, pushed once at the end.

| # | Request | Where |
|---|---|---|
| 1 | The floral vines beside the letter should look as if they grow | Letter section (`.letter__vine--a`, `--b`) |
| 2 | Scrolling feels jittery: make it smooth and polished | Whole page |
| 3 | The card section: no texts, only the card preview, a big "Save card image" button and a small PDF/print button | `#card` |
| 4 | "Muhammad Farrukh Chawla" becomes "Sheikh Muhammad Farrukh Chawla" | Hosts list (site, card, root card template) |
| 5 | Tapping the countdown opens a big timer with seconds; the page is blurred behind it; a tap anywhere closes it | Hero countdown |

## 1. The vines grow

- **What you see.** When the letter comes into view, each vine draws itself along its stem from the root to the
  tip, about 2.2 s. The three side branches start as the stem passes them. Each leaf unfurls (scales up from its
  base on the stem and fades in) just after the stem reaches it. The four buds open last with a small pop.
- **How.**
  - The artwork stays one `<symbol id="vine">`. Without JavaScript, each vine is a plain `<use href="#vine">`
    and shows whole, as before.
  - With JavaScript, the `<use>` is replaced by a copy of the symbol's parts the first time the letter is close
    to the screen. Only then can each path and leaf be animated separately.
  - Stem and branches: `stroke-dasharray` equal to the path's length, with `stroke-dashoffset` animated from the
    full length to 0.
  - Leaves and buds: `transform` and `opacity`, with the transform origin at the leaf's own base
    (`transform-box: view-box`, origin at its translate point). The start time comes from how far along the stem
    the leaf sits (the stem is sampled with `getPointAtLength`).
  - Web Animations, finite, `fill: backwards`. Nothing is left running, and the vine ends exactly as drawn.
  - Runs once per page view. The second vine starts 250 ms after the first.
- **Reduced motion, print, no JS.** The vine shows whole, with no animation.

## 2. Smoother scrolling

### What was measured

Measured with Chromium on this PC: a real compositor scroll gesture, 1366×900 and a 390×844 phone at DPR 3 with
4–6× CPU throttling, plus a run with the real GPU. The scripts are in the git-ignored `artifacts/perf/`.

- **No repaints while scrolling.** Once the entrance animations are over, a full swipe causes no paint and no
  layout in Chrome. The page is not doing heavy main-thread work while it moves.
- **Style recalcs.** About 7 per scroll step. All of them come from the reveal transitions running while
  the user scrolls.
- **The hero shimmer.** The one-off gold sweep across the hero names repaints the whole page layer and the arch on
  every frame (55 full-page paints in one swipe on the throttled phone), because the names have no layer of their
  own.
- **The dock.** Each time it slides in or out, its height is written to a custom property on `<html>`. That
  restyles every element and lays out the whole document in the middle of a scroll. On phones, its
  `backdrop-filter: blur(12px)` is redrawn on every frame while content moves under it (the most expensive kind
  of effect on low-end Android GPUs).
- **Real GPU.** A few percent of frames drop on desktop with or without patterns, shadows or masks; the
  measurements are noisy and none of these is a clear cause.
- **What it feels like.** Sections are hidden until 8 % of them is on screen, then slide 18 px over 650 ms.
  Content moves at a different speed from the finger and appears late, which reads as jitter even when every
  frame is on time.

### Changes

| Change | Why |
|---|---|
| Reveals start as soon as a section edge enters the screen (threshold 0, bottom margin −4 %), travel 10 px, last 450 ms, stagger 60 ms | Less movement against the scroll, nothing late or blank |
| Sections already above the screen (after a jump or a fast fling) are shown at once, with no animation | No catching-up animations behind the reader |
| The dock is solid (no blur), 97 % opaque | Removes the most expensive effect on phones |
| The dock's height is measured once into `--dock-space`; showing or hiding the dock toggles a class on `<html>` instead of writing a custom property | Targeted restyle only; no whole-document style and layout mid-scroll |
| The hero names get their own layer only while the shimmer runs (`will-change: transform`, removed after) | The sweep repaints only the names, not the page |
| The hidden scroll cue is removed from rendering after it fades (already `hidden`) | No change; checked |

### Tests

- **PF-01** (Chromium). After the entrance animations, a full scroll gesture down and up the page triggers at
  most 2 layouts. Style recalcs are counted per scroll step and must stay below the old value.
- **PF-02.** The dock has no `backdrop-filter`. Showing and hiding the dock does not set a custom property on
  `<html>`.
- **MO-01 and MO-02** still pass: animations use only compositor-friendly properties and are finite.

## 3. The card section: preview and two buttons

- **Removed.** The eyebrow "Invitation card / دعوتی کارڈ", the title "The printable card / دعوت نامہ پرنٹ کریں"
  and the paragraph "View, save or print the full invitation card… / مکمل دعوتی کارڈ دیکھیں…".
- **Kept.** The tilted card preview, centred. It still links to the full card.
- **Two buttons under it, in one row.**
  - Small square button with a printer-and-page icon and a tiny "PDF" caption. It opens `card.html`, where the
    card is shown full size and can be printed or saved as a PDF. Its accessible name and tooltip are "View or
    print the full card" / «مکمل کارڈ دیکھیں یا پرنٹ کریں».
  - Big gold button "Save card image" / «کارڈ کی تصویر محفوظ کریں» with the download icon. It downloads the JPEG
    as before.
  - English: print on the left, save on the right. Urdu: mirrored (print on the right), which follows the page's
    direction.
- **Accessibility.** The section keeps its heading for screen readers only («دعوتی کارڈ» / "Invitation card"),
  so the landmark keeps a name. Both buttons are at least 48 px tall.

## 4. «شیخ» / "Sheikh"

- The hosts line becomes «اہلیہ و جناب شیخ محمد فرخ چاؤلہ» / "Mr & Mrs Sheikh Muhammad Farrukh Chawla".
- Changed once in `event.config.json`; `npm run sync` writes it into the site, the card and the root card
  template. The groom's lineage already reads «ولد شیخ محمد فرخ چاؤلہ» / "Son of Sheikh Muhammad Farrukh Chawla".
- The card picture, preview and PDF are regenerated. The card ink checks (CD-14, CD-15) confirm the longer line
  still fits.

## 5. The big timer

- **Opening it.** The countdown (label and chips) becomes one button. Its accessible name is the time left plus
  "open the large timer" / «بڑا ٹائمر کھولیں». It has a hover lift and a press state, and works with a tap, a
  click, Enter or Space.
- **The overlay.** A modal `<dialog>` covering the screen.
  - Behind it, the page is blurred (14 px) and tinted with the theme's own colour.
  - In front: the label ("Until the walima" / the Urdu text), then days, hours, minutes and seconds in large gold
    numerals with their units, then the date line.
  - At the bottom: "Tap anywhere to close" / «بند کرنے کے لیے کہیں بھی ٹیپ کریں».
  - Urdu uses Urdu digits and reads right to left; English left to right.
  - Seconds update every second, aligned to the clock, only while the overlay is open. The minute-by-minute
    countdown on the page is unchanged.
- **Closing it.** A tap or click anywhere, Escape, or Enter or Space on the focused hint button. Focus goes back
  to the countdown. If the walima starts while the timer is open, it closes and the page shows the "happening
  now" note.
- **Motion.** The overlay fades and the numbers rise slightly (300 ms), and the seconds tick with a short
  fade. With reduced motion there is no movement.
- **When there is no timer.** On the day after the start, or while it is happening, the countdown shows a note
  instead of chips, and it is not a button.
- **Tests.**
  - TM-01: a tap opens the dialog, which shows seconds.
  - TM-02: the seconds advance (clock mocked).
  - TM-03: a tap anywhere closes it and focus returns.
  - TM-04: Escape closes it.
  - TM-05: Urdu digits and RTL.
  - TM-06: in the live and past states the countdown is not a button.
  - TM-07: axe passes with the timer open, in both themes.

## Order of work

1. Config (4), sync, regenerate images.
2. Card section (3).
3. Timer (5).
4. Vines (1).
5. Scrolling (2).
6. Tests; the full suite on all ten browser projects; visual baselines where the design changed on purpose.
7. AUDIT-GUIDE, README, progress log.
8. One commit and one push; verify live.

# Plan 17: nothing touches the arch; one hero layout whatever the language or font

## Reported (2026-12-11, with five screenshots)

1. After the envelope opens, a rounded rectangle surrounds the English names and runs over the arch lines. It is
   not there in Urdu, and a hard refresh removes it.
2. After a hard refresh "Huzaifa / Farrukh" wraps onto two lines. After switching to Urdu and back it is on one
   line and touches the arch.
3. On phones the Urdu buttons «کیلنڈر میں شامل کریں» and «مقام دیکھیں» touch or cross the arch lines.
4. Switching language back and forth changes the layout: the buttons are sometimes stacked and sometimes side by
   side, and the text wraps differently.
5. Wanted: no rectangle, and no name, text or button touching the lines, ever.

## Causes (measured)

- **The rectangle** is the browser's focus outline. When the envelope opens, the script moves keyboard focus to
  the names heading (`#hero-names`, `tabindex="-1"`), so screen readers start there. `:focus-visible` draws a
  3 px outline 3 px outside the heading, which is wider than the space inside the arch. A refresh skips the
  envelope, so there is no focus and no outline.
- **The arch is drawn stretched** (`viewBox 0 0 300 440`, `preserveAspectRatio="none"`). Its pointed top takes
  41 % of the arch's height, so:
  - the shape changes whenever the content's height changes (language, fonts arriving, countdown states, the
    guest greeting);
  - the names sit inside the narrowing curve.
- **The content box is wider than the inner line.** The inner line is 8.7 % in from each side (26/300). The side
  padding is `clamp(1.25rem, 6vw, 2.5rem)`, which is less than that at every width. Anything as wide as the
  content (a button row, a long line of text) reaches or crosses the line.
- **Layout depends on which font is on screen.** On a slow connection the web fonts arrive seconds after the
  first paint. The English display font's fallback (Palatino or Georgia) is about 20 % wider than Cormorant
  Garamond. So:
  - "Huzaifa Farrukh" fits on one line in Cormorant and wraps in the fallback;
  - the three buttons wrap into different rows depending on their label widths.
  - A language switch re-lays out the page, by then with the web font loaded, so the layout changes again.
- Clearance between the line boxes and the inner line, before the change: down to −19 px (English names at
  412 px) and −16 px (Urdu bismillah at 320 px); buttons 4 px from the line on desktop.

## Changes

1. **No outline on focus moved by script.** `[tabindex="-1"]:focus { outline: none }`. Focus still moves to the
   names for screen readers. Real controls keep their focus ring.
2. **The arch keeps its shape.** After layout, a script redraws both arch lines in the arch's own pixels:
   - the pointed top always has the original proportions (height 176/300 of the width);
   - the straight sides run down to whatever height the content needs.
   - A `ResizeObserver` redraws it when the content height changes (fonts, language, countdown).
   - The draw-in animation measures the real path length.
   - Without the script, the original stretched drawing remains.
3. **Content stays inside the inner line.** The side padding is the inner line's position (8.7 % of the arch
   width) plus a fixed clear space. The top padding puts the bismillah and the label in the wide part of the
   point, and the names below the point.
4. **The names: one line each, always.** Each name is `white-space: nowrap`, sized to the arch width (container
   units) so the longest name fits with room to spare. The English display font gets width-matched fallbacks
   (`@font-face` with `size-adjust` over local Georgia, Palatino Linotype, Iowan Old Style, Times New Roman and
   Noto Serif), so the layout is nearly the same before and after Cormorant Garamond arrives.
5. **The buttons: one column, equal width, in both languages and at every width.** They no longer depend on label
   widths. In the "today" and "live" phases, the map button is hidden and the other two stay in a column.

## Tests

- **HR-01** (all projects, both languages): no ink of the hero comes within 10 px of the inner arch line. "Ink" is
  everything the text and buttons paint, found by comparing a screenshot with the hero's content against one
  without it, frame hidden in both.
- **HR-02** (Chromium, both languages): the same with the web fonts blocked, i.e. the fallback fonts.
- **HR-03:** each name is on one line, and the buttons form one column of equal width, in both languages, with
  the fonts loaded and with the fonts blocked.
- **HR-04:** switching language and back gives exactly the layout of a fresh load: positions of the names, date
  and buttons within 1 px.
- **HR-05:** after the envelope opens, the names heading has focus and no outline.
- **HR-06:** the arch's point keeps its proportions: the curve ends at 176/300 of the arch width from the top,
  whatever the content height (with and without the guest greeting).
- Tool: `tools/check-hero-arch.mjs [url]` prints the clearance for each width, language and font state.

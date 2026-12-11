# 15 · Card wording, even word spacing, "Valima" and "Walay"

Requested 11 December 2026, with seven phone screenshots of the card. It is part of the same release as
[plan 14](14-vine-scroll-card-timer.md): one push when both are done.

## Changes

| # | Request | Where | How |
|---|---|---|---|
| 1 | «باسمہٖ تعالیٰ» is not vertically centred | Card | Measured on the ink: the space between the frame's inner line and the ink of «باسمہٖ تعالیٰ» must equal the space between its ink and the greeting row's ink (within 0.3u). |
| 2 | «تقریبِ» → «بتقریب» | Card title; and, for one wording everywhere, the envelope letter, the hero label and the letter title on the site, and the root card template | Text change |
| 3 | «بتقریب ولیمہ مسنونہ» in one line, not a staircase | Card (and root template) | The three words share one baseline (`align-items: baseline`); «ولیمہ» stays the large word |
| 4–7 | Spacing between words: «نسیم پیٹرول» and «میرے پیارے» too tight; the two names and «پروگرام ان شاء اللہ تعالیٰ» too loose | Card, every line | Even spacing, measured on the ink (below) |
| 8 | The Urdu zero «۰» looks like the colon's dots | Card times (and the site's Urdu times) | The colon is drawn smaller and lighter, so its two dots are clearly smaller than the zero |
| 9 | «بجے» after the time | Config: `display.ur.startTime` / `mealTime` → «۱۰:۰۰ بجے شب», «۱۰:۳۰ بجے شب» | One source: the card, the site and the host messages follow |
| 10 | «بمقام» before «گرینڈ پیلس» | Card (and root template) | A smaller lead word before the venue name, as on formal cards |
| 11 | QR caption «لوکیشن کے لیے اسکین کریں» instead of «مقام کا نقشہ» | Card (and root template) | `tools/lib/config.mjs` map QR text |
| 12 | "Valima", not "Walima", in English | Site, card page, host tool, calendar entry, link preview, page titles | Every English word "Walima" a person reads. File names, the web address (`walima-huzaifa-2027.vercel.app`), the `.ics` file name, cookies and code names stay as they are: changing them would break links and QR codes already shared. The calendar entry's `SEQUENCE` goes from 0 to 1, so calendars that already hold it update the title. |
| 13 | "Walay", not "Wale", in English | Config: bride's lineage, hosts list | Text change |

## Even word spacing (4–7, and "consistent spacing everywhere")

**The problem.** The card uses three Urdu fonts: Nastaliq for the text, Gulzar for the headings and Amiri for the gold
names. Each draws its space a different width, and letters such as «م», «ے», «ی» and «ل» reach into the space or away
from it. The gap a reader sees depends on the two words, not on the space character.

**Measured** with the new `tools/check-card-spacing.mjs`. It shows each word of a line on its own, records its ink row
by row, and reports the shortest distance between the ink of neighbouring words, diagonals included (Nastaliq words
step down to the left, so two words seldom share a height). Before the change, on the 8-inch card:

| Line | Gaps (share of the line's font size) |
|---|---|
| Paragraph (reads well) | 0.18–0.36, median about 0.29 |
| «میرے پیارے» | −0.09 (overlapping) |
| «نسیم پیٹرول» | 0.00 and −0.04 (touching) |
| «ویڈیوز بنانے», «محمود پلاسٹک» | 0.05, 0.10 |
| The two names | 0.44 |
| «پروگرام ان شاء اللہ تعالیٰ» | 0.35–0.44 |
| «جناب شیخ», «فیروز محمود», «سلمان نسیم» | 0.64–0.79 |

**The fix.** Once the fonts have loaded, the card page measures each pair of neighbouring words on a canvas, in the
same font, and gives the second word the smallest margin (or the largest pull) that meets three conditions:
1. **Clear ink all round:** the shortest distance between the two inks, diagonals included, is at least 0.3 of the
   font size (for a pair of different sizes, the smaller one).
2. **An even mean gap:** the average sideways space over the letter body, from 0.7 em above the baseline to 0.1 em
   below, is at least 0.55 em. Tall strokes and deep tails are left out.
3. **Columns apart:** over the body of the line (1 em above the baseline to 0.1 em below), the first word's leftmost
   ink and the second word's rightmost ink are at least 0.12 em apart. This catches a leaning head such as the «ش» of
   «شیخ», which seemed to touch «ولد» although the inks never met. The condition is dropped once the inks are 0.5 em
   apart, as under a high head like «نسیم» after «سلمان».

Other details of the pass:
- Each margin is limited to between −0.35 em and +0.6 em.
- The margin is in `em` on a span around the word, so it scales with the card at every size.
- A word's baseline comes from its font's ascent and descent. An inline-block probe would also give it, but it
  re-broke the balanced QR caption while it was there, and «کے لیے» came out overlapping.
- It runs again after a line is edited on the card page. "Save HTML" saves the plain spaces, and the saved copy
  spaces its words itself when it is opened.
- Without JavaScript, the text keeps the plain spaces.

**Result** (the same tool, at 2× pixel density): every gap now has 0.23–0.60 em of clear ink. The middle 80 % of gaps
lie within 0.25–0.39 em in Chromium and 0.25–0.42 em in WebKit (before: −0.09 to 0.81 em). The large values are
the leaning heads above.

**Test CD-16** checks the result with the screenshot tool, which is independent of the page's own canvas
measurement. It runs in Chrome and Safari, at 2× density. It requires:
- every gap at least 0.18 em of clear ink and at most 0.66 em;
- below 0.4 em of clear ink, the columns at least 0.03 em apart;
- the two names and «پروگرام ان شاء اللہ تعالیٰ» at most 0.42 em;
- the middle 80 % of gaps within 0.2 em of each other.

## Other details

- **Bismillah centring.** «باسمہٖ تعالیٰ» sat 1.3u below the frame's inner line, while its ink almost touched the
  tall letters of the greeting row.
  - Now: the content starts 0.3u lower, the bismillah moves 0.65u up and the greeting 0.7u down.
  - Desktop: 0.90u above and 0.65u below. Phones: 0.72–0.96u above, 0.54–0.98u below. At phone size the marks of
    «تعالیٰ» land a pixel higher or lower from one screen to the next.
  - CD-17 allows a difference of 0.3u on desktop (measured at 2×) and 0.5u on phones.
- **Room for the new words.** «بجے» widens the times and «بمقام» the venue line, and the tall «گ» of «گرینڈ» came
  within 0.39u of the second time on a Pixel. The venue line now has 1.5u above it and −0.3u above the address, so
  the column keeps its height. The title's top margin is 0.7u (was 0.9u).
  - With the longest test name in the greeting, every pair of lines keeps at least 0.58u of clear ink (CD-14).
- **The colon.** `.times__time` wraps «:» in an inline span: 62 % size, regular weight, raised 0.2 em, with 0.1 em
  either side.
  - An inline-block span reversed the digits («۰۰:۱۰»), so it stays inline, inside the number's left-to-right run.
  - The site's Urdu programme times get the same span (added at runtime). The root template gets it too.
- **«بمقام»:** a separate span (not part of the venue name in the config), in the text font at the body size, on the
  venue name's baseline. The root template has it too.
- **QR caption:** wraps onto two short balanced lines under the code, centred (also in the root template).
- **Link preview:** it has no spacing pass, so its venue line uses `word-spacing: .3em` (and the date `.12em`); Nastaliq
  set «گرینڈ پیلس» as one word. The image generator now uses the site's self-hosted fonts for the preview, so it
  needs no network.
- **Root template:** gets the wording, «بمقام», the colon and the caption. It is the editable design original, so it
  keeps plain spaces (no spacing pass).

## Tests

- **Updated:** the Urdu times, the "Valima" texts, the QR caption and the card's ink clearance (CD-14).
- **New:**
  - CD-16: even word spacing.
  - CD-17: bismillah centred.
  - CD-18: the title on one baseline, «ولیمہ» over 1.5 times the size of the other two.
  - CD-19: the times read «۱۰:۰۰ بجے شب», the digits are in order on the page, and the colon is at most 70 % of the
    size and lighter.
- **Test infrastructure:** the QR decoder (zxing-wasm) loads its WebAssembly from `node_modules` instead of a CDN,
  so the print tests no longer fail when the network is slow.
- **SY-07:**
  - an English "Walima" anywhere a person reads it fails: the pages, the calendar file, the root template, the
    config and the preview template; the calendar's PRODID now says "Valima" too;
  - "Wale" fails too;
  - the calendar `SEQUENCE` must be at least 1.

# Plan 16: share the card picture, share button also copies, faster loading

## Requests

1. In a desktop browser the card preview is an empty cream square at first and fills in later. The whole page is also slow to load on desktop. It is fine on mobile.
2. Add a share button for the invitation card. It shares the card **picture** (not a link), for example straight into WhatsApp.
3. The site's share button (top bar and footer) copies the invitation link to the clipboard **and** opens the share menu.

## Findings (measured 2026-12-11)

- This computer's connection to the Vercel edge (bom1) was very slow at the time: `curl` downloaded the 209 KB Gulzar font at about 6 KB/s (34 s) and the card JPEG at about 12 KB/s. The phone is on a different connection, which is why it looked fine there.
- Two things in the site make a slow connection worse:
  - `card-preview.webp` has `loading="lazy"`. It only starts downloading when the section is close to the screen, so on a slow connection the empty frame is visible for seconds. There is no placeholder, so the frame is a flat cream square.
  - Every file, fonts included, is sent with `Cache-Control: public, max-age=0, must-revalidate`. Every visit asks the server again for every font and image (a round trip each, about 1–2 s each here) before anything can be reused.
- Unthrottled at desktop size: first paint at 1.4 s, one 68 ms long task, the preview decoded 3 ms after scrolling once it was downloaded. The page itself does no heavy work. The time goes to the network.

## Changes

### A. Preview never blank

- `index.html`: the preview `<img>` loads eagerly (`loading="eager"`, `fetchpriority="low"`). It starts with the page but gives way to the first-screen fonts.
- A tiny blurred copy of the card (24 px WebP, under 1 KB, as a `data:` URL; the CSP already allows `data:` images) is the frame's background. Until the real picture arrives, the frame shows a soft image of the card instead of a cream square.
- `tools/make-images.mjs` makes the tiny copy from the same card picture and writes it into `index.html` between `/* lqip:start */` and `/* lqip:end */`, so it always matches the current card.

### B. Caching (vercel.json)

- `/assets/fonts/*`: `public, max-age=31536000, immutable`. The font files never change; if one ever does, it gets a new file name (noted in AUDIT-GUIDE.md).
- Other `/assets/*` (card picture, preview, link picture, icons): `public, max-age=3600, stale-while-revalidate=86400`. A repeat visit shows them at once. After a card change, a guest who visited within the hour may see the old picture until they reload; after that hour the browser gets the new one in the background.
- Pages, the `.ics` file and `event.config` data: unchanged (`max-age=0, must-revalidate`), so wording changes show at once.

### C. Card share button

- Card section buttons, left to right in English and mirrored in Urdu:
  - the PDF/print button (small, square);
  - "Save card image" (gold, large);
  - a new **Share** button (small and square like the PDF button, with the share icon and the caption "Share" / «بھیجیں»).
- On a narrow phone the three buttons stay on one row: the side buttons and the gold button's padding get smaller below 480 px.
- What it does:
  1. When the card section comes within about one screen of view, the page fetches `assets/walima-card.jpg` in the background (low priority) and keeps it as a `File` (`walima-card-huzaifa-anabia.jpg`). By the time the guest presses Share, the picture is ready. Safari only lets a page open the share menu shortly after a tap, so the file should not be downloaded after the tap.
  2. Press → if the browser can share files (`navigator.canShare({ files })`: Android, iPhone, iPad, Chrome/Edge on Windows and Mac, Safari on Mac) → the system share menu opens with the picture alone (no link, no text), so WhatsApp receives an image.
  3. If the guest closes the menu, nothing else happens.
  4. If the browser cannot share files (Firefox on a computer, older browsers), the picture is copied to the clipboard as PNG (browsers only accept PNG there), with the toast "Card image copied, paste it into a chat" / «کارڈ کی تصویر کاپی ہو گئی، چیٹ میں پیسٹ کریں». WhatsApp Web and desktop take a pasted image.
  5. If the clipboard is refused too, the picture downloads, with the toast "Card image saved" / «کارڈ کی تصویر محفوظ ہو گئی».
  6. If the browser says the tap was too long ago (Safari on a very slow connection, when the picture was not ready yet), the toast says "Card ready, tap Share again" / «کارڈ تیار ہے، دوبارہ بھیجیں دبائیں». The second tap shares at once.

### D. Site share button copies and shares

- On a tap, the link copy starts first. A page cannot write to the clipboard once the share menu has taken focus, and Chrome uses up the tap when the menu opens.
- Then, in the same tap, the share menu opens with the same title, message and link as before.
- When the copy succeeds, the toast "Link copied" shows (under the menu on phones, visible once it closes).
- Without a share menu, the copy happens alone, as before.

## Tests

- **SH-01** (changed): the share button shares the link and message **and** copies the plain link.
- **SH-02** (unchanged): without native sharing the link is copied, with the toast.
- **SH-04** (new): the card Share button shares exactly one JPEG file named `walima-card-huzaifa-anabia.jpg`, larger than 50 KB, with no `url` or `text`.
- **SH-05** (new): with no file sharing, it copies a PNG to the clipboard and shows the toast. With the clipboard refused too, it downloads the picture.
- **SH-06** (new): the three card buttons fit on one row on the smallest phone, with the PDF button first (left in English, right in Urdu), and every button is at least 44 px tall.
- **PF-03** (new): the preview image is not lazy, and the frame has a `data:` background before the picture loads.
- **SY-08** (new, unit): `vercel.json` gives the fonts a one-year immutable cache and the pages no cache, and the tiny copy in `index.html` matches what `make-images` produces.
- Visual baseline and the full suite re-run. Push once at the end, then `verify:prod`, the live headers checked with `curl -I`, and AUDIT-GUIDE.md updated.

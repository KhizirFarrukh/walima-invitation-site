# Valima invitation — Huzaifa & Anabia

> **Auditing this project?** Start with [AUDIT-GUIDE.md](AUDIT-GUIDE.md): architecture, data flow, security, tests and a verification checklist.

A static invitation website with a printable card, for the Valima on **17 January, 2027 (Sunday), 10:00 PM** at **Grand Palace, Shahrah-e-Faisal, Karachi**.

**Live:** https://walima-huzaifa-2027.vercel.app/ (the host tool: https://walima-huzaifa-2027.vercel.app/host.html)

| Page | What it is |
|---|---|
| `site/index.html` | The invitation guests open. It has an envelope intro and the full text in **English or Urdu** (the switch at the top; English first). It also has a light or dark theme, a countdown (tap it for a big timer with seconds), **Add to calendar** (a `.ics` file with reminders 1 day, 1 hour and at the start), **Directions**, QR codes and sharing. |
| `site/card.html` | The printable **square Urdu card**: 8 × 8 in for the press, or A4 / A5 / Letter with trim marks for home printing. It can carry the guest's name. It looks the same whatever language or theme the site is in. |
| `site/host.html` | A **private** tool for the family: personal links, WhatsApp messages, bulk lists with "sent" ticks, CSV export, and printing all cards. It is not linked from the invitation. |
| `Walima Invitation Card.html` | Your original card template, reworked into a wide square card with the final text. It opens straight from the folder. |

Everything a guest reads comes from **`event.config.json`**. The *sync* step copies it into the pages, the calendar file and the QR codes.

---

## Publishing

Every push to `main` on GitHub (`KhizirFarrukh/walima-invitation-site`) goes live on Vercel within a minute. There is nothing else to run.

- **Upload filter:** `.vercelignore` lets only `site/` and `vercel.json` be uploaded, so the scans and photos never leave this computer.
- **Checking the live site:** `npm run verify:prod` checks pages, headers, the calendar file's type, the link preview, that private files are not served, and a real envelope opening on Android and iPhone engines.

---

## Changing the details

### A. In the browser only (no computer setup)
1. On github.com open the repository, then **`event.config.json`**, then the ✏️ pencil.
2. Change the text (keep the quotes and commas as they are), then **Commit changes**.
3. Within about a minute, the **Sync** action (the *Actions* tab) copies the change into the pages and commits it. Vercel then publishes it.
   - For a minute in between, the live pages still show the old text.
   - If the edit broke the file (a missing comma, for example), the action fails with a message and nothing changes on the site. Fix the file the same way.
4. **What this does not do:** remake the **pictures**: the card image, its preview, and the WhatsApp link-preview image. If you change text that appears on the card, run `npm run images` on a computer once (see B).

### B. On a computer
Needs [Node.js](https://nodejs.org) 20 or newer. Once: `npm install`.

| Task | Command |
|---|---|
| See the site on this computer | `npm run serve` → http://localhost:4173 |
| …and on your phone (same Wi-Fi) | `npm run serve:lan` → open the address it prints |
| After editing `event.config.json` | `npm run sync` |
| After changing the card's look or text | `npm run images` (card picture, preview, link-preview image) |
| Print-ready PDFs | `npm run pdf` → `artifacts/print/` (square, A4, A5, Letter; add `-- --to "ناصر صاحب" --s mm` for a named card) |
| Check everything | `npm run check` (sync check, unit tests, HTML validation, browser tests) |
| Speed and accessibility scores of the live site | `npm run lighthouse` |
| Screenshots to look at | `npm run shots` → `artifacts/shots/` (includes a filmstrip of the envelope opening) |
| Fonts (only if you change which fonts are used) | `npm run fonts` |

Then commit and push: that publishes it.

---

## How it behaves

### Language and theme
- **English first, Urdu one tap away.** A guest's own choice is remembered for a year in a cookie (`walima_lang`). Next priority is `?lang=ur` in the link; otherwise the page is English.
- The host tool adds `?lang=ur` to Urdu guests' links, so they see Urdu first.
- Switching happens **in place**, with no reload. What is on screen changes at once, the rest of the page follows a moment later, and the reading position stays put.
- Browsers are asked **not to auto-translate** (the page offers both languages itself).
- **Dark is the default**, whatever the phone's setting. The sun / crescent switch turns the whole page light (top bar, envelope screen, hero, card band and footer included); the choice is remembered too (`walima_theme`).
- QR codes stay dark on light in both themes, and **printing always uses the light look**.
- **The invitation card never changes** with the language or the theme.

### Personal links
Open `/host.html` on the live site. Type a name (or paste a list), and send with **WhatsApp**. A link looks like `…/?to=ناصر%20صاحب&s=mm&lang=ur`; the envelope, greeting and card then carry that name.

Salutations:

| Code | Salutation |
|---|---|
| `m` | محترم |
| `f` | محترمہ |
| `mm` | محترم و محترمہ |
| `x` | محترم / محترمہ |

### Things decided on purpose
- **No end time.** The calendar entry has only the start (10:00 PM). Some apps show such an entry as lasting 0 minutes, Outlook as 1 hour.
- **QR codes** use the smallest version that fits (version 3 at most), so they scan easily in print. The card's QR is small, in a corner, and opens the Google Maps location (`card.qr` in the config can switch it to the website).
- The cards are **square (1:1)**.
- **Fonts are served from the site itself.** Opening the invitation makes no request to Google or anyone else.

---

## Testing on real phones
Use **[plans/real-device-checklist.md](plans/real-device-checklist.md)**: a sheet to fill in with your iPhone and Android phones, on the live address.

---

## Project layout

```
event.config.json      the event details (single source of truth)
site/                  what gets published (pages, calendar file, images, fonts)
tools/                 sync, images, PDFs, screenshots, fonts, Lighthouse, production check, dev server
tests/                 unit tests (node --test) and browser tests (Playwright), incl. screenshot baselines
plans/                 the project plan, the progress log and the real-device checklist
.github/workflows/     the Sync action (browser-only editing)
reference/             the untouched original card template
```

The scanned draft, the WhatsApp photo and the design-reference card stay on this computer only (see `.gitignore`).

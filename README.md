# Walima invitation — Huzaifa & Anabia

A static invitation website with a printable card, for the walima on **Sunday 17 January 2027, 10:00 PM** at **Grand Palace, Shahrah-e-Faisal, Karachi**.

| Page | What it is |
|---|---|
| `site/index.html` | The invitation guests open: envelope intro, the full text in Urdu (English toggle), countdown, **Add to calendar** (`.ics` with reminders 1 day, 1 hour and at the start), **Directions**, QR codes, share. |
| `site/card.html` | The printable **square card** (8 × 8 in for the press; A4 / Letter with trim marks for home printing). Can carry the guest's name. |
| `site/host.html` | **Private** tool for the family: personal links, WhatsApp messages, bulk lists with "sent" ticks, CSV export, print all cards. Not linked from the invitation. |
| `Walima Invitation Card.html` | Your original card template, reworked into a wide square card with the final text. Opens straight from the folder. |

Everything a guest sees comes from **`event.config.json`**. `npm run sync` writes it into the pages, the calendar file and the QR codes.

---

## Everyday tasks

Needs [Node.js](https://nodejs.org) 20 or newer. Once: `npm install`.

| Task | Command |
|---|---|
| See the site on this computer | `npm run serve` → http://localhost:4173 |
| …and on your phone (same Wi-Fi) | `npm run serve:lan` → open the address it prints |
| After editing `event.config.json` | `npm run sync` |
| After changing the card's look or text | `npm run images` (card picture, preview, link-preview image) |
| Print-ready PDFs | `npm run pdf` → `artifacts/print/` (add `-- --to "ناصر صاحب" --s mm` for a named card) |
| Check everything | `npm run check` (sync check, unit tests, HTML validation, browser tests) |

### Personal links
Open `/host.html` on the live site. Type a name (or paste a list), and send with **WhatsApp**. A link looks like `…/?to=ناصر%20صاحب&s=mm`; the envelope, greeting and card then carry that name. Salutations: `m` محترم, `f` محترمہ, `mm` محترم و محترمہ, `x` محترم / محترمہ.

### Things decided on purpose
- **No end time.** The calendar entry has only the start (10:00 PM). Some apps show such an entry as lasting 0 minutes, Outlook as 1 hour.
- **QR codes** use the smallest version that fits (version 3 at most), so they scan easily in print. The card's QR is small, in a corner, and opens the Google Maps location (`card.qr` in the config can switch it to the website).
- The cards are **square (1:1)**.

---

## Hosting on Vercel

The site is plain files in `site/`; there is no build step. `vercel.json` tells Vercel to publish `site/` as is, with the right headers (`text/calendar` for the calendar file, `noindex` so it stays out of search engines, security headers).

**Option A — from GitHub (recommended: every push redeploys)**
1. Create a **private** GitHub repository and push this one: `git remote add origin <url>` then `git push -u origin main`.
2. On vercel.com: **Add New → Project → Import** the repository. Leave the settings as they are (Framework preset *Other*, root directory = the repository root); `vercel.json` supplies the rest. **Deploy.**

**Option B — from this computer**
1. `npx vercel` (log in when asked; accept the defaults). This makes a preview deployment.
2. `npx vercel --prod` for the real address.

**After the first deployment** (the address is then known, e.g. `https://walima-huzaifa-anabia.vercel.app/`, or your own domain):
1. Put it in `event.config.json` → `site.url` (ending with `/`).
2. `npm run sync` and `npm run images`, then commit and redeploy.
3. Check: open the address on a phone, send the link to yourself on WhatsApp (the preview card should appear), add to calendar, and scan the QR codes.

Until `site.url` is set, the host tool shows a warning and its links point to a placeholder: don't send invitations before this step. The card's map QR does not depend on it.

Share the **production** address only: Vercel's preview addresses may ask visitors to log in.

---

## Project layout

```
event.config.json      the event details (single source of truth)
site/                  what gets published
tools/                 sync, images, PDFs, screenshots, dev server
tests/                 unit tests (node --test) and browser tests (Playwright)
plans/                 the project plan and progress log
reference/             the untouched original card template
```

The scanned draft, the WhatsApp photo and the design-reference card stay on this computer only (see `.gitignore`).

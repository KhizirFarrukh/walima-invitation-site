# 10 — Open Questions & Decisions

> Part of the project plan. Start at [README.md](README.md).
> **None of these block the start of development.** I use the defaults below and clearly marked placeholders. Answer whenever you can. A short reply like *"go, defaults are fine, details: …"* works.

---

## 1. Event facts (needed before printing or sending)

| # | Question | Placeholder used meanwhile |
|---|---|---|
| Q-F1 | **Date** of the Walima (and weekday) | Saturday 27 March 2027 |
| Q-F2 | **Arrival** and **dinner** times | 9:00 PM / 10:00 PM (template) |
| Q-F3 | **End time** (only used for calendar entries) | ✅ **None** — no end time anywhere (decided 2026-12-10) |
| Q-F4 | **Venue** name and address (Urdu + English) | Tulip Lawn, Shahrah-e-Faisal, Karachi (template) |
| Q-F5 | **Map location**: Google Maps share link of the venue (Google Maps → venue → Share → Copy link), or exact coordinates | Generic Karachi coordinates |
| Q-F6 | **Contact** for "برائے رابطہ": name + mobile number. Is it on WhatsApp? Show it on the website too? | Hidden until provided |
| Q-F7 | *(Optional)* **Hijri date** as you want it printed (local moon sighting can differ from calculations) | Not shown |
| Q-F8 | *(If English is kept)* **English spellings**: Umar Abid, Abeera Shaheer, Abid Ahmed Dawai Walay, Sheikh Sattar Rasheed, Dr. S. M. Shaheer-ul-Haq Chawla, Dr. S. M. Siddiq Chawla | As written |

---

## 2. Content questions

| # | Question | My suggestion |
|---|---|---|
| Q-C1 | Do you approve the Urdu text as listed in [07](07-content-and-copy.md) §3? | Keep it verbatim, plus E3–E5 |
| Q-C2 | Is the **English translation** ([07](07-content-and-copy.md) §4) acceptable for the website's English mode? | Yes |
| Q-C3 | **"خلف"** in both lineage lines: keep, or change to **پوتا** (groom) / **پوتی** (bride), assuming they are the paternal grandfathers? | Change to پوتا / پوتی, *if* that matches the family relationship |
| Q-C4 | Default salutation **"محترم و محترمہ"** for personalised links (can be changed per guest)? | Yes |
| Q-C5 | Wax-seal monogram: Urdu initials **ع ع**, English **U & A**, or only the **8-point star ۞**? | 8-point star with small **ع ع** |

---

## 3. Design & feature decisions (my defaults; tell me if you disagree)

| # | Decision | Default |
|---|---|---|
| D-1 | Website **bilingual**: Urdu default + English toggle (the card stays Urdu) | ✅ Yes |
| D-2 | **RSVP** button (prefilled WhatsApp message) | ⬜ Off. Turned on if you want it and give a number |
| D-3 | Contact number shown on the website | Only if you provide it |
| D-4 | Card paper sizes: **A4 default**, plus A5 and Letter | ✅ Yes |
| D-5 | Calendar entry title in English ("Walima — Umar & Abeera") with a bilingual description | ✅ Yes |
| D-6 | Intro plays once; repeat visits go straight to the content (with a "Replay" link) | ✅ Yes |
| D-7 | Embedded map preview (click-to-load) | Decide in Phase 6 (likely skip: the buttons and QR already cover it) |
| D-8 | Personalised links + host tool (`host.html`) | ✅ Yes |
| D-9 | Wax-maroon accent used only on the seal | ✅ Yes |
| D-10 | No music, no couple photos | ✅ Yes |
| D-11 | Local **git** version control, committing at each phase exit (no AI attribution) | Recommended. **Needs your OK** |

---

## 4. Hosting & URL (needed by Phase 6, before printing)

> **Update (2026-12-10):** hosting = **Vercel** (`vercel.json`). The site address is not final yet. The card's QR now points to the Google Maps link, so printing is not blocked by the address.

| # | Question | Recommendation |
|---|---|---|
| Q-H1 | Where should the site be hosted? | **Cloudflare Pages** (free, HTTPS, fast in Pakistan, supports the `_headers` file). Alternatives: Netlify, GitHub Pages |
| Q-H2 | Free subdomain (e.g. `umar-abeera.pages.dev`) or a custom domain you own or will buy? | A free subdomain is fine. A short custom domain looks nicer on WhatsApp and gives smaller QR codes |
| Q-H3 | Who deploys? You (drag-and-drop the `site` folder in the dashboard) or me (command line with your login, only when you say so)? | Your choice |
| Q-H4 | Is it OK that anyone **with the link** can open the site? It is not listed in search engines (`noindex`) | Yes (standard for invitations) |

---

## 5. Process questions

| # | Question | Default |
|---|---|---|
| Q-P1 | OK to install dev tools in this project (Node packages, Playwright browsers ≈ 0.5 GB in your user cache, a small Python venv)? | Needed for "keep testing". I'll install them in Phase 0 once you say go |
| Q-P2 | Which phones can you test on (e.g. iPhone model + iOS version, Samsung model, others)? | Asked again before Phase 8 |
| Q-P3 | Printing: at home (A4), or a print shop (which size)? Roughly how many printed cards? | A4 at home |
| Q-P4 | Roughly how many guests will get links (helps tune the bulk tool)? | 50–300 |

---

## 6. Answer log
*(Filled in as you answer, with the date.)*

| Date | Question | Answer |
|---|---|---|
| | | |

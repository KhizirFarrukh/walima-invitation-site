# Good to know

> **AI agents:** read [ai-agent-rules.md](../ai-agent-rules.md) first.

Useful facts, limits and common mistakes, in plain words. The two files you edit are
`site/config/site-content.json` (all words and event details) and `site/config/site-theme.json` (colours, sizes,
sections, buttons, switches).

## What changes by itself, and what needs an AI agent

| Changes as soon as the JSON file is published | Needs an AI agent |
|---|---|
| Every text, in English and Urdu | Anything you write in a `change_request` field |
| Names, date wording, times, place, notes | New sections or new features |
| Links (map, website) and phone numbers | Layout changes (moving things around inside a section) |
| Items in lists (family lines, hosts, schedule, notes, contacts): add or remove | New fonts |
| Colours, sizes and timings typed into a `value` field | Turning a colour description ("dark emerald green") into a colour |
| Sections on or off, and their order | Changes to the printed card's design |
| Buttons on or off, feature switches (dark mode, countdown, QR codes …) | The calendar file, QR codes and link preview (see below: they need the sync tool, which the GitHub Sync action runs for you) |

**Why some things need the sync tool.** A few things are read by other programs, not by a browser running the
page: WhatsApp's link preview, phone calendars, QR scanners, and people with JavaScript turned off. For those, the
values must be written into the files themselves. `node tools/sync-static.mjs` does that (or `npm run sync`, which
also redraws the QR codes). If you edit the JSON on github.com, the **Sync** action in the repository runs it for
you within a minute or two. The card picture and the link-preview picture are photos of the real pages: after
changing text on the card, someone with a computer runs `npm run images` once.

## Why double-clicking `index.html` may not show your edits

Browsers do not let a page opened straight from your disk (an address starting with `file://`) read other files,
so the page cannot load the JSON files. It then shows the copy built into it, which may be older than your edit.
Preview through a small local web server instead:

- `node tools/serve.mjs`, then open http://localhost:4173 (needs [Node.js](https://nodejs.org)), or
- `python -m http.server 8000 --directory site`, then open http://localhost:8000, or
- ask your AI agent: "start a preview of the site for me".

## Seeing an old version after publishing

Browsers and hosts keep copies of files for a while ("cache").

- **Computer:** hard refresh with **Ctrl + Shift + R** (Windows) or **Cmd + Shift + R** (Mac).
- **Phone:** pull down on the page to refresh. If it still looks old, clear the site's data in the browser
  settings, or open the link in a private tab.
- On this project's Vercel setup the pages and the JSON files are always re-checked, so a refresh is enough. Give
  the host a minute or two to finish publishing first.

## Link previews (WhatsApp, Facebook)

The title, description and picture in a link preview come from the page's HTML (written by
`tools/sync-static.mjs`), not from JavaScript. So after changing `meta` texts or the share picture, the sync must
run (the GitHub Sync action does it).

Apps also keep their own copy of a preview. Facebook's **Sharing Debugger** (https://developers.facebook.com/tools/debug/)
(it needs a Facebook login) can fetch a fresh one. WhatsApp has no such tool: a new preview can take a while to
appear. Sharing the link with something added at the end, for example `?v=2`, often helps, because it looks like a
new link (the page ignores the extra part).

## Privacy

- The site is **public to anyone who has the link**. Do not add identity card (CNIC) numbers, home addresses or
  anything private.
- If the code is in a **public** GitHub repository, everyone can read the JSON files too, including phone numbers.
- The site asks search engines not to list it (`meta_settings.search_engines` = `noindex, nofollow` in
  `site-theme.json`). That keeps it out of Google results, but it does not hide it from people who have the link.

## Urdu tips

- Nastaliq letters are tall and deep: they need a bigger line height than English, or the bottoms of letters get
  cut off. The theme file has separate line heights for English and Urdu.
- Numbers, phone numbers and web addresses stay left-to-right inside Urdu text; the page handles this.
- Use Urdu digits (۰۱۲۳۴۵۶۷۸۹) in Urdu text: the check tool warns about 0–9 in Urdu times.
- Ask a native speaker to read every new Urdu text before you share the link.
- Save files as UTF-8 (VS Code does this by default), or Urdu turns into strange symbols.

## Colours

Some colour choices make text hard to read (light gold on ivory, for example). `node tools/check.mjs` measures the
main text and background pairs in both modes against the WCAG AA standard (4.5:1 for normal text, 3:1 for big text)
and tells you if a pair is too weak. An AI agent applying a `change_request` checks this too and warns you first.

## Pictures

- **Link-preview picture:** 1200 × 630 pixels, JPG, ideally under 300 KB (`site/assets/og-image.jpg`).
- **Photos on the page:** WebP or compressed JPG; keep each under about 200–300 KB so the page opens quickly on
  mobile data.
- **File names:** use lower-case letters, digits and dashes. Most hosts treat `Photo.jpg` and `photo.jpg` as
  different files; the check tool catches a wrong capital letter.

## JSON mistakes that break things most often

| Mistake | Looks like | Fix |
|---|---|---|
| Missing comma between two items | `"en": "Karachi" "ur": "کراچی"` | add a comma after the first item |
| Comma after the last item | `{ "en": "A", "ur": "B", }` | remove the last comma |
| Curly quotes from a word processor | `“en”` | use straight quotes `"` |
| A quote inside a text | `"He said "hello""` | write `\"` inside text, or use different words |
| Missing bracket | the file ends too early | VS Code marks it in red; count `{ }` and `[ ]` |

`node tools/check.mjs` shows the line and column of a JSON mistake, with a hint.

## Time zone

Dates are written like `2027-01-17T22:00:00+05:00`. The `+05:00` is Pakistan's time zone. If your event is
somewhere else, change it to that place's offset (for example `+01:00`), and set `event.time_zone` to the place's
name (for example `Europe/London`).

## Free hosting

All the hosts in the [publishing guide](PUBLISHING-GUIDE.md) (GitHub Pages, Vercel, Cloudflare Pages, Netlify) have
a free plan that is enough for a site like this: a few small pages, pictures and fonts, visited by family and
friends. Each has limits (for example on monthly traffic or the number of deploys); the guide links to each host's
own page about them.

## Keep a backup

Before a big change, copy `site/config/site-content.json` and `site/config/site-theme.json` somewhere safe (or
rely on git: every saved change can be brought back).

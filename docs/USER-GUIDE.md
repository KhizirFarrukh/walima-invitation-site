# User guide: make this invitation site your own

> **AI agents:** read [ai-agent-rules.md](../ai-agent-rules.md) first, and follow it.

This guide is for people who have never written code. Take it one step at a time.

## Contents

1. [What this project is](#1-what-this-project-is)
2. [What you need](#2-what-you-need)
3. [Get the project onto your computer](#3-get-the-project-onto-your-computer)
4. [Set up an AI coding agent](#4-set-up-an-ai-coding-agent)
5. [The first thing to ask your agent](#5-the-first-thing-to-ask-your-agent)
6. [See the site on your own computer](#6-see-the-site-on-your-own-computer)
7. [JSON in plain words](#7-json-in-plain-words)
8. [Edit the words and event details](#8-edit-the-words-and-event-details-site-contentjson)
9. [Edit the look and the switches](#9-edit-the-look-and-the-switches-site-themejson)
10. [Ask the agent to apply, test and fix](#10-ask-the-agent-to-apply-test-and-fix)
11. [Check your work](#11-check-your-work)
12. [Undo mistakes](#12-undo-mistakes)
13. [Put it online and update it safely](#13-put-it-online-and-update-it-safely)
14. [Troubleshooting](#14-troubleshooting)

---

## 1. What this project is

A wedding (Valima) invitation website in **English and Urdu**, with a light and a dark look, a countdown,
"add to calendar", map buttons, QR codes and a printable card. Everything a guest reads, and every colour and
switch, is in **two files**:

| File | What is in it |
|---|---|
| `site/config/site-content.json` | All words in English and Urdu, and the event details: names, date, times, place, map link, contacts. |
| `site/config/site-theme.json` | Colours (light and dark), fonts, sizes, which sections and buttons show, and feature switches. |

**You can change on your own**, with no AI: any text, the date wording, links, phone numbers, list items, colours
typed as a code like `#0E3B2E`, and the on/off switches.

**Ask an AI coding agent for**: new sections, new features, layout changes, new fonts, colours described in words
("dark emerald green"), and anything you are unsure about.

An **AI coding agent** is a program that reads and edits the project's files for you when you ask in plain
English. Examples: Claude Code, Cursor, OpenAI Codex, Gemini CLI, GitHub Copilot.

## 2. What you need

- **A computer** (Windows, Mac or Linux).
- **A code editor.** We recommend **VS Code** (free, https://code.visualstudio.com). It colours JSON files and
  underlines mistakes in red, and it saves Urdu correctly.
- **Node.js** (optional, free, https://nodejs.org): needed only to run the check and sync tools yourself. Your AI
  agent can run them for you instead.
- **An AI coding agent** (section 4).
- **A GitHub account** (free) if you want to publish with GitHub. See the [publishing guide](PUBLISHING-GUIDE.md).

## 3. Get the project onto your computer

A **repository** ("repo") is a project folder stored on GitHub, with its full history.

**The ZIP way (easiest):**

1. Open the project's page on GitHub.
2. Click the green **Code** button, then **Download ZIP**.
3. Find the ZIP in your Downloads folder and unzip it (Windows: right-click → **Extract All**; Mac: double-click).
4. Move the unzipped folder somewhere easy, such as `Documents`.
5. Open VS Code, choose **File → Open Folder**, and pick that folder.

**Other ways:** on GitHub, **Use this template** (if offered) or **Fork** makes your own copy of the repository in
your account, ready to publish. If you know git: `git clone <the repository address>`.

## 4. Set up an AI coding agent

Each agent has its own install steps; use the official page linked for each, because the steps change over time.
Whatever the agent, the idea is the same: **open the project folder in it, then type your request.**

| Agent | Official docs | Open the project | What to type first |
|---|---|---|---|
| **Claude Code** | https://code.claude.com/docs/en/overview | In a terminal, go to the project folder and start it; or use its VS Code extension with the folder open. | The prompt in section 5. |
| **Cursor** | https://cursor.com (see its Docs link)¹ | **File → Open Folder** in Cursor, then open the AI chat (agent mode). | The prompt in section 5. |
| **OpenAI Codex** | https://openai.com/codex (see its docs link)¹ | Start it inside the project folder (terminal or editor extension). | The prompt in section 5. |
| **Gemini CLI** | https://www.geminicli.com/docs/get-started ² | In a terminal, go to the project folder and start it. | The prompt in section 5. |
| **GitHub Copilot (agent mode)** | https://docs.github.com/en/copilot/how-tos/copilot-in-your-ide/use-copilot-agents/use-agent-mode | In VS Code with the folder open, open Copilot Chat and choose **Agent** mode. | The prompt in section 5. |
| **Any other agent** | its own docs | Give it access to the project folder. | The prompt in section 5. |

¹ When this guide was written (13 December 2026) the old docs addresses of Cursor and Codex redirected to other
sites that we could not confirm, so start from the tool's main site.
² Gemini CLI's own page says it is now for Gemini Code Assist (business plans); free personal use moved to a
tool called Antigravity CLI in June 2026. Check its page for the current situation.

A **terminal** is a window where you type commands (Windows: "Terminal" or "PowerShell"; Mac: "Terminal"). In VS
Code: **View → Terminal**.

The project already contains small files that tell each agent to read the rules first: `CLAUDE.md`, `AGENTS.md`,
`GEMINI.md` and `.github/copilot-instructions.md`. The rules themselves are in
[ai-agent-rules.md](../ai-agent-rules.md).

## 5. The first thing to ask your agent

Copy the prompt with the id `first_time_setup` from [docs/ai-prompts.json](ai-prompts.json). It reads:

> Read ai-agent-rules.md completely, then README.md, site/config/site-content.json and site/config/site-theme.json.
> Do not change anything yet. Explain back to me in simple words what this project is, which files I edit for
> words and for looks, and how changes reach the live site. Then start a local preview and give me the address to
> open.

The agent should answer in plain words and give you an address like http://localhost:4173.

## 6. See the site on your own computer

**Why not just double-click `index.html`?** Browsers do not let a page opened from your disk read other files, so
it cannot load your JSON edits and shows an older built-in copy. Use a tiny local web server instead:

- With Node.js: in a terminal in the project folder, type `node tools/serve.mjs` and open http://localhost:4173.
- With Python: type `python -m http.server 8000 --directory site` and open http://localhost:8000.
- Or simply ask your agent: "Start a preview of the site."

Stop the server with **Ctrl + C** in the terminal.

## 7. JSON in plain words

**JSON** is a simple way of writing data in a text file. It is made of **keys** (names) and **values**:

```json
{
  "venue": {
    "name": { "en": "Grand Palace", "ur": "گرینڈ پیلس" },
    "map_url": "https://maps.app.goo.gl/no3qevQeuReFauoh6"
  }
}
```

- `{ }` curly brackets hold a group of named values. `[ ]` square brackets hold a list.
- Keys and text values are in straight double quotes: `"name"`.
- A colon `:` goes between a key and its value. A comma `,` goes between items, **but never after the last item**.
- JSON has **no comments**. Notes for people are in keys starting with `_`, like `"_help": "…"`. The site ignores
  them; read them, they explain each part.
- Texts come in pairs: `{ "en": "English text", "ur": "اردو متن" }`. Always fill in both.
- To start a new line inside a text, write `\n`.
- Save as UTF-8 (VS Code does this by default) so Urdu stays readable.

**Correct:**

```json
"city": { "en": "Karachi", "ur": "کراچی" }
```

**Broken** (missing comma, and a comma after the last item):

```json
"city": { "en": "Karachi" "ur": "کراچی", }
```

VS Code underlines the mistake in red. `node tools/check.mjs` names the line and column.

## 8. Edit the words and event details (`site-content.json`)

Open `site/config/site-content.json` in VS Code. The sections are in the order they appear on the page: `meta`
(tab title, link preview), `couple`, `event`, `venue`, `guest`, `intro` (envelope), `banner`, `ui` (small words on
controls), `hero` (top of the page), `letter`, `hosts`, `contacts`, `programme`, `card`, `footer`, `dock`, `timer`,
`calendar_sheet`, `messages`, `card_page` (the printed card), `host_tool` (the family's message templates).

Short texts such as `{couple.short_names}` inside another text mean "put that text here", so you type each name
once.

### Example 1: the groom's name, in both languages

Before:

```json
"name": { "en": "Huzaifa Farrukh", "ur": "حذیفہ فرخ" },
"short_name": { "en": "Huzaifa", "ur": "حذیفہ" },
```

After:

```json
"name": { "en": "Ahmed Khan", "ur": "احمد خان" },
"short_name": { "en": "Ahmed", "ur": "احمد" },
```

These are inside `couple` → `groom`. The full names and short names appear everywhere (hero, letter, envelope,
card, calendar entry) from this one place.

### Example 2: the date

The date has two parts: the exact moment (used by the countdown and the calendar) and how it reads in each
language (you write it yourself).

Before:

```json
"starts_at": "2027-01-17T22:00:00+05:00",
"date": { "en": "17 January, 2027", "ur": "۱۷ جنوری ۲۰۲۷ء" },
"weekday": { "en": "Sunday", "ur": "بروز اتوار" },
```

After (Saturday 6 March 2027, 8:00 PM):

```json
"starts_at": "2027-03-06T20:00:00+05:00",
"date": { "en": "6 March, 2027", "ur": "۶ مارچ ۲۰۲۷ء" },
"weekday": { "en": "Saturday", "ur": "بروز ہفتہ" },
```

Also change the times in `event` → `schedule`, and raise `event` → `calendar` → `sequence` by 1, so phones that
already saved the calendar entry update it. `node tools/check.mjs` tells you if the weekday does not match the date.

### Example 3: the map link

In Google Maps, find the place, tap **Share**, and copy the link. Then:

```json
"map_url": "https://maps.app.goo.gl/your-new-link",
"latitude": 24.8621536,
"longitude": 67.0676295,
```

`latitude` and `longitude` (the numbers in a Google Maps address, or from a long press on the map) make the
**Directions** and Apple Maps buttons exact. Also update `venue` → `name`, `address` and `full_address`.

### Example 4: add a contact person

Contacts are a list. Add one item between the square brackets:

```json
"contacts": [
  { "name": { "en": "Mr Farrukh", "ur": "فرخ صاحب" }, "phone": "+92 300 1234567", "whatsapp": "+92 300 1234567" }
],
```

For a second person, add a comma after the first `}` and another `{ … }`. Then switch the section on in
`site-theme.json`: `features` → `contact` → `"enabled": true` (and `rsvp` → `"enabled": true` for the "Confirm
attendance" WhatsApp button).

## 9. Edit the look and the switches (`site-theme.json`)

Every look value has three parts:

```json
"surface": { "value": "#FFFDF8", "change_request": "", "used_for": "Main page background" }
```

- **value**: what the site uses now. Change it yourself to a valid colour code (such as `#12E703`) and it applies
  directly. A colour code ("hex colour") is `#` and six letters or digits; colour-picker websites show them.
- **change_request**: write what you want in words, for example `"dark emerald green"`, `"warm ivory like old
  paper"` or `"a little lighter than now"`, then ask your agent to apply it (prompt `apply_theme_changes`). The site
  ignores this field; the agent turns it into a code, checks it is readable, and clears it.
- **used_for**: where the value shows. Read it before changing.

The groups:

| Group | What it holds |
|---|---|
| `palette` | The named colours (greens, golds, ivory, ink). Other entries point to them, like `var(--gold-200)`. |
| `colors_light`, `colors_dark` | The colour of each part of the page in light mode and in dark mode. |
| `typography` | Fonts, base size, line heights (Urdu needs more), letter spacing (English only). New fonts need the agent. |
| `shape_and_spacing` | Rounded corners, spacing, shadows, page width. |
| `decor` | The background pattern and its strength. |
| `motion` | Animation speeds. Animations stop by themselves for visitors who ask their phone for less motion. |
| `sections` | Each part of the page: `"visible": false` hides it; `"order"` sets its place (the top part always stays first). |
| `buttons` | Each button: `visible`, `style` (`gold` or `ghost` for the big ones), `icon`, and `label` (where its words are in the content file). |
| `features` | Switches: dark mode (`start`: `dark` or `light`; `remember`), language (`start`: `en` or `ur`; `remember`), envelope, countdown, big timer, calendar, QR codes, share buttons, dock, scroll cue, vines, animations, contact, RSVP, the card's QR. |
| `feature_wishlist` | Write ideas for new features here in plain words, then ask the agent to build them (prompt `build_feature_from_wishlist`). |
| `meta_settings` | The colour of the phone's browser bar, and whether search engines may list the site. |

## 10. Ask the agent to apply, test and fix

[docs/ai-prompts.json](ai-prompts.json) has ready prompts. The ones you will use most:

| You want to | Prompt id |
|---|---|
| Apply your text edits and test them | `apply_content_changes` |
| Apply `change_request` fields | `apply_theme_changes` |
| Change one colour | `change_one_color` |
| Report a bug | `fix_a_bug` |
| Test everything | `full_test_pass` |

**Describing a bug well:** say which page, which language (English or Urdu), which mode (light or dark), phone or
computer (and which browser), what you expected, and what happened instead. A screenshot helps a lot.

## 11. Check your work

1. Run `node tools/check.mjs` (or ask the agent). It must end with "Check passed".
2. Preview the site (section 6). Look at it in **English and Urdu**, **light and dark** (the switches at the top).
3. Open it on your phone too: `npm run serve:lan` shows an address your phone can open on the same Wi-Fi (needs
   `npm install` once), or check the GREEN test link after publishing.

## 12. Undo mistakes

- Before a big change, copy the two JSON files (or the whole folder) somewhere safe.
- If the project uses git, every saved change ("commit") can be brought back. Ask the agent:
  "Undo your last change" (prompt `undo_last_change`).

## 13. Put it online and update it safely

- First time: the [publishing guide](PUBLISHING-GUIDE.md) (GitHub Pages, Vercel, Cloudflare Pages, Netlify).
- Every later change: the [safe updates guide](SAFE-UPDATES-BLUE-GREEN.md). Changes go to a **GREEN** test copy
  first; only after you have checked it does it become the live **BLUE** site.

## 14. Troubleshooting

| Problem | Try this |
|---|---|
| The site shows old text | Hard refresh (Ctrl + Shift + R, or pull down on a phone). If you opened `index.html` by double-click, use a local server (section 6). If it is online, wait a minute for the host to finish. |
| Urdu shows boxes or a plain font | The fonts are still loading (slow connection), or a font file is missing. Ask the agent to check `site/assets/fonts/`. |
| A JSON error | Run `node tools/check.mjs`: it gives the line and column. Look for a missing or extra comma, or a curly quote. |
| Colours did not change | Did you edit `value` (applies directly) or `change_request` (needs the agent)? Is the value a valid code like `#0E3B2E`? The browser console shows a warning for a value it cannot use. |
| The WhatsApp preview shows old details | Run the sync (the GitHub Sync action does it), then see [Good to know: link previews](GOOD-TO-KNOW.md#link-previews-whatsapp-facebook). |

More: [GOOD-TO-KNOW.md](GOOD-TO-KNOW.md).

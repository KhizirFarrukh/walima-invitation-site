# Publishing guide: put the site online

> **AI agents:** read [ai-agent-rules.md](../ai-agent-rules.md) first. To walk someone through this guide, use the
> prompt `help_me_publish` in [ai-prompts.json](ai-prompts.json).

**Publishing** means putting your site's files on a computer that is always online (a "host"), so anyone with
the link can open it. All four hosts below have a free plan. The steps were checked against each host's official
documentation on **13 December 2026**; screens change over time, so each section links to the official page. Steps we
could not confirm are marked **(not confirmed)**.

**Good to know about this project:** it is a plain website with **no build step**. The files that go online are in
the **`site` folder** (the one that contains `index.html`). Everything else (tools, tests, plans) stays in the
repository but is not published.

## Contents

1. [Before you publish](#1-before-you-publish)
2. [Compare the ways](#2-compare-the-ways)
3. [Shared first step: GitHub account and repository](#3-shared-first-step-github-account-and-repository)
4. [GitHub Pages](#4-github-pages)
5. [Vercel](#5-vercel)
6. [Cloudflare Pages](#6-cloudflare-pages)
7. [Netlify (drag and drop, or GitHub)](#7-netlify)
8. [After publishing](#8-after-publishing)
9. [Updating the live site later](#9-updating-the-live-site-later)
10. [A test copy before going live (GREEN) on each host](#10-a-test-copy-before-going-live-green-on-each-host)
11. [Your own web address (custom domain)](#11-your-own-web-address-custom-domain)
12. [Changing the free address](#12-changing-the-free-address)
13. [Taking the site down after the event](#13-taking-the-site-down-after-the-event)
14. [Troubleshooting](#14-troubleshooting)

---

## 1. Before you publish

- [ ] Both JSON files are filled in with your own details, and `node tools/check.mjs` says "Check passed" (or ask
      your AI agent to run the prompts `full_test_pass` and `prepare_for_publishing`).
- [ ] The sync tool has run (`npm run sync`, or `node tools/sync-static.mjs`), so link previews and the card are
      up to date.
- [ ] The preview looks right in **English and Urdu**, in **light and dark** mode, on a computer and a phone.
- [ ] The tab title, the link-preview texts (`meta` in `site-content.json`) and the share picture
      (`site/assets/og-image.jpg`) are yours.
- [ ] `meta.site_url` is the address the site will have (set it after you know the address, then sync again).
- [ ] No private details (identity card numbers, home addresses).

## 2. Compare the ways

| | GitHub Pages | Vercel | Cloudflare Pages | Netlify Drop | Netlify + GitHub |
|---|---|---|---|---|---|
| How easy | Medium | Easy | Medium | Easiest | Easy |
| GitHub account needed | Yes | Yes (sign up with it) | Yes for automatic updates | No | Yes |
| How updates work | Edit on GitHub; publishes by itself | Edit on GitHub; publishes by itself | Edit on GitHub; publishes by itself | Drag the folder in again | Edit on GitHub; publishes by itself |
| Free address | `name.github.io/repo` | `name.vercel.app` | `name.pages.dev` | `name.netlify.app` | `name.netlify.app` |
| Test copy (GREEN) | A second site | Automatic for other branches | Automatic for other branches | A second site | Branch deploys (turn on) |
| Uses this project's `vercel.json` settings | No | Yes | No | No | No |
| Best for | People already on GitHub | **This project (it is set up for it)** | People who use Cloudflare | Trying it out quickly | Netlify users who want automatic updates |

**Which one should I choose?**

- **Easiest, almost no accounts:** Netlify Drop (section 7A).
- **Edit the JSON on the website and have the live site update by itself:** GitHub plus GitHub Pages, Vercel,
  Cloudflare Pages or Netlify. **Vercel** is what this project uses and is ready for (security headers, caching).
- **Already have a GitHub account and want to stay there:** GitHub Pages.

Only Vercel reads `vercel.json`, which adds security headers and caching rules. On the other hosts the site works
the same without them; ask your AI agent to set up the matching headers for that host if you want them (Cloudflare
and Netlify use a file called `_headers` inside the `site` folder).

---

## 3. Shared first step: GitHub account and repository

A **repository** is your project's folder on GitHub. **Public** means anyone can see the files, including the
JSON with names, the date and any phone numbers. **Private** means only you (and people you invite) can see them;
note that GitHub Pages on a free account needs a public repository (section 4).

1. Go to https://github.com and sign up (free).
2. **Fastest:** on this project's GitHub page, click **Fork** (or **Use this template** if shown). You get your own
   copy with all files; skip to your host's section.
3. **Or upload your own copy:** click the **+** at the top right → **New repository**. Type a name (letters,
   digits, `.`, `-`, `_`), choose public or private, and click **Create repository**.
4. On the new repository's page: **Add file** → **Upload files**. Drag in the **contents** of your project folder
   (the files and folders inside it, not the folder itself). GitHub accepts **up to 100 files at a time** and
   **25 MiB per file**, so upload in two or three goes if needed (for example `site` first, then the rest). Type a
   short message and click **Commit changes** (or **Propose changes**, then confirm).
5. Check the repository's front page shows `site`, `tools`, `README.md` and so on at the top level.

If you know git: create the repository on GitHub, then `git remote add origin <address>` and `git push -u origin main`.

Official docs: [creating a repository](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-new-repository),
[uploading files](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository).

---

## 4. GitHub Pages

GitHub Pages can publish only the top of a repository or a folder called `/docs` straight from a branch. This
project's site is in `site`, so it uses the ready workflow **`.github/workflows/pages.yml`** ("Publish to GitHub
Pages"), which publishes the `site` folder. A **workflow** is a small automatic job GitHub runs for you.

1. Open your repository on github.com → **Settings** (top bar; if hidden, under the **…** menu).
2. In the left sidebar under **Code and automation** (shown as "Code, planning, and automation" in GitHub's docs),
   click **Pages**.
3. Under **Build and deployment** → **Source**, choose **GitHub Actions**. (Do not pick a suggested workflow: the
   project already has one.)
4. Click the **Actions** tab at the top. Choose **Publish to GitHub Pages** on the left, then **Run workflow** →
   **Run workflow**. Wait for the green tick (a minute or two).
5. Back in **Settings → Pages**, the address is shown: `https://<your-username>.github.io/<repository-name>/`.
   Open it. You should see the invitation with your names.
6. Put that address in `meta.site_url` in `site/config/site-content.json` (with the `/` at the end) and commit; the
   site republishes by itself.

**Updating:** open `site/config/site-content.json` on github.com, click the pencil (**Edit file**), change it, then
**Commit changes**. The Sync action updates the pages, then the Pages workflow publishes. Wait a few minutes and
refresh. GitHub says publishing can take up to 10 minutes.

**Facts from GitHub's docs:** on GitHub Free the repository must be **public** for Pages; published sites may be up to
1 GB; there is a soft limit of 100 GB of traffic a month; Pages is not meant for running a business or shop.
GitHub Pages has no preview copies and no rollback button (see section 10).

Official docs: [creating a Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site),
[publishing source (branch or GitHub Actions)](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site),
[limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

---

## 5. Vercel

This project is set up for Vercel: `vercel.json` tells it to serve the `site` folder with no build.

1. Go to https://vercel.com and sign up **with GitHub** (the free **Hobby** plan).
2. On the dashboard: **Add New…** / **Create New** → **Project** (Vercel's docs use both names). Pick your
   repository and click **Import**. (Allow Vercel to see your GitHub repositories if asked.)
3. On the configure screen: **Framework Preset**: **Other**. Leave **Build Command** empty and **Root Directory**
   as it is; `vercel.json` sets the output folder.
4. Click **Deploy**. After about a minute you get an address like `https://<project-name>.vercel.app`. Open it.
5. Put the address in `meta.site_url` (with the `/` at the end) and commit.

**Updating:** every change committed to the `main` branch on GitHub goes live by itself within a minute. Changes on
any other branch become a separate **preview** with its own address (that is your GREEN copy, section 10).

**Facts from Vercel's docs:** "The Hobby plan is free". New projects protect preview copies with **Vercel
Authentication** (visitors must log in with Vercel), while the production address stays public. You can roll back
to the previous production version with **Instant Rollback** (on Hobby: the immediately previous one).

**Vercel Drop** (https://vercel.com/drop) lets you drop a folder without an account, but such sites are
**temporary** and expire unless you claim them; use the GitHub way for an invitation you will share.

Official docs: [getting started](https://vercel.com/docs/getting-started-with-vercel),
[Git deployments](https://vercel.com/docs/git), [environments and previews](https://vercel.com/docs/deployments/environments),
[deployment protection](https://vercel.com/docs/deployment-protection), [Hobby plan](https://vercel.com/docs/plans/hobby).

---

## 6. Cloudflare Pages

**Note:** Cloudflare's docs now recommend its "Workers" product for **new** sites, and describe that mainly with
command-line tools. The Pages steps below are still documented, but some button names could not be confirmed
against the live dashboard **(not confirmed)**. If the screens differ, follow the official page.

**With GitHub (automatic updates):**

1. Sign up at https://dash.cloudflare.com (free).
2. Go to **Workers & Pages** → **Create application** → the link to continue to **Pages** ("Get started" or
   "Continue to Pages") → **Import an existing Git repository**.
3. Connect GitHub, choose your repository, click **Begin setup**.
4. **Project name**: this becomes `<name>.pages.dev`. **Production branch**: `main`.
5. **Framework preset**: none. **Build command**: leave empty. **Build output directory**: `site`
   **(not confirmed: the docs describe this field; we have not tried this exact setting. If the site shows a 404,
   set Root directory to `site` and leave the output directory empty instead.)**
6. Click **Save and Deploy**. Open the `https://<name>.pages.dev` address when it finishes.

**Without GitHub (drag and drop):** **Workers & Pages** → **Create application** → **Get started** → **Drag and drop
your files**. Name the project, drag in the `site` folder (or a ZIP of it), then **Deploy site**. Up to 1,000 files
and 25 MiB per file. Update later with **Create a new deployment** on the project page. A drag-and-drop project
**cannot be switched to GitHub later** (you would make a new project).

**Facts from Cloudflare's docs:** every branch other than the production branch gets a preview at
`<branch>.<project>.pages.dev`; previews are **public by default** (they can be limited with Cloudflare Access,
under **Settings → General → Enable access policy**). Free plan: 500 builds a month, 20,000 files, 25 MiB per file.

Official docs: [Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/),
[direct upload](https://developers.cloudflare.com/pages/get-started/direct-upload/),
[preview deployments](https://developers.cloudflare.com/pages/configuration/preview-deployments/),
[limits](https://developers.cloudflare.com/pages/platform/limits/).

---

## 7. Netlify

Netlify now calls sites "projects" in many places.

### 7A. Netlify Drop (drag and drop, easiest)

1. Go to https://app.netlify.com/drop.
2. Drag the **`site` folder** (the one containing `index.html`) onto the drop area.
3. You get an address ending in `.netlify.app`. Without an account, the site is protected with a temporary password
   until you **claim** it by signing up (how long an unclaimed drop lasts is **not confirmed**). Sign up to keep it.
4. **Make it public:** new Netlify teams may be "private by default". Check **Project configuration → General →
   Visitor access → Project visibility** → **Edit visibility** → **Public**.
5. **Update later:** open the project, go to **Deploys**, and drag the updated `site` folder onto the drop area
   there.

### 7B. Netlify with GitHub (automatic updates)

1. Sign up at https://app.netlify.com (you can use your GitHub account).
2. **Add new project** → **Import a Git repository** → GitHub → choose your repository.
3. Settings: **Base directory**: empty. **Build command**: empty. **Publish directory**: `site`.
   **(Not confirmed for this exact case; Netlify's docs define these fields this way.)**
4. Click **Publish** (or **Deploy**). Then check visibility as in 7A step 4.

**Facts from Netlify's docs and pricing page:** the Free plan is "$0 forever" with a credit limit (each production
deploy uses credits); password protection is **not** on the Free plan; branch deploys are **off** by default;
**Publish deploy** on any earlier deploy rolls back instantly.

Official docs: [Netlify Drop](https://docs.netlify.com/start/quickstarts/netlify-drop-quickstart/),
[deploy from a repository](https://docs.netlify.com/start/quickstarts/deploy-from-repository/),
[build settings](https://docs.netlify.com/build/configure-builds/overview/),
[managing deploys and rollback](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/), [pricing](https://www.netlify.com/pricing/).

---

## 8. After publishing

1. Open the live link on your phone. Try **English and Urdu**, **light and dark**.
2. Tap **Directions**, **Add to calendar** and the map link.
3. Send the link to yourself on WhatsApp to see the preview (title, text, picture).
4. Make sure `meta.site_url` matches the real address, so QR codes and previews point to it.

## 9. Updating the live site later

- **GitHub-connected hosts:** edit the JSON on github.com (pencil → **Commit changes**) or upload the changed file.
  The Sync action updates the pages, and the host republishes.
- **Drag and drop:** drag the whole updated `site` folder in again.
- Browsers keep copies: hard refresh (Ctrl + Shift + R, or pull down on a phone).

> **Warning:** editing the `main` (production) branch updates the live site at once, with no testing. The safe way
> is the blue-green method in [SAFE-UPDATES-BLUE-GREEN.md](SAFE-UPDATES-BLUE-GREEN.md): make the change on the
> `green` branch (or a GREEN copy), check it, then promote it.

## 10. A test copy before going live (GREEN) on each host

| Host | How GREEN works | Official docs |
|---|---|---|
| Vercel | Push to a `green` branch: Vercel builds a preview with its own address, protected by Vercel login. | [Environments](https://vercel.com/docs/deployments/environments) |
| Netlify + GitHub | Turn on branch deploys (**Project configuration → Developer settings → Continuous deployment → Branches and deploy contexts → Configure**), then `green` gets `green--<name>.netlify.app`. | [Branch deploys](https://docs.netlify.com/deploy/deploy-overview/) |
| Cloudflare Pages + GitHub | Any branch other than production gets `green.<project>.pages.dev` automatically (public unless you add an access policy). | [Preview deployments](https://developers.cloudflare.com/pages/configuration/preview-deployments/) |
| GitHub Pages | One site per repository: make a second repository (for example `<name>-green`) with Pages turned on, or connect the `green` branch to one of the hosts above. | [About Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) |
| Netlify Drop / Cloudflare drag and drop | Make a second project and drop the new folder there first. | see sections 6 and 7 |

## 11. Your own web address (custom domain)

A **domain** is a web address you rent, like `ahmed-sana-wedding.com`, from any domain seller ("registrar"), usually
for a yearly fee. **DNS** is the internet's address book: you add a record at your registrar that points the
domain to your host. Changes can take from minutes up to a day or two to work everywhere. All four hosts set up
HTTPS (the padlock) for you.

| Host | Where | What to add at your registrar (from the host's docs) |
|---|---|---|
| GitHub Pages | **Settings → Pages → Custom domain**, then **Save**; later tick **Enforce HTTPS** | `www`: a CNAME to `<username>.github.io`. Main domain: A records to 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153. Add the domain on GitHub first. |
| Vercel | **Settings → Domains → Add Existing** | The A or CNAME value Vercel shows you on that screen (copy it exactly). |
| Cloudflare Pages | Project → **Custom domains → Set up a custom domain** | If the domain is on Cloudflare, it is set up for you. A subdomain elsewhere: CNAME to `<project>.pages.dev` (add it in Cloudflare first). A main domain must move its DNS to Cloudflare. |
| Netlify | **Domain management → Production domains → Add a domain** | `www` or a subdomain: CNAME to `<name>.netlify.app`. Main domain: ALIAS to `apex-loadbalancer.netlify.com`, or an A record to `75.2.60.5`. |

Docs: [GitHub](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site),
[Vercel](https://vercel.com/docs/domains/working-with-domains/add-a-domain),
[Cloudflare](https://developers.cloudflare.com/pages/configuration/custom-domains/),
[Netlify](https://docs.netlify.com/manage/domains/get-started-with-domains/).

After connecting a domain, put it in `meta.site_url` and sync.

## 12. Changing the free address

- **GitHub Pages:** the address follows the repository name: **Settings → General → Repository name**.
- **Vercel:** add a free `something.vercel.app` address under **Settings → Domains** (if it is not taken), or
  rename the project under **Settings → General** (whether a rename changes the address is **not confirmed**).
- **Cloudflare Pages:** the project name, chosen when you create the project, sets `<name>.pages.dev`; we found no
  documented way to rename it **(not confirmed)**: make a new project with the new name.
- **Netlify:** **Project overview → Customize → Manage project name and cover image**; the address changes to match.

Choose the final address **before** printing QR codes or sending the link.

## 13. Taking the site down after the event

- **GitHub Pages:** **Settings → Pages**, the **…** menu next to "Your site is live at" → **Unpublish site**.
- **Vercel:** project → **Settings → General** → **Delete Project** (cannot be undone).
- **Cloudflare Pages:** **Workers & Pages** → project → **Settings → General → Delete project** (remove a custom
  domain's DNS record first).
- **Netlify:** deleting a whole project was **not confirmed** in the docs we read; see
  [Netlify's project docs](https://docs.netlify.com/manage/projects/overview/) or ask your AI agent to look it up.

## 14. Troubleshooting

| Problem | Likely cause and fix |
|---|---|
| Blank page or missing text | The wrong folder was published (it must be `site`, with `index.html` directly inside), a JSON mistake (run `node tools/check.mjs`), or a wrong path. Open the browser console (F12 → Console) to see errors. |
| 404 "page not found" | Wrong folder, or the host has not finished. On GitHub Pages, check the **Actions** tab for a red cross. |
| Old version showing | The deploy is not finished, or the browser cached it: wait a minute and hard refresh. |
| Pictures missing | File names are case-sensitive on most hosts: `Card.jpg` is not `card.jpg`. The check tool catches this. |
| Urdu font not loading | Make sure `site/assets/fonts/` was uploaded with the rest. |

**Ask your AI agent:** use `help_me_publish` in [ai-prompts.json](ai-prompts.json), replacing `[HOST]` with the
host you chose; it walks you through one step at a time.

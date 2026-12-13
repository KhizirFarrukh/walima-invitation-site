# Safe updates: the blue-green way

> **AI agents:** read [ai-agent-rules.md](../ai-agent-rules.md) first. Its section 12 makes this way of working
> **CRITICAL**: no change goes to the live site without passing through GREEN and the owner's yes.

## 1. What BLUE and GREEN mean

Think of a restaurant before a big dinner. The dish the guests are eating is **BLUE**: it is finished and it works.
A new recipe is tried in the kitchen first (**GREEN**). Only when the cook has tasted it and the owner says
"yes, serve it" does it go to the tables. If the guests do not like it, the old dish is still there to serve again.

- **BLUE** is the live site your guests open. It is never edited directly.
- **GREEN** is a second copy with its own private address. Every change goes there first, even a one-word fix.
- **Promotion** means making GREEN the new live site, after the tests pass **and** the owner says yes.
- **Rollback** means switching the live site back to the last good BLUE version if something goes wrong.

This way, guests never see a half-finished or broken site: anything that breaks, breaks on GREEN, where only you
look.

## 2. This project's real setup

| | Value |
|---|---|
| Host | Vercel, project `walima-huzaifa-2027` |
| BLUE branch | `main` (every push to `main` is a live deploy) |
| BLUE address | https://walima-huzaifa-2027.vercel.app/ |
| BLUE tag (backup mark) | `blue-2026-12-13`, on commit `5c5d96e` (the version live on 13 December 2026) **(made on this computer; pushed to GitHub only after the owner's OK)** |
| GREEN method | the git branch `green`; Vercel builds every push to it as a **preview** |
| GREEN address | `https://walima-huzaifa-2027-git-green-kfcmp-x-d.vercel.app` (Vercel's branch address: project, `git`, branch, team). It appears after the first push of `green`; the exact link is also on the Vercel dashboard under **Deployments**. |
| GREEN protection | Vercel Authentication (on by default for previews): only people logged in to the Vercel team can open it. To let someone else (or a test tool) open it, make a **share link** for that deployment on the Vercel dashboard. |
| Link previews and QR codes | always point to the BLUE address (`meta.site_url`), also on GREEN, because that is what they must be after promotion |

**Finding older tags:** on GitHub open the repository → **Tags** (next to the branch menu), or on a computer run
`git tag --list "blue-*"`. Each tag name has the date of that release. `CHANGELOG.md` lists every release with its
previous and new BLUE tag.

## 3. The update cycle (every change, every time)

1. **Make the change on GREEN.** Edit on the `green` branch (on github.com pick `green` in the branch menu before you
   press the pencil, or ask your AI agent: prompt `deploy_to_green`).
2. **Wait for the GREEN build** (about a minute). Open the GREEN link (section 2) on your phone and computer.
3. **Test with the checklist** in section 4.
4. **Ask your AI agent to run `test_green`.** It runs the full tests on the GREEN link and compares GREEN with BLUE
   picture by picture (`node tools/compare-sites.mjs <BLUE> <GREEN> --share "<share query>"`), then reports.
5. **Fix anything wrong on GREEN** and test again. Never promote with a known problem.
6. **Promote**: when you are happy, say clearly "yes, promote GREEN" to your agent (prompt
   `promote_green_to_blue`). It checks the BLUE tag exists, makes `main` match `green`, and Vercel publishes it.
7. **Check the live site** straight away (the agent runs `npm run verify:prod`; you open the live link on your phone).
8. **The agent tags the new version** `blue-YYYY-MM-DD` and adds a release entry to `CHANGELOG.md`.
9. **If something is wrong on the live site:** say so at once and ask for a rollback (prompt `rollback_to_blue`,
   section 6). Then fix it on GREEN and start again from step 2.

## 4. Phone checklist (5 minutes)

Open the GREEN link on your phone, then:

- [ ] The envelope opens; names are right in **English** (top switch: EN).
- [ ] Switch to **Urdu**: names, greeting and all text are right and nothing is cut off.
- [ ] Switch **light / dark** (sun / moon button) in both languages: everything is readable.
- [ ] **Date** (17 January, 2027, Sunday), **time** (10:00 PM) and **venue** (Grand Palace, Shahrah-e-Faisal) are right.
- [ ] **Directions** / the map link opens the right place.
- [ ] **Add to calendar** adds the right date and time.
- [ ] The card preview looks right; **Save card image** and **PDF** work.
- [ ] **Share** opens the phone's share menu.
- [ ] A personal link from the host tool (`/host.html`) shows the guest's name.
- [ ] Link preview: the agent checks the preview tags on GREEN; after promotion, send the live link to yourself on
      WhatsApp to see the title and picture (GREEN's own link shows a login page to WhatsApp, which is expected).

## 5. Setting up GREEN on each host

How this works on hosts other than Vercel (checked against official docs on 13 December 2026):

| Host | How to get a GREEN copy | Who can open it |
|---|---|---|
| **Vercel** (this project) | Make a branch `green`; each push to it builds a preview at `<project>-git-green-<team>.vercel.app`. Nothing to turn on. ([docs](https://vercel.com/docs/deployments/environments)) | Logged-in team members by default (Vercel Authentication); share links for others. ([docs](https://vercel.com/docs/deployment-protection)) |
| **Netlify** (with GitHub) | **Project configuration → Developer settings → Continuous deployment → Branches and deploy contexts → Configure**: add `green` to branch deploys (they are off by default). Address: `green--<name>.netlify.app`. ([docs](https://docs.netlify.com/deploy/deploy-overview/)) | Public; password protection needs a paid plan. Do not share the link. |
| **Cloudflare Pages** (with GitHub) | Any branch other than the production branch builds by itself at `green.<project>.pages.dev`. ([docs](https://developers.cloudflare.com/pages/configuration/preview-deployments/)) | Public by default; can be limited with **Settings → General → Enable access policy**. |
| **GitHub Pages** | One site per repository, so GREEN needs another place: a second repository (for example `<repo>-green`) with Pages on, or connect the `green` branch to one of the hosts above. ([docs](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)) | Public. |
| **Netlify Drop / Cloudflare drag and drop** | Make a second project and drop the new `site` folder there first. | Public (Netlify Drop is password protected until claimed). |

GREEN must use exactly the same files and settings as the live site will after promotion: no "test" banners or
GREEN-only code, so what you test is exactly what goes live.

## 6. Rolling back

| Host | How |
|---|---|
| **Vercel** | **Deployments** → the previous production deployment → **…** → **Instant Rollback** (on the free Hobby plan: the immediately previous one). Or the agent makes a revert commit on `main` back to the last `blue-*` tag. ([docs](https://vercel.com/docs/instant-rollback)) |
| **Netlify** | **Deploys** → an earlier deploy → **Publish deploy**. ([docs](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/)) |
| **Cloudflare Pages** | **Deployments** → an earlier production deployment → **…** → **Rollback to this deployment**. ([docs](https://developers.cloudflare.com/pages/configuration/rollbacks/)) |
| **GitHub Pages** | No rollback button: the agent makes a revert commit back to the last `blue-*` tag, and the site republishes. |

Never use a force-push to roll back without the owner's permission. After a rollback: check the live site again,
log it in `CHANGELOG.md`, and fix the problem on GREEN before trying again.

## 7. Which prompt to use

All in [ai-prompts.json](ai-prompts.json):

| Step | Prompt |
|---|---|
| First time: mark BLUE and set up GREEN | `set_up_blue_green` |
| Put changes on GREEN and get the link | `deploy_to_green` |
| Test GREEN and compare it with BLUE | `test_green` |
| Make GREEN live (after your yes) | `promote_green_to_blue` |
| Something is wrong on the live site | `rollback_to_blue` |
| What changed in the last release | `explain_what_changed` |

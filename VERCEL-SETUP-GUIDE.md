# Put your website online at your-name.vercel.app

> **AI agents:** read [ai-agent-rules.md](ai-agent-rules.md) first.
>
> **Publishing this invitation project?** [docs/PUBLISHING-GUIDE.md](docs/PUBLISHING-GUIDE.md) covers it on four
> hosts (GitHub Pages, Vercel, Cloudflare Pages and Netlify), and
> [docs/SAFE-UPDATES-BLUE-GREEN.md](docs/SAFE-UPDATES-BLUE-GREEN.md) covers updating it safely. This guide is the
> general Vercel walk-through, for any website.

A step-by-step guide for people who don't write code. You need a web browser and about 15–30 minutes. You don't
install anything, type commands or pay anything.

When you finish, your website will be at an address like **https://your-name.vercel.app**. Anyone you send that
address to can open it on their phone or computer.

> Vercel and GitHub change their screens from time to time. If a button in this guide has a slightly different
> name on your screen, choose the one that means the same thing.

---

## Contents

1. [Before you start](#1-before-you-start)
2. [Choose a way](#2-choose-a-way)
3. [Way A: drag and drop (quickest)](#3-way-a-drag-and-drop-quickest)
4. [Way B: GitHub + Vercel (recommended)](#4-way-b-github--vercel-recommended)
5. [Choose or change your address](#5-choose-or-change-your-address)
6. [Update your website later](#6-update-your-website-later)
7. [If something goes wrong](#7-if-something-goes-wrong)
8. [Good to know](#8-good-to-know)
9. [Words used in this guide](#9-words-used-in-this-guide)

---

## 1. Before you start

### What you need

- **Your website's files, in one folder on your computer.** Someone may have made them for you, or you may have
  downloaded them from a website builder.
- **An email address.**
- **A computer with a web browser** (Chrome, Edge, Safari or Firefox). A phone is hard to use for this.

### Check your folder (this prevents the most common problem)

Open your website's folder.

- There must be a file called **`index.html`** directly inside it, not inside another folder within it. This is
  your home page; without it the address shows an error.
- The name must be all lower case: `index.html`, not `Index.html` or `INDEX.HTML`.
- Your other files (pictures, other pages, a `css` or `assets` folder) sit next to it.

A good folder looks like this:

```
my-website/
├── index.html        ← must be here, at the top
├── about.html
└── images/
    └── photo.jpg
```

A folder that will **not** work:

```
my-website/
└── my-website/       ← an extra folder in between
    └── index.html
```

If yours looks like the second picture, use the inner folder.

**Is your website a "project" that needs building?** If someone made your website with a tool like React,
Next.js or Vite, and your folder has files like `package.json` instead of `index.html`, that's fine. Way B below
handles it, and Vercel recognises these tools by itself. If you're not sure, try Way B; it works for both.

---

## 2. Choose a way

| | **Way A: drag and drop** | **Way B: GitHub + Vercel** |
|---|---|---|
| How long | About 5 minutes | About 20–30 minutes the first time |
| Accounts | Vercel | Vercel and GitHub (both free) |
| Updating later | Each new upload makes a **new** website with a **new** address | Upload changed files and the same address updates by itself |
| Best for | Trying it out, or a page you'll never change | A website you'll keep (an invitation, a portfolio, a small business page) |

**If you might ever change your website, use Way B.** You can try Way A first and switch later.

---

## 3. Way A: drag and drop (quickest)

1. Go to **[vercel.com/drop](https://vercel.com/drop)**.
2. If asked, create a free account: choose **Continue with Email** (or Google or GitHub), and follow the
   instructions. If it asks which plan, choose **Hobby** (the free one).
3. Drag your website **folder** onto the page. You can also drop a `.zip` file of it.
4. Give the project a name, for example `sara-portfolio`. This name usually becomes your address
   (`sara-portfolio.vercel.app`).
5. Click **Deploy**.
6. Wait a minute. When it says it's ready, click the address or **Visit** to see your website.

That's it: your website is online. Copy the address from your browser's address bar and share it.

**To change it later:** a new drop creates a new project with a new address. If you'll be making changes, set up
Way B instead, so your address stays the same.

---

## 4. Way B: GitHub + Vercel (recommended)

GitHub is a free website that stores your files online. Vercel reads them from there and publishes them. When you
upload a changed file to GitHub, Vercel republishes your website automatically.

### Step 1: Create a GitHub account

1. Go to **[github.com](https://github.com)** and click **Sign up**.
2. Enter your email, a password and a username. Your username can be seen by others, so choose one you're happy
   with.
3. Confirm your email with the code GitHub sends you.
4. If GitHub asks questions about how you'll use it, you can skip them or pick anything; the free plan is enough.

### Step 2: Create a place for your files (a "repository")

1. On GitHub, click the **+** at the top right, then **New repository**.
2. **Repository name:** something simple, like `my-website`. Use letters, numbers and dashes only.
3. **Public or Private:**
   - **Private** means only you can see the files on GitHub. Your website itself is still public once it's on
     Vercel. Private works fine with Vercel's free plan.
   - **Public** means anyone can see your files on GitHub.
   - If unsure, choose **Private**.
4. Leave the other options as they are, and click **Create repository**.

### Step 3: Upload your website's files

1. On the new repository's page, click the link **uploading an existing file**. (Or click **Add file**, then
   **Upload files**.)
2. Open your website folder on your computer and select **everything inside it**: `index.html` and all the other
   files and folders. Drag them onto the GitHub page.
   - Drag the **contents** of the folder, not the folder itself. That way `index.html` ends up at the top, where
     it must be.
3. Wait until every file has finished uploading. Large pictures take longer.
4. At the bottom, click the green **Commit changes** button. ("Commit" just means "save".)
5. You should now see your files listed, with `index.html` among them at the top level.

### Step 4: Create a Vercel account linked to GitHub

1. Go to **[vercel.com/signup](https://vercel.com/signup)**.
2. If asked for a plan, choose **Hobby** (free, for personal projects).
3. Choose **Continue with GitHub**, and click **Authorize** when GitHub asks if Vercel may use your account. Using
   GitHub to sign in saves a step later.

### Step 5: Put your website on Vercel

1. In Vercel, click **Add New…** and then **Project** (on a brand-new account, Vercel may show this page by itself).
2. Under **Import Git Repository**, you should see your repository (`my-website`).
   - If you don't see it, click **Install** or **Adjust GitHub App Permissions**. In the GitHub window that opens,
     choose **Only select repositories**, pick your repository, and click **Install** or **Save**.
3. Click **Import** next to your repository.
4. On the next page:
   - **Project Name:** this usually becomes your address. `sara-portfolio` gives `sara-portfolio.vercel.app`. You
     can change the address later (section 5).
   - **Framework Preset:** for a plain website folder (with `index.html`), choose **Other**. For a "project" (React,
     Next.js, Vite…), Vercel normally picks the right one by itself; leave it.
   - Leave **Build and Output Settings** and **Environment Variables** as they are.
5. Click **Deploy**.
6. Wait about a minute. When you see a congratulations screen, click the picture of your website, or
   **Continue to Dashboard** and then **Visit**.

Your website is online. The address is shown on the project's page in Vercel, under **Domains**.

---

## 5. Choose or change your address

Every Vercel website gets a free address ending in **`.vercel.app`**. Each name can be used by only one website in
the world, so if someone already has `sara.vercel.app`, you can't have it.

To choose a different one:

1. In Vercel, open your project.
2. Click **Settings**, then **Domains**.
3. Click **Add** (or **Add Domain**), type the address you want, for example `sara-ahmed-portfolio.vercel.app`, and
   confirm.
   - If it's taken, Vercel will say so. Try another, for example by adding a word or the year.
4. The new address works within a minute or two. The old one keeps working too, unless you remove it from the same
   list.

Tips for a good address:
- Short and easy to say aloud: `sara-and-ali.vercel.app` rather than `my-website-final-v2.vercel.app`.
- Letters, numbers and dashes only. No spaces.
- Choose it **before** you share the address or print it anywhere (for example in a QR code). Changing it later
  means the printed address must keep working, so you'd have to keep the old one in the list.

**Want your own address without `.vercel.app`** (like `www.sara.com`)? You'd buy a domain name (about $10–20 a
year) and add it in the same **Domains** page. That's optional and not covered here.

---

## 6. Update your website later

### With Way B (GitHub)

1. Go to your repository on GitHub.
2. Click **Add file**, then **Upload files**.
3. Drag in the changed files. A file with the same name as an existing one **replaces** it. Keep the same folder
   arrangement: a picture that lives in `images/` must be uploaded inside an `images` folder.
4. Click **Commit changes**.
5. Vercel notices within seconds and republishes. After a minute or two, the address shows the new version. You
   can watch it happen in Vercel, on your project's **Deployments** page.

To **delete** a file: open it on GitHub, click the **⋯** (three dots) menu, choose **Delete file**, then **Commit
changes**.

If you still see the old version, your browser may be showing a saved copy. Reload the page (on a computer, press
**Ctrl + F5**, or **Cmd + Shift + R** on a Mac), or open it in a private window.

### With Way A (drag and drop)

A new drop makes a new project with a new address. To keep one address, move to Way B: do steps 1–5 of Way B, then
give the new project the address you want (section 5).

---

## 7. If something goes wrong

| What you see | What it usually means | What to do |
|---|---|---|
| **404: NOT_FOUND** when you open the address | Vercel can't find your home page | Check that `index.html` is at the top of your files (not inside a folder) and named in lower case. On GitHub, it should be in the first list you see. |
| The page shows, but **pictures are missing** or links are broken | A file name or folder name doesn't match exactly | On the internet, `Photo.JPG` and `photo.jpg` are different files (on Windows they look the same). Make the names in your files match the real file names exactly, including capital letters. |
| **Build failed** / a red error in Vercel | Vercel tried to "build" a plain website | In Vercel: **Settings → Build and Deployment** (or **General**), set **Framework Preset** to **Other**, clear any build command, save, then on **Deployments** choose **Redeploy**. |
| Your repository doesn't appear in Vercel | Vercel hasn't been allowed to see it | Step 5, point 2: **Adjust GitHub App Permissions** and add the repository. |
| Your change doesn't show | Your browser shows a saved copy, or Vercel is still working | Wait two minutes, then reload with **Ctrl + F5** (Mac: **Cmd + Shift + R**). Check **Deployments** in Vercel: the newest one should say **Ready**. |
| The name you want is taken | Someone else has it | Add a word, your surname or the year. |
| Vercel asks for a credit card | You chose a paid plan | You don't need one. Choose **Hobby**. |

You can't break anything permanently. Every version is kept: on the **Deployments** page, you can open an older
version and choose to make it live again (**Promote** or **Instant Rollback**).

---

## 8. Good to know

- **Cost:** the **Hobby** plan is free, for personal, non-commercial use: invitations, portfolios, hobby sites. A
  business website or anything that earns money needs Vercel's paid **Pro** plan.
- **Who can see it:** anyone who has the address. It isn't secret. Don't put anything on it you wouldn't want a
  stranger to see, like phone numbers, home addresses or ID documents, unless you're comfortable with that.
- **Search engines** like Google may list your website. If you don't want that, ask whoever made the site to add a
  "noindex" setting.
- **Security:** your website is served over **https** (the padlock in the address bar) automatically.
- **Your files on GitHub:** a **Private** repository keeps the files themselves out of view on GitHub. Everything
  the website shows is still public once it's online.
- **Keep your passwords safe:** whoever logs into your GitHub or Vercel account can change your website. Turning
  on **two-factor authentication** in both accounts' settings is a good idea.
- **Taking it down:** in Vercel, open the project, then **Settings → General**, and at the bottom **Delete
  Project**. The address stops working.

---

## 9. Words used in this guide

| Word | Meaning |
|---|---|
| **Vercel** | The company that puts your website on the internet (it "hosts" it). |
| **GitHub** | A website that stores your files online and keeps every version of them. |
| **Repository** ("repo") | One folder on GitHub holding one website's files. |
| **Commit** | Saving your uploaded or changed files on GitHub. |
| **Deploy** / **deployment** | Vercel publishing your files as a website. Each publish is one "deployment". |
| **Domain** | A website address, like `sara.vercel.app` or `www.sara.com`. |
| **Hobby plan** | Vercel's free plan for personal projects. |
| **`index.html`** | The file a browser opens first: your home page. |

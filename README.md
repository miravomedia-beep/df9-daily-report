# DF9 Daily Work Report

An end-of-day form for Shivani (DF9). Every submission becomes a page in the **Daily Work Reports DF9** database in Notion (inside the private **DF9** page, kept apart from Elestate), one page per day, with the numbers as columns and the leads, meetings, site visits and notes inside the page.

```
Shivani's phone / laptop                     Cloudflare Worker (free)            Notion
GitHub Pages: index.html  ── POST report ──▶  checks team code, holds  ──────▶  Daily Work Reports DF9
                                              the Notion secret                 (new page per day)
```

GitHub Pages only serves static files, so it can't keep the Notion secret. That's why there's a small Worker in the middle. The repo has **no secrets in it**, so it can be public.

## Files

| File | What it is |
|---|---|
| `index.html` | The form (works on phone and desktop, keeps unsent answers on the device) |
| `config.js` | The one line you edit: where the form sends reports |
| `notion.js` | Turns a report into a Notion page (shared by both server options) |
| `worker/worker.js` + `worker/wrangler.toml` | Cloudflare Worker, deploy with the command line |
| `worker/worker-single-file.js` | The same Worker as one file, to paste into the Cloudflare dashboard (no command line) |
| `api/submit.js` | Alternative: the same thing as a Vercel function |

---

## Setup (about 15 minutes, once)

### 1. Connect Notion

1. Go to <https://www.notion.so/profile/integrations> → **New integration**. Name it `DF9 Daily Report`, type **Internal**, pick your workspace, then save.
2. Copy the **Internal Integration Secret** (starts with `ntn_`). This is your `NOTION_TOKEN`.
3. Open the **Daily Work Reports DF9** database in Notion (inside the private **DF9** page, kept apart from Elestate) → **•••** (top right) → **Connections** → add **DF9 Daily Report**.

The database ID is already filled in: `42c5b8198b938181b98def320d0fb5ee`.

### 2. Pick a team code

Make up a code, e.g. `df9-shivani-2026`. Shivani types it once on her phone and the form remembers it. It stops strangers from posting into your Notion if the link gets out. This is your `FORM_KEY`.

### 3. Deploy the Worker (Cloudflare, free)

**Option A: dashboard, no command line**
1. Sign in at <https://dash.cloudflare.com> → **Workers & Pages** → **Create** → **Start with Hello World** → name it `df9-daily-report` → **Deploy**.
2. **Edit code**, delete everything, paste the contents of `worker/worker-single-file.js`, then **Deploy**.
3. **Settings → Variables and Secrets**, then add:
   - `NOTION_TOKEN`: Secret, your `ntn_…` secret
   - `FORM_KEY`: Secret, your team code
   - `NOTION_DATABASE_ID`: Text, `42c5b8198b938181b98def320d0fb5ee`
   - `ALLOWED_ORIGIN`: Text, `https://miravomedia-beep.github.io` (optional but recommended)
4. Copy the Worker's address, e.g. `https://df9-daily-report.yourname.workers.dev`.

**Option B: command line**
```bash
cd worker
npx wrangler login
npx wrangler secret put NOTION_TOKEN   # paste ntn_… secret
npx wrangler secret put FORM_KEY       # paste team code
npx wrangler deploy                    # prints the Worker URL
```
(Set `ALLOWED_ORIGIN` in `worker/wrangler.toml` to your GitHub Pages address first.)

### 4. Point the form at the Worker

In `config.js`, replace `PASTE_YOUR_WORKER_URL_HERE` with the Worker address from step 3.

### 5. GitHub Pages

Already set up: this repo is served at <https://miravomedia-beep.github.io/df9-daily-report/> (Settings → Pages → Deploy from branch `main` / root). Editing `config.js` on GitHub redeploys it within a minute.

### 6. Test it, then send it to Shivani

Open the link, enter the team code, put in a couple of numbers and submit. A page called "Shivani – Fri, 4 Dec 2026" should appear in **Daily Work Reports DF9** within a few seconds. Delete the test page, then send Shivani the link and the team code.

---

## How it behaves

- **One page per day.** If she sends the same date again, the earlier page goes to Notion's trash (you can restore it from there) and the new one replaces it.
- **Drafts are kept** on her device while she types, so closing the tab doesn't lose anything.
- **In Notion:** the "Latest first" table shows the day's numbers as columns, including a "Total new leads" column. "Calendar" shows which days have reports. Open a page to see the key leads, meetings and site visits tables, plus her notes.

## Using Vercel instead (one place for everything)

Import the repo at <https://vercel.com/new>, add the environment variables `NOTION_TOKEN`, `NOTION_DATABASE_ID`, `FORM_KEY`, and set `apiUrl: "/api/submit"` in `config.js`. Vercel then serves the form and the function together, and you don't need GitHub Pages or Cloudflare.

## Changing the form

Adding a new number to track takes three edits:
1. Add `['key','Label']` to `NUMS` in `index.html`.
2. Add `key: 'Notion column name'` to `NUM_FIELDS` in `notion.js` (and regenerate `worker-single-file.js` if you use the dashboard option).
3. Add a Number column with exactly that name to the Notion database.
# df9-daily-report
DF9 daily work report form: Shivani's end-of-day update, saved to Notion

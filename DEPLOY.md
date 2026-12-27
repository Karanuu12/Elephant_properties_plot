# Putting the site online

Recommended: Cloudflare, free also for business. Vercel works too, see the end.

The site is a folder of ready-made files (`out/`) plus one small Worker (`worker/index.ts`) that answers `/api`.
Cloudflare serves the files free with no traffic cap. The Worker handles staff login, plot changes and visit requests.

## Free limits that matter
| | Free plan |
|---|---|
| Visitors opening pages, images, 3D models | no limit |
| `/api` requests | 100,000 a day. Each visit makes one; pages keep working if it runs out |
| Database | 5 million rows read and 100,000 written a day |
| Builds from GitHub | 3,000 minutes a month |

## Option A: from GitHub (every push goes live)
1. Sign up at [dash.cloudflare.com](https://dash.cloudflare.com).
2. **Workers & Pages → Create → Import a repository** and pick this one. The person doing this needs access to the repository on GitHub.
3. Settings on that page:
   - Production branch: `main`. If the launch work is still on `swapna-nagari-launch`, merge it on GitHub first, or pick that branch here
   - Project name: `swapna-nagari` (must match `name` in `wrangler.jsonc`)
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
   - Build variable: `NEXT_PUBLIC_SITE_URL` = the address visitors will use, e.g. `https://swapna-nagari.YOUR-NAME.workers.dev`
4. Deploy. The database is created by itself.
5. Do "Staff login" below.

## Option B: from this computer
```bash
npx wrangler login
NEXT_PUBLIC_SITE_URL=https://swapna-nagari.YOUR-NAME.workers.dev npm run deploy
```
In PowerShell, set the variable first: `$env:NEXT_PUBLIC_SITE_URL = "https://…"`, then `npm run deploy`.

## Staff login (once)
The admin panel stays locked until these exist. In the dashboard: your Worker → **Settings → Variables and Secrets → Add**, type **Secret**.

| Name | Value |
|---|---|
| `ADMIN_PASSWORD` | your own, long password. `admin123` is refused |
| `EXECUTIVE_PASSWORD` | a different password (optional) |
| `ADMIN_SECRET` | 40 or more random characters. Changing it logs everyone out |
| `ENQUIRY_WEBHOOK_URL` | optional: where visit requests are sent as JSON. Without it, the form opens WhatsApp with the details filled in |

## Your own domain
Worker → **Settings → Domains & Routes → Add → Custom domain**. Then change `NEXT_PUBLIC_SITE_URL` to it and deploy again,
because link previews, the sitemap and search engines use that address.

## After the first deploy
- Open the site on a phone, and share a plot link on WhatsApp to see the preview.
- Log in at `/admin`, change one plot, and check it on another phone. Changes show within a minute.
- Add the site to [Google Search Console](https://search.google.com/search-console) and submit `/sitemap.xml`.
- To undo a bad deploy: Worker → **Deployments → Rollback**.

## Vercel instead
The site also runs on Vercel, with nothing to change in the code. Know this first: Vercel's free (Hobby) plan is for personal,
non-commercial use. A client's sales site belongs on Vercel's paid plan, or on Cloudflare for free.

1. Import the repository in Vercel. Framework: Next.js. No build settings to change. Under **Settings → Git**, the production branch must be the one that holds this site.
2. **Settings → Environment Variables** → add `ADMIN_PASSWORD`: your own, long password. Optional: `EXECUTIVE_PASSWORD`, `ADMIN_SECRET`
   (40 or more random characters), `ENQUIRY_WEBHOOK_URL`, and `NEXT_PUBLIC_SITE_URL` for your own domain.
3. **Storage → Upstash for Redis** (free) → connect it to the project. Without it staff can log in but not save.
4. **Deployments → Redeploy**. New settings only count from the next deployment.
5. Share the **production** address. Long addresses with random letters are test links: Vercel asks visitors to log in there.

Test links accept the sample login (admin / admin123) and keep their own changes. The public site refuses it, because it is printed in this repository.

## Why not Netlify?
Its free plan allows business use, but its monthly credits cover at most about 15 GB of traffic, and then the site is paused.

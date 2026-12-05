# Vercel Deployment Guide

This repository deploys as two Vercel projects connected to the same GitHub
repository:

| Project | Root Directory | Runtime | Public URL purpose |
| --- | --- | --- | --- |
| Frontend | `frontend` | Vite static site | Portfolio pages |
| Backend | `backend` | Express on Vercel Functions | `/health` and `/api/v1/*` |

The backend exports its Express app from `src/app.js`, which Vercel recognizes
as an Express entry point. Portfolio content is currently held in static data
modules, so MongoDB is not required. The contact form uses Nodemailer and needs
real SMTP credentials before it can send messages.

## 1. Prepare the repository

1. Push the deployment configuration and application fixes to the repository's
   production branch (`main` in this checkout).
2. Sign in to Vercel and connect the GitHub account that can access this
   repository.
3. Keep the repository-level `package-lock.json` and workspaces in place. In
   both Vercel projects, leave **Include files outside the Root Directory**
   enabled so the shared lockfile remains available.

## 2. Create the frontend project

1. In Vercel, select **Add New → Project**, import this repository, and create
   the project (for example, `safwan-portfolio-web`).
2. Set **Root Directory** to `frontend`.
3. Use the Vite framework preset. Confirm these build settings:

   - Install Command: auto-detected from the repository lockfile/workspaces
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Node.js Version: `24.x`

4. Set **Production Branch** to `main`.
5. Deploy once. Vercel will give the frontend a `*.vercel.app` production URL.
   Record the exact HTTPS origin (scheme and host, with no trailing slash).

The frontend's `vercel.json` provides the SPA fallback needed for direct links
such as `/projects` and `/blog`. It also sets security response headers and
long-lived caching for fingerprinted `/assets/*` files.

## 3. Create the backend project

1. Select **Add New → Project** again and import the same repository as a
   second project (for example, `safwan-portfolio-api`).
2. Set **Root Directory** to `backend` and keep files outside the root
   directory enabled for the shared lockfile.
3. Confirm **Node.js Version** is `24.x`. Let Vercel detect the Express app in
   `src/app.js`; no custom build command or static output directory is needed.
4. The backend's `vercel.json` allows up to 60 seconds for the function, which
   accommodates slow SMTP responses on plans that support that duration.
5. Deploy once and record the exact HTTPS backend URL.

Vercel's Node.js runtime defaults to `iad1` (Washington, D.C.). Since this
portfolio is based in India, you can select `bom1` (Mumbai) in **Settings →
Functions → Function Regions** to reduce API latency. Hobby can select one
region; review your plan's regional pricing before changing this setting.

## 4. Add environment variables

In each project, open **Settings → Environment Variables**. Add production
values to the **Production** environment, and add separate, safe values for
**Preview**. Vercel applies environment changes to new deployments, so redeploy
after changing them.

### Backend project

| Variable | Production value | Required |
| --- | --- | --- |
| `CLIENT_ORIGINS` | Exact frontend origin, e.g. `https://your-site.vercel.app` | Yes |
| `API_PREFIX` | `/api/v1` | Optional; this is the code default |
| `EMAIL_PROVIDER` | `nodemailer` | Yes for contact delivery |
| `SMTP_HOST` | SMTP hostname from your email provider | Yes for contact delivery |
| `SMTP_PORT` | `587` (or the provider's TLS port) | Yes for contact delivery |
| `SMTP_USER` | Provider's authenticated account | Yes for contact delivery |
| `SMTP_PASSWORD` | Provider password or app password | Yes for contact delivery |
| `CONTACT_NOTIFICATION_EMAIL` | Inbox that should receive messages | Yes for contact delivery |
| `RATE_LIMIT_WINDOW_MS` | `900000` | Optional; defaults to 15 minutes |
| `RATE_LIMIT_MAX` | `100` | Optional; defaults to 100 requests |
| `CONTACT_RATE_LIMIT_WINDOW_MS` | `3600000` | Optional; defaults to 1 hour |
| `CONTACT_RATE_LIMIT_MAX` | `5` | Optional; defaults to 5 submissions |
| `LOG_LEVEL` | `info` | Optional |

Vercel supplies `NODE_ENV`, `VERCEL`, and `VERCEL_URL`; do not add `PORT` for
this function deployment. `MONGODB_URI` is not needed by the current API. The
SMTP password must stay in the backend project and must never use a `VITE_`
prefix.

Use an email provider's authenticated SMTP service on port 587 or 465, not port
25. Vercel allows outbound SMTP other than port 25, but recommends an email
provider's API for reliability and delivery analytics. This code awaits the
SMTP send before returning; contact delivery still needs a live end-to-end
check after deployment.

### Frontend project

| Variable | Production value | Required |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `https://your-api.vercel.app/api/v1` | Yes |

`VITE_*` values are embedded in public browser JavaScript. Only put public URLs
there; never add SMTP credentials or other secrets to the frontend project.

### Preview environment

Keep preview testing isolated from production email. After each project has a
preview deployment, use its stable branch alias to set:

- Frontend **Preview** `VITE_API_BASE_URL` to the backend preview alias plus
  `/api/v1`.
- Backend **Preview** `CLIENT_ORIGINS` to the frontend preview origin.
- Do not add production SMTP credentials to Preview unless you explicitly want
  preview submissions to send real email.

For a custom frontend domain, update `CLIENT_ORIGINS` to the exact origin. A
comma-separated list is supported for multiple approved origins (for example,
apex and `www` domains). Do not include paths or trailing slashes.

## 5. Publish and connect domains

1. Check that both projects use `main` as their Production Branch.
2. Add the desired custom domain to the frontend project under **Settings →
   Domains** and follow the DNS instructions Vercel shows for your registrar.
3. If using a custom API hostname, add it to the backend project as well.
4. Update the frontend production `VITE_API_BASE_URL` to the final backend URL
   and backend production `CLIENT_ORIGINS` to the final frontend origin(s).
5. Redeploy both projects after the variable changes. Pushes to `main` will
   then create production deployments; other branches create previews.

## 6. Add an edge rate limit for the contact route

The Express rate limiter uses an in-memory store, so it is a per-function
instance safeguard and its counters are not shared across Vercel instances.
Add a Vercel Firewall rule on the **backend project** for stronger distributed
protection:

1. Open **Firewall → Configure → New Rule**.
2. Match request path `/api/v1/contact` and method `POST`.
3. Select **Rate Limit**, key it by source IP, and start with 5 requests per
   10-minute window and a 429 response.
4. Review and publish the rule, then monitor it in the Firewall view.

Vercel currently lists Firewall rate limiting on all plans, with usage pricing
that varies by region. Review the current pricing before publishing a rule.
Keep the Express 5-per-hour check as a second layer.

## 7. Verify the live deployments

After both production deployments are Ready, check these URLs:

1. `https://<backend-domain>/health` returns HTTP 200 and JSON with uptime.
   The database field may say `disconnected`; that is expected because the
   current API does not use MongoDB.
2. `https://<backend-domain>/api/v1` returns the API name and version.
3. `https://<backend-domain>/api/v1/portfolio` returns portfolio data.
4. `https://<frontend-domain>/` loads the homepage without console errors.
5. Open `/about`, `/projects`, `/blog`, and `/contact` directly, then refresh
   each URL. The Vercel SPA rewrite should still serve the app.
6. In the browser Network panel, confirm the frontend requests the backend
   domain and its data endpoints return 200 with the frontend origin allowed.
7. Submit a short, clearly marked test message from `/contact` only after SMTP
   is configured. Confirm the success response and receipt in the target inbox.
   This sends a real email. If email is not configured, the API should return a
   clear 503 response and the form should offer the direct email link.
8. Check both projects' **Runtime Logs** for errors. In the backend, verify
   that the platform identifies the client IP and that repeated requests are
   limited as configured.

If a deployment fails, open its Build Logs, fix the first reported error, and
redeploy. To restore a previous known-good version, use the Vercel project's
Deployments page and promote or redeploy that deployment. Environment variable
changes also require a new deployment.

## Current production checks and known limits

- The current production build emits a 391 KB main JavaScript chunk (about
  131 KB gzip) after route splitting. This is below Vite's 500 KB warning.
- Seventeen opaque page images are now built from quality-92 JPEGs. Their
  combined size fell from 27.09 MB to 4.26 MB (84.3% smaller); the original
  PNGs remain in the repository but are not included in the build.
- The two large images that need transparency (`aboutBG.png` and
  `hero-mobile.png`) remain PNGs at about 2.1 MB and 1.3 MB. A transparent
  WebP/AVIF pipeline could reduce those further.
- Run `npm run lint`, `npm test`, and `npm run build` before deployment. The
  backend smoke tests cover health, API metadata, portfolio data, and invalid
  contact submissions; live endpoint checks above cover the deployed app.
- Email delivery depends on the chosen SMTP provider's authentication and
  deliverability rules. Vercel recommends a provider API for production email
  workloads; moving from SMTP would require an application change.

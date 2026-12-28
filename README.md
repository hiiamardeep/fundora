# Fundora — personal finance, made calm

Fundora is a mobile-first personal finance web app: track income and expenses, plan monthly budgets with gentle alerts, run interactive savings challenges, set savings goals, and read honest reports built only from your real data.

Built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, and **Neon Postgres** (via `pg`). Charts are hand-built with SVG/CSS — no chart library.

## Quick start

1. Create a free Postgres database at [Neon](https://neon.tech) and copy the **pooled** connection string.
2. Configure the environment:

   ```bash
   cp .env.example .env.local
   # edit .env.local and set DATABASE_URL (plus Google OAuth credentials below)
   ```

3. Install and run:

   ```bash
   npm install
   npm run dev
   ```

Open <http://localhost:3000>. Use **Continue with Google** (once Google OAuth is configured), create an email/password account, or tap **Explore the live demo** on the sign-in page to get a fresh, seeded demo workspace (6 months of INR data, budgets, challenges and goals). Demo accounts are isolated from each other and cleaned up automatically after 24 hours.

Tables are created automatically with `CREATE TABLE IF NOT EXISTS` on the first database access, so no separate migration step is needed.

### Google sign-in setup

Google OAuth is the primary sign-in option; email/password and the live demo stay available as alternatives.

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), create an **OAuth client ID** of type **Web application**.
2. Add these **Authorized redirect URIs**:
   - Local: `http://localhost:3000/api/auth/google/callback`
   - Render: `https://<your-service>.onrender.com/api/auth/google/callback`
3. Set the credentials in `.env.local` (and on Render for production):

   ```bash
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   ```

4. Restart the server. The callback URL is derived from the request origin (or `RENDER_EXTERNAL_URL` on Render); set `APP_URL` or `GOOGLE_REDIRECT_URI` if you need to pin it.

First-time Google users get a new account seeded with the default categories. If a verified Google email matches an existing email/password account, the two are linked automatically. Google-created accounts start without a password and can add one later in Settings.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint (Next.js config) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Unit tests for money parsing, date ranges, challenge tile math, budgets, insights and formatting |

`DATABASE_URL` is required (`POSTGRES_URL` and `NEON_DATABASE_URL` are accepted as fallbacks). Optional: `PG_POOL_MAX` sets the per-process connection pool size (default `5`).

Google OAuth: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` enable Google sign-in. `APP_URL` / `GOOGLE_REDIRECT_URI` can override the derived callback origin.

> The production build downloads Inter and Sora through `next/font/google`, so the build machine needs network access to Google Fonts.

## Deploy on Render

The repo includes a [`render.yaml`](render.yaml) Blueprint for a Render Web Service backed by Neon.

### Option A — Blueprint

1. Push this repo to GitHub.
2. In Render: **New → Blueprint**, pick the repository, and apply.
3. When prompted, paste your Neon pooled connection string into `DATABASE_URL` and your Google OAuth credentials into `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.
4. Add `https://<your-service>.onrender.com/api/auth/google/callback` to the Google OAuth client's Authorized redirect URIs.
5. Render runs `npm ci && npm run build`, starts `npm run start`, and health-checks `/api/health`.

### Option B — Manual Web Service

1. In Render: **New → Web Service**, connect the GitHub repo.
2. Runtime: **Node** · Build Command: `npm ci && npm run build` · Start Command: `npm run start`.
3. Environment variables:
   - `DATABASE_URL` = your Neon pooled connection string
   - `GOOGLE_CLIENT_ID` = Google OAuth web client ID
   - `GOOGLE_CLIENT_SECRET` = Google OAuth web client secret
   - `NODE_VERSION` = `22.16.0`
4. Health Check Path: `/api/health`.
5. Add the Render callback URL `https://<your-service>.onrender.com/api/auth/google/callback` to the Google OAuth client. Optionally set `APP_URL` to your public URL.

Render supplies `PORT` automatically. No persistent disk is needed because all data lives in Neon.

## Features

- **Dashboard** — Available Balance (all-time income minus expenses), Income, Expenses and Net Savings for the selected period; period switcher (today / week / month / year / custom); 6-month cashflow chart; monthly budget card; savings target and challenge progress; recent transactions; dismissible budget-threshold banner (50% / 80% / 100%).
- **Transactions** — unified ledger with search, type/category/date filters, sorting and pagination; add, edit and delete from a single modal; dedicated **Income** and **Expenses** pages. Default income and expense categories are seeded per user, and categories you add are yours alone.
- **Budgets** — per-month overall limit, optional monthly savings target, optional per-category limits, copy from the previous month, live preview of remaining budget. Clearing everything removes the month's plan.
- **Savings challenges** — pick a preset (₹5,000 / ₹10,000 / ₹20,000 / ₹50,000 / ₹1,00,000) or build a custom target with 5–100 tiles, and choose one of six themes: Golden Classic, Emerald, Ocean, Rose, Minimal White, Dark Premium. Tap a tile to mark it saved; tap a saved tile to undo (with confirmation). Pause, resume, reset and delete with confirmation. Completed challenges move to a celebration state with history and confetti, and can be reopened by undoing a tile. Challenge saving is tracked separately and never counts as income or expenses.
- **Savings goals** — emoji + colour, optional target date, contributions and withdrawals with full entry history, progress derived from entries; withdrawals cannot exceed what you have saved; goals complete automatically at 100%.
- **Reports** — 6- or 12-month analytics: KPIs with change vs the previous period, cashflow chart, month-by-month table, category pulse, and insights that only appear when there is enough real data (otherwise a checklist shows what to add).
- **Settings** — profile, appearance (light / dark / system, also saved to your account), currency selection (formatting only — amounts are never converted), notification thresholds (50% off by default; 80% and 100% on), category manager with usage protection, JSON/CSV export, password change (or setting a password on a Google-created account), and account deletion.
- **Auth & safety** — Google OAuth as the primary sign-in (authorization code + PKCE, state cookie, verified email) alongside email/password with bcrypt hashing, hashed HttpOnly session cookies, same-origin checks on mutations, login rate limiting, and every query scoped to the signed-in user.

## Financial rules

- All money is stored as integer **minor units** (paise/cents) and parsed with string arithmetic — no floating point.
- **Available Balance** = all-time income − expenses.
- **Net Savings** = income − expenses for the selected period.
- **Budget remaining** = limit − that month's expenses.
- **Challenge progress** = saved tiles ÷ target tiles. Challenge entries and goal entries are tracked separately from the ledger and never affect income, expenses or available balance.
- Formatting uses `Intl.NumberFormat`; INR in `en-IN` renders as `₹1,00,000`.
- A budget alert fires when spending crosses a threshold whose notification is enabled (50 / 80 / 100%). The dashboard banner can be dismissed per month and threshold.

## Project structure

```
src/
  app/
    (auth)/            login, register
    (app)/             dashboard, transactions, income, expenses, budgets,
                       savings, savings/[id], goals, reports, settings, admin
    api/               REST route handlers (auth, transactions, categories,
                       budgets, challenges, goals, settings, account, export)
  components/          UI primitives, shell/navigation, feature views, and
                       the playful cold-start animation
  lib/
    db.ts              Neon Postgres pool, query helpers, transactions, auto schema
    auth.ts            sessions, cookies, password checks, Google account linking
    google-auth.ts     Google OAuth flow, PKCE/state helpers, profile verification
    queries.ts         user-scoped data access
    analytics.ts       summaries, trends and insight generation
    challenges.ts      tile templates, interleaving and theme tokens
    money.ts dates.ts  formatting/parsing and timezone-safe date helpers
    validation.ts      zod schemas
    seed.ts            demo data
    __tests__/         unit tests
```

## Design

Fundora uses a calm forest-and-mint visual system: a deep green desktop rail, a floating mobile tab bar with a central quick-add button, soft rounded cards, Sora display numerals and Inter body text. Light and dark themes share the same semantic colour tokens, charts are custom CSS/SVG, and motion respects `prefers-reduced-motion`. Every page is laid out mobile-first with full-width touch targets and compact filter/editor rows.

## Admin access

Set `ADMIN_EMAILS` (comma-separated, case-insensitive) in Render → Environment to grant `/admin` access to those email addresses — for example `ADMIN_EMAILS=you@example.com`. Only listed emails see the Admin link in the sidebar/top bar and can open the admin dashboard; everyone else is redirected to `/dashboard`. `ADMIN_EMAIL` is accepted as a single-email fallback.

## Cold starts on Render's hobby plan

Render free web services spin down after inactivity, so the first request can take a while. Fundora handles this in three layers:

- A client heartbeat pings `/api/health` every 4 minutes while a tab is open (and immediately when returning to the tab).
- `.github/workflows/keep-awake.yml` pings `/api/health` every 10 minutes even when nobody has the app open (optionally override the URL with the repository variable `FUNDORA_URL`).
- If a navigation or slow transition still takes more than ~1 second, a minimal animated "waking up" card appears with three playful illustrations and rotating status lines until the page is ready.

## Notes

- CSRF protection is an origin check (`Origin`/`Referer` must match the request host) on all mutating routes.
- Theme preference is stored both on the account and in `localStorage`; a tiny inline script applies it before first paint to avoid flashes.
- Demo users are flagged `is_demo` and older ones are pruned the next time someone launches a demo.

# Fundora — personal finance, made calm

Fundora is a mobile-first personal finance web app: track income and expenses, plan monthly budgets with gentle alerts, run interactive savings challenges, set savings goals, and read honest reports built only from your real data.

Built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, and **SQLite** (`better-sqlite3`). Charts are hand-built with SVG/CSS — no chart library.

## Quick start

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. Create an account, or tap **Explore the live demo** on the sign-in page to get a fresh, seeded demo workspace (6 months of INR data, budgets, challenges and goals). Demo accounts are isolated from each other and cleaned up automatically after 24 hours.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint (Next.js config) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Unit tests for money parsing, date ranges, challenge tile math, budgets, insights and formatting |

The database lives at `data/fundora.db` by default and is created automatically on first use. Override it with `DATABASE_PATH=/some/path/fundora.db`. Put that path outside the repo if you want it kept elsewhere; `/data/` is git-ignored.

> The production build downloads Inter and Sora through `next/font/google`, so the build machine needs network access to Google Fonts.

## Features

- **Dashboard** — Available Balance (all-time income minus expenses), Income, Expenses and Net Savings for the selected period; period switcher (today / week / month / year / custom); 6-month cashflow chart; monthly budget card; savings target and challenge progress; recent transactions; dismissible budget-threshold banner (50% / 80% / 100%).
- **Transactions** — unified ledger with search, type/category/date filters, sorting and pagination; add, edit and delete from a single modal; dedicated **Income** and **Expenses** pages. Default income and expense categories are seeded per user, and categories you add are yours alone.
- **Budgets** — per-month overall limit, optional monthly savings target, optional per-category limits, copy from the previous month, live preview of remaining budget. Clearing everything removes the month's plan.
- **Savings challenges** — pick a preset (₹5,000 / ₹10,000 / ₹20,000 / ₹50,000 / ₹1,00,000) or build a custom target with 5–100 tiles, and choose one of six themes: Golden Classic, Emerald, Ocean, Rose, Minimal White, Dark Premium. Tap a tile to mark it saved; tap a saved tile to undo (with confirmation). Pause, resume, reset and delete with confirmation. Completed challenges move to a celebration state with history and confetti, and can be reopened by undoing a tile. Challenge saving is tracked separately and never counts as income or expenses.
- **Savings goals** — emoji + colour, optional target date, contributions and withdrawals with full entry history, progress derived from entries; withdrawals cannot exceed what you have saved; goals complete automatically at 100%.
- **Reports** — 6- or 12-month analytics: KPIs with change vs the previous period, cashflow chart, month-by-month table, category pulse, and insights that only appear when there is enough real data (otherwise a checklist shows what to add).
- **Settings** — profile, appearance (light / dark / system, also saved to your account), currency selection (formatting only — amounts are never converted), notification thresholds (50% off by default; 80% and 100% on), category manager with usage protection, JSON/CSV export, password change, and account deletion.
- **Auth & safety** — email/password with bcrypt hashing, hashed HttpOnly session cookies, same-origin checks on mutations, login rate limiting, and every query scoped to the signed-in user.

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
                       savings, savings/[id], goals, reports, settings
    api/               REST route handlers (auth, transactions, categories,
                       budgets, challenges, goals, settings, account, export)
  components/          UI primitives, shell/navigation, and feature views
  lib/
    db.ts              lazy SQLite singleton + idempotent schema
    auth.ts            sessions, cookies, password checks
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

## Notes

- CSRF protection is an origin check (`Origin`/`Referer` must match the request host) on all mutating routes.
- Theme preference is stored both on the account and in `localStorage`; a tiny inline script applies it before first paint to avoid flashes.
- Demo users are flagged `is_demo` and older ones are pruned the next time someone launches a demo.

<p align="center">
  <img src="public/simpleBudget.png" alt="simpleBudget logo" width="250" />
</p>

<h1 align="center">simpleBudget</h1>

<p align="center">
  A simple, open-source budgeting app built with React, TypeScript, and Supabase. Track expenses, share budgets, and manage your money.
</p>

<p align="center">
  <a href="https://github.com/simplesuite/simplebudget/blob/master/LICENSE"><img src="https://img.shields.io/github/license/simplesuite/simplebudget" alt="License" /></a>
  <a href="https://github.com/simplesuite/simplebudget/stargazers"><img src="https://img.shields.io/github/stars/simplesuite/simplebudget" alt="Stars" /></a>
  <a href="https://github.com/simplesuite/simplebudget/issues"><img src="https://img.shields.io/github/issues/simplesuite/simplebudget" alt="Issues" /></a>
  <a href="https://supabase.com"><img src="https://supabase.com/badge-made-with-supabase.svg" alt="Made with Supabase" /></a>
</p>

---

## What is simpleBudget?

simpleBudget is a free, open-source alternative to EveryDollar and YNAB for personal budgeting. It's a mobile-first progressive web app (PWA) you can install on iOS, Android, or desktop — or self-host with Docker.

Built for people who want a straightforward way to manage their money, with no ads and no bank connections. The hosted version is free for a single budget, with a paid Pro plan for the extras listed below. Self-hosting has every feature, free.

## Features

- **Multiple budgets** — Create and switch between separate budgets *(Pro on the hosted version; free accounts get one budget)*
- **Sections & categories** — Organize spending however you want
- **Transaction tracking** — Log income and expenses with split-transaction support
- **Budget sharing** — Share budgets with other users via QR code *(Pro on the hosted version)*
- **Analytics** — Planned income and expense breakdowns for the month, plus spending activity and multi-month trends *(spending activity and Trends are Pro on the hosted version)*
- **Copy budgets** — Duplicate a month's budget outline to another month
- **CSV export** — Download your data anytime *(Pro on the hosted version)*
- **Notifications** — Daily browser reminders for upcoming transactions
- **Dark & light mode** — Respects your preference
- **Offline support** — Works without internet, queues changes, and syncs when reconnected
- **Installable PWA** — Add to home screen on any device
- **Self-hostable** — Run on your own server via [simplesuite-selfhost](https://github.com/simplesuite/simplesuite-selfhost)

### Free vs. Pro on the hosted version

Everything not listed here is free on the hosted version. Self-hosted installs always have all features.

| Feature | Free | Pro |
|---------|:----:|:---:|
| Budgets, sections, categories, transactions, splits | ✅ | ✅ |
| Number of budgets | 1 | Unlimited |
| Planned income / expense breakdown | ✅ | ✅ |
| Spending activity analytics | | ✅ |
| Trends (month-over-month) | | ✅ |
| CSV export | | ✅ |
| Budget sharing and your QR code | | ✅ |

## Screenshots

### Budget & Transactions

| Budget page | Transactions | Search transactions |
|:-:|:-:|:-:|
| ![Budget page](readme_assets/budget_page.png) | ![Transactions page](readme_assets/transactions_page.png) | ![Transactions search](readme_assets/transactions_search.png) |

| Edit category | Category helpers | Expense category |
|:-:|:-:|:-:|
| ![Editing the grocery budget amount and notes](readme_assets/edit_category.png) | ![Category menu with Balance Category and Allocate Rest of Budget](readme_assets/edit_category_helpers.png) | ![Grocery spending summary and transactions](readme_assets/view_category_expense.png) |

### Analytics

| Budget plan | Spending activity | Trends |
|:-:|:-:|:-:|
| ![Monthly breakdown of planned income and expenses](readme_assets/analytics_budget_plan.png) | ![Monthly spending totals and spending over time](readme_assets/analytics_spending_activity.png) | ![Category spending trends across three months](readme_assets/analytics_trends.png) |

### Sharing & Export

| Share budget | QR code | Export CSV |
|:-:|:-:|:-:|
| ![Budget sharing dialog with a user search result](readme_assets/sharing_input.png) | ![Example user ID and sharing QR code](readme_assets/sharing_qr_code.png) | ![CSV export dialog with start and end month fields](readme_assets/export_csv.png) |

## Data notice

Your data is protected by RLS policies within Supabase. Only you and those you share it with can view it.

Your data will never be sold, marketed, given away, whatever. It STAYS in simpleBudget and will never leave. If you are extra concerned about data privacy / security, please self-host the backend - and the front end if you want.

## Background of this Project / Disclaimers

This has thus far been a solo project. I started this in 2022 and using all traditional development. I have only used AI for some small features this year. 95% of the code was written by me.

I did NOT make this to make money. Hear me - I made this to have an easy to use budgeting app.

The hosted version's Pro plan is ONLY there to cover hosting fees from supabase and vercel. The core budgeting features are free on the hosted version, and if you self-host the backend, every feature is free - FOREVER.

I really like a few of the big budgeting apps (EveryDollar and YNAB specifically) but everything I've tried is either too complicated for me to keep up with, or too simple to be functional. I also want full control of my data. And I don't have the discipline for the bank-connected apps to actually help me - I want it manual.

So, I took my favorite budgeting apps, pared them down, smooshed them together, and tried to keep it simple. I call it simpleBudget.

From there, I went through and added some nice-to-have features.

You may notice there aren't any issues in here. Feel free to add some if you wish. I just typically keep my list elsewhere. If people start actually using this, I will transfer to issues for tracking.

## An Open-Source Alternative To

- EveryDollar
- YNAB (You Need a Budget)
- Mint
- Goodbudget
- Copilot Money

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, TypeScript, Vite 8 |
| UI | MUI 9 (Material UI), ECharts |
| State | Zustand, TanStack Query |
| Backend | Supabase (auth, database, real-time) |
| Routing | react-router-dom v7 |
| PWA | vite-plugin-pwa |
| Testing | Vitest |
| Deployment | Vercel |

## Getting Started

### Quick Start (Development)

Use Node.js 22.12 or later on the Node 22 line, Node 24, or Node 26 and later.

```bash
# Clone the repo
git clone https://github.com/simplesuite/simplebudget.git
cd simplebudget

# Install dependencies
npm ci

# Start dev server (http://localhost:3000)
npm run dev
```

## Self-Hosting

To self-host simpleBudget (along with the other simpleSuite apps and the Supabase backend), see the **[simplesuite-selfhost](https://github.com/simplesuite/simplesuite-selfhost)** repository. It has everything needed to run each frontend and the backend on your own infrastructure.

### Environment Variables

The app connects to the hosted Supabase project by default. To connect your own backend, set up the database with [simplesuite-selfhost](https://github.com/simplesuite/simplesuite-selfhost), then either:

- **For development:** copy the example file and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` in `.env.local`.

  ```bash
  cp .env.example .env.local
  ```

- **For a deployed build:** edit `public/config.js` to set `window.__SUPABASE_CONFIG__` (see the comments in that file).

Users can also enter a backend URL and key in the app itself, which is stored per browser.

When the app is connected to any backend other than the hosted one, all Pro features are unlocked.

## Project Structure

```
src/
├── components/
│   ├── *Page.tsx        # Top-level pages (Budget, Transactions, Analytics, Settings, auth)
│   ├── modals/          # Dialog components (AddTransaction, EditCategory, etc.)
│   ├── subcomponents/   # Shared UI (AppToolbar, BudgetSection, etc.)
│   └── extras/          # Data loading and helpers (api_functions, GrabBudgetData, etc.)
├── store/               # Zustand stores (globalStore, tableStore, offlineStore, etc.)
├── lib/                 # Supabase client, checkout/entitlements, sharing, CSV, notifications, offline queue and sync
├── sw.ts                # Service worker (PWA)
└── test/                # Unit tests

public/config.js         # Runtime backend configuration for self-hosted deployments
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run preview` | Preview production build locally |
| `npm test` | Run unit tests |

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## License

This project is licensed under the [GNU AGPL v3](LICENSE).

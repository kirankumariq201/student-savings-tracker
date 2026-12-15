# Money Tracker

A simple, responsive money tracker for anyone. Track spending, set budgets, build savings goals, and understand where your money goes.

## Install on Android

1. Open [Money Tracker](https://moncker.vercel.app/) in Chrome. If the link opens inside LinkedIn, choose **Open in Chrome** first.
2. Tap **⋮ → Add to Home screen → Install** (some Chrome versions show **Install app** directly).
3. Open the **Money Tracker** icon. If asked, use your existing Google account.

This is the same web app, not an APK. Sign-in and syncing still require an internet connection. The app intentionally does not add an offline cache for financial records.

## Features

- Quick expense logging with editable presets
- Daily and monthly budgets with a safe-to-spend indicator
- Savings jars with goals and deposits
- End-of-day savings sweep
- Spending analytics and charts
- Bill splitting
- Dark mode
- Google sign-in through Supabase Auth
- Per-user database isolation enforced by PostgreSQL Row Level Security (RLS)

## How we built it

Money Tracker started as **Student Savings Tracker**: a way to answer one daily question, “How much can I spend today without falling behind on my budget?” It grew into a personal finance app with savings jars, spending trends, and a dashboard that shows what's safe to spend.

- **Product direction and feedback:** [@kirankumariq201](https://github.com/kirankumariq201) defined the budgeting and savings workflows and guided the design through hands-on feedback on mobile and desktop.
- **AI-assisted development:** GODDOT, Kiran's OpenAI assistant, helped review the code, improve the dashboard and sign-in feedback, and write tests for budget calculations and savings operations.
- **One engineering decision:** Deposits and multi-jar sweeps update balances and the savings ledger in one database transaction. If any part fails, the whole change rolls back, so a failed sweep can't leave some jars updated and others untouched. See [the implementation and review](https://github.com/kirankumariq201/student-savings-tracker/pull/22).

## Tools we used

| Tool | What we used it for |
| --- | --- |
| React 18, Vite, and npm | Build the responsive web app and bundle it for deployment |
| Zustand | Manage budget, expenses, and savings state in the browser |
| Recharts | Visualize spending trends and category breakdowns |
| Supabase, PostgreSQL, and Google OAuth | Sign users in, isolate their records, and save money changes in transactions |
| Node.js test runner and PGlite | Test budget calculations, analytics, and savings rollback with synthetic data |
| GitHub and GitHub Actions | Review changes in pull requests and run automated tests and production builds |
| Vercel | Host the web app and create previews for pull requests |

## Project layout

```text
.
├── App.jsx
├── MainApp.jsx
├── LoginScreen.jsx
├── main.jsx
├── useAuth.js
├── useSync.js
├── useStore.js
├── db.js
├── supabase.js
├── schema.sql
├── env.example
├── index.html
├── package.json
└── vite.config.js
```

This repository currently uses a root-level Vite app. The older `src/` layout shown in previous documentation has been removed from this README to match the actual source tree.

## Run locally

Requirements: Node.js 24 and npm.

```bash
git clone https://github.com/kirankumariq201/student-savings-tracker.git
cd student-savings-tracker
npm install
cp env.example .env.local
```

Set these values in `.env.local`:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
```

Use the Supabase project's public anon/publishable key only. Never put a service-role key or other server secret in a `VITE_*` variable or commit it to Git.

Then start the app:

```bash
npm run dev
```

Vite prints the local URL (normally `http://localhost:5173`).

## Supabase setup

1. Create a Supabase project.
2. Open the project's SQL Editor and run [`schema.sql`](./schema.sql) for a new database.
3. Under **Authentication → Providers**, enable Google.
4. Configure the Google OAuth client with the callback URL shown by Supabase:
   `https://YOUR_PROJECT_ID.supabase.co/auth/v1/callback`.
5. Under **Authentication → URL Configuration**, set the deployed site URL and add the local and deployed app URLs to the redirect allow-list.

For an existing database, apply the ordered SQL migration in `supabase/migrations/` rather than rerunning the baseline schema. The migration hardens the badge helper and RLS policies without dropping user data.

## Build

```bash
npm run build
npm run preview
```

GitHub Actions runs budget and analytics tests in UTC and India time, checks savings rollback against a synthetic PostgreSQL database, and builds the production bundle.

### Savings rollout

1. Apply the ordered SQL files in `supabase/migrations/` after the base schema on a new database. On an existing database, apply only migrations not already deployed.
2. Apply `202612140001_atomic_savings.sql` to a test database before verifying the new frontend's deposits, multi-jar sweeps, and same-day reversals. The frontend must not ship before the RPC is available in its target database. Do not use real balances as fixtures.
3. Run `npm test`, then verify Google sign-in, session restoration after reopening the same browser, and the 7/30/90-day controls at mobile and desktop widths with a dedicated test account.
4. Apply the additive migration before deploying this branch to production. The previous frontend remains compatible with the added function if a frontend rollback is needed.

## Deploy

Import this repository into Vercel and use the default Vite build settings:

- Build command: `npm run build`
- Output directory: `dist`

Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the Vercel project's environment variables. Also add the deployed URL to Supabase Auth's allowed redirect URLs.

## Data security

All five application tables have RLS enabled. Policies allow authenticated users to read and write only rows whose `user_id` matches their own authenticated JWT. The badge-seeding function is invoker-security, checks that the requested user ID matches `auth.uid()`, and is not executable by the anonymous role.

## License

MIT

# 💰 Student Smart Savings Tracker

A gamified, mobile-first expense tracker built for students — track daily spends, grow savings jars, and hit financial goals without the cognitive load.

**Live demo →** _your Vercel URL here_

---

## ✨ Features

| Feature | Details |
|---|---|
| ⚡ Quick Log | 8 campus presets (Chai ₹15, Metro ₹25…) — tap to log in under 3 s |
| 📊 Safe-to-Spend Gauge | Real-time daily budget with colour states (green → amber → red) |
| 🏦 Savings Jars | Liquid-fill progress, confetti at 25/50/75/100% milestones |
| 💸 EOD Sweep | One-tap — distribute unspent balance across jars at end of day |
| 📈 Budget Forecast | "At this rate you'll save ₹420 this month" |
| 🔍 Analytics | Bar, Donut, Funnel chart views |
| ÷ Split bill | Divide any expense among 2–5 people |
| 🌙 Dark mode | Toggle in home header |
| 🔐 Google OAuth | Supabase Auth — one tap sign-in |
| 🛡️ Data isolation | Row Level Security — your data is invisible to every other user |
| ⚡ Optimistic UI | Changes appear instantly; rolled back with a message if the save fails (no offline queue) |

---

## 🚀 Quick Start

### 1 — Clone and install

```bash
git clone https://github.com/YOUR_USERNAME/student-savings-tracker.git
cd student-savings-tracker
npm install
```

### 2 — Create a Supabase project

1. Go to [supabase.com](https://supabase.com) → New project
2. Once provisioned, open **SQL Editor** and paste the contents of [`schema.sql`](./schema.sql) → **Run**
3. Go to **Settings → API** and copy:
   - **Project URL**
   - **anon / public key**

### 3 — Enable Google OAuth

1. [console.cloud.google.com](https://console.cloud.google.com) → New project → APIs & Services → Credentials
2. **+ Create credentials → OAuth 2.0 Client ID → Web application**
3. Authorised redirect URI:
   ```
   https://YOUR_PROJECT_ID.supabase.co/auth/v1/callback
   ```
4. Copy **Client ID** and **Client Secret**
5. Supabase dashboard → **Authentication → Providers → Google** → paste both → Enable

### 3a — Let any Google account sign in

Google Cloud → **APIs & Services → OAuth consent screen**. While the app is in **Testing**, only emails you add as *test users* can log in. Click **Publish app** so any Google account can sign up (the basic email/profile scopes don't need Google verification).

### 3b — Tell Supabase which URLs are allowed (login breaks without this)

Supabase → **Authentication → URL Configuration**:
- **Site URL:** your Vercel URL (e.g. `https://your-app.vercel.app`)
- **Redirect URLs:** add both `http://localhost:5173` and your Vercel URL

### 4 — Environment variables

```bash
cp env.example .env.local
```

Edit `.env.local`:
```
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=eyJxxx...
```

### 5 — Run locally

```bash
npm run dev
# → http://localhost:5173
```

### 6 — Deploy to Vercel

```bash
npm install -g vercel
vercel login
vercel --prod
```

Then in Vercel dashboard → **Settings → Environment Variables** → add both `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

Then add your Vercel URL in **Supabase → Authentication → URL Configuration** (see step 3b). Google's redirect URI stays the Supabase callback — don't change it.

---

## 📁 Project Structure

```
student-savings-tracker/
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
├── favicon.svg
├── index.html
├── package.json
├── vite.config.js
├── env.example
└── .gitignore
```
student-savings-tracker/
├── public/
│   └── favicon.svg
├── src/
│   ├── main.jsx                   # React entry point
│   ├── App.jsx                    # Auth gate → MainApp
│   ├── lib/
│   │   ├── supabase.js            # Single Supabase client instance
│   │   └── db.js                  # All query functions (auto RLS-scoped)
│   ├── store/
│   │   └── useStore.js            # Zustand global state + optimistic writes
│   ├── hooks/
│   │   ├── useAuth.js             # Google sign-in, session management
│   │   └── useSync.js             # Online/offline re-sync listener
│   └── components/
│       ├── Auth/
│       │   └── LoginScreen.jsx    # Google sign-in screen
│       └── MainApp.jsx            # Complete tracker UI (tabs + modals)
├── supabase/
│   └── schema.sql                 # Run once to set up the database
├── .env.example                   # Copy to .env.local (never commit .env.local)
├── .gitignore
├── index.html
├── package.json
├── vercel.json
└── vite.config.js
```

---

## 🛡️ How data isolation works

Every table has a single Postgres policy:

```sql
CREATE POLICY "self_only" ON transactions
  FOR ALL
  USING     (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
```

`auth.uid()` is extracted from the signed JWT on every query. If the token's user ID doesn't match the row's `user_id`, **Postgres rejects the query** — not the API layer, not the application layer. The DB engine itself enforces isolation.

---

## 🏗️ Tech Stack

| Layer | Tool |
|---|---|
| Frontend | React 18 + Vite |
| State | Zustand (optimistic writes) |
| Auth | Supabase Auth (Google OAuth) |
| Database | Supabase PostgreSQL + Row Level Security |
| Charts | Recharts |
| Hosting | Vercel |

---

## 📜 License

MIT — free to use, fork, and build on.

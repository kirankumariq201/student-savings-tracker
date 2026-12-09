-- ════════════════════════════════════════════════════════════
-- Student Smart Savings Tracker — Supabase Schema
-- Run this entire file in: Supabase → SQL Editor → Run
-- ════════════════════════════════════════════════════════════

-- Extension for UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── USER SETTINGS ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_settings (
  user_id        UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  daily_limit    NUMERIC(10,2) NOT NULL DEFAULT 500,
  monthly_budget NUMERIC(10,2) NOT NULL DEFAULT 15000,
  currency       TEXT         NOT NULL DEFAULT '₹',
  notifications  BOOLEAN      NOT NULL DEFAULT TRUE,
  name           TEXT,
  course         TEXT,
  branch         TEXT,
  streak_count   INTEGER      NOT NULL DEFAULT 0,
  streak_date    DATE,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- First-run flag: FALSE until the user finishes the welcome screen
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS onboarded BOOLEAN NOT NULL DEFAULT FALSE;

-- ── TRANSACTIONS ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS transactions (
  id           UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id      UUID         REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  amount       NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  category     TEXT         NOT NULL,
  label        TEXT,
  type         TEXT         NOT NULL CHECK (type IN ('expense','income','eodSweep','vaultDeposit')),
  jar_id       UUID,                   -- populated when type = 'vaultDeposit'
  split_people INTEGER      NOT NULL DEFAULT 1,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Fast query: "all of this user's transactions, newest first"
CREATE INDEX IF NOT EXISTS idx_txn_user_date
  ON transactions(user_id, created_at DESC);

-- ── SAVINGS JARS ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS jars (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID          REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name            TEXT          NOT NULL,
  icon            TEXT          NOT NULL DEFAULT '🏦',
  color           TEXT          NOT NULL DEFAULT '#6C5CE7',
  target_amount   NUMERIC(10,2) NOT NULL CHECK (target_amount > 0),
  current_balance NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (current_balance >= 0),
  target_date     DATE,
  position        INTEGER       NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- ── QUICK LOGS ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS quick_logs (
  id        UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id   UUID         REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  label     TEXT         NOT NULL,
  amount    NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  category  TEXT         NOT NULL DEFAULT 'Food',
  emoji     TEXT         NOT NULL DEFAULT '📋',
  position  INTEGER      NOT NULL DEFAULT 0
);

-- ── BADGES ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_badges (
  id         UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID        REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  badge_id   TEXT        NOT NULL,
  progress   INTEGER     NOT NULL DEFAULT 0,
  earned_at  TIMESTAMPTZ,           -- NULL = not yet earned
  UNIQUE(user_id, badge_id)
);

-- ════════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY
-- Every user can only read and write their own rows.
-- This is enforced at the Postgres engine level — impossible to bypass.
-- ════════════════════════════════════════════════════════════

ALTER TABLE user_settings  ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions   ENABLE ROW LEVEL SECURITY;
ALTER TABLE jars           ENABLE ROW LEVEL SECURITY;
ALTER TABLE quick_logs     ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_badges    ENABLE ROW LEVEL SECURITY;

-- Drop first so re-running this file is idempotent
DROP POLICY IF EXISTS "self_only" ON user_settings;
DROP POLICY IF EXISTS "self_only" ON transactions;
DROP POLICY IF EXISTS "self_only" ON jars;
DROP POLICY IF EXISTS "self_only" ON quick_logs;
DROP POLICY IF EXISTS "self_only" ON user_badges;

CREATE POLICY "self_only" ON user_settings
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "self_only" ON transactions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "self_only" ON jars
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "self_only" ON quick_logs
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "self_only" ON user_badges
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ════════════════════════════════════════════════════════════
-- AUTO-UPDATE updated_at TRIGGER
-- ════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS
$$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_settings_updated ON user_settings;
CREATE TRIGGER trg_settings_updated
  BEFORE UPDATE ON user_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_jars_updated ON jars;
CREATE TRIGGER trg_jars_updated
  BEFORE UPDATE ON jars
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ════════════════════════════════════════════════════════════
-- SEED DEFAULT BADGES for new users (called from app on first login)
-- This stored procedure inserts default badge rows if none exist.
-- ════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION seed_default_badges(p_user_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER AS
$$
DECLARE
  badge_ids TEXT[] := ARRAY['b1','b2','b3','b4','b5','b6'];
  bid TEXT;
BEGIN
  FOREACH bid IN ARRAY badge_ids LOOP
    INSERT INTO user_badges(user_id, badge_id, progress)
    VALUES (p_user_id, bid, 0)
    ON CONFLICT (user_id, badge_id) DO NOTHING;
  END LOOP;
END;
$$;

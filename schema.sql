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
  jar_id       UUID,
  split_people INTEGER      NOT NULL DEFAULT 1,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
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
CREATE INDEX IF NOT EXISTS idx_jars_user_id ON jars(user_id);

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
CREATE INDEX IF NOT EXISTS idx_quick_logs_user_id ON quick_logs(user_id);

-- ── BADGES ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_badges (
  id         UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID        REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  badge_id   TEXT        NOT NULL,
  progress   INTEGER     NOT NULL DEFAULT 0,
  earned_at  TIMESTAMPTZ,
  UNIQUE(user_id, badge_id)
);

-- ── ROW LEVEL SECURITY ─────────────────────────────────────
ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE jars          ENABLE ROW LEVEL SECURITY;
ALTER TABLE quick_logs    ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_badges   ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['user_settings','transactions','jars','quick_logs','user_badges'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS self_only ON public.%I', table_name);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', table_name || '_select_own', table_name);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', table_name || '_insert_own', table_name);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', table_name || '_update_own', table_name);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', table_name || '_delete_own', table_name);

    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()))',
      table_name || '_select_own', table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()))',
      table_name || '_insert_own', table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()))',
      table_name || '_update_own', table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()))',
      table_name || '_delete_own', table_name
    );
  END LOOP;
END;
$$;

-- ── UPDATED_AT TRIGGERS ────────────────────────────────────
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_settings_updated ON user_settings;
CREATE TRIGGER trg_settings_updated
  BEFORE UPDATE ON user_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_jars_updated ON jars;
CREATE TRIGGER trg_jars_updated
  BEFORE UPDATE ON jars
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ── SAFE DEFAULT BADGE SEEDER ──────────────────────────────
CREATE OR REPLACE FUNCTION public.seed_default_badges(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
  badge_id text;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'Not authorized to seed badges for this user'
      USING ERRCODE = '42501';
  END IF;

  FOREACH badge_id IN ARRAY ARRAY['b1','b2','b3','b4','b5','b6'] LOOP
    INSERT INTO public.user_badges(user_id, badge_id, progress)
    VALUES (p_user_id, badge_id, 0)
    ON CONFLICT (user_id, badge_id) DO NOTHING;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.seed_default_badges(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.seed_default_badges(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.seed_default_badges(uuid) TO authenticated;

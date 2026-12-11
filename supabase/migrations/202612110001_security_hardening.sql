-- Defense-in-depth validation for Student Savings Tracker.
-- Apply through Supabase migrations after reviewing this PR.
-- Existing data was checked before adding these constraints.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='user_settings_daily_limit_positive') THEN
    ALTER TABLE public.user_settings ADD CONSTRAINT user_settings_daily_limit_positive CHECK (daily_limit > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='user_settings_monthly_budget_positive') THEN
    ALTER TABLE public.user_settings ADD CONSTRAINT user_settings_monthly_budget_positive CHECK (monthly_budget > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='transactions_split_people_positive') THEN
    ALTER TABLE public.transactions ADD CONSTRAINT transactions_split_people_positive CHECK (split_people >= 1);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='transactions_category_length') THEN
    ALTER TABLE public.transactions ADD CONSTRAINT transactions_category_length CHECK (char_length(category) BETWEEN 1 AND 60);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='transactions_label_length') THEN
    ALTER TABLE public.transactions ADD CONSTRAINT transactions_label_length CHECK (label IS NULL OR char_length(label) <= 120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='jars_name_length') THEN
    ALTER TABLE public.jars ADD CONSTRAINT jars_name_length CHECK (char_length(name) BETWEEN 1 AND 80);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='quick_logs_label_length') THEN
    ALTER TABLE public.quick_logs ADD CONSTRAINT quick_logs_label_length CHECK (char_length(label) BETWEEN 1 AND 80);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='quick_logs_category_length') THEN
    ALTER TABLE public.quick_logs ADD CONSTRAINT quick_logs_category_length CHECK (char_length(category) BETWEEN 1 AND 60);
  END IF;
END $$;

-- Client payloads cannot reassign rows to another account or rewrite the
-- original transaction timestamp. RLS remains the primary access boundary.
CREATE OR REPLACE FUNCTION public.prevent_owner_and_creation_time_tampering()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'user_id is immutable';
  END IF;
  IF TG_TABLE_NAME = 'transactions'
     AND NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'transaction creation time is immutable';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_owner_tampering_user_settings ON public.user_settings;
CREATE TRIGGER prevent_owner_tampering_user_settings
BEFORE UPDATE ON public.user_settings
FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_and_creation_time_tampering();

DROP TRIGGER IF EXISTS prevent_owner_tampering_transactions ON public.transactions;
CREATE TRIGGER prevent_owner_tampering_transactions
BEFORE UPDATE ON public.transactions
FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_and_creation_time_tampering();

DROP TRIGGER IF EXISTS prevent_owner_tampering_jars ON public.jars;
CREATE TRIGGER prevent_owner_tampering_jars
BEFORE UPDATE ON public.jars
FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_and_creation_time_tampering();

DROP TRIGGER IF EXISTS prevent_owner_tampering_quick_logs ON public.quick_logs;
CREATE TRIGGER prevent_owner_tampering_quick_logs
BEFORE UPDATE ON public.quick_logs
FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_and_creation_time_tampering();

DROP TRIGGER IF EXISTS prevent_owner_tampering_user_badges ON public.user_badges;
CREATE TRIGGER prevent_owner_tampering_user_badges
BEFORE UPDATE ON public.user_badges
FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_and_creation_time_tampering();

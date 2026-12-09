-- Harden helper function resolution as well as badge seeding.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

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
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()))', table_name || '_select_own', table_name);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()))', table_name || '_insert_own', table_name);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()))', table_name || '_update_own', table_name);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()))', table_name || '_delete_own', table_name);
  END LOOP;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_jars_user_id ON public.jars(user_id);
CREATE INDEX IF NOT EXISTS idx_quick_logs_user_id ON public.quick_logs(user_id);

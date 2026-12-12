-- Allow signed-in users to perform the operations required by the app.
-- Row-level security remains enabled and limits each operation to the caller's own rows.
REVOKE ALL PRIVILEGES ON TABLE public.user_settings, public.transactions, public.jars, public.quick_logs, public.user_badges FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.user_settings, public.transactions, public.jars, public.quick_logs, public.user_badges FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_settings, public.transactions, public.jars, public.quick_logs, public.user_badges TO authenticated;

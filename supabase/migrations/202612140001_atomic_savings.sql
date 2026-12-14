-- Deploy before merging the frontend. Existing clients remain compatible.
CREATE OR REPLACE FUNCTION public.save_savings_change(
  p_kind text,
  p_entries jsonb DEFAULT '[]'::jsonb,
  p_reverse_id uuid DEFAULT NULL,
  p_timezone text DEFAULT 'UTC'
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  actor uuid := auth.uid();
  moment timestamptz;
  entry record;
  jar public.jars%ROWTYPE;
  txn public.transactions%ROWTYPE;
  updated_jars jsonb := '[]'::jsonb;
  new_txns jsonb := '[]'::jsonb;
BEGIN
  IF actor IS NULL THEN
    RAISE EXCEPTION 'Sign in before changing savings' USING ERRCODE = '42501';
  END IF;
  IF p_kind IS NULL OR p_kind NOT IN ('vaultDeposit', 'eodSweep', 'reverse') THEN
    RAISE EXCEPTION 'Unsupported savings change' USING ERRCODE = '22023';
  END IF;

  -- Serializes savings changes for this account, including multi-jar sweeps.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 1142026));
  moment := pg_catalog.clock_timestamp();

  IF p_kind = 'reverse' THEN
    SELECT * INTO txn FROM public.transactions
    WHERE id = p_reverse_id AND user_id = actor AND type = 'eodSweep'
    FOR UPDATE;
    IF NOT FOUND OR txn.jar_id IS NULL THEN
      RAISE EXCEPTION 'Sweep is no longer available' USING ERRCODE = '22023';
    END IF;
    IF (txn.created_at AT TIME ZONE p_timezone)::date IS DISTINCT FROM
         (moment AT TIME ZONE p_timezone)::date OR p_timezone IS NULL THEN
      RAISE EXCEPTION 'Only today''s sweeps can be reversed' USING ERRCODE = '22023';
    END IF;
    UPDATE public.jars SET current_balance = current_balance - txn.amount
    WHERE id = txn.jar_id AND user_id = actor AND current_balance >= txn.amount
    RETURNING * INTO jar;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Jar is missing or its balance is too low' USING ERRCODE = '22023';
    END IF;
    DELETE FROM public.transactions WHERE id = txn.id AND user_id = actor;
    RETURN pg_catalog.jsonb_build_object('jars', pg_catalog.jsonb_build_array(jar),
      'transactions', new_txns, 'removedId', txn.id);
  END IF;

  IF pg_catalog.jsonb_typeof(p_entries) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'A list of savings entries is required' USING ERRCODE = '22023';
  END IF;
  IF pg_catalog.jsonb_array_length(p_entries) NOT BETWEEN 1 AND 100 OR
     (p_kind = 'vaultDeposit' AND pg_catalog.jsonb_array_length(p_entries) <> 1) THEN
    RAISE EXCEPTION 'Invalid number of savings entries' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(DISTINCT e.jar_id)
      FROM pg_catalog.jsonb_to_recordset(p_entries) AS e(jar_id uuid))
       <> pg_catalog.jsonb_array_length(p_entries) THEN
    RAISE EXCEPTION 'Each jar must appear once' USING ERRCODE = '22023';
  END IF;

  FOR entry IN SELECT * FROM pg_catalog.jsonb_to_recordset(p_entries)
    AS e(id uuid, jar_id uuid, amount numeric) ORDER BY jar_id
  LOOP
    IF entry.id IS NULL OR entry.amount IS NULL
       OR NOT (entry.amount BETWEEN 0.01 AND 99999999.99)
       OR entry.amount <> pg_catalog.round(entry.amount, 2) THEN
      RAISE EXCEPTION 'Enter a valid amount with at most two decimals' USING ERRCODE = '22023';
    END IF;
    UPDATE public.jars SET current_balance = current_balance + entry.amount
      WHERE id = entry.jar_id AND user_id = actor RETURNING * INTO jar;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Savings jar is no longer available' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.transactions (id, user_id, amount, category, label, type, jar_id, created_at)
    VALUES (entry.id, actor, entry.amount, 'Savings',
      (CASE WHEN p_kind = 'eodSweep' THEN 'EOD Sweep → ' ELSE 'Deposit → ' END) || jar.name,
      p_kind, jar.id, moment)
    RETURNING * INTO txn;
    updated_jars := updated_jars || pg_catalog.jsonb_build_array(jar);
    new_txns := new_txns || pg_catalog.jsonb_build_array(txn);
  END LOOP;
  RETURN pg_catalog.jsonb_build_object('jars', updated_jars, 'transactions', new_txns, 'removedId', NULL);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.save_savings_change(text, jsonb, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_savings_change(text, jsonb, uuid, text) TO authenticated;
NOTIFY pgrst, 'reload schema';

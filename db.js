/**
 * db.js — thin query layer over Supabase.
 * RLS on every table scopes each query to the signed-in user.
 */
import { supabase } from './supabase.js';

// getSession reads local storage (no network round-trip, unlike getUser)
const session = async () => {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('Not signed in');
  return session;
};
const uid = async () => (await session()).user.id;
const must = ({ data, error }) => { if (error) throw error; return data; };

export const getUserMeta = async () => {
  const { user } = await session();
  const m = user.user_metadata || {};
  return { name: m.full_name || m.name || '', email: user.email };
};

/* ── TRANSACTIONS ── */
// Load the full transaction history in bounded pages. Budget rollover must
// never silently ignore older expenses because a fixed 300-row window was reached.
export const getTxns = async () => {
  const pageSize = 1000;
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    const page = must(await supabase.from('transactions').select('*')
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1)) ?? [];
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows;
};

export const addTxn = async (txn) =>
  must(await supabase.from('transactions').insert({ ...txn, user_id: await uid() }));

export const deleteTxn = async (id) =>
  must(await supabase.from('transactions').delete().eq('id', id));

/* ── JARS ── */
export const getJars = async () =>
  must(await supabase.from('jars').select('*').order('position')) ?? [];

export const insertJar = async (jar) =>
  must(await supabase.from('jars').insert({ ...jar, user_id: await uid() }));

// .update (not upsert): a partial upsert fails NOT NULL checks on name/target
export const updateJar = async (id, patch) =>
  must(await supabase.from('jars').update(patch).eq('id', id));

export const deleteJar = async (id) =>
  must(await supabase.from('jars').delete().eq('id', id));

export const saveSavingsChange = async (kind, entries = [], reverseId = null) =>
  must(await supabase.rpc('save_savings_change', {
    p_kind: kind,
    p_entries: entries,
    p_reverse_id: reverseId,
    p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC',
  }));

/* ── QUICK LOGS ── */
export const getQuickLogs = async () =>
  must(await supabase.from('quick_logs').select('*').order('position')) ?? [];

export const saveQuickLogs = async (rows) => {
  const user_id = await uid();
  if (!rows.length) {
    must(await supabase.from('quick_logs').delete().eq('user_id', user_id));
    return;
  }
  const payload = rows.map((r, i) => ({
    id: r.id, user_id, label: r.label, amount: r.amount,
    category: r.category, emoji: r.emoji, position: i,
  }));
  // upsert first, then prune removed rows — never leaves the user with nothing
  must(await supabase.from('quick_logs').upsert(payload));
  const ids = rows.map(r => r.id).join(',');
  must(await supabase.from('quick_logs').delete()
    .eq('user_id', user_id).not('id', 'in', `(${ids})`));
};

/* ── SETTINGS ── */
export const getSettings = async () =>
  must(await supabase.from('user_settings').select('*').maybeSingle());

export const saveSettings = async (s) =>
  must(await supabase.from('user_settings').upsert({
    user_id: await uid(),
    daily_limit: s.daily_limit, monthly_budget: s.monthly_budget,
    currency: s.currency, notifications: s.notifications,
    name: s.name, course: s.course, branch: s.branch,
    onboarded: !!s.onboarded,
  }));

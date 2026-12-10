/**
 * useStore.js — global state.
 * Writes are optimistic: UI updates instantly, DB write follows.
 * If the DB write fails, the change is rolled back and `error` is set
 * (MainApp shows it as a toast). There is NO offline write queue.
 */
import { create } from 'zustand';
import * as db from './db.js';

const num = v => (v === null || v === undefined ? v : Number(v));
const normTxn = t => ({ ...t, amount: num(t.amount) });
const normJar = j => ({ ...j, target_amount: num(j.target_amount), current_balance: num(j.current_balance) });

const DEFAULT_SETTINGS = {
  daily_limit: 500, monthly_budget: 15000, currency: '₹',
  notifications: true, name: '', course: '', branch: '', onboarded: false,
};
const normSettings = s => ({
  ...DEFAULT_SETTINGS, ...s,
  daily_limit: num(s?.daily_limit ?? DEFAULT_SETTINGS.daily_limit),
  monthly_budget: num(s?.monthly_budget ?? DEFAULT_SETTINGS.monthly_budget),
});

const defaultQuickLogs = () => [
  ['Chai', 15, 'Food', '☕'], ['Canteen', 60, 'Food', '🍱'],
  ['Metro', 25, 'Transit', '🚇'], ['Xerox', 5, 'Study', '📋'],
  ['Snacks', 30, 'Food', '🍟'], ['Bus', 20, 'Transit', '🚌'],
  ['Notes', 10, 'Study', '📝'], ['Café', 80, 'Fun', '🧋'],
].map(([label, amount, category, emoji], position) =>
  ({ id: crypto.randomUUID(), label, amount, category, emoji, position }));

const MSG = "Couldn't save — check your connection";

export const useStore = create((set, get) => ({
  txns: [], jars: [], quickLogs: [], settings: DEFAULT_SETTINGS,
  loading: true, error: null,
  clearError: () => set({ error: null }),

  hydrate: async () => {
    set({ loading: true });
    try {
      const [txns, jars, ql, settingsRow] = await Promise.all([
        db.getTxns(), db.getJars(), db.getQuickLogs(), db.getSettings(),
      ]);
      let settings = settingsRow ? normSettings(settingsRow) : null;
      let quickLogs = ql;

      if (!settings) {                       // first login: create their row
        const meta = await db.getUserMeta();
        settings = normSettings({ name: meta.name });
        await db.saveSettings(settings);
      }
      if (!quickLogs.length) {               // first login: seed shortcuts
        quickLogs = defaultQuickLogs();
        await db.saveQuickLogs(quickLogs);
      }
      set({
        txns: txns.map(normTxn), jars: jars.map(normJar),
        quickLogs: quickLogs.map(q => ({ ...q, amount: num(q.amount) })),
        settings, loading: false,
      });
    } catch (e) {
      console.error('hydrate failed', e);
      set({ loading: false, error: "Couldn't load your data" });
    }
  },

  addTxn: async (data) => {
    const txn = { ...data, id: crypto.randomUUID(), created_at: new Date().toISOString() };
    set(s => ({ txns: [txn, ...s.txns] }));
    try { await db.addTxn(txn); return txn.id; }
    catch (e) {
      console.error(e);
      set(s => ({ txns: s.txns.filter(t => t.id !== txn.id), error: MSG }));
      return null;
    }
  },

  deleteTxn: async (id) => {
    const prev = get().txns;
    set({ txns: prev.filter(t => t.id !== id) });
    try { await db.deleteTxn(id); }
    catch (e) { console.error(e); set({ txns: prev, error: MSG }); }
  },

  addJar: async (jar) => {
    set(s => ({ jars: [...s.jars, jar] }));
    try { await db.insertJar(jar); }
    catch (e) {
      console.error(e);
      set(s => ({ jars: s.jars.filter(j => j.id !== jar.id), error: MSG }));
    }
  },

  deleteJar: async (id) => {
    const previous = get().jars;
    set({ jars: previous.filter(j => j.id !== id) });
    try { await db.deleteJar(id); }
    catch (e) { console.error(e); set({ jars: previous, error: MSG }); }
  },

  updateJarBalance: async (id, current_balance) => {
    const prev = get().jars;
    set({ jars: prev.map(j => j.id === id ? { ...j, current_balance } : j) });
    try { await db.updateJar(id, { current_balance }); }
    catch (e) { console.error(e); set({ jars: prev, error: MSG }); }
  },

  setQuickLogs: async (rows) => {
    const prev = get().quickLogs;
    set({ quickLogs: rows });
    try { await db.saveQuickLogs(rows); }
    catch (e) { console.error(e); set({ quickLogs: prev, error: MSG }); }
  },

  updateSettings: async (patch) => {
    const prev = get().settings;
    const next = { ...prev, ...patch };
    set({ settings: next });
    try { await db.saveSettings(next); }
    catch (e) { console.error(e); set({ settings: prev, error: MSG }); }
  },
}));

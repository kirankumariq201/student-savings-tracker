const validDate = value => { const d = new Date(value); return Number.isNaN(d.getTime()) ? null : d; };
const dateKey = value => {
  const d = validDate(value);
  return d ? `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` : '';
};
const amountOf = txn => {
  const n = Number(txn.amount ?? txn.amt ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export function buildPeriodAnalytics(expenses = [], days = 7, now = new Date()) {
  const count = [7, 30, 90].includes(Number(days)) ? Number(days) : 7;
  const today = validDate(now) || new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - count + 1);
  const startKey = dateKey(start);
  const endKey = dateKey(today);
  const filtered = expenses.filter(txn => {
    const key = dateKey(txn.created_at ?? txn.ts ?? txn.date);
    return key && key >= startKey && key <= endKey && txn.type === 'expense' && amountOf(txn) > 0;
  });

  const daily = new Map();
  const categories = new Map();
  for (const txn of filtered) {
    const amount = amountOf(txn);
    const key = dateKey(txn.created_at ?? txn.ts ?? txn.date);
    daily.set(key, (daily.get(key) || 0) + amount);
    const category = txn.category || txn.cat || 'Other';
    categories.set(category, (categories.get(category) || 0) + amount);
  }

  const barData = Array.from({ length: count }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    const key = dateKey(date);
    const isToday = key === endKey;
    return {
      name: count === 7
        ? (isToday ? 'Today' : date.toLocaleDateString('en-IN', { weekday: 'short' }))
        : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      spend: daily.get(key) || 0,
      isToday,
    };
  });

  const catTotals = Array.from(categories, ([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
  const total = barData.reduce((sum, item) => sum + item.spend, 0);
  return { days: count, startKey, endKey, filtered, barData, catTotals, total };
}

const validDate = value => { const d = value instanceof Date ? new Date(value) : new Date(value); return Number.isNaN(d.getTime()) ? null : d; };
const dayKey = value => {
  const d = validDate(value);
  return d ? `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` : '';
};
const amountOf = txn => {
  const n = Number(txn.amount ?? txn.amt ?? 0);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Calculate the available daily budget in the user's local calendar.
 * Previous expenses and EOD sweeps consume the allowance; income adds to it.
 * Savings-jar deposits are transfers and do not count as spending.
 */
export function calculateDailyBudget({
  transactions = [],
  dailyLimit = 500,
  accountCreatedAt,
  settingsCreatedAt,
  now = new Date(),
}) {
  const today = validDate(now) || new Date();
  const todayKey = dayKey(today);
  const firstTxn = transactions.reduce((earliest, txn) => {
    const date = validDate(txn.created_at ?? txn.ts);
    return date && (!earliest || date < earliest) ? date : earliest;
  }, null);
  const created = validDate(accountCreatedAt)
    || validDate(settingsCreatedAt)
    || firstTxn
    || today;
  const createdKey = dayKey(created);

  // Compare local calendar dates, not elapsed 24-hour periods. This stays
  // correct across daylight-saving transitions and accounts created near midnight.
  const startOfLocalDay = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const completedDays = Math.max(0, Math.round(
    (startOfLocalDay(today) - startOfLocalDay(created)) / 86400000
  ));

  let previousIncome = 0;
  let previousOutflow = 0;
  let todayIncome = 0;
  let todaySpend = 0;

  for (const txn of transactions) {
    const key = dayKey(txn.created_at ?? txn.ts);
    if (!key) continue;
    const amount = amountOf(txn);
    if (key >= createdKey && key < todayKey) {
      if (txn.type === 'income') previousIncome += amount;
      if (txn.type === 'expense' || txn.type === 'eodSweep') previousOutflow += amount;
    } else if (key === todayKey) {
      if (txn.type === 'income') todayIncome += amount;
      if (txn.type === 'expense' || txn.type === 'eodSweep') todaySpend += amount;
    }
  }

  const rolloverBalance = completedDays * Number(dailyLimit || 0) + previousIncome - previousOutflow;
  const availableBudget = Math.max(0, Number(dailyLimit || 0) + todayIncome + rolloverBalance);
  const remaining = Math.max(0, availableBudget - todaySpend);

  return {
    todayKey,
    completedDays,
    todayIncome,
    todaySpend,
    rolloverBalance,
    availableBudget,
    remaining,
  };
}

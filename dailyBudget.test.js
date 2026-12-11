import { describe, expect, it } from 'vitest';
import { calculateDailyBudget } from './dailyBudget.js';

const now = new Date('2026-12-12T12:00:00+05:30');
const created = '2026-12-10T09:00:00+05:30';
const txn = (type, amount, day, hour='12:00:00') => ({
  type, amount, created_at: `${day}T${hour}+05:30`,
});

describe('daily budget rollover', () => {
  it('carries forward unused money from previous days', () => {
    const result = calculateDailyBudget({
      dailyLimit: 100, accountCreatedAt: created, now,
      transactions: [txn('expense', 30, '2026-12-10'), txn('expense', 20, '2026-12-11')],
    });
    expect(result.completedDays).toBe(2);
    expect(result.rolloverBalance).toBe(150);
    expect(result.availableBudget).toBe(250);
    expect(result.remaining).toBe(250);
  });

  it('carries overspending as a deficit into following days', () => {
    const result = calculateDailyBudget({
      dailyLimit: 100, accountCreatedAt: created, now,
      transactions: [txn('expense', 150, '2026-12-10'), txn('expense', 30, '2026-12-11')],
    });
    expect(result.rolloverBalance).toBe(20);
    expect(result.availableBudget).toBe(120);
    expect(result.remaining).toBe(120);
  });

  it('adds income to the day it was received and carries unused income forward', () => {
    const result = calculateDailyBudget({
      dailyLimit: 100, accountCreatedAt: created, now,
      transactions: [txn('income', 50, '2026-12-10'), txn('expense', 20, '2026-12-10'), txn('income', 25, '2026-12-12')],
    });
    expect(result.rolloverBalance).toBe(130);
    expect(result.todayIncome).toBe(25);
    expect(result.availableBudget).toBe(255);
  });

  it('counts EOD sweeps as outflow exactly once', () => {
    const result = calculateDailyBudget({
      dailyLimit: 100, accountCreatedAt: created, now,
      transactions: [txn('expense', 20, '2026-12-10'), txn('eodSweep', 30, '2026-12-10')],
    });
    expect(result.rolloverBalance).toBe(150);
  });

  it('does not count jar deposits as spending or sweeps', () => {
    const result = calculateDailyBudget({
      dailyLimit: 100, accountCreatedAt: created, now,
      transactions: [txn('vaultDeposit', 80, '2026-12-10')],
    });
    expect(result.rolloverBalance).toBe(200);
  });

  it('uses local calendar days and refreshes when now crosses midnight', () => {
    const before = calculateDailyBudget({
      dailyLimit: 100, accountCreatedAt: created, now: new Date('2026-12-11T23:59:59+05:30'),
      transactions: [txn('expense', 30, '2026-12-10')],
    });
    const after = calculateDailyBudget({
      dailyLimit: 100, accountCreatedAt: created, now: new Date('2026-12-12T00:00:01+05:30'),
      transactions: [txn('expense', 30, '2026-12-10')],
    });
    expect(before.todayKey).toBe('2026-12-11');
    expect(after.todayKey).toBe('2026-12-12');
    expect(after.rolloverBalance).toBe(170);
  });

  it('does not grant a full day allowance before the account creation day', () => {
    const result = calculateDailyBudget({
      dailyLimit: 100, accountCreatedAt: '2026-12-12T10:00:00+05:30',
      now: new Date('2026-12-12T12:00:00+05:30'), transactions: [],
    });
    expect(result.completedDays).toBe(0);
    expect(result.availableBudget).toBe(100);
  });
});

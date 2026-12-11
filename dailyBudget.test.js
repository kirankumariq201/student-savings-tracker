import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDailyBudget } from './dailyBudget.js';

const now = new Date('2026-12-12T12:00:00+05:30');
const created = '2026-12-10T09:00:00+05:30';
const txn = (type, amount, day, hour='12:00:00') => ({
  type, amount, created_at: `${day}T${hour}+05:30`,
});

test('daily budget rollover regression suite', async t => {
  await t.test('carries forward unused money from previous days', () => {
    const result = calculateDailyBudget({
      dailyLimit: 100, accountCreatedAt: created, now,
      transactions: [txn('expense', 30, '2026-12-10'), txn('expense', 20, '2026-12-11')],
    });
    assert.equal(result.completedDays, 2);
    assert.equal(result.rolloverBalance, 150);
    assert.equal(result.availableBudget, 250);
    assert.equal(result.remaining, 250);
  });

  await t.test('carries overspending as a deficit into following days', () => {
    const result = calculateDailyBudget({
      dailyLimit: 100, accountCreatedAt: created, now,
      transactions: [txn('expense', 150, '2026-12-10'), txn('expense', 30, '2026-12-11')],
    });
    assert.equal(result.rolloverBalance, 20);
    assert.equal(result.availableBudget, 120);
    assert.equal(result.remaining, 120);
  });

  await t.test('adds income to the day it was received and carries unused income forward', () => {
    const result = calculateDailyBudget({
      dailyLimit: 100, accountCreatedAt: created, now,
      transactions: [txn('income', 50, '2026-12-10'), txn('expense', 20, '2026-12-10'), txn('income', 25, '2026-12-12')],
    });
    assert.equal(result.rolloverBalance, 230);
    assert.equal(result.todayIncome, 25);
    assert.equal(result.availableBudget, 355);
  });

  await t.test('counts EOD sweeps as outflow exactly once', () => {
    const result = calculateDailyBudget({
      dailyLimit: 100, accountCreatedAt: created, now,
      transactions: [txn('expense', 20, '2026-12-10'), txn('eodSweep', 30, '2026-12-10')],
    });
    assert.equal(result.rolloverBalance, 150);
  });

  await t.test('does not count jar deposits as spending or sweeps', () => {
    const result = calculateDailyBudget({
      dailyLimit: 100, accountCreatedAt: created, now,
      transactions: [txn('vaultDeposit', 80, '2026-12-10')],
    });
    assert.equal(result.rolloverBalance, 200);
  });

  await t.test('uses local calendar days and refreshes when now crosses midnight', () => {
    const before = calculateDailyBudget({
      dailyLimit: 100, accountCreatedAt: created, now: new Date('2026-12-11T23:59:59+05:30'),
      transactions: [txn('expense', 30, '2026-12-10')],
    });
    const after = calculateDailyBudget({
      dailyLimit: 100, accountCreatedAt: created, now: new Date('2026-12-12T00:00:01+05:30'),
      transactions: [txn('expense', 30, '2026-12-10')],
    });
    assert.equal(before.todayKey, '2026-12-11');
    assert.equal(after.todayKey, '2026-12-12');
    assert.equal(after.rolloverBalance, 170);
  });

  await t.test('does not grant a full day allowance before the account creation day', () => {
    const result = calculateDailyBudget({
      dailyLimit: 100, accountCreatedAt: '2026-12-12T10:00:00+05:30',
      now: new Date('2026-12-12T12:00:00+05:30'), transactions: [],
    });
    assert.equal(result.completedDays, 0);
    assert.equal(result.availableBudget, 100);
  });
});

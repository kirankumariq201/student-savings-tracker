import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPeriodAnalytics } from './analytics.js';

const localNoon = date => {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
};

const expense = (category, amount, date) => ({
  type: 'expense', category, amount, created_at: localNoon(date).toISOString(),
});

test('analytics period filters bar, donut and funnel data consistently', async t => {
  const now = localNoon('2026-12-11');
  const rows = [
    expense('Food', 100, '2026-12-11'),
    expense('Travel', 50, '2026-12-08'),
    expense('Study', 200, '2026-11-20'),
    expense('Food', 75, '2026-09-15'),
  ];

  await t.test('7-day selection', () => {
    const result = buildPeriodAnalytics(rows, 7, now);
    assert.equal(result.days, 7);
    assert.equal(result.total, 150);
    assert.deepEqual(result.catTotals, [
      { name: 'Food', value: 100 },
      { name: 'Travel', value: 50 },
    ]);
    assert.equal(result.barData.length, 7);
  });

  await t.test('30-day selection includes older matching transactions', () => {
    const result = buildPeriodAnalytics(rows, 30, now);
    assert.equal(result.total, 350);
    assert.deepEqual(result.catTotals, [
      { name: 'Study', value: 200 },
      { name: 'Food', value: 100 },
      { name: 'Travel', value: 50 },
    ]);
    assert.equal(result.barData.length, 30);
  });

  await t.test('90-day selection includes all matching transactions', () => {
    const result = buildPeriodAnalytics(rows, 90, now);
    assert.equal(result.total, 425);
    assert.equal(result.catTotals.find(item => item.name === 'Food').value, 175);
    assert.equal(result.barData.length, 90);
  });

  await t.test('empty categories remain empty in every period', () => {
    const result = buildPeriodAnalytics([], 30, now);
    assert.equal(result.total, 0);
    assert.deepEqual(result.catTotals, []);
    assert.equal(result.barData.length, 30);
  });
});

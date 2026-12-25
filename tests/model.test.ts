import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { localDate, monthTitle, shiftMonth, summarize, validateInput } from '../src/features/transactions/model.ts';
import type { Transaction, TransactionInput } from '../src/features/transactions/types.ts';

const expense: TransactionInput = { date: '2026-12-25', kind: 'EXPENSE', categoryId: 3, amount: 7000, note: '식사' };

test('날짜는 로컬 기준으로 생성한다', () => {
  assert.equal(localDate(new Date(2026, 11, 25, 0, 1)), '2026-12-25');
  assert.equal(monthTitle('2026-12'), '2026년 12월');
});
test('월 전환은 연도 경계를 처리한다', () => {
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
});
test('수입, 지출, 순수입을 정수로 집계한다', () => {
  const transactions: Transaction[] = [
    { ...expense, id: 1, categoryName: '식비' },
    { ...expense, id: 2, kind: 'INCOME', categoryId: 1, categoryName: '급여', amount: 20000 },
  ];
  assert.deepEqual(summarize(transactions), { income: 20000, expense: 7000, balance: 13000 });
  assert.deepEqual(summarize([]), { income: 0, expense: 0, balance: 0 });
});
test('잘못된 금액과 날짜를 검증한다', () => {
  assert.equal(validateInput(expense), null);
  for (const amount of [0, -1, NaN, 1.5, 1e12]) assert.ok(validateInput({...expense, amount}));
  for (const date of ['2026-02-30', '2026-13-01', '26-12-25', '']) assert.ok(validateInput({...expense, date}));
  assert.equal(validateInput({...expense, date: '2024-02-29'}), null);
  assert.ok(validateInput({...expense, categoryId: 0}));
  assert.ok(validateInput({...expense, note: '가'.repeat(101)}));
});

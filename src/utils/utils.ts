import type { Transaction, TransactionInput } from "../types/types";

export const MAX_AMOUNT = 999_999_999_999;
export const NOTE_LIMIT = 100;

export function localDate(now = new Date()): string {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

export function shiftMonth(month: string, delta: number): string {
  const [year, number] = month.split("-").map(Number);
  const date = new Date(year, number - 1 + delta, 1);
  return localDate(date).slice(0, 7);
}

export function monthTitle(month: string): string {
  const [year, number] = month.split("-").map(Number);
  return `${year}년 ${number}월`;
}

export function summarize(transactions: Transaction[]) {
  let income = 0;
  let expense = 0;
  for (const t of transactions) {
    if (t.kind === "INCOME") income += t.amount;
    else expense += t.amount;
  }
  return { income, expense, balance: income - expense };
}

export function formatMoney(value: number): string {
  return new Intl.NumberFormat("ko-KR").format(value) + "원";
}

export function validateInput(input: TransactionInput): string | null {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(input.date) ||
    input.date < "1900-01-01" ||
    input.date > "9999-12-31"
  )
    return "날짜를 확인해 주세요.";
  const parsed = new Date(input.date + "T00:00:00Z");
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== input.date
  )
    return "존재하는 날짜를 선택해 주세요.";
  if (
    !Number.isSafeInteger(input.amount) ||
    input.amount <= 0 ||
    input.amount > MAX_AMOUNT
  )
    return "금액은 1원 이상 999,999,999,999원 이하의 정수여야 합니다.";
  if (!Number.isInteger(input.categoryId) || input.categoryId < 1)
    return "분류를 선택해 주세요.";
  if (Array.from(input.note).length > NOTE_LIMIT)
    return "내용은 100자 이하로 입력해 주세요.";
  return null;
}

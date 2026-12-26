import { invoke, isTauri } from "@tauri-apps/api/core";
import type {
  BudgetItem,
  Category,
  MonthData,
  Transaction,
  TransactionInput,
  TransactionKind,
} from "../features/transactions/types";
import { validateInput } from "../features/transactions/model";
import type {
  SearchQuery,
  SearchResult,
  FixedExpense,
  FixedExpenseInput,
} from "../features/transactions/types";

export const native = isTauri();

// 브라우저 UI 개발 전용: 새로고침하면 초기화되는 메모리 저장소.
const demoCategories: Category[] = [
  { id: 1, kind: "INCOME", name: "급여" },
  { id: 2, kind: "INCOME", name: "기타 수입" },
  { id: 3, kind: "EXPENSE", name: "식비" },
  { id: 4, kind: "EXPENSE", name: "교통" },
  { id: 5, kind: "EXPENSE", name: "생활" },
  { id: 6, kind: "EXPENSE", name: "주거" },
  { id: 7, kind: "EXPENSE", name: "의료" },
  { id: 8, kind: "EXPENSE", name: "문화·취미" },
  { id: 9, kind: "EXPENSE", name: "기타 지출" },
];
let demoTransactions: Transaction[] = [];
let nextId = 1;

export async function getMonth(month: string): Promise<MonthData> {
  if (native) return invoke("get_month", { month });
  return {
    categories: demoCategories,
    transactions: demoTransactions
      .filter((t) => t.date.startsWith(month + "-"))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
  };
}

export async function saveTransaction(
  input: TransactionInput,
  id?: number,
): Promise<void> {
  const error = validateInput(input);
  if (error) throw new Error(error);
  if (native) {
    await invoke(
      id === undefined ? "create_transaction" : "update_transaction",
      id === undefined ? { input } : { id, input },
    );
    return;
  }
  const category = demoCategories.find(
    (c) => c.id === input.categoryId && c.kind === input.kind,
  );
  if (!category) throw new Error("거래 유형과 분류가 일치하지 않습니다.");
  if (id !== undefined && !demoTransactions.some((t) => t.id === id))
    throw new Error("거래가 존재하지 않습니다.");
  const record = { ...input, id: id ?? nextId++, categoryName: category.name };
  demoTransactions = [
    ...demoTransactions.filter((t) => t.id !== record.id),
    record,
  ];
}

export async function deleteTransaction(id: number): Promise<void> {
  if (native) return invoke("delete_transaction", { id });
  demoTransactions = demoTransactions.filter((t) => t.id !== id);
}

export async function getYear(year: string): Promise<MonthData> {
  const months = await Promise.all(
    Array.from({ length: 12 }, (_, i) =>
      getMonth(`${year}-${String(i + 1).padStart(2, "0")}`),
    ),
  );

  return {
    categories: months[0].categories,
    transactions: months.flatMap((data) => data.transactions),
  };
}

export async function backupSql(): Promise<string | null> {
  if (!native) {
    throw new Error("Tauri 앱에서만 백업할 수 있습니다.");
  }

  return invoke<string | null>("backup_sql");
}

export async function restoreSql(): Promise<string | null> {
  if (!native) {
    throw new Error("Tauri 앱에서만 복원할 수 있습니다.");
  }

  return invoke<string | null>("restore_sql");
}

export async function createCategory(
  name: string,
  kind: TransactionKind,
): Promise<number> {
  return invoke<number>("create_category", {
    name,
    kind,
  });
}

export async function renameCategory(id: number, name: string): Promise<void> {
  return invoke<void>("rename_category", {
    id,
    name,
  });
}

export async function deleteCategory(id: number): Promise<void> {
  return invoke<void>("delete_category", {
    id,
  });
}

export function searchTransactions(query: SearchQuery) {
  return invoke<SearchResult>("search_transactions", {
    query,
  });
}

export function getFixedExpenses(month: string) {
  return invoke<FixedExpense[]>("get_fixed_expenses", {
    month,
  });
}

export function saveFixedExpense(input: FixedExpenseInput, id?: number) {
  return invoke<void>("save_fixed_expense", {
    input,
    id: id ?? null,
  });
}

export function applyFixedExpense(id: number, month: string) {
  return invoke<number>("apply_fixed_expense", {
    id,
    month,
  });
}

export function getBudgets(month: string) {
  return invoke<BudgetItem[]>("get_budgets", {
    month,
  });
}

export function saveBudget(
  month: string,
  categoryId: number,
  amount: number | null,
) {
  return invoke<void>("save_budget", {
    month,
    categoryId,
    amount,
  });
}

export function copyPreviousBudgets(month: string) {
  return invoke<number>("copy_previous_budgets", {
    month,
  });
}

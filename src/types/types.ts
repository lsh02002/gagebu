export type TransactionKind = "INCOME" | "EXPENSE";

export type LedgerView =
  | "daily"
  | "monthly"
  | "yearly"
  | "calendar"
  | "statistics"
  | "categories"
  | "search"
  | "fixed"
  | "budget";
export interface Category {
  id: number;
  name: string;
  kind: TransactionKind;
}

export interface TransactionInput {
  date: string;
  kind: TransactionKind;
  categoryId: number;
  amount: number;
  note: string;
}

export interface Transaction extends TransactionInput {
  id: number;
  categoryName: string;
}

export interface MonthData {
  categories: Category[];
  transactions: Transaction[];
}

export interface SearchQuery {
  keyword: string;
  startDate: string | null;
  endDate: string | null;
  kind: TransactionKind | null;
  categoryId: number | null;
  page: number;
}

export interface SearchResult {
  transactions: Transaction[];
  totalCount: number;
  income: number;
  expense: number;
}

export type SearchFilters = Omit<SearchQuery, "page">;

export interface FixedExpenseInput {
  name: string;
  categoryId: number;
  amount: number;
  dayOfMonth: number;
  startMonth: string;
  active: boolean;
}

export interface FixedExpense extends FixedExpenseInput {
  id: number;
  categoryName: string;
  dueDate: string;
  applied: boolean;
  transactionId: number | null;
}

export interface BudgetItem {
  categoryId: number;
  categoryName: string;
  amount: number | null;
  spent: number;
}

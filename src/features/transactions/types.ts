export type TransactionKind = "INCOME" | "EXPENSE";

export type LedgerView =
  | "daily"
  | "monthly"
  | "yearly"
  | "calendar"
  | "statistics"
  | "categories";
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

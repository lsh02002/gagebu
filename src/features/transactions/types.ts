export type TransactionKind = "INCOME" | "EXPENSE";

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

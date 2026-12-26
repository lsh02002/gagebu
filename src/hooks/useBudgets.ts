import { useEffect, useMemo, useState } from "react";
import { getBudgets, saveBudget } from "../lib/ledger";
import { localDate } from "../features/transactions/model";
import type { BudgetItem } from "../features/transactions/types";

interface LoadResult {
  month: string;
  version: number;
  items: BudgetItem[];
  error: string;
}

const EMPTY: BudgetItem[] = [];

export default function useBudgets(version: number, onChanged: () => void) {
  const [month, setMonth] = useState(() => localDate().slice(0, 7));
  const [result, setResult] = useState<LoadResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const current =
    result?.month === month && result.version === version ? result : null;

  const items = current?.items ?? EMPTY;
  const loading = current === null;
  const error = actionError || current?.error || "";

  useEffect(() => {
    let cancelled = false;

    getBudgets(month)
      .then((items) => {
        if (!cancelled) {
          setResult({
            month,
            version,
            items,
            error: "",
          });
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setResult({
            month,
            version,
            items: EMPTY,
            error: String(e),
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [month, version]);

  const totals = useMemo(() => {
    let budget = 0;
    let spent = 0;
    let unbudgeted = 0;

    for (const item of items) {
      if (item.amount === null) {
        unbudgeted += item.spent;
      } else {
        budget += item.amount;
        spent += item.spent;
      }
    }

    return {
      budget,
      spent,
      unbudgeted,
      remaining: budget - spent,
      rate: budget > 0 ? (spent / budget) * 100 : null,
    };
  }, [items]);

  function selectMonth(next: string) {
    if (
      busy ||
      !/^\d{4}-\d{2}$/.test(next) ||
      next < "1900-01" ||
      next > "9999-12"
    )
      return;

    setActionError("");
    setMonth(next);
  }

  async function save(categoryId: number, amount: number | null) {
    if (busy) return false;

    setBusy(true);
    setActionError("");

    try {
      await saveBudget(month, categoryId, amount);

      onChanged();

      return true;
    } catch (e) {
      setActionError(String(e));

      return false;
    } finally {
      setBusy(false);
    }
  }

  return {
    month,
    items,
    totals,
    loading,
    busy,
    error,
    selectMonth,
    save,
    retry: onChanged,
  };
}

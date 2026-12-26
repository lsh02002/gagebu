import { useEffect, useMemo, useState } from "react";
import { getBudgets, saveBudget, copyPreviousBudgets } from "../lib/ledger";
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
  const [notice, setNotice] = useState("");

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
    setNotice("");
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

  async function copyPrevious() {
    if (busy || loading) return;

    setBusy(true);
    setActionError("");
    setNotice("");

    try {
      const copied = await copyPreviousBudgets(month);

      if (copied > 0) {
        setNotice(`${copied}개 카테고리의 예산을 복사했어요.`);
        onChanged();
      } else {
        setNotice("전월 예산이 없거나 이미 모든 예산이 설정되어 있습니다.");
      }
    } catch (e) {
      setActionError(String(e));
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
    notice,
    selectMonth,
    save,
    retry: onChanged,
    copyPrevious,
  };
}

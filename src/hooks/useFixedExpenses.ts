import { useEffect, useMemo, useState } from "react";
import { localDate } from "../features/transactions/model";

import {
  getFixedExpenses,
  saveFixedExpense,
  applyFixedExpense,
} from "../lib/ledger";

import type {
  FixedExpense,
  FixedExpenseInput,
} from "../features/transactions/types";

interface LoadResult {
  month: string;
  version: number;
  items: FixedExpense[];
  error: string;
}

const EMPTY: FixedExpense[] = [];

export default function useFixedExpenses(
  version: number,
  onChanged: () => void,
) {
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

    getFixedExpenses(month)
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
    const planned = items.filter((t) => t.active && t.startMonth <= month);

    return {
      expected: planned.reduce((sum, t) => sum + t.amount, 0),

      pending: planned
        .filter((t) => !t.applied)
        .reduce((sum, t) => sum + t.amount, 0),

      appliedCount: items.filter((t) => t.applied && t.transactionId !== null)
        .length,
    };
  }, [items, month]);

  async function execute(action: () => Promise<unknown>) {
    if (busy) return false;

    setBusy(true);
    setActionError("");

    try {
      await action();
      onChanged();

      return true;
    } catch (e) {
      setActionError(String(e));

      return false;
    } finally {
      setBusy(false);
    }
  }

  function selectMonth(next: string) {
    if (!next || busy) return;

    setActionError("");
    setMonth(next);
  }

  function save(input: FixedExpenseInput, id?: number) {
    return execute(() => saveFixedExpense(input, id));
  }

  function apply(id: number) {
    return execute(() => applyFixedExpense(id, month));
  }

  function toggle(item: FixedExpense) {
    return save(
      {
        name: item.name,
        categoryId: item.categoryId,
        amount: item.amount,
        dayOfMonth: item.dayOfMonth,
        startMonth: item.startMonth,
        active: !item.active,
      },
      item.id,
    );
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
    apply,
    toggle,
    retry: onChanged,
  };
}

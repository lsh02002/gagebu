import { useCallback, useEffect, useMemo, useState } from "react";

import {
  localDate,
  monthTitle,
  shiftMonth,
  summarize,
} from "../features/transactions/model";

import type {
  MonthData,
  Transaction,
  TransactionInput,
  TransactionKind,
} from "../features/transactions/types";

import {
  deleteTransaction,
  getMonth,
  getYear,
  saveTransaction,
  createCategory,
  renameCategory,
  deleteCategory,
} from "../lib/ledger";

import type { LedgerView } from "../features/transactions/types";

import { backupSql, restoreSql } from "../lib/ledger";

type Filter = "ALL" | TransactionKind;

interface LoadResult {
  periodKey: string;
  version: number;
  data: MonthData | null;
  error: string;
}

function errorText(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

export function useLedger() {
  // 화면 및 날짜 상태
  const [view, setView] = useState<LedgerView>("monthly");
  const [selectedDate, setSelectedDate] = useState(localDate);

  // 데이터 조회 상태
  const [version, setVersion] = useState(0);
  const [results, setResults] = useState<Record<string, LoadResult>>({});
  const [actionError, setActionError] = useState("");

  // 거래 관리 상태
  const [filter, setFilter] = useState<Filter>("ALL");
  const [editor, setEditor] = useState<"new" | Transaction | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");

  const [backupBusy, setBackupBusy] = useState(false);
  const [categoryBusy, setCategoryBusy] = useState(false);

  // 파생 상태
  const month = selectedDate.slice(0, 7);
  const year = selectedDate.slice(0, 4);

  const periodKey = view === "yearly" || view === "statistics" ? year : month;
  const result = results[periodKey];
  const currentResult = result && result.version === version ? result : null;

  const data = currentResult?.data ?? null;
  const loading = currentResult === null;
  const error = actionError || currentResult?.error || "";

  const locked = editor !== null || deleting || backupBusy || categoryBusy;

  // 거래 내역 조회
  useEffect(() => {
    // 이미 조회한 데이터가 있다면 재사용
    if (currentResult) return;

    let cancelled = false;
    const request =
      periodKey.length === 4 ? getYear(periodKey) : getMonth(periodKey);

    request
      .then((response) => {
        if (cancelled) return;

        setResults((prev) => ({
          ...prev,
          [periodKey]: {
            periodKey,
            version,
            data: response,
            error: "",
          },
        }));
      })
      .catch((e) => {
        if (cancelled) return;

        setResults((prev) => ({
          ...prev,
          [periodKey]: {
            periodKey,
            version,
            data: null,
            error: errorText(e),
          },
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [periodKey, version, currentResult]);

  // 현재 화면의 거래 내역
  const transactions = useMemo(() => {
    const list = data?.transactions ?? [];

    return view === "daily"
      ? list.filter((t) => t.date === selectedDate)
      : list;
  }, [data, view, selectedDate]);

  // 수입, 지출, 순수입 집계
  const totals = useMemo(() => summarize(transactions), [transactions]);

  // 날짜와 화면 이동
  const navigate = useCallback(
    (nextDate: string, nextView: LedgerView = view) => {
      if (
        locked ||
        !/^\d{4}-\d{2}-\d{2}$/.test(nextDate) ||
        nextDate < "1900-01-01" ||
        nextDate > "9999-12-31"
      ) {
        return;
      }

      if (nextView !== view) {
        setFilter("ALL");
      }

      setSelectedDate(nextDate);
      setView(nextView);
      setConfirmId(null);
      setNotice("");
      setActionError("");
    },
    [
      locked,
      view,
      setSelectedDate,
      setView,
      setConfirmId,
      setNotice,
      setActionError,
    ],
  );

  // 사이드바 화면 전환
  const changeView = useCallback(
    (next: LedgerView) => {
      if (next === view) return;

      navigate(selectedDate, next);
    },
    [navigate, selectedDate, view],
  );

  // 이전 / 다음 기간 이동
  function movePeriod(delta: -1 | 1) {
    if (locked) return;

    switch (view) {
      case "daily": {
        const [y, m, d] = selectedDate.split("-").map(Number);

        const date = new Date(y, m - 1, d + delta);

        navigate(localDate(date));
        break;
      }

      case "monthly":
      case "calendar": {
        const nextMonth = shiftMonth(month, delta);

        navigate(`${nextMonth}-01`);
        break;
      }

      case "yearly":
      case "statistics": {
        const nextYear = Number(year) + delta;

        if (nextYear < 1900 || nextYear > 9999) return;

        navigate(`${nextYear}-01-01`);
        break;
      }
    }
  }

  // 오늘 / 이번 달 / 올해
  function goToCurrentPeriod() {
    navigate(localDate());
  }

  // 연별 -> 월별 이동
  const openMonth = useCallback(
    (nextMonth: string) => {
      const today = localDate();

      navigate(
        today.startsWith(nextMonth + "-") ? today : `${nextMonth}-01`,
        "monthly",
      );
    },
    [navigate],
  );

  // 월별 -> 일일 이동
  const openDay = useCallback(
    (date: string) => {
      navigate(date, "daily");
    },
    [navigate],
  );

  // 거래 추가 모달
  const add = useCallback(() => {
    if (locked || loading || !data) return;

    setConfirmId(null);
    setEditor("new");
  }, [locked, loading, data]);

  // 거래 수정 모달
  const edit = useCallback(
    (transaction: Transaction) => {
      if (locked || loading || !data) return;

      setConfirmId(null);
      setEditor(transaction);
    },
    [locked, loading, data],
  );

  // 거래 모달 닫기
  const closeEditor = useCallback(() => {
    setEditor(null);
  }, []);

  // 거래 등록 및 수정
  async function save(input: TransactionInput, id?: number) {
    await saveTransaction(input, id);

    setSelectedDate(input.date);
    setEditor(null);
    setFilter("ALL");
    setActionError("");

    setNotice(id === undefined ? "거래를 추가했어요." : "거래를 수정했어요.");

    setVersion((v) => v + 1);
  }

  // 거래 삭제
  async function remove(id: number) {
    if (locked) return;

    setDeleting(true);
    setActionError("");
    setNotice("");

    try {
      await deleteTransaction(id);

      setConfirmId(null);
      setNotice("거래를 삭제했어요.");
      setVersion((v) => v + 1);
    } catch (e) {
      setActionError(errorText(e));
    } finally {
      setDeleting(false);
    }
  }

  // 조회 재시도
  const retry = useCallback(() => {
    setActionError("");
    setVersion((v) => v + 1);
  }, []);

  // 화면 제목
  const periodTitle =
    view === "yearly" || view === "statistics"
      ? `${year}년`
      : view === "daily"
        ? `${monthTitle(month)} ${Number(selectedDate.slice(8))}일`
        : monthTitle(month);

  // 거래 추가 시 기본 날짜
  const initialDate =
    view === "daily"
      ? selectedDate
      : month === localDate().slice(0, 7)
        ? localDate()
        : `${month}-01`;

  async function backup() {
    if (locked) return;

    setBackupBusy(true);
    setActionError("");
    setNotice("");

    try {
      const path = await backupSql();

      if (path) {
        setNotice(`백업 완료: ${path}`);
      }
    } catch (e) {
      setActionError(errorText(e));
    } finally {
      setBackupBusy(false);
    }
  }

  async function restore() {
    if (locked) return;

    setBackupBusy(true);
    setActionError("");
    setNotice("");

    try {
      const safetyPath = await restoreSql();

      if (safetyPath) {
        setNotice(`복원 완료. 기존 데이터 백업: ${safetyPath}`);

        setConfirmId(null);
        setFilter("ALL");

        // 가계부 데이터 다시 조회
        setVersion((v) => v + 1);
      }
    } catch (e) {
      setActionError(errorText(e));
    } finally {
      setBackupBusy(false);
    }
  }

  async function changeCategory(
    action: () => Promise<unknown>,
    message: string,
  ): Promise<boolean> {
    if (locked) return false;

    setCategoryBusy(true);
    setActionError("");
    setNotice("");

    try {
      await action();

      setNotice(message);
      setVersion((v) => v + 1);

      return true;
    } catch (e) {
      setActionError(errorText(e));
      return false;
    } finally {
      setCategoryBusy(false);
    }
  }

  function addCategory(name: string, kind: TransactionKind) {
    return changeCategory(
      () => createCategory(name, kind),
      "카테고리를 추가했어요.",
    );
  }

  function editCategory(id: number, name: string) {
    return changeCategory(
      () => renameCategory(id, name),
      "카테고리를 수정했어요.",
    );
  }

  function removeCategory(id: number) {
    return changeCategory(() => deleteCategory(id), "카테고리를 삭제했어요.");
  }

  function editSearchTransaction(transaction: Transaction) {
    setConfirmId(null);
    setEditor(transaction);
  }

  const refreshLedger = useCallback(() => {
    setVersion((v) => v + 1);
  }, []);

  return {
    // 상태
    view,
    selectedDate,
    month,
    year,
    data,
    loading,
    error,
    filter,
    editor,
    confirmId,
    deleting,
    notice,
    locked,
    transactions,
    totals,
    periodTitle,
    initialDate,
    backupBusy,
    categoryBusy,
    searchVersion: version,
    version,

    // 상태 변경 및 거래 관리 함수
    setFilter,
    setConfirmId,
    changeView,
    movePeriod,
    goToCurrentPeriod,
    openMonth,
    openDay,
    add,
    edit,
    closeEditor,
    save,
    remove,
    retry,
    backup,
    restore,
    addCategory,
    editCategory,
    removeCategory,
    editSearchTransaction,
    removeSearchTransaction: remove,
    refreshLedger,
  };
}

import { useEffect, useState } from "react";
import { searchTransactions } from "../lib/ledger";
import type {
  SearchFilters,
  SearchQuery,
  SearchResult,
} from "../features/transactions/types";

const PAGE_SIZE = 100;

const initialFilters: SearchFilters = {
  keyword: "",
  startDate: null,
  endDate: null,
  kind: null,
  categoryId: null,
};

interface LoadResult {
  query: SearchQuery;
  version: number;
  data: SearchResult | null;
  error: string;
}

export default function useTransactionSearch(version: number) {
  const [draft, setDraft] = useState<SearchFilters>(initialFilters);

  const [query, setQuery] = useState<SearchQuery>({
    ...initialFilters,
    page: 0,
  });

  const [result, setResult] = useState<LoadResult | null>(null);

  const currentResult =
    result?.query === query && result.version === version ? result : null;

  const data = currentResult?.data ?? null;
  const loading = currentResult === null;
  const error = currentResult?.error ?? "";

  const totalPages = Math.max(
    1,
    Math.ceil((data?.totalCount ?? 0) / PAGE_SIZE),
  );

  useEffect(() => {
    let cancelled = false;

    searchTransactions(query)
      .then((data) => {
        if (cancelled) return;

        const lastPage = Math.max(
          0,
          Math.ceil(data.totalCount / PAGE_SIZE) - 1,
        );

        // 마지막 페이지의 거래가 모두 삭제된 경우
        if (query.page > lastPage) {
          setQuery({ ...query, page: lastPage });
          return;
        }

        setResult({
          query,
          version,
          data,
          error: "",
        });
      })
      .catch((e: unknown) => {
        if (cancelled) return;

        setResult({
          query,
          version,
          data: null,
          error: e instanceof Error ? e.message : String(e),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [query, version]);

  function search() {
    setQuery({
      ...draft,
      keyword: draft.keyword.trim(),
      page: 0,
    });
  }

  function reset() {
    setDraft(initialFilters);
    setQuery({ ...initialFilters, page: 0 });
  }

  function movePage(delta: number) {
    setQuery((prev) => ({
      ...prev,
      page: Math.min(totalPages - 1, Math.max(0, prev.page + delta)),
    }));
  }

  function retry() {
    setQuery((prev) => ({ ...prev }));
  }

  return {
    draft,
    setDraft,
    data,
    loading,
    error,
    page: query.page,
    totalPages,
    search,
    reset,
    movePage,
    retry,
  };
}

import { memo } from "react";
import useTransactionSearch from "../hooks/useTransactionSearch";
import SearchFilters from "./SearchFilters";
import SearchResults from "./SearchResults";
import type { Category, Transaction } from "../features/transactions/types";

interface Props {
  version: number;
  categories: Category[];
  locked: boolean;
  canEdit: boolean;
  onEdit: (transaction: Transaction) => void;
  onDelete: (id: number) => Promise<void>;
}

export default memo(function TransactionSearch({
  version,
  categories,
  locked,
  canEdit,
  onEdit,
  onDelete,
}: Props) {
  const search = useTransactionSearch(version);

  return (
    <div className="transaction-search">
      <header className="page-header">
        <h1>거래 검색</h1>
      </header>

      <SearchFilters
        value={search.draft}
        categories={categories}
        locked={locked}
        onChange={search.setDraft}
        onSearch={search.search}
        onReset={search.reset}
      />

      {search.loading ? (
        <div className="empty">검색 중...</div>
      ) : search.error ? (
        <div className="error" role="alert">
          <span>{search.error}</span>
          <button
            className="secondary"
            disabled={locked}
            onClick={search.retry}
          >
            다시 시도
          </button>
        </div>
      ) : search.data ? (
        <SearchResults
          data={search.data}
          page={search.page}
          totalPages={search.totalPages}
          locked={locked}
          canEdit={canEdit}
          onMovePage={search.movePage}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ) : null}
    </div>
  );
});

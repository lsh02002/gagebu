import { memo } from "react";
import type { Dispatch, SetStateAction } from "react";
import type {
  Category,
  SearchFilters as FilterValues,
  TransactionKind,
} from "../features/transactions/types";

interface Props {
  value: FilterValues;
  categories: Category[];
  locked: boolean;
  onChange: Dispatch<SetStateAction<FilterValues>>;
  onSearch: () => void;
  onReset: () => void;
}

export default memo(function SearchFilters({
  value,
  categories,
  locked,
  onChange,
  onSearch,
  onReset,
}: Props) {
  return (
    <form
      className="search-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch();
      }}
    >
      <fieldset disabled={locked} className="search-fields">
        <label className="search-keyword">
          검색어
          <input
            type="search"
            placeholder="거래 내용 또는 카테고리"
            maxLength={100}
            value={value.keyword}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                keyword: e.target.value,
              }))
            }
          />
        </label>

        <label>
          시작일
          <input
            type="date"
            value={value.startDate ?? ""}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                startDate: e.target.value || null,
              }))
            }
          />
        </label>

        <label>
          종료일
          <input
            type="date"
            value={value.endDate ?? ""}
            min={value.startDate ?? undefined}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                endDate: e.target.value || null,
              }))
            }
          />
        </label>

        <label>
          거래 유형
          <select
            value={value.kind ?? ""}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                kind: (e.target.value as TransactionKind) || null,
                categoryId: null,
              }))
            }
          >
            <option value="">전체</option>
            <option value="INCOME">수입</option>
            <option value="EXPENSE">지출</option>
          </select>
        </label>

        <label>
          카테고리
          <select
            value={value.categoryId ?? ""}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                categoryId: e.target.value ? Number(e.target.value) : null,
              }))
            }
          >
            <option value="">전체 카테고리</option>

            {categories
              .filter((c) => !value.kind || c.kind === value.kind)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </label>

        <div className="search-actions">
          <button type="submit" className="primary">
            검색
          </button>

          <button type="button" className="secondary" onClick={onReset}>
            초기화
          </button>
        </div>
      </fieldset>
    </form>
  );
});

import { memo } from "react";
import { formatMoney } from "../features/transactions/model";
import type { BudgetItem } from "../features/transactions/types";

interface Props {
  item: BudgetItem;
  locked: boolean;
  onEdit: (item: BudgetItem) => void;
}

export default memo(function BudgetCard({ item, locked, onEdit }: Props) {
  const rate = item.amount === null ? null : (item.spent / item.amount) * 100;

  const remaining = item.amount === null ? null : item.amount - item.spent;

  const status =
    rate !== null && rate > 100
      ? "over"
      : rate !== null && rate >= 80
        ? "warning"
        : "normal";

  return (
    <article className={`budget-card ${status}`}>
      <header className="budget-card-header">
        <h3>{item.categoryName}</h3>

        <button
          className="small-button"
          disabled={locked}
          onClick={() => onEdit(item)}
        >
          {item.amount === null ? "예산 설정" : "수정"}
        </button>
      </header>

      <div className="budget-amount">
        <strong>{formatMoney(item.spent)}</strong>
        <span className="muted">
          / {item.amount === null ? "미설정" : formatMoney(item.amount)}
        </span>
      </div>

      {rate !== null ? (
        <>
          <progress
            className={`budget-progress ${status}`}
            max={100}
            value={Math.min(rate, 100)}
            aria-label={`${item.categoryName} 예산 사용률 ${rate.toFixed(1)}%`}
          />

          <div className="budget-card-footer">
            <span className={`budget-rate ${status}`}>{rate.toFixed(1)}%</span>

            {remaining !== null && (
              <span className={remaining < 0 ? "expense" : "muted"}>
                {formatMoney(Math.abs(remaining))}
                {remaining < 0 ? " 초과" : " 남음"}
              </span>
            )}
          </div>
        </>
      ) : (
        <p className="muted">아직 예산이 설정되지 않았습니다.</p>
      )}
    </article>
  );
});

import { memo, useState } from "react";
import type { ReactNode } from "react";

import useBudgets from "../hooks/useBudgets";
import BudgetCard from "./BudgetCard";
import BudgetForm from "./BudgetForm";

import {
  formatMoney,
  localDate,
  shiftMonth,
} from "../features/transactions/model";

import type { BudgetItem } from "../features/transactions/types";

interface Props {
  version: number;
  locked: boolean;
  onChanged: () => void;
}

export default memo(function BudgetManager({
  version,
  locked,
  onChanged,
}: Props) {
  const budget = useBudgets(version, onChanged);
  const [editor, setEditor] = useState<BudgetItem | null>(null);

  const busy = locked || budget.busy;
  const disabled = busy || budget.loading || editor !== null;

  return (
    <div className="budget-page">
      <header className="page-header">
        <h1>예산 관리</h1>
      </header>

      <div className="month-controls">
        <div className="button-group">
          <button
            className="icon-button"
            disabled={disabled || budget.month <= "1900-01"}
            onClick={() => budget.selectMonth(shiftMonth(budget.month, -1))}
          >
            ‹
          </button>

          <span className="month-label">{budget.month}</span>

          <button
            className="icon-button"
            disabled={disabled || budget.month >= "9999-12"}
            onClick={() => budget.selectMonth(shiftMonth(budget.month, 1))}
          >
            ›
          </button>
        </div>

        <button
          className="secondary"
          disabled={disabled}
          onClick={() => budget.selectMonth(localDate().slice(0, 7))}
        >
          이번 달
        </button>

        <button
          className="secondary"
          disabled={disabled || budget.month <= "1900-01"}
          onClick={() => void budget.copyPrevious()}
          title="기존 예산을 유지하고 미설정 예산만 복사합니다."
        >
          전월 예산 복사
        </button>
      </div>

      {budget.notice && (
        <p className="notice" role="status">
          {budget.notice}
        </p>
      )}

      {budget.error && !editor && (
        <div className="error" role="alert">
          <span>{budget.error}</span>

          <button className="secondary" disabled={busy} onClick={budget.retry}>
            다시 조회
          </button>
        </div>
      )}

      {budget.loading ? (
        <div className="empty" role="status">
          불러오는 중...
        </div>
      ) : (
        <>
          <section className="budget-summary">
            <article className="summary-card">
              <span>설정 예산</span>
              <strong>{formatMoney(budget.totals.budget)}</strong>
            </article>

            <article className="summary-card">
              <span>예산 내역 지출</span>
              <strong className="expense">
                {formatMoney(budget.totals.spent)}
              </strong>
            </article>

            <article className="summary-card">
              <span>남은 예산</span>
              <strong
                className={budget.totals.remaining < 0 ? "expense" : "income"}
              >
                {formatMoney(budget.totals.remaining)}
              </strong>
            </article>

            <article className="summary-card">
              <span>전체 사용률</span>

              <strong>
                {budget.totals.rate === null
                  ? "—"
                  : `${budget.totals.rate.toFixed(1)}%`}
              </strong>
            </article>
          </section>

          {budget.totals.unbudgeted > 0 && (
            <div className="budget-notice">
              예산 미설정 카테고리 지출: {formatMoney(budget.totals.unbudgeted)}
            </div>
          )}

          <div className="budget-grid">
            {budget.items.map((item) => (
              <BudgetCard
                key={item.categoryId}
                item={item}
                locked={disabled}
                onEdit={setEditor}
              />
            ))}
          </div>

          {!budget.error && budget.items.length === 0 && (
            <div className="empty">등록된 지출 카테고리가 없습니다.</div>
          )}
        </>
      )}

      {editor && (
        <BudgetForm
          key={editor.categoryId}
          month={budget.month}
          item={editor}
          locked={busy}
          error={budget.error}
          onSave={async (amount) => {
            const success = await budget.save(editor.categoryId, amount);

            if (success) {
              setEditor(null);
            }
          }}
          onClose={() => setEditor(null)}
        />
      )}
    </div>
  );
});

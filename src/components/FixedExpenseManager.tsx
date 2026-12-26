import { memo, useState } from "react";
import useFixedExpenses from "../hooks/useFixedExpenses";
import FixedExpenseForm from "./FixedExpenseForm";

import { formatMoney, localDate } from "../features/transactions/model";

import type { Category, FixedExpense } from "../features/transactions/types";

interface Props {
  categories: Category[];
  version: number;
  locked: boolean;
  onChanged: () => void;
}

export default memo(function FixedExpenseManager({
  categories,
  version,
  locked,
  onChanged,
}: Props) {
  const fixed = useFixedExpenses(version, onChanged);

  const [editor, setEditor] = useState<"new" | FixedExpense | null>(null);

  const today = localDate();
  const busy = locked || fixed.busy;
  const disabled = busy || fixed.loading || editor !== null;

  return (
    <div className="fixed-expense-page">
      <header className="page-header">
        <h1>고정 지출 관리</h1>

        <button
          className="primary"
          disabled={disabled || !categories.some((c) => c.kind === "EXPENSE")}
          onClick={() => setEditor("new")}
        >
          ＋ 고정 지출 추가
        </button>
      </header>

      <div className="month-controls">
        <input
          type="month"
          aria-label="조회 월"
          min="1900-01"
          max="9999-12"
          value={fixed.month}
          disabled={disabled}
          onChange={(e) => fixed.selectMonth(e.target.value)}
        />

        <button
          className="secondary"
          disabled={disabled}
          onClick={() => fixed.selectMonth(localDate().slice(0, 7))}
        >
          이번 달
        </button>
      </div>

      {fixed.error && (
        <div className="error" role="alert">
          {fixed.error}

          {!fixed.loading && (
            <button className="secondary" disabled={busy} onClick={fixed.retry}>
              다시 조회
            </button>
          )}
        </div>
      )}

      {!fixed.loading && (
        <section className="summary">
          <article className="summary-card">
            <span>월 예상 고정 지출</span>

            <strong className="expense">
              {formatMoney(fixed.totals.expected)}
            </strong>
          </article>

          <article className="summary-card">
            <span>미반영 예정 금액</span>

            <strong>{formatMoney(fixed.totals.pending)}</strong>
          </article>

          <article className="summary-card">
            <span>반영 완료</span>

            <strong>{fixed.totals.appliedCount}건</strong>
          </article>
        </section>
      )}

      {editor && (
        <FixedExpenseForm
          key={editor === "new" ? "new" : editor.id}
          month={fixed.month}
          categories={categories}
          existing={editor === "new" ? undefined : editor}
          locked={busy}
          onSave={async (input) => {
            const success = await fixed.save(
              input,
              editor === "new" ? undefined : editor.id,
            );

            if (success) setEditor(null);
          }}
          onClose={() => setEditor(null)}
        />
      )}

      <section className="transaction-panel">
        {fixed.loading ? (
          <div className="empty">불러오는 중...</div>
        ) : fixed.items.length === 0 ? (
          <div className="empty">등록된 고정 지출이 없습니다.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>예정일</th>
                  <th>이름 / 분류</th>
                  <th>금액</th>
                  <th>상태</th>
                  <th>관리</th>
                </tr>
              </thead>

              <tbody>
                {fixed.items.map((item) => {
                  const canApply =
                    item.active &&
                    !item.applied &&
                    item.startMonth <= fixed.month &&
                    item.dueDate <= today;

                  const status = item.applied
                    ? item.transactionId === null
                      ? "거래 삭제됨"
                      : "반영 완료"
                    : !item.active
                      ? "사용 중지"
                      : item.startMonth > fixed.month
                        ? "시작 전"
                        : item.dueDate > today
                          ? "결제 예정"
                          : "미반영";

                  return (
                    <tr key={item.id}>
                      <td>{item.dueDate}</td>

                      <td>
                        <span className="category-name">{item.name}</span>

                        <span className="transaction-note">
                          {item.categoryName}
                        </span>
                      </td>

                      <td className="money-cell expense">
                        {formatMoney(item.amount)}
                      </td>

                      <td>
                        <span className="fixed-status">{status}</span>
                      </td>

                      <td>
                        <div className="row-actions">
                          <button
                            className="small-button"
                            disabled={disabled || !canApply}
                            onClick={() => void fixed.apply(item.id)}
                          >
                            반영
                          </button>

                          <button
                            className="small-button"
                            disabled={disabled}
                            onClick={() => setEditor(item)}
                          >
                            수정
                          </button>

                          <button
                            className="small-button"
                            disabled={disabled}
                            onClick={() => void fixed.toggle(item)}
                          >
                            {item.active ? "중지" : "재개"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
});

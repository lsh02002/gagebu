import type { Transaction } from "../features/transactions/types";
import { summarize, formatMoney } from "../features/transactions/model";
import { memo, useState } from "react";

interface Props {
  month: string;
  transactions: Transaction[];
  onOpenDay: (date: string) => void;
}

function MonthlyLedger({ month, transactions, onOpenDay }: Props) {
  const [year, monthNumber] = month.split("-").map(Number);
  const [showAll, setShowAll] = useState(false);
  const daysInMonth = new Date(year, monthNumber, 0).getDate();

  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1).filter(
    (day) => {
      if (showAll) return true;

      const date = `${month}-${String(day).padStart(2, "0")}`;

      return transactions.some((t) => t.date === date);
    },
  );

  return (
    <section className="yearly-ledger">
      <div className="ledger-list-controls">
        <span className="muted">{days.length}일 표시</span>

        <div className="filter-group">
          <button
            className={!showAll ? "active" : ""}
            aria-pressed={!showAll}
            onClick={() => setShowAll(false)}
          >
            거래 있는 날
          </button>

          <button
            className={showAll ? "active" : ""}
            aria-pressed={showAll}
            onClick={() => setShowAll(true)}
          >
            모든 날
          </button>
        </div>
      </div>

      {days.length === 0 && (
        <div className="empty">아직 이번 달 거래 내역이 없습니다.</div>
      )}
      {days.map((day) => {
        const date = `${month}-${String(day).padStart(2, "0")}`;
        const items = transactions.filter((t) => t.date === date);
        const totals = summarize(items);
        const weekday = new Date(year, monthNumber - 1, day).toLocaleDateString(
          "ko-KR",
          {
            weekday: "short",
          },
        );

        return (
          <details className="yearly-card" key={date}>
            <summary className="yearly-row">
              <strong>
                {day}일 ({weekday})
              </strong>

              <span className="income">{formatMoney(totals.income)}</span>

              <span className="expense">{formatMoney(totals.expense)}</span>

              <strong>{formatMoney(totals.balance)}</strong>

              <span className="muted">{items.length}건</span>
            </summary>

            <div className="yearly-detail">
              {items.length === 0 ? (
                <p className="muted">거래 내역이 없습니다.</p>
              ) : (
                items.map((item) => (
                  <div className="yearly-transaction" key={item.id}>
                    <span>{item.kind === "INCOME" ? "수입" : "지출"}</span>

                    <span>{item.categoryName}</span>

                    <span>{item.note || "-"}</span>

                    <strong
                      className={item.kind === "INCOME" ? "income" : "expense"}
                    >
                      {item.kind === "INCOME" ? "+" : "-"}
                      {formatMoney(item.amount)}
                    </strong>
                  </div>
                ))
              )}

              <button className="secondary" onClick={() => onOpenDay(date)}>
                일일 가계부 열기
              </button>
            </div>
          </details>
        );
      })}
    </section>
  );
}
export default memo(MonthlyLedger);

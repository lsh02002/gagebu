import type { Transaction } from "../features/transactions/types";
import { summarize, formatMoney } from "../features/transactions/model";
import { memo, useMemo, useState } from "react";

interface Props {
  year: string;
  transactions: Transaction[];
  onOpenMonth: (month: string) => void;
}

function YearlyLedger({ year, transactions, onOpenMonth }: Props) {
  const [showAll, setShowAll] = useState(false);

  const groupedTransactions = useMemo(() => {
    const map = new Map<string, Transaction[]>();

    for (const transaction of transactions) {
      const month = transaction.date.slice(0, 7);

      const items = map.get(month) ?? [];

      items.push(transaction);

      map.set(month, items);
    }

    return map;
  }, [transactions]);

  const months = Array.from({ length: 12 }, (_, i) => i + 1).filter(
    (monthNumber) => {
      if (showAll) return true;

      const month = `${year}-${String(monthNumber).padStart(2, "0")}`;

      return transactions.some((t) => t.date.startsWith(month + "-"));
    },
  );

  return (
    <section className="yearly-ledger">
      <div className="ledger-list-controls">
        <span className="muted">{months.length}개월 표시</span>

        <div className="filter-group">
          <button
            className={!showAll ? "active" : ""}
            aria-pressed={!showAll}
            onClick={() => setShowAll(false)}
          >
            거래 있는 달
          </button>

          <button
            className={showAll ? "active" : ""}
            aria-pressed={showAll}
            onClick={() => setShowAll(true)}
          >
            모든 달
          </button>
        </div>
      </div>

      {months.length === 0 && (
        <div className="empty">아직 올해 거래 내역이 없습니다.</div>
      )}
      {months.map((monthNumber) => {
        const month = `${year}-${String(monthNumber).padStart(2, "0")}`;
        const items = groupedTransactions.get(month) ?? [];
        const totals = summarize(items);

        return (
          <details className="yearly-card" key={month}>
            <summary className="yearly-row">
              <strong>{monthNumber}월</strong>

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
                    <span>{item.date.slice(5)}</span>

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

              <button className="secondary" onClick={() => onOpenMonth(month)}>
                월별 가계부 열기
              </button>
            </div>
          </details>
        );
      })}
    </section>
  );
}
export default memo(YearlyLedger);

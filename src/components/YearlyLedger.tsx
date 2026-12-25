import type { Transaction } from "../features/transactions/types";
import { summarize, formatMoney } from "../features/transactions/model";

interface Props {
  year: string;
  transactions: Transaction[];
  onOpenMonth: (month: string) => void;
}

export default function YearlyLedger({
  year,
  transactions,
  onOpenMonth,
}: Props) {
  return (
    <section className="yearly-ledger">
      {Array.from({ length: 12 }, (_, i) => {
        const month = `${year}-${String(i + 1).padStart(2, "0")}`;

        const items = transactions.filter((t) =>
          t.date.startsWith(month + "-"),
        );

        const totals = summarize(items);

        return (
          <details className="yearly-card" key={month}>
            <summary className="yearly-row">
              <strong>{i + 1}월</strong>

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

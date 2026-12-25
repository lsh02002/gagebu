import { memo, useMemo } from "react";
import type { Transaction } from "../features/transactions/types";
import { formatMoney, summarize } from "../features/transactions/model";

interface Props {
  year: string;
  transactions: Transaction[];
}

function StatisticsLedger({ year, transactions }: Props) {
  // 월별 수입 및 지출 집계
  const monthlyStats = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const month = `${year}-${String(i + 1).padStart(2, "0")}`;

      const items = transactions.filter((t) => t.date.startsWith(month + "-"));

      return {
        month: i + 1,
        ...summarize(items),
      };
    });
  }, [year, transactions]);

  const maxAmount = Math.max(
    1,
    ...monthlyStats.map((item) => Math.max(item.income, item.expense)),
  );

  // 카테고리별 지출 집계
  const categoryMap = new Map<string, number>();

  transactions
    .filter((t) => t.kind === "EXPENSE")
    .forEach((t) => {
      categoryMap.set(
        t.categoryName,
        (categoryMap.get(t.categoryName) ?? 0) + t.amount,
      );
    });

  const categoryStats = useMemo(() => {
    const map = new Map<string, number>();

    for (const transaction of transactions) {
      if (transaction.kind !== "EXPENSE") continue;

      const name = transaction.categoryName;

      map.set(name, (map.get(name) ?? 0) + transaction.amount);
    }

    return Array.from(map.entries())
      .map(([name, amount]) => ({
        name,
        amount,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [transactions]);

  const totalExpense = summarize(transactions).expense;

  const pieColors = [
    "#5b8def",
    "#e5af47",
    "#d96b75",
    "#8b75d7",
    "#47b5c2",
    "#e68c53",
    "#83929b",
  ];

  let cursor = 0;

  const pieSegments = categoryStats.map((item, index) => {
    const percent = totalExpense > 0 ? (item.amount / totalExpense) * 100 : 0;
    const start = cursor;
    cursor += percent;

    return {
      ...item,
      percent,
      color: pieColors[index % pieColors.length],
      start,
      end: index === categoryStats.length - 1 ? 100 : cursor,
    };
  });

  const pieBackground = `conic-gradient(
  ${pieSegments
    .map((item) => `${item.color} ${item.start}% ${item.end}%`)
    .join(", ")}
)`;

  return (
    <div className="statistics-grid">
      {/* 월별 수입 / 지출 */}
      <section className="statistics-card">
        <div className="statistics-heading">
          <h2>월별 수입 및 지출</h2>

          <div className="statistics-legend">
            <span className="income">● 수입</span>
            <span className="expense">● 지출</span>
          </div>
        </div>

        <div className="monthly-chart">
          {monthlyStats.map((item) => (
            <div className="monthly-stat-row" key={item.month}>
              <span className="stat-month">{item.month}월</span>

              <div className="stat-bars">
                <div className="stat-bar-row">
                  <div className="stat-track">
                    <div
                      className="stat-bar income-bar"
                      style={{
                        width: `${(item.income / maxAmount) * 100}%`,
                      }}
                    />
                  </div>

                  <span>{formatMoney(item.income)}</span>
                </div>

                <div className="stat-bar-row">
                  <div className="stat-track">
                    <div
                      className="stat-bar expense-bar"
                      style={{
                        width: `${(item.expense / maxAmount) * 100}%`,
                      }}
                    />
                  </div>

                  <span>{formatMoney(item.expense)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 카테고리별 지출 */}
      <section className="statistics-card">
        <div className="statistics-heading">
          <h2>카테고리별 지출</h2>
        </div>

        {categoryStats.length === 0 ? (
          <div className="empty">지출 내역이 없습니다.</div>
        ) : (
          <>
            {/* 도넛 차트 */}
            <div className="pie-chart-wrapper">
              <div
                className="expense-pie-chart"
                style={{ background: pieBackground }}
                aria-hidden="true"
              >
                <div className="pie-chart-center">
                  <span className="muted">총 지출</span>

                  <strong>{formatMoney(totalExpense)}</strong>
                </div>
              </div>
            </div>

            {/* 카테고리별 범례 */}
            {pieSegments.map((item) => (
              <div className="category-stat" key={item.name}>
                <div className="category-stat-label">
                  <div className="pie-category-name">
                    <span
                      className="pie-color-dot"
                      style={{ background: item.color }}
                    />

                    <strong>{item.name}</strong>
                  </div>

                  <span>{formatMoney(item.amount)}</span>
                </div>

                <div className="stat-track">
                  <div
                    className="stat-bar"
                    style={{
                      width: `${item.percent}%`,
                      background: item.color,
                    }}
                  />
                </div>

                <span className="muted">
                  전체 지출의 {item.percent.toFixed(1)}%
                </span>
              </div>
            ))}
          </>
        )}
      </section>
    </div>
  );
}

export default memo(StatisticsLedger);

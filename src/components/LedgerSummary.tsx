import { memo } from "react";
import { formatMoney } from "../features/transactions/model";
import type { LedgerView } from "../features/transactions/types";

interface Props {
  totals: {
    income: number;
    expense: number;
    balance: number;
  };
  hasData: boolean;
  view: LedgerView;
}

function LedgerSummary({ totals, hasData, view }: Props) {
  const cards = [
    {
      label: "수입",
      value: totals.income,
      className: "income",
      mark: "↗",
    },
    {
      label: "지출",
      value: totals.expense,
      className: "expense",
      mark: "↘",
    },
    {
      label: "순수입",
      value: totals.balance,
      className: totals.balance < 0 ? "expense" : "balance",
      mark: "=",
    },
  ];

  const periodLabels = {
    daily: "일일",
    monthly: "월별",
    yearly: "연별",
    calendar: "달력",
    statistics: "통계",
    categories: "카테고리",
    search: "검색",
    fixed: "고정 지출",
    budget: "예산",
  };

  return (
    <section
      className="summary"
      aria-label={`${periodLabels[view]} 수입과 지출 요약`}
    >
      {cards.map((card) => (
        <article className="summary-card" key={card.label}>
          <div className="summary-label">
            <span>{card.label}</span>

            <span
              className={`summary-icon ${card.className}`}
              aria-hidden="true"
            >
              {card.mark}
            </span>
          </div>

          <strong className={card.className}>
            {hasData ? formatMoney(card.value) : "—"}
          </strong>
        </article>
      ))}
    </section>
  );
}
export default memo(LedgerSummary);

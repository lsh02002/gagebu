import { useEffect, useRef } from "react";
import type { Transaction } from "../features/transactions/types";
import {
  formatMoney,
  summarize,
  monthTitle,
} from "../features/transactions/model";

import LedgerSummary from "./LedgerSummary";

interface Props {
  date: string;
  transactions: Transaction[];
  onClose: () => void;
  onOpenDay: () => void;
}

export default function CalendarDayModal({
  date,
  transactions,
  onClose,
  onOpenDay,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    dialog.showModal();

    return () => {
      dialog.close();
    };
  }, []);

  const totals = summarize(transactions);

  const title = `${monthTitle(date.slice(0, 7))} ${Number(date.slice(8))}일`;

  return (
    <dialog
      ref={dialogRef}
      className="calendar-day-modal"
      aria-labelledby="calendar-day-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="calendar-modal-content">
        <header className="calendar-modal-header">
          <div>
            <p className="eyebrow">일일 가계부</p>
            <h2 id="calendar-day-title">{title}</h2>
          </div>

          <button className="icon-button" aria-label="닫기" onClick={onClose}>
            ×
          </button>
        </header>

        <LedgerSummary totals={totals} hasData={true} view="daily" />

        <div className="calendar-modal-list">
          <h2>거래 내역 · {transactions.length}건</h2>

          {transactions.length === 0 ? (
            <div className="empty">이날의 거래 내역이 없습니다.</div>
          ) : (
            transactions.map((item) => (
              <div className="calendar-modal-transaction" key={item.id}>
                <div>
                  <strong>{item.categoryName}</strong>

                  {item.note && <p className="muted">{item.note}</p>}
                </div>

                <strong
                  className={item.kind === "INCOME" ? "income" : "expense"}
                >
                  {item.kind === "INCOME" ? "+" : "−"}
                  {formatMoney(item.amount)}
                </strong>
              </div>
            ))
          )}
        </div>

        <div className="calendar-modal-actions">
          <button className="secondary" onClick={onClose}>
            닫기
          </button>

          <button className="primary" onClick={onOpenDay}>
            일일 가계부 열기
          </button>
        </div>
      </div>
    </dialog>
  );
}

import type { Transaction } from "../features/transactions/types";
import {
  localDate,
  summarize,
  formatMoney,
} from "../features/transactions/model";
import { memo, useState, useMemo } from "react";
import CalendarDayModal from "./CalendarDayModal";

interface Props {
  month: string;
  transactions: Transaction[];
  onOpenDay: (date: string) => void;
}

const weekdays = ["일", "월", "화", "수", "목", "금", "토"];

function CalendarLedger({ month, transactions, onOpenDay }: Props) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [year, monthNumber] = month.split("-").map(Number);
  const firstDay = new Date(year, monthNumber - 1, 1).getDay();
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const cellCount = Math.ceil((firstDay + daysInMonth) / 7) * 7;
  const today = localDate();

  const groupedTransactions = useMemo(() => {
    const map = new Map<string, Transaction[]>();

    for (const transaction of transactions) {
      const date = transaction.date;

      const items = map.get(date) ?? [];

      items.push(transaction);

      map.set(date, items);
    }

    return map;
  }, [transactions]);

  return (
    <section className="calendar-panel">
      <div className="calendar-grid">
        {weekdays.map((weekday, i) => (
          <div
            key={weekday}
            className={`calendar-weekday ${
              i === 0 ? "sunday" : i === 6 ? "saturday" : ""
            }`}
          >
            {weekday}
          </div>
        ))}

        {Array.from({ length: cellCount }, (_, i) => {
          const day = i - firstDay + 1;

          if (day < 1 || day > daysInMonth) {
            return (
              <div
                key={`empty-${i}`}
                className="calendar-empty"
                aria-hidden="true"
              />
            );
          }

          const date = `${month}-${String(day).padStart(2, "0")}`;
          const items = groupedTransactions.get(date) ?? [];
          const totals = summarize(items);
          const isToday = date === today;

          return (
            <button
              key={date}
              type="button"
              className={`calendar-cell ${isToday ? "calendar-today" : ""}`}
              aria-current={isToday ? "date" : undefined}
              onClick={() => setSelectedDate(date)}
            >
              <span
                className={`calendar-date ${
                  i % 7 === 0 ? "sunday" : i % 7 === 6 ? "saturday" : ""
                }`}
              >
                {day}
              </span>

              {totals.income > 0 && (
                <span className="calendar-income">
                  +{formatMoney(totals.income)}
                </span>
              )}

              {totals.expense > 0 && (
                <span className="calendar-expense">
                  −{formatMoney(totals.expense)}
                </span>
              )}

              {items.length > 0 && (
                <span className="calendar-count">{items.length}건</span>
              )}
            </button>
          );
        })}
      </div>
      {selectedDate && (
        <CalendarDayModal
          key={selectedDate}
          date={selectedDate}
          transactions={transactions.filter((t) => t.date === selectedDate)}
          onClose={() => setSelectedDate(null)}
          onOpenDay={() => {
            setSelectedDate(null);
            onOpenDay(selectedDate);
          }}
        />
      )}
    </section>
  );
}
export default memo(CalendarLedger);

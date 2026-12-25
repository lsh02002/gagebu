import { useEffect, useMemo, useState } from "react";
import TransactionForm from "./components/TransactionForm";
import {
  formatMoney,
  localDate,
  monthTitle,
  shiftMonth,
  summarize,
} from "./features/transactions/model";
import type {
  MonthData,
  Transaction,
  TransactionInput,
  TransactionKind,
} from "./features/transactions/types";
import {
  deleteTransaction,
  getMonth,
  native,
  saveTransaction,
} from "./lib/ledger";
import YearlyLedger from "./components/YearlyLedger";
import { getYear } from "./lib/ledger";
import MonthlyLedger from "./components/MonthlyLedger";

type Filter = "ALL" | TransactionKind;
const filters: { value: Filter; label: string }[] = [
  { value: "ALL", label: "전체" },
  { value: "EXPENSE", label: "지출" },
  { value: "INCOME", label: "수입" },
];
function errorText(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

export default function App() {
  const [month, setMonth] = useState(() => localDate().slice(0, 7));
  const [view, setView] = useState<"daily" | "monthly" | "yearly">("monthly");
  const [selectedDate, setSelectedDate] = useState(localDate());
  const [version, setVersion] = useState(0);
  const [data, setData] = useState<MonthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [editor, setEditor] = useState<"new" | Transaction | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");

  const year = month.slice(0, 4);
  const periodKey = view === "yearly" ? year : month;

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError("");
    setData(null);

    const request =
      periodKey.length === 4 ? getYear(periodKey) : getMonth(periodKey);

    request
      .then((result) => {
        if (!cancelled) {
          setData(result);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError(errorText(e));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [periodKey, version]);

  const transactions = useMemo(() => {
    const list = data?.transactions ?? [];
    return view === "daily"
      ? list.filter((t) => t.date === selectedDate)
      : list;
  }, [data, view, selectedDate]);

  const totals = summarize(transactions);
  const visible = useMemo(
    () => transactions.filter((t) => filter === "ALL" || t.kind === filter),
    [transactions, filter],
  );
  const locked = editor !== null || deleting;

  function selectMonth(next: string) {
    if (next === month || locked || next < "1900-01" || next > "9999-12")
      return;
    setData(null);
    setLoading(true);
    setMonth(next);
    setConfirmId(null);
    setNotice("");
  }

  function selectDay(nextDate: string) {
    if (locked || nextDate < "1900-01-01" || nextDate > "9999-12-31") return;

    setSelectedDate(nextDate);
    setConfirmId(null);
    setNotice("");

    // 월이 바뀌면 해당 월의 데이터를 조회
    selectMonth(nextDate.slice(0, 7));
  }

  function moveDay(delta: number) {
    const [year, month, day] = selectedDate.split("-").map(Number);

    const date = new Date(year, month - 1, day + delta);

    selectDay(localDate(date));
  }

  function moveYear(delta: number) {
    const nextYear = Number(year) + delta;

    if (nextYear < 1900 || nextYear > 9999) return;

    selectMonth(`${nextYear}-01`);
  }

  async function save(input: TransactionInput, id?: number) {
    await saveTransaction(input, id);
    setSelectedDate(input.date);
    setEditor(null);
    setFilter("ALL");
    setNotice(id === undefined ? "거래를 추가했어요." : "거래를 수정했어요.");
    setData(null);
    setLoading(true);
    setMonth(input.date.slice(0, 7));
    setVersion((v) => v + 1);
  }

  async function remove(id: number) {
    setDeleting(true);
    setError("");
    setNotice("");
    try {
      await deleteTransaction(id);
      setConfirmId(null);
      setNotice("거래를 삭제했어요.");
      setData(null);
      setLoading(true);
      setVersion((v) => v + 1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setDeleting(false);
    }
  }

  function changeView(next: "daily" | "monthly" | "yearly") {
    if (next === view || locked) return;

    if (view === "yearly" || next === "yearly") {
      setData(null);
      setLoading(true);
    }

    // 기존 일일 가계부 날짜 설정 로직 유지
    if (next === "daily") {
      const today = localDate();

      setSelectedDate(today.startsWith(month + "-") ? today : month + "-01");
    }

    setView(next);
    setFilter("ALL");
    setConfirmId(null);
    setNotice("");
  }

  const periodTitle =
    view === "yearly"
      ? `${year}년`
      : view === "daily"
        ? `${monthTitle(selectedDate.slice(0, 7))} ${Number(selectedDate.slice(8))}일`
        : monthTitle(month);

  return (
    <div className="shell">
      <aside className="sidebar" aria-label="가계부 메뉴">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true">
            <span>₩</span>
          </span>
          <div>
            <strong>가계부</strong>
            <small>나의 생활 기록</small>
          </div>
        </div>
        <nav className="sidebar-nav">
          <button
            className={`nav-item ${view === "daily" ? "active" : ""}`}
            disabled={locked}
            onClick={() => changeView("daily")}
          >
            <span>☷</span>
            일일 가계부
          </button>

          <button
            className={`nav-item ${view === "monthly" ? "active" : ""}`}
            disabled={locked}
            onClick={() => changeView("monthly")}
          >
            <span>▦</span>
            월별 가계부
          </button>

          <button
            className={`nav-item ${view === "yearly" ? "active" : ""}`}
            disabled={locked}
            onClick={() => changeView("yearly")}
          >
            <span>▥</span>
            연별 가계부
          </button>
        </nav>
        <div className="sidebar-footer">
          <span className="status-dot" />{" "}
          {native ? "내 PC에 저장" : "브라우저 미리보기"}
          <small>{native ? "SQLite · 오프라인" : "새로고침 시 초기화"}</small>
        </div>
      </aside>
      <main className="main">
        <header className="page-header">
          <div>
            <p className="eyebrow">
              {view === "daily" ? "일일 가계부" : "월별 가계부"}
            </p>

            <h1>{periodTitle}</h1>
          </div>
          <button
            className="primary add-button"
            disabled={loading || !data || locked}
            onClick={() => {
              setConfirmId(null);
              setEditor("new");
            }}
          >
            ＋ 거래 추가
          </button>
        </header>
        {!native && (
          <div className="preview-banner">
            UI 미리보기 모드입니다. 입력한 내역은 새로고침하면 사라집니다. 실제
            SQLite 저장은 Tauri 앱에서 실행하세요.
          </div>
        )}
        <div className="month-controls">
          <div className="button-group">
            <button
              className="icon-button"
              disabled={locked}
              onClick={() =>
                view === "yearly"
                  ? moveYear(-1)
                  : view === "daily"
                    ? moveDay(-1)
                    : selectMonth(shiftMonth(month, -1))
              }
            >
              ‹
            </button>

            <span className="month-label">{periodTitle}</span>

            <button
              className="icon-button"
              disabled={locked}
              onClick={() =>
                view === "yearly"
                  ? moveYear(1)
                  : view === "daily"
                    ? moveDay(1)
                    : selectMonth(shiftMonth(month, 1))
              }
            >
              ›
            </button>
          </div>

          <button
            className="secondary today-button"
            disabled={locked}
            onClick={() =>
              view === "daily"
                ? selectDay(localDate())
                : selectMonth(localDate().slice(0, 7))
            }
          >
            {view === "daily" ? "오늘" : "이번 달"}
          </button>
        </div>
        <section className="summary" aria-label="월별 수입과 지출 요약">
          {[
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
          ].map((card) => (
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
                {data ? formatMoney(card.value) : "—"}
              </strong>
            </article>
          ))}
        </section>
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        {error && (
          <div className="error global-error" role="alert">
            <span>{error}</span>
            {!data && (
              <button
                className="secondary"
                onClick={() => {
                  setLoading(true);
                  setVersion((v) => v + 1);
                }}
              >
                다시 시도
              </button>
            )}
          </div>
        )}
        <div className="work-area">
          {view === "yearly" ? (
            loading ? (
              <div className="empty">불러오는 중...</div>
            ) : data ? (
              <YearlyLedger
                year={year}
                transactions={transactions}
                onOpenMonth={(selectedMonth) => {
                  changeView("monthly");
                  selectMonth(selectedMonth);
                }}
              />
            ) : null
          ) : view === "monthly" ? (
            loading ? (
              <div className="empty">불러오는 중...</div>
            ) : data ? (
              <MonthlyLedger
                month={month}
                transactions={transactions}
                onOpenDay={(date) => {
                  changeView("daily");
                  selectDay(date);
                }}
              />
            ) : null
          ) : (
            <section className="transaction-panel">
              <div className="section-heading list-heading">
                <div>
                  <h2 id="list-title">거래 내역</h2>
                  <p className="muted">{data ? `${visible.length}건` : "—"}</p>
                </div>
                <div className="filter-group" aria-label="거래 유형 필터">
                  {filters.map((f) => (
                    <button
                      key={f.value}
                      aria-pressed={filter === f.value}
                      className={filter === f.value ? "active" : ""}
                      onClick={() => setFilter(f.value)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
              {loading ? (
                <div className="empty" role="status">
                  불러오는 중…
                </div>
              ) : !data ? (
                <div className="empty">거래 내역을 불러올 수 없습니다.</div>
              ) : visible.length === 0 ? (
                <div className="empty">
                  <span className="empty-icon" aria-hidden="true">
                    ▤
                  </span>
                  <strong>
                    {transactions.length
                      ? "해당 유형의 거래가 없어요"
                      : "아직 거래가 없어요"}
                  </strong>
                  <p>
                    {transactions.length
                      ? "다른 유형의 거래를 확인해 보세요."
                      : "이달의 첫 거래를 기록해 보세요."}
                  </p>
                  {!transactions.length && (
                    <button
                      className="secondary"
                      disabled={locked}
                      onClick={() => setEditor("new")}
                    >
                      ＋ 거래 추가
                    </button>
                  )}
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>날짜</th>
                        <th>분류 / 내용</th>
                        <th className="money-cell">금액</th>
                        <th className="actions-cell">관리</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map((t) => (
                        <tr key={t.id}>
                          <td className="date-cell">
                            {t.date.slice(5).replace("-", ".")}
                          </td>
                          <td>
                            <span className="category-name">
                              {t.categoryName}
                            </span>
                            {t.note && (
                              <span className="transaction-note">{t.note}</span>
                            )}
                          </td>
                          <td
                            className={`money-cell ${t.kind === "INCOME" ? "income" : "expense"}`}
                          >
                            {t.kind === "INCOME" ? "+" : "−"}
                            {formatMoney(t.amount)}
                          </td>
                          <td className="actions-cell">
                            {confirmId === t.id ? (
                              <div className="row-actions">
                                <button
                                  className="danger small-button"
                                  disabled={deleting || editor !== null}
                                  onClick={() => void remove(t.id)}
                                >
                                  삭제 확인
                                </button>
                                <button
                                  className="small-button"
                                  disabled={deleting}
                                  onClick={() => setConfirmId(null)}
                                >
                                  취소
                                </button>
                              </div>
                            ) : (
                              <div className="row-actions">
                                <button
                                  className="small-button"
                                  disabled={locked}
                                  onClick={() => {
                                    setConfirmId(null);
                                    setEditor(t);
                                  }}
                                >
                                  수정
                                </button>
                                <button
                                  className="small-button"
                                  disabled={locked}
                                  onClick={() => setConfirmId(t.id)}
                                >
                                  삭제
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
          {editor && data && (
            <TransactionForm
              key={editor === "new" ? "new" : editor.id}
              categories={data.categories}
              existing={editor === "new" ? undefined : editor}
              initialDate={
                view === "daily"
                  ? selectedDate
                  : month === localDate().slice(0, 7)
                    ? localDate()
                    : month + "-01"
              }
              onSave={save}
              onClose={() => setEditor(null)}
            />
          )}
        </div>
      </main>
    </div>
  );
}

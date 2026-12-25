import type {
  Transaction,
  TransactionKind,
} from "../features/transactions/types";
import { formatMoney } from "../features/transactions/model";

type Filter = "ALL" | TransactionKind;

const filters: { value: Filter; label: string }[] = [
  { value: "ALL", label: "전체" },
  { value: "EXPENSE", label: "지출" },
  { value: "INCOME", label: "수입" },
];

interface Props {
  transactions: Transaction[];
  loading: boolean;
  hasData: boolean;
  filter: Filter;
  locked: boolean;
  deleting: boolean;
  confirmId: number | null;
  onFilterChange: (filter: Filter) => void;
  onConfirmChange: (id: number | null) => void;
  onAdd: () => void;
  onEdit: (transaction: Transaction) => void;
  onDelete: (id: number) => Promise<void>;
}

export default function DailyLedger({
  transactions,
  loading,
  hasData,
  filter,
  locked,
  deleting,
  confirmId,
  onFilterChange,
  onConfirmChange,
  onAdd,
  onEdit,
  onDelete,
}: Props) {
  const visible = transactions.filter(
    (t) => filter === "ALL" || t.kind === filter,
  );

  return (
    <section className="transaction-panel" aria-labelledby="list-title">
      <div className="section-heading list-heading">
        <div>
          <h2 id="list-title">거래 내역</h2>

          <p className="muted">{hasData ? `${visible.length}건` : "—"}</p>
        </div>

        <div className="filter-group" aria-label="거래 유형 필터">
          {filters.map((f) => (
            <button
              key={f.value}
              aria-pressed={filter === f.value}
              className={filter === f.value ? "active" : ""}
              onClick={() => onFilterChange(f.value)}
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
      ) : !hasData ? (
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
              : "이날의 첫 거래를 기록해 보세요."}
          </p>

          {!transactions.length && (
            <button className="secondary" disabled={locked} onClick={onAdd}>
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
                    <span className="category-name">{t.categoryName}</span>

                    {t.note && (
                      <span className="transaction-note">{t.note}</span>
                    )}
                  </td>

                  <td
                    className={`money-cell ${
                      t.kind === "INCOME" ? "income" : "expense"
                    }`}
                  >
                    {t.kind === "INCOME" ? "+" : "−"}
                    {formatMoney(t.amount)}
                  </td>

                  <td className="actions-cell">
                    {confirmId === t.id ? (
                      <div className="row-actions">
                        <button
                          className="danger small-button"
                          disabled={locked}
                          onClick={() => void onDelete(t.id)}
                        >
                          삭제 확인
                        </button>

                        <button
                          className="small-button"
                          disabled={deleting}
                          onClick={() => onConfirmChange(null)}
                        >
                          취소
                        </button>
                      </div>
                    ) : (
                      <div className="row-actions">
                        <button
                          className="small-button"
                          disabled={locked}
                          onClick={() => onEdit(t)}
                        >
                          수정
                        </button>

                        <button
                          className="small-button"
                          disabled={locked}
                          onClick={() => onConfirmChange(t.id)}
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
  );
}

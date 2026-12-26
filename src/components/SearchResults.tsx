import { memo, useState } from "react";
import { formatMoney } from "../features/transactions/model";
import type { SearchResult, Transaction } from "../features/transactions/types";

interface Props {
  data: SearchResult;
  page: number;
  totalPages: number;
  locked: boolean;
  canEdit: boolean;
  onMovePage: (delta: number) => void;
  onEdit: (transaction: Transaction) => void;
  onDelete: (id: number) => Promise<void>;
}

export default memo(function SearchResults({
  data,
  page,
  totalPages,
  locked,
  canEdit,
  onMovePage,
  onEdit,
  onDelete,
}: Props) {
  const [confirmId, setConfirmId] = useState<number | null>(null);

  return (
    <section className="transaction-panel">
      <div className="search-summary">
        <article>
          <span>검색 건수</span>
          <strong>{data.totalCount.toLocaleString()}건</strong>
        </article>

        <article>
          <span>수입 합계</span>
          <strong className="income">{formatMoney(data.income)}</strong>
        </article>

        <article>
          <span>지출 합계</span>
          <strong className="expense">{formatMoney(data.expense)}</strong>
        </article>

        <article>
          <span>순수입</span>
          <strong>{formatMoney(data.income - data.expense)}</strong>
        </article>
      </div>

      {data.transactions.length === 0 ? (
        <div className="empty">검색된 거래가 없습니다.</div>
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
              {data.transactions.map((t) => (
                <tr key={t.id}>
                  <td className="date-cell">{t.date}</td>

                  <td>
                    <span className="category-name">{t.categoryName}</span>

                    <span className="transaction-note">{t.note}</span>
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
                    <div className="row-actions">
                      {confirmId === t.id ? (
                        <>
                          <button
                            className="danger small-button"
                            disabled={locked}
                            onClick={async () => {
                              await onDelete(t.id);
                              setConfirmId(null);
                            }}
                          >
                            삭제 확인
                          </button>

                          <button
                            className="small-button"
                            disabled={locked}
                            onClick={() => setConfirmId(null)}
                          >
                            취소
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            className="small-button"
                            disabled={locked || !canEdit}
                            onClick={() => {
                              setConfirmId(null);
                              onEdit(t);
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
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="search-pagination">
        <button
          className="secondary"
          disabled={locked || page === 0}
          onClick={() => onMovePage(-1)}
        >
          이전
        </button>

        <span>
          {page + 1} / {totalPages}
        </span>

        <button
          className="secondary"
          disabled={locked || page + 1 >= totalPages}
          onClick={() => onMovePage(1)}
        >
          다음
        </button>
      </div>
    </section>
  );
});

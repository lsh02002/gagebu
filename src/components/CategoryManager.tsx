import { useState, type FormEvent } from "react";

import type { Category, TransactionKind } from "../features/transactions/types";

interface Props {
  categories: Category[];
  loading: boolean;
  locked: boolean;
  onAdd: (name: string, kind: TransactionKind) => Promise<boolean>;
  onEdit: (id: number, name: string) => Promise<boolean>;
  onDelete: (id: number) => Promise<boolean>;
}

export default function CategoryManager({
  categories,
  loading,
  locked,
  onAdd,
  onEdit,
  onDelete,
}: Props) {
  const [kind, setKind] = useState<TransactionKind>("EXPENSE");

  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);

  const [confirmId, setConfirmId] = useState<number | null>(null);

  const items = categories.filter((category) => category.kind === kind);

  function resetForm() {
    setName("");
    setEditingId(null);
    setConfirmId(null);
  }

  function changeKind(next: TransactionKind) {
    setKind(next);
    resetForm();
  }

  async function submit(e: FormEvent) {
    e.preventDefault();

    if (locked || !name.trim()) return;

    const success =
      editingId === null
        ? await onAdd(name, kind)
        : await onEdit(editingId, name);

    if (success) {
      resetForm();
    }
  }

  return (
    <section className="category-manager">
      <div className="section-heading">
        <h2>카테고리 목록</h2>

        <div className="filter-group">
          <button
            className={kind === "EXPENSE" ? "active" : ""}
            disabled={locked}
            onClick={() => changeKind("EXPENSE")}
          >
            지출
          </button>

          <button
            className={kind === "INCOME" ? "active" : ""}
            disabled={locked}
            onClick={() => changeKind("INCOME")}
          >
            수입
          </button>
        </div>
      </div>

      <form className="category-form" onSubmit={submit}>
        <input
          type="text"
          value={name}
          maxLength={30}
          disabled={locked}
          placeholder="카테고리 이름"
          onChange={(e) => setName(e.target.value)}
          required
        />

        <button
          type="submit"
          className="primary"
          disabled={locked || !name.trim()}
        >
          {editingId === null ? "추가" : "수정"}
        </button>

        {editingId !== null && (
          <button
            type="button"
            className="secondary"
            disabled={locked}
            onClick={resetForm}
          >
            취소
          </button>
        )}
      </form>

      <div className="category-list">
        {loading ? (
          <div className="empty">불러오는 중...</div>
        ) : items.length === 0 ? (
          <div className="empty">카테고리가 없습니다.</div>
        ) : (
          items.map((item) => (
            <div className="category-row" key={item.id}>
              <strong>{item.name}</strong>

              <div className="row-actions">
                {confirmId === item.id ? (
                  <>
                    <button
                      className="small-button danger"
                      disabled={locked}
                      onClick={async () => {
                        if (await onDelete(item.id)) {
                          resetForm();
                        }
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
                      disabled={locked}
                      onClick={() => {
                        setEditingId(item.id);
                        setName(item.name);
                        setConfirmId(null);
                      }}
                    >
                      수정
                    </button>

                    <button
                      className="small-button"
                      disabled={locked}
                      onClick={() => setConfirmId(item.id)}
                    >
                      삭제
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

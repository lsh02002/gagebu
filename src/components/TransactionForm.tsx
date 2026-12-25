import { useState, useEffect, useRef, type FormEvent } from "react";
import type {
  Category,
  Transaction,
  TransactionInput,
  TransactionKind,
} from "../features/transactions/types";
import {
  MAX_AMOUNT,
  NOTE_LIMIT,
  validateInput,
} from "../features/transactions/model";

interface Props {
  categories: Category[];
  existing?: Transaction;
  initialDate: string;
  onSave: (input: TransactionInput, id?: number) => Promise<void>;
  onClose: () => void;
}

export default function TransactionForm({
  categories,
  existing,
  initialDate,
  onSave,
  onClose,
}: Props) {
  const [kind, setKind] = useState<TransactionKind>(
    existing?.kind ?? "EXPENSE",
  );
  const [date, setDate] = useState(existing?.date ?? initialDate);
  const [amount, setAmount] = useState(existing ? String(existing.amount) : "");
  const [categoryId, setCategoryId] = useState(
    existing?.categoryId ?? categories.find((c) => c.kind === kind)?.id ?? 0,
  );
  const [note, setNote] = useState(existing?.note ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    dialog.showModal();

    return () => {
      dialog.close();
    };
  }, []);

  function changeKind(next: TransactionKind) {
    setKind(next);
    setCategoryId(categories.find((c) => c.kind === next)?.id ?? 0);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const input = {
      kind,
      date,
      categoryId,
      amount: Number(amount),
      note: note.trim(),
    };
    const validation = validateInput(input);
    if (validation) {
      setError(validation);
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave(input, existing?.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="editor transaction-modal"
      aria-labelledby="form-title"
      onCancel={(e) => {
        e.preventDefault();

        if (!saving) {
          onClose();
        }
      }}
    >
      <div className="section-heading">
        <h2 id="form-title">{existing ? "거래 수정" : "거래 추가"}</h2>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          disabled={saving}
          aria-label="편집 닫기"
        >
          ×
        </button>
      </div>
      <form onSubmit={submit}>
        <fieldset disabled={saving} className="form-fields">
          <legend className="sr-only">거래 정보</legend>
          <div className="type-switch">
            <button
              type="button"
              aria-pressed={kind === "EXPENSE"}
              className={kind === "EXPENSE" ? "chosen expense-choice" : ""}
              onClick={() => changeKind("EXPENSE")}
            >
              지출
            </button>
            <button
              type="button"
              aria-pressed={kind === "INCOME"}
              className={kind === "INCOME" ? "chosen income-choice" : ""}
              onClick={() => changeKind("INCOME")}
            >
              수입
            </button>
          </div>
          <label>
            금액
            <div className="amount-field">
              <input
                autoFocus
                type="number"
                min="1"
                max={MAX_AMOUNT}
                step="1"
                placeholder="0"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <span>원</span>
            </div>
          </label>
          <label>
            날짜
            <input
              type="date"
              min="1900-01-01"
              max="9999-12-31"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label>
            분류
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(Number(e.target.value))}
            >
              {categories
                .filter((c) => c.kind === kind)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            내용 <span className="muted">(선택)</span>
            <textarea
              rows={3}
              maxLength={NOTE_LIMIT}
              placeholder="어디에 사용했나요?"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
        </fieldset>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button
            type="button"
            className="secondary"
            disabled={saving}
            onClick={onClose}
          >
            취소
          </button>
          <button className="primary" type="submit" disabled={saving}>
            {saving ? "저장 중…" : "저장하기"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

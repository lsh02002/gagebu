import { useEffect, useRef, useState } from "react";
import { formatMoney } from "../features/transactions/model";
import type { BudgetItem } from "../features/transactions/types";

interface Props {
  month: string;
  item: BudgetItem;
  locked: boolean;
  error?: string;
  onSave: (amount: number | null) => Promise<void>;
  onClose: () => void;
}

export default function BudgetForm({
  month,
  item,
  locked,
  error,
  onSave,
  onClose,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [amount, setAmount] = useState(item.amount?.toString() ?? "");

  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    dialog.showModal();

    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="fixed-expense-dialog"
      aria-labelledby="budget-dialog-title"
      onCancel={(e) => {
        e.preventDefault();

        if (!locked) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !locked) {
          onClose();
        }
      }}
    >
      <form
        className="fixed-expense-form"
        onSubmit={(e) => {
          e.preventDefault();

          const value = Number(amount);

          if (
            locked ||
            !Number.isSafeInteger(value) ||
            value < 1 ||
            value > 999999999999
          )
            return;

          void onSave(value);
        }}
      >
        <header className="fixed-dialog-header">
          <h2 id="budget-dialog-title">예산 설정</h2>

          <button
            type="button"
            className="icon-button"
            aria-label="닫기"
            disabled={locked}
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <div className="budget-form-info">
          <strong>{item.categoryName}</strong>

          <span className="muted">{month}</span>

          <span>현재 사용 금액: {formatMoney(item.spent)}</span>
        </div>

        <fieldset disabled={locked} className="fixed-fields">
          <label className="fixed-full-width">
            월 예산
            <input
              autoFocus
              required
              type="number"
              min={1}
              max={999999999999}
              step={1}
              value={amount}
              placeholder="예산 금액 입력"
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
        </fieldset>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <footer className="fixed-dialog-footer">
          {item.amount !== null && (
            <button
              type="button"
              className="danger"
              disabled={locked}
              onClick={() => {
                if (confirmRemove) {
                  void onSave(null);
                } else {
                  setConfirmRemove(true);
                }
              }}
            >
              {confirmRemove ? "해제 확인" : "예산 해제"}
            </button>
          )}

          <button
            type="button"
            className="secondary"
            disabled={locked}
            onClick={onClose}
          >
            취소
          </button>

          <button type="submit" className="primary" disabled={locked}>
            {locked ? "저장 중..." : "저장"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

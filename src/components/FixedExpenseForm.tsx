import { useEffect, useRef, useState } from "react";
import type {
  Category,
  FixedExpense,
  FixedExpenseInput,
} from "../features/transactions/types";

interface Props {
  month: string;
  categories: Category[];
  existing?: FixedExpense;
  locked: boolean;
  onSave: (input: FixedExpenseInput) => Promise<void>;
  onClose: () => void;
}

export default function FixedExpenseForm({
  month,
  categories,
  existing,
  locked,
  onSave,
  onClose,
}: Props) {
  const expenseCategories = categories.filter((c) => c.kind === "EXPENSE");

  const [input, setInput] = useState<FixedExpenseInput>({
    name: existing?.name ?? "",
    categoryId: existing?.categoryId ?? expenseCategories[0]?.id ?? 0,
    amount: existing?.amount ?? 0,
    dayOfMonth: existing?.dayOfMonth ?? 1,
    startMonth: existing?.startMonth ?? month,
    active: existing?.active ?? true,
  });

  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    dialog.showModal();

    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  function update<K extends keyof FixedExpenseInput>(
    key: K,
    value: FixedExpenseInput[K],
  ) {
    setInput((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  return (
    <dialog
      ref={dialogRef}
      className="fixed-expense-dialog"
      aria-labelledby="fixed-dialog-title"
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
          if (!locked) void onSave(input);
        }}
      >
        <header className="fixed-dialog-header">
          <h2 id="fixed-dialog-title">
            {existing ? "고정 지출 수정" : "고정 지출 추가"}
          </h2>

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

        <fieldset disabled={locked} className="fixed-fields">
          <label className="fixed-full-width">
            이름
            <input
              required
              autoFocus
              maxLength={60}
              placeholder="월세, 통신비, 보험료 등"
              value={input.name}
              onChange={(e) => update("name", e.target.value)}
            />
          </label>

          <label>
            카테고리
            <select
              required
              value={input.categoryId}
              onChange={(e) => update("categoryId", Number(e.target.value))}
            >
              <option value={0} disabled>
                카테고리 선택
              </option>

              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            금액
            <input
              required
              type="number"
              min={1}
              max={999999999999}
              value={input.amount || ""}
              onChange={(e) => update("amount", Number(e.target.value))}
            />
          </label>

          <label>
            매월 결제일
            <select
              value={input.dayOfMonth}
              onChange={(e) => update("dayOfMonth", Number(e.target.value))}
            >
              {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                <option key={day} value={day}>
                  매월 {day}일
                </option>
              ))}
            </select>
          </label>

          <label>
            시작 월
            <input
              required
              type="month"
              min="1900-01"
              max="9999-12"
              value={input.startMonth}
              onChange={(e) => update("startMonth", e.target.value)}
            />
          </label>
        </fieldset>

        <footer className="fixed-dialog-footer">
          <button
            type="button"
            className="secondary"
            disabled={locked}
            onClick={onClose}
          >
            취소
          </button>

          <button
            type="submit"
            className="primary"
            disabled={locked || !input.categoryId}
          >
            {locked ? "저장 중..." : "저장"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

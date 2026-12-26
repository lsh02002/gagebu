import type { LedgerView } from "../features/transactions/types";

interface Props {
  view: LedgerView;
  periodTitle: string;
  native: boolean;
  locked: boolean;
  canAdd: boolean;
  onAdd: () => void;
  onMove: (delta: -1 | 1) => void;
  onCurrent: () => void;
}

const titles = {
  daily: "일일 가계부",
  monthly: "월별 가계부",
  yearly: "연별 가계부",
  calendar: "달력 가계부",
  statistics: "통계",
  categories: "카테고리 관리",
  search: "검색",
  fixed: "고정지출 관리",
  budget: "예산 관리"
};

const currentLabels = {
  daily: "오늘",
  monthly: "이번 달",
  yearly: "올해",
  calendar: "이번 달",
  statistics: "올해",
  categories: "",
  search: "",
  fixed: "",
  budget: ""
};

export default function LedgerHeader({
  view,
  periodTitle,
  native,
  locked,
  canAdd,
  onAdd,
  onMove,
  onCurrent,
}: Props) {
  const isCategories = view === "categories";

  return (
    <>
      <header className="page-header">
        <div>
          {!isCategories && <p className="eyebrow">{titles[view]}</p>}
          <h1>{isCategories ? "카테고리 관리" : periodTitle}</h1>
        </div>
        {!isCategories && (
          <button
            className="primary add-button"
            disabled={!canAdd || locked}
            onClick={onAdd}
          >
            ＋ 거래 추가
          </button>
        )}
      </header>

      {!native && (
        <div className="preview-banner">
          UI 미리보기 모드입니다. 입력한 내역은 새로고침하면 사라집니다. 실제
          SQLite 저장은 Tauri 앱에서 실행하세요.
        </div>
      )}

      {!isCategories && (
        <div className="month-controls">
          <div className="button-group">
            <button
              className="icon-button"
              aria-label="이전 기간"
              disabled={locked}
              onClick={() => onMove(-1)}
            >
              ‹
            </button>

            <span className="month-label">{periodTitle}</span>

            <button
              className="icon-button"
              aria-label="다음 기간"
              disabled={locked}
              onClick={() => onMove(1)}
            >
              ›
            </button>
          </div>

          <button
            className="secondary today-button"
            disabled={locked}
            onClick={onCurrent}
          >
            {currentLabels[view]}
          </button>
        </div>
      )}
    </>
  );
}

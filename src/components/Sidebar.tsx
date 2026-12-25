import type { LedgerView } from "../features/transactions/types";

interface Props {
  view: LedgerView;
  locked: boolean;
  native: boolean;
  onChangeView: (view: LedgerView) => void;
}

const menus: {
  view: LedgerView;
  icon: string;
  label: string;
}[] = [
  { view: "daily", icon: "☷", label: "일일 가계부" },
  { view: "monthly", icon: "▦", label: "월별 가계부" },
  { view: "yearly", icon: "▥", label: "연별 가계부" },
];

export default function Sidebar({ view, locked, native, onChangeView }: Props) {
  return (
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
        {menus.map((menu) => (
          <button
            key={menu.view}
            className={`nav-item ${view === menu.view ? "active" : ""}`}
            aria-current={view === menu.view ? "page" : undefined}
            disabled={locked}
            onClick={() => onChangeView(menu.view)}
          >
            <span aria-hidden="true">{menu.icon}</span>
            {menu.label}
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <span className="status-dot" />

        {native ? "내 PC에 저장" : "브라우저 미리보기"}

        <small>{native ? "SQLite · 오프라인" : "새로고침 시 초기화"}</small>
      </div>
    </aside>
  );
}

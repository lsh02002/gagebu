import { memo, useEffect, useRef, useState } from "react";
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
  { view: "calendar", icon: "▦", label: "달력 가계부" },
  { view: "statistics", icon: "▧", label: "통계" },
  { view: "categories", icon: "☷", label: "카테고리 관리" },
  { view: "search", icon: "🔍", label: "거래 검색" },
  { view: "fixed", icon: "💰", label: "고정 지출" },
  { view: "budget", icon: "📊", label: "예산 관리" }
];

function Sidebar({ view, locked, native, onChangeView }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const drawerRef = useRef<HTMLDialogElement>(null);

  function openMenu() {
    drawerRef.current?.showModal();
    setMenuOpen(true);
  }

  function closeMenu() {
    drawerRef.current?.close();
    setMenuOpen(false);
  }

  function selectMenu(next: LedgerView) {
    onChangeView(next);
    closeMenu();
  }

  // 넓은 화면으로 전환하면 드로어 자동 닫기
  useEffect(() => {
    const media = window.matchMedia("(max-width: 850px)");

    function handleResize() {
      if (!media.matches) {
        drawerRef.current?.close();
        setMenuOpen(false);
      }
    }

    media.addEventListener("change", handleResize);

    return () => {
      media.removeEventListener("change", handleResize);
    };
  }, []);

  const brand = (
    <div className="brand">
      <span className="brand-icon" aria-hidden="true">
        ₩
      </span>

      <div>
        <strong>가계부</strong>
        <small>나의 생활 기록</small>
      </div>
    </div>
  );

  const menuItems = menus.map((menu) => (
    <button
      key={menu.view}
      className={`nav-item ${view === menu.view ? "active" : ""}`}
      aria-current={view === menu.view ? "page" : undefined}
      disabled={locked}
      onClick={() => selectMenu(menu.view)}
    >
      <span aria-hidden="true">{menu.icon}</span>
      {menu.label}
    </button>
  ));

  const footer = (
    <div className="sidebar-footer">
      <span className="status-dot" />

      {native ? "내 PC에 저장" : "브라우저 미리보기"}

      <small>{native ? "SQLite · 오프라인" : "새로고침 시 초기화"}</small>
    </div>
  );

  return (
    <>
      {/* 기존 데스크톱 사이드바 / 모바일 헤더 */}
      <aside className="sidebar" aria-label="가계부 메뉴">
        {brand}

        <button
          type="button"
          className="hamburger-toggle"
          aria-label="메뉴 열기"
          aria-expanded={menuOpen}
          aria-controls="sidebar-drawer"
          onClick={openMenu}
        >
          <span />
          <span />
          <span />
        </button>

        <nav className="sidebar-nav">{menuItems}</nav>

        {footer}
      </aside>

      {/* 모바일 슬라이드 메뉴 */}
      <dialog
        ref={drawerRef}
        id="sidebar-drawer"
        className="sidebar-drawer"
        aria-label="가계부 메뉴"
        onClose={() => setMenuOpen(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            closeMenu();
          }
        }}
      >
        <div className="drawer-content">
          <div className="drawer-header">
            {brand}

            <button
              className="icon-button"
              aria-label="메뉴 닫기"
              onClick={closeMenu}
            >
              ×
            </button>
          </div>

          <nav className="sidebar-nav">{menuItems}</nav>

          {footer}
        </div>
      </dialog>
    </>
  );
}
export default memo(Sidebar);

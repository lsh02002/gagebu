import TransactionForm from "./components/dialogs/TransactionForm";
import YearlyLedger from "./components/ledgers/YearlyLedger";
import MonthlyLedger from "./components/ledgers/MonthlyLedger";
import DailyLedger from "./components/ledgers/DailyLedger";
import Sidebar from "./components/sections/Sidebar";
import LedgerSummary from "./components/sections/LedgerSummary";
import LedgerHeader from "./components/sections/LedgerHeader";

import { useLedger } from "./components/hooks/useLedger";
import { native } from "./components/libs/ledger";
import LedgerFeedback from "./components/sections/LedgerFeedback";
import CalendarLedger from "./components/ledgers/CalendarLedger";
import StatisticsLedger from "./components/ledgers/StatisticsLedger";
import BackupControls from "./components/sections/BackupControls";
import CategoryManager from "./components/ledgers/CategoryManager";
import TransactionSearchManager from "./components/ledgers/TransactionSearchManager";
import FixedExpenseManager from "./components/ledgers/FixedExpenseManager";
import BudgetManager from "./components/ledgers/BudgetManager";

export default function App() {
  const ledger = useLedger();

  return (
    <div className="shell">
      <Sidebar
        view={ledger.view}
        locked={ledger.locked}
        native={native}
        onChangeView={ledger.changeView}
      />

      <main className="main">
        {ledger.view !== "search" &&
          ledger.view !== "fixed" &&
          ledger.view !== "budget" && (
            <LedgerHeader
              view={ledger.view}
              periodTitle={ledger.periodTitle}
              native={native}
              locked={ledger.locked}
              canAdd={!ledger.loading && ledger.data !== null}
              onAdd={ledger.add}
              onMove={ledger.movePeriod}
              onCurrent={ledger.goToCurrentPeriod}
            />
          )}

        {ledger.view !== "categories" &&
          ledger.view !== "search" &&
          ledger.view !== "fixed" &&
          ledger.view !== "budget" &&
          native && (
            <BackupControls
              locked={ledger.locked}
              onBackup={ledger.backup}
              onRestore={ledger.restore}
            />
          )}

        {ledger.view !== "categories" &&
          ledger.view !== "search" &&
          ledger.view !== "fixed" &&
          ledger.view !== "budget" && (
            <LedgerSummary
              totals={ledger.totals}
              hasData={ledger.data !== null}
              view={ledger.view}
            />
          )}

        <LedgerFeedback
          notice={ledger.notice}
          error={ledger.error}
          hasData={ledger.data !== null}
          onRetry={ledger.retry}
        />

        <div className="work-area">
          {ledger.view === "yearly" ? (
            ledger.loading ? (
              <div className="empty">불러오는 중...</div>
            ) : ledger.data ? (
              <YearlyLedger
                year={ledger.year}
                transactions={ledger.transactions}
                onOpenMonth={ledger.openMonth}
              />
            ) : null
          ) : ledger.view === "monthly" ? (
            ledger.loading ? (
              <div className="empty">불러오는 중...</div>
            ) : ledger.data ? (
              <MonthlyLedger
                month={ledger.month}
                transactions={ledger.transactions}
                onOpenDay={ledger.openDay}
              />
            ) : null
          ) : ledger.view === "daily" ? (
            <DailyLedger
              transactions={ledger.transactions}
              loading={ledger.loading}
              hasData={ledger.data !== null}
              filter={ledger.filter}
              locked={ledger.locked}
              deleting={ledger.deleting}
              confirmId={ledger.confirmId}
              onFilterChange={ledger.setFilter}
              onConfirmChange={ledger.setConfirmId}
              onAdd={ledger.add}
              onEdit={ledger.edit}
              onDelete={ledger.remove}
            />
          ) : ledger.view === "calendar" ? (
            ledger.loading ? (
              <div className="empty">불러오는 중...</div>
            ) : ledger.data ? (
              <CalendarLedger
                month={ledger.month}
                transactions={ledger.transactions}
                onOpenDay={ledger.openDay}
              />
            ) : null
          ) : ledger.view === "categories" ? (
            <CategoryManager
              categories={ledger.data?.categories ?? []}
              loading={ledger.loading}
              locked={
                ledger.locked || ledger.loading || !ledger.data || !native
              }
              onAdd={ledger.addCategory}
              onEdit={ledger.editCategory}
              onDelete={ledger.removeCategory}
            />
          ) : ledger.view === "statistics" ? (
            ledger.loading ? (
              <div className="empty">불러오는 중...</div>
            ) : ledger.data ? (
              <StatisticsLedger
                year={ledger.year}
                transactions={ledger.transactions}
              />
            ) : null
          ) : ledger.view === "search" ? (
            native ? (
              <TransactionSearchManager
                version={ledger.searchVersion}
                categories={ledger.data?.categories ?? []}
                locked={ledger.locked}
                canEdit={!ledger.loading && ledger.data !== null}
                onEdit={ledger.editSearchTransaction}
                onDelete={ledger.removeSearchTransaction}
              />
            ) : (
              <div className="empty">
                거래 검색은 Tauri 앱에서 사용할 수 있습니다.
              </div>
            )
          ) : ledger.view === "fixed" ? (
            native ? (
              <FixedExpenseManager
                categories={ledger.data?.categories ?? []}
                version={ledger.version}
                locked={ledger.locked}
                onChanged={ledger.refreshLedger}
              />
            ) : (
              <div className="empty">
                고정 지출 관리는 Tauri 앱에서 이용해 주세요.
              </div>
            )
          ) : ledger.view === "budget" ? (
            native ? (
              <BudgetManager
                version={ledger.version}
                locked={ledger.locked}
                onChanged={ledger.refreshLedger}
              />
            ) : (
              <div className="empty">
                예산 관리는 Tauri 앱에서 이용해 주세요.
              </div>
            )
          ) : null}

          {ledger.editor && ledger.data && (
            <TransactionForm
              key={ledger.editor === "new" ? "new" : ledger.editor.id}
              categories={ledger.data.categories}
              existing={ledger.editor === "new" ? undefined : ledger.editor}
              initialDate={ledger.initialDate}
              onSave={ledger.save}
              onClose={ledger.closeEditor}
            />
          )}
        </div>
      </main>
    </div>
  );
}

use crate::models::{Category, MonthData, Transaction, TransactionInput};
use chrono::NaiveDate;
use rusqlite::{params, Connection};
use std::{path::Path, time::Duration};
use crate::models::{SearchQuery, SearchResult};
use crate::models::{FixedExpense, FixedExpenseInput};
use rusqlite::OptionalExtension;
use crate::models::BudgetItem;

pub type DbResult<T> = Result<T, String>;

const MAX_AMOUNT: i64 = 999_999_999_999;

// 스키마 변경 시 새 마이그레이션을 추가하고 버전을 올린다.
pub fn open(path: &Path) -> DbResult<Connection> {
    let mut conn = Connection::open(path).map_err(db_error)?;
    initialize(&mut conn)?;
    Ok(conn)
}

fn initialize(conn: &mut Connection) -> DbResult<()> {
    conn.busy_timeout(Duration::from_secs(2)).map_err(db_error)?;
    conn.pragma_update(None, "foreign_keys", "ON").map_err(db_error)?;
    let version: i64 = conn.pragma_query_value(None, "user_version", |row| row.get(0)).map_err(db_error)?;
    match version {
        0 | 1 | 2 => {
            let tx = conn.transaction().map_err(db_error)?;

            if version < 1 {
                tx.execute_batch(
                    include_str!("../migrations/001_init.sql")
                ).map_err(db_error)?;
            }

            if version < 2 {
                tx.execute_batch(
                    include_str!("../migrations/002_fixed_expenses.sql")
                ).map_err(db_error)?;
            }

            if version < 3 {
                tx.execute_batch(
                    include_str!("../migrations/003_budgets.sql")
                ).map_err(db_error)?;
            }

            tx.commit().map_err(db_error)?;
        }

        3 => {}

        _ => {
            return Err(
                "현재 앱에서 지원하지 않는 데이터베이스 버전입니다."
                    .into()
            );
        }
    }

    Ok(())
}

fn db_error(error: rusqlite::Error) -> String {
    format!("SQLite 오류: {error}")
}

fn valid_date(date: &str) -> bool {
    date.len() == 10
        && date >= "1900-01-01"
        && date <= "9999-12-31"
        && NaiveDate::parse_from_str(date, "%Y-%m-%d")
            .map(|d| d.format("%Y-%m-%d").to_string() == date)
            .unwrap_or(false)
}

pub(crate) fn validate(conn: &Connection, input: &TransactionInput) -> DbResult<()> {
    if input.kind != "INCOME" && input.kind != "EXPENSE" {
        return Err("수입 또는 지출만 입력할 수 있습니다.".into());
    }
    if !valid_date(&input.date) {
        return Err("날짜를 확인해 주세요.".into());
    }
    if !(1..=MAX_AMOUNT).contains(&input.amount) {
        return Err("금액은 1원 이상 999,999,999,999원 이하의 정수여야 합니다.".into());
    }
    if input.note.chars().count() > 100 {
        return Err("내용은 100자 이하로 입력해 주세요.".into());
    }
    let count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM categories WHERE id = ?1 AND kind = ?2",
        params![input.category_id, input.kind],
        |r| r.get(0),
    ).map_err(db_error)?;
    if count == 0 { return Err("거래 유형과 분류가 일치하지 않습니다.".into()); }
    Ok(())
}

pub fn get_month(conn: &Connection, month: &str) -> DbResult<MonthData> {
    if month.len() != 7 || !valid_date(&format!("{month}-01")) {
        return Err("조회 월은 YYYY-MM 형식이어야 합니다.".into());
    }
    let mut categories_stmt = conn.prepare(
        "SELECT id, name, kind FROM categories ORDER BY id"
    ).map_err(db_error)?;
    let categories = categories_stmt.query_map([], |r| Ok(Category {
        id: r.get(0)?, name: r.get(1)?, kind: r.get(2)?,
    })).map_err(db_error)?.collect::<Result<Vec<_>, _>>().map_err(db_error)?;

    let mut statement = conn.prepare(
        "SELECT t.id, t.transaction_date, t.kind, t.category_id, c.name, t.amount, t.note
         FROM transactions t JOIN categories c ON c.id = t.category_id
         WHERE t.transaction_date BETWEEN ?1 AND ?2
         ORDER BY t.transaction_date DESC, t.id DESC"
    ).map_err(db_error)?;
    let transactions = statement.query_map(
        params![format!("{month}-01"), format!("{month}-31")],
        |r| Ok(Transaction {
            id: r.get(0)?, date: r.get(1)?, kind: r.get(2)?,
            category_id: r.get(3)?, category_name: r.get(4)?, amount: r.get(5)?, note: r.get(6)?,
        })
    ).map_err(db_error)?.collect::<Result<Vec<_>, _>>().map_err(db_error)?;
    Ok(MonthData { categories, transactions })
}

pub fn create(conn: &Connection, input: &TransactionInput) -> DbResult<i64> {
    validate(conn, input)?;
    conn.execute(
        "INSERT INTO transactions(transaction_date, kind, category_id, amount, note)
         VALUES (?1, ?2, ?3, ?4, ?5)",
        params![input.date, input.kind, input.category_id, input.amount, input.note.trim()],
    ).map_err(db_error)?;
    Ok(conn.last_insert_rowid())
}

pub fn update(conn: &Connection, id: i64, input: &TransactionInput) -> DbResult<()> {
    validate(conn, input)?;
    let changed = conn.execute(
        "UPDATE transactions SET transaction_date=?1, kind=?2, category_id=?3, amount=?4,
         note=?5, updated_at=CURRENT_TIMESTAMP WHERE id=?6",
        params![input.date, input.kind, input.category_id, input.amount, input.note.trim(), id],
    ).map_err(db_error)?;
    if changed == 0 { return Err("해당 거래가 존재하지 않습니다.".into()); }
    Ok(())
}

pub fn delete(conn: &Connection, id: i64) -> DbResult<()> {
    let changed = conn.execute("DELETE FROM transactions WHERE id=?1", params![id]).map_err(db_error)?;
    if changed == 0 { return Err("해당 거래가 존재하지 않습니다.".into()); }
    Ok(())
}

fn validate_category_name(name: &str) -> DbResult<&str> {
    let name = name.trim();

    if name.is_empty() || name.chars().count() > 30 {
        return Err("카테고리 이름은 1~30자여야 합니다.".into());
    }

    if name.chars().any(|c| c.is_control()) {
        return Err("올바른 카테고리 이름을 입력해 주세요.".into());
    }

    Ok(name)
}

pub fn create_category(
    conn: &Connection,
    name: &str,
    kind: &str,
) -> DbResult<i64> {
    let name = validate_category_name(name)?;

    if kind != "INCOME" && kind != "EXPENSE" {
        return Err("잘못된 카테고리 유형입니다.".into());
    }

    let exists: i64 = conn.query_row(
        "SELECT COUNT(*) FROM categories
         WHERE name = ?1 AND kind = ?2",
        params![name, kind],
        |row| row.get(0),
    ).map_err(db_error)?;

    if exists > 0 {
        return Err("이미 존재하는 카테고리입니다.".into());
    }

    conn.execute(
        "INSERT INTO categories(name, kind)
         VALUES (?1, ?2)",
        params![name, kind],
    ).map_err(db_error)?;

    Ok(conn.last_insert_rowid())
}

pub fn rename_category(
    conn: &Connection,
    id: i64,
    name: &str,
) -> DbResult<()> {
    let name = validate_category_name(name)?;

    let exists: i64 = conn.query_row(
        "SELECT COUNT(*) FROM categories
         WHERE name = ?1
         AND kind = (SELECT kind FROM categories WHERE id = ?2)
         AND id != ?2",
        params![name, id],
        |row| row.get(0),
    ).map_err(db_error)?;

    if exists > 0 {
        return Err("이미 존재하는 카테고리입니다.".into());
    }

    let changed = conn.execute(
        "UPDATE categories SET name = ?1 WHERE id = ?2",
        params![name, id],
    ).map_err(db_error)?;

    if changed == 0 {
        return Err("카테고리가 존재하지 않습니다.".into());
    }

    Ok(())
}

pub fn delete_category(
    conn: &Connection,
    id: i64,
) -> DbResult<()> {
    let changed = conn.execute(
        "DELETE FROM categories
         WHERE id = ?1
         AND NOT EXISTS (
             SELECT 1 FROM transactions
             WHERE category_id = ?1
         )
         AND (
             SELECT COUNT(*) FROM categories AS c
             WHERE c.kind = categories.kind
         ) > 1",
        params![id],
    ).map_err(db_error)?;

    if changed == 0 {
        return Err(
            "사용 중인 카테고리이거나 해당 유형의 마지막 카테고리이므로 삭제할 수 없습니다.".into()
        );
    }

    Ok(())
}

pub fn search_transactions(
    conn: &Connection,
    query: &SearchQuery,
) -> DbResult<SearchResult> {
    let keyword = query.keyword.trim();

    if keyword.chars().count() > 100 {
        return Err("검색어는 100자 이하로 입력해 주세요.".into());
    }

    for date in [&query.start_date, &query.end_date]
        .into_iter()
        .flatten()
    {
        if !valid_date(date) {
            return Err("검색 날짜를 확인해 주세요.".into());
        }
    }

    if let (Some(start), Some(end)) =
        (&query.start_date, &query.end_date)
    {
        if start > end {
            return Err("종료일은 시작일보다 빠를 수 없습니다.".into());
        }
    }

    if let Some(kind) = &query.kind {
        if kind != "INCOME" && kind != "EXPENSE" {
            return Err("거래 유형이 올바르지 않습니다.".into());
        }
    }

    const PAGE_SIZE: i64 = 100;

    let offset = i64::from(query.page) * PAGE_SIZE;

    let condition = "
        FROM transactions t
        JOIN categories c ON c.id = t.category_id
        WHERE (
            ?1 = ''
            OR instr(lower(t.note), lower(?1)) > 0
            OR instr(lower(c.name), lower(?1)) > 0
        )
        AND (?2 IS NULL OR t.transaction_date >= ?2)
        AND (?3 IS NULL OR t.transaction_date <= ?3)
        AND (?4 IS NULL OR t.kind = ?4)
        AND (?5 IS NULL OR t.category_id = ?5)
    ";

    // 검색 결과 전체 건수 및 합계
    let summary_sql = format!(
        "SELECT COUNT(*),
            COALESCE(SUM(
                CASE WHEN t.kind = 'INCOME'
                THEN t.amount ELSE 0 END
            ), 0),
            COALESCE(SUM(
                CASE WHEN t.kind = 'EXPENSE'
                THEN t.amount ELSE 0 END
            ), 0)
        {condition}"
    );

    let (total_count, income, expense): (i64, i64, i64) =
        conn.query_row(
            &summary_sql,
            params![
                keyword,
                query.start_date,
                query.end_date,
                query.kind,
                query.category_id,
            ],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )
        .map_err(db_error)?;

    // 현재 페이지의 거래 내역
    let sql = format!(
        "SELECT
            t.id,
            t.transaction_date,
            t.kind,
            t.category_id,
            c.name,
            t.amount,
            t.note
        {condition}
        ORDER BY t.transaction_date DESC, t.id DESC
        LIMIT ?6 OFFSET ?7"
    );

    let mut stmt = conn.prepare(&sql).map_err(db_error)?;

    let transactions = stmt
        .query_map(
            params![
                keyword,
                query.start_date,
                query.end_date,
                query.kind,
                query.category_id,
                PAGE_SIZE,
                offset,
            ],
            |r| {
                Ok(Transaction {
                    id: r.get(0)?,
                    date: r.get(1)?,
                    kind: r.get(2)?,
                    category_id: r.get(3)?,
                    category_name: r.get(4)?,
                    amount: r.get(5)?,
                    note: r.get(6)?,
                })
            },
        )
        .map_err(db_error)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(db_error)?;

    Ok(SearchResult {
        transactions,
        total_count,
        income,
        expense,
    })
}

pub(crate) fn fixed_due_date(month: &str, day: u32) -> DbResult<String> {
    if month.len() != 7
        || !valid_date(&format!("{month}-01"))
        || !(1..=31).contains(&day)
    {
        return Err("결제 날짜가 올바르지 않습니다.".into());
    }

    for d in (1..=day).rev() {
        let date = format!("{month}-{d:02}");

        if valid_date(&date) {
            return Ok(date);
        }
    }

    Err("결제일을 계산할 수 없습니다.".into())
}

pub fn get_fixed_expenses(
    conn: &Connection,
    month: &str,
) -> DbResult<Vec<FixedExpense>> {
    fixed_due_date(month, 1)?;

    let mut stmt = conn.prepare(
        "SELECT
            f.id,
            f.name,
            f.category_id,
            c.name,
            f.amount,
            f.day_of_month,
            f.start_month,
            f.active,
            r.fixed_expense_id IS NOT NULL,
            r.transaction_id
         FROM fixed_expenses f
         JOIN categories c ON c.id = f.category_id
         LEFT JOIN fixed_expense_runs r
            ON r.fixed_expense_id = f.id
            AND r.month = ?1
         ORDER BY f.active DESC, f.day_of_month, f.id"
    ).map_err(db_error)?;

    let mut items = stmt.query_map([month], |r| {
        Ok(FixedExpense {
            id: r.get(0)?,
            name: r.get(1)?,
            category_id: r.get(2)?,
            category_name: r.get(3)?,
            amount: r.get(4)?,
            day_of_month: r.get(5)?,
            start_month: r.get(6)?,
            active: r.get(7)?,
            applied: r.get(8)?,
            transaction_id: r.get(9)?,
            due_date: String::new(),
        })
    }).map_err(db_error)?
      .collect::<Result<Vec<_>, _>>()
      .map_err(db_error)?;

    for item in &mut items {
        item.due_date =
            fixed_due_date(month, item.day_of_month)?;
    }

    Ok(items)
}

pub fn save_fixed_expense(
    conn: &Connection,
    id: Option<i64>,
    input: &FixedExpenseInput,
) -> DbResult<()> {
    let name = input.name.trim();

    if name.is_empty() || name.chars().count() > 60 {
        return Err("이름은 1~60자로 입력해 주세요.".into());
    }

    let date = fixed_due_date(
        &input.start_month,
        input.day_of_month,
    )?;

    // 기존 거래 유효성 검사 재사용
    validate(conn, &TransactionInput {
        date,
        kind: "EXPENSE".into(),
        category_id: input.category_id,
        amount: input.amount,
        note: name.to_string(),
    })?;

    if let Some(id) = id {
        let changed = conn.execute(
            "UPDATE fixed_expenses
             SET name=?1, category_id=?2,
                 amount=?3, day_of_month=?4,
                 start_month=?5, active=?6
             WHERE id=?7",
            params![
                name,
                input.category_id,
                input.amount,
                input.day_of_month,
                input.start_month,
                input.active,
                id,
            ],
        ).map_err(db_error)?;

        if changed == 0 {
            return Err("고정 지출이 존재하지 않습니다.".into());
        }
    } else {
        conn.execute(
            "INSERT INTO fixed_expenses(
                name, category_id, amount,
                day_of_month, start_month, active
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                name,
                input.category_id,
                input.amount,
                input.day_of_month,
                input.start_month,
                input.active,
            ],
        ).map_err(db_error)?;
    }

    Ok(())
}

pub fn apply_fixed_expense(
    conn: &mut Connection,
    id: i64,
    month: &str,
) -> DbResult<i64> {
    fixed_due_date(month, 1)?;

    let tx = conn.transaction().map_err(db_error)?;

    let item = tx.query_row(
        "SELECT name, category_id, amount,
                day_of_month, start_month, active
         FROM fixed_expenses WHERE id=?1",
        [id],
        |r| {
            Ok(FixedExpenseInput {
                name: r.get(0)?,
                category_id: r.get(1)?,
                amount: r.get(2)?,
                day_of_month: r.get(3)?,
                start_month: r.get(4)?,
                active: r.get(5)?,
            })
        },
    ).optional()
     .map_err(db_error)?
     .ok_or("고정 지출이 존재하지 않습니다.")?;

    if !item.active || month < item.start_month.as_str() {
        return Err("반영할 수 없는 고정 지출입니다.".into());
    }

    let date = fixed_due_date(month, item.day_of_month)?;

    if date.as_str() >
        chrono::Local::now().format("%Y-%m-%d").to_string().as_str()
    {
        return Err("아직 결제일이 되지 않았습니다.".into());
    }

    let exists: bool = tx.query_row(
        "SELECT EXISTS(
            SELECT 1 FROM fixed_expense_runs
            WHERE fixed_expense_id=?1 AND month=?2
        )",
        params![id, month],
        |r| r.get(0),
    ).map_err(db_error)?;

    if exists {
        return Err("이미 반영한 고정 지출입니다.".into());
    }

    let input = TransactionInput {
        date,
        kind: "EXPENSE".into(),
        category_id: item.category_id,
        amount: item.amount,
        note: item.name,
    };

    // 기존 거래 생성 함수 재사용
    let transaction_id = create(&tx, &input)?;

    tx.execute(
        "INSERT INTO fixed_expense_runs(
            fixed_expense_id, month, transaction_id
         ) VALUES (?1, ?2, ?3)",
        params![id, month, transaction_id],
    ).map_err(db_error)?;

    tx.commit().map_err(db_error)?;

    Ok(transaction_id)
}

pub fn get_budgets(
    conn: &Connection,
    month: &str,
) -> DbResult<Vec<BudgetItem>> {
    if month.len() != 7
        || !valid_date(&format!("{month}-01"))
    {
        return Err("조회 월이 올바르지 않습니다.".into());
    }

    let mut stmt = conn.prepare(
        "SELECT
            c.id,
            c.name,
            b.amount,
            COALESCE(t.spent, 0)
         FROM categories c
         LEFT JOIN budgets b
            ON b.category_id = c.id
            AND b.month = ?3
         LEFT JOIN (
            SELECT category_id, SUM(amount) AS spent
            FROM transactions
            WHERE kind = 'EXPENSE'
              AND transaction_date BETWEEN ?1 AND ?2
            GROUP BY category_id
         ) t ON t.category_id = c.id
         WHERE c.kind = 'EXPENSE'
         ORDER BY c.id"
    ).map_err(db_error)?;

    let items = stmt.query_map(
        params![
            format!("{month}-01"),
            format!("{month}-31"),
            month,
        ],
        |r| {
            Ok(BudgetItem {
                category_id: r.get(0)?,
                category_name: r.get(1)?,
                amount: r.get(2)?,
                spent: r.get(3)?,
            })
        },
    ).map_err(db_error)?
     .collect::<Result<Vec<_>, _>>()
     .map_err(db_error)?;

    Ok(items)
}

pub fn save_budget(
    conn: &Connection,
    month: &str,
    category_id: i64,
    amount: Option<i64>,
) -> DbResult<()> {
    if month.len() != 7
        || !valid_date(&format!("{month}-01"))
    {
        return Err("예산 월이 올바르지 않습니다.".into());
    }

    let exists: bool = conn.query_row(
        "SELECT EXISTS(
            SELECT 1 FROM categories
            WHERE id = ?1 AND kind = 'EXPENSE'
        )",
        [category_id],
        |r| r.get(0),
    ).map_err(db_error)?;

    if !exists {
        return Err("지출 카테고리를 선택해 주세요.".into());
    }

    match amount {
        Some(value) => {
            if !(1..=MAX_AMOUNT).contains(&value) {
                return Err("예산 금액을 확인해 주세요.".into());
            }

            conn.execute(
                "INSERT INTO budgets(month, category_id, amount)
                 VALUES (?1, ?2, ?3)
                 ON CONFLICT(month, category_id)
                 DO UPDATE SET amount = excluded.amount",
                params![month, category_id, value],
            ).map_err(db_error)?;
        }

        None => {
            conn.execute(
                "DELETE FROM budgets
                 WHERE month = ?1 AND category_id = ?2",
                params![month, category_id],
            ).map_err(db_error)?;
        }
    }

    Ok(())
}

pub fn copy_previous_budgets(
    conn: &Connection,
    month: &str,
) -> DbResult<usize> {
    if month.len() != 7
        || !valid_date(&format!("{month}-01"))
        || month <= "1900-01"
    {
        return Err("복사할 수 없는 월입니다.".into());
    }

    let date = NaiveDate::parse_from_str(
        &format!("{month}-01"),
        "%Y-%m-%d",
    ).map_err(|e| e.to_string())?;

    let previous_month = date
        .checked_sub_months(chrono::Months::new(1))
        .ok_or("전월을 계산할 수 없습니다.")?
        .format("%Y-%m")
        .to_string();

    let copied = conn.execute(
        "INSERT INTO budgets(month, category_id, amount)
         SELECT ?1, b.category_id, b.amount
         FROM budgets b
         JOIN categories c ON c.id = b.category_id
         WHERE b.month = ?2
           AND c.kind = 'EXPENSE'
         ON CONFLICT(month, category_id) DO NOTHING",
        params![month, previous_month],
    ).map_err(db_error)?;

    Ok(copied)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn expense(date: &str, amount: i64) -> TransactionInput {
        TransactionInput { date: date.into(), kind: "EXPENSE".into(), category_id: 3, amount, note: "점심".into() }
    }

    #[test]
    fn crud_and_persistence() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("test.sqlite");
        let conn = open(&path).unwrap();
        assert_eq!(get_month(&conn, "2026-12").unwrap().categories.len(), 9);
        let id = create(&conn, &expense("2026-12-25", 15000)).unwrap();
        create(&conn, &expense("2027-01-01", 2000)).unwrap();
        assert_eq!(get_month(&conn, "2026-12").unwrap().transactions[0].amount, 15000);
        update(&conn, id, &expense("2026-12-24", 18000)).unwrap();
        drop(conn);
        let conn = open(&path).unwrap();
        assert_eq!(get_month(&conn, "2026-12").unwrap().transactions[0].amount, 18000);
        delete(&conn, id).unwrap();
        assert!(get_month(&conn, "2026-12").unwrap().transactions.is_empty());
        assert!(delete(&conn, id).is_err());
        assert_eq!(get_month(&conn, "2027-01").unwrap().transactions.len(), 1);
    }

    #[test]
    fn invalid_inputs_rejected() {
        let mut conn = Connection::open_in_memory().unwrap();
        initialize(&mut conn).unwrap();
        assert!(create(&conn, &expense("2026-02-30", 1000)).is_err());
        assert!(create(&conn, &expense("2026-12-25", 0)).is_err());
        let mut invalid = expense("2026-12-25", 1000);
        invalid.category_id = 1;
        assert!(create(&conn, &invalid).is_err());
        assert!(get_month(&conn, "2026-13").is_err());
        assert!(get_month(&conn, "2026-12").unwrap().transactions.is_empty());
    }

    #[test]
    fn newer_schema_is_not_overwritten() {
        let mut conn = Connection::open_in_memory().unwrap();
        conn.pragma_update(None, "user_version", 2).unwrap();
        assert!(initialize(&mut conn).is_err());
    }
}

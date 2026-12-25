use crate::models::{Category, MonthData, Transaction, TransactionInput};
use chrono::NaiveDate;
use rusqlite::{params, Connection};
use std::{path::Path, time::Duration};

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
        0 => {
            let tx = conn.transaction().map_err(db_error)?;
            tx.execute_batch(include_str!("../migrations/001_init.sql")).map_err(db_error)?;
            tx.commit().map_err(db_error)?;
        }
        1 => {}
        _ => return Err("현재 앱에서 지원하지 않는 데이터베이스 버전입니다.".into()),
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

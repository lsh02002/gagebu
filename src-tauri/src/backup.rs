use crate::{commands::Database, db, models::TransactionInput};
use rusqlite::{params, Connection};
use std::{
    fs::File,
    io::{Read, Write},
    path::Path,
};
use tauri::Manager;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};

const MAGIC: &str = "-- gagebu-backup-v1";

const CATEGORY: &str =
    "INSERT INTO categories(id,name,kind) VALUES (";

const TRANSACTION: &str =
    "INSERT INTO transactions(id,transaction_date,kind,category_id,amount,note,created_at,updated_at) VALUES (";

const MAX_BYTES: usize = 64 * 1024 * 1024;

fn err(e: impl ToString) -> String {
    e.to_string()
}

// SQL 데이터 추출
fn append_rows(
    conn: &Connection,
    query: &str,
    output: &mut String,
) -> Result<(), String> {
    let mut stmt = conn.prepare(query).map_err(err)?;

    let rows = stmt
        .query_map([], |row| row.get::<_, String>(0))
        .map_err(err)?;

    for row in rows {
        output.push_str(&row.map_err(err)?);
        output.push('\n');
    }

    Ok(())
}

// SQL 백업 문자열 생성
fn export_sql(conn: &mut Connection) -> Result<String, String> {
    ensure_legacy_backup_supported(conn)?;
    
    let tx = conn.transaction().map_err(err)?;

    let category_count: i64 = tx
        .query_row("SELECT COUNT(*) FROM categories", [], |r| r.get(0))
        .map_err(err)?;

    let transaction_count: i64 = tx
        .query_row("SELECT COUNT(*) FROM transactions", [], |r| r.get(0))
        .map_err(err)?;

    let mut sql = format!(
        "{MAGIC}\n-- rows:{category_count},{transaction_count}\n\
         BEGIN TRANSACTION;\n\
         DELETE FROM transactions;\n\
         DELETE FROM categories;\n"
    );

    let category_query = format!(
        "SELECT printf(
            '{CATEGORY}%lld, CAST(X''%s'' AS TEXT), CAST(X''%s'' AS TEXT));',
            id, hex(name), hex(kind)
        ) FROM categories ORDER BY id"
    );

    let transaction_query = format!(
        "SELECT printf(
            '{TRANSACTION}%lld, CAST(X''%s'' AS TEXT), CAST(X''%s'' AS TEXT), \
             %lld, %lld, CAST(X''%s'' AS TEXT), CAST(X''%s'' AS TEXT), \
             CAST(X''%s'' AS TEXT));',
            id, hex(transaction_date), hex(kind), category_id,
            amount, hex(note), hex(created_at), hex(updated_at)
        ) FROM transactions ORDER BY id"
    );

    append_rows(&tx, &category_query, &mut sql)?;
    append_rows(&tx, &transaction_query, &mut sql)?;

    sql.push_str("COMMIT;\n");

    if sql.len() > MAX_BYTES {
        return Err("백업 파일 크기가 제한을 초과했습니다.".into());
    }

    tx.commit().map_err(err)?;

    Ok(sql)
}

// 백업 문자열에서 값 추출
fn fields<'a>(
    line: &'a str,
    prefix: &str,
    count: usize,
) -> Result<Vec<&'a str>, String> {
    let values = line
        .strip_prefix(prefix)
        .and_then(|s| s.strip_suffix(");"))
        .ok_or("잘못된 백업 형식입니다.")?;

    let parts: Vec<&str> = values.split(", ").collect();

    if parts.len() != count {
        return Err("백업 데이터의 필드 수가 일치하지 않습니다.".into());
    }

    Ok(parts)
}

// 숫자 및 문자열 복원
fn number(value: &str) -> Result<i64, String> {
    value.parse::<i64>().map_err(err)
}

fn text(value: &str) -> Result<String, String> {
    let value = value
        .strip_prefix("CAST(X'")
        .and_then(|s| s.strip_suffix("' AS TEXT)"))
        .ok_or("잘못된 문자열 형식입니다.")?;

    let bytes = hex::decode(value).map_err(err)?;

    String::from_utf8(bytes).map_err(err)
}

// SQL 백업 복원
fn import_sql(
    conn: &mut Connection,
    sql: &str,
) -> Result<(), String> {
    ensure_legacy_backup_supported(conn)?;

    let mut lines = sql.lines();

    if lines.next() != Some(MAGIC) {
        return Err("지원하지 않는 백업 파일입니다.".into());
    }

    let (expected_categories, expected_transactions) = lines
        .next()
        .and_then(|s| s.strip_prefix("-- rows:"))
        .and_then(|s| s.split_once(','))
        .ok_or("백업 레코드 정보가 없습니다.")?;

    let expected_categories =
        expected_categories.parse::<usize>().map_err(err)?;

    let expected_transactions =
        expected_transactions.parse::<usize>().map_err(err)?;

    if lines.next() != Some("BEGIN TRANSACTION;")
        || lines.next() != Some("DELETE FROM transactions;")
        || lines.next() != Some("DELETE FROM categories;")
    {
        return Err("잘못된 백업 시작 형식입니다.".into());
    }

    let tx = conn.transaction().map_err(err)?;

    tx.execute("DELETE FROM transactions", []).map_err(err)?;
    tx.execute("DELETE FROM categories", []).map_err(err)?;

    let mut category_count = 0;
    let mut transaction_count = 0;
    let mut completed = false;

    for line in lines {
        if completed {
            if !line.trim().is_empty() {
                return Err("잘못된 백업 종료 형식입니다.".into());
            }

            continue;
        }

        if line == "COMMIT;" {
            completed = true;
            continue;
        }

        if line.starts_with(CATEGORY) {
            let v = fields(line, CATEGORY, 3)?;
            let id = number(v[0])?;

            if id <= 0 {
                return Err("잘못된 카테고리 ID입니다.".into());
            }

            tx.execute(
                "INSERT INTO categories(id, name, kind)
                 VALUES (?1, ?2, ?3)",
                params![id, text(v[1])?, text(v[2])?],
            )
            .map_err(err)?;

            category_count += 1;
        } else if line.starts_with(TRANSACTION) {
            let v = fields(line, TRANSACTION, 8)?;
            let id = number(v[0])?;

            if id <= 0 {
                return Err("잘못된 거래 ID입니다.".into());
            }

            let input = TransactionInput {
                date: text(v[1])?,
                kind: text(v[2])?,
                category_id: number(v[3])?,
                amount: number(v[4])?,
                note: text(v[5])?,
            };

            db::validate(&tx, &input)?;

            tx.execute(
                "INSERT INTO transactions(
                    id, transaction_date, kind, category_id,
                    amount, note, created_at, updated_at
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                params![
                    id,
                    input.date,
                    input.kind,
                    input.category_id,
                    input.amount,
                    input.note,
                    text(v[6])?,
                    text(v[7])?
                ],
            )
            .map_err(err)?;

            transaction_count += 1;
        } else {
            return Err("허용되지 않는 백업 데이터입니다.".into());
        }
    }

    if !completed
        || category_count != expected_categories
        || transaction_count != expected_transactions
    {
        return Err("백업 파일이 손상되었거나 불완전합니다.".into());
    }

    let category_kinds: i64 = tx
        .query_row(
            "SELECT COUNT(DISTINCT kind) FROM categories",
            [],
            |r| r.get(0),
        )
        .map_err(err)?;

    if category_kinds != 2 {
        return Err("수입 및 지출 카테고리가 필요합니다.".into());
    }

    // 모든 검증을 통과해야 실제 DB에 반영
    tx.commit().map_err(err)?;

    Ok(())
}

fn check_extension(path: &Path) -> Result<(), String> {
    if path
        .extension()
        .and_then(|s| s.to_str())
        .is_some_and(|s| s.eq_ignore_ascii_case("sql"))
    {
        Ok(())
    } else {
        Err(".sql 파일만 사용할 수 있습니다.".into())
    }
}

#[tauri::command]
pub async fn backup_sql(
    app: tauri::AppHandle,
) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(file) = app
            .dialog()
            .file()
            .add_filter("SQL 백업", &["sql"])
            .set_file_name("gagebu-backup.sql")
            .blocking_save_file()
        else {
            return Ok(None);
        };

        let path = file.into_path().map_err(err)?;
        check_extension(&path)?;

        let sql = {
            let state = app.state::<Database>();

            let mut conn = state.0.lock().map_err(err)?;

            export_sql(&mut conn)?
        };

        let parent = path.parent()
            .ok_or("저장 경로가 올바르지 않습니다.")?;

        let mut temp = tempfile::NamedTempFile::new_in(parent)
            .map_err(err)?;

        temp.write_all(sql.as_bytes()).map_err(err)?;
        temp.as_file().sync_all().map_err(err)?;

        temp.persist(&path).map_err(err)?;

        Ok(Some(path.to_string_lossy().into_owned()))
    })
    .await
    .map_err(err)?
}

#[tauri::command]
pub async fn restore_sql(
    app: tauri::AppHandle,
) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(file) = app
            .dialog()
            .file()
            .add_filter("SQL 백업", &["sql"])
            .blocking_pick_file()
        else {
            return Ok(None);
        };

        let path = file.into_path().map_err(err)?;
        check_extension(&path)?;

        let confirmed = app
            .dialog()
            .message(
                "현재 가계부 데이터가 백업 파일의 내용으로 교체됩니다.\n\
                 복원 전 기존 데이터는 자동 백업됩니다.\n\
                 계속하시겠습니까?"
            )
            .title("가계부 복원")
            .buttons(MessageDialogButtons::OkCancel)
            .blocking_show();

        if !confirmed {
            return Ok(None);
        }

        let mut sql = String::new();

        File::open(&path)
            .map_err(err)?
            .take((MAX_BYTES + 1) as u64)
            .read_to_string(&mut sql)
            .map_err(err)?;

        if sql.len() > MAX_BYTES {
            return Err("백업 파일이 너무 큽니다.".into());
        }

        let state = app.state::<Database>();

        let mut conn = state.0.lock().map_err(err)?;

        // 복원 전 기존 데이터 자동 백업
        let old_sql = export_sql(&mut conn)?;

        let dir = app.path().app_local_data_dir().map_err(err)?;

        let mut safety_backup = tempfile::Builder::new()
            .prefix("before-restore-")
            .suffix(".sql")
            .tempfile_in(dir)
            .map_err(err)?;

        safety_backup.write_all(old_sql.as_bytes()).map_err(err)?;
        safety_backup.as_file().sync_all().map_err(err)?;

        let (_, safety_path) = safety_backup.keep().map_err(err)?;

        // 실제 복원
        import_sql(&mut conn, &sql)?;

        Ok(Some(safety_path.to_string_lossy().into_owned()))
    })
    .await
    .map_err(err)?
}

fn ensure_legacy_backup_supported(
    conn: &Connection,
) -> Result<(), String> {
    let exists: bool = conn.query_row(
        "SELECT EXISTS(SELECT 1 FROM fixed_expenses)",
        [],
        |r| r.get(0),
    ).map_err(|e| e.to_string())?;

    if exists {
        return Err(
            "고정 지출을 지원하는 SQL 백업 업데이트가 필요합니다."
                .into()
        );
    }

    Ok(())
}
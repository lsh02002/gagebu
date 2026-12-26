use crate::{commands::Database, db, models::TransactionInput};
use rusqlite::{params, Connection};
use std::{
    fs::File,
    io::{Read, Write},
    path::Path,
};
use tauri::Manager;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};

const MAGIC_V1: &str = "-- gagebu-backup-v1";
const MAGIC_V2: &str = "-- gagebu-backup-v2";

const CATEGORY: &str =
    "INSERT INTO categories(id,name,kind) VALUES (";

const TRANSACTION: &str =
    "INSERT INTO transactions(id,transaction_date,kind,category_id,amount,note,created_at,updated_at) VALUES (";

const FIXED_EXPENSE: &str =
    "INSERT INTO fixed_expenses(id,name,category_id,amount,day_of_month,start_month,active) VALUES (";

const FIXED_RUN: &str =
    "INSERT INTO fixed_expense_runs(fixed_expense_id,month,transaction_id) VALUES (";

const BUDGET: &str =
    "INSERT INTO budgets(month,category_id,amount) VALUES (";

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
    let tx = conn.transaction().map_err(err)?;

    let counts: (i64, i64, i64, i64, i64) = tx.query_row(
        "SELECT
            (SELECT COUNT(*) FROM categories),
            (SELECT COUNT(*) FROM transactions),
            (SELECT COUNT(*) FROM fixed_expenses),
            (SELECT COUNT(*) FROM fixed_expense_runs),
            (SELECT COUNT(*) FROM budgets)",
        [],
        |r| Ok((
            r.get(0)?,
            r.get(1)?,
            r.get(2)?,
            r.get(3)?,
            r.get(4)?,
        )),
    ).map_err(err)?;

    let mut sql = format!(
        "{MAGIC_V2}\n\
         -- rows:{},{},{},{},{}\n\
         BEGIN TRANSACTION;\n\
         DELETE FROM fixed_expense_runs;\n\
         DELETE FROM budgets;\n\
         DELETE FROM fixed_expenses;\n\
         DELETE FROM transactions;\n\
         DELETE FROM categories;\n",
        counts.0,
        counts.1,
        counts.2,
        counts.3,
        counts.4,
    );

    // 카테고리
    let category_query = format!(
        "SELECT printf(
            '{CATEGORY}%lld, CAST(X''%s'' AS TEXT), CAST(X''%s'' AS TEXT));',
            id, hex(name), hex(kind)
         )
         FROM categories ORDER BY id"
    );

    // 거래 내역
    let transaction_query = format!(
        "SELECT printf(
            '{TRANSACTION}%lld, CAST(X''%s'' AS TEXT), CAST(X''%s'' AS TEXT), \
             %lld, %lld, CAST(X''%s'' AS TEXT), \
             CAST(X''%s'' AS TEXT), CAST(X''%s'' AS TEXT));',
            id,
            hex(transaction_date),
            hex(kind),
            category_id,
            amount,
            hex(note),
            hex(created_at),
            hex(updated_at)
         )
         FROM transactions ORDER BY id"
    );

    // 고정 지출
    let fixed_expense_query = format!(
        "SELECT printf(
            '{FIXED_EXPENSE}%lld, CAST(X''%s'' AS TEXT), %lld, %lld, \
             %lld, CAST(X''%s'' AS TEXT), %lld);',
            id,
            hex(name),
            category_id,
            amount,
            day_of_month,
            hex(start_month),
            active
         )
         FROM fixed_expenses ORDER BY id"
    );

    // 고정 지출 월별 반영 기록
    let fixed_run_query = format!(
        "SELECT printf(
            '{FIXED_RUN}%lld, CAST(X''%s'' AS TEXT), %s);',
            fixed_expense_id,
            hex(month),
            COALESCE(CAST(transaction_id AS TEXT), 'NULL')
         )
         FROM fixed_expense_runs
         ORDER BY fixed_expense_id, month"
    );

    // 월별 예산
    let budget_query = format!(
        "SELECT printf(
            '{BUDGET}CAST(X''%s'' AS TEXT), %lld, %lld);',
            hex(month),
            category_id,
            amount
         )
         FROM budgets ORDER BY month, category_id"
    );

    append_rows(&tx, &category_query, &mut sql)?;
    append_rows(&tx, &transaction_query, &mut sql)?;
    append_rows(&tx, &fixed_expense_query, &mut sql)?;
    append_rows(&tx, &fixed_run_query, &mut sql)?;
    append_rows(&tx, &budget_query, &mut sql)?;

    sql.push_str("COMMIT;\n");

    if sql.len() > MAX_BYTES {
        return Err("백업 파일의 최대 크기를 초과했습니다.".into());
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

fn positive_id(value: &str) -> Result<i64, String> {
    let id = number(value)?;

    if id <= 0 {
        return Err("잘못된 ID입니다.".into());
    }

    Ok(id)
}

fn nullable_id(value: &str) -> Result<Option<i64>, String> {
    if value == "NULL" {
        Ok(None)
    } else {
        Ok(Some(positive_id(value)?))
    }
}

fn backup_month(value: &str) -> Result<String, String> {
    let month = text(value)?;

    db::fixed_due_date(&month, 1)?;

    Ok(month)
}

// SQL 백업 복원
fn import_sql(
    conn: &mut Connection,
    sql: &str,
) -> Result<(), String> {
    if sql.len() > MAX_BYTES {
        return Err("백업 파일의 최대 크기를 초과했습니다.".into());
    }

    let mut lines = sql.lines();

    // V1, V2 백업 형식 지원
    let is_v2 = match lines.next() {
        Some(MAGIC_V1) => false,
        Some(MAGIC_V2) => true,
        _ => {
            return Err("지원하지 않는 백업 파일입니다.".into());
        }
    };

    let counts = lines.next()
        .and_then(|line| line.strip_prefix("-- rows:"))
        .ok_or("백업 건수 정보가 없습니다.")?
        .split(',')
        .map(|value| value.parse::<usize>())
        .collect::<Result<Vec<_>, _>>()
        .map_err(err)?;

    let expected: [usize; 5] =
        match (is_v2, counts.as_slice()) {
            // 기존 V1: 카테고리, 거래
            (false, [c, t]) => [*c, *t, 0, 0, 0],

            // 신규 V2: 카테고리, 거래, 고정 지출, 반영 기록, 예산
            (true, [c, t, f, r, b]) => {
                [*c, *t, *f, *r, *b]
            }

            _ => {
                return Err("백업 건수 형식이 올바르지 않습니다.".into());
            }
        };

    if lines.next() != Some("BEGIN TRANSACTION;") {
        return Err("백업 시작 형식이 올바르지 않습니다.".into());
    }

    let preamble: &[&str] = if is_v2 {
        &[
            "DELETE FROM fixed_expense_runs;",
            "DELETE FROM budgets;",
            "DELETE FROM fixed_expenses;",
            "DELETE FROM transactions;",
            "DELETE FROM categories;",
        ]
    } else {
        &[
            "DELETE FROM transactions;",
            "DELETE FROM categories;",
        ]
    };

    for &statement in preamble {
        if lines.next() != Some(statement) {
            return Err("백업 삭제 구문이 올바르지 않습니다.".into());
        }
    }

    // 모든 변경은 하나의 트랜잭션으로 처리
    let tx = conn.transaction().map_err(err)?;

    // 외래키 관계에 맞춰 삭제
    for statement in [
        "DELETE FROM fixed_expense_runs",
        "DELETE FROM budgets",
        "DELETE FROM fixed_expenses",
        "DELETE FROM transactions",
        "DELETE FROM categories",
    ] {
        tx.execute(statement, []).map_err(err)?;
    }

    let mut actual = [0usize; 5];
    let mut completed = false;

    for line in lines {
        if completed {
            if !line.trim().is_empty() {
                return Err("백업 종료 이후 잘못된 데이터가 있습니다.".into());
            }

            continue;
        }

        if line == "COMMIT;" {
            completed = true;
            continue;
        }

        // 1. 카테고리 복원
        if line.starts_with(CATEGORY) {
            let v = fields(line, CATEGORY, 3)?;

            let id = positive_id(v[0])?;
            let name = text(v[1])?;
            let kind = text(v[2])?;

            if name.trim().is_empty() {
                return Err("카테고리 이름이 비어 있습니다.".into());
            }

            tx.execute(
                "INSERT INTO categories(id,name,kind)
                 VALUES (?1,?2,?3)",
                params![id, name, kind],
            ).map_err(err)?;

            actual[0] += 1;
        }

        // 2. 거래 내역 복원
        else if line.starts_with(TRANSACTION) {
            let v = fields(line, TRANSACTION, 8)?;

            let id = positive_id(v[0])?;

            let input = TransactionInput {
                date: text(v[1])?,
                kind: text(v[2])?,
                category_id: positive_id(v[3])?,
                amount: number(v[4])?,
                note: text(v[5])?,
            };

            db::validate(&tx, &input)?;

            tx.execute(
                "INSERT INTO transactions(
                    id, transaction_date, kind, category_id,
                    amount, note, created_at, updated_at
                 )
                 VALUES (?1,?2,?3,?4,?5,?6,?7,?8)",
                params![
                    id,
                    input.date,
                    input.kind,
                    input.category_id,
                    input.amount,
                    input.note,
                    text(v[6])?,
                    text(v[7])?,
                ],
            ).map_err(err)?;

            actual[1] += 1;
        }

        // 3. 고정 지출 복원
        else if is_v2 && line.starts_with(FIXED_EXPENSE) {
            let v = fields(line, FIXED_EXPENSE, 7)?;

            let id = positive_id(v[0])?;
            let name = text(v[1])?;
            let category_id = positive_id(v[2])?;
            let amount = number(v[3])?;
            let day = number(v[4])?;
            let start_month = backup_month(v[5])?;
            let active = number(v[6])?;

            if name.trim().is_empty()
                || name.chars().count() > 60
            {
                return Err("고정 지출 이름이 올바르지 않습니다.".into());
            }

            if !(1..=31).contains(&day) {
                return Err("고정 지출 결제일이 올바르지 않습니다.".into());
            }

            if active != 0 && active != 1 {
                return Err("고정 지출 상태가 올바르지 않습니다.".into());
            }

            let date = db::fixed_due_date(
                &start_month,
                day as u32,
            )?;

            db::validate(&tx, &TransactionInput {
                date,
                kind: "EXPENSE".into(),
                category_id,
                amount,
                note: name.clone(),
            })?;

            tx.execute(
                "INSERT INTO fixed_expenses(
                    id, name, category_id, amount,
                    day_of_month, start_month, active
                 )
                 VALUES (?1,?2,?3,?4,?5,?6,?7)",
                params![
                    id,
                    name,
                    category_id,
                    amount,
                    day,
                    start_month,
                    active,
                ],
            ).map_err(err)?;

            actual[2] += 1;
        }

        // 4. 월별 고정 지출 반영 기록 복원
        else if is_v2 && line.starts_with(FIXED_RUN) {
            let v = fields(line, FIXED_RUN, 3)?;

            let fixed_expense_id = positive_id(v[0])?;
            let month = backup_month(v[1])?;
            let transaction_id = nullable_id(v[2])?;

            tx.execute(
                "INSERT INTO fixed_expense_runs(
                    fixed_expense_id, month, transaction_id
                 )
                 VALUES (?1,?2,?3)",
                params![
                    fixed_expense_id,
                    month,
                    transaction_id,
                ],
            ).map_err(err)?;

            actual[3] += 1;
        }

        // 5. 월별 예산 복원
        else if is_v2 && line.starts_with(BUDGET) {
            let v = fields(line, BUDGET, 3)?;

            let month = backup_month(v[0])?;
            let category_id = positive_id(v[1])?;
            let amount = number(v[2])?;

            // 기존 검증 함수로 예산 금액과 카테고리 확인
            db::validate(&tx, &TransactionInput {
                date: format!("{month}-01"),
                kind: "EXPENSE".into(),
                category_id,
                amount,
                note: String::new(),
            })?;

            tx.execute(
                "INSERT INTO budgets(month, category_id, amount)
                 VALUES (?1,?2,?3)",
                params![month, category_id, amount],
            ).map_err(err)?;

            actual[4] += 1;
        }

        // 허용되지 않은 SQL은 실행하지 않음
        else {
            return Err("지원하지 않는 백업 데이터가 있습니다.".into());
        }
    }

    // 백업 완료 여부 및 데이터 건수 검증
    if !completed || actual != expected {
        return Err("백업 파일이 손상되었거나 데이터가 누락되었습니다.".into());
    }

    let category_kinds: i64 = tx.query_row(
        "SELECT COUNT(DISTINCT kind) FROM categories",
        [],
        |r| r.get(0),
    ).map_err(err)?;

    if category_kinds != 2 {
        return Err("수입·지출 카테고리가 모두 필요합니다.".into());
    }

    // 외래키 무결성 검사
    let foreign_key_error: bool = tx.query_row(
        "SELECT EXISTS(
            SELECT 1 FROM pragma_foreign_key_check
        )",
        [],
        |r| r.get(0),
    ).map_err(err)?;

    if foreign_key_error {
        return Err("데이터베이스 참조 관계가 올바르지 않습니다.".into());
    }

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
                "백업 파일의 데이터로 현재 가계부를 교체합니다.\n\n\
                카테고리, 거래 내역, 고정 지출, 예산이 모두 교체됩니다.\n\
                구버전 백업을 복원하면 고정 지출과 예산은 초기화됩니다.\n\n\
                복원 전에 현재 데이터는 자동으로 백업됩니다."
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

use crate::{db, models::{MonthData, TransactionInput}};
use rusqlite::Connection;
use std::sync::{Mutex, MutexGuard};
use tauri::State;

pub struct Database(pub Mutex<Connection>);

fn connection<'a>(state: &'a Database) -> Result<MutexGuard<'a, Connection>, String> {
    state.0.lock().map_err(|_| "데이터베이스를 사용할 수 없습니다.".into())
}

#[tauri::command]
pub fn get_month(state: State<'_, Database>, month: String) -> Result<MonthData, String> {
    let conn = connection(state.inner())?;
    db::get_month(&conn, &month)
}

#[tauri::command]
pub fn create_transaction(state: State<'_, Database>, input: TransactionInput) -> Result<i64, String> {
    let conn = connection(state.inner())?;
    db::create(&conn, &input)
}

#[tauri::command]
pub fn update_transaction(state: State<'_, Database>, id: i64, input: TransactionInput) -> Result<(), String> {
    let conn = connection(state.inner())?;
    db::update(&conn, id, &input)
}

#[tauri::command]
pub fn delete_transaction(state: State<'_, Database>, id: i64) -> Result<(), String> {
    let conn = connection(state.inner())?;
    db::delete(&conn, id)
}

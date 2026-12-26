use crate::{db, models::{MonthData, TransactionInput}};
use rusqlite::Connection;
use std::sync::{Mutex, MutexGuard};
use tauri::State;
use crate::models::{SearchQuery, SearchResult};
use crate::models::BudgetItem;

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

#[tauri::command]
pub fn create_category(
    state: State<'_, Database>,
    name: String,
    kind: String,
) -> Result<i64, String> {
    let conn = connection(state.inner())?;

    db::create_category(&conn, &name, &kind)
}

#[tauri::command]
pub fn rename_category(
    state: State<'_, Database>,
    id: i64,
    name: String,
) -> Result<(), String> {
    let conn = connection(state.inner())?;

    db::rename_category(&conn, id, &name)
}

#[tauri::command]
pub fn delete_category(
    state: State<'_, Database>,
    id: i64,
) -> Result<(), String> {
    let conn = connection(state.inner())?;

    db::delete_category(&conn, id)
}

#[tauri::command]
pub fn search_transactions(
    state: tauri::State<'_, Database>,
    query: SearchQuery,
) -> Result<SearchResult, String> {
    let conn = connection(state.inner())?;

    db::search_transactions(&conn, &query)
}

use crate::models::{FixedExpense, FixedExpenseInput};

#[tauri::command]
pub fn get_fixed_expenses(
    state: tauri::State<'_, Database>,
    month: String,
) -> Result<Vec<FixedExpense>, String> {
    let conn = connection(state.inner())?;

    db::get_fixed_expenses(&conn, &month)
}

#[tauri::command]
pub fn save_fixed_expense(
    state: tauri::State<'_, Database>,
    id: Option<i64>,
    input: FixedExpenseInput,
) -> Result<(), String> {
    let conn = connection(state.inner())?;

    db::save_fixed_expense(&conn, id, &input)
}

#[tauri::command]
pub fn apply_fixed_expense(
    state: tauri::State<'_, Database>,
    id: i64,
    month: String,
) -> Result<i64, String> {
    let mut conn = connection(state.inner())?;

    db::apply_fixed_expense(&mut conn, id, &month)
}

#[tauri::command]
pub fn get_budgets(
    state: tauri::State<'_, Database>,
    month: String,
) -> Result<Vec<BudgetItem>, String> {
    let conn = connection(state.inner())?;

    db::get_budgets(&conn, &month)
}

#[tauri::command]
pub fn save_budget(
    state: tauri::State<'_, Database>,
    month: String,
    category_id: i64,
    amount: Option<i64>,
) -> Result<(), String> {
    let conn = connection(state.inner())?;

    db::save_budget(&conn, &month, category_id, amount)
}

#[tauri::command]
pub fn copy_previous_budgets(
    state: tauri::State<'_, Database>,
    month: String,
) -> Result<usize, String> {
    let conn = connection(state.inner())?;

    db::copy_previous_budgets(&conn, &month)
}
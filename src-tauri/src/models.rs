use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Category {
    pub id: i64,
    pub name: String,
    pub kind: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TransactionInput {
    pub date: String,
    pub kind: String,
    pub category_id: i64,
    pub amount: i64,
    pub note: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Transaction {
    pub id: i64,
    pub date: String,
    pub kind: String,
    pub category_id: i64,
    pub category_name: String,
    pub amount: i64,
    pub note: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonthData {
    pub categories: Vec<Category>,
    pub transactions: Vec<Transaction>,
}

#[derive(Debug, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchQuery {
    pub keyword: String,
    pub start_date: Option<String>,
    pub end_date: Option<String>,
    pub kind: Option<String>,
    pub category_id: Option<i64>,
    pub page: u32,
}

#[derive(Debug, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchResult {
    pub transactions: Vec<Transaction>,
    pub total_count: i64,
    pub income: i64,
    pub expense: i64,
}

#[derive(Debug, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FixedExpenseInput {
    pub name: String,
    pub category_id: i64,
    pub amount: i64,
    pub day_of_month: u32,
    pub start_month: String,
    pub active: bool,
}

#[derive(Debug, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FixedExpense {
    pub id: i64,
    pub name: String,
    pub category_id: i64,
    pub category_name: String,
    pub amount: i64,
    pub day_of_month: u32,
    pub start_month: String,
    pub active: bool,
    pub due_date: String,
    pub applied: bool,
    pub transaction_id: Option<i64>,
}

#[derive(Debug, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BudgetItem {
    pub category_id: i64,
    pub category_name: String,
    pub amount: Option<i64>,
    pub spent: i64,
}
mod commands;
mod db;
mod models;

use std::sync::Mutex;
use tauri::Manager;

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let dir = app.path().app_local_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            let conn = db::open(&dir.join("ledger.sqlite"))
                .map_err(|message| std::io::Error::new(std::io::ErrorKind::Other, message))?;
            app.manage(commands::Database(Mutex::new(conn)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_month,
            commands::create_transaction,
            commands::update_transaction,
            commands::delete_transaction
        ])
        .run(tauri::generate_context!())
        .expect("가계부 앱을 실행하지 못했습니다.");
}

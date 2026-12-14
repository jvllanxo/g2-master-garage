use tauri::Manager;
use tauri_plugin_sql::{Migration, MigrationKind};

/// Database file name. tauri-plugin-sql stores it in the app config folder,
/// on Windows: %APPDATA%\dev.g2garage.desktop\g2garage.db
pub const DB_URL: &str = "sqlite:g2garage.db";

/// All schema migrations, in order. Rules:
/// - never edit a migration that has already shipped; add a new one instead
/// - each migration runs once, inside a transaction, and is recorded in _sqlx_migrations
fn migrations() -> Vec<Migration> {
    vec![
        Migration {
            version: 1,
            description: "init",
            sql: include_str!("../migrations/0001_init.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "seed_stock_g2_master",
            sql: include_str!("../migrations/0002_seed_stock_g2_master.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "stock_controller_label",
            sql: include_str!("../migrations/0003_stock_controller_label.sql"),
            kind: MigrationKind::Up,
        },
    ]
}

/// Julian's locally assembled 3D model. It is licensed for his own use only, so it
/// never goes into the (public) repository; the app reads it from the data folder:
/// %APPDATA%\dev.g2garage.desktop\models\g2-master.glb
/// Returns the raw bytes (binary IPC, no JSON), or an error if the file is missing;
/// the viewer then falls back to the bundled model.
#[tauri::command]
fn read_local_model(app: tauri::AppHandle) -> Result<tauri::ipc::Response, String> {
    let path = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("models")
        .join("g2-master.glb");
    let bytes = std::fs::read(&path).map_err(|e| format!("{}: {e}", path.display()))?;
    Ok(tauri::ipc::Response::new(bytes))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(DB_URL, migrations())
                .build(),
        )
        .invoke_handler(tauri::generate_handler![read_local_model])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
